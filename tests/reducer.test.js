import test from 'node:test'
import assert from 'node:assert/strict'
import { reducer } from '../src/state/reducer.js'
import { createDefaultState } from '../src/lib/storage.js'
import { deepFreeze, TODAY } from './helpers.js'

const fresh = () => deepFreeze(createDefaultState(TODAY))
const run = (state, ...actions) => actions.reduce((s, a) => reducer(s, { today: TODAY, ...a }), state)

test('add / update / delete / restore a task', () => {
  let s = run(fresh(), { type: 'ADD_TASK', fields: { title: 'درس 1', subjectId: 'arabic', minutes: 45, priority: 'high', scheduled: '2026-12-11', deadline: '2026-12-20' } })
  assert.equal(s.tasks.length, 1)
  const t = s.tasks[0]
  assert.equal(t.priority, 'high')
  assert.equal(t.deadline, '2026-12-20')
  assert.equal(t.done, false)
  s = run(deepFreeze(s), { type: 'UPDATE_TASK', id: t.id, fields: { title: 'درس 1 معدل', priority: 'low', minutes: 60 } })
  assert.equal(s.tasks[0].title, 'درس 1 معدل')
  assert.equal(s.tasks[0].priority, 'low')
  assert.equal(s.tasks[0].id, t.id)
  assert.equal(s.tasks[0].createdAt, TODAY)
  s = run(deepFreeze(s), { type: 'DELETE_TASK', id: t.id })
  assert.equal(s.tasks.length, 0)
  s = run(deepFreeze(s), { type: 'RESTORE_TASK', task: t, index: 0 })
  assert.equal(s.tasks.length, 1)
  assert.equal(run(deepFreeze(s), { type: 'RESTORE_TASK', task: t, index: 0 }).tasks.length, 1) // no duplicate
})

test('a task without a title is rejected', () => {
  const s = run(fresh(), { type: 'ADD_TASK', fields: { title: '   ', minutes: 30 } })
  assert.equal(s.tasks.length, 0)
})

test('toggle sets and clears completedAt, and keeps lesson status in sync', () => {
  let s = run(fresh(), { type: 'ADD_LESSON', subjectId: 'arabic', title: 'الدرس الأول' })
  const lesson = s.lessons[0]
  s = run(deepFreeze(s), { type: 'ADD_TASK', fields: { title: 'A', subjectId: 'arabic', lessonId: lesson.id, minutes: 30 } }, { type: 'ADD_TASK', fields: { title: 'B', subjectId: 'arabic', lessonId: lesson.id, minutes: 30 } })
  const [b, a] = s.tasks
  s = run(deepFreeze(s), { type: 'TOGGLE_TASK', id: a.id })
  assert.equal(s.tasks.find((t) => t.id === a.id).completedAt, TODAY)
  assert.equal(s.lessons[0].done, false) // one of two tasks
  s = run(deepFreeze(s), { type: 'TOGGLE_TASK', id: b.id })
  assert.equal(s.lessons[0].done, true)
  s = run(deepFreeze(s), { type: 'TOGGLE_TASK', id: b.id })
  assert.equal(s.tasks.find((t) => t.id === b.id).completedAt, null)
  assert.equal(s.lessons[0].done, false)
})

test('subjects: add, edit, delete (cascade to lessons and tasks)', () => {
  let s = run(fresh(), { type: 'ADD_SUBJECT', name: ' الفيزياء ' })
  const phys = s.subjects.at(-1)
  assert.equal(phys.name, 'الفيزياء')
  s = run(deepFreeze(s), { type: 'UPDATE_SUBJECT', id: phys.id, name: 'فيزياء 2', color: '#112233' })
  assert.equal(s.subjects.at(-1).name, 'فيزياء 2')
  assert.equal(s.subjects.at(-1).color, '#112233')
  s = run(deepFreeze(s), { type: 'ADD_LESSON', subjectId: phys.id, title: 'L' }, { type: 'ADD_TASK', fields: { title: 'T', subjectId: phys.id, minutes: 30 } }, { type: 'ADD_TASK', fields: { title: 'Other', subjectId: 'arabic', minutes: 30 } })
  s = run(deepFreeze(s), { type: 'DELETE_SUBJECT', id: phys.id })
  assert.equal(s.subjects.some((x) => x.id === phys.id), false)
  assert.equal(s.lessons.length, 0)
  assert.deepEqual(s.tasks.map((t) => t.title), ['Other'])
  assert.equal(run(fresh(), { type: 'ADD_SUBJECT', name: '  ' }).subjects.length, 5)
})

test('lessons: edit, toggle, delete keeps the tasks but unlinks them', () => {
  let s = run(fresh(), { type: 'ADD_LESSON', subjectId: 'history', title: 'ثورة 1919' })
  const l = s.lessons[0]
  s = run(deepFreeze(s), { type: 'UPDATE_LESSON', id: l.id, title: 'ثورة 1952' }, { type: 'TOGGLE_LESSON', id: l.id })
  assert.equal(s.lessons[0].title, 'ثورة 1952')
  assert.equal(s.lessons[0].done, true)
  s = run(deepFreeze(s), { type: 'ADD_TASK', fields: { title: 'T', subjectId: 'history', lessonId: l.id, minutes: 30 } })
  assert.equal(s.tasks[0].lessonId, l.id)
  s = run(deepFreeze(s), { type: 'DELETE_LESSON', id: l.id })
  assert.equal(s.lessons.length, 0)
  assert.equal(s.tasks[0].lessonId, null)
  assert.equal(run(fresh(), { type: 'ADD_LESSON', subjectId: 'nope', title: 'x' }).lessons.length, 0)
})

test('unavailable dates: add single/range, notes, remove; protected date can not be removed', () => {
  let s = run(fresh(), { type: 'ADD_UNAVAILABLE', dates: ['2027-01-02', '2027-01-03', 'bad'], note: 'سفر' })
  assert.deepEqual(s.settings.excludedDates, ['2026-12-19', '2027-01-02', '2027-01-03'])
  assert.equal(s.settings.dateNotes['2027-01-02'], 'سفر')
  s = run(deepFreeze(s), { type: 'REMOVE_UNAVAILABLE', date: '2027-01-02' })
  assert.deepEqual(s.settings.excludedDates, ['2026-12-19', '2027-01-03'])
  assert.equal(s.settings.dateNotes['2027-01-02'], undefined)
  s = run(deepFreeze(s), { type: 'REMOVE_UNAVAILABLE', date: '2026-12-19' })
  assert.ok(s.settings.excludedDates.includes('2026-12-19'))
})

test('SET_SCHEDULES only changes "scheduled" on pending tasks and keeps every other field', () => {
  let s = run(fresh(), { type: 'ADD_TASK', fields: { title: 'A', minutes: 30, scheduled: '2026-12-11', priority: 'high', deadline: '2026-12-30' } }, { type: 'ADD_TASK', fields: { title: 'B', minutes: 30, scheduled: '2026-12-11' } })
  const [b, a] = s.tasks
  s = run(deepFreeze(s), { type: 'TOGGLE_TASK', id: b.id })
  const before = deepFreeze(s)
  s = run(before, { type: 'SET_SCHEDULES', map: { [a.id]: '2026-12-15', [b.id]: '2026-12-16' } })
  const na = s.tasks.find((t) => t.id === a.id)
  assert.deepEqual({ ...na, scheduled: a.scheduled }, a)
  assert.equal(na.scheduled, '2026-12-15')
  assert.equal(s.tasks.find((t) => t.id === b.id).scheduled, '2026-12-11') // completed task untouched
  s = run(deepFreeze(s), { type: 'SET_SCHEDULES', map: { [a.id]: null } })
  assert.equal(s.tasks.find((t) => t.id === a.id).scheduled, null)
})

test('settings updates are validated; sessions are recorded', () => {
  let s = run(fresh(), { type: 'UPDATE_SETTINGS', patch: { dailyCapacity: 180, studyEnd: '08:00' } })
  assert.equal(s.settings.dailyCapacity, 180)
  assert.equal(s.settings.studyEnd, '19:00') // 08:00 is before the start -> repaired
  s = run(deepFreeze(s), { type: 'ADD_SESSION', session: { date: TODAY, minutes: 25, taskId: 'x' } }, { type: 'ADD_SESSION', session: { date: TODAY, minutes: 0 } })
  assert.equal(s.completedSessions.length, 1)
  assert.equal(s.completedSessions[0].taskId, 'x')
})
