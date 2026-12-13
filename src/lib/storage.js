// Safe loading / saving / validation of the app data.
// - Old data (the first version of the app) is migrated, never thrown away.
// - Broken or hand-edited data is repaired field by field; items that can not be repaired are counted and dropped.
// - If the stored text is not valid JSON at all, a copy is kept under another key before starting fresh.
import {
  DEFAULT_SETTINGS, DEFAULT_SUBJECTS, KINDS, MAX_TASK_MINUTES, MIN_TASK_MINUTES, PRIORITIES,
  PROTECTED_DATES, SCHEMA_VERSION, STORAGE_KEY, SUBJECT_COLORS,
} from './constants.js'
import { isValidISO, isValidTime, timeToMinutes, todayISO, uid, weekday } from './dates.js'

const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v)
const str = (v, max) => (typeof v === 'string' ? v.trim().slice(0, max) : '')
const clampInt = (v, min, max, fallback) => {
  const n = Math.round(Number(v))
  if (!Number.isFinite(n)) return fallback
  return Math.min(max, Math.max(min, n))
}
const sortedUnique = (arr) => [...new Set(arr)].sort()

export function createDefaultState(today = todayISO()) {
  return {
    version: SCHEMA_VERSION,
    subjects: DEFAULT_SUBJECTS.map((s) => ({ ...s })),
    lessons: [],
    tasks: [],
    settings: sanitizeSettings({}).settings,
    completedSessions: [],
    createdAt: today,
  }
}

export function sanitizeSettings(raw, fallback = DEFAULT_SETTINGS) {
  const r = isObj(raw) ? raw : {}
  const f = { ...DEFAULT_SETTINGS, ...(isObj(fallback) ? fallback : {}) }
  let repaired = 0
  const pick = (ok, value, def) => {
    if (ok) return value
    if (value !== undefined) repaired++
    return def
  }

  let studyStart = pick(isValidTime(r.studyStart), r.studyStart, f.studyStart)
  let studyEnd = pick(isValidTime(r.studyEnd), r.studyEnd, f.studyEnd)
  if (timeToMinutes(studyEnd) <= timeToMinutes(studyStart)) {
    studyStart = DEFAULT_SETTINGS.studyStart
    studyEnd = DEFAULT_SETTINGS.studyEnd
    repaired++
  }

  let excluded = Array.isArray(r.excludedDates) ? r.excludedDates.filter(isValidISO) : f.excludedDates
  if (Array.isArray(r.excludedDates) && excluded.length !== r.excludedDates.length) repaired++
  excluded = sortedUnique([...excluded, ...Object.keys(PROTECTED_DATES)])

  const notesIn = isObj(r.dateNotes) ? r.dateNotes : isObj(f.dateNotes) ? f.dateNotes : {}
  const dateNotes = {}
  for (const d of excluded) {
    const n = str(notesIn[d], 60) || PROTECTED_DATES[d]
    if (n) dateNotes[d] = n
  }

  const anchorOk = isValidISO(r.fridayAnchor) && weekday(r.fridayAnchor) === 5
  const settings = {
    studyStart,
    studyEnd,
    fridayOff: typeof r.fridayOff === 'boolean' ? r.fridayOff : f.fridayOff,
    alternateFriday: typeof r.alternateFriday === 'boolean' ? r.alternateFriday : f.alternateFriday,
    fridayAnchor: anchorOk ? r.fridayAnchor : isValidISO(f.fridayAnchor) && weekday(f.fridayAnchor) === 5 ? f.fridayAnchor : DEFAULT_SETTINGS.fridayAnchor,
    deadline: pick(isValidISO(r.deadline), r.deadline, f.deadline),
    endGoal: pick(isValidISO(r.endGoal), r.endGoal, f.endGoal),
    dailyCapacity: clampInt(r.dailyCapacity, 30, 600, f.dailyCapacity),
    focusMinutes: clampInt(r.focusMinutes, 1, 180, f.focusMinutes),
    breakMinutes: clampInt(r.breakMinutes, 1, 60, f.breakMinutes),
    longBreakMinutes: clampInt(r.longBreakMinutes, 1, 90, f.longBreakMinutes),
    cyclesBeforeLongBreak: clampInt(r.cyclesBeforeLongBreak, 2, 8, f.cyclesBeforeLongBreak),
    soundOn: typeof r.soundOn === 'boolean' ? r.soundOn : f.soundOn,
    profileName: str(r.profileName, 30) || f.profileName,
    excludedDates: excluded,
    dateNotes,
  }
  return { settings, repaired }
}

/** Repairs one task. Returns null when it can not be repaired (e.g. no title). */
export function sanitizeTask(raw, ctx) {
  if (!isObj(raw)) return null
  const title = str(raw.title, 120)
  if (!title) return null
  let id = typeof raw.id === 'string' && raw.id ? raw.id : ''
  if (!id || ctx.usedIds.has(id)) id = uid()
  ctx.usedIds.add(id)
  const createdAt = isValidISO(raw.createdAt) ? raw.createdAt : ctx.today
  const done = raw.done === true
  const subjectId = typeof raw.subjectId === 'string' ? raw.subjectId : ''
  return {
    id,
    title,
    subjectId,
    lessonId: typeof raw.lessonId === 'string' && ctx.lessonIds.has(raw.lessonId) ? raw.lessonId : null,
    kind: KINDS.includes(raw.kind) ? raw.kind : 'backlog',
    minutes: clampInt(raw.minutes, MIN_TASK_MINUTES, MAX_TASK_MINUTES, 45),
    scheduled: isValidISO(raw.scheduled) ? raw.scheduled : null,
    deadline: isValidISO(raw.deadline) ? raw.deadline : null,
    priority: PRIORITIES.includes(raw.priority) ? raw.priority : 'normal',
    locked: raw.locked === true,
    done,
    createdAt,
    completedAt: done ? (isValidISO(raw.completedAt) ? raw.completedAt : createdAt) : null,
  }
}

/** Repairs a whole state object (from LocalStorage, an imported file, or an older version). */
export function sanitizeState(raw, today = todayISO()) {
  const report = { droppedTasks: 0, droppedLessons: 0, droppedSessions: 0, droppedSubjects: 0, repairedSettings: 0 }
  if (!isObj(raw)) return { state: createDefaultState(today), report, valid: false }

  // subjects
  let subjects
  if (Array.isArray(raw.subjects)) {
    const seen = new Set()
    subjects = []
    raw.subjects.forEach((s, i) => {
      const name = isObj(s) ? str(s.name, 60) : ''
      if (!name) { report.droppedSubjects++; return }
      let id = typeof s.id === 'string' && s.id ? s.id : ''
      if (!id || seen.has(id)) id = uid()
      seen.add(id)
      subjects.push({ id, name, color: /^#[0-9a-f]{6}$/i.test(s.color) ? s.color : SUBJECT_COLORS[i % SUBJECT_COLORS.length] })
    })
  } else {
    subjects = DEFAULT_SUBJECTS.map((s) => ({ ...s }))
  }
  const subjectIds = new Set(subjects.map((s) => s.id))

  // lessons
  const lessons = []
  const lessonIds = new Set()
  for (const l of Array.isArray(raw.lessons) ? raw.lessons : []) {
    const title = isObj(l) ? str(l.title, 120) : ''
    if (!title || !subjectIds.has(l.subjectId)) { report.droppedLessons++; continue }
    let id = typeof l.id === 'string' && l.id ? l.id : ''
    if (!id || lessonIds.has(id)) id = uid()
    lessonIds.add(id)
    lessons.push({ id, subjectId: l.subjectId, title, done: l.done === true, createdAt: isValidISO(l.createdAt) ? l.createdAt : today })
  }

  // tasks
  const ctx = { usedIds: new Set(), lessonIds, today }
  const tasks = []
  for (const t of Array.isArray(raw.tasks) ? raw.tasks : []) {
    const clean = sanitizeTask(t, ctx)
    if (clean) tasks.push(clean)
    else report.droppedTasks++
  }

  // sessions
  const completedSessions = []
  for (const s of Array.isArray(raw.completedSessions) ? raw.completedSessions : []) {
    if (!isObj(s) || !isValidISO(s.date) || !Number.isFinite(Number(s.minutes)) || Number(s.minutes) <= 0) { report.droppedSessions++; continue }
    completedSessions.push({
      date: s.date,
      minutes: clampInt(s.minutes, 1, 600, 1),
      taskId: typeof s.taskId === 'string' && s.taskId ? s.taskId : '',
      partial: s.partial === true,
    })
  }

  const { settings, repaired } = sanitizeSettings(raw.settings, DEFAULT_SETTINGS)
  report.repairedSettings = repaired

  return {
    state: { version: SCHEMA_VERSION, subjects, lessons, tasks, settings, completedSessions, createdAt: isValidISO(raw.createdAt) ? raw.createdAt : today },
    report,
    valid: true,
  }
}

export function describeReport(report) {
  const parts = []
  if (report.droppedTasks) parts.push(`${report.droppedTasks} مهمة تالفة`)
  if (report.droppedLessons) parts.push(`${report.droppedLessons} درس تالف`)
  if (report.droppedSubjects) parts.push(`${report.droppedSubjects} مادة تالفة`)
  if (report.droppedSessions) parts.push(`${report.droppedSessions} جلسة تالفة`)
  return parts.join('، ')
}

export const serialize = (state) => JSON.stringify(state)

function getStorage() {
  try { return globalThis.localStorage ?? null } catch { return null }
}

/** { state, warning, serialized } - never throws. */
export function loadState(storage = getStorage(), today = todayISO()) {
  if (!storage) return { state: createDefaultState(today), warning: 'التخزين المحلي مش متاح في المتصفح ده، فالبيانات مش هتتحفظ.', serialized: null }
  let text = null
  try { text = storage.getItem(STORAGE_KEY) } catch { /* unreadable storage */ }
  if (text == null) return { state: createDefaultState(today), warning: '', serialized: null }

  let parsed
  try { parsed = JSON.parse(text) } catch { parsed = undefined }
  if (!isObj(parsed)) {
    let kept = false
    try { storage.setItem(`${STORAGE_KEY}-corrupt-${Date.now()}`, text); kept = true } catch { /* ignore */ }
    return {
      state: createDefaultState(today),
      warning: kept ? 'بياناتك المحفوظة كانت تالفة. اتحفظت نسخة منها وبدأنا بداتا جديدة.' : 'بياناتك المحفوظة كانت تالفة وبدأنا بداتا جديدة.',
      serialized: null,
    }
  }
  const { state, report } = sanitizeState(parsed, today)
  const dropped = describeReport(report)
  return { state, warning: dropped ? `اتصلحت بياناتك وتم تجاهل: ${dropped}.` : '', serialized: text }
}

/** { ok, error } - never throws (quota exceeded, private mode, ...). */
export function saveSerialized(text, storage = getStorage()) {
  if (!storage) return { ok: false, error: 'unavailable' }
  try { storage.setItem(STORAGE_KEY, text); return { ok: true } } catch (e) { return { ok: false, error: e?.name || 'error' } }
}

/** Parses the text of a backup file. */
export function parseBackup(text, today = todayISO()) {
  let parsed
  try { parsed = JSON.parse(text) } catch { return { ok: false, error: 'الملف مش JSON صالح.' } }
  if (!isObj(parsed) || !Array.isArray(parsed.tasks) || !Array.isArray(parsed.subjects)) {
    return { ok: false, error: 'الملف مش نسخة احتياطية من Study Reset.' }
  }
  const { state, report } = sanitizeState(parsed, today)
  return { ok: true, state, report }
}
