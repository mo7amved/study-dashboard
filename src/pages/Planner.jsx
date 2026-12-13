import React, { useMemo, useState } from 'react'
import { CalendarCheck, CalendarDays, ChevronLeft, ChevronRight, Clock3, Coffee, Plus, Sparkles, Undo2, X } from 'lucide-react'
import { dayStatus, effectiveCapacity, unavailableSet } from '../lib/availability.js'
import { addDays, durationLabel, formatDate, formatWeekday } from '../lib/dates.js'
import { UNPLACED_REASONS } from '../lib/planner.js'
import { buildDaySchedule } from '../lib/schedule.js'
import { Empty, PageHeader } from '../components/common.jsx'
import TaskRow from '../components/TaskRow.jsx'
import { useActions, useStudy } from '../state/StudyContext.jsx'
import { useToast } from '../state/ToastContext.jsx'
import { useUIActions } from '../state/UIContext.jsx'

const DAYS_SHOWN = 7

function DayCard({ day, tasks, subjects, settings, today, set }) {
  const actions = useActions()
  const { openModal } = useUIActions()
  const status = dayStatus(day, settings, set)
  const cap = effectiveCapacity(settings)
  const slots = useMemo(() => buildDaySchedule(tasks, settings), [tasks, settings])
  const used = tasks.reduce((a, t) => a + t.minutes, 0)
  const pct = Math.min(100, Math.round((used / cap) * 100))
  const subjectName = (id) => subjects.find((s) => s.id === id)?.name || 'بدون مادة'

  return (
    <article className={`day-card ${day === today ? 'today' : ''} ${status.available ? '' : 'off'}`} aria-label={formatDate(day, { weekday: 'long', day: 'numeric', month: 'long' })}>
      <div className="day-head"><strong>{formatWeekday(day)}</strong><span>{formatDate(day, { day: 'numeric', month: 'short' })}</span></div>
      {!status.available && (
        <div className={`day-off ${status.reason}`}>
          {status.reason === 'friday' ? <Coffee size={18} aria-hidden="true" /> : <CalendarCheck size={18} aria-hidden="true" />}
          <span>{status.reason === 'friday' ? 'يوم راحة' : `${status.label} – مستبعد`}</span>
        </div>
      )}
      {(status.available || tasks.length > 0) && (
        <>
          <div className="day-total"><Clock3 size={13} aria-hidden="true" /> {durationLabel(used)} من {durationLabel(cap)}</div>
          <div className={`bar thin ${used > cap ? 'over' : ''}`} aria-hidden="true"><span style={{ width: `${pct}%` }} /></div>
          {slots.length ? slots.map(({ task, start, end, overflow }) => (
            <div className={`planned-task ${task.done ? 'done' : ''}`} key={task.id}>
              <button type="button" role="checkbox" aria-checked={task.done} className={`mini-check ${task.done ? 'checked' : ''}`} onClick={() => actions.toggleTask(task.id)} aria-label={`${task.done ? 'إلغاء إنجاز' : 'إنجاز'}: ${task.title}`} />
              <button type="button" className="planned-body" onClick={() => openModal({ type: 'task', task })} aria-label={`تعديل: ${task.title}`}>
                <b>{task.title}</b>
                <small className={overflow ? 'overflow' : ''}>{start}–{end} · {subjectName(task.subjectId)}</small>
              </button>
            </div>
          )) : <div className="no-task">مفيش مهام</div>}
        </>
      )}
      {status.available && (
        <button type="button" className="text-btn small add-here" onClick={() => openModal({ type: 'task', defaults: { scheduled: day } })} aria-label={`إضافة مهمة ${formatDate(day, { weekday: 'long', day: 'numeric', month: 'long' })}`}>
          <Plus size={14} /> مهمة
        </button>
      )}
    </article>
  )
}

export default function Planner() {
  const { data, today, lastPlan } = useStudy()
  const actions = useActions()
  const toast = useToast()
  const { navigate, openModal } = useUIActions()
  const { tasks, subjects, lessons, settings } = data
  const [start, setStart] = useState(today)
  const [result, setResult] = useState(null)

  const days = useMemo(() => Array.from({ length: DAYS_SHOWN }, (_, i) => addDays(start, i)), [start])
  const set = useMemo(() => unavailableSet(settings), [settings])
  const unscheduled = tasks.filter((t) => !t.done && !t.scheduled)
  const pendingCount = tasks.filter((t) => !t.done).length

  const run = () => {
    const titles = Object.fromEntries(tasks.map((t) => [t.id, t.title]))
    const plan = actions.runPlan()
    if (!plan.stats.considered) return
    setResult({ stats: plan.stats, unplaced: plan.unplaced.map((u) => ({ ...u, title: titles[u.id] })) })
    if (plan.stats.unplaced) toast.info(`اتوزعت ${plan.stats.placed} مهمة، و${plan.stats.unplaced} محتاجة تدخل منك.`)
    else toast.success(plan.stats.late ? `اتوزعت المهام، لكن ${plan.stats.late} منها بعد الموعد.` : 'تم توزيع المهام تلقائيًا')
  }

  const subjectOf = (id) => subjects.find((s) => s.id === id)
  const lessonOf = (id) => lessons.find((l) => l.id === id)

  return (
    <>
      <PageHeader
        title="المخطط الذكي"
        desc="توزيع مرن للمهام حسب وقتك والأولويات."
        action={
          <div className="header-actions">
            {lastPlan && <button type="button" className="secondary-btn" onClick={() => { actions.undoPlan(); setResult(null) }}><Undo2 size={16} /> تراجع عن التوزيع</button>}
            <button type="button" className="primary-btn" onClick={run}><Sparkles size={17} /> وزّع المهام تلقائيًا</button>
          </div>
        }
      />

      <div className="planner-info">
        <div className="soft-icon" aria-hidden="true"><CalendarDays /></div>
        <div>
          <strong>المخطط بيحترم وقتك</strong>
          <p>بيوزع {pendingCount} مهمة معلقة على الأيام المتاحة بس، من {settings.studyStart} لـ {settings.studyEnd} وبحد أقصى {durationLabel(effectiveCapacity(settings))} في اليوم. بيراعي الأولوية والمواعيد النهائية، ومابيلمسش المهام المكتملة أو المثبّتة.</p>
        </div>
      </div>

      {result && (
        <section className="panel result-panel" aria-labelledby="result-title" aria-live="polite">
          <div className="panel-head">
            <div><h3 id="result-title">نتيجة التوزيع</h3>
              <p>{result.stats.placed} اتوزعت · {result.stats.moved} اتحركت · {result.stats.late} بعد الموعد · {result.stats.unplaced} من غير يوم</p></div>
            <button type="button" className="icon-btn" onClick={() => setResult(null)} aria-label="إخفاء النتيجة"><X size={16} /></button>
          </div>
          {result.unplaced.map((u) => (
            <div className="unplaced" key={u.id}><strong>{u.title}</strong><span>{UNPLACED_REASONS[u.reason]}</span></div>
          ))}
        </section>
      )}

      <div className="range-nav">
        <button type="button" className="icon-btn" onClick={() => setStart((s) => addDays(s, -DAYS_SHOWN))} aria-label="الأسبوع اللي فات"><ChevronRight size={18} /></button>
        <strong>{formatDate(days[0], { day: 'numeric', month: 'long' })} – {formatDate(days[DAYS_SHOWN - 1], { day: 'numeric', month: 'long', year: 'numeric' })}</strong>
        <button type="button" className="icon-btn" onClick={() => setStart((s) => addDays(s, DAYS_SHOWN))} aria-label="الأسبوع الجاي"><ChevronLeft size={18} /></button>
        <button type="button" className="text-btn" onClick={() => setStart(today)} disabled={start === today}>النهارده</button>
      </div>

      <div className="week-grid">
        {days.map((day) => (
          <DayCard key={day} day={day} tasks={tasks.filter((t) => t.scheduled === day)} subjects={subjects} settings={settings} today={today} set={set} />
        ))}
      </div>

      {unscheduled.length > 0 && (
        <section className="panel" aria-labelledby="unsched-title">
          <div className="panel-head"><div><h3 id="unsched-title">مهام من غير يوم ({unscheduled.length})</h3><p>اضغط "وزّع المهام تلقائيًا" أو اختار لها يوم بإيدك.</p></div></div>
          {unscheduled.map((t) => <TaskRow key={t.id} task={t} subject={subjectOf(t.subjectId)} lesson={lessonOf(t.lessonId)} today={today} settings={settings} showDate compact />)}
        </section>
      )}
      {tasks.length === 0 && <Empty icon={CalendarDays} title="مفيش مهام تتوزع" desc="ضيف مهامك الأول وبعدها المخطط هينظمها." action={() => openModal({ type: 'task' })} actionLabel="إضافة مهمة" />}

      <div className="panel planner-settings">
        <div><h3>إعدادات التوزيع</h3><p>الحد اليومي والمواعيد النهائية وأيام الراحة من الإعدادات، والأيام غير المتاحة من التقويم.</p></div>
        <div className="header-actions">
          <button type="button" className="secondary-btn" onClick={() => navigate('calendar')}>التقويم</button>
          <button type="button" className="secondary-btn" onClick={() => navigate('settings')}>الإعدادات <ChevronLeft size={15} /></button>
        </div>
      </div>
    </>
  )
}
