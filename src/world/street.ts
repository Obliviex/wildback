// Everyday things along the streets: lamps, telephone wires, stone walls, fences, cafe tables, bicycles, pots and boats on the sand.
import { LAMPS } from './lamps.ts'
import { ballSpots, LOOSE } from './loose.ts'
import type { Spot } from './layout.ts'
import { Group, Matrix4, Mesh, Vector3 } from 'three'
import { brook, height, rng, shore, stand } from './globe.ts'
import { makeMarket } from './market.ts'
import { BEDS, BENCHES } from './buildings.ts'
import { material, uniforms } from './heal.ts'
import { BINS, claim, GIFT, HOUSES, JUNK, LIGHTHOUSE, STANDS, type Stand, OBSTACLES, PLAZA, ROADS, blocked, nearPier, roadDistance, beachAt, promenade } from './layout.ts'
import { plan } from './plan.ts'
import { Shape, type V3 } from './shape.ts'

const IRON = '#3d4a48', WOOD = '#a98660', PALE = '#cbb591', CLAY = ['#b5694a', '#a85c42', '#c07c5a'], CREAM = '#e9dfc9'

/** Big things are always drawn. Small ones are kept in small blocks that only appear when you are close to them. */
export function makeStreets() {
  LAMPS.length = LOOSE.length = 0
  const group = new Group(), big = new Shape(true), fine = new Shape(true), rand = rng(515), stone = ['#c9b49a', '#bda58b', '#d6c3a8']
  const at = (x: number, z: number, turn: number, lift = 0) => { stand(x, z, height(x, z) + lift, turn, 1, 1, 1, big.base); fine.base.copy(big.base); big.seed = fine.seed = Math.floor(rand() * 40) * 1.7 }
  const solid = (x: number, z: number, r: number) => OBSTACLES.push({ x, z, r })
  const loose = (x: number, z: number, r: number, put: (s: Spot) => void) => { const s = { x, z, r, loose: true }; OBSTACLES.push(s); put(s) }
  const free = (x: number, z: number, r: number) => !blocked(x, z, r - 0.4) && !OBSTACLES.some((o) => Math.hypot(o.x - x, o.z - z) < o.r + r) && brook(x, z) > 3 + r && Math.hypot(x - GIFT.x, z - GIFT.z) > 4.5
  const pick = <T,>(a: readonly T[]) => a[Math.floor(rand() * a.length) % a.length]

  // ---- Small things, each drawn around the spot it stands on ----
  const pot = (dx = 0, dz = 0, size = 1) => { fine.as('plain').tube(pick(CLAY), [dx, 0.17 * size, dz], 0.13 * size, 0.34 * size, 0.2 * size, 12).tube('#8f4d37', [dx, 0.33 * size, dz], 0.215 * size, 0.05 * size, 0.215 * size, 12).tube('#5a4636', [dx, 0.345 * size, dz], 0.18 * size, 0.03, 0.18 * size, 10) }
  const lamp = (x: number, z: number) => {
    LAMPS.push({ x, z, h: 2.58 })
    big.as('plain').tube(IRON, [0, 0.18, 0], 0.1, 0.36, 0.075, 8).tube(IRON, [0, 1.3, 0], 0.042, 2.2, 0.032, 7)
    fine.as('plain').tube(IRON, [0, 0.4, 0], 0.075, 0.06, 0.075, 8).tube(IRON, [0, 1.9, 0], 0.055, 0.05, 0.055, 8).box(IRON, [0, 2.1, 0], [0.42, 0.025, 0.025]).tube(IRON, [0, 2.38, 0], 0.07, 0.05, 0.11, 6).cone(IRON, [0, 2.83, 0], 0.17, 0.14, 6).ball(IRON, [0, 2.92, 0], [0.03, 0.04, 0.03])
    big.tube('#f3e6bd', [0, 2.58, 0], 0.085, 0.36, 0.125, 6)
    for (let i = 0; i < 6; i++) { const a = (i / 6) * 6.283; fine.box(IRON, [Math.cos(a) * 0.115, 2.58, Math.sin(a) * 0.115], [0.014, 0.38, 0.014]) }
  }
  const bicycle = () => {
    const c = pick(['#7c3f35', '#3f6a70', '#55603f', '#c09a4a'])
    for (const x of [-0.42, 0.42]) { fine.ring('#33302e', [x, 0.27, 0], 0.25, 0.018, [0, 0, 0], 4, 20); for (let i = 0; i < 4; i++) fine.box('#9a958c', [x, 0.27, 0], [0.49, 0.008, 0.008], [0, 0, i * 0.785]) }
    fine.as('plain').box(c, [-0.04, 0.56, 0], [0.5, 0.03, 0.03]).box(c, [-0.17, 0.42, 0], [0.03, 0.36, 0.03], [0, 0, 0.35]).box(c, [0.1, 0.42, 0], [0.42, 0.03, 0.03], [0, 0, 0.85]).box(c, [-0.27, 0.29, 0], [0.32, 0.025, 0.025]).box(c, [0.33, 0.48, 0], [0.03, 0.46, 0.03], [0, 0, 0.35]).box('#4a3a30', [-0.24, 0.66, 0], [0.2, 0.04, 0.1]).box('#4a4643', [0.25, 0.72, 0], [0.03, 0.03, 0.42])
    fine.as('wood').box(WOOD, [0.45, 0.62, 0], [0.2, 0.15, 0.24])
  }
  /** Two open cans; their lids move, so bins.ts makes those. */
  const bins = () => { for (const [x, c] of [[-0.3, '#5f7a55'], [0.3, '#b59a4c']] as const) {
    fine.as('plain')
    for (const k of [-1, 1]) fine.box(c, [x, 0.42, 0.215 * k], [0.42, 0.78, 0.03]).box(c, [x + 0.195 * k, 0.42, 0], [0.03, 0.78, 0.4]).box('#2c302a', [x, 0.43, 0.197 * k], [0.36, 0.74, 0.006]).box('#2c302a', [x + 0.177 * k, 0.43, 0], [0.006, 0.74, 0.39]).box('#4a4f47', [x, 0.8, 0.222 * k], [0.46, 0.035, 0.035]).box('#4a4f47', [x + 0.212 * k, 0.8, 0], [0.035, 0.035, 0.42]).tube('#33302e', [x + 0.16 * k, 0.06, -0.2], 0.06, 0.05, 0.06, 8, [0, 0, 1.571])
    fine.box('#1c1f1b', [x, 0.2, 0], [0.38, 0.02, 0.42]).ball('#3a3d3f', [x - 0.07, 0.21, 0.06], [0.11, 0.06, 0.1]).ball('#4d4a42', [x + 0.08, 0.2, -0.07], [0.1, 0.06, 0.11]).box('#ece5d4', [x, 0.5, 0.235], [0.18, 0.18, 0.01])
  } }
  const sign = () => { big.as('wood').tube(WOOD, [0, 0.75, 0], 0.045, 1.6, 0.04, 6); for (const [y, t, w] of [[1.35, 0.25, 0.8], [1.12, -2.2, 0.66]] as const) fine.as('wood').box(PALE, [Math.cos(t) * w * 0.34, y, -Math.sin(t) * w * 0.34], [w, 0.17, 0.035], [0, t, 0]).box('#6b5a48', [Math.cos(t) * w * 0.34, y, -Math.sin(t) * w * 0.34], [w * 0.6, 0.03, 0.045], [0, t, 0]) }
  const table = (cover: boolean) => {
    fine.as('wood').tube(PALE, [0, 0.52, 0], 0.36, 0.035, 0.36, 16).as('plain').tube(IRON, [0, 0.26, 0], 0.03, 0.52, 0.03, 6).tube(IRON, [0, 0.03, 0], 0.2, 0.03, 0.17, 10).tube('#ece3d0', [0.12, 0.56, 0.05], 0.03, 0.05, 0.035, 8).tube('#7d9a90', [-0.1, 0.59, -0.06], 0.035, 0.11, 0.025, 8)
    const seats = 2 + Math.floor(rand() * 2), turn = rand() * 6
    for (let i = 0; i < seats; i++) { const a = turn + (i / seats) * 6.283, c = Math.cos(a), n = Math.sin(a), p = (out: number, side: number, y: number): V3 => [c * out - n * side, y, n * out + c * side]
      fine.as('wood').box(PALE, p(0.6, 0, 0.33), [0.29, 0.03, 0.29], [0, -a, 0]); for (const y of [0.52, 0.64]) fine.box(PALE, p(0.75, 0, y), [0.02, 0.06, 0.29], [0, -a, 0])
      fine.as('plain'); for (const [o, s2] of [[0.48, 0.12], [0.48, -0.12], [0.73, 0.12], [0.73, -0.12]]) fine.box(IRON, p(o, s2, o > 0.6 ? 0.35 : 0.165), [0.02, o > 0.6 ? 0.7 : 0.33, 0.02]) }
    if (cover) { const c = pick(['#d9ccae', '#b8694f', '#6f938c']); big.as('plain').tube(PALE, [0, 0.95, 0], 0.022, 1.9, 0.02, 6).cone(c, [0, 1.86, 0], 0.98, 0.34, 8); for (let i = 0; i < 8; i++) { const a = ((i + 0.5) / 8) * 6.283; fine.box(CREAM, [Math.cos(a) * 0.9, 1.65, Math.sin(a) * 0.9], [0.02, 0.09, 0.7], [0, -a, 0]) } }
  }

  // ---- A cafe around the square ----
  for (let i = 0, n = 0; i < 40 && n < 5; i++) {
    const a = i * 2.399 + 0.6, r = 4.5 + (i % 3) * 0.55, x = PLAZA.x + Math.cos(a) * r, z = PLAZA.z + Math.sin(a) * r
    if (!free(x, z, 0.95) || roadDistance(x, z) < 1.7) continue
    at(x, z, 0); table(n % 2 === 0); solid(x, z, 0.85); n++
  }

  // ---- Lanterns along the promenade, in the gaps between the benches ----
  for (const { x, z, odd } of promenade()) {
    if (odd || (plan.kind !== 'bay' && (roadDistance(x, z) < 1.7 || !free(x, z, 0.3))) || brook(x, z) < 5 || Math.hypot(x - GIFT.x, z - GIFT.z) < 4.5) continue
    at(x, z, 0); lamp(x, z); solid(x, z, 0.2)
  }

  // ---- A few market stalls close to the square, a food cart, and a hut on the beach ----
  market()
  // ---- Along every street ----
  const poles: Vector3[][] = []
  for (const [n, road] of ROADS.entries()) {
    const line: Vector3[] = []; let since = 7, light = 3, run = 0, wallSide = 1
    for (let i = 1; i < road.length; i++) {
      const a = road[i - 1], b = road[i], len = Math.hypot(b.x - a.x, b.z - a.z), dx = (b.x - a.x) / len, dz = (b.z - a.z) / len, face = Math.atan2(-dz, dx)
      for (let s = 0.7; s < len; s += 1.4) for (const side of [1, -1]) {
        const x = a.x + dx * s - dz * side * 1.95, z = a.z + dz * s + dx * side * 1.95
        if (side === 1) { since += 1.4; light += 1.4 }
        if (shore(x, z) < plan.edge - 2.9 || Math.hypot(x, z) > 90 || Math.hypot(x - PLAZA.x, z - PLAZA.z) < PLAZA.r + 0.9 || roadDistance(x, z) < 1.8 || !free(x, z, 0.35)) { if (side === wallSide) run = 0; continue }
        const old = Math.hypot(x - PLAZA.x, z - PLAZA.z) < 52
        if (n && since > 11.5 && side === (n % 2 ? 1 : -1)) { // telephone poles, with the wires hung between them
          at(x, z, face, -0.2)
          big.as('wood').tube('#8f7a63', [0, 2.6, 0], 0.085, 5.4, 0.06, 7).box('#8f7a63', [0, 4.9, 0], [0.07, 0.07, 1.1]).box('#8f7a63', [0, 4.55, 0], [0.06, 0.06, 0.8])
          for (const k of [-0.48, 0.48]) fine.as('plain').tube('#dfe5de', [0, 4.99, k], 0.03, 0.1, 0.04, 6)
          solid(x, z, 0.2); line.push(new Vector3(0, 5, 0).applyMatrix4(big.base)); since = 0; continue
        }
        if (old && light > 8.4 && side === (n % 2 ? -1 : 1)) { at(x, z, face); lamp(x, z); solid(x, z, 0.2); light = 0; continue }
        const v = rand()
        if (n && !old && side === wallSide && (run > 0 || v < 0.12)) { // dry stone walls and rail fences beside the country lanes
          if (run <= 0) { run = 6 + Math.floor(rand() * 8); wallSide = side }
          run--
          at(x, z, face, -0.15)
          if (Math.floor(n + plan.city) % 2) { const h = 0.62 + rand() * 0.16; big.as('stone').box(pick(stone), [0, h / 2, 0], [1.46, h, 0.36]); for (let k = 0; k < 4; k++) fine.as('plain').box(pick(stone), [-0.54 + k * 0.36, h + 0.05, (rand() - 0.5) * 0.05], [0.33, 0.13 + rand() * 0.05, 0.4], [0, (rand() - 0.5) * 0.2, (rand() - 0.5) * 0.12]) }
          else { big.as('wood').tube(WOOD, [-0.7, 0.42, 0], 0.05, 1, 0.045, 6); for (const y of [0.45, 0.78]) big.box(WOOD, [0, y, 0.04], [1.5, 0.085, 0.045], [0, 0, (rand() - 0.5) * 0.04]) }
          solid(x - dx * 0.4, z - dz * 0.4, 0.3); solid(x + dx * 0.4, z + dz * 0.4, 0.3); continue
        }
        if (v > (old ? 0.3 : 0.07)) continue
        at(x, z, face + (side > 0 ? Math.PI : 0) + (rand() - 0.5) * 0.3)
        const w = rand()
        if (w < 0.4) { const many = 1 + Math.floor(rand() * 3); for (let k = 0; k < many; k++) { const px = (k - (many - 1) / 2) * 0.46, size = 0.8 + rand() * 0.6, p = new Vector3(px, 0, 0).applyMatrix4(big.base); pot(px, 0, size); BEDS.push({ x: x + (p.x - x), z: z + (p.z - z), h: height(x, z) + 0.33 * size, size: 0.26 * size, kind: rand() < 0.5 ? 'flowers' : 'bush', start: 0.25 + rand() * 0.35 }) } solid(x, z, 0.28 + many * 0.16) }
        else if (w < 0.55) { bicycle(); solid(x, z, 0.5) } else if (w < 0.68) { const t = rand() * 6, c = Math.cos(t), n = Math.sin(t); for (const [k, h, by] of [[-0.24, 0, 0.1], [0.24, 0, -0.2], [0.02, 0.305, 0.35]]) loose(x + c * k, z + n * k, 0.24, (s) => LOOSE.push({ kind: 'crate', x: s.x, z: s.z, h, turn: -t + by, tint: rand(), spot: s })) } else if (w < 0.78) { bins(); solid(x, z, 0.5); BINS.push({ x, z, base: big.base.clone() }) } else if (w < 0.9) { loose(x, z, 0.3, (s) => LOOSE.push({ kind: 'barrel', x, z, h: 0, turn: rand() * 6, tint: rand(), spot: s })) } else { sign(); solid(x, z, 0.15) }
      }
    }
    if (line.length > 1) poles.push(line)
  }
  for (const o of ballSpots(plan.city, (x, z) => free(x, z, 0.5) && height(x, z) > 0.2 && roadDistance(x, z) > 1 && roadDistance(x, z) < 9)) loose(o.x, o.z, 0.2, (s) => LOOSE.push({ kind: 'ball', ...o, h: 0, turn: rand() * 6, tint: 1, spot: s }))
  // wires sag between the poles, and the odd one runs down to a house
  const wire = (p: Vector3, q: Vector3, sag: number) => {
    const up = new Vector3(), dir = new Vector3(), steps = 9, m = new Matrix4(), on = (t: number) => { const v = p.clone().lerp(q, t); return v.addScaledVector(up.copy(v).setY(v.y + 680).normalize(), -sag * 4 * t * (1 - t)) }
    big.as('plain')
    for (let i = 0; i < steps; i++) { const a = on(i / steps), b = on((i + 1) / steps); dir.copy(b).sub(a); const len = dir.length(); m.lookAt(b, a, up).setPosition(a.add(b).multiplyScalar(0.5)); big.base.copy(m); big.box('#4b453f', [0, 0, 0], [0.013, 0.013, len]) }
  }
  for (const line of poles) for (let i = 1; i < line.length; i++) {
    const a = line[i - 1], b = line[i], across = new Vector3(b.z - a.z, 0, a.x - b.x).normalize().multiplyScalar(0.48), d = a.distanceTo(b)
    if (d > 34) continue
    for (const k of [-1, 1]) wire(a.clone().addScaledVector(across, k), b.clone().addScaledVector(across, k), 0.25 + d * 0.022)
    const home = HOUSES.map((o) => ({ o, d: Math.hypot(o.x - b.x, o.z - b.z) })).sort((u, v) => u.d - v.d)[0]
    if (home && home.d < 9) { const h = height(home.o.x, home.o.z) + home.o.floors * 2.35 - 0.1, e = new Matrix4(); wire(b, new Vector3().setFromMatrixPosition(stand(home.o.x + Math.sign(b.x - home.o.x) * 1.6, home.o.z + Math.sign(b.z - home.o.z) * 1.6, h, 0, 1, 1, 1, e)), 0.35) }
  }

  // ---- Fishing boats pulled up on the sand, with nets and pots ----
  for (let i = 0, n = 0; i < 80 && n < 5; i++) {
    const spot = plan.kind === 'oasis' ? null : beachAt(rand(), plan.kind === 'bay' ? 3.4 + rand() * 2.4 : 1.6 + plan.beach * 0.3 * rand(), -62, 62)
    if (!spot) break
    const { x, z } = spot
    if (nearPier(x, 4.5) || brook(x, z) < 8 || Math.abs(x - GIFT.x) < 7 || Math.hypot(x - LIGHTHOUSE.x, z - LIGHTHOUSE.z) < 12 || !free(x, z, 1.6)) continue
    at(x, z, rand() * 6.3, 0.02); boat(pick(['#4f7f8c', '#a5523f', '#c9a352', '#5f7a55'])); solid(x, z, 1.1); n++
  }
  // ---- More trash cans, so there is always one a short walk away ----
  for (const road of ROADS) for (let i = 1; i < road.length; i++) {
    const a = road[i - 1], b = road[i], len = Math.hypot(b.x - a.x, b.z - a.z), dx = (b.x - a.x) / len, dz = (b.z - a.z) / len
    for (let s = 0.4; s < len; s += 0.8) for (const side of [1, -1]) {
      const x = a.x + dx * s - dz * side * 1.95, z = a.z + dz * s + dx * side * 1.95
      if (shore(x, z) < plan.edge - 3.3 || Math.hypot(x, z) > 90 || Math.hypot(x - PLAZA.x, z - PLAZA.z) < 4.6 || BINS.some((o) => Math.hypot(o.x - x, o.z - z) < 20) || roadDistance(x, z) < 1.7 || !free(x, z, 0.5)) continue
      at(x, z, Math.atan2(-dz, dx) + (side > 0 ? Math.PI : 0)); bins(); solid(x, z, 0.5); BINS.push({ x, z, base: big.base.clone() })
    }
  }
  function market() {
    const r = rng(plan.city * 31 + 77), deep = { hut: 1.15 } as Record<string, number>, half = { hut: 1.35, cart: 0.8 } as Record<string, number>
    /** Whether it can stand here: level ground, nothing in the way, no front door behind it, and room for whoever looks after it. */
    const fits = (kind: Stand['kind'], x: number, z: number, turn: number) => {
      const c = Math.cos(turn), s = Math.sin(turn), w = half[kind] ?? 1.15, d = deep[kind] ?? 0.5, at = (a: number, b: number) => ({ x: x + a * c + b * s, z: z - a * s + b * c }), spots = [[0, 0], [-w, -d], [w, -d], [-w, d], [w, d], [0, d]].map(([a, b]) => at(a, b)), hs = spots.map((p) => height(p.x, p.z)), keeper = at(0, -d - 0.5), front = [at(-0.5, d + 0.75), at(0.5, d + 0.75)]
      if (Math.min(...hs) < 0.25 || Math.max(...hs) - Math.min(...hs) > (kind === 'hut' ? 0.45 : 0.24)) return null
      if (!spots.every((p) => free(p.x, p.z, 0.4) && shore(p.x, p.z) > (kind === 'hut' ? 3.5 : 2)) || (kind !== 'hut' && !free(keeper.x, keeper.z, 0.3)) || !front.every((p) => free(p.x, p.z, 0.25))) return null
      if (JUNK.some((j) => Math.hypot(j.x - x, j.z - z) < w + 0.4 + j.size * 0.8) || BENCHES.some((b) => Math.hypot(b.x - x, b.z - z) < w + 1.5) || STANDS.some((o) => Math.hypot(o.x - x, o.z - z) < 4.2)) return null
      if (HOUSES.some((h) => Math.hypot(h.x + Math.sin(h.turn) * (h.d / 2 + 1) - x, h.z + Math.cos(h.turn) * (h.d / 2 + 1) - z) < w + 0.9)) return null
      return { h: Math.max(...hs) - (kind === 'hut' ? 0.12 : 0.03) }
    }
    const put = (kind: Stand['kind'], x: number, z: number, turn: number) => {
      const ok = fits(kind, x, z, turn); if (!ok) return false
      STANDS.push({ kind, x, z, turn, h: ok.h, seed: Math.floor(r() * 1e6) }); claim(x, z, kind === 'hut' ? 3.3 : 1.5)
      const c = Math.cos(turn), s = Math.sin(turn), ring = (a: number, b: number, q: number) => solid(x + a * c + b * s, z - a * s + b * c, q)
      if (kind === 'hut') { for (const a of [-0.75, 0, 0.75]) for (const b of [-0.5, 0.5]) ring(a, b, 0.66); for (const b of [-0.8, -0.3, 0.3, 0.8]) ring(-2.05, b, 0.3); ring(-0.8, 1.45, 0.42); ring(1.45, 1.35, 0.22) }
      else if (kind === 'cart') { for (const a of [-0.45, 0, 0.45]) ring(a, 0, 0.5); ring(-1.15, 0, 0.36); ring(1.12, 0.3, 0.2) }
      else { for (const a of [-0.85, -0.3, 0.3, 0.85]) ring(a, 0.05, 0.55); for (const a of [-0.92, 0.95]) ring(a, 0.84, 0.24); ring(1.51, 0.6, 0.22) }
      return true
    }
    // both sides of the streets that lead to the square, the closest spots first
    const spots: { x: number; z: number; turn: number; d: number }[] = []
    for (const road of ROADS) for (let i = 1; i < road.length; i++) {
      const a = road[i - 1], b = road[i], len = Math.hypot(b.x - a.x, b.z - a.z), dx = (b.x - a.x) / len, dz = (b.z - a.z) / len
      for (let s = 0.5; s < len; s += 0.9) for (const side of [1, -1]) for (const out of [2.5, 3]) { const x = a.x + dx * s - dz * side * out, z = a.z + dz * s + dx * side * out, d = Math.hypot(x - PLAZA.x, z - PLAZA.z); if (d > PLAZA.r + 1.4 && d < 46 && roadDistance(x, z) > out - 0.2) spots.push({ x, z, turn: Math.atan2(dz * side, -dx * side), d: d + r() * 7 }) }
    }
    spots.sort((a, b) => a.d - b.d)
    const kinds: Stand['kind'][] = ['cart', 'fruit', 'flowers', 'bread', 'jars']; if (plan.wet) kinds.splice(2, 0, 'fish')
    const first = kinds.splice(0, 2), rest = kinds.sort(() => r() - 0.5).slice(0, 3)
    for (const kind of [...first, ...rest]) spots.some((p) => put(kind, p.x, p.z, p.turn))
    // the hut looks out over the water, behind the boats on the sand
    if (plan.wet && plan.kind !== 'oasis') for (let i = 0; i < 400; i++) {
      const p = beachAt(r(), (plan.kind === 'bay' ? 6.5 : 4.2) + r() * 4, -66, 66); if (!p) break
      const e = 1.5, gx = shore(p.x + e, p.z) - shore(p.x - e, p.z), gz = shore(p.x, p.z + e) - shore(p.x, p.z - e)
      if (nearPier(p.x, 5) || Math.hypot(p.x - LIGHTHOUSE.x, p.z - LIGHTHOUSE.z) < 12 || roadDistance(p.x, p.z) < 3.6) continue
      if (put('hut', p.x, p.z, Math.atan2(-gx, -gz))) break
    }
    group.add(makeMarket(STANDS))
  }
  function boat(c: string) {
    const ribs = 9, half = (t: number) => 0.52 * Math.sin(Math.PI * Math.min(1, t * 0.86 + 0.14)) ** 0.75
    for (let i = 0; i < ribs; i++) for (const side of [-1, 1]) { const t0 = i / ribs, t1 = (i + 1) / ribs, w = (half(t0) + half(t1)) / 2, len = 3 / ribs, z = -1.5 + (t0 + t1) * 1.5, turn = Math.atan2((half(t1) - half(t0)) * side, len), rise = 0.1 * (2 * (t0 + t1) / 2 - 1) ** 2
      big.as('wood').box(c, [side * w, 0.36 + rise, z], [0.05, 0.34, len * 1.06], [0, turn, side * -0.22]).box('#d9ccb0', [side * (w - 0.1), 0.13 + rise, z], [0.05, 0.26, len * 1.06], [0, turn, side * -0.8]); fine.as('wood').box(PALE, [side * (w + 0.03), 0.545 + rise, z], [0.09, 0.045, len * 1.08], [0, turn, 0]) }
    big.box(WOOD, [0, 0.08, 0], [0.5, 0.06, 2.5]).box(c, [0, 0.36, 1.47], [0.42, 0.42, 0.05])
    for (const z of [-0.6, 0.35, 1]) fine.box(PALE, [0, 0.42, z], [0.92, 0.04, 0.2])
    fine.box(WOOD, [0.2, 0.5, 0.1], [0.045, 0.045, 2.3], [0.05, 0.12, 0]).box(WOOD, [-0.16, 0.5, 0], [0.045, 0.045, 2.3], [0.05, -0.08, 0]).as('plain')
    for (let i = 0; i < 7; i++) fine.ball(i % 3 ? '#7f8f86' : '#c98a52', [1 + Math.sin(i * 2.4) * 0.28, 0.06, -0.4 + Math.cos(i * 1.7) * 0.34], [0.2, 0.08, 0.16])
  }

  // ---- Join it all up ----
  const small: { m: Mesh; at: Vector3 }[] = [], join = (s: Shape, size: number, tiny: boolean) => {
    const blocks = new Map<string, Shape>(), c = new Vector3()
    for (const p of s.parts) { p.computeBoundingBox(); p.boundingBox!.getCenter(c); const k = `${Math.floor(c.x / size)},${Math.floor(c.z / size)}`; if (!blocks.has(k)) blocks.set(k, new Shape(true)); blocks.get(k)!.parts.push(p) }
    for (const b of blocks.values()) { const m = new Mesh(b.build(), mat); m.castShadow = !tiny; m.receiveShadow = true; group.add(m); if (tiny) small.push({ m, at: m.geometry.boundingSphere!.center }) }
  }
  const mat = material({ skin: true })
  join(big, 64, false); join(fine, 28, true)
  return { group, near(eye: Vector3) { for (const o of small) o.m.visible = o.at.distanceTo(eye) < 78 * uniforms.uReach.value } }
}
