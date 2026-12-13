import React, { useMemo, useState } from 'react'
import { Plus, Save } from 'lucide-react'
import { KINDS, KIND_LABELS, PRIORITIES, PRIORITY_LABELS } from '../lib/constants.js'
import { effectiveCapacity, nextAvailableDay } from '../lib/availability.js'
import { validateTaskFields } from '../lib/validation.js'
import { useActions, useStudy } from '../state/StudyContext.jsx'
import { useUIActions } from '../state/UIContext.jsx'
import { Field } from './fields.jsx'

/** Add / edit a task. Defined at module level on purpose: it must never be re-created on parent renders. */
export default function TaskForm({ task = null, defaults = {} }) {
  const { data, today } = useStudy()
  const actions = useActions()
  const { closeModal } = useUIActions()
  const { subjects, lessons, settings } = data
  const editing = !!task

  const [f, setF] = useState(() => ({
    title: task?.title ?? defaults.title ?? '',
    subjectId: task?.subjectId ?? defaults.subjectId ?? subjects[0]?.id ?? '',
    lessonId: task?.lessonId ?? defaults.lessonId ?? '',
    kind: task?.kind ?? defaults.kind ?? 'backlog',
    minutes: String(task?.minutes ?? defaults.minutes ?? 45),
    priority: task?.priority ?? 'normal',
    scheduled: task ? task.scheduled ?? '' : defaults.scheduled ?? nextAvailableDay(today, settings) ?? '',
    deadline: task?.deadline ?? '',
    locked: task?.locked ?? false,
  }))
  const [errors, setErrors] = useState({})
  const set = (key) => (e) => {
    const value = e.target.type === 'checkbox' ? e.target.checked : e.target.value
    setF((p) => ({ ...p, [key]: value, ...(key === 'subjectId' ? { lessonId: '' } : {}) }))
    if (errors[key]) setErrors((p) => ({ ...p, [key]: undefined }))
  }
  const subjectLessons = useMemo(() => lessons.filter((l) => l.subjectId === f.subjectId), [lessons, f.subjectId])

  const submit = (e) => {
    e.preventDefault()
    const errs = validateTaskFields(f, { settings, today, original: task })
    if (Object.keys(errs).length) { setErrors(errs); return }
    const fields = {
      title: f.title.trim(),
      subjectId: f.subjectId,
      lessonId: f.lessonId || null,
      kind: f.kind,
      minutes: Number(f.minutes),
      priority: f.priority,
      scheduled: f.scheduled || null,
      deadline: f.deadline || null,
      locked: !!f.scheduled && f.locked,
    }
    if (editing) actions.updateTask(task.id, fields)
    else actions.addTask(fields)
    closeModal()
  }

  return (
    <form className="form" onSubmit={submit} noValidate>
      <Field label="اسم المهمة" error={errors.title}>
        {(p) => <input {...p} name="title" value={f.title} onChange={set('title')} placeholder="مثال: مذاكرة درس الثورة..." maxLength={120} data-autofocus />}
      </Field>
      <div className="form-grid">
        <Field label="المادة">
          {(p) => (
            <select {...p} name="subjectId" value={f.subjectId} onChange={set('subjectId')}>
              {subjects.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
              {!subjects.some((s) => s.id === f.subjectId) && <option value={f.subjectId}>بدون مادة</option>}
            </select>
          )}
        </Field>
        <Field label="النوع">
          {(p) => <select {...p} name="kind" value={f.kind} onChange={set('kind')}>{KINDS.map((k) => <option key={k} value={k}>{KIND_LABELS[k]}</option>)}</select>}
        </Field>
      </div>
      {subjectLessons.length > 0 && (
        <Field label="الدرس (اختياري)">
          {(p) => (
            <select {...p} name="lessonId" value={f.lessonId} onChange={set('lessonId')}>
              <option value="">بدون درس محدد</option>
              {subjectLessons.map((l) => <option key={l.id} value={l.id}>{l.title}</option>)}
            </select>
          )}
        </Field>
      )}
      <div className="form-grid">
        <Field label="المدة بالدقائق" error={errors.minutes} hint={`الحد اليومي الحالي ${effectiveCapacity(settings)} دقيقة`}>
          {(p) => <input {...p} name="minutes" type="number" inputMode="numeric" min="5" value={f.minutes} onChange={set('minutes')} />}
        </Field>
        <Field label="الأولوية">
          {(p) => <select {...p} name="priority" value={f.priority} onChange={set('priority')}>{PRIORITIES.map((x) => <option key={x} value={x}>{PRIORITY_LABELS[x]}</option>)}</select>}
        </Field>
      </div>
      <div className="form-grid">
        <Field label="التاريخ المقترح" error={errors.scheduled} hint="سيبه فاضي والمخطط الذكي هيختار يوم مناسب.">
          {(p) => <input {...p} name="scheduled" type="date" value={f.scheduled} onChange={set('scheduled')} />}
        </Field>
        <Field label="الموعد النهائي (اختياري)" error={errors.deadline}>
          {(p) => <input {...p} name="deadline" type="date" value={f.deadline} onChange={set('deadline')} />}
        </Field>
      </div>
      <label className="check-row">
        <input type="checkbox" checked={f.locked} onChange={set('locked')} disabled={!f.scheduled} />
        <span>ثبّت التاريخ (المخطط الذكي مش هينقل المهمة دي)</span>
      </label>
      <button className="primary-btn full" type="submit">
        {editing ? <><Save size={17} /> حفظ التعديلات</> : <><Plus size={17} /> إضافة المهمة</>}
      </button>
    </form>
  )
}
