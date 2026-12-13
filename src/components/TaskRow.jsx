import React, { memo } from 'react'
import { AlarmClock, CalendarX2, Check, Clock3, Flag, Lock, Pencil, Trash2, TriangleAlert } from 'lucide-react'
import { KIND_LABELS, PRIORITIES, PRIORITY_LABELS } from '../lib/constants.js'
import { durationLabel, formatDate } from '../lib/dates.js'
import { isConflict, isLate, isOverdue } from '../lib/stats.js'
import { useActions } from '../state/StudyContext.jsx'
import { useUIActions } from '../state/UIContext.jsx'

/**
 * One task line. Memoised: it only re-renders when its own props change.
 * `extra` is an optional slot for extra buttons (e.g. "move to nearest day").
 */
function TaskRow({ task, subject, lesson, today, settings, showDate = false, compact = false, extra = null }) {
  const actions = useActions()
  const { openModal } = useUIActions()
  const overdue = isOverdue(task, today)
  const conflict = isConflict(task, settings, today)
  const late = isLate(task, settings)

  return (
    <div className={`task-row ${task.done ? 'is-done' : ''} ${overdue ? 'is-overdue' : ''} ${compact ? 'compact' : ''}`}>
      <button
        type="button"
        role="checkbox"
        aria-checked={task.done}
        className={`check ${task.done ? 'checked' : ''}`}
        onClick={() => actions.toggleTask(task.id)}
        aria-label={`${task.done ? 'إلغاء إنجاز' : 'إنجاز'}: ${task.title}`}
      >
        {task.done && <Check size={15} aria-hidden="true" />}
      </button>

      <div className="task-main">
        <strong>{task.title}</strong>
        <div className="task-meta">
          <span className="subject-chip">
            <i className="dot" style={{ background: subject?.color || '#aaa' }} aria-hidden="true" />
            {subject?.name || 'بدون مادة'}
          </span>
          {lesson && <span>درس: {lesson.title}</span>}
          <span>{KIND_LABELS[task.kind]}</span>
          <span><Clock3 size={12} aria-hidden="true" /> {durationLabel(task.minutes)}</span>
          {showDate && task.scheduled && <span>{formatDate(task.scheduled)}</span>}
          {showDate && !task.scheduled && !task.done && <span className="muted-chip">غير موزعة</span>}
          {task.deadline && <span className={`badge ${!task.done && task.deadline < today ? 'badge-danger' : 'badge-soft'}`}><Flag size={11} aria-hidden="true" /> الموعد: {formatDate(task.deadline, { day: 'numeric', month: 'short' })}</span>}
          {task.locked && <span className="badge badge-soft"><Lock size={11} aria-hidden="true" /> مثبّتة</span>}
          {overdue && <span className="badge badge-danger"><AlarmClock size={11} aria-hidden="true" /> متأخرة</span>}
          {conflict && <span className="badge badge-danger"><CalendarX2 size={11} aria-hidden="true" /> على يوم غير متاح</span>}
          {late && !overdue && <span className="badge badge-warn"><TriangleAlert size={11} aria-hidden="true" /> بعد الموعد</span>}
        </div>
      </div>

      {extra}

      <select
        className={`priority-select p-${task.priority}`}
        value={task.priority}
        aria-label={`أولوية المهمة: ${task.title}`}
        onChange={(e) => actions.quickUpdateTask(task.id, { priority: e.target.value })}
      >
        {PRIORITIES.map((p) => <option key={p} value={p}>{PRIORITY_LABELS[p]}</option>)}
      </select>

      <div className="row-actions">
        <button type="button" className="icon-btn subtle" onClick={() => openModal({ type: 'task', task })} aria-label={`تعديل: ${task.title}`} title="تعديل"><Pencil size={15} /></button>
        <button
          type="button"
          className="icon-btn subtle danger"
          onClick={() => actions.deleteTask(task.id)}
          aria-label={`حذف: ${task.title}`}
          title="حذف"
        ><Trash2 size={15} /></button>
      </div>
    </div>
  )
}

export default memo(TaskRow)
