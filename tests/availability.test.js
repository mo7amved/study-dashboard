import test from 'node:test'
import assert from 'node:assert/strict'
import { dayStatus, effectiveCapacity, isFridayOff, nextAvailableDay } from '../src/lib/availability.js'
import { addDays, monthMatrix, weekday, isValidISO, diffDays } from '../src/lib/dates.js'
import { makeSettings } from './helpers.js'

test('dates: arithmetic is DST-safe and validates real calendar days', () => {
  assert.equal(addDays('2026-12-31', 1), '2027-01-01')
  assert.equal(addDays('2026-03-01', -1), '2026-02-28')
  assert.equal(diffDays('2026-10-20', '2026-11-03'), 14) // across an Egyptian DST change
  assert.equal(isValidISO('2026-02-30'), false)
  assert.equal(isValidISO('2026-12-19'), true)
  assert.equal(weekday('2026-12-19'), 6) // Saturday
  assert.equal(weekday('2026-12-04'), 5) // Friday
})

test('monthMatrix: Saturday-first weeks that cover the whole month', () => {
  const weeks = monthMatrix(2026, 11) // December 2026
  assert.ok(weeks.every((w) => w.length === 7))
  assert.equal(weekday(weeks[0][0].iso), 6) // every row starts on Saturday
  const inMonth = weeks.flat().filter((c) => c.inMonth).map((c) => c.iso)
  assert.equal(inMonth.length, 31)
  assert.equal(inMonth[0], '2026-12-01')
  assert.equal(inMonth[30], '2026-12-31')
})

test('Friday logic: alternate mode only affects Fridays, every second one', () => {
  const s = makeSettings({ fridayOff: true, alternateFriday: true, fridayAnchor: '2026-12-04' })
  assert.equal(isFridayOff('2026-12-04', s), true)
  assert.equal(isFridayOff('2026-12-11', s), false)
  assert.equal(isFridayOff('2026-12-18', s), true)
  assert.equal(isFridayOff('2026-12-25', s), false)
  assert.equal(isFridayOff('2026-11-27', s), false) // before the anchor works too
  assert.equal(isFridayOff('2026-11-20', s), true)
  // the bug of the first version: non-Fridays must never be "off"
  for (let i = 0; i < 60; i++) {
    const d = addDays('2026-12-01', i)
    if (weekday(d) !== 5) assert.equal(isFridayOff(d, s), false, d)
  }
})

test('Friday logic: all-Fridays mode and disabled mode', () => {
  const all = makeSettings({ fridayOff: true, alternateFriday: false })
  assert.equal(isFridayOff('2026-12-11', all), true)
  assert.equal(isFridayOff('2026-12-12', all), false)
  const none = makeSettings({ fridayOff: false })
  assert.equal(isFridayOff('2026-12-04', none), false)
})

test('Dec 19, 2026 is always unavailable, even if it is missing from the saved settings', () => {
  const s = makeSettings({ excludedDates: [], dateNotes: {} })
  const st = dayStatus('2026-12-19', s)
  assert.equal(st.available, false)
  assert.equal(st.reason, 'protected')
  assert.equal(nextAvailableDay('2026-12-19', s), '2026-12-20')
})

test('effectiveCapacity is limited by the study window', () => {
  assert.equal(effectiveCapacity(makeSettings({ dailyCapacity: 210, studyStart: '15:00', studyEnd: '19:00' })), 210)
  assert.equal(effectiveCapacity(makeSettings({ dailyCapacity: 400, studyStart: '15:00', studyEnd: '19:00' })), 240)
  assert.equal(effectiveCapacity(makeSettings({ dailyCapacity: 120, studyStart: '09:00', studyEnd: '17:00' })), 120)
})
