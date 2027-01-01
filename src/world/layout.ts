// Where everything in a city stands. It is worked out from fixed seeds, so it is the same every time.
import type { Matrix4 } from 'three'
import { brook, clamp, coast, height, riverZ, rng, shore, streamX } from './globe.ts'
import { kindOf, plan, usePlan, type Hall, type Hill } from './plan.ts'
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
export const OBSTACLES: (Spot & { r: number; /** You can push it. */ loose?: boolean })[] = []
/** Trash cans, where a full bag can be emptied. */
/** Market stalls, the food cart and the fishing hut. `turn` is the way the front looks, `h` how high it stands. */
export type Stand = Spot & { kind: 'fruit' | 'flowers' | 'fish' | 'bread' | 'jars' | 'cart' | 'hut'; turn: number; h: number; seed: number }
export const STANDS: Stand[] = []
/** How high the boards are that a keeper stands on, above the floor of the stall. */
export const STEP = 0.3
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
/** Whether a spot is under a stall or in the space kept clear around it. */
export const atStand = (x: number, z: number, room = 0) => STANDS.some((o) => { const dx = x - o.x, dz = z - o.z, c = Math.cos(o.turn), s = Math.sin(o.turn), u = dx * c - dz * s, v = dx * s + dz * c, hut = o.kind === 'hut'; return Math.abs(u) < (hut ? 1.7 : 1.5) + room && v < (hut ? 2 : 1.7) + room && v > -(hut ? 1.3 : 1.2) - room })
/** Keeps plants and everything that is placed later away from a spot. */
export const claim = (x: number, z: number, r: number) => { solid.push({ x, z, r }) }
export const nearPier = (x: number, room: number) => PIERS.some((p) => Math.abs(x - p.x) < room)
const HILL: Record<Hill, number> = { castle: 7.5, aqueduct: 12, windmills: 10.5, stones: 8 }
const HALL: Record<Hall, number> = { church: 6, glasshouse: 7, clock: 5, wheel: 5.5 }

/** Lays out one city, replacing whatever stood here before. */
export function buildCity(city: number) {
  usePlan(city)
  for (const list of [PIERS, TURBINES, MEET, ROADS, TOWERS, HOUSES, JUNK, OBSTACLES, BINS, BRIDGES, STANDS, solid]) list.length = 0
  Object.assign(LIGHTHOUSE, plan.light)
  const far_ = plan.kind === 'island' ? -44 * plan.side : 20
  Object.assign(RIG, { x: far_, z: plan.kind === 'island' ? coast(far_) + 24 : 50 + plan.out })
  const promenade: Spot[] = []
  if (plan.kind === 'bay') for (let x = -76; x <= (city ? 76 : 62); x += 6) if (!city || plan.islet || Math.abs(x - LIGHTHOUSE.x) > 11) promenade.push({ x, z: coast(x) - 12.5 })
  if (plan.kind !== 'bay') found(); else if (city) lay(promenade); else marisol(promenade)
  solid.push(...TOWERS.map((t) => ({ x: t.x, z: t.z, r: t.r + 1 })), { ...FACTORY, r: 9.5 }, { ...LIGHTHOUSE, r: plan.islet ? 11 : plan.kind === 'bay' ? 4 : 3.4 }, { ...CHURCH, r: HALL[plan.hall] }, { ...RUIN, r: HILL[plan.hill] })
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
    const near = b.length * 0.19 + 3
    if (Math.abs(x - mid.x) > near || Math.abs(z - mid.z) > near) continue
    for (let i = 1; i < b.length; i++) {
      const p = b[i - 1], q = b[i], dx = q.x - p.x, dz = q.z - p.z, l2 = dx * dx + dz * dz, t = ((x - p.x) * dx + (z - p.z) * dz) / l2
      const l = Math.sqrt(l2), past = i === 1 && t < 0 ? -t * l : i === b.length - 1 && t > 1 ? (t - 1) * l : 0
      if ((t < -0.05 || t > 1.05) && !(past > 0 && past < RAMP)) continue
      if (Math.abs((x - p.x) * dz - (z - p.z) * dx) / l < DECK + 0.1) return Math.max(land, land + (p.h + (q.h - p.h) * clamp(t) - land) * (1 - past / RAMP))
    }
  }
  return undefined
}
/** Finds where a road meets the stream or a big river, and lays a deck along the road from bank to bank. */
export function crossings(road: Spot[]) {
  const found: Bridge[] = [], long = [0]
  for (let i = 1; i < road.length; i++) long.push(long[i - 1] + Math.hypot(road[i].x - road[i - 1].x, road[i].z - road[i - 1].z))
  const total = long[long.length - 1]
  const raw = (d: number) => { let i = 1; while (i < road.length - 1 && d > long[i]) i++; const a = road[i - 1], b = road[i], t = (d - long[i - 1]) / (long[i] - long[i - 1] || 1); return { x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t } }
  const on = (d: number) => { let x = 0, z = 0; for (const k of [-0.9, -0.45, 0, 0.45, 0.9]) { const p = raw(d + k); x += p.x / 5; z += p.z / 5 } return { x, z } } // corners rounded off
  for (const big of plan.kind === 'river' ? [false, true] : [false]) {
  const off = (d: number) => { const p = on(d); return big ? p.z - riverZ(p.x) : p.x - streamX(p.z) }
  for (let d = 0.2, was = off(0); d < total; d += 0.2) {
    const now = off(d)
    if (was * now <= 0 && was !== now && (big || brook(on(d).x, on(d).z) < 3)) {
      const reach = (way: number) => { if (big) { let k = 12; while (k < 34) { const p = on(d + way * k); if (shore(p.x, p.z) > 4.6) break; k += 0.25 } return k } let k = 2.5; while (k < 8.5 && Math.abs(off(d + way * k)) < 4.1) k += 0.25; return k }
      const from = d - reach(-1), to = d + reach(1), n = Math.round((to - from) / 0.378), deck: Bridge = []
      for (let i = 0; i <= n; i++) { const e = from + ((to - from) * i) / n, p = on(e), q = on(e + 0.2), o = on(e - 0.2), l = Math.hypot(q.x - o.x, q.z - o.z) || 1; deck.push({ ...p, h: 0, dx: (q.x - o.x) / l, dz: (q.z - o.z) / l }) }
      // each end is level with the higher side of its bank; in between is a gentle arch, raised until it clears the water
      const brim = (p: Bridge[number]) => Math.max(height(p.x, p.z), height(p.x - p.dz * DECK, p.z + p.dx * DECK) - 0.12, height(p.x + p.dz * DECK, p.z - p.dx * DECK) - 0.12), ha = brim(deck[0]), hb = brim(deck[n])
      for (let rise = big ? 2.5 : 0.3; rise < (big ? 2.55 : 1.25); rise += 0.1) {
        let clear = true
        deck.forEach((p, i) => {
          const t = i / n, arch = 1 - (2 * t - 1) ** 2, bed = height(p.x, p.z), side = Math.max(height(p.x - p.dz * DECK, p.z + p.dx * DECK), height(p.x + p.dz * DECK, p.z - p.dx * DECK))
          p.h = ha + (hb - ha) * t + 0.07 + rise * arch
          if (arch > 0.6 && p.h < Math.max(bed, side, brook(p.x, p.z) < 2 ? Math.max(0, bed + 0.42) + 0.45 : -9) + 0.05) clear = false
        })
        if (clear) break
      }
      if (!found.some((f) => Math.hypot(f[f.length >> 1].x - deck[n >> 1].x, f[f.length >> 1].z - deck[n >> 1].z) < 4)) found.push(deck)
    }
    was = now
  }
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
  const fits = (p: Spot) => Math.hypot(p.x, p.z) < 88 && shore(p.x, p.z) > 12.4
  /** Adds a street, cut short where it would leave town or run along the stream. */
  const street = (points: Spot[]) => {
    const kept: Spot[] = []
    for (const p of points) {
      if (!fits(p)) { if (kept.length) break; continue }
      const last = kept[kept.length - 1]
      if (last) {
        const over = (last.x - streamX(last.z)) * (p.x - streamX(p.z)) < 0, dx = Math.abs(p.x - last.x), dz = Math.abs(p.z - last.z)
        if ((over && dx < dz * 1.1) || (!over && brook(p.x, p.z) < 5)) { if (dx < dz * 1.1) break }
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
  const dp = shore(PLAZA.x, PLAZA.z)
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
      if (Math.hypot(x, z) > reach || !where(x) || roadDistance(x, z) < r + 1.6 || plaza(x, z) < 8 + r || brook(x, z) < r + 3.6 || placed.some((o) => Math.hypot(o.x - x, o.z - z) < o.r + r + 1.5)) continue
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
      const z = coast(x) - d, free = Math.min(roadDistance(x, z), plaza(x, z) - 8, brook(x, z) - 2, ...placed.map((o) => Math.hypot(o.x - x, o.z - z) - o.r))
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

/** Where the water's edge runs, a step at a time, and which way the water lies. Every city by water has one; the bays use `coast`. */
const EDGE: (Spot & { turn: number })[] = []
let edgeOf = -1
function strandLine() {
  if (edgeOf === plan.city) return EDGE
  edgeOf = plan.city; EDGE.length = 0
  if (!plan.wet) return EDGE
  const line: Spot[] = plan.kind === 'river' ? [-1, 1].flatMap((bank) => Array.from({ length: 101 }, (_, k) => { const x = k * 2 - 100; let z = riverZ(x) + bank * plan.pool.b; while (shore(x, z) < 1) z += bank * 0.2; return { x, z } })) : around(1, 260)
  for (const p of line) { const e = 0.5, gx = shore(p.x + e, p.z) - shore(p.x - e, p.z), gz = shore(p.x, p.z + e) - shore(p.x, p.z - e); if (Math.hypot(p.x, p.z) < 100) EDGE.push({ ...p, turn: Math.atan2(-gx, -gz) }) }
  return EDGE
}
/** A spot `d` inland from the water (out on it below 0), `u` of the way along: between two lines across a bay, or right round a lake. Looking along `turn` you look out over the water. */
export function beachAt(u: number, d: number, from = -90, to = 90): (Spot & { turn: number }) | null {
  if (plan.kind === 'bay') { const x = from + u * (to - from); return { x, z: coast(x) - d, turn: 0 } }
  const line = strandLine(), p = line[Math.min(line.length - 1, Math.floor(u * line.length))]
  return p ? { x: p.x - Math.sin(p.turn) * (d - 1), z: p.z - Math.cos(p.turn) * (d - 1), turn: p.turn } : null
}
/** Evenly spaced spots along the promenade. Every other one is `odd`. */
export function promenade(): (Spot & { turn: number; odd: boolean })[] {
  const list: (Spot & { turn: number; odd: boolean })[] = [], d = plan.edge - 2.2
  if (plan.kind === 'bay') { for (let x = -70; x < 64; x += 8) list.push({ x, z: coast(x) - d, turn: 0, odd: !!(Math.round(x / 8) % 2) }); return list }
  if (!plan.wet) { // no water to walk along: seats and lanterns by the main streets instead
    for (const road of ROADS.slice(0, 4)) { let since = 4, odd = false; for (let i = 1; i < road.length; i++) {
      const a = road[i - 1], b = road[i], l = Math.hypot(b.x - a.x, b.z - a.z), dx = (b.x - a.x) / l, dz = (b.z - a.z) / l
      for (let s = 0.5; s < l; s += 0.8, since += 0.8) for (const side of since > 7 ? [1, -1] : []) {
        const x = a.x + dx * s - dz * side * 2.5, z = a.z + dz * s + dx * side * 2.5
        if (since < 7 || roadDistance(x, z) < 2.3 || blocked(x, z, 0.9) || plaza(x, z) < 8 || brook(x, z) < 4 || gapTo(list, x, z) < 6) continue
        since = 0; odd = !odd; list.push({ x, z, turn: Math.atan2(dz * side, -dx * side), odd })
      }
    } }
    return list
  }
  let last: Spot | null = null, odd = false
  strandLine().forEach((_, i, all) => { const p = beachAt((i + 0.5) / all.length, d)!; if (Math.hypot(p.x, p.z) > 88 || (last && Math.hypot(p.x - last.x, p.z - last.z) < 8) || Math.abs(shore(p.x, p.z) - d) > 1 || list.some((o) => Math.hypot(o.x - p.x, o.z - p.z) < 5)) return; last = p; odd = !odd; list.push({ ...p, odd }) })
  return list
}
const gapTo = (l: readonly Spot[], x: number, z: number) => l.reduce((m, o) => Math.min(m, Math.hypot(o.x - x, o.z - z)), 99)
/** A way round the water, always the same distance from it. */
function around(d: number, n = 40, from = 0, to = Math.PI * 2): Spot[] {
  const o = plan.pool, out = plan.kind !== 'island', line: Spot[] = []
  for (let k = 0; k <= n; k++) {
    const a = from + ((to - from) * k) / n, c = Math.sin(a), s = Math.cos(a)
    let lo = 0, hi = 130
    for (let q = 0; q < 18; q++) { const m = (lo + hi) / 2; if (shore(o.x + c * m, o.z + s * m) < d === out) lo = m; else hi = m }
    line.push({ x: o.x + c * lo, z: o.z + s * lo })
  }
  return line
}
/** Every city that is not by the sea: each kind of land has streets of its own. */
function found() {
  const rand = rng(1), between = (a: number, b: number) => a + rand() * (b - a), { side, kind, pool, edge, crest } = plan, wave = (n: number, f: (k: number) => Spot) => Array.from({ length: n }, (_, k) => f(k))
  /** Adds a street in as many lengths as fit: nothing in the water, out of town or along the stream. `over` lets it cross a big river. */
  const street = (points: Spot[], over = false) => {
    let kept: Spot[] = []
    const end = () => { if (kept.length > 1 && kept.reduce((s, p, i) => s + (i ? Math.hypot(p.x - kept[i - 1].x, p.z - kept[i - 1].z) : 0), 0) > 13) ROADS.push(kept); kept = [] }
    for (const p of points) {
      if (Math.hypot(p.x, p.z) > 88 || (!over && shore(p.x, p.z) < edge - 0.4)) { end(); continue }
      const last = kept[kept.length - 1]
      if (last && plan.from < plan.to) {
        const a = last.x - streamX(last.z), b = p.x - streamX(p.z), dx = Math.abs(p.x - last.x), dz = Math.abs(p.z - last.z), cross = a * b < 0 && brook(p.x, p.z) < 900
        if ((cross && dx < dz * 1.1) || (!cross && brook(p.x, p.z) < 5 && dx < dz * 1.1)) { end(); if (brook(p.x, p.z) < 5) continue }
      }
      kept.push(p)
    }
    end()
  }
  const square = (x: number, z: number) => Object.assign(PLAZA, { x, z })
  const spoke = (o: Spot, a: number, from: number, to: number, bow = 0) => wave(Math.ceil((to - from) / 7) + 1, (k) => { const s = Math.min(to, from + k * 7), b = a + bow * (s - from); return { x: o.x + Math.sin(b) * s, z: o.z - Math.cos(b) * s } })
  /** Two cities of the same kind that follow each other never get the same streets. */
  let style = 0; for (let i = 0; i < plan.city; i++) if (kindOf(i) === kind) style++
  style %= 3
  /** Straight streets that cross, turned by `a`, through a spot. Some blocks are longer than others. */
  const blocks = (o: Spot, a: number, gap: number, wide: number, reach = 88) => {
    const c = Math.cos(a), s = Math.sin(a), rows = Math.floor(reach / gap), cols = Math.floor(reach / wide)
    for (let i = -rows; i <= rows; i++) { const v = i * gap + (i ? between(-2, 2) : 0); street(wave(27, (k) => { const u = (k - 13) * 7; return { x: o.x + u * c - v * s, z: o.z + u * s + v * c } })) }
    for (let i = -cols; i <= cols; i++) { const u = i * wide + (i ? between(-3, 3) : 0), from = (i & 1 ? -3 : -13) * 7; street(wave(i & 1 ? 17 : 27, (k) => { const v = from + k * 7; return { x: o.x + u * c - v * s, z: o.z + u * s + v * c } })) }
  }
  const loop = (o: Spot, far: number, wob = 0, lobes = 3, from = 0, to = 6.283) => { const ph = between(0, 6), n = Math.max(12, Math.round((far * (to - from)) / 7)); street(wave(n + 1, (k) => { const a = from + ((to - from) * k) / n, q = far + Math.sin(a * lobes + ph) * wob; return { x: o.x + Math.sin(a) * q, z: o.z - Math.cos(a) * q } })) }
  switch (kind) {
    case 'lake': {
      const px = pool.x + side * between(6, 16)
      square(px, coast(px) - between(22, 26))
      street(around(edge, 44, Math.PI * 0.99, Math.PI * 2.99))
      if (style === 1) blocks(PLAZA, side * between(0.25, 0.5), 21, 25)
      if (style === 2) for (const far of [19, 37, 56]) loop(PLAZA, far, 1.5) // the streets circle the square, not the water
      if (!style) street(around(between(27, 33), 44, Math.PI * 0.99, Math.PI * 2.99))
      const turn = between(0, 0.6)
      if (style !== 1) for (let i = 0; i < 9; i += style ? 2 : 1) { const a = turn + i * 0.698, p = around(edge, 1, a, a)[0], l = Math.hypot(p.x - pool.x, p.z - pool.z), c = (p.x - pool.x) / l, s = (p.z - pool.z) / l; street(wave(13, (k) => ({ x: p.x + c * k * 6, z: p.z + s * k * 6 }))) }
      street([{ x: px, z: coast(px) - edge }, { x: px, z: PLAZA.z }, { x: px + side * 3, z: PLAZA.z - 12 }, { x: px + side * 2, z: PLAZA.z - 26 }, { x: px - side * 2, z: PLAZA.z - 40 }])
      PIERS.push({ x: pool.x - side * 2, z: coast(pool.x - side * 2) + 5.1 })
      break
    }
    case 'river': {
      const px = -Math.sign(plan.stream) * between(2, 9), far = (x: number, d: number) => { let z = riverZ(x) + pool.b; while (shore(x, z) < d) z += 0.25; return { x, z } }, near = (x: number, d: number) => { let z = riverZ(x) - pool.b; while (shore(x, z) < d) z -= 0.25; return { x, z } }
      square(px, near(px, between(20, 24)).z)
      for (const [d, wob] of style ? [[edge, 0]] : [[edge, 0], [between(23, 27), 1], [between(44, 49), 2.5]]) for (const bank of [near, far]) { const ph = between(0, 6); street(wave(23, (k) => bank(-88 + k * 8, d + Math.sin(k * 0.6 + ph) * wob))) }
      for (const x of [px, px + side * between(33, 42), px - side * between(33, 42)]) { const lean = between(-2, 2), a = near(x, edge), b = far(x, edge); street([near(x + lean, 47), near(x + lean * 0.6, 34), near(x, 22), a, b, far(x, 22), far(x - lean, 36), far(x - lean * 2, 50)], true) }
      if (style === 1) { const over = far(px, 24); for (const o of [PLAZA, over]) { for (const d of [17, 35, 53]) loop(o, d, 1); for (let i = 0; i < 7; i++) street(spoke(o, i * 0.898 + 0.45, 17, 74, 0.002)) } } // rings on both banks
      if (style === 2) { blocks({ x: px, z: PLAZA.z }, side * between(0.5, 0.75), 23, 27) } // streets that meet the water at a slant
      if (!style) for (let x = -76; x <= 76; x += between(21, 27)) if (ROADS.slice(6).every((r) => Math.abs(r[0].x - x) > 11)) { street(wave(8, (k) => near(x, edge + k * 7))); street(wave(8, (k) => far(x + 5, edge + k * 7))) }
      break
    }
    case 'island': {
      const px = between(-10, 10)
      square(px, coast(px) - between(23, 27))
      street(around(edge, 52, 0.02, 6.3)); if (!style) street(around(between(29, 33), 44, 0.02, 6.3))
      if (style === 1) blocks(PLAZA, side * between(0.15, 0.6), 19, 23)
      if (style === 2) { const a = between(-0.5, 0.5), ph = between(0, 6), c = Math.cos(a), s = Math.sin(a); street(wave(27, (k) => { const u = (k - 13) * 6, v = Math.sin(u * 0.055 + ph) * 13; return { x: u * s + v * c, z: -6 - u * c + v * s } })); for (let i = -5; i <= 5; i++) { const u = i * 14.5, v = Math.sin(u * 0.055 + ph) * 13; street(wave(20, (k) => { const q = v + (k - 9.5) * 7 * 0.95; return { x: u * s + q * c, z: -6 - u * c + q * s + (q - v) * 0.12 } })) } } // one long street along the island's back, and lanes down to both shores
      const top = { x: crest.x, z: crest.z }
      if (!style) for (let i = 0; i < 6; i++) street(spoke(top, i * 1.047 + between(-0.15, 0.15), 15, 130, between(-0.006, 0.006)))
      street([{ x: px, z: coast(px) - edge }, { x: px, z: PLAZA.z }, { x: px + (top.x - px) * 0.35, z: PLAZA.z + (top.z - PLAZA.z) * 0.3 }, { x: px + (top.x - px) * 0.5, z: PLAZA.z + (top.z - PLAZA.z) * 0.62 }])
      street(wave(14, (k) => ({ x: top.x + Math.sin(k * 0.52) * 15, z: top.z + Math.cos(k * 0.52) * 15 })))
      PIERS.push({ x: px + side * 14, z: coast(px + side * 14) + 5.1 }); if (rand() < 0.5) PIERS.push({ x: px - side * 18, z: coast(px - side * 18) + 5.1 })
      break
    }
    case 'valley': {
      const line = (o: number, wob: number, f: number, from = -84, to = 84) => { const ph = between(0, 6), n = Math.round((to - from) / 7); return wave(n + 1, (k) => { const z = from + k * 7; return { x: streamX(z) + o + Math.sin(z * f + ph) * wob, z } }) }
      const pz = between(-6, 12)
      square(streamX(pz) + side * 17, pz)
      street(line(8, 0.6, 0.1)); street(line(-8, 0.6, 0.1)); street(line(side * 17, 0, 0.1, pz, pz + 21)); 
      if (!style) { street(line(26, 3, 0.07)); street(line(-26, 3, 0.07)); street(line(45, 4, 0.06, -60, 56)); street(line(-45, 4, 0.06, -60, 56)) }
      if (style === 1) for (const s of [-1, 1]) for (const z0 of [-66, -22, 22, 62]) { // lanes that zigzag up both slopes
        const pts: Spot[] = []; for (let k = 0; k <= 5; k++) { const o = 8 + k * 11, z = z0 + (k & 1 ? 15 : -15); if (pts.length) { const l = pts[pts.length - 1]; for (const u of [0.33, 0.67]) pts.push({ x: l.x + (streamX(z) + s * o - l.x) * u, z: l.z + (z - l.z) * u }) } pts.push({ x: streamX(z) + s * o, z }) } street(pts)
      }
      if (style === 2) for (const s of [-1, 1]) for (const z0 of [-50, 0, 50]) { const o = { x: streamX(z0) + s * 42, z: z0 + between(-6, 6) }; loop(o, between(14, 17), 2); street(wave(6, (k) => ({ x: streamX(z0) + s * (8 + k * 4), z: z0 + (o.z - z0) * (k / 5) }))) } // a string of hamlets
      for (const z of style ? [pz] : [pz, pz - between(27, 33), pz + between(27, 33), pz - between(56, 62), pz + between(54, 58)]) { const sag = between(-5, 5); street(wave(17, (k) => { const u = (k - 8) / 8; return { x: streamX(z) + u * 52, z: z + sag * u * u } })) }
      break
    }
    case 'hill': {
      square(crest.x, crest.z)
      if (style === 1) { street(wave(13, (k) => ({ x: crest.x + Math.sin(k * 0.524) * 15, z: crest.z + Math.cos(k * 0.524) * 15 }))); loop(crest, between(56, 62), 2, 5); blocks(crest, between(0.2, 1.2), 22, 26, 70); break } // a walled town: straight lanes inside one long ring
      if (style === 2) { // a star: streets run out from the square, joined corner to corner
        const arms = 7, a0 = between(0, 6.28), corner = (i: number, far: number) => ({ x: crest.x + Math.sin(a0 + (i * 6.2832) / arms) * far, z: crest.z - Math.cos(a0 + (i * 6.2832) / arms) * far })
        street(wave(13, (k) => ({ x: crest.x + Math.sin(k * 0.524) * 15, z: crest.z + Math.cos(k * 0.524) * 15 })))
        for (let i = 0; i < arms; i++) { street(spoke(crest, a0 + (i * 6.2832) / arms, i % 2 ? 15 : 0, 90)); for (const far of [32, 54, 76]) { const a = corner(i, far), b = corner(i + 1, far), n = Math.max(2, Math.round(far / 8)); street(wave(n + 1, (k) => ({ x: a.x + ((b.x - a.x) * k) / n, z: a.z + ((b.z - a.z) * k) / n }))) } }
        break
      }
      const turns = between(3, 3.5), a0 = between(0, 6.28), n = Math.round(turns * 20), way = (k: number) => a0 + side * k * 0.314, out = (k: number) => 15 + (68 * k) / n
      street(wave(n + 1, (k) => ({ x: crest.x + Math.sin(way(k)) * out(k), z: crest.z - Math.cos(way(k)) * out(k) })))
      const arms = 4 + Math.floor(rand() * 2)
      for (let i = 0; i < arms; i++) street(spoke(crest, a0 + (i * 6.283) / arms + between(-0.15, 0.15), i % 2 ? 15 : 0, 92, between(-0.005, 0.005)))
      street(wave(13, (k) => ({ x: crest.x + Math.sin(k * 0.524) * 15, z: crest.z + Math.cos(k * 0.524) * 15 })))
      break
    }
    case 'woods': {
      square(crest.x + side * 6, crest.z + 4)
      if (style === 1) { // one long lane wanders through the trees, with houses round little greens on either hand
        const a = between(0, 3.14), ph = between(0, 6), c = Math.cos(a), s = Math.sin(a), at = (u: number) => { const v = (Math.sin(u * 0.06 + ph) - Math.sin(ph)) * 15; return { x: PLAZA.x + u * c - v * s, z: PLAZA.z + u * s + v * c } }
        street(wave(29, (k) => at((k - 14) * 6.2)))
        for (let i = 0; i < 6; i++) { const u = -62 + i * 25 + (i > 2 ? 2 : -2), p = at(u), q = i & 1 ? 1 : -1, far = between(23, 29), o = { x: p.x - s * q * far, z: p.z + c * q * far }; street(wave(5, (k) => ({ x: p.x + ((o.x - p.x) * k * 0.13), z: p.z + ((o.z - p.z) * k * 0.13) }))); loop(o, between(10, 13)) }
        loop(PLAZA, between(13, 15)); break
      }
      if (style === 2) { // a ring road through the forest, and a great cross of lanes
        const a0 = between(0, 1.5); loop(PLAZA, 14); loop(PLAZA, between(40, 46), 5, 4); for (let i = 0; i < 4; i++) street(spoke(PLAZA, a0 + i * 1.5708, 0, 92, between(-0.008, 0.008)))
        for (let i = 0; i < 4; i++) { const a = a0 + 0.785 + i * 1.5708; loop({ x: PLAZA.x + Math.sin(a) * 62, z: PLAZA.z - Math.cos(a) * 62 }, 11) }
        break
      }
      const a0 = between(0, 6.28)
      for (let i = 0; i < 5; i++) { // a lane to each clearing, and a loop around it
        const a = a0 + i * 1.2566 + between(-0.2, 0.2), far = between(44, 64), c = { x: PLAZA.x + Math.sin(a) * far, z: PLAZA.z - Math.cos(a) * far }, r = between(10, 14), ph = between(0, 6), sway = between(4, 8), long = Math.max(4, Math.round((far - r) / 6))
        street(wave(long + 1, (k) => { const s = ((far - r) * k) / long, w = Math.sin(s * 0.13 + ph) * sway * Math.sin((k / long) * Math.PI); return { x: PLAZA.x + Math.sin(a) * s + Math.cos(a) * w, z: PLAZA.z - Math.cos(a) * s + Math.sin(a) * w } }))
        street(wave(13, (k) => ({ x: c.x - Math.sin(a + k * 0.524) * r, z: c.z + Math.cos(a + k * 0.524) * r })))
      }
      { const r = between(24, 29), ph = between(0, 6); street(wave(31, (k) => { const a = k * 0.2094, q = r + Math.sin(a * 3 + ph) * 4; return { x: PLAZA.x + Math.sin(a) * q, z: PLAZA.z - Math.cos(a) * q } })) }
      break
    }
    default: { // an oasis: lanes crowd round the water, and a few long tracks lead off over the sand
      const px = pool.x + side * between(0, 6)
      square(px, coast(px) - between(19, 22))
      street(around(edge, 36, 0.02, 6.3)); if (!style) { street(around(between(22, 24), 36, 0.02, 6.3)); street(around(between(36, 40), 40, between(1.2, 1.8), between(4.6, 5.4))) }
      if (style === 1) blocks(PLAZA, side * between(0.3, 0.8), 18, 20, 62) // a tight old town
      if (style === 2) { for (const d of [22, 36, 50]) { const a = d * 0.05 + between(0, 2); street(around(d, 30, a, a + 3.6)) } } // broken rings that open towards the sand
      const turn = between(0, 0.5)
      if (style !== 1) for (let i = 0; i < 10; i += style ? 1.25 : 1) { const a = turn + i * 0.6283, long = i % 3 === 0 ? 70 : between(26, 44), p = around(edge, 1, a, a)[0], l = Math.hypot(p.x - pool.x, p.z - pool.z), c = (p.x - pool.x) / l, s = (p.z - pool.z) / l, ph = between(0, 6); street(wave(Math.ceil(long / 6) + 1, (k) => { const w = k > 4 ? Math.sin(k * 0.7 + ph) * 3 - Math.sin(4 * 0.7 + ph) * 3 : 0; return { x: p.x + c * k * 6 - s * w, z: p.z + s * k * 6 + c * w } })) }
      street([{ x: px, z: coast(px) - edge }, { x: px, z: PLAZA.z }])
    }
  }

  // the first tree stands a little way from the square, where there is room for it
  const placed: (Spot & { r: number })[] = []
  const free = (x: number, z: number, r: number) => Math.hypot(x, z) < 92 && shore(x, z) > edge - 2 + r * 0.6 && roadDistance(x, z) > r + 1.6 && plaza(x, z) > 8 + r && brook(x, z) > r + 3.6 && !placed.some((o) => Math.hypot(o.x - x, o.z - z) < o.r + r + 1.5) && !PIERS.some((p) => Math.abs(p.x - x) < 3 + r && Math.abs(p.z - z) < 24)
  /** The best clear place for something, judged by `good`; if there is none, a street gives way. */
  const put = (r: number, good: (x: number, z: number) => number, reach = 86): Spot => {
    let best: Spot | null = null, most = -1e9
    for (let tight = 1; tight > 0.55 && !best; tight -= 0.2) for (let i = 0; i < 700; i++) { const q = reach * Math.sqrt(rand()), a = rand() * 6.283, x = Math.cos(a) * q, z = Math.sin(a) * q, v = good(x, z); if (v > most && free(x, z, r * tight)) { most = v; best = { x, z } } }
    if (!best) {
      for (let i = 0; i < 900; i++) { const q = reach * Math.sqrt(rand()), a = rand() * 6.283, x = Math.cos(a) * q, z = Math.sin(a) * q; if (shore(x, z) < edge + r * 0.6 || plaza(x, z) < 9 + r || brook(x, z) < r + 3.6 || placed.some((o) => Math.hypot(o.x - x, o.z - z) < o.r + r + 1.5)) continue; const v = Math.min(roadDistance(x, z), r + 2) * 20 + good(x, z); if (v > most) { most = v; best = { x, z } } }
      best ??= { x: 0, z: -80 }
      for (let n = ROADS.length - 1; n > 0; n--) { const road = ROADS[n], cut = road.findIndex((p, i) => { const q = road[i + 1] ?? p, dx = q.x - p.x, dz = q.z - p.z, t = clamp(((best!.x - p.x) * dx + (best!.z - p.z) * dz) / (dx * dx + dz * dz || 1)); return Math.hypot(p.x + dx * t - best!.x, p.z + dz * t - best!.z) < r + 2 }); if (cut >= 0) { const rest = road.slice(cut + 1); road.length = cut + 1; while (rest.length && Math.hypot(rest[0].x - best.x, rest[0].z - best.z) < r + 2) rest.shift(); while (road.length && Math.hypot(road[road.length - 1].x - best.x, road[road.length - 1].z - best.z) < r + 2) road.pop(); if (rest.length > 2) ROADS.push(rest); if (road.length < 2) ROADS.splice(n, 1) } }
    }
    placed.push({ ...best, r })
    return best
  }
  const away = (o: Spot, d: number) => (x: number, z: number) => -Math.abs(Math.hypot(x - o.x, z - o.z) - d)
  Object.assign(GIFT, put(3.4, away(PLAZA, 15), 80)); placed[0].r = 7.5
  Object.assign(CHURCH, put(HALL[plan.hall], away(PLAZA, 22 + between(0, 10))))
  Object.assign(RUIN, put(HILL[plan.hill], kind === 'island' ? away(crest, 0) : (x, z) => height(x, z) + plaza(x, z) * 0.03, 82))
  Object.assign(FACTORY, put(10, (x, z) => plaza(x, z) * 0.6 + (x * side > 0 ? 8 : 0) - height(x, z) * 0.6, 84))
  // by the water it is a lighthouse; inland it is a tower to look out from
  Object.assign(LIGHTHOUSE, put(3.4, plan.wet ? (x, z) => -Math.abs(shore(x, z) - edge) * 2 + plaza(x, z) * 0.1 : (x, z) => height(x, z) + Math.hypot(x - RUIN.x, z - RUIN.z) * 0.06, 86))
  const styles = plan.city % 3 === 0 ? ['steps', 'round', 'slab'] as const : plan.city % 3 === 1 ? ['slab', 'steps', 'slab'] as const : ['round', 'slab', 'steps'] as const
  const room = (r: number, reach: number, inner: number): Spot | null => { for (let i = 0; i < 700; i++) { const q = reach * Math.sqrt(rand()), a = rand() * 6.283, x = Math.cos(a) * q, z = Math.sin(a) * q; if (q > inner && free(x, z, r)) { placed.push({ x, z, r }); return { x, z } } } return null }
  for (let n = 0; n < plan.towers; n++) { const r = between(3.6, 4.5), at = room(r, 80, 0); if (at) TOWERS.push({ ...at, r, floors: Math.max(3, Math.round(between(0.45, 1) * plan.tall)), style: styles[n % 3] }) }
  for (let n = 0; n < 5; n++) { const at = room(1.6, 91, 50); if (at) TURBINES.push({ ...at, size: between(0.95, 1.35) }) }
  MEET.push({ x: PLAZA.x + 4.2, z: PLAZA.z - 4 }, { x: PLAZA.x - 4.6, z: PLAZA.z + 3 })
  for (const road of ROADS.slice(0, 3)) MEET.push({ ...road[road.length >> 1] })
}

function houses(promenade: Spot[]) {
  const rand = rng(41)
  for (const road of ROADS) for (let i = 1; i < road.length; i++) {
    const a = road[i - 1], b = road[i], len = Math.hypot(b.x - a.x, b.z - a.z), dx = (b.x - a.x) / len, dz = (b.z - a.z) / len
    for (let s = 3; s < len; s += 3) for (const side of [-1, 1]) {
      const x = a.x + dx * s - dz * side * 5.2, z = a.z + dz * s + dx * side * 5.2
      if (road === promenade && side === 1 && plan.kind === 'bay') continue // keep the beach open
      const w = 4.2 + rand() * 1.4
      if (roadDistance(x, z) < 4.4 || plaza(x, z) < 10.5 || brook(x, z) < 6 || shore(x, z) < plan.edge - 3.5) continue
      if (solid.some((o) => Math.hypot(o.x - x, o.z - z) < o.r + 3.4)) continue
      if (plan.city && (Math.hypot(x - GIFT.x, z - GIFT.z) < 7.5 || Math.hypot(x, z) > 92 || HOUSES.length > 190)) continue
      if (rand() < (plan.kind === 'woods' ? 0.34 : 0.16)) continue // gaps become little parks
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
    const d = shore(x, z)
    if (d < (plan.kind === 'bay' ? -20 : -8) || blocked(x, z, 0.8) || plaza(x, z) < 3 || inShot(x, z)) continue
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
