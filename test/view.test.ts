// The camera must be able to see every piece of junk, in every city, without a building in the way.
import test from 'node:test'
import assert from 'node:assert/strict'
import { makeTown } from '../src/world/buildings.ts'
import { JUNK, buildCity } from '../src/world/layout.ts'
import { makeSight } from '../src/world/sight.ts'

test('no piece of junk is hidden behind a building, and the camera is never inside one', () => {
  for (const c of [0, 1, 7, 23, 58, 90]) {
    buildCity(c)
    const sight = makeSight([makeTown().group]), missed: string[] = []
    for (const j of JUNK) {
      let clear = false
      for (const dist of [9, 13, 17, 22]) for (const pitch of [0.13, 0.22, 0.34, 0.5, 0.75, 1.05]) for (let yaw = -2.8; yaw < 3.4 && !clear; yaw += 0.22) clear = !sight.blocked(j.x, j.z, yaw, pitch, dist, true)
      if (!clear) missed.push(`${c}: ${j.x.toFixed(0)},${j.z.toFixed(0)}`)
      // and however you turn the view yourself, it finds a way out
      for (let yaw = 0; yaw < 6.28; yaw += 0.7) { const o = sight.open(j.x, j.z, yaw, 0.15, 16); assert.equal(sight.blocked(j.x, j.z, yaw, 0.15 + o.rise, 16 * o.reach), 0, `city ${c}, turning at ${j.x},${j.z}`) }
    }
    assert.deepEqual(missed, [])
  }
})
