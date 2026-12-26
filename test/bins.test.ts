import assert from 'node:assert/strict'
import test from 'node:test'
import * as L from '../src/world/layout.ts'
import { makeStreets } from '../src/world/street.ts'
import { obstacles } from '../src/world/walk.ts'

test('every city has trash cans you can walk up to, never far from a street', () => {
  for (const city of [0, 1, 7, 37, 119]) {
    L.buildCity(city); makeStreets()
    const solid = obstacles()
    assert.ok(L.BINS.length >= 6, `city ${city} has ${L.BINS.length}`)
    for (const b of L.BINS) assert.ok([...Array(24).keys()].some((i) => solid.free(b.x + Math.cos(i / 3.82) * 1.2, b.z + Math.sin(i / 3.82) * 1.2, 0.24)), `city ${city}: nobody can reach ${b.x},${b.z}`)
    const far = L.ROADS.flat().filter((p) => Math.hypot(p.x, p.z) < 85).map((p) => Math.min(...L.BINS.map((b) => Math.hypot(b.x - p.x, b.z - p.z))))
    assert.ok(Math.max(...far) < 45, `city ${city}: ${Math.max(...far)} m to the nearest`)
  }
})
