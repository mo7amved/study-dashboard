import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { playChime } from '../lib/sound.js'
import { useActions, useStudy } from './StudyContext.jsx'
import { useToast } from './ToastContext.jsx'

const TimerContext = createContext(null)
export const MODE_LABELS = { focus: 'تركيز', short: 'استراحة قصيرة', long: 'استراحة طويلة' }
const IDLE = { mode: 'focus', status: 'idle', remainingMs: 0, endAt: 0, plannedMs: 0, cycle: 0, taskId: '' }

/**
 * The timer lives above the pages, so it keeps running while you browse the app.
 * It is based on timestamps (endAt) instead of counting ticks, so background tabs can not make it drift.
 * A finished focus session is recorded exactly once; ending early records only the minutes actually studied.
 */
export function TimerProvider({ children }) {
  const { data } = useStudy()
  const actions = useActions()
  const toast = useToast()
  const s = data.settings
  const [t, setT] = useState(IDLE)
  const [now, setNow] = useState(() => Date.now())
  const finishedFor = useRef(0)

  const minutesFor = (mode) => (mode === 'focus' ? s.focusMinutes : mode === 'short' ? s.breakMinutes : s.longBreakMinutes)
  const totalMs = minutesFor(t.mode) * 60000
  const remainingMs = t.status === 'idle' ? totalMs : t.status === 'paused' ? t.remainingMs : Math.max(0, t.endAt - now)

  useEffect(() => {
    if (t.status !== 'running') return undefined
    const id = setInterval(() => setNow(Date.now()), 250)
    return () => clearInterval(id)
  }, [t.status])

  // natural end of a session
  useEffect(() => {
    if (t.status !== 'running' || t.endAt - now > 0 || finishedFor.current === t.endAt) return
    finishedFor.current = t.endAt // guard: never handle the same session twice
    if (s.soundOn) playChime()
    if (t.mode === 'focus') {
      const minutes = Math.max(1, Math.round(t.plannedMs / 60000))
      actions.addSession({ minutes, taskId: t.taskId, partial: false })
      const isLast = t.cycle + 1 >= s.cyclesBeforeLongBreak
      setT({ ...IDLE, mode: isLast ? 'long' : 'short', cycle: isLast ? 0 : t.cycle + 1, taskId: t.taskId })
      toast.success(isLast ? 'أحسنت! خلصت دورة كاملة — خد استراحة طويلة 🎉' : 'أحسنت! اتسجلت جلسة التركيز 🎉')
    } else {
      setT({ ...IDLE, mode: 'focus', cycle: t.cycle, taskId: t.taskId })
      toast.info('الاستراحة خلصت، جاهز لجلسة جديدة؟')
    }
  }, [t, now, s.soundOn, s.cyclesBeforeLongBreak, actions, toast])

  const start = useCallback(() => {
    const ms = t.status === 'paused' ? t.remainingMs : totalMs
    const stamp = Date.now()
    setNow(stamp)
    setT((p) => ({ ...p, status: 'running', endAt: stamp + ms, plannedMs: p.status === 'paused' ? p.plannedMs : ms }))
  }, [t.status, t.remainingMs, totalMs])

  const pause = useCallback(() => {
    setT((p) => (p.status === 'running' ? { ...p, status: 'paused', remainingMs: Math.max(0, p.endAt - Date.now()) } : p))
  }, [])

  const reset = useCallback(() => setT((p) => ({ ...IDLE, mode: p.mode, cycle: p.cycle, taskId: p.taskId })), [])

  const finishEarly = useCallback(() => {
    if (t.status === 'idle') return
    if (t.mode === 'focus') {
      const minutes = Math.floor((t.plannedMs - remainingMs) / 60000)
      if (minutes >= 1) {
        actions.addSession({ minutes, taskId: t.taskId, partial: true })
        toast.success(`اتسجل ${minutes} دقيقة تركيز`)
      } else {
        toast.info('الجلسة كانت أقل من دقيقة فماتسجلتش.')
      }
      setT({ ...IDLE, mode: 'focus', cycle: t.cycle, taskId: t.taskId })
    } else {
      setT({ ...IDLE, mode: 'focus', cycle: t.cycle, taskId: t.taskId })
      toast.info('تخطينا الاستراحة.')
    }
  }, [t, remainingMs, actions, toast])

  const selectMode = useCallback((mode) => setT((p) => (p.status === 'idle' ? { ...p, mode } : p)), [])
  const setTaskId = useCallback((taskId) => setT((p) => ({ ...p, taskId })), [])

  const value = useMemo(
    () => ({ mode: t.mode, status: t.status, remainingMs, totalMs, cycle: t.cycle, taskId: t.taskId, start, pause, reset, finishEarly, selectMode, setTaskId }),
    [t.mode, t.status, remainingMs, totalMs, t.cycle, t.taskId, start, pause, reset, finishEarly, selectMode, setTaskId],
  )
  return <TimerContext.Provider value={value}>{children}</TimerContext.Provider>
}

export const useTimer = () => useContext(TimerContext)

export function formatClock(ms) {
  const secs = Math.ceil(ms / 1000)
  return `${String(Math.floor(secs / 60)).padStart(2, '0')}:${String(secs % 60).padStart(2, '0')}`
}
