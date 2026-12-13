import React, { useEffect, useId, useState } from 'react'
import { isValidISO, isValidTime } from '../lib/dates.js'

/** Label + control + error/hint wiring. Usage: <Field label error>{(p) => <input {...p} />}</Field> */
export function Field({ label, error, hint, children, className = '' }) {
  const id = useId()
  const msgId = `${id}-msg`
  const props = { id, 'aria-invalid': error ? 'true' : undefined, 'aria-describedby': error || hint ? msgId : undefined }
  return (
    <div className={`field ${error ? 'has-error' : ''} ${className}`}>
      <label htmlFor={id}>{label}</label>
      {children(props)}
      {(error || hint) && <small id={msgId} className={error ? 'field-error' : 'field-hint'} role={error ? 'alert' : undefined}>{error || hint}</small>}
    </div>
  )
}

export const intParser = (min, max) => (raw) => {
  const n = Number(raw)
  if (raw === '' || !Number.isInteger(n) || n < min || n > max) return { ok: false, error: `اكتب رقم صحيح من ${min} إلى ${max}.` }
  return { ok: true, value: n }
}
export const dateParser = (validate) => (raw) => {
  if (!isValidISO(raw)) return { ok: false, error: 'اختار تاريخ صحيح.' }
  const msg = validate?.(raw)
  return msg ? { ok: false, error: msg } : { ok: true, value: raw }
}
export const timeParser = (validate) => (raw) => {
  if (!isValidTime(raw)) return { ok: false, error: 'اختار وقت صحيح.' }
  const msg = validate?.(raw)
  return msg ? { ok: false, error: msg } : { ok: true, value: raw }
}

/**
 * A settings input that only saves VALID values. While you type something invalid you see the reason,
 * nothing is saved, and on blur it goes back to the last good value.
 */
export function DraftField({ label, type = 'text', value, parse, onCommit, hint, inputProps = {} }) {
  const [draft, setDraft] = useState(String(value ?? ''))
  const [error, setError] = useState('')
  useEffect(() => { setDraft(String(value ?? '')); setError('') }, [value])

  const onChange = (e) => {
    const raw = e.target.value
    setDraft(raw)
    const res = parse(raw)
    if (!res.ok) { setError(res.error); return }
    setError('')
    if (res.value !== value) onCommit(res.value)
  }
  const onBlur = () => { if (error) { setDraft(String(value ?? '')); setError('') } }

  return (
    <Field label={label} error={error} hint={hint}>
      {(p) => <input {...p} type={type} value={draft} onChange={onChange} onBlur={onBlur} {...inputProps} />}
    </Field>
  )
}
