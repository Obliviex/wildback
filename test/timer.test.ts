import assert from 'node:assert/strict'
import { test } from 'node:test'
import { clock, finished, MINUTE, pause, remaining, resume, settle, start } from '../src/timer.ts'
import { dayKey, load, streak, travel } from '../src/store.ts'
import { CITIES, cityName, HOUSES, JUNK, nextPiece, PIECES, WORLD } from '../src/world/layout.ts'

test('keeps time across a pause and a long sleep', () => {
  let t = start('focus', 25, 0)
  assert.equal(remaining(t, 10 * MINUTE), 15 * MINUTE)
  t = pause(t, 10 * MINUTE)
  assert.equal(remaining(t, 90 * MINUTE), 15 * MINUTE)
  t = resume(t, 90 * MINUTE)
  assert.equal(finished(t, 104 * MINUTE), false)
  assert.equal(finished(t, 900 * MINUTE), true) // asleep long past the end
})
test('never counts more than the session, and counts each minute once', () => {
  let t = start('focus', 25, 0), sum = 0
  for (const now of [1, 5, 5, 24, 700]) { const s = settle(t, now * MINUTE); t = s.timer; sum += s.earned }
  assert.equal(sum, 25 * MINUTE)
  assert.equal(settle(start('break', 5, 0), 3 * MINUTE).earned, 0)
})
test('a clock moved backwards does not add time', () => {
  const t = start('focus', 25, 100 * MINUTE)
  assert.equal(remaining(t, 0), 25 * MINUTE)
  assert.equal(settle(t, 0).earned, 0)
})
test('formats time', () => { assert.equal(clock(25 * MINUTE), '25:00'); assert.equal(clock(61_500), '1:02'); assert.equal(clock(90 * MINUTE), '1:30:00') })
test('streaks', () => {
  const now = new Date(2026, 2, 9, 15).getTime(), day = (n: number) => dayKey(new Date(2026, 2, 9 - n, 12).getTime())
  assert.equal(streak({ [day(1)]: MINUTE, [day(2)]: MINUTE }, now), 2)
  assert.equal(streak({ [day(0)]: MINUTE, [day(1)]: MINUTE, [day(3)]: MINUTE }, now), 2)
  assert.equal(streak({}, now), 0)
})
test('the bay has one piece for each of its minutes, and every one can be reached', () => {
  assert.equal(JUNK.length, PIECES)
  assert.ok(HOUSES.length > 15)
  const done = new Set<number>()
  let at = { x: 0, z: 0 }
  for (let i = 0; i < PIECES; i++) { const j = nextPiece(done, at)!; done.add(j.id); at = j }
  assert.equal(done.size, PIECES)
  assert.equal(nextPiece(done, at), undefined)
})
test('a healed city leads to the next, extra minutes come along, and all 120 can be finished', () => {
  const d = load(), all = JUNK.map((j) => j.id)
  assert.equal(travel(d), false)
  d.bay = { ms: (PIECES + 7) * MINUTE + 500, cleared: all }
  assert.equal(travel(d), true)
  assert.equal(d.planet.healed, 1); assert.equal(d.bay.cleared.length, 7); assert.equal(new Set(d.bay.cleared).size, 7); assert.equal(d.bay.ms, 7 * MINUTE + 500)
  let trips = 1
  for (;;) { d.bay = { ms: PIECES * MINUTE, cleared: all }; if (!travel(d)) break; trips++ }
  assert.equal(trips + 1, CITIES); assert.equal(WORLD / 60, 400)
  assert.equal(new Set(Array.from({ length: CITIES }, (_, i) => cityName(i))).size, CITIES); assert.equal(cityName(0), 'Marisol Bay')
})
