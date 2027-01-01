import assert from 'node:assert/strict'
import test from 'node:test'
import { Quaternion, Vector3 } from 'three'
import { due, monday, weekOf } from '../src/postcard.ts'
import { crossOff, QUESTS } from '../src/quests.ts'
import { FIESTA, SONGS } from '../src/songs.ts'
import { makeTown } from '../src/world/buildings.ts'
import { coast } from '../src/world/globe.ts'
import { pickHome } from '../src/world/home.ts'
import { obstacles } from '../src/world/walk.ts'
import { plan } from '../src/world/plan.ts'
import * as L from '../src/world/layout.ts'
import { makeParty } from '../src/world/party.ts'
import { makePeople } from '../src/world/people.ts'
import { boards, BOARDS, END, FOOT, HEAD, mayStep, RAMP } from '../src/world/pier.ts'
import { makePlants } from '../src/world/plants.ts'
import { makeStreets } from '../src/world/street.ts'

const pen = new Proxy({}, { get: (_, k) => (k === 'createRadialGradient' || k === 'createLinearGradient' ? () => ({ addColorStop() {} }) : () => {}), set: () => true })
Object.assign(globalThis, { document: { createElement: () => ({ width: 0, height: 0, getContext: () => pen }) } })
const gap = (a: L.Spot, b: L.Spot) => Math.hypot(a.x - b.x, a.z - b.z)

test('every pier can be walked from the sand to the far end, and not through its ropes or boathouse', () => {
  for (let c = 0; c < L.CITIES; c++) {
    L.buildCity(c)
    assert.equal(L.PIERS.length > 0, plan.sail, `city ${c} has a pier if there is water to sail on`)
    for (const p of L.PIERS) {
      const go = (from: number[], to: number[]) => mayStep({ x: p.x + from[0], z: p.z + from[1] }, { x: p.x + to[0], z: p.z + to[1] }, 0.2)
      let high = boards(p.x, p.z + FOOT - RAMP + 0.05)!
      for (let z = FOOT - RAMP + 0.05; z < HEAD; z += 0.1) { const b = boards(p.x, p.z + z)!; assert.ok(b - high < 0.12, `city ${c}: no tall step on the ramp`); high = b; assert.ok(go([0.3, z], [0.3, z + 0.1]), `city ${c}: the way is open at ${z.toFixed(1)}`) }
      assert.equal(high, BOARDS)
      for (let z = HEAD + 0.4; z < END - 0.4; z += 0.1) assert.ok(go([1.62, z], [1.62, z + 0.1]), `city ${c}: round the boathouse at ${z.toFixed(1)}`)
      assert.ok(!go([1.1, 3], [1.35, 3]) && !go([0, 11.9], [0, 12.6]))
      assert.ok(coast(p.x) < p.z + END, `city ${c}: it reaches the sea`)
    }
  }
})

for (const cities of [[0, 23, 47], [71, 101, 119]]) test(`a festival fits in the square of cities ${cities}: nobody dances through anything, and everybody goes home after`, (t) => {
  let dice = 7
  t.mock.method(Math, 'random', () => (dice = (dice * 16807) % 2147483647) / 2147483647)
  const eye = { position: new Vector3(0, 1e6, 0), quaternion: new Quaternion() }, wrong = new Set<string>()
  for (const c of cities) {
    L.buildCity(c); const town = makeTown(); makeStreets(); makePlants()
    const people = makePeople(), fest = makeParty(() => true), fair = fest.stalls.map((o) => ({ at: { x: o.x, z: o.z, shown: 1 }, long: Math.max(o.half, o.wide) }))
    if (fest.stalls.length < 2) wrong.add(`city ${c} has no room for the table or the music`)
    people.animals.push(...fair)
    if (!pickHome(town.doors, (x, z, r) => obstacles().free(x, z, r))) wrong.add(`city ${c} has no house for you`)
    people.party(true)
    const crowd = people.everyone.filter((w) => w.part)
    if (crowd.filter((w) => w.part!.kind === 'ring').length !== 12) wrong.add(`city ${c} has a gap in the ring`)
    if (crowd.length < 18) wrong.add(`city ${c} has only ${crowd.length} at its festival`)
    let was = crowd.map((w) => ({ x: w.x, z: w.z })), moved = 0
    for (let i = 0; i < 900; i++) {
      people.step(1 / 30, eye)
      crowd.forEach((w, n) => {
        const d = gap(w, was[n]); moved += d; was[n] = { x: w.x, z: w.z }
        if (d > 0.09) wrong.add(`city ${c}: a dancer jumps`)
        if (i % 10) return
        if (L.blocked(w.x, w.z)) wrong.add(`city ${c}: a ${w.part!.kind} is in a wall`)
        for (const o of L.OBSTACLES) if (gap(o, L.PLAZA) > 2.6 && gap(o, w) < o.r * 0.9) wrong.add(`city ${c}: a ${w.part!.kind} is inside something`)
        for (const o of people.everyone) if (o !== w && gap(o, w) < 0.3) wrong.add(`city ${c}: a ${w.part!.kind} and a ${o.part?.kind ?? o.state} are in each other`)
        for (const o of fest.stalls) if (gap(o, w) < o.wide) wrong.add(`city ${c}: a ${w.part!.kind} is in the food`)
      })
    }
    if (moved < 100) wrong.add(`city ${c}: nobody dances`)
    people.party(false)
    for (let i = 0; i < 300; i++) people.step(1 / 30, eye)
    if (people.everyone.some((w) => w.part || w.state === 'dance')) wrong.add(`city ${c}: the dance never ends`)
  }
  assert.deepEqual([...wrong], [])
})

test('a postcard comes once a week, and only for a week with some focus in it', () => {
  const at = (s: string) => new Date(`${s}T10:00:00`).getTime(), card = { days: { '2026-12-15': 3_600_000 } as Record<string, number>, came: [{ name: 'Foxes', at: at('2026-12-16') }], posted: '' }
  assert.equal(new Date(monday(at('2026-12-27'))).getDate(), 21)
  assert.equal(due(card, at('2026-12-18')), null)
  const w = due(card, at('2026-12-21'))!
  assert.ok(w)
  assert.equal(weekOf(card, w.start).ms, 3_600_000)
  assert.equal(due({ ...card, posted: w.week }, at('2026-12-23')), null)
  assert.equal(due({ ...card, days: {} }, at('2026-12-21')), null)
})

test('festival music is written properly and stays out of the song list', () => {
  assert.ok(!SONGS.includes(FIESTA))
  for (const i of [0, 1]) { const bars = FIESTA.tunes[i].split('|'); assert.equal(bars.length, FIESTA.chords[i].split(' ').length); for (const b of bars) assert.equal(b.trim().split(/\s+/).length, FIESTA.beats * 2) }
})

test('every quest has a name of its own', () => { assert.equal(new Set(QUESTS.map((q) => q.id)).size, QUESTS.length); assert.equal(typeof crossOff, 'function') })
