import assert from 'node:assert/strict'
import test from 'node:test'
import { Vector3 } from 'three'
import { makeTown } from '../src/world/buildings.ts'
import * as L from '../src/world/layout.ts'
import { LOOSE, makeLoose } from '../src/world/loose.ts'
import { makePlants } from '../src/world/plants.ts'
import { makeStreets } from '../src/world/street.ts'
import { newMaps, obstacles } from '../src/world/walk.ts'

test('barrels, crates and balls slide, tip and roll, come to rest on the ground, and go home again', (t) => {
  const wrong = new Set<string>(), eye = new Vector3(0, 50, 0), seen: Record<string, number> = {}
  for (const c of [0, 2, 17, 43]) {
    L.buildCity(c); newMaps(); makeTown(); makeStreets(); makePlants()
    const mine = obstacles(true), theirs = obstacles(), loose = makeLoose({ clear: (a, r) => mine.clear(a, r), people: () => [], seen: () => false })
    for (const b of loose.bodies) seen[b.kind] = (seen[b.kind] ?? 0) + 1
    for (const o of LOOSE.slice(0, 60)) {
      const b = loose.bodies.find((b) => b.home === o)!, was = { x: b.x, y: b.y, z: b.z }
      if (b.home.h) continue
      if (theirs.free(o.x, o.z, 0)) wrong.add(`${c}: people walk through a ${b.kind}`)
      for (const fast of [1.2, 3.6, 8]) {
        const a = fast * 7 + o.x; let away = 0, tipped = 0
        for (let i = 0, s = -1.2; i < 400; i++) {
          if (s < 0.6) { s += fast / 60; loose.push(b.home.x + Math.sin(a) * s, b.home.z + Math.cos(a) * s, L.floorAt(b.home.x, b.home.z), Math.sin(a) * fast, Math.cos(a) * fast, 0.26, fast > 5 ? 75 : 45) }
          loose.step(1 / 60, eye)
          for (const k of [b.x, b.y, b.z, b.v.x, b.v.y, b.w.y, b.q.w]) if (!Number.isFinite(k)) { wrong.add(`${c}: a ${b.kind} blows up`); return assert.fail([...wrong].join()) }
          const over = b.y - L.floorAt(b.x, b.z); if (over < (b.kind === 'crate' ? 0.06 : 0.12) && L.floorAt(b.x, b.z) > 0.3) wrong.add(`${c}: a ${b.kind} sinks in (${over.toFixed(2)})`)
          if (over > 1 && b.y - was.y > 1.3) wrong.add(`${c}: a ${b.kind} flies off (${(b.y - was.y).toFixed(1)})`)
          away = Math.max(away, Math.hypot(b.x - was.x, b.z - was.z)); tipped = Math.max(tipped, 1 - new Vector3(0, 1, 0).applyQuaternion(b.q).y)
        }
        if (fast > 1.5 && away < 0.1) wrong.add(`${c}: a ${b.kind} does not budge`)
        if (away > 26) wrong.add(`${c}: a ${b.kind} goes ${away.toFixed(0)} metres`)
        if (b.kind === 'barrel' && fast === 8 && tipped < 0.3) seen.upright = (seen.upright ?? 0) + 1
        eye.set(300, 50, 300); b.away = 99; b.awake = false; loose.step(1 / 60, eye); eye.set(0, 50, 0)
        for (const o2 of loose.bodies) if (o2 !== b && o2.away) { o2.away = 99; o2.awake = false }
        eye.set(300, 50, 300); loose.step(1 / 60, eye); eye.set(0, 50, 0)
        if (Math.hypot(b.x - was.x, b.z - was.z) > 1e-6 || Math.abs(b.y - was.y) > 1e-6) wrong.add(`${c}: a ${b.kind} does not go home`)
      }
    }
  }
  t.diagnostic(JSON.stringify(seen))
  assert.deepEqual([...wrong].slice(0, 12), [])
})
