import assert from 'node:assert/strict'
import test from 'node:test'
import { Object3D, Vector3 } from 'three'
import { makeTown } from '../src/world/buildings.ts'
import { bed, shore } from '../src/world/globe.ts'
import * as L from '../src/world/layout.ts'
import { makePeople } from '../src/world/people.ts'
import { makePlants } from '../src/world/plants.ts'
import { makeStreets } from '../src/world/street.ts'
import { makeTraffic } from '../src/world/traffic.ts'
import { obstacles } from '../src/world/walk.ts'


test('cyclists and boats keep to open ground and deep water, and to themselves', (t) => {
  let dice = 11
  t.mock.method(Math, 'random', () => (dice = (dice * 16807) % 2147483647) / 2147483647)
  const wrong = new Set<string>(), found: string[] = [], eye = { position: new Vector3(0, 1e6, 0), quaternion: new Object3D().quaternion }
  let bikes = 0
  for (const c of (process.env.CITIES ?? "0,1,2,3,9,17,30,43").split(",").map(Number)) {
    L.buildCity(c)
    const town = makeTown(); makeStreets(); makePlants()
    const solid = obstacles(), people = makePeople(), t0 = performance.now()
    const near = (x: number, z: number, r: number) => people.everyone.filter((o) => Math.abs(o.x - x) < r && Math.abs(o.z - z) < r)
    const traffic = makeTraffic({ solid, boats: town.boats, near, out: () => true }), took = performance.now() - t0, went = traffic.movers.map(() => 0), last = traffic.movers.map((o) => ({ x: o.x, z: o.z }))
    for (const o of traffic.movers) { o.shown = 1; if (o.kind === 'bike') people.animals.push({ at: o, long: 0.5 }) }
    bikes += traffic.movers.filter((o) => o.kind === 'bike').length; found.push(`${c}:${traffic.movers.filter((o) => o.kind === 'bike').length}b${traffic.movers.filter((o) => o.kind === 'boat').length}s ${Math.round(took)}ms`)
    for (let i = 0; i < 900; i++) {
      people.step(0.05, eye); traffic.step(0.05, i * 0.05, eye.position)
      traffic.movers.forEach((o, n) => {
        const by = Math.hypot(o.x - last[n].x, o.z - last[n].z); went[n] += by; last[n].x = o.x; last[n].z = o.z
        if (by > 0.3) wrong.add(`${c}: a ${o.kind} jumps ${by.toFixed(2)}`)
        if (o.kind === 'bike' && !solid.free(o.x, o.z, 0.2)) wrong.add(`${c}: a bike in something`)
        if (o.kind === 'boat' && (shore(o.x, o.z) > -2 || bed(o.x, o.z) > -0.4)) wrong.add(`${c}: a boat aground`)
        if (o.kind === 'bike' && o.speed > 0.8 && people.everyone.some((p) => Math.hypot(p.x - o.x, p.z - o.z) < 0.28)) wrong.add(`${c}: a bike rides into somebody`)
        for (let k = 0; k < n; k++) { const m = traffic.movers[k]; if (m.kind === o.kind && Math.hypot(m.x - o.x, m.z - o.z) < (o.kind === 'bike' ? 0.35 : 1.5)) wrong.add(`${c}: two ${o.kind}s in each other`) }
      })
    }
    traffic.movers.forEach((o, n) => { if (went[n] < 8) wrong.add(`${c}: a ${o.kind} hardly moves (${went[n].toFixed(1)})`) })
  }
  t.diagnostic(found.join('  '))
  assert.deepEqual([...wrong], [])
  assert.ok(bikes > 0)
})
