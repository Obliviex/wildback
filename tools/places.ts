// Gives every city its place on the planet, and the kind of land that fits what lies around it. Run it only to move the cities: node tools/places.ts
import { writeFileSync } from 'node:fs'
import { Vector3 } from 'three'
import { R, farAt } from '../src/world/globe.ts'
import { CITIES, KINDS, raw } from '../src/world/plan.ts'

const rand = raw(99), here = new Vector3(0, 1, 0), goal = CITIES - 1, spots: Vector3[] = []
for (let gap = 0.26; spots.length < goal && gap > 0.08; gap *= 0.94) for (let i = 0; i < 1400 && spots.length < goal; i++) {
  const t = Math.acos(rand() * 2 - 1), a = rand() * 6.283, d = new Vector3(Math.cos(a) * Math.sin(t), Math.cos(t), Math.sin(a) * Math.sin(t))
  if (t * R < 356 || farAt(d.x, d.y, d.z) < 1.1 || d.angleTo(here) < 0.5 || spots.some((o) => o.angleTo(d) < gap)) continue
  spots.push(d); rand()
}
// the nearest to Marisol Bay heal first, so the green spreads out from there
spots.sort((a, b) => a.angleTo(here) - b.angleTo(here))
const used = KINDS.map(() => 0), last = [0], out: number[][] = [[0, 1, 0, 0, 0, 1, 0]]
for (const d of spots) {
  const s = new Vector3(d.z, 0, -d.x).normalize(), t = new Vector3().crossVectors(d, s), pull = new Vector3()
  let sea = 0, n = 0
  for (let k = 0; k < 48; k++) for (const r of [70, 100, 130]) {
    const a = (k / 48) * 6.283185, way = s.clone().multiplyScalar(Math.cos(a)).addScaledVector(t, Math.sin(a)), p = d.clone().multiplyScalar(Math.cos(r / R)).addScaledVector(way, Math.sin(r / R))
    n++; if (farAt(p.x, p.y, p.z) < 0.3) { sea++; pull.add(way) }
  }
  const wet = sea / n, side = sea ? pull.length() / sea : 0
  // how well each kind of land suits this spot; whatever has been used least and not lately wins a draw
  const suits: Record<(typeof KINDS)[number], number> = { bay: wet > 0.16 && side > 0.45 ? 1.1 : -9, lake: wet < 0.36 ? 1 : -9, river: wet < 0.42 ? 1 : -9, island: wet > 0.4 ? 1.5 + wet : wet > 0.33 ? 0.9 : -9, valley: wet < 0.3 ? 1 : -9, hill: wet < 0.5 ? 0.9 : -9, woods: wet < 0.42 ? 1 : -9, oasis: wet < 0.2 ? 1.2 : -9 }
  let best = 0, most = -99
  KINDS.forEach((k, i) => { const v = suits[k] - used[i] * 0.09 - (last.slice(-1)[0] === i ? 6 : last.slice(-4).includes(i) ? 0.8 : 0); if (v > most) { most = v; best = i } })
  used[best]++; last.push(best)
  if (pull.lengthSq() < 1e-4) pull.copy(s)
  pull.addScaledVector(d, -pull.dot(d)).normalize() // the sea, if there is any, lies to the south
  out.push([...[d.x, d.y, d.z, pull.x, pull.y, pull.z].map((v) => +v.toFixed(5)), best])
}
console.log(KINDS.map((k, i) => `${k} ${used[i]}`).join(', '), out.slice(0, 16).map((o) => KINDS[o[6]]).join(' '))
writeFileSync(new URL('../src/world/places.json', import.meta.url), JSON.stringify(out))
