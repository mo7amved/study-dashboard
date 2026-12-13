// Validation for the task form (pure so it can be tested).
import { MAX_TASK_MINUTES, MIN_TASK_MINUTES } from './constants.js'
import { dayStatus, effectiveCapacity } from './availability.js'
import { isValidISO } from './dates.js'

/**
 * fields: strings straight from the form. ctx: { settings, today, original (task being edited or null) }
 * Returns an object of error messages; empty object means valid.
 */
export function validateTaskFields(fields, { settings, today, original = null }) {
  const errors = {}
  const title = (fields.title || '').trim()
  if (!title) errors.title = 'اكتب اسم المهمة.'
  else if (title.length > 120) errors.title = 'الاسم طويل جدًا (120 حرف بالكثير).'

  const minutes = Number(fields.minutes)
  const cap = effectiveCapacity(settings)
  if (fields.minutes === '' || !Number.isInteger(minutes)) errors.minutes = 'اكتب عدد دقايق صحيح.'
  else if (minutes < MIN_TASK_MINUTES) errors.minutes = `أقل مدة ${MIN_TASK_MINUTES} دقايق.`
  else if (minutes > MAX_TASK_MINUTES) errors.minutes = `أقصى مدة ${MAX_TASK_MINUTES} دقيقة.`
  else if (minutes > cap) errors.minutes = `المدة أكبر من الحد اليومي (${cap} دقيقة). قسّم المهمة أو زوّد الحد في الإعدادات.`

  const isDone = original?.done === true
  if (fields.scheduled) {
    if (!isValidISO(fields.scheduled)) errors.scheduled = 'تاريخ غير صحيح.'
    else if (!isDone) {
      const status = dayStatus(fields.scheduled, settings)
      const changed = fields.scheduled !== original?.scheduled
      if (!status.available) errors.scheduled = `اليوم ده غير متاح (${status.label}). اختار يوم تاني.`
      else if (changed && fields.scheduled < today) errors.scheduled = 'التاريخ ده عدّى.'
    }
  }

  if (fields.deadline) {
    if (!isValidISO(fields.deadline)) errors.deadline = 'تاريخ غير صحيح.'
    else if (!isDone && fields.deadline !== original?.deadline && fields.deadline < today) errors.deadline = 'الموعد النهائي عدّى.'
    else if (fields.scheduled && isValidISO(fields.scheduled) && fields.scheduled > fields.deadline) {
      errors.deadline = 'الموعد النهائي لازم يكون في نفس يوم المهمة أو بعده.'
    }
  }
  return errors
}
