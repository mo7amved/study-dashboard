import test from 'node:test'
import assert from 'node:assert/strict'
import { STORAGE_KEY } from '../src/lib/constants.js'
import { createDefaultState, loadState, parseBackup, sanitizeSettings, sanitizeState, saveSerialized } from '../src/lib/storage.js'
import { TODAY } from './helpers.js'

function fakeStorage(initial = {}, { failWrites = false } = {}) {
  const data = { ...initial }
  return {
    data,
    getItem: (k) => (k in data ? data[k] : null),
    setItem: (k, v) => { if (failWrites) { const e = new Error('full'); e.name = 'QuotaExceededError'; throw e } data[k] = String(v) },
  }
}

// Data exactly as the first version of the app saved it
const legacy = {
  subjects: [{ id: 'arabic', name: 'اللغة العربية', color: '#8b78dc' }],
  tasks: [
    { id: 'abc12345', title: 'درس الثورة', subjectId: 'arabic', kind: 'backlog', minutes: 45, scheduled: '2026-12-11', priority: 'high', done: false, createdAt: '2026-12-01' },
    { id: 'def67890', title: 'مراجعة', subjectId: 'arabic', kind: 'review', minutes: 30, scheduled: '2026-12-09', priority: 'normal', done: true, createdAt: '2026-12-02', completedAt: '2026-12-09' },
  ],
  settings: { studyStart: '15:00', studyEnd: '19:00', fridayOff: true, alternateFriday: true, deadline: '2026-12-31', endGoal: '2027-05-01', dailyCapacity: 210, focusMinutes: 25, breakMinutes: 5, excludedDates: ['2026-12-19'] },
  completedSessions: [{ date: '2026-12-09', minutes: 25 }],
  createdAt: '2026-12-01',
}

test('data saved by the first version loads with nothing lost', () => {
  const store = fakeStorage({ [STORAGE_KEY]: JSON.stringify(legacy) })
  const { state, warning } = loadState(store, TODAY)
  assert.equal(warning, '')
  assert.equal(state.tasks.length, 2)
  assert.deepEqual(state.tasks.map((t) => t.id), ['abc12345', 'def67890'])
  assert.equal(state.tasks[0].title, 'درس الثورة')
  assert.equal(state.tasks[0].scheduled, '2026-12-11')
  assert.equal(state.tasks[0].priority, 'high')
  assert.equal(state.tasks[1].done, true)
  assert.equal(state.tasks[1].completedAt, '2026-12-09')
  assert.equal(state.subjects.length, 1)
  assert.equal(state.completedSessions[0].minutes, 25)
  assert.equal(state.settings.deadline, '2026-12-31')
  assert.equal(state.settings.longBreakMinutes, 15) // new settings get defaults
  assert.deepEqual(state.lessons, [])
  assert.ok(state.settings.excludedDates.includes('2026-12-19'))
})

test('empty storage gives the default state', () => {
  const { state, warning } = loadState(fakeStorage(), TODAY)
  assert.equal(warning, '')
  assert.equal(state.subjects.length, 5)
  assert.deepEqual(state.tasks, [])
})

test('corrupt JSON is kept under another key and the app starts fresh instead of crashing', () => {
  const store = fakeStorage({ [STORAGE_KEY]: '{not json' })
  const { state, warning } = loadState(store, TODAY)
  assert.deepEqual(state.tasks, [])
  assert.match(warning, /تالفة/)
  const backupKey = Object.keys(store.data).find((k) => k.includes('corrupt'))
  assert.ok(backupKey)
  assert.equal(store.data[backupKey], '{not json')
})

test('storage that throws (blocked / private mode) does not crash loading or saving', () => {
  const broken = { getItem() { throw new Error('denied') }, setItem() { throw new Error('denied') } }
  assert.equal(loadState(broken, TODAY).state.subjects.length, 5)
  assert.deepEqual(saveSerialized('{}', broken), { ok: false, error: 'Error' })
  assert.equal(saveSerialized('{}', fakeStorage({}, { failWrites: true })).ok, false)
  assert.equal(saveSerialized('{}', fakeStorage()).ok, true)
})

test('bad items are repaired or dropped, and counted', () => {
  const messy = {
    subjects: [{ id: 'a', name: 'Math' }, { id: 'a', name: 'Dup id' }, { name: '' }, 5],
    lessons: [{ id: 'l1', subjectId: 'a', title: 'Lesson' }, { id: 'l2', subjectId: 'missing', title: 'Orphan' }],
    tasks: [
      { id: 't1', title: '  Ok  ', subjectId: 'a', lessonId: 'l1', minutes: '90', scheduled: '2026-02-31', priority: 'weird', kind: 'x', done: 'yes' },
      { id: 't1', title: 'Same id', minutes: -5 },
      { title: '' },
      null,
      'text',
      { id: 't9', title: 'Ghost lesson', lessonId: 'nope', minutes: 99999, done: true },
    ],
    completedSessions: [{ date: '2026-12-01', minutes: 25 }, { date: 'bad', minutes: 10 }, { date: '2026-12-02', minutes: 0 }, 7],
    settings: { studyStart: '25:99', studyEnd: '09:00', dailyCapacity: 'lots', deadline: 'soon', excludedDates: ['2026-12-20', 'nope'] },
  }
  const { state, report } = sanitizeState(messy, TODAY)
  assert.equal(state.subjects.length, 2)
  assert.equal(new Set(state.subjects.map((s) => s.id)).size, 2)
  assert.equal(state.lessons.length, 1)
  assert.equal(report.droppedLessons, 1)
  assert.equal(state.tasks.length, 3)
  assert.equal(report.droppedTasks, 3)
  const [t1, t1b, ghost] = state.tasks
  assert.equal(t1.title, 'Ok')
  assert.equal(t1.minutes, 90)
  assert.equal(t1.scheduled, null)
  assert.equal(t1.priority, 'normal')
  assert.equal(t1.kind, 'backlog')
  assert.equal(t1.done, false)
  assert.equal(t1.lessonId, 'l1')
  assert.notEqual(t1b.id, t1.id)
  assert.equal(t1b.minutes, 5)
  assert.equal(ghost.lessonId, null)
  assert.equal(ghost.minutes, 600)
  assert.equal(ghost.completedAt, ghost.createdAt)
  assert.equal(state.completedSessions.length, 1)
  assert.equal(report.droppedSessions, 3)
  assert.equal(state.settings.studyStart, '15:00')
  assert.equal(state.settings.studyEnd, '19:00')
  assert.equal(state.settings.dailyCapacity, 210)
  assert.equal(state.settings.deadline, '2026-12-31')
  assert.deepEqual(state.settings.excludedDates, ['2026-12-19', '2026-12-20'])
})

test('non-object data falls back to defaults; tasks that is not an array does not crash', () => {
  assert.equal(sanitizeState(null, TODAY).valid, false)
  assert.equal(sanitizeState([], TODAY).valid, false)
  const { state } = sanitizeState({ tasks: 'oops', subjects: 'oops', settings: 'oops' }, TODAY)
  assert.deepEqual(state.tasks, [])
  assert.equal(state.subjects.length, 5)
})

test('settings: protected date can not be dropped, numbers are clamped, anchor must be a Friday', () => {
  const { settings } = sanitizeSettings({ excludedDates: [], dailyCapacity: 9999, focusMinutes: 0, cyclesBeforeLongBreak: 50, fridayAnchor: '2026-12-05' })
  assert.ok(settings.excludedDates.includes('2026-12-19'))
  assert.equal(settings.dailyCapacity, 600)
  assert.equal(settings.focusMinutes, 1)
  assert.equal(settings.cyclesBeforeLongBreak, 8)
  assert.equal(settings.fridayAnchor, '2026-12-04')
})

test('parseBackup accepts a real backup, repairs it, and rejects other files', () => {
  assert.equal(parseBackup('hello', TODAY).ok, false)
  assert.equal(parseBackup('{"a":1}', TODAY).ok, false)
  assert.equal(parseBackup('[1,2]', TODAY).ok, false)
  const ok = parseBackup(JSON.stringify(legacy), TODAY)
  assert.equal(ok.ok, true)
  assert.equal(ok.state.tasks.length, 2)
  const roundTrip = parseBackup(JSON.stringify(createDefaultState(TODAY)), TODAY)
  assert.equal(roundTrip.ok, true)
  assert.deepEqual(roundTrip.state, createDefaultState(TODAY))
})
