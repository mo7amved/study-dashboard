import React, { useMemo, useState } from 'react'
import { CalendarX2, ChevronLeft, ChevronRight, Flag, Lock, Plus, Trash2 } from 'lucide-react'
import { dayStatus, unavailableSet } from '../lib/availability.js'
import { WEEKDAYS_SAT_FIRST, diffDays, eachDay, formatDate, formatFull, formatMonthYear, isValidISO, monthMatrix } from '../lib/dates.js'
import { PROTECTED_DATES } from '../lib/constants.js'
import { PageHeader } from '../components/common.jsx'
import { Field } from '../components/fields.jsx'
import TaskRow from '../components/TaskRow.jsx'
import { useActions, useStudy } from '../state/StudyContext.jsx'
import { useUIActions } from '../state/UIContext.jsx'

const MAX_RANGE = 90

export default function Calendar() {
  const { data, today } = useStudy()
  const actions = useActions()
  const { openModal, navigate } = useUIActions()
  const { tasks, subjects, lessons, settings } = data
  const [cursor, setCursor] = useState(() => ({ y: Number(today.slice(0, 4)), m: Number(today.slice(5, 7)) - 1 }))
  const [selected, setSelected] = useState(today)
  const [note, setNote] = useState('')
  const [range, setRange] = useState({ from: '', to: '', note: '' })
  const [rangeError, setRangeError] = useState('')

  const set = useMemo(() => unavailableSet(settings), [settings])
  const weeks = useMemo(() => monthMatrix(cursor.y, cursor.m), [cursor])
  const byDate = useMemo(() => {
    const map = new Map()
    const slot = (d) => { if (!map.has(d)) map.set(d, { pending: 0, done: 0, deadlines: 0 }); return map.get(d) }
    for (const t of tasks) {
      if (t.scheduled) slot(t.scheduled)[t.done ? 'done' : 'pending']++
      if (t.deadline && !t.done) slot(t.deadline).deadlines++
    }
    return map
  }, [tasks])

  const move = (delta) => setCursor(({ y, m }) => { const d = new Date(Date.UTC(y, m + delta, 1)); return { y: d.getUTCFullYear(), m: d.getUTCMonth() } })
  const goToday = () => { setCursor({ y: Number(today.slice(0, 4)), m: Number(today.slice(5, 7)) - 1 }); setSelected(today) }

  const selStatus = dayStatus(selected, settings, set)
  const selTasks = tasks.filter((t) => t.scheduled === selected)
  const selDeadlines = tasks.filter((t) => !t.done && t.deadline === selected && t.scheduled !== selected)
  const subjectOf = (id) => subjects.find((s) => s.id === id)
  const lessonOf = (id) => lessons.find((l) => l.id === id)

  const blockDay = (e) => {
    e.preventDefault()
    actions.addUnavailable([selected], note)
    setNote('')
  }
  const addRange = (e) => {
    e.preventDefault()
    const { from, to } = range
    if (!isValidISO(from) || !isValidISO(to)) { setRangeError('اختار تاريخ البداية والنهاية.'); return }
    if (to < from) { setRangeError('تاريخ النهاية لازم يكون بعد البداية.'); return }
    if (diffDays(from, to) + 1 > MAX_RANGE) { setRangeError(`أقصى مدة ${MAX_RANGE} يوم في المرة.`); return }
    setRangeError('')
    actions.addUnavailable(eachDay(from, to), range.note)
    setRange({ from: '', to: '', note: '' })
  }

  const unavailable = [...set].sort()

  return (
    <>
      <PageHeader title="التقويم" desc="شوف مهامك على الشهر، وحدد الأيام اللي مش هتقدر تذاكر فيها." action={<button type="button" className="primary-btn" onClick={() => openModal({ type: 'task', defaults: { scheduled: selStatus.available ? selected : undefined } })}><Plus size={17} /> مهمة جديدة</button>} />

      <div className="calendar-layout">
        <section className="panel calendar-panel" aria-label="تقويم الشهر">
          <div className="range-nav">
            <button type="button" className="icon-btn" onClick={() => move(-1)} aria-label="الشهر اللي فات"><ChevronRight size={18} /></button>
            <strong aria-live="polite">{formatMonthYear(cursor.y, cursor.m)}</strong>
            <button type="button" className="icon-btn" onClick={() => move(1)} aria-label="الشهر الجاي"><ChevronLeft size={18} /></button>
            <button type="button" className="text-btn" onClick={goToday}>النهارده</button>
          </div>
          <div className="cal-grid cal-head" aria-hidden="true">{WEEKDAYS_SAT_FIRST.map((d) => <span key={d}>{d}</span>)}</div>
          <div className="cal-grid" role="group" aria-label="أيام الشهر">
            {weeks.flat().map(({ iso, inMonth }) => {
              const st = dayStatus(iso, settings, set)
              const info = byDate.get(iso)
              const label = `${formatFull(iso)}${st.available ? '' : ` — ${st.label}`}${info?.pending ? ` — ${info.pending} مهام معلقة` : ''}${info?.done ? ` — ${info.done} مكتملة` : ''}${info?.deadlines ? ' — موعد نهائي' : ''}`
              return (
                <button
                  key={iso}
                  type="button"
                  className={`cal-cell ${inMonth ? '' : 'other'} ${iso === today ? 'is-today' : ''} ${iso === selected ? 'selected' : ''} ${st.available ? '' : `off ${st.reason}`}`}
                  onClick={() => setSelected(iso)}
                  aria-label={label}
                  aria-pressed={iso === selected}
                  aria-current={iso === today ? 'date' : undefined}
                >
                  <span className="cal-num">{Number(iso.slice(8))}</span>
                  {!st.available && <CalendarX2 size={13} aria-hidden="true" className="cal-off-icon" />}
                  <span className="cal-dots" aria-hidden="true">
                    {info?.pending > 0 && <i className="cdot pending">{info.pending}</i>}
                    {info?.done > 0 && <i className="cdot done">{info.done}</i>}
                    {info?.deadlines > 0 && <Flag size={11} className="cal-flag" />}
                  </span>
                </button>
              )
            })}
          </div>
          <div className="legend">
            <span><i className="cdot pending" /> معلقة</span><span><i className="cdot done" /> مكتملة</span>
            <span><Flag size={12} /> موعد نهائي</span><span><CalendarX2 size={12} /> غير متاح</span>
          </div>
        </section>

        <aside className="panel day-panel" aria-labelledby="day-title" aria-live="polite">
          <h3 id="day-title">{formatFull(selected)}</h3>
          {selStatus.available ? <p className="muted">يوم متاح للمذاكرة.</p> : <p className="status-line"><CalendarX2 size={15} aria-hidden="true" /> {selStatus.label}</p>}

          {selStatus.available && (
            <form className="inline-form" onSubmit={blockDay}>
              <input aria-label="سبب اليوم غير المتاح (اختياري)" placeholder="السبب (اختياري) مثال: سفر" value={note} maxLength={60} onChange={(e) => setNote(e.target.value)} />
              <button type="submit" className="secondary-btn"><CalendarX2 size={16} /> اجعله غير متاح</button>
            </form>
          )}
          {selStatus.reason === 'event' && <button type="button" className="secondary-btn" onClick={() => actions.removeUnavailable(selected)}>اجعل اليوم متاحًا</button>}
          {selStatus.reason === 'protected' && <p className="muted"><Lock size={13} aria-hidden="true" /> ده يوم إيفنت ثابت ومش بيتشال.</p>}
          {selStatus.reason === 'friday' && <button type="button" className="text-btn" onClick={() => navigate('settings')}>غيّر إعدادات الجمعة</button>}

          <div className="day-tasks">
            <div className="list-meta"><strong>المهام ({selTasks.length})</strong>
              <button type="button" className="text-btn small" disabled={!selStatus.available} onClick={() => openModal({ type: 'task', defaults: { scheduled: selected } })}><Plus size={14} /> مهمة لليوم ده</button>
            </div>
            {selTasks.length === 0 && <p className="muted">مفيش مهام في اليوم ده.</p>}
            {selTasks.map((t) => <TaskRow key={t.id} task={t} subject={subjectOf(t.subjectId)} lesson={lessonOf(t.lessonId)} today={today} settings={settings} compact />)}
            {selDeadlines.length > 0 && <div className="list-meta"><strong>مواعيد نهائية في اليوم ده</strong></div>}
            {selDeadlines.map((t) => <TaskRow key={t.id} task={t} subject={subjectOf(t.subjectId)} lesson={lessonOf(t.lessonId)} today={today} settings={settings} showDate compact />)}
          </div>
        </aside>
      </div>

      <section className="panel" aria-labelledby="unavail-title">
        <div className="panel-head"><div><h3 id="unavail-title">الأيام غير المتاحة ({unavailable.length})</h3><p>المخطط الذكي مش هيحط أي مهمة في الأيام دي.</p></div></div>
        <form className="range-form" onSubmit={addRange} noValidate>
          <Field label="من">{(p) => <input {...p} type="date" value={range.from} onChange={(e) => setRange({ ...range, from: e.target.value })} />}</Field>
          <Field label="إلى">{(p) => <input {...p} type="date" value={range.to} min={range.from || undefined} onChange={(e) => setRange({ ...range, to: e.target.value })} />}</Field>
          <Field label="السبب (اختياري)">{(p) => <input {...p} value={range.note} maxLength={60} placeholder="امتحانات / سفر..." onChange={(e) => setRange({ ...range, note: e.target.value })} />}</Field>
          <button type="submit" className="primary-btn"><Plus size={16} /> إضافة فترة</button>
          {rangeError && <small className="field-error" role="alert">{rangeError}</small>}
        </form>
        <ul className="unavail-list">
          {unavailable.map((d) => (
            <li key={d} className={d < today ? 'past' : ''}>
              <button type="button" className="text-btn" onClick={() => { setSelected(d); setCursor({ y: Number(d.slice(0, 4)), m: Number(d.slice(5, 7)) - 1 }) }}>{formatDate(d, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</button>
              <span className="muted">{settings.dateNotes?.[d] || 'غير متاح'}</span>
              {PROTECTED_DATES[d]
                ? <span className="badge badge-soft"><Lock size={11} aria-hidden="true" /> ثابت</span>
                : <button type="button" className="icon-btn subtle danger" onClick={() => actions.removeUnavailable(d)} aria-label={`إزالة ${formatDate(d)} من الأيام غير المتاحة`} title="إزالة"><Trash2 size={15} /></button>}
            </li>
          ))}
        </ul>
      </section>
    </>
  )
}
