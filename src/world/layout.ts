// Where everything in a city stands. It is worked out from fixed seeds, so it is the same every time.
import type { Matrix4 } from 'three'
import { clamp, coast, height, rng, streamX } from './globe.ts'
import { plan, usePlan, type Hall, type Hill } from './plan.ts'
export { CITIES, cityName } from './plan.ts'
import { CITIES } from './plan.ts'

export type Spot = { x: number; z: number }
export const PLAZA = { x: 6, z: -10, r: 6.5 }
export const FACTORY = { x: 66, z: -42 }, LIGHTHOUSE = { x: 74, z: 21 }, RIG = { x: 20, z: 50 }, RUIN = { x: -40, z: -72 }, CHURCH = { x: -3, z: -41 }
/** Where the opening film clears its one piece of rubbish. The blossom tree that grows there stays for good. */
export const GIFT: Spot = { x: 2, z: 1 }
export const PIERS: Spot[] = [], TURBINES: (Spot & { size: number })[] = [], MEET: Spot[] = []
export const ROADS: Spot[][] = []
export type House = Spot & { turn: number; w: number; d: number; floors: number; seed: number }
export const TOWERS: (Spot & { floors: number; r: number; style: 'round' | 'slab' | 'steps' })[] = [], HOUSES: House[] = []
/** Small things that people and animals have to walk around. */
export const OBSTACLES: (Spot & { r: number })[] = []
/** Trash cans, where a full bag can be emptied. */
export const BINS: (Spot & { /** Where the pair stands and which way it faces. */ base: Matrix4 })[] = []
export type Junk = Spot & { id: number; kind: number; h: number; turn: number; tilt: number; size: number }
export const JUNK: Junk[] = []
// ---- Rubbish: one piece for each minute of focus ----
export const PIECES = 200
export const WORLD = CITIES * PIECES

export function roadDistance(x: number, z: number) {
  let best = 1e9
  for (const road of ROADS) for (let i = 1; i < road.length; i++) {
    const a = road[i - 1], b = road[i], dx = b.x - a.x, dz = b.z - a.z
    const t = Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz)))
    best = Math.min(best, Math.hypot(x - a.x - dx * t, z - a.z - dz * t))
  }
  return best
}
const plaza = (x: number, z: number) => Math.hypot(x - PLAZA.x, z - PLAZA.z)
const solid: (Spot & { r: number })[] = []
export const blocked = (x: number, z: number, room = 0) => solid.some((o) => Math.hypot(o.x - x, o.z - z) < o.r + room)
export const nearPier = (x: number, room: number) => PIERS.some((p) => Math.abs(x - p.x) < room)
const HILL: Record<Hill, number> = { castle: 7.5, aqueduct: 12, windmills: 10.5, stones: 8 }
const HALL: Record<Hall, number> = { church: 6, glasshouse: 7, clock: 5, wheel: 5.5 }

/** Lays out one city, replacing whatever stood here before. */
export function buildCity(city: number) {
  usePlan(city)
  for (const list of [PIERS, TURBINES, MEET, ROADS, TOWERS, HOUSES, JUNK, OBSTACLES, BINS, BRIDGES, solid]) list.length = 0
  Object.assign(LIGHTHOUSE, plan.light)
  Object.assign(RIG, { x: 20, z: 50 + plan.out })
  const promenade: Spot[] = []
  for (let x = -76; x <= (city ? 76 : 62); x += 6) if (!city || plan.islet || Math.abs(x - LIGHTHOUSE.x) > 11) promenade.push({ x, z: coast(x) - 12.5 })
  if (city) lay(promenade); else marisol(promenade)
  solid.push(...TOWERS.map((t) => ({ x: t.x, z: t.z, r: t.r + 1 })), { ...FACTORY, r: 9.5 }, { ...LIGHTHOUSE, r: plan.islet ? 11 : 4 }, { ...CHURCH, r: HALL[plan.hall] }, { ...RUIN, r: HILL[plan.hill] })
  houses(promenade)
  litter()
  for (const road of ROADS) BRIDGES.push(...crossings(road))
}
/** A bridge, as points along the middle of its deck: where, how high the boards are, and which way it runs there. */
export type Bridge = { x: number; z: number; h: number; dx: number; dz: number }[]
export const BRIDGES: Bridge[] = []
export const DECK = 1.62 // from the middle to the railing
export const RAMP = 1.3 // how far the stones at each end reach
/** How high the ground is for someone on foot: the boards of a bridge where there is one, the land everywhere else. */
export function floorAt(x: number, z: number) { return deckAt(x, z) ?? Math.max(0, height(x, z)) }
/** The same, but nothing at all where there is no bridge. */
export function deckAt(x: number, z: number) {
  const land = height(x, z)
  for (const b of BRIDGES) {
    const mid = b[b.length >> 1]
    if (Math.abs(x - mid.x) > 14 || Math.abs(z - mid.z) > 14) continue
    for (let i = 1; i < b.length; i++) {
      const p = b[i - 1], q = b[i], dx = q.x - p.x, dz = q.z - p.z, l2 = dx * dx + dz * dz, t = ((x - p.x) * dx + (z - p.z) * dz) / l2
      const l = Math.sqrt(l2), past = i === 1 && t < 0 ? -t * l : i === b.length - 1 && t > 1 ? (t - 1) * l : 0
      if ((t < -0.05 || t > 1.05) && !(past > 0 && past < RAMP)) continue
      if (Math.abs((x - p.x) * dz - (z - p.z) * dx) / l < DECK + 0.1) return Math.max(land, land + (p.h + (q.h - p.h) * clamp(t) - land) * (1 - past / RAMP))
    }
  }
  return undefined
}
/** Finds where a road meets the stream, and lays a deck along the road from bank to bank. */
export function crossings(road: Spot[]) {
  const found: Bridge[] = [], long = [0]
  for (let i = 1; i < road.length; i++) long.push(long[i - 1] + Math.hypot(road[i].x - road[i - 1].x, road[i].z - road[i - 1].z))
  const total = long[long.length - 1]
  const raw = (d: number) => { let i = 1; while (i < road.length - 1 && d > long[i]) i++; const a = road[i - 1], b = road[i], t = (d - long[i - 1]) / (long[i] - long[i - 1] || 1); return { x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t } }
  const on = (d: number) => { let x = 0, z = 0; for (const k of [-0.9, -0.45, 0, 0.45, 0.9]) { const p = raw(d + k); x += p.x / 5; z += p.z / 5 } return { x, z } } // corners rounded off
  const off = (d: number) => { const p = on(d); return p.x - streamX(p.z) }
  for (let d = 0.2, was = off(0); d < total; d += 0.2) {
    const now = off(d)
    if (was * now <= 0 && was !== now) {
      const reach = (way: number) => { let k = 2.5; while (k < 8.5 && Math.abs(off(d + way * k)) < 4.1) k += 0.25; return k }
      const from = d - reach(-1), to = d + reach(1), n = Math.round((to - from) / 0.378), deck: Bridge = []
      for (let i = 0; i <= n; i++) { const e = from + ((to - from) * i) / n, p = on(e), q = on(e + 0.2), o = on(e - 0.2), l = Math.hypot(q.x - o.x, q.z - o.z) || 1; deck.push({ ...p, h: 0, dx: (q.x - o.x) / l, dz: (q.z - o.z) / l }) }
      // each end is level with the higher side of its bank; in between is a gentle arch, raised until it clears the water
      const brim = (p: Bridge[number]) => Math.max(height(p.x, p.z), height(p.x - p.dz * DECK, p.z + p.dx * DECK) - 0.12, height(p.x + p.dz * DECK, p.z - p.dx * DECK) - 0.12), ha = brim(deck[0]), hb = brim(deck[n])
      for (let rise = 0.3; rise < 1.25; rise += 0.1) {
        let clear = true
        deck.forEach((p, i) => {
          const t = i / n, arch = 1 - (2 * t - 1) ** 2, bed = height(p.x, p.z), side = Math.max(height(p.x - p.dz * DECK, p.z + p.dx * DECK), height(p.x + p.dz * DECK, p.z - p.dx * DECK))
          p.h = ha + (hb - ha) * t + 0.07 + rise * arch
          if (arch > 0.6 && p.h < Math.max(bed, side, Math.abs(p.x - streamX(p.z)) < 2 ? Math.max(0, bed + 0.42) + 0.45 : -9) + 0.05) clear = false
        })
        if (clear) break
      }
      if (!found.some((f) => Math.hypot(f[f.length >> 1].x - deck[n >> 1].x, f[f.length >> 1].z - deck[n >> 1].z) < 4)) found.push(deck)
    }
    was = now
  }
  return found
}
function marisol(promenade: Spot[]) {
  Object.assign(PLAZA, { x: 6, z: -10 }); Object.assign(FACTORY, { x: 66, z: -42 }); Object.assign(RUIN, { x: -40, z: -72 }); Object.assign(CHURCH, { x: -3, z: -41 }); Object.assign(GIFT, { x: 2, z: 1 })
  PIERS.push({ x: -5, z: 20 })
  MEET.push({ x: 2, z: 3 }, { x: 9.5, z: -13.5 }, { x: -12, z: 4.5 }, { x: 24, z: 6 }, { x: 13, z: -8 })
  TURBINES.push(...([[-6, -9, 1.1], [3, -12, 1.3], [8, -3, 0.95], [-34, -28, 1.2]] as const).map(([x, z, size]) => ({ x: FACTORY.x + x, z: FACTORY.z + z, size })))
  ROADS.push(promenade,
  [{ x: 6, z: coast(6) - 12.5 }, { x: 6, z: -10 }, { x: 8, z: -29 }, { x: 10, z: -46 }, { x: 8, z: -62 }],
  [{ x: -78, z: -4 }, { x: -47, z: -11 }, { x: -18, z: -13 }, { x: 6, z: -10 }, { x: 30, z: -13 }, { x: 50, z: -8 }, { x: 74, z: 0 }],
  [{ x: -74, z: -27 }, { x: -36, z: -31 }, { x: 8, z: -29 }, { x: 34, z: -27 }, { x: 58, z: -25 }, { x: 76, z: -22 }],
  [{ x: 30, z: -13 }, { x: 34, z: -27 }, { x: 32, z: -48 }],
  [{ x: -36, z: -31 }, { x: -38, z: -12 }, { x: -38, z: coast(-38) - 12.5 }],
  [{ x: -58, z: -48 }, { x: -36, z: -50 }, { x: 10, z: -46 }, { x: 32, z: -48 }, { x: 46, z: -50 }],
  [{ x: -62, z: coast(-62) - 12.5 }, { x: -61, z: -7 }, { x: -58, z: -28 }, { x: -58, z: -48 }],
  [{ x: 56, z: coast(56) - 12.5 }, { x: 56, z: -6 }, { x: 58, z: -25 }],
  )
  TOWERS.push(...[
  { x: -30, z: -21.5, floors: 6, r: 4 }, { x: 19.5, z: -21, floors: 8, r: 4.4 }, { x: 40, z: -18.5, floors: 6, r: 3.8 },
  { x: -7, z: -21.5, floors: 7, r: 4 }, { x: 21, z: -38, floors: 6, r: 4 },
  { x: -49, z: -20, floors: 10, r: 4.4 }, { x: -69, z: -16, floors: 7, r: 4 }, { x: 46, z: -38, floors: 11, r: 4.6 }, { x: 20, z: -57, floors: 12, r: 4.8 }, { x: -5, z: -57, floors: 9, r: 4.2 },
  { x: -28, z: -40, floors: 9, r: 4.3 }, { x: -48, z: -39, floors: 13, r: 4.8 }, { x: 66, z: -12, floors: 8, r: 4.2 }, { x: 43, z: -59, floors: 9, r: 4.3 }, { x: -68, z: -38, floors: 8, r: 4 },
  ].map((t, n) => ({ ...t, style: n % 5 > 2 || n > 11 ? 'slab' as const : 'round' as const })))
}

/** Every city after the first: streets, then landmarks, then towers, each finding room around the last. */
function lay(promenade: Spot[]) {
  const rand = rng(1), between = (a: number, b: number) => a + rand() * (b - a), side = plan.side
  // the square and the first tree sit on the other side of town from the stream
  const px = side * between(3, 17)
  Object.assign(PLAZA, { x: px, z: coast(px) - between(25, 30) })
  const gx = px - side * between(2, 5)
  Object.assign(GIFT, { x: gx, z: coast(gx) - 15.6 })
  const pier = (x: number) => PIERS.push({ x, z: coast(x) + 5.1 })
  pier(gx - side * between(8, 11))
  if (plan.piers > 1) { pier(gx + side * between(12, 15)); pier(gx + side * between(24, 28)) }

  const inland = (x: number, d: number) => ({ x, z: coast(x) - d })
  const fits = (p: Spot) => Math.hypot(p.x, p.z) < 88 && coast(p.x) - p.z > 12.4
  /** Adds a street, cut short where it would leave town or run along the stream. */
  const street = (points: Spot[]) => {
    const kept: Spot[] = []
    for (const p of points) {
      if (!fits(p)) { if (kept.length) break; continue }
      const last = kept[kept.length - 1]
      if (last) {
        const over = (last.x - streamX(last.z)) * (p.x - streamX(p.z)) < 0, dx = Math.abs(p.x - last.x), dz = Math.abs(p.z - last.z)
        if ((over && dx < dz * 1.1) || (!over && Math.abs(p.x - streamX(p.z)) < 5)) { if (dx < dz * 1.1) break }
      }
      kept.push(p)
    }
    if (kept.length > 1 && kept.reduce((s, p, i) => s + (i ? Math.hypot(p.x - kept[i - 1].x, p.z - kept[i - 1].z) : 0), 0) > 14) ROADS.push(kept)
  }
  ROADS.push(promenade)
  const along = (d: number, flat: number, wob: number, from = -80, to = 80) => { // a street that follows the shore, straighter the further inland
    const p: Spot[] = [], ph = rand() * 6.28, mid = coast(PLAZA.x)
    for (let x = from; x <= to; x += 10) { const z = coast(x) * (1 - flat) + mid * flat - d + Math.sin(x * 0.07 + ph) * wob; if (fits({ x, z })) p.push({ x, z }) }
    street(p)
  }
  const up = (x: number, lean: number, to: number) => { const p: Spot[] = []; for (let d = 12.5; d <= to; d += 7) p.push(inland(x + lean * (d - 12.5), d)); street(p) }
  const dp = coast(PLAZA.x) - PLAZA.z
  street([inland(PLAZA.x, 12.5), { x: PLAZA.x, z: PLAZA.z }])
  if (plan.streets === 'grid') {
    for (const [i, d] of [dp, dp + between(16, 19), dp + between(33, 37), dp + between(50, 55)].entries()) along(d, i * 0.3, 0.6)
    const gap = between(17, 24), lean = between(-0.12, 0.12)
    for (let x = PLAZA.x + gap; x < 78; x += gap) up(x, lean, 70)
    for (let x = PLAZA.x - gap; x > -78; x -= gap) up(x, lean, 70)
    street(Array.from({ length: 8 }, (_, i) => ({ x: PLAZA.x + lean * i * 7, z: PLAZA.z - i * 7 })))
  } else if (plan.streets === 'fan') {
    const n = 7, spread = between(1.25, 1.5)
    for (let i = 0; i < n; i++) { const a = ((i / (n - 1)) * 2 - 1) * spread, bow = between(-0.004, 0.004); street(Array.from({ length: 11 }, (_, k) => { const s = k * 8, b = a + bow * s; return { x: PLAZA.x + Math.sin(b) * s, z: PLAZA.z - Math.cos(b) * s } })) }
    for (const s of [between(24, 28), between(46, 52)]) street(Array.from({ length: 17 }, (_, k) => { const a = (k / 16) * 3.3 - 1.65; return { x: PLAZA.x + Math.sin(a) * s, z: PLAZA.z - Math.cos(a) * s } }))
  } else if (plan.streets === 'rings') {
    for (const s of [between(17, 20), between(34, 38), between(53, 58)]) {
      const ring = Array.from({ length: 25 }, (_, k) => { const a = (k / 24) * 6.283 + 3.14; return { x: PLAZA.x + Math.sin(a) * s, z: PLAZA.z - Math.cos(a) * s * 0.9 } })
      const first = ring.findIndex(fits)
      if (first >= 0) street(ring.slice(first))
    }
    for (let i = 0; i < 6; i++) { const a = -1.7 + i * 0.68 + between(-0.12, 0.12), from = i % 2 ? 0 : 18; street(Array.from({ length: 10 }, (_, k) => ({ x: PLAZA.x + Math.sin(a) * (from + k * 7), z: PLAZA.z - Math.cos(a) * (from + k * 7) }))) }
  } else {
    along(dp, 0.1, 2.4); along(dp + between(29, 34), 0.4, 5)
    for (const x0 of [PLAZA.x, PLAZA.x + between(30, 38), PLAZA.x - between(34, 42)]) { // lanes that snake up the hillside
      const ph = rand() * 6.28, sway = between(5, 9), p: Spot[] = []
      for (let d = 12.5; d < 84; d += 5) p.push(inland(x0 + Math.sin(d * 0.11 + ph) * sway - Math.sin(12.5 * 0.11 + ph) * sway, d))
      street(p)
    }
    for (const x of [-62, -28, 26, 60]) up(x + between(-5, 5), between(-0.3, 0.3), between(26, 44))
  }

  /** Looks for a clear place at a given distance from the shore. */
  const placed: (Spot & { r: number })[] = [{ ...LIGHTHOUSE, r: plan.islet ? 11 : 5 }, { ...GIFT, r: 9 }]
  const room = (r: number, near: number, far: number, where: (x: number) => boolean, reach = 84): Spot | null => {
    for (let i = 0; i < 900; i++) {
      const x = between(-reach, reach), d = between(near, far), z = coast(x) - d
      if (Math.hypot(x, z) > reach || !where(x) || roadDistance(x, z) < r + 1.6 || plaza(x, z) < 8 + r || Math.abs(x - streamX(z)) < r + 3.6 || placed.some((o) => Math.hypot(o.x - x, o.z - z) < o.r + r + 1.5)) continue
      placed.push({ x, z, r })
      return { x, z }
    }
    return null
  }
  /** The same, but settles for clearing a street out of the way rather than having no landmark. */
  const must = (r: number, near: number, far: number, where: (x: number) => boolean): Spot => {
    const found = room(r, near, far, where, 88) ?? room(r, near - 8, far + 14, () => true, 96)
    if (found) return found
    let best: Spot = { x: side * 60, z: coast(side * 60) - far }, most = -1
    for (let x = -80; x <= 80; x += 4) for (let d = near; d < far + 16; d += 4) {
      const z = coast(x) - d, free = Math.min(roadDistance(x, z), plaza(x, z) - 8, Math.abs(x - streamX(z)) - 2, ...placed.map((o) => Math.hypot(o.x - x, o.z - z) - o.r))
      if (Math.hypot(x, z) < 94 && free > most) { most = free; best = { x, z } }
    }
    for (const road of ROADS.slice(1)) for (let i = road.length - 1; i >= 0; i--) if (Math.hypot(road[i].x - best.x, road[i].z - best.z) < r + 5) road.splice(i)
    for (let i = ROADS.length - 1; i > 0; i--) if (ROADS[i].length < 2) ROADS.splice(i, 1)
    placed.push({ ...best, r })
    return best
  }
  Object.assign(FACTORY, must(10, 46, 66, (x) => x * side > 34))
  Object.assign(RUIN, must(HILL[plan.hill], 66, 84, (x) => x * side < 20))
  Object.assign(CHURCH, plan.hall === 'wheel' ? must(6, 19, 40, (x) => Math.abs(x - PLAZA.x) < 44) : must(HALL[plan.hall], 34, 56, (x) => Math.abs(x - PLAZA.x) < 34))
  const styles = plan.city % 3 === 0 ? ['steps', 'round', 'slab'] as const : plan.city % 3 === 1 ? ['slab', 'steps', 'slab'] as const : ['round', 'slab', 'steps'] as const
  for (let n = 0; n < plan.towers; n++) {
    const r = between(3.8, 4.8), at = room(r, 27, 76, () => true)
    if (at) TOWERS.push({ ...at, r, floors: Math.round(between(0.45, 1) * plan.tall), style: styles[n % 3] })
  }
  for (let n = 0; n < 5; n++) { const at = room(1.6, 58, 92, () => true, 98); if (at) TURBINES.push({ ...at, size: between(0.95, 1.35) }) }
  // people stop to talk wherever a street has a corner
  for (const x of [GIFT.x + side * 3, PLAZA.x - 24, PLAZA.x + 22]) MEET.push({ x, z: coast(x) - 11.4 })
  MEET.push({ x: PLAZA.x + 4.2, z: PLAZA.z - 4 }, { x: PLAZA.x - 4.6, z: PLAZA.z + 3 })
}

function houses(promenade: Spot[]) {
  const rand = rng(41)
  for (const road of ROADS) for (let i = 1; i < road.length; i++) {
    const a = road[i - 1], b = road[i], len = Math.hypot(b.x - a.x, b.z - a.z), dx = (b.x - a.x) / len, dz = (b.z - a.z) / len
    for (let s = 3; s < len; s += 3) for (const side of [-1, 1]) {
      const x = a.x + dx * s - dz * side * 5.2, z = a.z + dz * s + dx * side * 5.2
      if (road === promenade && side === 1) continue // keep the beach open
      const w = 4.2 + rand() * 1.4
      if (roadDistance(x, z) < 4.4 || plaza(x, z) < 10.5 || Math.abs(x - streamX(z)) < 6 || coast(x) - z < 9) continue
      if (solid.some((o) => Math.hypot(o.x - x, o.z - z) < o.r + 3.4)) continue
      if (plan.city && (Math.hypot(x - GIFT.x, z - GIFT.z) < 7.5 || Math.hypot(x, z) > 92 || HOUSES.length > 190)) continue
      if (rand() < 0.16) continue // gaps become little parks
      HOUSES.push({ x, z, w, d: 4.2, floors: 1 + Math.floor(rand() * plan.houseTall), turn: Math.atan2(dz * side, -dx * side), seed: Math.floor(rand() * 1e6) })
      solid.push({ x, z, r: 3.1 })
    }
  }
}

/** Keeps the film's last shot open: nothing right beside the tire, or between it and the camera. */
const inShot = (x: number, z: number) => { const dx = x - GIFT.x, dz = z - GIFT.z, d = Math.hypot(dx, dz), a = Math.atan2(dx, dz); return d < 5 || (d < 17 && a > -0.15 && a < 0.8) }
function litter() {
  const rand = rng(7)
  let gap = 9
  for (let tries = 0; JUNK.length < PIECES && tries < 60000; tries++) {
    if (tries % 600 === 599) gap *= 0.94
    const r = 86 * Math.sqrt(rand()), a = rand() * Math.PI * 2, x = r * Math.cos(a), z = r * Math.sin(a)
    const d = coast(x) - z
    if (d < -20 || blocked(x, z, 0.8) || plaza(x, z) < 3 || inShot(x, z)) continue
    if (JUNK.some((j) => Math.hypot(j.x - x, j.z - z) < gap)) continue
    const afloat = d < 1
    const kind = afloat ? [0, 1, 5, 8, 2][Math.floor(rand() * 5)] : Math.floor(rand() * 10)
    JUNK.push({ id: JUNK.length, x, z, kind, h: afloat ? 0.02 : height(x, z), turn: rand() * 6.28, tilt: (rand() - 0.5) * 0.5, size: 0.95 + rand() * 0.4 })
  }
}

/** The next piece to clear: the closest one left to where you chose to work. */
export function nextPiece(cleared: ReadonlySet<number>, from: Spot): Junk | undefined {
  let best: Junk | undefined, far = Infinity
  for (const j of JUNK) {
    if (cleared.has(j.id)) continue
    const d = Math.hypot(j.x - from.x, j.z - from.z)
    if (d < far) { far = d; best = j }
  }
  return best
}

buildCity(0)
