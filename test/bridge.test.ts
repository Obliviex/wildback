import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Raycaster } from 'three'
import { makeTown } from '../src/world/buildings.ts'
import { height, streamX, toWorld } from '../src/world/globe.ts'
import { ROADS, buildCity } from '../src/world/layout.ts'
import { ground, obstacles } from '../src/world/walk.ts'

test('people cross bridges on top of the boards, not inside them', () => {
  for (const city of [0]) {
    buildCity(city)
    const { group } = makeTown(), ray = new Raycaster()
    obstacles(); group.updateMatrixWorld(true)
    let looked = 0
    for (const road of ROADS) for (let i = 1; i < road.length; i++) {
      const a = road[i - 1], b = road[i], long = Math.hypot(b.x - a.x, b.z - a.z)
      for (let t = 0; t <= 1; t += 0.01) {
        const x = a.x + (b.x - a.x) * t, z = a.z + (b.z - a.z) * t
        if (Math.abs(x - streamX(z)) > Math.abs(b.x - a.x) * 0.006 + 0.03) continue
        for (const k of [-2.5, 1]) {
          let gap = 9
          for (const more of [0, 0.1]) { // a second look if the first falls between two boards
            const px = x + ((b.x - a.x) / long) * (k + more), pz = z + ((b.z - a.z) / long) * (k + more), top = ground(px, pz)
            if (height(px, pz) > top - 0.1) { gap = 0; break } // the land itself is higher here
            const from = toWorld(px, pz, top + 0.7)
            ray.set(from, toWorld(px, pz, top - 2).sub(from).normalize()); ray.far = 2
            gap = (ray.intersectObject(group, true)[0]?.distance ?? 9) - 0.7
            if (Math.abs(gap) < 0.08) { looked++; break }
          }
          assert.ok(Math.abs(gap) < 0.08, `city ${city}: feet are ${gap.toFixed(2)} above the boards`)
        }
        break
      }
    }
    assert.ok(looked > 3, `only ${looked} places to look at in city ${city}`)
  }
})
