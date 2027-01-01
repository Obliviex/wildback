import assert from 'node:assert/strict'
import test from 'node:test'
import { Quaternion, Vector3 } from 'three'
import { makeTown } from '../src/world/buildings.ts'
import { DECK, crossings, floorAt } from '../src/world/layout.ts'
import { brook, height, shore, streamX } from '../src/world/globe.ts'
import { plan } from '../src/world/plan.ts'
import * as L from '../src/world/layout.ts'
import { makePeople } from '../src/world/people.ts'

/** PART=0/4 with ALL=1 checks a quarter of all the cities. */
const [part, parts] = (process.env.PART ?? '0/1').split('/').map(Number), list = process.env.ONLY ? process.env.ONLY.split(',').map(Number) : process.env.ALL ? Array.from({ length: L.CITIES }, (_, c) => c).filter((c) => c % parts === part) : [0, 13, 33, 43, 80]
test('every bridge joins both banks, clears the water and is easy to climb', () => {
  const wrong: string[] = []
  for (let c = 0; c < L.CITIES; c++) {
    L.buildCity(c)
    const name = L.cityName(c), all = L.ROADS.flatMap(crossings)
    if (!all.length && plan.from < plan.to) wrong.push(`${name}: no bridge`)
    for (const b of all) {
      const mid = b[b.length >> 1], side = (p: (typeof b)[number], k: number) => height(p.x - p.dz * k, p.z + p.dx * k)
      for (const p of [b[0], b[b.length - 1]]) if (Math.abs(p.h - Math.max(...[-DECK, 0, DECK].map((k) => side(p, k)))) > 0.2) wrong.push(`${name}: a bridge does not meet its bank`)
      if (mid.h < Math.max(0, height(mid.x, mid.z) + 0.42) + 0.3) wrong.push(`${name}: a bridge is in the water`)
      b.forEach((p, i) => {
        if (p.h < height(p.x, p.z)) wrong.push(`${name}: a bridge is under the ground`)
        const steep = i ? Math.abs(p.h - b[i - 1].h) / Math.hypot(p.x - b[i - 1].x, p.z - b[i - 1].z) : 0
        if (steep > 1) wrong.push(`${name}: a bridge climbs ${steep.toFixed(2)}`)
      })
    }
  }
  assert.deepEqual([wrong.length, ...wrong.slice(0, 12)], [0])
})
test('people cross on top of the bridges, never through the stream', () => {
  const eye = { position: new Vector3(0, 1e6, 0), quaternion: new Quaternion() }, wrong: string[] = []
  let crossed = 0
  for (const c of list) {
    L.buildCity(c); makeTown()
    const name = L.cityName(c)
    const { everyone, step } = makePeople(), last = everyone.map((w) => floorAt(w.x, w.z)), over = new Set<number>(), gone = everyone.map((w) => ({ x: w.x, z: w.z, d: 0 }))
    for (let i = 0; i < 1800; i++) {
      step(0.1, eye)
      everyone.forEach((w, n) => {
        const h = floorAt(w.x, w.z), g = gone[n]
        g.d += Math.hypot(w.x - g.x, w.z - g.z); g.x = w.x; g.z = w.z
        if (brook(w.x, w.z) < 1.7 || shore(w.x, w.z) < 0.5) { over.add(n); if (h < height(w.x, w.z) + 0.25) wrong.push(`${name}: someone is in the stream at ${w.x.toFixed(1)}, ${w.z.toFixed(1)}, ${w.state} ${i} deck ${(h - height(w.x, w.z)).toFixed(2)} off ${(w.x - streamX(w.z)).toFixed(2)} road ${L.roadDistance(w.x, w.z).toFixed(2)}`) }
        if (Math.abs(h - last[n]) > 0.35) wrong.push(`${name}: a step of ${(h - last[n]).toFixed(2)} at ${w.x.toFixed(1)}, ${w.z.toFixed(1)}`)
        last[n] = h
      })
    }
    crossed += over.size
    const idle = everyone.filter((w, n) => w.state !== 'sit' && gone[n].d < 12).length
    if (idle > 10) wrong.push(`${name}: ${idle} people hardly moved`)
  }
  if (process.env.ALL) console.log(JSON.stringify({ crossed, wrong: wrong.length, kinds: [...new Set(wrong.map((w) => w.replace(/ at .*/, '').replace(/-?[\d.]+/g, '#')))].slice(0, 40) }))
  assert.ok(crossed > 0, 'nobody used a bridge')
  assert.deepEqual(wrong.slice(0, 12), [])
})
