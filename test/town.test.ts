import assert from 'node:assert/strict'
import test from 'node:test'
import type { Mesh } from 'three'
import { BEDS, BENCHES, makeTown } from '../src/world/buildings.ts'
import { buildCity, CITIES } from '../src/world/layout.ts'

/** Every city takes a while, so normally a spread of them is built. ALL=1 builds every one. */
const every = process.env.ALL ? 1 : 11
test('towns are built without broken shapes', () => {
  let most = 0
  for (let c = 0; c < CITIES; c += every) {
    buildCity(c)
    const town = makeTown()
    let points = 0
    town.group.traverse((o) => {
      const g = (o as Mesh).geometry
      if (!g) return
      for (const name of ['position', 'normal', 'color']) assert.ok(g.attributes[name].array.every(Number.isFinite), `city ${c}: a ${name} is not a number`)
      points += g.attributes.position.count
      g.dispose()
    })
    most = Math.max(most, points / 3)
    assert.ok(BEDS.length > 300 && BENCHES.length > 4 && BEDS.every((b) => Number.isFinite(b.x + b.z + b.h + b.size)), `city ${c}: plants or benches are missing`)
  }
  assert.ok(most < 1_600_000, `the biggest town has ${Math.round(most)} triangles`)
  if (process.env.ALL) console.log('biggest town:', Math.round(most), 'triangles')
  buildCity(0)
})
