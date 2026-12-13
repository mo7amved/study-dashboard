// Turns the tasks of one day into time slots inside the study window (e.g. 15:00 -> 19:00).
import { isValidTime, minutesToTime, timeToMinutes } from './dates.js'
import { PRIORITY_WEIGHT } from './planner.js'

/** Stable order (priority, then creation) so completing a task never shifts the other slots. */
export function buildDaySchedule(dayTasks, settings) {
  const startMin = isValidTime(settings?.studyStart) ? timeToMinutes(settings.studyStart) : 15 * 60
  const endMin = isValidTime(settings?.studyEnd) ? timeToMinutes(settings.studyEnd) : 19 * 60
  const sorted = [...dayTasks].sort(
    (a, b) =>
      (PRIORITY_WEIGHT[b.priority] ?? 2) - (PRIORITY_WEIGHT[a.priority] ?? 2) ||
      String(a.createdAt).localeCompare(String(b.createdAt)) ||
      String(a.id).localeCompare(String(b.id)),
  )
  let cursor = startMin
  return sorted.map((task) => {
    const start = cursor
    const end = cursor + task.minutes
    cursor = end
    return { task, start: minutesToTime(start), end: minutesToTime(end), overflow: end > endMin }
  })
}
