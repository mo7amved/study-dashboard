import React, { createContext, useContext, useEffect, useMemo, useReducer, useRef, useState } from 'react'
import { STORAGE_KEY } from '../lib/constants.js'
import { nextAvailableDay } from '../lib/availability.js'
import { todayISO } from '../lib/dates.js'
import { planSchedule } from '../lib/planner.js'
import { describeReport, loadState, parseBackup, sanitizeState, saveSerialized, serialize } from '../lib/storage.js'
import { reducer } from './reducer.js'
import { useToast } from './ToastContext.jsx'

const DataContext = createContext(null)
const ActionsContext = createContext(null)

// Loaded once per page load (not on every render, and not twice in React StrictMode).
let boot = null
const getBoot = () => (boot ??= loadState())

/** Re-renders only when the calendar day changes (not every second). */
function useToday() {
  const [today, setToday] = useState(todayISO)
  useEffect(() => {
    const id = setInterval(() => setToday((prev) => { const t = todayISO(); return t === prev ? prev : t }), 30000)
    return () => clearInterval(id)
  }, [])
  return today
}

export function StudyProvider({ children }) {
  const toast = useToast()
  const today = useToday()
  const [data, dispatch] = useReducer(reducer, null, () => getBoot().state)
  const [lastPlan, setLastPlan] = useState(null) // { prev: {id: date|null}, at } for "undo"

  const dataRef = useRef(data)
  const todayRef = useRef(today)
  dataRef.current = data
  todayRef.current = today

  // ---- persistence (safe: failures never crash the app) ----
  const lastSaved = useRef(getBoot().serialized)
  const saveFailed = useRef(false)
  useEffect(() => {
    const text = serialize(data)
    if (text === lastSaved.current) return
    const res = saveSerialized(text)
    if (res.ok) { lastSaved.current = text; saveFailed.current = false }
    else if (!saveFailed.current) {
      saveFailed.current = true
      toast.error('مقدرناش نحفظ بياناتك في المتصفح (المساحة ممتلئة أو التصفح الخاص). نزّل نسخة احتياطية من الإعدادات.')
    }
  }, [data, toast])

  useEffect(() => {
    const w = getBoot().warning
    if (w) toast.info(w, { duration: 8000 })
  }, [toast])

  // another tab changed the data -> follow it instead of overwriting it later
  useEffect(() => {
    const onStorage = (e) => {
      if (e.key !== STORAGE_KEY || e.newValue == null || e.newValue === lastSaved.current) return
      try {
        const { state } = sanitizeState(JSON.parse(e.newValue), todayRef.current)
        lastSaved.current = e.newValue
        dispatch({ type: 'REPLACE_ALL', state })
      } catch { /* ignore broken foreign data */ }
    }
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [])

  const actions = useMemo(() => {
    const t = () => todayRef.current
    const d = () => dataRef.current
    return {
      addTask(fields) { dispatch({ type: 'ADD_TASK', fields, today: t() }); toast.success('تمت إضافة المهمة') },
      updateTask(id, fields) { dispatch({ type: 'UPDATE_TASK', id, fields, today: t() }); toast.success('تم حفظ التعديلات') },
      quickUpdateTask(id, fields) { dispatch({ type: 'UPDATE_TASK', id, fields, today: t() }) },
      toggleTask(id) { dispatch({ type: 'TOGGLE_TASK', id, today: t() }) },
      deleteTask(id) {
        const index = d().tasks.findIndex((x) => x.id === id)
        if (index < 0) return
        const task = d().tasks[index]
        dispatch({ type: 'DELETE_TASK', id })
        toast.info('تم حذف المهمة', { action: { label: 'تراجع', onClick: () => dispatch({ type: 'RESTORE_TASK', task, index }) } })
      },
      clearCompleted() {
        const done = d().tasks.filter((x) => x.done)
        done.forEach((x) => dispatch({ type: 'DELETE_TASK', id: x.id }))
        toast.success(`تم مسح ${done.length} مهمة مكتملة`)
      },
      moveTask(id, date) { dispatch({ type: 'SET_SCHEDULES', map: { [id]: date } }) },
      moveToNextAvailable(id) {
        const date = nextAvailableDay(t(), d().settings)
        if (!date) { toast.error('مفيش يوم متاح قريب.'); return }
        dispatch({ type: 'SET_SCHEDULES', map: { [id]: date } })
        toast.success('اتنقلت لأقرب يوم متاح')
      },

      addSubject(name, color) { dispatch({ type: 'ADD_SUBJECT', name, color }); toast.success('تمت إضافة المادة') },
      updateSubject(id, name, color) { dispatch({ type: 'UPDATE_SUBJECT', id, name, color }); toast.success('تم حفظ المادة') },
      deleteSubject(id) { dispatch({ type: 'DELETE_SUBJECT', id }); toast.success('تم حذف المادة') },
      addLesson(subjectId, title) { dispatch({ type: 'ADD_LESSON', subjectId, title, today: t() }); toast.success('تمت إضافة الدرس') },
      updateLesson(id, title) { dispatch({ type: 'UPDATE_LESSON', id, title }); toast.success('تم حفظ الدرس') },
      toggleLesson(id) { dispatch({ type: 'TOGGLE_LESSON', id }) },
      deleteLesson(id) { dispatch({ type: 'DELETE_LESSON', id }); toast.success('تم حذف الدرس') },

      updateSettings(patch) { dispatch({ type: 'UPDATE_SETTINGS', patch }) },
      addUnavailable(dates, note) {
        const cur = new Set(d().settings.excludedDates)
        const fresh = dates.filter((x) => !cur.has(x))
        dispatch({ type: 'ADD_UNAVAILABLE', dates, note })
        const conflicts = d().tasks.filter((x) => !x.done && dates.includes(x.scheduled)).length
        if (!fresh.length) toast.info('الأيام دي متحددة قبل كده كأيام غير متاحة')
        else if (conflicts) toast.info(`اتضاف ${fresh.length} يوم غير متاح. فيه ${conflicts} مهمة عليهم — اعمل إعادة توزيع.`, { duration: 6000 })
        else toast.success(`اتضاف ${fresh.length} يوم غير متاح`)
      },
      removeUnavailable(date) { dispatch({ type: 'REMOVE_UNAVAILABLE', date }); toast.success('اليوم بقى متاح تاني') },
      addSession(session) { dispatch({ type: 'ADD_SESSION', session: { date: t(), ...session } }) },

      /** Runs the smart planner and applies the result. Returns the plan summary. */
      runPlan({ onlyIds = null } = {}) {
        const { tasks, settings } = d()
        const plan = planSchedule({ tasks, settings, today: t(), onlyIds })
        if (!plan.stats.considered) { toast.info('مفيش مهام معلقة تتوزع.'); return plan }
        const map = {}
        const prev = {}
        for (const task of tasks) prev[task.id] = task.scheduled
        for (const a of plan.assignments) map[a.id] = a.date
        for (const u of plan.unplaced) map[u.id] = null
        const prevForChanged = {}
        for (const id of Object.keys(map)) prevForChanged[id] = prev[id]
        dispatch({ type: 'SET_SCHEDULES', map })
        setLastPlan({ prev: prevForChanged })
        return plan
      },
      undoPlan() {
        setLastPlan((lp) => { if (lp) dispatch({ type: 'SET_SCHEDULES', map: lp.prev }); return null })
        toast.success('رجّعنا الجدول زي ما كان')
      },

      exportData() {
        const blob = new Blob([JSON.stringify(d(), null, 2)], { type: 'application/json' })
        const url = URL.createObjectURL(blob)
        const a = document.createElement('a')
        a.href = url
        a.download = `study-reset-backup-${t()}.json`
        document.body.appendChild(a)
        a.click()
        a.remove()
        setTimeout(() => URL.revokeObjectURL(url), 1000)
        toast.success('تم تنزيل النسخة الاحتياطية')
      },
      async importFile(file) {
        try {
          const text = await file.text()
          const res = parseBackup(text, t())
          if (!res.ok) { toast.error(res.error); return false }
          dispatch({ type: 'REPLACE_ALL', state: res.state })
          setLastPlan(null)
          const dropped = describeReport(res.report)
          toast.success(dropped ? `تم استرجاع البيانات (تم تجاهل: ${dropped})` : 'تم استرجاع البيانات')
          return true
        } catch {
          toast.error('مقدرناش نقرأ الملف.')
          return false
        }
      },
      resetAll() {
        dispatch({ type: 'RESET', today: t() })
        setLastPlan(null)
        toast.success('تمت إعادة ضبط البيانات')
      },
    }
  }, [toast])

  const dataValue = useMemo(() => ({ data, today, lastPlan }), [data, today, lastPlan])
  return (
    <ActionsContext.Provider value={actions}>
      <DataContext.Provider value={dataValue}>{children}</DataContext.Provider>
    </ActionsContext.Provider>
  )
}

export const useStudy = () => useContext(DataContext)
export const useActions = () => useContext(ActionsContext)
