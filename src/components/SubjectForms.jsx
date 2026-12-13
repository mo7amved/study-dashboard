import React, { useState } from 'react'
import { Plus, Save } from 'lucide-react'
import { SUBJECT_COLORS } from '../lib/constants.js'
import { useActions, useStudy } from '../state/StudyContext.jsx'
import { useUIActions } from '../state/UIContext.jsx'
import { normalizeText } from '../lib/text.js'
import { Field } from './fields.jsx'

export function SubjectForm({ subject = null }) {
  const { data } = useStudy()
  const actions = useActions()
  const { closeModal } = useUIActions()
  const [name, setName] = useState(subject?.name ?? '')
  const [color, setColor] = useState(subject?.color ?? SUBJECT_COLORS[data.subjects.length % SUBJECT_COLORS.length])
  const [error, setError] = useState('')

  const submit = (e) => {
    e.preventDefault()
    const clean = name.trim()
    if (!clean) { setError('اكتب اسم المادة.'); return }
    if (data.subjects.some((s) => s.id !== subject?.id && normalizeText(s.name) === normalizeText(clean))) { setError('فيه مادة بنفس الاسم.'); return }
    if (subject) actions.updateSubject(subject.id, clean, color)
    else actions.addSubject(clean, color)
    closeModal()
  }

  return (
    <form className="form" onSubmit={submit} noValidate>
      <Field label="اسم المادة" error={error}>
        {(p) => <input {...p} value={name} maxLength={60} placeholder="مثال: الفيزياء" onChange={(e) => { setName(e.target.value); setError('') }} data-autofocus />}
      </Field>
      <fieldset className="color-picker">
        <legend>اللون</legend>
        <div className="swatches">
          {SUBJECT_COLORS.map((c) => (
            <label key={c} className={`swatch ${color === c ? 'selected' : ''}`} style={{ background: c }}>
              <input type="radio" name="color" value={c} checked={color === c} onChange={() => setColor(c)} aria-label={`لون ${c}`} />
            </label>
          ))}
          <label className="swatch custom" title="لون مخصص">
            <input type="color" value={color} onChange={(e) => setColor(e.target.value)} aria-label="لون مخصص" />
          </label>
        </div>
      </fieldset>
      <button className="primary-btn full" type="submit">{subject ? <><Save size={17} /> حفظ المادة</> : <><Plus size={17} /> إضافة المادة</>}</button>
    </form>
  )
}

export function LessonForm({ subjectId, lesson = null }) {
  const actions = useActions()
  const { closeModal } = useUIActions()
  const [title, setTitle] = useState(lesson?.title ?? '')
  const [error, setError] = useState('')

  const submit = (e) => {
    e.preventDefault()
    if (!title.trim()) { setError('اكتب اسم الدرس.'); return }
    if (lesson) actions.updateLesson(lesson.id, title)
    else actions.addLesson(subjectId, title)
    closeModal()
  }
  return (
    <form className="form" onSubmit={submit} noValidate>
      <Field label="اسم الدرس" error={error}>
        {(p) => <input {...p} value={title} maxLength={120} placeholder="مثال: الدرس الأول - الجمع" onChange={(e) => { setTitle(e.target.value); setError('') }} data-autofocus />}
      </Field>
      <button className="primary-btn full" type="submit">{lesson ? <><Save size={17} /> حفظ الدرس</> : <><Plus size={17} /> إضافة الدرس</>}</button>
    </form>
  )
}
