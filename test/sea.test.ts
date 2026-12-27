import assert from 'node:assert/strict'
import test from 'node:test'
import { bed, coast, height } from '../src/world/globe.ts'
import { CITIES, RIG, buildCity } from '../src/world/layout.ts'
import { LUMPS, SUNKEN, ease, makeReef, roomFor } from '../src/world/reef.ts'
import { makeJunk } from '../src/world/junk.ts'
import { QUESTS, crossOff } from '../src/quests.ts'
import { load } from '../src/store.ts'

test('the sea floor starts at the beach, gets deep, and leaves the land alone', () => {
  for (const city of [0, 3, 8, CITIES - 1]) {
    buildCity(city)
    for (let x = -60; x <= 60; x += 6) {
      for (const inland of [1, 5, 20]) assert.equal(bed(x, coast(x) - inland), height(x, coast(x) - inland))
      let last = bed(x, coast(x) + 0.5), deepest = 0
      for (let out = 0.5; out < 70; out += 0.25) { const b = bed(x, coast(x) + out); assert.ok(Math.abs(b - last) < 0.75, `a wall in the sea floor of city ${city} at ${x}, ${out} out`); last = b; deepest = Math.min(deepest, b) }
      assert.ok(deepest < -5, `city ${city} is only ${deepest} deep at ${x}`)
    }
  }
})
test('the reef: trash lies free on the sea floor, nothing sticks out of the water, and swimmers are kept out of rocks', () => {
  for (const city of [0, 4, 9]) {
    buildCity(city)
    const reef = makeReef(makeJunk().loose.kinds)
    assert.equal(reef.total, SUNKEN, `city ${city}`)
    for (const b of reef.bits) { assert.ok(b.y < -1.4, `trash on dry land in city ${city}`); assert.ok(roomFor(b.x, b.y + 1.1, b.z, 0.42) || LUMPS.some((l) => l.tall), 'trash inside a rock') }
    for (const l of LUMPS) if (!l.tall) assert.ok(l.y + l.r < 0.35 || Math.hypot(l.x - RIG.x, l.z - RIG.z) < 9, `a rock sticks out in city ${city}`)
    for (const l of LUMPS) { const p = { x: l.x + l.r * 0.5, y: l.y + 0.1, z: l.z }; ease(p, 0.42); const dy = l.tall ? Math.max(0, Math.abs(p.y - l.y) - l.tall) : p.y - l.y; assert.ok(Math.hypot(p.x - l.x, dy, p.z - l.z) > l.r * 0.75, 'still inside a rock') }
    reef.setTaken([reef.bits[0].id, reef.bits[5].id, 12]); assert.equal(reef.left, SUNKEN - 2)
  }
})
test('the scroll crosses things off once, as they are done', () => {
  const d = load()
  assert.equal(new Set(QUESTS.map((q) => q.id)).size, QUESTS.length)
  assert.deepEqual(crossOff(d), [])
  d.deeds.swim = true; d.sunk = 9
  assert.deepEqual(crossOff(d).map((q) => q.id), ['swim'])
  d.sunk = 10
  assert.deepEqual(crossOff(d).map((q) => q.id), ['sunk'])
  assert.deepEqual(crossOff(d), [])
  for (const q of QUESTS) { const [n, of] = q.at(d); assert.ok(n >= 0 && n <= of && of > 0, q.id) }
})
