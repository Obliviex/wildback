// Stalls, the food cart, the fishing hut and the rowing boats: solid, out of the way, and looked after.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { BENCHES, makeTown } from '../src/world/buildings.ts'
import { bed, height, shore } from '../src/world/globe.ts'
import { buildCity, HOUSES, JUNK, PIERS, PLAZA, roadDistance, STANDS } from '../src/world/layout.ts'
import { makePeople } from '../src/world/people.ts'
import { plan } from '../src/world/plan.ts'
import { makePlants, TREES } from '../src/world/plants.ts'
import { makeStreets } from '../src/world/street.ts'
import { newMaps, obstacles } from '../src/world/walk.ts'

test('every city has a few stalls, and nothing stands in the way of anything', () => {
  for (const city of [0, 1, 2, 3, 4, 5, 9, 17, 21, 30, 43, 64]) {
    buildCity(city); newMaps(); TREES.length = 0
    const town = makeTown(); makeStreets(); makePlants()
    const solid = obstacles(), stalls = STANDS.filter((o) => o.kind !== 'hut'), name = (o: { kind: string }) => `city ${city}, ${o.kind}`
    assert.ok(stalls.length >= 4, `city ${city} has ${stalls.length} stalls`)
    for (const o of STANDS) {
      const at = (a: number, b: number) => ({ x: o.x + a * Math.cos(o.turn) + b * Math.sin(o.turn), z: o.z - a * Math.sin(o.turn) + b * Math.cos(o.turn) })
      assert.ok(roadDistance(o.x, o.z) > 2, `${name(o)} stands in the street`)
      assert.ok(shore(o.x, o.z) > 1 && height(o.x, o.z) > 0.2, `${name(o)} stands in the water`)
      assert.ok(Math.hypot(o.x - PLAZA.x, o.z - PLAZA.z) > PLAZA.r, `${name(o)} is on the square`)
      assert.ok(!solid.free(o.x, o.z, 0.2), `${name(o)} can be walked through`)
      if (o.kind !== 'hut') { for (const a of [-0.9, 0, 0.9]) if (o.kind !== 'cart' || Math.abs(a) < 0.5) assert.ok(!solid.free(at(a, 0.1).x, at(a, 0.1).z, 0.1), `${name(o)} has a gap`); assert.ok(solid.free(at(0, 1.3).x, at(0, 1.3).z, 0.2), `nobody can get to ${name(o)}`) }
      for (const h of HOUSES) { const c = Math.cos(h.turn), s = Math.sin(h.turn); for (const [a, b] of [[-1, -0.5], [1, -0.5], [-1, 0.5], [1, 0.5]]) { const p = at(a, b), dx = p.x - h.x, dz = p.z - h.z; assert.ok(Math.abs(dx * c - dz * s) > h.w / 2 || Math.abs(dx * s + dz * c) > h.d / 2, `${name(o)} is in a house`) } }
      for (const j of JUNK) assert.ok(Math.hypot(j.x - o.x, j.z - o.z) > 1, `${name(o)} is in the rubbish`)
      for (const b of BENCHES) assert.ok(Math.hypot(b.x - o.x, b.z - o.z) > 1.4, `${name(o)} is on a bench`)
      for (const t of TREES) assert.ok(Math.hypot(t.x - o.x, t.z - o.z) > 1.2, `${name(o)} has a tree through it`)
    }
    for (const b of town.boats.filter((b) => b.tied)) {
      assert.ok(bed(b.x, b.z) < -0.5, `city ${city}: a rowing boat on dry land`)
      assert.ok(!solid.free(b.x, b.z, 0.2, 'sea'), `city ${city}: a rowing boat you can swim through`)
      assert.ok(PIERS.some((p) => Math.abs(p.x - b.x) < 3), `city ${city}: a rowing boat tied to nothing`)
    }
    if (plan.kind === 'bay') assert.ok(town.boats.filter((b) => b.tied).length >= 1)
    const people = makePeople(), keepers = people.everyone.filter((w) => w.keeps)
    assert.equal(new Set(keepers.map((w) => w.keeps)).size, keepers.length)
    assert.ok(keepers.length >= stalls.length - 1, `city ${city}: ${keepers.length} keepers for ${stalls.length} stalls`)
  }
})
