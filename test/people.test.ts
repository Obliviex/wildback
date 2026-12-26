import assert from 'node:assert/strict'
import test from 'node:test'
import { Quaternion, Vector3 } from 'three'
import { BENCHES, makeTown } from '../src/world/buildings.ts'
import { coast } from '../src/world/globe.ts'
import * as L from '../src/world/layout.ts'
import { makePeople } from '../src/world/people.ts'
import { TREES, makePlants } from '../src/world/plants.ts'
import { makeStreets } from '../src/world/street.ts'

// test/walk.ts does the same for every city, and says where
test('people walk about without going through anything, jumping, or standing in each other', () => {
  const eye = { position: new Vector3(0, 1e6, 0), quaternion: new Quaternion() }, wrong: string[] = [], gap = (a: L.Spot, b: L.Spot) => Math.hypot(a.x - b.x, a.z - b.z)
  for (const c of [0, 17, 43, 68, 96, 119]) {
    L.buildCity(c); makeTown(); makeStreets(); makePlants()
    const { everyone, step } = makePeople(), last = everyone.map((w) => ({ x: w.x, z: w.z })), gone = everyone.map(() => 0)
    const things = [...TREES.map((t) => ({ ...t, r: 0.34 })), ...L.OBSTACLES, ...L.JUNK.map((j) => ({ ...j, r: 0.75 * j.size })), { ...L.PLAZA, r: 2.5 }]
    for (let i = 0; i < 1200; i++) {
      step(0.1, eye)
      everyone.forEach((w, n) => {
        const bad = (what: string) => wrong.push(`${L.cityName(c)}: ${what} at ${w.x.toFixed(1)}, ${w.z.toFixed(1)}`), by = gap(w, last[n])
        if (!(by < 0.16)) bad('a jump')
        gone[n] += by; last[n].x = w.x; last[n].z = w.z
        if (i % 5 || w.state === 'sit') return
        if (coast(w.x) - w.z < 0) bad('in the sea')
        for (const h of L.HOUSES) { const dx = w.x - h.x, dz = w.z - h.z, cs = Math.cos(h.turn), sn = Math.sin(h.turn); if (Math.abs(dx * cs - dz * sn) < h.w / 2 && Math.abs(dx * sn + dz * cs) < h.d / 2) bad('in a house') }
        for (const t of things) if (Math.abs(t.x - w.x) < t.r && gap(t, w) < t.r) bad('in something solid')
        for (const b of BENCHES) if (gap(b, w) < 0.33) bad('in a bench')
        for (let k = 0; k < n; k++) if (gap(everyone[k], w) < 0.3) bad('in somebody')
      })
    }
    const still = everyone.filter((w, n) => w.state !== 'sit' && gone[n] < 12).length
    if (still > 8) wrong.push(`${L.cityName(c)}: ${still} people hardly moved`)
  }
  assert.deepEqual(wrong.slice(0, 12), [])
})
