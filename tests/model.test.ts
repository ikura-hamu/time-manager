import assert from 'node:assert/strict'
import test from 'node:test'
import {
  dayEntryPosition,
  overlap,
  parseDay,
  readTokyoInput,
  tokyoDay,
  tokyoInput,
  weekStart,
} from '../src/model.ts'

test('Tokyo day rolls over at 15:00 UTC', () => {
  assert.equal(tokyoDay(Date.parse('2026-06-14T14:59:59Z')), '2026-06-14')
  assert.equal(tokyoDay(Date.parse('2026-06-14T15:00:00Z')), '2026-06-15')
  assert.equal(parseDay('2026-02-31'), null)
})

test('Sunday 23:50 to Monday 00:20 splits into 10 and 20 minutes', () => {
  const started = Date.parse('2026-06-14T23:50:00+09:00')
  const ended = Date.parse('2026-06-15T00:20:00+09:00')
  const boundary = parseDay('2026-06-15')!
  assert.equal(weekStart('2026-06-14'), '2026-06-08')
  assert.equal(weekStart('2026-06-15'), '2026-06-15')
  assert.equal(overlap(started, ended, parseDay('2026-06-08')!, boundary), 600_000)
  assert.equal(overlap(started, ended, boundary, parseDay('2026-06-22')!), 1_200_000)
})

test('editing preserves Tokyo timestamps to the millisecond', () => {
  const instant = '2026-06-14T14:50:12.345Z'
  assert.equal(readTokyoInput(tokyoInput(instant)), instant)
  assert.equal(readTokyoInput('2026-02-31T00:10'), null)
})

test('the day timeline positions finished and running entries on a 24-hour scale', () => {
  const dayStart = parseDay('2026-06-15')!
  const startedAt = '2026-06-15T06:00:00+09:00'
  const endedAt = '2026-06-15T12:00:00+09:00'
  const entry = {
    id: 'entry',
    eventId: 'event',
    startedAt,
    endedAt,
    visibleStartedAt: startedAt,
    visibleEndedAt: endedAt,
  }
  assert.deepEqual(dayEntryPosition(entry, dayStart, Date.parse(endedAt)), { top: 25, height: 25 })
  const running = { ...entry, endedAt: null, visibleEndedAt: null }
  assert.deepEqual(dayEntryPosition(running, dayStart, Date.parse('2026-06-15T09:00:00+09:00')), {
    top: 25,
    height: 12.5,
  })
  assert.deepEqual(dayEntryPosition(running, dayStart, parseDay('2026-06-16')! + 1000), {
    top: 25,
    height: 75,
  })
})
