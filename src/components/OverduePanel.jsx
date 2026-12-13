import React from 'react'
import { CalendarClock, CircleCheckBig, Wand2 } from 'lucide-react'
import { useActions, useStudy } from '../state/StudyContext.jsx'
import { useUIActions } from '../state/UIContext.jsx'
import { needsAttention } from '../lib/stats.js'
import { useToast } from '../state/ToastContext.jsx'
import TaskRow from './TaskRow.jsx'

/** Pending tasks that are overdue or sit on a day that is no longer available, with one-click fixes. */
export default function OverduePanel({ limit = 5 }) {
  const { data, today } = useStudy()
  const actions = useActions()
  const { navigate } = useUIActions()
  const toast = useToast()
  const { tasks, subjects, lessons, settings } = data
  const items = tasks.filter((t) => needsAttention(t, settings, today))
  if (!items.length) return null

  const subjectOf = (id) => subjects.find((s) => s.id === id)
  const lessonOf = (id) => lessons.find((l) => l.id === id)
  const replanThese = () => {
    const plan = actions.runPlan({ onlyIds: new Set(items.map((t) => t.id)) })
    if (plan.stats.unplaced) toast.error(`${plan.stats.unplaced} مهمة ماقدرناش نلاقي لها يوم. افتح المخطط الذكي.`)
    else toast.success(`اتوزعت ${plan.stats.placed} مهمة على أيام متاحة`)
  }

  return (
    <section className="panel attention-panel" aria-labelledby="attention-title">
      <div className="panel-head">
        <div>
          <h3 id="attention-title">محتاجة انتباه ({items.length})</h3>
          <p>مهام متأخرة أو واقعة على يوم مبقاش متاح.</p>
        </div>
        <button type="button" className="secondary-btn" onClick={replanThese}><Wand2 size={16} /> وزّعها تلقائيًا</button>
      </div>
      {items.slice(0, limit).map((t) => (
        <TaskRow
          key={t.id}
          task={t}
          subject={subjectOf(t.subjectId)}
          lesson={lessonOf(t.lessonId)}
          today={today}
          settings={settings}
          showDate
          compact
          extra={
            <button type="button" className="text-btn small" onClick={() => actions.moveToNextAvailable(t.id)}>
              <CalendarClock size={14} /> أقرب يوم متاح
            </button>
          }
        />
      ))}
      {items.length > limit && (
        <button type="button" className="text-btn" onClick={() => navigate('tasks', { filter: 'attention' })}>
          <CircleCheckBig size={15} /> عرض كل المتأخر ({items.length})
        </button>
      )}
    </section>
  )
}
