import assert from 'node:assert/strict'
import test from 'node:test'
import { Quaternion, Vector3 } from 'three'
import { footAt } from '../src/world/beast.ts'
import { BENCHES, makeTown } from '../src/world/buildings.ts'
import { FLEES, LAND, livesHere, makeCreatures, models, RETURNS, type Species } from '../src/world/creatures.ts'
import { height, shore } from '../src/world/globe.ts'
import { uniforms } from '../src/world/heal.ts'
import * as L from '../src/world/layout.ts'
import { TREES, makePlants } from '../src/world/plants.ts'
import { ground } from '../src/world/walk.ts'

test('a foot on the ground stays where it was put while the body passes over it', () => {
  const gait = { stride: 0.8, duty: 0.63, lift: 0.1 }
  for (let u = 0; u < gait.duty - 0.02; u += 0.02) {
    const a = footAt(u, gait), b = footAt(u + 0.02, gait)
    assert.equal(b.y, 0)
    assert.ok(Math.abs(b.z - a.z + 0.02 * gait.stride) < 1e-9)
  }
})
test('every animal is whole, stands on the ground and can reach its next step', () => {
  for (const { kind } of RETURNS) {
    const b = models[kind](), g = b.build(LAND[kind]?.scale ?? 1), p = g.attributes.position
    assert.ok(p.array.every(Number.isFinite), kind)
    if ((LAND[kind]?.feeds ?? 0) > 0) assert.ok(Math.abs(b.mouth) < 0.04, `${kind} feeds ${b.mouth.toFixed(2)} above the ground`)
    assert.ok(b.stretch < 1.1, `${kind} has to stretch its legs ${b.stretch.toFixed(2)} times`)
    if (LAND[kind] && kind !== 'duck') { g.computeBoundingBox(); assert.ok(Math.abs(g.boundingBox!.min.y) < 0.02, `${kind} floats or sinks by ${g.boundingBox!.min.y.toFixed(3)}`) }
  }
})
for (const city of [0, 36, 47, 101]) test(`animals in city ${city} never walk through anything, slide sideways or leave their own ground`, () => {
  const eye = { position: new Vector3(0, 1e6, 0), quaternion: new Quaternion() }, wrong = new Map<string, number>()
  {
    L.buildCity(city); makeTown(); makePlants()
    const life = makeCreatures(), dt = 1 / 20, gone: Partial<Record<Species, number>> = {}, lost = new Map<object, number>()
    for (const f of life.flocks) if (LAND[f.kind]) for (const b of f.list) if (life.people.everyone.some((p) => Math.hypot(p.x - b.x, p.z - b.z) < 1)) wrong.set(`${city} ${f.kind} starts on top of somebody`, 1)
    for (let i = 0; i < 90 / dt; i++) {
      const was = life.flocks.map((f) => f.list.map((b) => [b.x, b.z]))
      if (i % 300 === 150) life.flocks.forEach((f) => f.list.forEach((b, n) => { if (n % 3 === 0) b.hop = 1 })) // some of them get excited
      uniforms.uTime.value += dt
      life.step(dt, 200, null, eye)
      // a little one may have to go the long way round a house, but it has to catch up with the one it follows
      for (const f of life.flocks) if (f.young) for (const b of f.list) {
        const t = Math.hypot(b.home.x - b.x, b.home.z - b.z) > 7 ? (lost.get(b) ?? 0) + dt : 0
        lost.set(b, t)
        if (t > 30) wrong.set(`${city} a young ${f.kind} loses its mother`, 1)
      }
      life.flocks.forEach((f, k) => {
        if (f.kind === 'dolphin' && f.list.some((b) => [-3, 3].some((x) => [-3, 3].some((z) => Math.hypot(L.RIG.x + x - b.x, L.RIG.z + z - b.z) < 0.9)))) wrong.set(`${city} dolphin swims into the platform`, 1)
        if (f.kind === 'gull') { f.list.forEach((b, n) => { if (n % 3 === 0 && b.home.x !== 0 && Math.hypot(b.x - was[k][n][0], b.z - was[k][n][1]) > 14 * dt) wrong.set(`${city} gull jumps`, 1); if (n % 3 === 0 && b.home.x !== 0 && !b.path && (L.blocked(b.x, b.z) || shore(b.x, b.z) < 0)) wrong.set(`${city} gull stands in something`, 1) }); return }
        if (!LAND[f.kind]) return
        f.list.forEach((b, n) => {
          const bad = (why: string) => wrong.set(`${city} ${f.kind} ${why}`, (wrong.get(`${city} ${f.kind} ${why}`) ?? 0) + 1)
          const dx = b.x - was[k][n][0], dz = b.z - was[k][n][1], d = Math.hypot(dx, dz)
          gone[f.kind] = (gone[f.kind] ?? 0) + d
          if (!Number.isFinite(b.x + b.z + height(b.x, b.z))) bad('is nowhere')
          if (d > 1e-4 && (dx * Math.sin(b.turn) + dz * Math.cos(b.turn)) / d < 0.999) bad('slides')
          if (d > 1e-4 && life.people.everyone.some((p) => { const near = Math.hypot(p.x - b.x, p.z - b.z); return near < 0.6 && near < Math.hypot(p.x - was[k][n][0], p.z - was[k][n][1]) - 1e-9 })) bad('walks into somebody')
          if (i % 8) return // where they are only needs a look a few times a second
          if (ground(b.x, b.z) > Math.max(0, height(b.x, b.z)) + 0.05) bad('sinks into a bridge')
          if (L.blocked(b.x, b.z)) bad('is inside a building')
          if (TREES.some((t) => Math.hypot(t.x - b.x, t.z - b.z) < 0.4)) bad('is inside a tree')
          if (BENCHES.some((t) => Math.hypot(t.x - b.x, t.z - b.z) < 0.4)) bad('is inside a bench')
          if (f.kind !== 'duck' && f.kind !== 'heron' && f.kind !== 'flamingo' && shore(b.x, b.z) < 0) bad('is in the sea')
          for (const o of f.list) if (o !== b && Math.hypot(o.x - b.x, o.z - b.z) < 0.12) bad('is inside another')
        })
      })
    }
    for (const kind of Object.keys(LAND) as Species[]) if (livesHere(kind) && !(gone[kind]! > 1)) wrong.set(`${city} ${kind} never moves`, 1)
  }
  assert.deepEqual([...wrong], [])
})

for (const city of [0, 47]) test(`animals in city ${city} run from you when you walk up, let you sneak closer, and never run through anything`, () => {
  L.buildCity(city); makeTown(); makePlants()
  const life = makeCreatures(), dt = 1 / 30, eye = { position: new Vector3(0, 1e6, 0), quaternion: new Quaternion() }, wrong = new Map<string, number>(), told: string[] = []
  const bad = (why: string) => wrong.set(why, (wrong.get(why) ?? 0) + 1)
  const run = (s: number, you: { x: number; z: number; noise: number } | null, each = () => {}) => { for (let i = 0; i < s / dt; i++) { uniforms.uTime.value += dt; life.step(dt, 200, null, eye, you); each() } }
  run(4, null)
  for (const f of life.flocks) {
    const flees = FLEES[f.kind]
    if (!flees) continue
    const closest = { walk: [] as number[], sneak: [] as number[] }
    let far = 0
    for (const way of ['walk', 'sneak'] as const) for (const b of f.list.slice(0, 5)) {
      b.run = false
      const a = b.seed * 6.28, you = { x: b.x + Math.cos(a) * (flees.near + 2), z: b.z + Math.sin(a) * (flees.near + 2), noise: way === 'walk' ? 1 : 0.4 }, speed = way === 'walk' ? 2.7 : 1.15, at = [b.x, b.z]
      let first = 0, x = b.x, z = b.z
      run(way === 'walk' ? 4 : 7, you, () => {
        const d = Math.hypot(b.x - you.x, b.z - you.z)
        if (b.run && !first) first = d
        if (d > 0.6) { you.x += ((b.x - you.x) / d) * speed * dt; you.z += ((b.z - you.z) / d) * speed * dt }
        const went = Math.hypot(b.x - x, b.z - z)
        if (went > (flees.speed + 0.5) * dt) bad(`${f.kind} jumps`)
        if (went > 1e-4 && ((b.x - x) * Math.sin(b.turn) + (b.z - z) * Math.cos(b.turn)) / went < 0.99) bad(`${f.kind} slides`)
        x = b.x; z = b.z
        if (L.blocked(x, z)) bad(`${f.kind} runs into a building`)
        if (TREES.some((t) => Math.hypot(t.x - x, t.z - z) < 0.4)) bad(`${f.kind} runs into a tree`)
        if (!['duck', 'heron', 'flamingo'].includes(f.kind) && shore(x, z) < 0) bad(`${f.kind} runs into the sea`)
      })
      if (first) closest[way].push(first)
      if (way === 'walk') far += Math.hypot(b.x - at[0], b.z - at[1]) / 5
    }
    const mean = (l: number[]) => l.reduce((a, b) => a + b, 0) / (l.length || 1)
    told.push(`${f.kind} ran ${closest.walk.length}/5 at ${mean(closest.walk).toFixed(1)}, sneaking ${mean(closest.sneak).toFixed(1)}, went ${far.toFixed(1)}`)
    if (closest.walk.length < 4) bad(`${f.kind} doesn't run`)
    if (closest.sneak.length && mean(closest.sneak) > mean(closest.walk) * 0.75) bad(`${f.kind} hears you sneak`)
  }
  console.log(told.join('\n'))
  run(150, null)
  for (const f of life.flocks) if (FLEES[f.kind] && f.list.some((b) => b.run)) bad(`${f.kind} never calms down`)
  assert.deepEqual([...wrong], [])
})
