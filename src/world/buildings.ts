// The town itself. Greenery is described as "beds": places on roofs, balconies and walls where plants will grow.
import { BufferAttribute, BufferGeometry, CylinderGeometry, Group, IcosahedronGeometry, Mesh } from 'three'
import { coast, height, rng, stand, streamX } from './globe.ts'
import { material } from './heal.ts'
import { CHURCH, FACTORY, HOUSES, LIGHTHOUSE, PIERS, PLAZA, RIG, ROADS, RUIN, TOWERS, TURBINES, blocked, GIFT, nearPier, roadDistance, type Spot } from './layout.ts'
import { plan } from './plan.ts'
import { Shape } from './shape.ts'

export type Bed = Spot & { h: number; size: number; kind: 'bush' | 'tree' | 'flowers' | 'ivy'; start: number }
export const BEDS: Bed[] = []
export const BENCHES: (Spot & { turn: number })[] = []
const pick = <T,>(a: T[], r: number) => a[Math.floor(r * a.length) % a.length]
const lowest = (x: number, z: number, r: number) => Math.min(height(x, z), height(x + r, z + r), height(x - r, z + r), height(x + r, z - r), height(x - r, z - r))
/** A point beside something that has been turned. */
const beside = (o: Spot, turn: number, dx: number, dz: number): Spot => ({ x: o.x + dx * Math.cos(turn) + dz * Math.sin(turn), z: o.z - dx * Math.sin(turn) + dz * Math.cos(turn) })

export function makeTown() {
  const s = new Shape(), group = new Group(), look = plan.look, { walls: WALLS, roofs: ROOFS, trim: TRIM } = look
  BEDS.length = BENCHES.length = 0
  for (const o of HOUSES) {
    const r = rng(o.seed), y = lowest(o.x, o.z, 2), H = o.floors * 2.35 + 0.3, w = o.w, d = o.d, wall = pick(WALLS, r()), trim = pick(TRIM, r())
    stand(o.x, o.z, y, o.turn, 1, 1, 1, s.base)
    s.box(wall, [0, H / 2 - 1, 0], [w, H + 2, d])
    s.box('#d8c3a0', [0, 0.1, 0], [w + 0.16, 0.5, d + 0.16])
    const flat = r() < look.flat
    if (flat) {
      s.box('#efe0c4', [0, H + 0.05, 0], [w + 0.3, 0.22, d + 0.3])
      for (const [px, pz, sx, sz] of [[0, d / 2, w + 0.3, 0.2], [0, -d / 2, w + 0.3, 0.2], [w / 2, 0, 0.2, d + 0.3], [-w / 2, 0, 0.2, d + 0.3]]) s.box(wall, [px, H + 0.35, pz], [sx, 0.6, sz])
      for (let i = 0; i < 5; i++) BEDS.push({ ...beside(o, o.turn, (r() - 0.5) * (w - 1.2), (r() - 0.5) * (d - 1.2)), h: y + H + 0.1, size: 0.5 + r() * 0.35, kind: i === 0 ? 'tree' : r() < 0.4 ? 'flowers' : 'bush', start: 0.45 + r() * 0.3 })
    } else {
      const rc = pick(ROOFS, r()), across = r() < 0.5
      if (across) { s.roof(rc, [0, H, 0], w + 0.7, 1.7, d + 0.9); s.roof(wall, [0, H - 0.02, 0], w, 1.45, d - 0.1) }
      else s.roof(rc, [0, H, 0], d + 0.7, 1.7, w + 0.9, [0, Math.PI / 2, 0])
      if (r() < 0.6) s.box(wall, [w * 0.25, H + 1.3, -0.5], [0.6, 1.5, 0.6]).box(rc, [w * 0.25, H + 2.1, -0.5], [0.8, 0.16, 0.8])
    }
    const f = d / 2, door = (r() - 0.5) * (w - 2.4)
    s.box('#fffaf0', [door, 1, f], [1.3, 2.1, 0.14]).box(trim, [door, 0.95, f + 0.05], [1, 1.9, 0.14]).ball('#ffe08f', [door + 0.32, 0.95, f + 0.14], [0.06, 0.06, 0.06])
    if (r() < 0.55) for (let i = 0; i < 5; i++) s.box(i % 2 ? '#fffaf0' : trim, [door - 0.8 + i * 0.4, 2.25, f + 0.5], [0.4, 0.08, 1.05], [0.35, 0, 0])
    for (let k = 0; k < o.floors; k++) for (const side of [1, -1]) for (const wx of [-w / 2 + 1, w / 2 - 1]) {
      if (k === 0 && side === 1 && Math.abs(wx - door) < 1.4) continue
      const wy = k * 2.35 + 1.45, z = side * f
      s.box('#fffaf0', [wx, wy, z], [0.95, 1.2, 0.1]).box('#5fa8bd', [wx, wy, z + side * 0.03], [0.74, 1, 0.1])
      s.box(trim, [wx - 0.68, wy, z + side * 0.03], [0.4, 1.15, 0.1]).box(trim, [wx + 0.68, wy, z + side * 0.03], [0.4, 1.15, 0.1])
      if (side === 1 && k > 0) {
        s.box('#c98a5a', [wx, wy - 0.72, z + 0.2], [1.1, 0.24, 0.32])
        BEDS.push({ ...beside(o, o.turn, wx, f + 0.22), h: y + wy - 0.62, size: 0.42, kind: 'flowers', start: 0.35 + r() * 0.3 })
      }
    }
    if (r() < 0.6) { // ivy climbing one side
      const sx = r() < 0.5 ? 1 : -1
      for (let i = 0; i < 6; i++) BEDS.push({ ...beside(o, o.turn, sx * (w / 2 + 0.05), (r() - 0.5) * (d - 1)), h: y + 0.1 + (i / 6) * H * 0.85, size: 0.4 + r() * 0.2, kind: 'ivy', start: 0.4 + i * 0.05 })
    }
  }

  // towers built as stacked gardens, and apartment blocks with a planted balcony for everyone
  for (const [n, t] of TOWERS.entries()) {
    const y = lowest(t.x, t.z, 3), r = rng(n + 300), slim = 0.38 / t.floors
    if (t.style === 'steps') { // a hill of terraces, each one a garden
      const turn = (r() - 0.5) * 0.6, tiers = Math.max(3, Math.ceil(t.floors / 2)), wall = look.tower[n % look.tower.length], trim = TRIM[n % TRIM.length]
      stand(t.x, t.z, y, turn, 1, 1, 1, s.base)
      for (let k = 0; k < tiers; k++) {
        const w = t.r * 1.75 * (1 - (k / tiers) * 0.62), fy = k * 4, dx = Math.sin(k * 1.3 + n) * t.r * 0.1
        s.box(wall, [dx, fy + (k ? 2 : 1), 0], [w, k ? 4 : 6, w]).box(look.ledge, [dx, fy + 4.05, 0], [w + 0.5, 0.3, w + 0.5])
        for (const side of [1, -1]) for (let i = 0; i < 3; i++) for (const up of [0.95, 2.75]) {
          const o = (i - 1) * w * 0.3
          s.box(look.glass[0], [dx + o, fy + up, side * (w / 2 + 0.01)], [w * 0.2, 1.1, 0.08]).box(look.glass[1], [dx + side * (w / 2 + 0.01), fy + up, o], [0.08, 1.1, w * 0.2])
        }
        s.box(trim, [dx, fy + 0.5, w / 2 + 0.3], [w * 0.4, 0.12, 0.7])
        for (let i = 0; i < 12; i++) { const a = (i / 12) * 6.283 + r() * 0.3, q = (w / 2 - 0.25) / Math.max(Math.abs(Math.cos(a)), Math.abs(Math.sin(a))); BEDS.push({ ...beside(t, turn, dx + Math.cos(a) * q, Math.sin(a) * q), h: y + fy + 4.2, size: 0.5 + r() * 0.45, kind: i % 4 === 0 ? 'tree' : i % 3 === 0 ? 'flowers' : 'bush', start: 0.42 + k * 0.05 + r() * 0.08 }) }
      }
      continue
    }
    if (t.style === 'slab') {
      const turn = (r() - 0.5) * 0.3, W = t.r * 1.7, D = t.r * 1.25, H = t.floors * 2.5, wall = look.tower[n % 4], trim = (plan.city ? [ROOFS[0], look.ledge, TRIM[0], ROOFS[1]] : ['#d9623f', '#fff6e6', '#2f8f8a', '#c9573d'])[n % 4]
      stand(t.x, t.z, y, turn, 1, 1, 1, s.base)
      s.box(wall, [0, H / 2 - 1, 0], [W, H + 2, D]).box('#e9dcc4', [0, H + 0.12, 0], [W + 0.4, 0.3, D + 0.4]).box(wall, [W * 0.2, H + 1, 0], [W * 0.3, 1.8, D * 0.45]).box(trim, [W * 0.2, H + 1.95, 0], [W * 0.34, 0.16, D * 0.52])
      for (let k = 0; k < t.floors; k++) for (const side of [1, -1]) {
        const fy = k * 2.5
        for (const cx of [-W * 0.27, W * 0.27]) {
          s.box('#4f8f9c', [cx, fy + 1.3, side * (D / 2 + 0.01)], [W * 0.34, 1.7, 0.08])
          if (!k) continue
          s.box('#fff6e8', [cx, fy + 0.3, side * (D / 2 + 0.5)], [W * 0.42, 0.16, 1.05]).box(trim, [cx, fy + 0.72, side * (D / 2 + 0.98)], [W * 0.42, 0.7, 0.08])
          if (r() < 0.75) BEDS.push({ ...beside(t, turn, cx + (r() - 0.5) * 1.6, side * (D / 2 + 0.72)), h: y + fy + 0.42, size: 0.36 + r() * 0.22, kind: r() < 0.4 ? 'flowers' : 'bush', start: 0.4 + k * 0.025 + r() * 0.1 })
        }
        s.box('#5fa8bd', [0, fy + 1.45, side * (D / 2 + 0.01)], [W * 0.12, 1, 0.06])
      }
      for (let k = 0; k < t.floors; k += 1) for (const side of [1, -1]) s.box('#5fa8bd', [side * (W / 2 + 0.01), k * 2.5 + 1.45, 0], [0.06, 1.1, D * 0.3])
      for (let i = 0; i < 6; i++) BEDS.push({ ...beside(t, turn, (r() - 0.5) * W * 0.8, (r() < 0.5 ? -1 : 1) * D * 0.33), h: y + H + 0.25, size: 0.6 + r() * 0.5, kind: i < 3 ? 'tree' : 'bush', start: 0.6 + r() * 0.15 })
      continue
    }
    stand(t.x, t.z, y, 0, 1, 1, 1, s.base)
    for (let k = 0; k < t.floors; k++) {
      const R1 = t.r * (1 - k * slim), a = k * 0.5, ox = Math.cos(a) * 0.45, oz = Math.sin(a) * 0.45, fy = k * 2.5
      s.tube(look.ledge, [ox, fy + 0.05 - (k ? 0 : 1), oz], R1, k ? 0.42 : 2.4, R1, 22)
      s.tube(look.glass[k % 2 ? 0 : 1], [ox * 0.5, fy + 1.4, oz * 0.5], R1 * 0.72, 2.4, R1 * 0.72, 18)
      for (let i = 0; i < 9; i++) { const b = (i / 9) * 6.283; s.box('#fff8ea', [ox * 0.5 + Math.cos(b) * R1 * 0.73, fy + 1.4, oz * 0.5 + Math.sin(b) * R1 * 0.73], [0.16, 2.4, 0.16], [0, -b, 0]) }
      for (let i = 0; i < 11; i++) {
        const b = (i / 11) * 6.283 + r() * 0.3, q = R1 * 0.88
        BEDS.push({ x: t.x + ox + Math.cos(b) * q, z: t.z + oz + Math.sin(b) * q, h: y + fy + 0.22, size: 0.45 + r() * 0.4, kind: i % 4 === 0 ? 'tree' : i % 3 === 0 ? 'flowers' : 'bush', start: 0.45 + k * 0.035 + r() * 0.08 })
      }
    }
    const top = t.floors * 2.5, R1 = t.r * (1 - t.floors * slim)
    s.tube(look.ledge, [0, top + 0.05, 0], R1, 0.42, R1, 22)
    for (let i = 0; i < 7; i++) { const b = r() * 6.283, q = Math.sqrt(r()) * R1 * 0.75; BEDS.push({ x: t.x + Math.cos(b) * q, z: t.z + Math.sin(b) * q, h: y + top + 0.2, size: 0.7 + r() * 0.5, kind: i < 4 ? 'tree' : 'bush', start: 0.7 }) }
  }

  // the town's own landmark
  const hall = plan.hall, hy = lowest(CHURCH.x, CHURCH.z, 3)
  if (hall === 'church') {
  stand(CHURCH.x, CHURCH.z, lowest(CHURCH.x, CHURCH.z, 3), 0, 1, 1, 1, s.base)
  s.box('#fffaf0', [0, 2, 0], [5, 7, 8]).roof('#e8744a', [0, 5.5, 0], 5.8, 2.3, 8.6).roof('#fffaf0', [0, 5.48, 0.05], 5, 2, 8.05)
  s.box('#fffaf0', [-3.4, 4.5, 2.4], [2.6, 12, 2.6]).box('#ffe08f', [-3.4, 10.6, 2.4], [3, 0.35, 3]).box('#5c4a43', [-3.4, 9.1, 3.72], [1, 1.7, 0.1]).cone('#3f8fb0', [-3.4, 12.2, 2.4], 2, 3, 4, [0, Math.PI / 4, 0])
  s.box('#c9573d', [0, 1.2, 4.03], [1.5, 2.6, 0.12]).add(circle(), '#3f8fb0', [0, 4.6, 4.05], [0.8, 0.8, 0.1])
  } else if (hall === 'clock') {
    stand(CHURCH.x, CHURCH.z, hy, 0, 1, 1, 1, s.base)
    s.box(look.ledge, [0, 0.2, 0], [7, 2.4, 7]).box(WALLS[0], [0, 9, 0], [4, 16, 4]).box(look.ledge, [0, 12.2, 0], [4.7, 0.4, 4.7]).box(WALLS[1], [0, 15, 0], [4.3, 5, 4.3]).box(look.ledge, [0, 17.6, 0], [5, 0.4, 5]).cone(ROOFS[0], [0, 19.6, 0], 3.3, 3.8, 4, [0, Math.PI / 4, 0]).ball('#ffe08f', [0, 21.7, 0], [0.3, 0.3, 0.3])
    for (let i = 0; i < 4; i++) {
      const c = Math.cos(i * 1.571), n = Math.sin(i * 1.571), at = (d: number, o: number, h: number): [number, number, number] => [c * d + n * o, h, n * d - c * o], turn: [number, number, number] = [0, Math.PI / 2 - i * 1.571, 0]
      s.add(circle(), '#fffdf4', at(2.18, 0, 15), [1.6, 1.6, 0.12], turn).box('#3a4152', at(2.28, 0, 15.45), [0.16, 1.1, 0.06], turn).box('#3a4152', at(2.28, 0.32, 15), [0.8, 0.14, 0.06], turn)
      for (const h of [4, 7.4, 10.4]) s.box(look.glass[0], at(2.01, 0, h), [0.9, 1.7, 0.08], turn)
      s.box(TRIM[0], at(3.4, 0, 0.9), [1.6, 1.9, 0.4], turn)
    }
    for (let i = 0; i < 16; i++) { const r = rng(i + 640), a = i * 0.393; BEDS.push({ x: CHURCH.x + Math.cos(a) * 3.1, z: CHURCH.z + Math.sin(a) * 3.1, h: hy + (i % 2 ? 1.4 : 12.4 - (i % 4) * 0.01), size: i % 2 ? 0.55 : 0.4, kind: i % 3 ? 'bush' : 'flowers', start: 0.4 + r() * 0.3 }) }
  } else if (hall === 'glasshouse') {
    stand(CHURCH.x, CHURCH.z, hy, 0, 1, 1, 1, s.base)
    s.tube(look.ledge, [0, 0.2, 0], 6.4, 2.6, 6.4, 28)
    const tier = (y0: number, r0: number, high: number) => { // a dome of glass panes between white ribs
      for (let k = 0; k < 4; k++) { const a = (k / 4) * 1.4, b = ((k + 1) / 4) * 1.4; s.tube(look.glass[k % 2 ? 0 : 1], [0, y0 + ((Math.sin(a) + Math.sin(b)) / 2) * high, 0], r0 * Math.cos(a), (Math.sin(b) - Math.sin(a)) * high, r0 * Math.cos(b), 24).tube('#ffffff', [0, y0 + Math.sin(a) * high, 0], r0 * Math.cos(a) + 0.08, 0.16, r0 * Math.cos(a) + 0.08, 24) }
      for (let i = 0; i < 12; i++) for (let k = 0; k < 4; k++) { const a = (k / 4) * 1.4, b = ((k + 1) / 4) * 1.4, w = (i / 12) * 6.283, r1 = r0 * Math.cos(a), r2 = r0 * Math.cos(b), m = (r1 + r2) / 2 + 0.05, len = Math.hypot(r1 - r2, (Math.sin(b) - Math.sin(a)) * high); s.box('#ffffff', [Math.cos(w) * m, y0 + ((Math.sin(a) + Math.sin(b)) / 2) * high, Math.sin(w) * m], [0.14, len, 0.14], [0, -w, Math.atan2(r1 - r2, (Math.sin(b) - Math.sin(a)) * high)]) }
    }
    tier(1.5, 5.6, 5.4); s.tube('#ffffff', [0, 7, 0], 1.7, 0.4, 1.7, 20); tier(7.1, 1.5, 1.6)
    s.box('#ffffff', [0, 1.4, 5.8], [2.6, 2.8, 1.6]).box(TRIM[0], [0, 1.2, 6.62], [1.4, 2.2, 0.1])
    for (let i = 0; i < 22; i++) { const r = rng(i + 660), a = i * 0.2856; if (Math.abs(a - 1.571) > 0.3) BEDS.push({ x: CHURCH.x + Math.cos(a) * 6.1, z: CHURCH.z + Math.sin(a) * 6.1, h: hy + 1.5, size: 0.55 + r() * 0.4, kind: i % 5 === 0 ? 'tree' : i % 2 ? 'flowers' : 'bush', start: 0.35 + r() * 0.35 }) }
  }

  // an old ruined watchtower on the hill
  const ry = plan.hill === 'stones' ? height(RUIN.x, RUIN.z) - 0.4 : lowest(RUIN.x, RUIN.z, 4)
  stand(RUIN.x, RUIN.z, ry, 0.35, 1, 1, 1, s.base)
  if (plan.hill === 'castle') {
    const r = rng(12), stone = ['#dca489', '#cf9179', '#e3b197']
    s.box(stone[0], [-2, 4, 0], [4.4, 13, 4.4]).box('#7d5a57', [-2, 7, 2.22], [0.8, 1.8, 0.1]).box('#7d5a57', [-2, 3.4, 2.22], [0.9, 2.1, 0.1])
    for (let i = 0; i < 4; i++) for (const side of [-1, 1]) { s.box(stone[i % 3], [-3.8 + i * 1.2, 11, side * 1.95], [0.7, 0.6 + r() * 1.3, 0.5]); s.box(stone[(i + 1) % 3], [-2 + side * 1.95, 11, -1.8 + i * 1.2], [0.5, 0.6 + r() * 1.3, 0.7]) }
    for (let i = 0; i < 7; i++) s.box(stone[i % 3], [1 + i * 1.05, 0.8 + (5.2 - i * 0.66) * 0.4, 1.5 - i * 0.16], [1.12, 5.4 - i * 0.66 + r() * 0.9, 1])
    for (let i = 0; i < 5; i++) s.box(stone[(i + 2) % 3], [-1.4 + i * 1.1, 1.2, -5.4], [1.15, 4.6 - i * 0.5 + r(), 0.9])
    s.box(stone[1], [-4, 1.4, -3.6], [1, 4.4, 3.6])
    // a long broken curtain wall runs along the hilltop to a stump of a second tower
    for (let i = 0; i < 15; i++) { const top = 4.6 + (i > 5 && i < 9 ? -2.2 : 0) + r() * 0.5; s.box(stone[i % 3], [-5 - i * 0.98, top / 2 - 2.4, -5.2 + Math.sin(i * 0.3) * 0.6], [1.02, top + 5, 1.1]); if (i % 2) s.box(stone[(i + 1) % 3], [-5 - i * 0.98, top + 0.5, -5.2 + Math.sin(i * 0.3) * 0.6], [0.66, 0.9, 1.1]) }
    s.box(stone[2], [-20.5, 1.4, -5], [3.6, 13, 3.6]).box('#7d5a57', [-20.5, 5.2, -3.18], [0.8, 1.6, 0.1])
    for (let i = 0; i < 3; i++) for (const side of [-1, 1]) s.box(stone[i % 3], [-21.7 + i * 1.2, 8.2, -5 + side * 1.55], [0.7, 0.5 + r() * 1.4, 0.5])
  } else if (plan.hill === 'aqueduct') { // tall arches striding across the hillside
    const r = rng(12), stone = ['#e0b48c', '#d2a27c', '#ebc6a0']
    for (let i = -3; i <= 3; i++) {
      const cx = i * 4.6, broken = i === 3
      s.box(stone[(i + 3) % 3], [cx, 2, 0], [1.5, 17, 2.4])
      if (broken) { s.box(stone[1], [cx, 10.9, 0], [1.3, 1 + r(), 2]); continue }
      for (let k = 0; k < 7; k++) { const a = ((k + 0.5) / 7) * Math.PI; s.box(stone[k % 3], [cx + 2.3 + Math.cos(a) * 1.9, 9 + Math.sin(a) * 1.7, 0], [0.75, 0.95, 2.3], [0, 0, a - Math.PI / 2]) }
      if (i < 2) s.box(stone[1], [cx + 2.3, 11.7, 0], [4.7, 0.9, 2.5]).box(stone[2], [cx + 2.3, 12.5, 1.05], [4.7, 0.8, 0.35]).box(stone[2], [cx + 2.3, 12.5, -1.05], [4.7, 0.8, 0.35])
    }
    for (let i = 0; i < 20; i++) { const q = -13.8 + r() * 23; BEDS.push({ ...beside(RUIN, 0.35, q, (r() < 0.5 ? -1 : 1) * 1.15), h: ry + (i % 2 ? 12.1 : r() * 9), size: 0.45 + r() * 0.4, kind: i % 2 ? 'bush' : 'ivy', start: 0.35 + r() * 0.35 }) }
  } else if (plan.hill === 'stones') { // a ring of old standing stones
    const r = rng(12), stone = ['#cfc4b8', '#bfb2a6', '#ddd3c6']
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * 6.283, h = 4.4 + r() * 1.4, x = Math.cos(a) * 6, z = Math.sin(a) * 6
      s.box(stone[i % 3], [x, h / 2 - 1, z], [1.7, h + 2, 0.9], [(r() - 0.5) * 0.12, Math.PI / 2 - a, (r() - 0.5) * 0.14])
      if (i % 3 !== 2) s.box(stone[(i + 1) % 3], [Math.cos(a + 0.26) * 5.9, 5.7, Math.sin(a + 0.26) * 5.9], [3.3, 0.8, 1], [0, Math.PI / 2 - a - 0.26, 0])
    }
    s.box(stone[2], [0, 0.4, 0], [3, 1.2, 1.7], [0, 0.4, 0.05])
    for (let i = 0; i < 14; i++) BEDS.push({ x: RUIN.x + (r() - 0.5) * 9, z: RUIN.z + (r() - 0.5) * 9, h: height(RUIN.x, RUIN.z), size: 0.7 + r() * 0.4, kind: 'flowers', start: 0.3 + r() * 0.4 })
  }

  // rocks: pale stones in the grass, darker ledges at the waterline
  for (let i = 0, n = 0; i < 5000 && n < 230; i++) {
    const r = rng(i + 5000), shore = n % 3 === 0, x = (r() - 0.5) * 180, z = shore ? coast(x) + 1.6 - r() * 4 : (r() - 0.5) * 180, size = (shore ? 0.45 : 0.25) + r() * r() * (shore ? 1.6 : 1.1)
    if (Math.hypot(x, z) > 104 || (!shore && coast(x) - z < 8) || roadDistance(x, z) < 2 + size || blocked(x, z, 0.6 + size) || nearPier(x, 3) || Math.abs(x - streamX(z)) < (shore ? 12 : 2.6) || Math.hypot(x - GIFT.x, z - GIFT.z) < 6 || (shore && Math.abs(x) < 30 && r() < 0.8)) continue
    stand(x, z, height(x, z), r() * 6.3, 1, 1, 1, s.base)
    s.add(boulder(i), shore ? (n % 2 ? '#7d6c69' : '#8c7a74') : r() < 0.6 ? '#f1e8d8' : '#cfc2b6', [0, size * 0.15, 0], [size * (shore ? 2 : 1.35), size * (shore ? 0.62 : 0.75), size * (shore ? 1.25 : 1)])
    n++
  }

  // lighthouse
  stand(LIGHTHOUSE.x, LIGHTHOUSE.z, height(LIGHTHOUSE.x, LIGHTHOUSE.z) - 0.4, 0, 1, 1, 1, s.base)
  for (let i = 0; i < 5; i++) s.tube(i % 2 ? '#e8544a' : '#fffaf0', [0, 1.1 + i * 2.2, 0], 1.75 - i * 0.17, 2.2, 1.58 - i * 0.17, 18)
  s.tube('#fffaf0', [0, 11.2, 0], 1.5, 0.3, 1.5, 18).tube('#ffe9a3', [0, 12, 0], 0.75, 1.5, 0.75, 12).cone('#e8544a', [0, 13.3, 0], 1.15, 1.2, 14).ball('#fffaf0', [0, 14, 0], [0.2, 0.2, 0.2])

  // plaza fountain, benches and lamps
  stand(PLAZA.x, PLAZA.z, height(PLAZA.x, PLAZA.z), 0, 1, 1, 1, s.base)
  s.tube('#fff3dd', [0, 0.3, 0], 2, 0.8, 1.9, 20).tube('#62c9d6', [0, 0.66, 0], 1.7, 0.12, 1.7, 20).tube('#fff3dd', [0, 1.1, 0], 0.3, 1.6, 0.2, 10).tube('#fff3dd', [0, 1.9, 0], 0.4, 0.25, 0.9, 14).tube('#62c9d6', [0, 2.02, 0], 0.75, 0.06, 0.75, 14)
  for (let i = 0; i < 4; i++) { const a = i * 1.571 + 0.78; bench(s, Math.cos(a) * 4.4, Math.sin(a) * 4.4, -a - Math.PI / 2); BENCHES.push({ x: PLAZA.x + Math.cos(a) * 4.4, z: PLAZA.z + Math.sin(a) * 4.4, turn: -a - Math.PI / 2 }) }
  for (let x = -70; x < 64; x += 8) {
    const z = coast(x) - 10.3
    if (Math.abs(x - streamX(z)) < 5) continue
    stand(x, z, height(x, z), 0, 1, 1, 1, s.base)
    if (Math.round(x / 8) % 2) { bench(s, 0, 0, 0); BENCHES.push({ x, z, turn: 0 }) }
    else s.tube('#37776f', [0, 1.6, 0], 0.09, 3.4, 0.07, 8).ball('#fff1b8', [0, 3.4, 0], [0.32, 0.36, 0.32]).tube('#37776f', [0, 3.75, 0], 0.26, 0.1, 0.1, 8)
  }

  // parasols and towels on the sand, and bunting across the square
  for (let i = 0, k = 0; i < 400 && k < 26; i++) {
    const r = rng(i + 7100), x = -66 + r() * 124, z = coast(x) - 4.2 - r() * 4
    if (nearPier(x, 4) || Math.abs(x - streamX(z)) < 7 || Math.abs(x - GIFT.x) < 7) continue
    stand(x, z, height(x, z), r() * 6.3, 1, 1, 1, s.base)
    const c = ['#d8433b', '#2f8fa8', '#f0b23c', '#e8744a'][k % 4]
    s.tube('#f4ead8', [0, 1.1, 0], 0.045, 2.4, 0.045, 6).cone(c, [0, 2.35, 0], 1.35, 0.5, 8).cone('#fff6e6', [0, 2.42, 0], 0.72, 0.42, 8).box(c, [1.1, 0.04, 0.3], [0.8, 0.04, 1.8]).box('#fff6e6', [1.1, 0.05, 0.3], [0.3, 0.05, 1.8])
    k++
  }
  {
    stand(PLAZA.x, PLAZA.z, height(PLAZA.x, PLAZA.z), 0, 1, 1, 1, s.base)
    const post = Array.from({ length: 6 }, (_, i) => [Math.cos(i * 1.047 + 0.3) * 7.1, Math.sin(i * 1.047 + 0.3) * 7.1]), flags = ['#d8433b', '#f0b23c', '#3b7dbd', '#fff6e6', '#4b9e5f']
    post.forEach(([x, z], i) => {
      s.tube('#fff6e6', [x, 2.2, z], 0.08, 4.8, 0.06, 6)
      const [u, w] = post[(i + 2) % 6], n = 13, face = Math.atan2(-(w - z), u - x)
      for (let k = 0; k <= n; k++) { const t = k / n, sag = 4.5 - Math.sin(t * Math.PI) * 0.9; s.cone(flags[(k + i) % 5], [x + (u - x) * t, sag - 0.2, z + (w - z) * t], 0.19, 0.42, 3, [Math.PI, face, 0]) }
    })
  }

  // bridges where the roads cross the stream
  for (const road of ROADS) for (let i = 1; i < road.length; i++) {
    const a = road[i - 1], b = road[i]
    for (let t = 0; t <= 1; t += 0.01) {
      const x = a.x + (b.x - a.x) * t, z = a.z + (b.z - a.z) * t
      if (Math.abs(x - streamX(z)) > (Math.abs(b.x - a.x) * 0.006 + 0.03)) continue
      stand(x, z, height(x - 6, z), Math.atan2(-(b.z - a.z), b.x - a.x), 1, 1, 1, s.base)
      s.box('#e9c793', [0, 0.02, 0], [9, 0.35, 3.4])
      for (const side of [-1.6, 1.6]) { s.box('#fff3dd', [0, 0.95, side], [9, 0.16, 0.2]); for (let k = -4; k <= 4; k += 2) s.box('#fff3dd', [k, 0.5, side], [0.18, 0.9, 0.18]) }
      break
    }
  }

  // piers, boats' home
  for (const [n, p] of PIERS.entries()) {
    stand(p.x, p.z, 0, 0, 1, 1, 1, s.base)
    for (let k = 0; k < 17; k++) s.box(k % 2 ? '#d9a469' : '#e3b57c', [0, 0.95, -5 + k], [2.6, 0.18, 0.92])
    for (const px of [-1.2, 1.2]) for (let k = -4; k < 13; k += 4) s.tube('#a97745', [px, -0.6, k], 0.16, 4, 0.16, 7)
    s.box('#e3b57c', [0, 0.95, 13], [6, 0.18, 4]).box('#fffaf0', [0, 2, 13.4], [2.6, 2, 2]).roof(n ? TRIM[n % TRIM.length] : '#2f9c95', [0, 3, 13.4], 3.2, 1.1, 2.7)
  }

  // cut into neighbourhoods, so only the ones in view are drawn
  const blocks = new Map<string, Shape>()
  for (const p of s.parts) {
    p.computeBoundingBox()
    const b = p.boundingBox!, k = `${Math.floor((b.min.x + b.max.x) / 64)},${Math.floor((b.min.z + b.max.z) / 64)}`
    if (!blocks.has(k)) blocks.set(k, new Shape())
    blocks.get(k)!.parts.push(p)
  }
  for (const b of blocks.values()) { const m = new Mesh(b.build(), material()); m.castShadow = m.receiveShadow = true; group.add(m) }

  // ---- Things that are transformed as the bay heals ----
  const fy = height(FACTORY.x, FACTORY.z)
  const place = (shape: Shape, x: number, z: number, h: number, turn = 0) => {
    const m = new Mesh(shape.build(), material())
    stand(x, z, h, turn).decompose(m.position, m.quaternion, m.scale)
    m.castShadow = m.receiveShadow = true
    group.add(m)
    return m
  }
  const works = new Shape().box('#e9d3b4', [0, 1.5, 0], [12, 7, 8])
  for (let i = 0; i < 3; i++) works.roof('#c9685a', [-4 + i * 4, 5, 0], 4, 2, 8).box('#8fd0dc', [-4 + i * 4, 2.4, 4.02], [2.6, 2, 0.1])
  place(works, FACTORY.x, FACTORY.z, fy)
  for (let i = 0; i < 26; i++) { const r = rng(i + 900); BEDS.push({ x: FACTORY.x + (r() - 0.5) * 11, z: FACTORY.z + (r() < 0.5 ? 4.2 : (r() - 0.5) * 7), h: fy + (i % 2 ? 5 : r() * 4), size: 0.6 + r() * 0.5, kind: i % 5 === 0 ? 'tree' : 'ivy', start: 0.4 + r() * 0.3 }) }
  const stacks = [-4.5, 0, 4.5].map((dx, i) => place(new Shape().tube('#b5533f', [0, 6, 0], 1.25, 14, 0.85, 14).tube('#fff3dd', [0, 11, 0], 1, 1, 0.97, 14).tube('#5c4a43', [0, 13, 0], 1, 0.5, 1, 14), FACTORY.x + dx, FACTORY.z - 6 + (i % 2), height(FACTORY.x + dx, FACTORY.z - 6)))
  const turbines = TURBINES.map(({ x, z, size }) => {
    const mast = place(new Shape().tube('#fffdf7', [0, 5.6, 0], 0.42, 12.4, 0.2, 12).ball('#fffdf7', [0, 12, 0.2], [0.42, 0.42, 0.7]), x, z, height(x, z))
    const blades = new Shape()
    for (let i = 0; i < 3; i++) { const a = (i / 3) * 6.283; blades.box('#fffdf7', [Math.sin(a) * 2.7, Math.cos(a) * 2.7, 0], [0.42, 5.2, 0.09], [0, 0.25, -a]) }
    const rotor = new Mesh(blades.ball('#f2a63b', [0, 0, 0.1], [0.34, 0.34, 0.34]).build(), material())
    rotor.position.set(0, 12, 0.95)
    rotor.castShadow = true
    mast.add(rotor)
    return { mast, rotor, size }
  })
  // things that turn slowly for the fun of it
  const wheels: { m: Mesh; speed: number }[] = []
  if (hall === 'wheel') {
    const rim = new Shape(), n = 14, W = 8
    for (const side of [-0.9, 0.9]) {
      for (let i = 0; i < n * 2; i++) { const a = (i / (n * 2)) * 6.283; rim.box('#ffffff', [Math.cos(a) * W, Math.sin(a) * W, side], [0.26, 1.86, 0.26], [0, 0, a]) }
      for (let i = 0; i < n; i++) { const a = (i / n) * 6.283; rim.box(TRIM[0], [Math.cos(a) * W / 2, Math.sin(a) * W / 2, side], [W, 0.13, 0.13], [0, 0, a]) }
    }
    for (let i = 0; i < n; i++) { const a = (i / n) * 6.283; rim.ball(['#e2574c', '#f2b63b', '#3f9fc4', '#5fae5a'][i % 4], [Math.cos(a) * W, Math.sin(a) * W, 0], [0.85, 0.85, 0.7]) }
    const legs = new Shape().tube('#ffffff', [0, 9.6, 0], 0.55, 3.6, 0.55, 12, [Math.PI / 2, 0, 0]).box(look.ledge, [0, 0, 0], [8, 1.6, 5.4]).box(TRIM[0], [0, 1.4, 2.4], [2.2, 2, 1.2])
    for (const side of [-1.7, 1.7]) for (const lean of [-1, 1]) legs.box('#ffffff', [lean * 1.75, 4.8, side], [0.42, 10.4, 0.42], [0, 0, lean * 0.36])
    const base = place(legs, CHURCH.x, CHURCH.z, hy, plan.side * 0.35), m = new Mesh(rim.build(), material())
    m.position.set(0, 9.6, 0); m.castShadow = true; base.add(m); wheels.push({ m, speed: 0.12 })
  }
  if (plan.hill === 'windmills') for (const [dx, dz, size] of [[0, 0, 1.15], [-8.5, 2.5, 0.95], [7.5, 3.5, 0.9]] as const) {
    const x = RUIN.x + dx, z = RUIN.z + dz
    const mill = place(new Shape().tube('#fffaf0', [0, 2.6, 0], 2.3, 8.4, 1.75, 16).cone(ROOFS[1], [0, 7.9, 0], 2.2, 2.4, 16).box(TRIM[0], [0, 0.6, 2.2], [1.1, 2, 0.3]).box(look.glass[0], [0, 4.2, 2.02], [0.7, 0.9, 0.2]).tube('#8a6a4c', [0, 6.4, 1.9], 0.16, 1.3, 0.16, 8, [Math.PI / 2, 0, 0]), x, z, lowest(x, z, 2), 0.2)
    const sails = new Shape()
    for (let i = 0; i < 4; i++) { const a = i * 1.571; sails.box('#8a6a4c', [Math.sin(a) * 2.6, Math.cos(a) * 2.6, 0], [0.14, 5.2, 0.12], [0, 0, -a]).box('#fff6e2', [Math.sin(a) * 3 + Math.cos(a) * 0.5, Math.cos(a) * 3 - Math.sin(a) * 0.5, 0.03], [0.95, 4, 0.06], [0, 0, -a]) }
    const m = new Mesh(sails.build(), material())
    m.position.set(0, 6.4, 2.6); m.castShadow = true; mill.add(m); mill.scale.multiplyScalar(size); wheels.push({ m, speed: 0.35 })
  }
  const rigShape = new Shape()
  for (const px of [-3, 3]) for (const pz of [-3, 3]) rigShape.tube('#d9723a', [px, 0, pz], 0.5, 11, 0.45, 10)
  rigShape.box('#e2a23c', [0, 5.4, 0], [8.4, 0.8, 8.4]).box('#e8e0d2', [-2, 7, -1.6], [3.4, 2.6, 4]).box('#c9573d', [2.4, 6.5, 2.4], [2.2, 1.5, 2.2])
  const derrick = new Shape()
  for (const [px, pz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) derrick.tube('#8c4a35', [px * 0.6, 4, pz * 0.6], 0.1, 8.2, 0.1, 5, [pz * 0.09, 0, -px * -0.09])
  for (let i = 0; i < 6; i++) derrick.box('#8c4a35', [0, 0.8 + i * 1.3, 0], [2 - i * 0.24, 0.12, 2 - i * 0.24])
  const rig = place(rigShape, RIG.x, RIG.z, 0)
  const derrickMesh = place(derrick, RIG.x + 2, RIG.z - 2, 5.8)
  for (let i = 0; i < 34; i++) { const r = rng(i + 700); BEDS.push({ x: RIG.x + (r() - 0.5) * 7.6, z: RIG.z + (r() - 0.5) * 7.6, h: 5.8, size: 0.6 + r() * 0.6, kind: i % 3 === 0 ? 'tree' : i % 3 === 1 ? 'flowers' : 'bush', start: 0.4 + r() * 0.3 }) }

  const boats = ([[-14, 34, '#e8544a'], [2, 42, '#2f9c95'], [-30, 38, '#f2a63b'], [34, 38, '#3b7dbd']] as const).map(([bx, bz, c], i) => {
    const x = bx * plan.side, z = bz + plan.out
    const m = place(new Shape().ball('#fffaf0', [0, 0.25, 0], [1.05, 0.7, 2.3]).box(c, [0, 0.72, 0], [1.7, 0.16, 3.6]).tube('#a97745', [0, 3, 0.3], 0.07, 5, 0.05, 7).add(sail(), i % 2 ? '#fffaf0' : c, [0.02, 1.2, 0.2]).add(sail(), '#fffaf0', [-0.02, 1.2, 0.5], [1, 0.8, -0.6]), x, z, 0, i * 1.7)
    return { m, x, z, turn: i * 1.7 }
  })
  return { group, stacks, turbines, wheels, rig, derrick: derrickMesh, boats }
}
function bench(s: Shape, x: number, z: number, turn: number) {
  const c = Math.cos(turn), n = Math.sin(turn), at = (dx: number, y: number, dz: number): [number, number, number] => [x + dx * c + dz * n, y, z - dx * n + dz * c]
  s.box('#d9a469', at(0, 0.5, 0), [1.7, 0.12, 0.55], [0, turn, 0]).box('#d9a469', at(0, 0.9, -0.28), [1.7, 0.4, 0.1], [0, turn, 0]).box('#37776f', at(-0.65, 0.22, 0), [0.12, 0.5, 0.5], [0, turn, 0]).box('#37776f', at(0.65, 0.22, 0), [0.12, 0.5, 0.5], [0, turn, 0])
}
const circle = () => new CylinderGeometry(1, 1, 1, 20).rotateX(Math.PI / 2)
function boulder(seed: number) {
  const r = rng(seed), g = new IcosahedronGeometry(1, 0), p = g.attributes.position, at = new Map<string, number>()
  for (let i = 0; i < p.count; i++) {
    const k = `${p.getX(i).toFixed(2)},${p.getY(i).toFixed(2)},${p.getZ(i).toFixed(2)}`
    if (!at.has(k)) at.set(k, 0.72 + r() * 0.5)
    const m = at.get(k)!
    p.setXYZ(i, p.getX(i) * m, p.getY(i) * m, p.getZ(i) * m)
  }
  g.computeVertexNormals()
  return g
}
function sail() {
  const p = [0, 0, 0, 0, 3.6, 0, 0.35, 0.1, -1.7, 0, 0, 0, 0.35, 0.1, -1.7, 0, 3.6, 0]
  const g = new BufferGeometry().setAttribute('position', new BufferAttribute(new Float32Array(p), 3))
  g.computeVertexNormals()
  return g
}
