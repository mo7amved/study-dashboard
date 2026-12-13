// The smart planner. Pure functions only: nothing here touches React, LocalStorage or the clock,
// which makes the algorithm easy to test.
import { addDays, diffDays, isValidISO } from './dates.js'
import { dayStatus, effectiveCapacity, unavailableSet } from './availability.js'

export const PRIORITY_WEIGHT = { high: 3, normal: 2, low: 1 }
export const priorityScore = (t) => (PRIORITY_WEIGHT[t.priority] ?? 2) + (t.kind === 'backlog' ? 1 : 0)

const URGENT_WINDOW_DAYS = 7 // a personal deadline closer than this jumps the queue
const MAX_HORIZON_DAYS = 730

/**
 * Order used by the planner:
 *  1. tasks with a personal deadline in the next 7 days (earliest deadline first)
 *  2. everything else by priority (backlog gets +1), then by earliest deadline, then oldest first
 */
export function comparePlanning(today) {
  const urgent = (t) => isValidISO(t.deadline) && diffDays(today, t.deadline) <= URGENT_WINDOW_DAYS
  return (a, b) => {
    const ua = urgent(a)
    const ub = urgent(b)
    if (ua !== ub) return ua ? -1 : 1
    if (ua && ub && a.deadline !== b.deadline) return a.deadline < b.deadline ? -1 : 1
    const p = priorityScore(b) - priorityScore(a)
    if (p) return p
    const da = isValidISO(a.deadline) ? a.deadline : '9999-12-31'
    const db = isValidISO(b.deadline) ? b.deadline : '9999-12-31'
    if (da !== db) return da < db ? -1 : 1
    if (a.createdAt !== b.createdAt) return a.createdAt < b.createdAt ? -1 : 1
    return a.id < b.id ? -1 : a.id > b.id ? 1 : 0
  }
}

/** The date a task should be finished by: its own deadline, else backlog deadline / end goal. */
export function targetDate(task, settings) {
  if (isValidISO(task.deadline)) return task.deadline
  const d = task.kind === 'backlog' ? settings.deadline : settings.endGoal
  return isValidISO(d) ? d : null
}

/**
 * planSchedule never mutates its input. It returns:
 *  - assignments: [{ id, date, late }]  (late = placed after the task's target date)
 *  - unplaced:    [{ id, reason }]      reason: too_long | deadline_passed | deadline_full | no_room
 *  - stats
 * Rules: completed tasks are never moved; locked tasks (valid, future, available date) are never moved;
 * unavailable days and Fridays that are off are never used; the daily limit is never exceeded.
 */
export function planSchedule({ tasks, settings, today, onlyIds = null }) {
  const unavailable = unavailableSet(settings)
  const cap = effectiveCapacity(settings)
  const isAvail = (d) => dayStatus(d, settings, unavailable).available

  const pending = tasks.filter((t) => !t.done)
  const isFixed = (t) => t.locked && isValidISO(t.scheduled) && t.scheduled >= today && isAvail(t.scheduled)
  const movable = pending.filter((t) => !isFixed(t) && (!onlyIds || onlyIds.has(t.id)))
  const movableIds = new Set(movable.map((t) => t.id))

  // Minutes already taken on each day by tasks that will not move (done today/future, locked, outside scope)
  const load = new Map()
  for (const t of tasks) {
    if (movableIds.has(t.id)) continue
    if (isValidISO(t.scheduled) && t.scheduled >= today) load.set(t.scheduled, (load.get(t.scheduled) || 0) + t.minutes)
  }

  // Search horizon
  const ends = [settings.endGoal, settings.deadline].filter(isValidISO)
  for (const t of movable) if (isValidISO(t.deadline)) ends.push(t.deadline)
  let horizon = ends.length ? ends.reduce((a, b) => (a > b ? a : b)) : addDays(today, 60)
  if (horizon < today) horizon = addDays(today, 60)
  const hardLimit = addDays(today, MAX_HORIZON_DAYS)
  if (horizon > hardLimit) horizon = hardLimit

  const days = []
  for (let d = today; d <= horizon; d = addDays(d, 1)) if (isAvail(d)) days.push(d)

  const findDay = (minutes, lastDay) => {
    for (const d of days) {
      if (d > lastDay) return null
      if ((load.get(d) || 0) + minutes <= cap) return d
    }
    return null
  }

  const assignments = []
  const unplaced = []
  const ordered = [...movable].sort(comparePlanning(today))

  for (const t of ordered) {
    if (t.minutes > cap) {
      unplaced.push({ id: t.id, reason: 'too_long' })
      continue
    }
    const personal = isValidISO(t.deadline) ? t.deadline : null
    const target = targetDate(t, settings)
    let date = findDay(t.minutes, target || horizon)
    let late = false
    if (!date && !personal) {
      date = findDay(t.minutes, horizon)
      late = !!date && !!target
    }
    if (!date) {
      unplaced.push({ id: t.id, reason: personal ? (personal < today ? 'deadline_passed' : 'deadline_full') : 'no_room' })
      continue
    }
    load.set(date, (load.get(date) || 0) + t.minutes)
    assignments.push({ id: t.id, date, late })
  }

  const byId = new Map(tasks.map((t) => [t.id, t]))
  return {
    assignments,
    unplaced,
    stats: {
      considered: movable.length,
      placed: assignments.length,
      moved: assignments.filter((a) => byId.get(a.id)?.scheduled !== a.date).length,
      late: assignments.filter((a) => a.late).length,
      unplaced: unplaced.length,
      capacity: cap,
    },
  }
}

export const UNPLACED_REASONS = {
  too_long: 'المهمة أطول من الحد اليومي — قسّمها لمهام أصغر.',
  deadline_passed: 'الموعد النهائي للمهمة عدّى — عدّل الموعد.',
  deadline_full: 'مفيش وقت فاضي قبل الموعد النهائي للمهمة.',
  no_room: 'مفيش أيام متاحة كفاية لحد نهاية الخطة.',
}
