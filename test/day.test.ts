import assert from 'node:assert/strict'
import test from 'node:test'
import { hourOf, lightAt, TIMES } from '../src/world/day.ts'

test('a day goes from night to sunrise, noon, sunset and back without a jump you can see', () => {
  let last = lightAt(0, 1.5, 1)
  for (let h = 0; h <= 24; h += 0.02) {
    const l = lightAt(h, 1.5, 1)
    assert.ok(Math.abs(l.dir.length() - 1) < 1e-6 && Math.abs(l.sky.length() - 1) < 1e-6 && l.dir.y > 0)
    for (const k of ['night', 'gold', 'bright', 'lamps', 'red'] as const) { assert.ok(l[k] >= 0 && l[k] <= 1.001, `${k} ${l[k]}`); assert.ok(Math.abs(l[k] - last[k]) < 0.08, `${k} jumps at ${h}`) }
    if (l.moon !== last.moon) assert.ok(l.bright < 0.02, `the light jumps at ${h}`) // sun and moon change places in the dark
    last = l
  }
  assert.ok(lightAt(12, 1.5, 1).dir.y > 0.8 && lightAt(7, 1.5, 1).gold > 0.95 && lightAt(23, 1.5, 1).night === 1)
  for (const t of TIMES) for (let n = 0; n < 50; n++) { const h = hourOf(t, 1.7e12 + n * 40_000); assert.ok(h >= 0 && h < 24) }
})
