import assert from 'node:assert/strict'
import test from 'node:test'
import { Quaternion, Vector3 } from 'three'
import { trade } from '../src/store.ts'
import { makeTown } from '../src/world/buildings.ts'
import { makeCreatures } from '../src/world/creatures.ts'
import { grownTo, refuse } from '../src/world/garden.ts'
import { uniforms } from '../src/world/heal.ts'
import * as L from '../src/world/layout.ts'
import { makePlants } from '../src/world/plants.ts'

test('trash adds up to seeds, and nothing is lost on the way', () => {
  const d = { seeds: 0, scraps: 0 }
  assert.equal(trade(d, 7), 1); assert.equal(d.scraps, 2); assert.equal(trade(d, 3), 1); assert.equal(trade(d, 25), 5); assert.deepEqual(d, { seeds: 7, scraps: 0 })
})
test('a plant starts small, grows while you focus and then stops', () => {
  const p = { kind: 'tree' as const, x: 0, z: 0, at: 5e6, v: 0.5 }
  assert.ok(grownTo(p, 5e6) < 0.35); assert.ok(grownTo(p, 5e6 + 30 * 60000) > 0.5); assert.equal(grownTo(p, 9e9), 1)
})
test('nothing is planted on a street or on top of something else', () => {
  L.buildCity(0)
  const free = () => true, road = L.ROADS[0][1], open = { x: 0, z: 0 }
  for (let i = 0; i < 4000 && refuse('tree', open, free, []); i++) Object.assign(open, { x: Math.random() * 80 - 40, z: -Math.random() * 50 })
  assert.equal(refuse('tree', open, free, []), '')
  assert.match(refuse('tree', road, free, []), /street/)
  assert.match(refuse('flower', open, free, [{ kind: 'flower', ...open, at: 0, v: 0 }]), /close/)
  assert.match(refuse('bush', open, () => false, []), /room/)
})
test('animals come for food without walking through anything, and go home again', () => {
  L.buildCity(0); makeTown(); makePlants()
  const life = makeCreatures(), eye = { position: new Vector3(0, 1e6, 0), quaternion: new Quaternion() }, rabbits = life.flocks.find((f) => f.kind === 'rabbit')!, dt = 1 / 20
  const run = (s: number, each = () => {}) => { for (let i = 0; i < s / dt; i++) { uniforms.uTime.value += dt; life.step(dt, 200, null, eye); each() } }
  run(5)
  const at = { x: rabbits.list[0].x + 2, z: rabbits.list[0].z + 1 }, asked = life.invite(at, 75), guests = life.flocks.flatMap((f) => f.list.map((b) => ({ b, f }))).filter(({ b }) => b.lure?.food)
  assert.ok(asked >= 3 && guests.length === asked, `${asked}`)
  const ate = new Set<object>(); let jump = 0; const was = guests.map(({ b }) => [b.x, b.z])
  run(60, () => guests.forEach(({ b }, i) => { jump = Math.max(jump, Math.hypot(b.x - was[i][0], b.z - was[i][1])); was[i] = [b.x, b.z]; assert.ok(!L.blocked(b.x, b.z, 0)); if (b.feed > 0.9 && Math.hypot(b.x - at.x, b.z - at.z) < 2) ate.add(b) }))
  console.log('asked', asked, 'ate', ate.size, 'biggest step', jump.toFixed(2))
  assert.ok(ate.size >= 2); assert.ok(jump < 0.3)
  run(120)
  assert.ok(guests.every(({ b }) => !b.lure?.food)) // nobody waits for food that is gone
  assert.ok(guests.every(({ b }) => b.lure || Math.hypot(b.home.x - b.x, b.home.z - b.z) < 7.5)) // and whoever is far from home is on the way there
})
