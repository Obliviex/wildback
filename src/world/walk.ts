// Finding a way through the city: what is solid, how to walk around it, and where nobody can stand.
import { BENCHES } from './buildings.ts'
import { clamp, coast, height, mix, streamX } from './globe.ts'
import { CHURCH, FACTORY, HOUSES, JUNK, LIGHTHOUSE, OBSTACLES, PLAZA, ROADS, RUIN, TOWERS, roadDistance, type Spot } from './layout.ts'
import { TREES } from './plants.ts'

type Thing = Spot & { r: number; w: number; d: number; turn: number; junk: number }
let cleared: ReadonlySet<number> = new Set()
/** Junk in this set has been taken away, so the ground under it is free again. */
export const setCleared = (ids: ReadonlySet<number>) => { cleared = ids }

const CELL = 4, REACH = 1.8, cellOf = (x: number, z: number) => (Math.floor(x / CELL) + 60) * 128 + Math.floor(z / CELL) + 60, none: Thing[] = []

/** Everything solid in the city. Call it once the town, streets and plants stand. */
/** The bridges of this city, laid where buildings.ts builds them: the middle, the way along, and the height of the boards. */
const bridges: { x: number; z: number; ux: number; uz: number; top: number }[] = []
function findBridges() {
  bridges.length = 0
  for (const road of ROADS) for (let i = 1; i < road.length; i++) {
    const a = road[i - 1], b = road[i], long = Math.hypot(b.x - a.x, b.z - a.z)
    for (let t = 0; t <= 1; t += 0.01) {
      const x = mix(a.x, b.x, t), z = mix(a.z, b.z, t)
      if (Math.abs(x - streamX(z)) > Math.abs(b.x - a.x) * 0.006 + 0.03) continue
      bridges.push({ x, z, ux: (b.x - a.x) / long, uz: (b.z - a.z) / long, top: height(x - 6, z) + 0.17 })
      break
    }
  }
}
/** How high feet are at a spot: the land, or the boards of a bridge, with a short slope up at each end. Good once obstacles() has been called for the city. */
export function ground(x: number, z: number) {
  let h = Math.max(0, height(x, z))
  for (const b of bridges) {
    const dx = x - b.x, dz = z - b.z, along = Math.abs(dx * b.ux + dz * b.uz)
    if (along < 5.4 && Math.abs(dz * b.ux - dx * b.uz) < 1.75) h = Math.max(h, mix(b.top, h, clamp((along - 4.5) / 0.9)))
  }
  return h
}

export function obstacles() {
  findBridges()
  const cells = new Map<number, Thing[]>()
  const add = (t: Thing) => { const n = Math.ceil((t.r + REACH) / CELL); for (let i = -n; i <= n; i++) for (let j = -n; j <= n; j++) { const k = cellOf(t.x + i * CELL, t.z + j * CELL), l = cells.get(k); if (l) l.push(t); else cells.set(k, [t]) } }
  const round = (o: Spot, r: number, junk = -1) => add({ x: o.x, z: o.z, r, w: 0, d: 0, turn: 0, junk })
  for (const h of HOUSES) add({ x: h.x, z: h.z, r: Math.hypot(h.w, h.d) / 2, w: h.w / 2, d: h.d / 2, turn: h.turn, junk: -1 })
  // the streets stay open, however close a big building stands
  for (const [o, r] of [...TOWERS.map((t) => [t, t.r] as const), [FACTORY, 7.5], [CHURCH, 5], [RUIN, 6], [LIGHTHOUSE, 2.8]] as const) round(o, Math.max(o === LIGHTHOUSE ? 1.8 : 1, Math.min(r, roadDistance(o.x, o.z) - 0.7)))
  round(PLAZA, 2.6)
  for (const t of TREES) round(t, 0.35)
  for (const b of BENCHES) add({ x: b.x, z: b.z, r: 0.92, w: 0.87, d: 0.33, turn: b.turn, junk: -1 })
  for (const o of OBSTACLES) round(o, o.r)
  for (const j of JUNK) round(j, 0.8 * j.size, j.id)
  const near = (x: number, z: number) => cells.get(cellOf(x, z)) ?? none

  /** How deep a spot is inside something, and the shortest way out in `out`. */
  const out = { x: 0, z: 0 }
  function depth(t: Thing, x: number, z: number, room: number) {
    const dx = x - t.x, dz = z - t.z, far = t.r + room, d2 = dx * dx + dz * dz
    if (d2 >= far * far || (t.junk >= 0 && cleared.has(t.junk))) return 0
    if (!t.w) { const d = Math.sqrt(d2) || 0.001; out.x = dx / d; out.z = dz / d; return far - d }
    const cs = Math.cos(t.turn), sn = Math.sin(t.turn), a = dx * cs - dz * sn, b = dx * sn + dz * cs, ea = t.w + room - Math.abs(a), eb = t.d + room - Math.abs(b)
    if (ea <= 0 || eb <= 0) return 0
    if (ea < eb) { const s = a < 0 ? -1 : 1; out.x = s * cs; out.z = -s * sn; return ea }
    const s = b < 0 ? -1 : 1; out.x = s * sn; out.z = s * cs
    return eb
  }
  const wet = (x: number, z: number) => coast(x) - z < 1 || (Math.abs(x - streamX(z)) < 1.95 && roadDistance(x, z) > 1.9)
  /** Can someone this wide stand here? `swims` for those at home in the water. */
  function free(x: number, z: number, room: number, swims = false) {
    for (const t of near(x, z)) if (depth(t, x, z, room) > 0.001) return false
    return swims || !wet(x, z)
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
  function move(w: Spot, dx: number, dz: number, room: number, swims = false) {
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
  return { free, clear, move, steer }
}
/** Turns a unit vector towards its left by `push`. */
export function bend(h: Spot, push: number) {
  const x = h.x - h.z * push, z = h.z + h.x * push, l = Math.hypot(x, z)
  h.x = x / l; h.z = z / l
}
