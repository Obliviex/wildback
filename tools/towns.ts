// Draws the small picture of every city that the planet carries: the land seen from above, and where its houses, towers, landmarks, boats and trees stand.
// Run it whenever streets or houses have moved: node tools/towns.ts
import { execFileSync } from 'node:child_process'
import { rmSync, writeFileSync } from 'node:fs'
import { deflateSync } from 'node:zlib'
import { Color } from 'three'
import { brook, height, noise, shore } from '../src/world/globe.ts'
import * as L from '../src/world/layout.ts'
import { CITIES, plan, raw } from '../src/world/plan.ts'
import { ACROSS, DOWN, TILE, TYPES } from '../src/world/towns.ts'

const S = 192, W = ACROSS * S, H = DOWN * S, px = Buffer.alloc((W * 3 + 1) * H), towns: string[] = [], c = new Color(), t = new Color(), rgb: number[] = []
const ss = (a: number, b: number, v: number) => { const k = Math.max(0, Math.min(1, (v - a) / (b - a))); return k * k * (3 - 2 * k) }
const set = (hex: string) => t.set(hex)
for (let city = 0; city < CITIES; city++) {
  L.buildCity(city)
  const l = plan.land, rand = raw(city * 71 + 5), list: number[] = [], stands: { x: number; z: number; r: number }[] = [], at = (v: number) => Math.max(0, Math.min(255, Math.round(v / TILE * 127.5 + 127.5)))
  const put = (type: (typeof TYPES)[number], x: number, z: number, turn: number, w: number, d: number, h: number, tone = 0) => list.push(TYPES.indexOf(type), at(x), at(z), Math.round((((turn / 6.283185) % 1) + 1) % 1 * 255), Math.min(255, Math.round(w * 10)), Math.min(255, Math.round(d * 10)), Math.min(255, Math.round(h * 5)), tone)
  const free = (x: number, z: number, r: number) => Math.hypot(x, z) < 94 && !stands.some((o) => Math.hypot(o.x - x, o.z - z) < o.r + r)
  const keep = (x: number, z: number, r: number) => stands.push({ x, z, r })
  // landmarks first, then towers, then as many houses as fit at a size you can see from space
  const c0 = L.CHURCH, r0 = L.RUIN, f0 = L.FACTORY
  put(plan.hall, c0.x, c0.z, 0, 10, 10, 14); keep(c0.x, c0.z, 7); put(plan.hill, r0.x, r0.z, rand() * 6.28, 13, 13, 12); keep(r0.x, r0.z, 8)
  if (L.LIGHTHOUSE.x || L.LIGHTHOUSE.z) { put('light', L.LIGHTHOUSE.x, L.LIGHTHOUSE.z, 0, 5, 5, 20); keep(L.LIGHTHOUSE.x, L.LIGHTHOUSE.z, 4) }
  put('hallway', f0.x, f0.z, 0, 14, 10, 6); keep(f0.x, f0.z, 9)
  for (const o of L.TURBINES) { put('turbine', o.x, o.z, 0.4, 5, 5, 17 * o.size); keep(o.x, o.z, 1.5) }
  for (const o of L.TOWERS) if (free(o.x, o.z, o.r)) { put('tower', o.x, o.z, rand() * 1.57, o.r * 2.1, o.r * 2, o.floors * 1.7 + 4, Math.floor(rand() * 4)); keep(o.x, o.z, o.r * 1.15) }
  for (const o of L.HOUSES) { const w = o.w * 1.3, d = o.d * 1.3; if (!free(o.x, o.z, Math.max(w, d) * 0.5)) continue; put('house', o.x, o.z, o.turn, w, d, o.floors * 1.9 + 2.2, o.seed % 12 | 0); keep(o.x, o.z, Math.max(w, d) * 0.5) }
  for (const o of L.PIERS) { const z0 = o.z; for (let i = 0; i < 2; i++) { const x = o.x + (i ? 9 : -8) + rand() * 5, z = z0 + 8 + rand() * 14; if (shore(x, z) < -5) put('boat', x, z, rand() * 6.28, 5, 7, 9) } }
  for (let i = 0, n = 0; plan.swim && i < 300 && n < 4; i++) { const x = (rand() - 0.5) * 170, z = (rand() - 0.5) * 170; if (Math.hypot(x, z) < 82 && shore(x, z) < -9 && L.deckAt(x, z) === undefined) { put('boat', x, z, rand() * 6.28, 5, 7, 9); n++ } }
  // trees that fit the country
  const g = plan.grove, woody = { bay: 62, lake: 74, river: 74, island: 52, valley: 74, hill: 54, woods: 130, oasis: 34 }[plan.kind], dots: { x: number; z: number; r: number }[] = []
  for (let i = 0, n = 0; i < 4000 && n < woody; i++) {
    const a = rand() * 6.283, r = Math.sqrt(rand()) * 93, x = Math.cos(a) * r, z = Math.sin(a) * r, d = shore(x, z), palm = plan.kind === 'oasis' || plan.kind === 'island' || (plan.kind === 'bay' && d < 16), lush = plan.kind === 'oasis' ? d < 14 && plan.wet : true
    if (d < (palm ? 3 : plan.beach + 1) || !lush || brook(x, z) < 4 || L.roadDistance(x, z) < 2.6 || Math.hypot(x - L.PLAZA.x, z - L.PLAZA.z) < 9 || !free(x, z, 1.6) || dots.some((o) => Math.hypot(o.x - x, o.z - z) < 2.8)) continue
    const v = rand(), size = 4.6 + rand() * 2.4
    put(palm ? 'palm' : v < g.cypress ? 'cypress' : v < g.cypress + g.blossom * 0.6 ? 'bloom' : 'tree', x, z, rand() * 6.28, size, size, size * 1.15, Math.floor(rand() * 4)); dots.push({ x, z, r: size * 0.5 }); n++
  }
  towns.push(Buffer.from(list).toString('base64'))
  // the ground, seen from straight above
  const cx = (city % ACROSS) * S, cy = Math.floor(city / ACROSS) * S
  for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) {
    const x = ((i + 0.5) / S * 2 - 1) * TILE, z = ((j + 0.5) / S * 2 - 1) * TILE, d = shore(x, z), h = height(x, z), n = noise(x * 0.11 + 40 + plan.shift, 1, z * 0.11 + 40), fine = noise(x * 0.5, 7, z * 0.5), b = brook(x, z)
    if (d < 0) {
      const out = -d, deep = plan.sea ? 26 : 15
      c.set('#58c2bd').lerp(set('#2a8fb0'), ss(0, deep * 0.35, out)).lerp(set('#175a86'), ss(deep * 0.3, deep, out + (n - 0.5) * 8)); c.lerp(set('#f4fbf6'), ss(1.3, 0.5, out) * 0.85)
      if (plan.islet && h > 0) c.set(l.rock)
    } else {
      c.set(l.grass[0]).lerp(set(l.grass[1]), ss(0.4, 0.75, n)).lerp(set(l.grass[2]), ss(0.6, 0.95, fine) * 0.5).lerp(set(l.lush[0]), plan.kind === 'oasis' ? ss(18, 8, d) : 0.45)
      c.lerp(set(l.lush[1]), Math.max(ss(9, 4, b), ss(0.62, 0.7, noise(x * 0.075 + 9 + plan.shift, 5, z * 0.075 + 3)) * 0.8))
      if (plan.wet) c.lerp(set(l.sand), ss(plan.beach + 1, plan.beach - 1, d + (n - 0.5) * 2))
      c.lerp(set(l.rock), ss(13, 24, h) * 0.6)
      const slope = (height(x + 1.5, z) - height(x - 1.5, z)) * 0.10 + (height(x, z + 1.5) - height(x, z - 1.5)) * 0.06; c.multiplyScalar(1 - Math.max(-0.28, Math.min(0.3, slope)))
      // dark under the trees and beside the houses
      for (const o of dots) { const q = Math.hypot(x - o.x - 0.8, z - o.z - 0.6); if (q < o.r * 1.5) c.multiplyScalar(1 - 0.42 * ss(o.r * 1.5, o.r * 0.6, q)) }
      for (const o of stands) { const q = Math.hypot(x - o.x - 1.1, z - o.z - 0.8); if (q < o.r + 1.8) c.multiplyScalar(1 - 0.34 * ss(o.r + 1.8, o.r, q)) }
      const road = L.roadDistance(x, z); c.lerp(set(l.path), ss(2.5, 1.7, road)); if (road > 1.7 && road < 2.9) c.multiplyScalar(0.9)
      const p = Math.hypot(x - L.PLAZA.x, z - L.PLAZA.z); if (p < 9) c.lerp(set(p > 2.2 && p < 3 ? '#fff3dc' : p <= 2.2 ? '#55b3c4' : '#e6b98f'), ss(8.6, 7.8, p))
      if (b < 3.4) c.lerp(set('#3aa0b6'), ss(3.2, 2.3, b))
    }
    if (L.deckAt(x, z) !== undefined) c.set('#9a6a42').multiplyScalar(0.9 + 0.2 * (Math.floor(x * 0.8 + z * 0.8) & 1)) // bridges
    for (const o of L.PIERS) if (Math.abs(x - o.x) < 1.6 && z > o.z - 3 && z < o.z + 24 && d < 2) c.set('#a9794e')
    c.toArray(rgb).forEach((v, k) => { px[(cy + j) * (W * 3 + 1) + 1 + (cx + i) * 3 + k] = Math.max(0, Math.min(255, Math.round((v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055) * 255))) })
  }
}
const chunk = (name: string, data: Buffer) => { const b = Buffer.concat([Buffer.from(name), data]), out = Buffer.alloc(b.length + 8); out.writeUInt32BE(data.length, 0); b.copy(out, 4); out.writeUInt32BE(crc(b), b.length + 4); return out }
const table = Uint32Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n >>> 0 })
function crc(b: Buffer) { let v = 0xffffffff; for (const o of b) v = table[(v ^ o) & 255] ^ (v >>> 8); return (v ^ 0xffffffff) >>> 0 }
const head = Buffer.alloc(13); head.writeUInt32BE(W, 0); head.writeUInt32BE(H, 4); head.set([8, 2, 0, 0, 0], 8)
const here = new URL('../src/world/', import.meta.url).pathname
writeFileSync(here + 'towns.png', Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', head), chunk('IDAT', deflateSync(px)), chunk('IEND', Buffer.alloc(0))]))
execFileSync('sips', ['-s', 'format', 'jpeg', '-s', 'formatOptions', '70', here + 'towns.png', '--out', here + 'towns.jpg']); rmSync(here + 'towns.png')
writeFileSync(here + 'towns.json', JSON.stringify(towns).replaceAll('","', '",\n"') + '\n')
console.log(towns.length, 'cities')
