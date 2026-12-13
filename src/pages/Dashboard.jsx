import React, { useMemo } from 'react'
import { CalendarCheck, CalendarX2, ChartNoAxesColumn, ChevronLeft, Clock3, Flag, Flame, GraduationCap, ListTodo, Plus, Sparkles, Target, TrendingUp } from 'lucide-react'
import { dayStatus } from '../lib/availability.js'
import { addDays, durationLabel, formatDate } from '../lib/dates.js'
import { buildDaySchedule } from '../lib/schedule.js'
import { backlogForecast, minutesOn, streak } from '../lib/stats.js'
import { Empty, PageHeader, percentOf, ProgressRing, Stat } from '../components/common.jsx'
import OverduePanel from '../components/OverduePanel.jsx'
import TaskRow from '../components/TaskRow.jsx'
import { useStudy } from '../state/StudyContext.jsx'
import { useUIActions } from '../state/UIContext.jsx'

const FORECAST_TEXT = {
  done: () => 'مفيش متراكم متبقي. شغل ممتاز! 🎉',
  expired: (f, s) => `موعد إنهاء المتراكم (${formatDate(s.deadline, { day: 'numeric', month: 'long', year: 'numeric' })}) عدّى. عدّله من الإعدادات.`,
  behind: (f, s) => `المتراكم (${durationLabel(f.remaining)}) أكبر من الوقت المتاح (${durationLabel(f.capacity)}) قبل ${formatDate(s.deadline, { day: 'numeric', month: 'long' })}. زوّد الحد اليومي أو أجّل الموعد.`,
  tight: (f) => `المسار مشدود: محتاج حوالي ${durationLabel(f.perDay)} في اليوم على ${f.days} يوم متاح.`,
  ok: (f) => `ماشي كويس: محتاج حوالي ${durationLabel(f.perDay)} في اليوم على ${f.days} يوم متاح.`,
}

export default function Dashboard() {
  const { data, today } = useStudy()
  const { navigate, openModal } = useUIActions()
  const { tasks, subjects, lessons, settings, completedSessions } = data

  const m = useMemo(() => {
    const pending = tasks.filter((t) => !t.done)
    const todays = tasks.filter((t) => t.scheduled === today)
    const todaysDone = todays.filter((t) => t.done).length
    const backlog = pending.filter((t) => t.kind === 'backlog')
    return {
      pending,
      done: tasks.length - pending.length,
      todays,
      todaysDone,
      slots: buildDaySchedule(todays, settings),
      backlog,
      backlogMinutes: backlog.reduce((a, t) => a + t.minutes, 0),
      totalStudy: completedSessions.reduce((a, s) => a + s.minutes, 0),
      studyToday: minutesOn(completedSessions, today),
      forecast: backlogForecast({ tasks, settings, today }),
      streak: streak(tasks, completedSessions, today),
      upcoming: pending.filter((t) => t.deadline && t.deadline >= today && t.deadline <= addDays(today, 7)).sort((a, b) => a.deadline.localeCompare(b.deadline)),
    }
  }, [tasks, settings, completedSessions, today])

  const subjectOf = (id) => subjects.find((s) => s.id === id)
  const lessonOf = (id) => lessons.find((l) => l.id === id)
  const todayStatus = dayStatus(today, settings)
  const overall = percentOf(m.done, tasks.length)
  const openTask = () => openModal({ type: 'task' })

  return (
    <>
      <PageHeader
        title={`أهلاً بيك يا ${settings.profileName} 👋`}
        desc="خطوة صغيرة كل يوم هتفرق. خلينا نبدأ."
        action={<button type="button" className="primary-btn" onClick={openTask}><Plus size={17} /> مهمة جديدة</button>}
      />

      <div className="welcome-banner">
        <div>
          <span className="eyebrow">YOUR PERSONAL STUDY SPACE</span>
          <h2>كل اللي عليك النهارده،<br />في مكان واحد.</h2>
          <p>ركز في خطوة واحدة وسيب تنظيم الباقي علينا.</p>
          <button type="button" className="banner-btn" onClick={() => navigate('planner')}>افتح المخطط الذكي <ChevronLeft size={16} /></button>
        </div>
        <div className="banner-art" aria-hidden="true">
          <div className="art-circle"><GraduationCap size={58} /></div>
          {m.streak > 0 && <div className="floating-note"><Flame size={16} /> {m.streak} يوم متتالي</div>}
        </div>
      </div>

      {!todayStatus.available && (
        <div className="notice" role="status"><CalendarX2 size={18} aria-hidden="true" /> النهارده يوم غير متاح للمذاكرة ({todayStatus.label}). استمتع بيومك!</div>
      )}

      <div className="stats-grid">
        <Stat icon={Target} label="إنجاز اليوم" value={`${percentOf(m.todaysDone, m.todays.length)}%`} hint={`${m.todaysDone} من ${m.todays.length} مهام`} color="purple" />
        <Stat icon={ListTodo} label="المتراكم المتبقي" value={m.backlog.length} hint={m.backlog.length ? `${durationLabel(m.backlogMinutes)} من المذاكرة` : 'خلصت المتراكم'} color="orange" />
        <Stat icon={Flame} label="مهام معلقة" value={m.pending.length} hint="كل المهام غير المكتملة" color="blue" />
        <Stat icon={Clock3} label="وقت التركيز المسجل" value={durationLabel(m.totalStudy)} hint={`النهارده: ${durationLabel(m.studyToday)}`} color="green" />
      </div>

      <OverduePanel />

      <div className="content-grid">
        <section className="panel" aria-labelledby="today-title">
          <div className="panel-head">
            <div><h3 id="today-title">مهام النهارده</h3><p>{formatDate(today)} · {settings.studyStart} – {settings.studyEnd}</p></div>
            <button type="button" className="text-btn" onClick={() => navigate('tasks')}>كل المهام <ChevronLeft size={15} /></button>
          </div>
          {m.slots.length ? (
            m.slots.map(({ task, start, end, overflow }) => (
              <TaskRow
                key={task.id}
                task={task}
                subject={subjectOf(task.subjectId)}
                lesson={lessonOf(task.lessonId)}
                today={today}
                settings={settings}
                extra={<span className={`slot-time ${overflow ? 'overflow' : ''}`} title={overflow ? 'خارج وقت المذاكرة المحدد' : undefined}>{start}–{end}</span>}
              />
            ))
          ) : (
            <Empty icon={CalendarCheck} title="لسه مفيش مهام لليوم" desc="ضيف مهامك أو استخدم المخطط الذكي عشان ينظمها." action={openTask} />
          )}
        </section>

        <section className="panel" aria-labelledby="progress-title">
          <div className="panel-head">
            <div><h3 id="progress-title">نظرة على تقدمك</h3><p>إنجاز كل المهام المسجلة</p></div>
            <span className="soft-icon" aria-hidden="true"><ChartNoAxesColumn size={18} /></span>
          </div>
          <div className="progress-ring-wrap"><ProgressRing percent={overall} label="إنجاز عام" /></div>
          <div className="mini-legend">
            <span><i className="dot purple-dot" /> مكتمل ({m.done})</span>
            <span><i className="dot gray-dot" /> متبقي ({m.pending.length})</span>
          </div>
          <div className={`forecast forecast-${m.forecast.status}`}>
            <TrendingUp size={17} aria-hidden="true" />
            <span>{FORECAST_TEXT[m.forecast.status](m.forecast, settings)}</span>
          </div>
        </section>
      </div>

      {m.upcoming.length > 0 && (
        <section className="panel" aria-labelledby="deadlines-title">
          <div className="panel-head"><div><h3 id="deadlines-title">مواعيد نهائية قريبة</h3><p>خلال الأسبوع الجاي</p></div><span className="soft-icon" aria-hidden="true"><Flag size={18} /></span></div>
          {m.upcoming.slice(0, 5).map((t) => (
            <TaskRow key={t.id} task={t} subject={subjectOf(t.subjectId)} lesson={lessonOf(t.lessonId)} today={today} settings={settings} showDate compact />
          ))}
        </section>
      )}

      <div className="tip-box"><Sparkles size={17} aria-hidden="true" /><span>نصيحة: خلّي أصعب مهمة في أول جلسة مذاكرة وأنت لسه نشيط.</span></div>
    </>
  )
}
