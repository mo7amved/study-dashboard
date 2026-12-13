import test from 'node:test'
import assert from 'node:assert/strict'
import { planSchedule } from '../src/lib/planner.js'
import { dayStatus } from '../src/lib/availability.js'
import { addDays, weekday } from '../src/lib/dates.js'
import { buildDaySchedule } from '../src/lib/schedule.js'
import { TODAY, deepFreeze, makeSettings, makeTask } from './helpers.js'

const dateOf = (plan, id) => plan.assignments.find((a) => a.id === id)?.date

test('never schedules on Dec 19, 2026 even when the plan has to spread over many days', () => {
  const settings = makeSettings({ excludedDates: [], dateNotes: {} }) // even if the saved list lost the date
  const tasks = Array.from({ length: 16 }, () => makeTask({ minutes: 210 })) // one full day each
  const plan = planSchedule({ tasks, settings, today: TODAY })
  assert.equal(plan.assignments.length, 16)
  assert.ok(!plan.assignments.some((a) => a.date === '2026-12-19'))
  const used = plan.assignments.map((a) => a.date)
  assert.ok(used.some((d) => d < '2026-12-19') && used.some((d) => d > '2026-12-19'), 'plan crosses the event day')
})

test('only uses available days: no off Fridays, no custom unavailable dates', () => {
  const settings = makeSettings({ excludedDates: ['2026-12-19', '2026-12-14'], dateNotes: {} })
  const tasks = Array.from({ length: 25 }, () => makeTask({ minutes: 210 }))
  const plan = planSchedule({ tasks, settings, today: TODAY })
  for (const a of plan.assignments) {
    assert.equal(dayStatus(a.date, settings).available, true, a.date)
    assert.ok(a.date >= TODAY)
  }
  assert.ok(!plan.assignments.some((a) => a.date === '2026-12-14'))
  assert.ok(!plan.assignments.some((a) => a.date === '2026-12-18')) // off Friday (anchor Dec 4)
  assert.ok(plan.assignments.some((a) => a.date === '2026-12-11')) // working Friday is used
})

test('all-Fridays-off mode still schedules on the other days (first version blocked everything)', () => {
  const settings = makeSettings({ fridayOff: true, alternateFriday: false })
  const tasks = Array.from({ length: 10 }, () => makeTask({ minutes: 100 }))
  const plan = planSchedule({ tasks, settings, today: TODAY })
  assert.equal(plan.unplaced.length, 0)
  assert.ok(plan.assignments.every((a) => weekday(a.date) !== 5))
})

test('respects the daily limit and the study window', () => {
  const settings = makeSettings({ dailyCapacity: 300, studyStart: '15:00', studyEnd: '19:00' }) // window = 240
  const tasks = Array.from({ length: 12 }, () => makeTask({ minutes: 60 }))
  const plan = planSchedule({ tasks, settings, today: TODAY })
  const perDay = {}
  for (const a of plan.assignments) perDay[a.date] = (perDay[a.date] || 0) + 60
  assert.ok(Object.values(perDay).every((m) => m <= 240), JSON.stringify(perDay))
  assert.equal(Object.keys(perDay).length, 3)
})

test('priorities are respected: high before normal before low', () => {
  const settings = makeSettings({ dailyCapacity: 60 })
  const low = makeTask({ priority: 'low', minutes: 60 })
  const normal = makeTask({ priority: 'normal', minutes: 60 })
  const high = makeTask({ priority: 'high', minutes: 60 })
  const plan = planSchedule({ tasks: [low, normal, high], settings, today: TODAY })
  assert.ok(dateOf(plan, high.id) < dateOf(plan, normal.id))
  assert.ok(dateOf(plan, normal.id) < dateOf(plan, low.id))
})

test('personal deadlines are respected', () => {
  const settings = makeSettings({ dailyCapacity: 60 })
  const urgent = makeTask({ priority: 'low', minutes: 60, deadline: '2026-12-12' })
  const others = Array.from({ length: 5 }, () => makeTask({ priority: 'high', minutes: 60 }))
  const plan = planSchedule({ tasks: [...others, urgent], settings, today: TODAY })
  assert.ok(dateOf(plan, urgent.id) <= '2026-12-12')
})

test('a task is reported (not silently moved late) when its deadline can not be met', () => {
  const settings = makeSettings({ dailyCapacity: 60 })
  const a = makeTask({ minutes: 60, deadline: '2026-12-10' })
  const b = makeTask({ minutes: 60, deadline: '2026-12-10' })
  const plan = planSchedule({ tasks: [a, b], settings, today: TODAY })
  assert.equal(plan.assignments.length, 1)
  assert.equal(plan.unplaced[0].reason, 'deadline_full')
  const past = makeTask({ deadline: '2026-12-01' })
  assert.equal(planSchedule({ tasks: [past], settings, today: TODAY }).unplaced[0].reason, 'deadline_passed')
})

test('backlog that does not fit before Dec 31 is placed after it and flagged as late', () => {
  const settings = makeSettings({ dailyCapacity: 210 })
  const tasks = Array.from({ length: 30 }, () => makeTask({ minutes: 210 }))
  const plan = planSchedule({ tasks, settings, today: TODAY })
  assert.equal(plan.unplaced.length, 0)
  assert.ok(plan.stats.late > 0)
  for (const a of plan.assignments) assert.equal(a.late, a.date > '2026-12-31')
})

test('tasks longer than the daily limit are reported', () => {
  const t = makeTask({ minutes: 400 })
  const plan = planSchedule({ tasks: [t], settings: makeSettings({ dailyCapacity: 210 }), today: TODAY })
  assert.deepEqual(plan.unplaced, [{ id: t.id, reason: 'too_long' }])
})

test('completed tasks are never rescheduled, but their minutes still use the day', () => {
  const settings = makeSettings({ dailyCapacity: 100 })
  const done = makeTask({ done: true, completedAt: TODAY, scheduled: TODAY, minutes: 100 })
  const next = makeTask({ minutes: 100 })
  const plan = planSchedule({ tasks: [done, next], settings, today: TODAY })
  assert.ok(!plan.assignments.some((a) => a.id === done.id))
  assert.equal(dateOf(plan, next.id), '2026-12-11') // today is already full
})

test('no task is duplicated or lost, and the input is never mutated', () => {
  const settings = makeSettings()
  const tasks = deepFreeze(Array.from({ length: 40 }, (_, i) => makeTask({ minutes: 30 + (i % 4) * 15, priority: ['high', 'normal', 'low'][i % 3] })))
  const plan = planSchedule({ tasks, settings: deepFreeze(settings), today: TODAY })
  const ids = [...plan.assignments.map((a) => a.id), ...plan.unplaced.map((u) => u.id)]
  assert.equal(new Set(ids).size, ids.length)
  assert.equal(ids.length, tasks.length)
})

test('running the planner twice gives the same result (stable, idempotent)', () => {
  const settings = makeSettings()
  const tasks = Array.from({ length: 20 }, (_, i) => makeTask({ minutes: 45, priority: ['high', 'low', 'normal'][i % 3] }))
  const first = planSchedule({ tasks, settings, today: TODAY })
  const applied = tasks.map((t) => ({ ...t, scheduled: dateOf(first, t.id) }))
  const second = planSchedule({ tasks: applied, settings, today: TODAY })
  assert.deepEqual(second.assignments, first.assignments)
  assert.equal(second.stats.moved, 0)
})

test('locked tasks keep their date and count against the daily limit', () => {
  const settings = makeSettings({ dailyCapacity: 100 })
  const locked = makeTask({ locked: true, scheduled: '2026-12-12', minutes: 100 })
  const free = makeTask({ minutes: 100 })
  const plan = planSchedule({ tasks: [locked, free], settings, today: TODAY })
  assert.ok(!plan.assignments.some((a) => a.id === locked.id))
  assert.equal(dateOf(plan, free.id), TODAY)
  const second = planSchedule({ tasks: [locked, makeTask({ minutes: 100 }), makeTask({ minutes: 100 })], settings, today: TODAY })
  assert.ok(!second.assignments.some((a) => a.date === '2026-12-12'))
})

test('a locked task sitting on an unavailable day is moved (data repair)', () => {
  const t = makeTask({ locked: true, scheduled: '2026-12-19', minutes: 60 })
  const plan = planSchedule({ tasks: [t], settings: makeSettings(), today: TODAY })
  assert.notEqual(dateOf(plan, t.id), '2026-12-19')
})

test('onlyIds limits the plan to some tasks and keeps the rest as fixed load', () => {
  const settings = makeSettings({ dailyCapacity: 100 })
  const stay = makeTask({ scheduled: TODAY, minutes: 100 })
  const move = makeTask({ scheduled: '2026-12-01', minutes: 100 })
  const plan = planSchedule({ tasks: [stay, move], settings, today: TODAY, onlyIds: new Set([move.id]) })
  assert.equal(plan.assignments.length, 1)
  assert.equal(plan.assignments[0].id, move.id)
  assert.equal(plan.assignments[0].date, '2026-12-11')
})

test('buildDaySchedule: slots start at the study start, in order, and flag overflow', () => {
  const settings = makeSettings({ studyStart: '15:00', studyEnd: '16:30' })
  const a = makeTask({ priority: 'high', minutes: 60 })
  const b = makeTask({ priority: 'low', minutes: 60 })
  const slots = buildDaySchedule([b, a], settings)
  assert.deepEqual(slots.map((s) => [s.task.id, s.start, s.end, s.overflow]), [
    [a.id, '15:00', '16:00', false],
    [b.id, '16:00', '17:00', true],
  ])
})

test('a long horizon test: 120 tasks over the academic year never touch unavailable days', () => {
  const settings = makeSettings({ excludedDates: ['2026-12-19', '2027-01-05', '2027-01-06'] })
  const tasks = Array.from({ length: 120 }, (_, i) => makeTask({ minutes: 60 + (i % 3) * 30, kind: ['backlog', 'new', 'review'][i % 3] }))
  const plan = planSchedule({ tasks, settings, today: TODAY })
  for (const a of plan.assignments) assert.equal(dayStatus(a.date, settings).available, true, a.date)
  assert.ok(addDays(TODAY, 0) === TODAY)
})
