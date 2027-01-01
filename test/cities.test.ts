import assert from 'node:assert/strict'
import test from 'node:test'
import { createHash } from 'node:crypto'
import { brook, height, shore } from '../src/world/globe.ts'
import { kindOf, plan } from '../src/world/plan.ts'
import * as L from '../src/world/layout.ts'
import { makeTowns, TILE } from '../src/world/towns.ts'
import towns from '../src/world/towns.json' with { type: 'json' }

const sign = () => createHash('sha1').update(JSON.stringify([L.ROADS, L.HOUSES, L.TOWERS.map(({ x, z, floors, r }) => [x, z, floors, r]), L.JUNK, L.PLAZA, L.GIFT])).digest('hex')
const gap = (a: L.Spot, b: L.Spot) => Math.hypot(a.x - b.x, a.z - b.z)
const kinds = new Map<string, number>(), problems: string[] = [], seen = new Map<string, number>()
for (let c = 0; c < L.CITIES; c++) {
  L.buildCity(c)
  const bad = (why: string) => problems.push(`${c} ${L.cityName(c)}: ${why}`)
  kinds.set(plan.kind, (kinds.get(plan.kind) ?? 0) + 1)
  const s = sign()
  if (seen.has(s)) bad(`same as ${seen.get(s)}`)
  seen.set(s, c)
  if (L.JUNK.length !== L.PIECES) bad(`${L.JUNK.length} pieces of junk`)
  if (new Set(L.JUNK.map((j) => j.id)).size !== L.JUNK.length) bad('junk ids repeat')
  const all = [...L.ROADS.flat(), ...L.HOUSES, ...L.TOWERS, ...L.JUNK, ...L.PIERS, ...L.TURBINES, ...L.MEET, L.PLAZA, L.GIFT, L.FACTORY, L.RUIN, L.CHURCH, L.LIGHTHOUSE]
  if (all.some((p) => !Number.isFinite(p.x + p.z + height(p.x, p.z)))) bad('a place is not a number')
  if (c) {
    if (L.HOUSES.length < 30) bad(`only ${L.HOUSES.length} houses`)
    if (L.TOWERS.length < Math.min(5, plan.towers) - 1) bad(`only ${L.TOWERS.length} towers`)
    if (L.ROADS.length < 5) bad(`only ${L.ROADS.length} streets`)
    if (L.ROADS.some((r) => r.some((p) => shore(p.x, p.z) < plan.edge - 0.5) && !(plan.kind === 'river' && L.crossings(r).some((b) => b.length > 50)))) bad('street in the water')
    if (L.HOUSES.some((h) => shore(h.x, h.z) < plan.edge - 3.5)) bad('house on the beach')
    if (L.TOWERS.some((t) => gap(t, L.PLAZA) < 11)) bad('tower on the square')
    if (L.TOWERS.some((t) => brook(t.x, t.z) < t.r + 3)) bad('tower in the stream')
    const big = [['factory', L.FACTORY], ['hill landmark', L.RUIN], ['town landmark', L.CHURCH], ['lighthouse', L.LIGHTHOUSE], ['square', L.PLAZA], ['first tree', L.GIFT]] as const
    big.forEach(([n, a], i) => {
      for (const [m, b] of big.slice(i + 1)) if (gap(a, b) < 9) bad(`${n} on top of ${m}`)
      if (i < 3 && L.roadDistance(a.x, a.z) < 5) bad(`${n} blocks a street`)
      if (i < 3 && Math.hypot(a.x, a.z) > 108) bad(`${n} out of town`)
      if (i !== 3 && shore(a.x, a.z) < Math.min(6, plan.edge - 3)) bad(`${n} in the sea`)
      if (i < 4 && L.TOWERS.some((t) => gap(t, a) < t.r + 4)) bad(`tower inside ${n}`)
      if (i !== 4 && L.HOUSES.some((h) => gap(h, a) < 5)) bad(`house inside ${n}`)
    })
  }
}
test('all 120 cities are laid out properly and none are alike', () => assert.deepEqual(problems, []))
test('coming back to a city finds it as it was', () => {
  L.buildCity(37); const a = sign(); L.buildCity(5); L.buildCity(37); assert.equal(sign(), a)
  L.buildCity(0); assert.equal([...seen].find(([, c]) => c === 0)![0], sign())
})
test('there are eight kinds of land, and many cities without a bay', () => {
  assert.equal(kinds.size, 8)
  for (const [k, n] of kinds) assert.ok(n >= 8, `only ${n} of ${k}`)
  for (let c = 1; c < 12; c++) assert.notEqual(kindOf(c), kindOf(c - 1)) // never the same twice running
})
test('the small copies on the planet match the real cities, and no two streets plans are alike', () => {
  const seen = new Set<string>()
  for (let city = 0; city < L.CITIES; city++) {
    L.buildCity(city)
    const b = Buffer.from(towns[city], 'base64'), at = (v: number) => Math.round(v / TILE * 127.5 + 127.5)
    assert.equal(b.length % 8, 0)
    assert.deepEqual([b[1], b[2], b[9], b[10]], [at(L.CHURCH.x), at(L.CHURCH.z), at(L.RUIN.x), at(L.RUIN.z)], `city ${city} has moved: run node tools/towns.ts`)
    assert.ok(b.length / 8 > 60, `city ${city} looks empty from space`)
    seen.add(JSON.stringify(L.ROADS.map((r) => r.map((p) => [Math.round(p.x), Math.round(p.z)]))))
  }
  assert.equal(seen.size, L.CITIES)
  for (const city of [0, 3, 20]) { L.buildCity(city); const w = makeTowns(); assert.equal(w.count, L.CITIES); w.heal(5) }
})
