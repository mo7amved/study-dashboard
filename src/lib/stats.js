// Derived numbers for the dashboard / analytics. Everything is computed from real data.
import { addDays, diffDays, isValidISO } from './dates.js'
import { availableDays, dayStatus, effectiveCapacity } from './availability.js'
import { targetDate } from './planner.js'

export const isOverdue = (t, today) =>
  !t.done && ((isValidISO(t.scheduled) && t.scheduled < today) || (isValidISO(t.deadline) && t.deadline < today))

/** Pending task placed on a day that is not available any more (event added later, settings changed...). */
export const isConflict = (t, settings, today) => {
  if (t.done || !isValidISO(t.scheduled) || t.scheduled < today) return false
  return !dayStatus(t.scheduled, settings).available
}

/** Scheduled after its own deadline / backlog deadline. */
export const isLate = (t, settings) => {
  if (t.done || !isValidISO(t.scheduled)) return false
  const target = targetDate(t, settings)
  return !!target && t.scheduled > target
}

export const needsAttention = (t, settings, today) => isOverdue(t, today) || isConflict(t, settings, today)

export const minutesOn = (sessions, date) => sessions.filter((s) => s.date === date).reduce((a, s) => a + s.minutes, 0)
export const doneOn = (tasks, date) => tasks.filter((t) => t.done && t.completedAt === date).length

export function lastDays(today, n) {
  return Array.from({ length: n }, (_, i) => addDays(today, i - (n - 1)))
}

/** Days in a row (ending today, or yesterday if nothing yet today) with a finished task or a focus session. */
export function streak(tasks, sessions, today) {
  const active = new Set()
  for (const t of tasks) if (t.done && isValidISO(t.completedAt)) active.add(t.completedAt)
  for (const s of sessions) active.add(s.date)
  let cur = active.has(today) ? today : addDays(today, -1)
  let n = 0
  while (active.has(cur)) { n++; cur = addDays(cur, -1) }
  return n
}

/** Will the remaining backlog fit before the backlog deadline? */
export function backlogForecast({ tasks, settings, today }) {
  const remaining = tasks.filter((t) => !t.done && t.kind === 'backlog').reduce((a, t) => a + t.minutes, 0)
  const deadline = settings.deadline
  const cap = effectiveCapacity(settings)
  if (remaining === 0) return { status: 'done', remaining, days: 0, capacity: 0, perDay: 0 }
  if (!isValidISO(deadline) || deadline < today) return { status: 'expired', remaining, days: 0, capacity: 0, perDay: 0 }
  const days = availableDays(today, deadline, settings).length
  const capacity = days * cap
  const perDay = days ? Math.ceil(remaining / days) : remaining
  let status = 'ok'
  if (capacity < remaining) status = 'behind'
  else if (remaining > capacity * 0.85) status = 'tight'
  return { status, remaining, days, capacity, perDay, daysLeft: diffDays(today, deadline) }
}

export function subjectProgress(subject, tasks, lessons) {
  const ts = tasks.filter((t) => t.subjectId === subject.id)
  const ls = lessons.filter((l) => l.subjectId === subject.id)
  const done = ts.filter((t) => t.done).length
  return { total: ts.length, done, lessons: ls.length, lessonsDone: ls.filter((l) => l.done).length, percent: ts.length ? Math.round((done / ts.length) * 100) : 0 }
}

