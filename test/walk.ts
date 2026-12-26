// Lets the people of every city walk for a while and notes whatever they walk through.
import { Quaternion, Vector3 } from 'three'
import { coast, height, streamX } from '../src/world/globe.ts'
import * as L from '../src/world/layout.ts'
import { BENCHES, makeTown } from '../src/world/buildings.ts'
import { TREES, makePlants } from '../src/world/plants.ts'
import { makePeople } from '../src/world/people.ts'
import { makeStreets } from '../src/world/street.ts'

const [part, parts] = (process.env.PART ?? '0/1').split('/').map(Number), MINUTES = Number(process.env.MINUTES ?? 6), plants = process.env.PLANTS !== '0'
const eye = { position: new Vector3(0, 1e6, 0), quaternion: new Quaternion() }
const out: Record<string, unknown>[] = []
for (let c = part; c < L.CITIES; c += parts) {
  L.buildCity(c)
  TREES.length = 0
  makeTown(); makeStreets(); if (plants) makePlants()
  const p = makePeople(), hits = new Map<string, { n: number; at: string; who: Set<number> }>(), dt = 0.1
  const chatters = new Set(p.everyone.flatMap((w, n) => (w.state === 'talk' ? [n] : [])))
  const jumps = p.everyone.map((w) => [w.x, w.z])
  let samples = 0
  const from = p.everyone.map(() => 0)
  for (let i = 0; i < (MINUTES * 60) / dt; i++) {
    p.step(dt, eye)
    p.everyone.forEach((w, n) => {
      samples++
      const note = (thing: string) => { const what = thing + (chatters.has(n) ? ' [started in a chat]' : ''), h = hits.get(what) ?? { n: 0, at: `${w.x.toFixed(1)},${w.z.toFixed(1)} ${w.state}`, who: new Set() }; h.n++; h.who.add(n); hits.set(what, h) }
      if (!Number.isFinite(w.x + w.z)) return note('not a number')
      if (Math.hypot(w.x - jumps[n][0], w.z - jumps[n][1]) > 0.16) note('jump')
      from[n] += Math.hypot(w.x - jumps[n][0], w.z - jumps[n][1])
      jumps[n] = [w.x, w.z]
      for (const o of L.OBSTACLES) if (Math.hypot(w.x - o.x, w.z - o.z) < o.r) note('street thing')
      p.everyone.forEach((o, k) => { if (k < n && Math.hypot(w.x - o.x, w.z - o.z) < 0.3) note('each other') })
      if (coast(w.x) - w.z < 0) note('sea')
      if (Math.abs(w.x - streamX(w.z)) < 1.8 && L.roadDistance(w.x, w.z) > 2) note('stream, off the bridge')
      for (const h of L.HOUSES) {
        const dx = w.x - h.x, dz = w.z - h.z
        if (dx * dx + dz * dz > 16) continue
        const cs = Math.cos(h.turn), sn = Math.sin(h.turn), a = dx * cs - dz * sn, b = dx * sn + dz * cs
        if (Math.abs(a) < h.w / 2 && Math.abs(b) < h.d / 2) note('house')
      }
      for (const t of L.TOWERS) if (Math.hypot(w.x - t.x, w.z - t.z) < t.r * (t.style === 'slab' ? 0.62 : 0.85)) note('tower')
      for (const [name, o, r] of [['factory', L.FACTORY, 6], ['town landmark', L.CHURCH, 3.5], ['hill landmark', L.RUIN, 5], ['lighthouse', L.LIGHTHOUSE, 1.95]] as const) if (Math.hypot(w.x - o.x, w.z - o.z) < r) note(name)
      if (plants) for (const t of TREES) if (Math.abs(w.x - t.x) < 0.4 && Math.hypot(w.x - t.x, w.z - t.z) < 0.4) note('tree trunk')
      if (w.state !== 'sit') for (const b of BENCHES) if (Math.hypot(w.x - b.x, w.z - b.z) < 0.45) note('bench')
      for (const j of L.JUNK) if (Math.abs(w.x - j.x) < 0.7 && Math.hypot(w.x - j.x, w.z - j.z) < 0.7 * j.size) note('junk, before it is cleared')
    })
  }
  const travelled = [...from].sort((a, b) => a - b), idle = p.everyone.filter((w, n) => w.state !== 'sit' && from[n] < MINUTES * 6).length
  out.push({ typical: Math.round(travelled[42]), idle, c, name: L.cityName(c), houses: L.HOUSES.length, samples, hits: Object.fromEntries([...hits].map(([k, h]) => [k, { n: h.n, people: h.who.size, at: h.at }])) })
}
console.log(JSON.stringify(out))
