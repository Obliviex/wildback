// Finding a way through the city: what is solid, how to walk around it, and where nobody can stand.
import { BENCHES } from './buildings.ts'
import { brook, height, shore } from './globe.ts'
import { BRIDGES, DECK, RAMP, deckAt, CHURCH, FACTORY, HOUSES, JUNK, LIGHTHOUSE, OBSTACLES, PLAZA, RUIN, TOWERS, roadDistance, type Spot } from './layout.ts'
import { touches } from './pier.ts'
import { TREES } from './plants.ts'

/** At home in any water, or only in the sea. */
type Swims = boolean | 'sea'
type Thing = Spot & { r: number; w: number; d: number; turn: number; junk: number; /** Part of a long bridge, which you can also be underneath. */ rail?: boolean }
let cleared: ReadonlySet<number> = new Set()
/** Junk in this set has been taken away, so the ground under it is free again. */
export const setCleared = (ids: ReadonlySet<number>) => { cleared = ids }

/** How high feet are at a spot: the land, or the boards of a bridge. */
export { floorAt as ground } from './layout.ts'

const CELL = 4, REACH = 1.8, cellOf = (x: number, z: number) => (Math.floor(x / CELL) + 60) * 128 + Math.floor(z / CELL) + 60, none: Thing[] = []

/** Everyone who finds their way around keeps a map of their own; something newly planted goes on all of them. */
const maps: ((o: Spot, r: number) => void)[] = []
/** Things that can be knocked over move from one place to another on everybody's map. `null` takes them off it. */
const movers: ((o: Spot, x: number | null, z: number, r?: number) => void)[] = []
export const moveThing = (o: Spot, x: number | null, z: number, r?: number) => { for (const f of movers) f(o, x, z, r) }
export const newMaps = () => { maps.length = movers.length = 0 }
export const standsNow = (o: Spot, r: number) => { for (const f of maps) f(o, r) }

/** Everything solid in the city. Call it once the town, streets and plants stand. */
export function obstacles(mine = false) {
  const cells = new Map<number, Thing[]>()
  const add = (t: Thing) => { const n = Math.ceil((t.r + REACH) / CELL); for (let i = -n; i <= n; i++) for (let j = -n; j <= n; j++) { const k = cellOf(t.x + i * CELL, t.z + j * CELL), l = cells.get(k); if (l) l.push(t); else cells.set(k, [t]) } }
  const round = (o: Spot, r: number, junk = -1) => add({ x: o.x, z: o.z, r, w: 0, d: 0, turn: 0, junk })
  maps.push(round)
  for (const h of HOUSES) add({ x: h.x, z: h.z, r: Math.hypot(h.w, h.d) / 2, w: h.w / 2, d: h.d / 2, turn: h.turn, junk: -1 })
  // the streets stay open, however close a big building stands
  for (const [o, r] of [...TOWERS.map((t) => [t, t.r] as const), [FACTORY, 7.5], [CHURCH, 5], [RUIN, 6], [LIGHTHOUSE, 2.8]] as const) round(o, Math.max(o === LIGHTHOUSE ? 1.8 : 1, Math.min(r, roadDistance(o.x, o.z) - 0.7)))
  round(PLAZA, 2.6)
  for (const t of TREES) round(t, 0.35)
  for (const b of BENCHES) add({ x: b.x, z: b.z, r: 0.92, w: 0.87, d: 0.33, turn: b.turn, junk: -1 })
  // you can push barrels and crates out of the way; everybody else walks round them
  const pushed = new Map<Spot, Thing>()
  for (const o of OBSTACLES) { if (!o.loose) round(o, o.r); else if (!mine) { const t = { x: o.x, z: o.z, r: o.r, w: 0, d: 0, turn: 0, junk: -1 }; add(t); pushed.set(o, t) } }
  if (!mine) movers.push((o, x, z, r) => { const t = pushed.get(o); if (!t) return; const own = (o as { r?: number }).r ?? t.r; t.x = 1e6; if (x === null) return; const n = { ...t, x, z, r: r ?? own }; add(n); pushed.set(o, n) })
  // the railings of a bridge, so nobody steps on or off it halfway
  for (const b of BRIDGES) for (let i = 2; i < b.length - 1; i += 2) for (const side of [-DECK, DECK]) { const p = b[i - 1], q = b[Math.min(i + 1, b.length - 1)], long = Math.hypot(q.x - p.x, q.z - p.z) / 2; add({ x: (p.x + q.x) / 2 - b[i].dz * side, z: (p.z + q.z) / 2 + b[i].dx * side, r: long + 0.1, w: long, d: 0.08, turn: Math.atan2(-(q.z - p.z), q.x - p.x), junk: -1, rail: b.length > 50 }) }
  for (const j of JUNK) round(j, 0.8 * j.size, j.id)
  // and the open sides of the ramps, where they stand too high to step onto
  for (const b of BRIDGES) for (const [p, way] of [[b[0], -1], [b[b.length - 1], 1]] as const) for (const side of [-DECK, DECK]) for (const k of [0.15, 0.45, 0.75, 1.05]) {
    const f = k * RAMP * way, x = p.x + p.dx * f - p.dz * side, z = p.z + p.dz * f + p.dx * side
    if ((deckAt(x, z) ?? -9) - height(x + (x - p.x - p.dx * f) * 0.15, z + (z - p.z - p.dz * f) * 0.15) > 0.2) round({ x, z }, 0.2)
  }
  const near = (x: number, z: number) => cells.get(cellOf(x, z)) ?? none

  /** How deep a spot is inside something, and the shortest way out in `out`. */
  const out = { x: 0, z: 0 }, at = { /** Down in the water, under the long bridges. */ low: false }
  function depth(t: Thing, x: number, z: number, room: number) {
    if (t.rail && at.low) return 0
    const dx = x - t.x, dz = z - t.z, far = t.r + room, d2 = dx * dx + dz * dz
    if (d2 >= far * far || (t.junk >= 0 && cleared.has(t.junk))) return 0
    if (!t.w) { const d = Math.sqrt(d2) || 0.001; out.x = dx / d; out.z = dz / d; return far - d }
    const cs = Math.cos(t.turn), sn = Math.sin(t.turn), a = dx * cs - dz * sn, b = dx * sn + dz * cs, ea = t.w + room - Math.abs(a), eb = t.d + room - Math.abs(b)
    if (ea <= 0 || eb <= 0) return 0
    if (ea < eb) { const s = a < 0 ? -1 : 1; out.x = s * cs; out.z = -s * sn; return ea }
    const s = b < 0 ? -1 : 1; out.x = s * sn; out.z = s * cs
    return eb
  }
  /** Nobody but you uses the ramps of the piers. */
  const pier = (x: number, z: number, room: number, swims: Swims) => swims !== 'sea' && shore(x, z) < 6 && touches(x, z, room)
  const wet = (x: number, z: number, sea = false) => sea && shore(x, z) < 2.5 ? false : (shore(x, z) < 1 || brook(x, z) < 1.95) && deckAt(x, z) === undefined
  /** Can someone this wide stand here? `swims` for those at home in the water. */
  function free(x: number, z: number, room: number, swims: Swims = false) {
    for (const t of near(x, z)) if (depth(t, x, z, room) > 0.001) return false
    return !pier(x, z, room, swims) && (swims === true || !wet(x, z, swims === 'sea'))
  }
  /** Moves a spot out of anything solid it has got into. True if it had to. */
  function clear(w: Spot, room: number) {
    let moved = false
    for (let k = 0; k < 6; k++) {
      let hit = false
      for (const t of near(w.x, w.z)) { const e = depth(t, w.x, w.z, room); if (e > 0) { w.x += out.x * (e + 0.002); w.z += out.z * (e + 0.002); hit = moved = true } }
      if (!hit) break
    }
    return moved
  }
  const to = { x: 0, z: 0 }
  /** Takes a step, sliding along walls. Nobody ever ends up inside anything, nor jumps out of it. True if they moved. */
  function move(w: Spot, dx: number, dz: number, room: number, swims: Swims = false) {
    const by = Math.hypot(dx, dz)
    to.x = w.x + dx; to.z = w.z + dz
    if (clear(to, room) && Math.hypot(to.x - w.x, to.z - w.z) > by * 1.05 + 0.002) return false
    if (!free(to.x, to.z, room, swims)) return false
    w.x = to.x; w.z = to.z
    return true
  }
  /** Bends a heading (a unit vector) around whatever stands in its way. */
  function steer(at: Spot, h: Spot, room: number, ahead: number) {
    let push = 0
    for (const t of near(at.x + h.x, at.z + h.z)) {
      const dx = t.x - at.x, dz = t.z - at.z, f = dx * h.x + dz * h.z, side = dz * h.x - dx * h.z, wide = (t.w ? Math.min(t.r, Math.min(t.w, t.d) + 0.4) : t.r) + room + 0.12
      if (f < 0 || f > wide + ahead || Math.abs(side) > wide || (t.junk >= 0 && cleared.has(t.junk))) continue
      push -= (side < 0 ? -1 : 1) * (1 - (Math.abs(side) / wide) * 0.6) * (1 - f / (wide + ahead)) * 2.4
    }
    if (push) bend(h, push)
  }
  return { free, clear, move, steer, at }
}
/** Turns a unit vector towards its left by `push`. */
export function bend(h: Spot, push: number) {
  const x = h.x - h.z * push, z = h.z + h.x * push, l = Math.hypot(x, z)
  h.x = x / l; h.z = z / l
}
