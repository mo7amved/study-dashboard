// One single place that decides whether a day can hold study tasks.
// Calendar, planner, forms and settings all use these functions so they can never disagree.
import { PROTECTED_DATES } from './constants.js'
import { addDays, diffDays, isValidISO, timeToMinutes, isValidTime, weekday } from './dates.js'

const FALLBACK_ANCHOR = '2026-12-04'

export function unavailableSet(settings) {
  const set = new Set(Array.isArray(settings?.excludedDates) ? settings.excludedDates : [])
  for (const d of Object.keys(PROTECTED_DATES)) set.add(d)
  return set
}

/** Is this date a Friday that is off according to the Friday settings? Only Fridays can be off. */
export function isFridayOff(iso, settings) {
  if (!settings?.fridayOff) return false
  if (weekday(iso) !== 5) return false
  if (!settings.alternateFriday) return true
  const anchor = isValidISO(settings.fridayAnchor) && weekday(settings.fridayAnchor) === 5 ? settings.fridayAnchor : FALLBACK_ANCHOR
  const weeks = Math.round(diffDays(anchor, iso) / 7)
  return Math.abs(weeks) % 2 === 0
}

/** { available, reason: null | 'protected' | 'event' | 'friday', label } */
export function dayStatus(iso, settings, set = unavailableSet(settings)) {
  if (PROTECTED_DATES[iso]) return { available: false, reason: 'protected', label: PROTECTED_DATES[iso] }
  if (set.has(iso)) return { available: false, reason: 'event', label: settings?.dateNotes?.[iso] || 'يوم غير متاح' }
  if (isFridayOff(iso, settings)) return { available: false, reason: 'friday', label: 'يوم راحة (جمعة)' }
  return { available: true, reason: null, label: '' }
}

export const isAvailable = (iso, settings, set) => dayStatus(iso, settings, set).available

/** First available day on/after `from` (or null). */
export function nextAvailableDay(from, settings, limit = 800) {
  const set = unavailableSet(settings)
  let cur = from
  for (let i = 0; i < limit; i++) {
    if (isAvailable(cur, settings, set)) return cur
    cur = addDays(cur, 1)
  }
  return null
}

export function availableDays(from, to, settings, limit = 1000) {
  const set = unavailableSet(settings)
  const out = []
  let cur = from
  while (cur <= to && out.length < limit) {
    if (isAvailable(cur, settings, set)) out.push(cur)
    cur = addDays(cur, 1)
  }
  return out
}

/** Length of the daily study window in minutes (0 if the window is invalid). */
export function studyWindowMinutes(settings) {
  if (!isValidTime(settings?.studyStart) || !isValidTime(settings?.studyEnd)) return 0
  return Math.max(0, timeToMinutes(settings.studyEnd) - timeToMinutes(settings.studyStart))
}

/** The real daily limit: the smaller of the chosen limit and the study window. */
export function effectiveCapacity(settings) {
  const chosen = Number(settings?.dailyCapacity) > 0 ? Number(settings.dailyCapacity) : 210
  const win = studyWindowMinutes(settings)
  return win > 0 ? Math.min(chosen, win) : chosen
}
