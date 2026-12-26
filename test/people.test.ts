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
test('people walk about without going through anything, jumping, or standing in each other', (t) => {
  let dice = 7 // the same walk every time
  t.mock.method(Math, 'random', () => (dice = (dice * 16807) % 2147483647) / 2147483647)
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

test('someone you greet stops, faces you wherever you go, and carries on afterwards', (t) => {
  let dice = Number(process.env.SEED ?? 7) // the same people every time
  t.mock.method(Math, 'random', () => (dice = (dice * 16807) % 2147483647) / 2147483647)
  const eye = { position: new Vector3(0, 1e6, 0), quaternion: new Quaternion() }
  L.buildCity(17); makeTown(); makeStreets(); makePlants()
  const { everyone, step, hail, speak, bye } = makePeople(), close = (you: L.Spot) => new Set(everyone.filter((o) => Math.hypot(o.x - you.x, o.z - you.z) < 0.5))
  const run = (s: number, you: L.Spot | null) => {
    const before = you && close(you) // the test may put you down beside somebody; what matters is that nobody comes to you
    for (let i = 0; i < s * 20; i++) { step(0.05, eye, you); if (you) for (const o of close(you)) assert.ok(before!.has(o), 'nobody walks through you') }
  }
  run(5, null)
  for (const state of ['walk', 'talk', 'sit'] as const) {
    const w = everyone.find((w) => w.state === state && w.wave === 0)!, you = { x: w.x + Math.sin(w.turn + 1) * 1.2, z: w.z + Math.cos(w.turn + 1) * 1.2 }, off = () => { const d = Math.atan2(you.x - w.x, you.z - w.z) - w.turn - (state === 'sit' ? w.look : 0); return Math.abs(Math.atan2(Math.sin(d), Math.cos(d))) }
    const turn = w.turn
    hail(w, you); assert.ok(w.wave > 0); run(2.5, you)
    const x = w.x, z = w.z
    assert.ok(w.walk < 0.02 && off() < 0.1, `${state} faces you`)
    speak(w, 2); run(1, you); assert.ok(w.talk > 0.9 && w.quiet)
    if (state !== 'sit') { you.x = w.x - Math.sin(w.turn) * 1.2; you.z = w.z - Math.cos(w.turn) * 1.2 }
    run(3, you); assert.ok(w.talk < 0.1 && off() < 0.1, `${state} follows you round`)
    assert.ok(Math.hypot(w.x - x, w.z - z) < 0.02, `${state} stays put`)
    bye(w); run(1.5, null); assert.equal(w.wave, 0); assert.equal(w.host, null)
    if (state === 'sit') assert.equal(w.turn, turn)
    let far = 0 // at any moment, as they may turn round and come back
    for (let i = 0; i < (state === 'walk' ? 14 : 90); i++) { run(1, null); far = Math.max(far, Math.hypot(w.x - x, w.z - z)) }
    if (state !== 'sit') assert.ok(far > 0.8, `${state} moves on`)
  }
})
