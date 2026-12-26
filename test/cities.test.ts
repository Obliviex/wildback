import assert from 'node:assert/strict'
import test from 'node:test'
import { createHash } from 'node:crypto'
import { coast, height, streamX } from '../src/world/globe.ts'
import * as L from '../src/world/layout.ts'

const sign = () => createHash('sha1').update(JSON.stringify([L.ROADS, L.HOUSES, L.TOWERS.map(({ x, z, floors, r }) => [x, z, floors, r]), L.JUNK, L.PLAZA, L.GIFT])).digest('hex')
const gap = (a: L.Spot, b: L.Spot) => Math.hypot(a.x - b.x, a.z - b.z)
const problems: string[] = [], seen = new Map<string, number>()
for (let c = 0; c < L.CITIES; c++) {
  L.buildCity(c)
  const bad = (why: string) => problems.push(`${c} ${L.cityName(c)}: ${why}`)
  const s = sign()
  if (seen.has(s)) bad(`same as ${seen.get(s)}`)
  seen.set(s, c)
  if (L.JUNK.length !== L.PIECES) bad(`${L.JUNK.length} pieces of junk`)
  if (new Set(L.JUNK.map((j) => j.id)).size !== L.JUNK.length) bad('junk ids repeat')
  const all = [...L.ROADS.flat(), ...L.HOUSES, ...L.TOWERS, ...L.JUNK, ...L.PIERS, ...L.TURBINES, ...L.MEET, L.PLAZA, L.GIFT, L.FACTORY, L.RUIN, L.CHURCH, L.LIGHTHOUSE]
  if (all.some((p) => !Number.isFinite(p.x + p.z + height(p.x, p.z)))) bad('a place is not a number')
  if (c) {
    if (L.HOUSES.length < 35) bad(`only ${L.HOUSES.length} houses`)
    if (L.TOWERS.length < 5) bad(`only ${L.TOWERS.length} towers`)
    if (L.ROADS.length < 5) bad(`only ${L.ROADS.length} streets`)
    if (L.ROADS.flat().some((p) => coast(p.x) - p.z < 12)) bad('street in the sea')
    if (L.HOUSES.some((h) => coast(h.x) - h.z < 9)) bad('house on the beach')
    if (L.TOWERS.some((t) => gap(t, L.PLAZA) < 11)) bad('tower on the square')
    if (L.TOWERS.some((t) => Math.abs(t.x - streamX(t.z)) < t.r + 3)) bad('tower in the stream')
    const big = [['factory', L.FACTORY], ['hill landmark', L.RUIN], ['town landmark', L.CHURCH], ['lighthouse', L.LIGHTHOUSE], ['square', L.PLAZA], ['first tree', L.GIFT]] as const
    big.forEach(([n, a], i) => {
      for (const [m, b] of big.slice(i + 1)) if (gap(a, b) < 9) bad(`${n} on top of ${m}`)
      if (i < 3 && L.roadDistance(a.x, a.z) < 5) bad(`${n} blocks a street`)
      if (i < 3 && Math.hypot(a.x, a.z) > 108) bad(`${n} out of town`)
      if (i !== 3 && coast(a.x) - a.z < 6) bad(`${n} in the sea`)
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
