import React from 'react'
import { Coffee, Flame, Pause, Play, RotateCcw, Square } from 'lucide-react'
import { formatDate } from '../lib/dates.js'
import { durationLabel } from '../lib/dates.js'
import { minutesOn } from '../lib/stats.js'
import { PageHeader } from '../components/common.jsx'
import { useStudy } from '../state/StudyContext.jsx'
import { formatClock, MODE_LABELS, useTimer } from '../state/TimerContext.jsx'
import { useUIActions } from '../state/UIContext.jsx'

export default function Focus() {
  const { data, today } = useStudy()
  const timer = useTimer()
  const { navigate } = useUIActions()
  const { settings, tasks, completedSessions } = data
  const { mode, status, remainingMs, totalMs } = timer
  const running = status === 'running'
  const progress = totalMs ? Math.min(100, Math.max(0, (remainingMs / totalMs) * 100)) : 0
  const N = settings.cyclesBeforeLongBreak
  const filled = mode === 'long' ? N : timer.cycle
  const pending = tasks.filter((t) => !t.done)
  const todaySessions = completedSessions.filter((s) => s.date === today)
  const recent = [...completedSessions].reverse().slice(0, 6)
  const titleOf = (id) => tasks.find((t) => t.id === id)?.title

  return (
    <>
      <PageHeader title="غرفة التركيز" desc="جلسة واحدة بتركيز أحسن من ساعات بتشتت." />
      <div className="focus-layout">
        <div className="focus-card">
          <span className="eyebrow">FOCUS ROOM</span>
          <div className="timer-tabs" role="group" aria-label="نوع الجلسة">
            {Object.entries(MODE_LABELS).map(([m, label]) => (
              <button key={m} type="button" className={mode === m ? 'active' : ''} aria-pressed={mode === m} disabled={status !== 'idle' && mode !== m} onClick={() => timer.selectMode(m)}>{label}</button>
            ))}
          </div>

          <div className={`timer-circle ${mode !== 'focus' ? 'is-break' : ''}`} style={{ '--timer-progress': `${progress}%` }}>
            <div>
              <strong role="timer" aria-label={`الوقت المتبقي ${formatClock(remainingMs)}`}>{formatClock(remainingMs)}</strong>
              <span>{status === 'paused' ? 'متوقف مؤقتًا' : mode === 'focus' ? 'وقت التركيز' : 'وقت الراحة'}</span>
            </div>
          </div>

          <div className="cycle-dots" role="img" aria-label={`${filled} من ${N} جلسات في الدورة الحالية`}>
            {Array.from({ length: N }, (_, i) => <i key={i} className={i < filled ? 'on' : ''} />)}
          </div>

          <div className="timer-controls">
            <button type="button" className="primary-btn" onClick={running ? timer.pause : timer.start}>
              {running ? <Pause size={18} /> : <Play size={18} />} {running ? 'إيقاف مؤقت' : status === 'paused' ? 'استكمال' : 'ابدأ'}
            </button>
            <button type="button" className="secondary-btn" onClick={timer.reset} disabled={status === 'idle'}><RotateCcw size={17} /> إعادة</button>
            <button type="button" className="secondary-btn" onClick={timer.finishEarly} disabled={status === 'idle'}>
              <Square size={16} /> {mode === 'focus' ? 'إنهاء وتسجيل' : 'تخطي الاستراحة'}
            </button>
          </div>
          {status !== 'idle' && <p className="focus-hint">"إعادة" بتلغي الجلسة من غير تسجيل، و"إنهاء وتسجيل" بتسجل الدقايق اللي ذاكرتها فعلًا.</p>}

          {mode === 'focus' && (
            <label className="focus-task">
              <span>بتذاكر إيه؟ (اختياري)</span>
              <select value={timer.taskId} onChange={(e) => timer.setTaskId(e.target.value)} disabled={status !== 'idle'}>
                <option value="">من غير ربط بمهمة</option>
                {pending.map((t) => <option key={t.id} value={t.id}>{t.title}</option>)}
              </select>
            </label>
          )}
          <p className="focus-note"><Coffee size={16} aria-hidden="true" /> خد نفس عميق، اشرب مياه، وارجع لما تكون جاهز.</p>
        </div>

        <div className="focus-side">
          <div className="panel">
            <h3>إعداد الجلسة</h3>
            <p>تقدر تغير المدد من الإعدادات.</p>
            <div className="focus-stat"><span>مدة التركيز</span><strong>{settings.focusMinutes} دقيقة</strong></div>
            <div className="focus-stat"><span>الاستراحة القصيرة</span><strong>{settings.breakMinutes} دقيقة</strong></div>
            <div className="focus-stat"><span>الاستراحة الطويلة (كل {N} جلسات)</span><strong>{settings.longBreakMinutes} دقيقة</strong></div>
            <button type="button" className="text-btn" onClick={() => navigate('settings')}>تعديل الإعدادات</button>
          </div>
          <div className="panel">
            <span className="soft-icon" aria-hidden="true"><Flame /></span>
            <h3>النهارده</h3>
            <div className="focus-stat"><span>جلسات</span><strong>{todaySessions.length}</strong></div>
            <div className="focus-stat"><span>وقت التركيز</span><strong>{durationLabel(minutesOn(completedSessions, today))}</strong></div>
            {recent.length > 0 && (
              <>
                <h4>آخر الجلسات</h4>
                <ul className="session-list">
                  {recent.map((s, i) => (
                    <li key={`${s.date}-${i}`}>
                      <span>{formatDate(s.date, { day: 'numeric', month: 'short' })}</span>
                      <strong>{durationLabel(s.minutes)}{s.partial ? ' (جزئية)' : ''}</strong>
                      {titleOf(s.taskId) && <small>{titleOf(s.taskId)}</small>}
                    </li>
                  ))}
                </ul>
              </>
            )}
          </div>
        </div>
      </div>
    </>
  )
}
