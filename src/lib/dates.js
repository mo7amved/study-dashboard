// Date helpers. Dates are plain 'YYYY-MM-DD' strings. All arithmetic is done in UTC so that
// daylight-saving changes (Egypt uses DST) can never shift a day or break "every second Friday".

export const pad = (n) => String(n).padStart(2, '0')
export const toISO = (y, m, d) => `${y}-${pad(m)}-${pad(d)}`

export function todayISO(now = new Date()) {
  return toISO(now.getFullYear(), now.getMonth() + 1, now.getDate())
}

export function isValidISO(s) {
  if (typeof s !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false
  const [y, m, d] = s.split('-').map(Number)
  const dt = new Date(Date.UTC(y, m - 1, d))
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d
}

const toUTC = (iso) => {
  const [y, m, d] = iso.split('-').map(Number)
  return Date.UTC(y, m - 1, d)
}

export function addDays(iso, n) {
  const dt = new Date(toUTC(iso) + n * 86400000)
  return toISO(dt.getUTCFullYear(), dt.getUTCMonth() + 1, dt.getUTCDate())
}

/** Number of days from a to b (b - a). */
export const diffDays = (a, b) => Math.round((toUTC(b) - toUTC(a)) / 86400000)

/** 0 = Sunday ... 5 = Friday ... 6 = Saturday */
export const weekday = (iso) => new Date(toUTC(iso)).getUTCDay()

export const maxISO = (a, b) => (a >= b ? a : b)
export const minISO = (a, b) => (a <= b ? a : b)

export function eachDay(from, to, limit = 1000) {
  const out = []
  let cur = from
  while (cur <= to && out.length < limit) {
    out.push(cur)
    cur = addDays(cur, 1)
  }
  return out
}

/** Weeks (Saturday first, like the Egyptian week) covering a month. month is 0-11. */
export function monthMatrix(year, month) {
  const first = toISO(year, month + 1, 1)
  const offset = (weekday(first) + 1) % 7 // Saturday -> 0
  const last = addDays(toISO(month === 11 ? year + 1 : year, month === 11 ? 1 : month + 2, 1), -1)
  let cursor = addDays(first, -offset)
  const weeks = []
  while (cursor <= last) {
    const week = []
    for (let i = 0; i < 7; i++) {
      week.push({ iso: cursor, inMonth: cursor.slice(0, 7) === first.slice(0, 7) })
      cursor = addDays(cursor, 1)
    }
    weeks.push(week)
  }
  return weeks
}

export const WEEKDAYS_SAT_FIRST = ['السبت', 'الأحد', 'الإثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة']

const formatters = new Map()
function formatter(opts) {
  const key = JSON.stringify(opts)
  if (!formatters.has(key)) formatters.set(key, new Intl.DateTimeFormat('ar-EG', { ...opts, timeZone: 'UTC' }))
  return formatters.get(key)
}

export function formatDate(iso, opts = { weekday: 'long', day: 'numeric', month: 'short' }) {
  if (!isValidISO(iso)) return ''
  return formatter(opts).format(new Date(toUTC(iso)))
}
export const formatWeekday = (iso) => formatDate(iso, { weekday: 'long' })
export const formatShortWeekday = (iso) => formatDate(iso, { weekday: 'short' })
export const formatMonthYear = (year, month) => formatter({ month: 'long', year: 'numeric' }).format(new Date(Date.UTC(year, month, 1)))
export const formatFull = (iso) => formatDate(iso, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })

// ---- time of day ('HH:MM') ----
export const isValidTime = (s) => typeof s === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(s)
export const timeToMinutes = (s) => {
  const [h, m] = s.split(':').map(Number)
  return h * 60 + m
}
export const minutesToTime = (mins) => `${pad(Math.floor(mins / 60) % 24)}:${pad(mins % 60)}`

/** 90 -> "1 س 30 د" */
export function durationLabel(n) {
  const m = Math.max(0, Math.round(Number(n) || 0))
  if (m < 60) return `${m} د`
  const h = Math.floor(m / 60)
  const r = m % 60
  return r ? `${h} س ${r} د` : `${h} س`
}

export const uid = () =>
  (globalThis.crypto?.randomUUID?.() ?? `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`).slice(0, 12)
