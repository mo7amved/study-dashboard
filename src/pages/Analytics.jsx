import React, { useMemo } from 'react'
import { CheckCircle2, Clock3, Flame, Target, Timer } from 'lucide-react'
import { durationLabel, formatDate } from '../lib/dates.js'
import { doneOn, lastDays, minutesOn, streak, subjectProgress } from '../lib/stats.js'
import { PageHeader, percentOf, Stat } from '../components/common.jsx'
import { useStudy } from '../state/StudyContext.jsx'

function BarChart({ items, label, format = (v) => v }) {
  const max = Math.max(1, ...items.map((i) => i.value))
  return (
    <div className="chart" role="img" aria-label={`${label}: ${items.map((i) => `${i.label} ${format(i.value)}`).join('، ')}`}>
      {items.map((i) => (
        <div className="chart-col" key={i.key}>
          <span className="chart-value">{i.value ? format(i.value) : ''}</span>
          <div className="chart-bar"><i style={{ height: `${(i.value / max) * 100}%` }} /></div>
          <small>{i.label}</small>
        </div>
      ))}
    </div>
  )
}

export default function Analytics() {
  const { data, today } = useStudy()
  const { tasks, subjects, lessons, completedSessions } = data

  const m = useMemo(() => {
    const days = lastDays(today, 7)
    const done = tasks.filter((t) => t.done).length
    const focusTotal = completedSessions.reduce((a, s) => a + s.minutes, 0)
    return {
      done,
      rate: percentOf(done, tasks.length),
      focusTotal,
      sessions: completedSessions.length,
      streak: streak(tasks, completedSessions, today),
      week: days.map((d) => ({ key: d, label: formatDate(d, { weekday: 'short' }), done: doneOn(tasks, d), minutes: minutesOn(completedSessions, d) })),
    }
  }, [tasks, completedSessions, today])

  const weekFocus = m.week.reduce((a, d) => a + d.minutes, 0)
  const weekDone = m.week.reduce((a, d) => a + d.done, 0)

  return (
    <>
      <PageHeader title="الإحصائيات" desc="أرقام حقيقية من مهامك وجلسات تركيزك." />
      <div className="stats-grid">
        <Stat icon={CheckCircle2} label="مهام مكتملة" value={m.done} hint={`من ${tasks.length} مهمة (${m.rate}%)`} color="green" />
        <Stat icon={Clock3} label="ساعات التركيز" value={durationLabel(m.focusTotal)} hint={`آخر 7 أيام: ${durationLabel(weekFocus)}`} color="purple" />
        <Stat icon={Timer} label="جلسات التركيز" value={m.sessions} hint="جلسات مسجلة" color="blue" />
        <Stat icon={Flame} label="أيام متتالية" value={m.streak} hint="مهمة أو جلسة كل يوم" color="orange" />
      </div>

      <div className="content-grid">
        <section className="panel" aria-labelledby="chart1">
          <div className="panel-head"><div><h3 id="chart1">مهام أُنجزت</h3><p>آخر 7 أيام ({weekDone} مهمة)</p></div><span className="soft-icon" aria-hidden="true"><Target size={18} /></span></div>
          <BarChart items={m.week.map((d) => ({ key: d.key, label: d.label, value: d.done }))} label="المهام المنجزة في آخر 7 أيام" />
        </section>
        <section className="panel" aria-labelledby="chart2">
          <div className="panel-head"><div><h3 id="chart2">دقائق التركيز</h3><p>آخر 7 أيام ({durationLabel(weekFocus)})</p></div><span className="soft-icon" aria-hidden="true"><Timer size={18} /></span></div>
          <BarChart items={m.week.map((d) => ({ key: d.key, label: d.label, value: d.minutes }))} label="دقائق التركيز في آخر 7 أيام" format={(v) => `${v}د`} />
        </section>
      </div>

      <section className="panel" aria-labelledby="by-subject">
        <div className="panel-head"><div><h3 id="by-subject">التقدم حسب المادة</h3></div></div>
        {subjects.length === 0 && <p className="muted">مفيش مواد لسه.</p>}
        {subjects.map((s) => {
          const p = subjectProgress(s, tasks, lessons)
          return (
            <div className="subject-progress" key={s.id}>
              <div className="sp-head"><span><i className="dot" style={{ background: s.color }} aria-hidden="true" /> {s.name}</span><strong>{p.percent}%</strong></div>
              <div className="bar" role="progressbar" aria-valuenow={p.percent} aria-valuemin="0" aria-valuemax="100" aria-label={`إنجاز ${s.name}`}><span style={{ width: `${p.percent}%`, background: s.color }} /></div>
              <small>{p.done} من {p.total} مهام · {p.lessonsDone} من {p.lessons} دروس</small>
            </div>
          )
        })}
      </section>
    </>
  )
}
