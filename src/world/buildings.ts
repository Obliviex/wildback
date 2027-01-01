// The town itself. Greenery is described as "beds": places on roofs, balconies and walls where plants will grow.
import { BufferAttribute, BufferGeometry, CylinderGeometry, Group, IcosahedronGeometry, Matrix4, Mesh } from 'three'
import { brook, height, rng, shore, stand, bed } from './globe.ts'
import { material } from './heal.ts'
import { BOARDS, FOOT, RAMP as RISE } from './pier.ts'
import { BRIDGES, DECK, RAMP, type Bridge, CHURCH, FACTORY, HOUSES, LIGHTHOUSE, OBSTACLES, PIERS, PLAZA, RIG, RUIN, TOWERS, TURBINES, blocked, GIFT, nearPier, roadDistance, type Spot, beachAt, promenade } from './layout.ts'
import { plan } from './plan.ts'
import { Shape } from './shape.ts'
import { Builder, DROP, banner, darker, flats, house, lantern, pane, round, steps, tiled, type Pot } from './houses.ts'

export type Bed = Spot & { h: number; size: number; kind: 'bush' | 'tree' | 'flowers' | 'ivy'; start: number }
export const BEDS: Bed[] = []
export const BENCHES: (Spot & { turn: number })[] = []
const pick = <T,>(a: T[], r: number) => a[Math.floor(r * a.length) % a.length]
const lowest = (x: number, z: number, r: number) => Math.min(height(x, z), height(x + r, z + r), height(x - r, z + r), height(x + r, z - r), height(x - r, z - r))
/** A point beside something that has been turned. */
const beside = (o: Spot, turn: number, dx: number, dz: number): Spot => ({ x: o.x + dx * Math.cos(turn) + dz * Math.sin(turn), z: o.z - dx * Math.sin(turn) + dz * Math.cos(turn) })

export function makeTown() {
  const town = new Builder(), s = town.big, f = town.small, group = new Group(), look = plan.look, { walls: WALLS, roofs: ROOFS, trim: TRIM } = look
  BEDS.length = BENCHES.length = 0
  /** Where something will grow, measured from the middle of a building that has been turned. */
  const pots = (o: Spot, y: number, turn: number): Pot => (x, h, z, size, kind, start) => { BEDS.push({ ...beside(o, turn, x, z), h: y + h, size, kind, start }) }
  const doors: (number | null)[] = []
  for (const o of HOUSES) {
    const r = rng(o.seed), y = lowest(o.x, o.z, 2), flat = r() < look.flat
    doors.push(house(town, stand(o.x, o.z, y, o.turn), { wall: pick(WALLS, r()), roof: pick(ROOFS, r()), trim: pick(TRIM, r()), w: o.w, d: o.d, floors: o.floors, flat, boards: look.flat < 0.1 }, r, pots(o, y, o.turn)))
  }
  for (const [n, t] of TOWERS.entries()) {
    const y = lowest(t.x, t.z, 3), r = rng(n + 300), turn = t.style === 'round' ? 0 : (r() - 0.5) * (t.style === 'steps' ? 0.6 : 0.3)
    const paint = { wall: look.tower[n % look.tower.length], trim: t.style === 'slab' ? [ROOFS[0], look.ledge, TRIM[0], ROOFS[1]][n % 4] : TRIM[n % TRIM.length], ledge: look.ledge, glass: look.glass }
    ;({ steps, slab: flats, round })[t.style](town, stand(t.x, t.z, y, turn), { ...t, n }, paint, r, pots(t, y, turn))
  }
  town.at(new Matrix4())

  // the town's own landmark
  const hall = plan.hall, hy = lowest(CHURCH.x, CHURCH.z, 3)
  if (hall === 'church') {
    town.at(stand(CHURCH.x, CHURCH.z, hy))
    s.as('stone').box('#e0cdac', [0, -0.3, 0], [5.4, 2, 8.4]).as('plaster').box('#fffaf0', [0, 2, 0], [5, 7, 8])
    town.wall(Math.PI / 2, 0); tiled(town, 5.45, 8, 5, 2.1, '#dd6a42', '#fffaf0', 'plaster', false)
    for (const side of [1, -1]) { // buttresses, and tall round-headed windows between them
      town.wall(side * Math.PI / 2, 2.5)
      for (let i = 0; i < 4; i++) s.box('#efe0c2', [-3.3 + i * 2.2, 1.9, 0.18], [0.5, 4.4, 0.5]).box('#d9c4a0', [-3.3 + i * 2.2, 4.15, 0.14], [0.6, 0.14, 0.6], [0.5, 0, 0])
      for (let i = 0; i < 3; i++) arch(town, -2.2 + i * 2.2, 2.9, 0.8, 1.7, '#5b86b8')
    }
    // the bell tower
    town.at(stand(CHURCH.x, CHURCH.z, hy).multiply(new Matrix4().makeTranslation(-3.4, 0, 2.4)))
    s.as('stone').box('#e0cdac', [0, 0, 0], [2.9, 2.6, 2.9]).as('plaster').box('#fffaf0', [0, 4.5, 0], [2.6, 12, 2.6]).as('plain')
    for (const y of [3.4, 7.5]) s.box('#ecd9b4', [0, y, 0], [2.8, 0.18, 2.8])
    s.box('#ecd9b4', [0, 10.55, 0], [3.1, 0.3, 3.1]).box('#ecd9b4', [0, 10.8, 0], [2.8, 0.22, 2.8]).as('tile').cone('#3f8fb0', [0, 12.4, 0], 2.05, 3, 4, [0, Math.PI / 4, 0]).as('plain').ball('#e8c25a', [0, 14.05, 0], [0.17, 0.17, 0.17]).box('#e8c25a', [0, 14.55, 0], [0.07, 0.8, 0.07]).box('#e8c25a', [0, 14.65, 0], [0.42, 0.07, 0.07])
    for (let i = 0; i < 4; i++) {
      town.wall(i * Math.PI / 2, 1.3)
      arch(town, 0, 8.9, 1.05, 1.5, '#4a3d3c'); s.tube('#c9973f', [0, 8.75, 0.12], 0.36, 0.5, 0.17, 10).ball('#a87a30', [0, 8.46, 0.12], [0.09, 0.09, 0.09])
      if (i !== 1) f.box('#5c4a43', [0, 5.4, 0.02], [0.3, 0.9, 0.06])
    }
    // the front: steps, a carved doorway and a rose window
    town.at(stand(CHURCH.x, CHURCH.z, hy)).wall(0, 4)
    for (let i = 0; i < 4; i++) s.box('#e6d4b2', [0.2, 0.62 - i * 0.17, 0.3 + i * 0.3], [2.8 + i * 0.4, 0.2, 0.62])
    s.as('wood').box('#a5533c', [0.2, 1.9, 0.06], [1.5, 2.4, 0.12]).as('plain'); arch(town, 0.2, 1.95, 1.5, 2.4, '#7a4334', true)
    for (const x of [-0.1, 0.1]) f.ball('#e8c25a', [0.2 + x, 1.9, 0.15], [0.05, 0.08, 0.05])
    s.ring('#efe0c2', [0.2, 5, 0.06], 0.92, 0.13, [0, 0, 0], 6, 24).as('glass').add(circle(), '#3f8fb0', [0.2, 5, 0.04], [0.88, 0.88, 0.08]).as('plain')
    for (let i = 0; i < 8; i++) f.box('#efe0c2', [0.2 + Math.cos(i * 0.785) * 0.55, 5 + Math.sin(i * 0.785) * 0.55, 0.1], [0.62, 0.06, 0.06], [0, 0, i * 0.785])
    f.ring('#efe0c2', [0.2, 5, 0.1], 0.3, 0.05, [0, 0, 0], 5, 14)
  } else if (hall === 'clock') {
    town.at(stand(CHURCH.x, CHURCH.z, hy))
    s.as('stone').box(look.ledge, [0, 0.2, 0], [7, 2.4, 7]).as('plain').box(darker(look.ledge, 0.94), [0, 1.42, 0], [7.2, 0.16, 7.2]).as('plaster').box(WALLS[0], [0, 9, 0], [4, 16, 4]).box(WALLS[1], [0, 15, 0], [4.3, 5, 4.3]).as('plain')
    s.box(look.ledge, [0, 12.2, 0], [4.7, 0.4, 4.7]).box(look.ledge, [0, 11.9, 0], [4.35, 0.24, 4.35]).box(look.ledge, [0, 17.6, 0], [5, 0.4, 5]).box(look.ledge, [0, 17.3, 0], [4.6, 0.24, 4.6])
    s.as('tile').cone(ROOFS[0], [0, 19.7, 0], 3.45, 3.8, 4, [0, Math.PI / 4, 0]).as('plain').ball('#e8c25a', [0, 21.7, 0], [0.26, 0.26, 0.26]).box('#e8c25a', [0, 22.4, 0], [0.07, 1.3, 0.07]).box('#e8c25a', [0.2, 22.6, 0], [0.8, 0.26, 0.05])
    for (let i = 0; i < 4; i++) {
      town.wall(i * Math.PI / 2, 2)
      for (const x of [-1, 1]) for (let k = 0; k < 19; k++) f.box(k % 2 ? look.ledge : darker(look.ledge, 0.93), [x * (k % 2 ? 1.8 : 1.87), 1.8 + k * 0.52, 0.02], [k % 2 ? 0.44 : 0.3, 0.47, 0.1])
      arch(town, 0, 4.6, 0.9, 1.9, '#5fa8bd'); arch(town, 0, 8, 0.8, 1.6, '#5fa8bd')
      f.box('#4a3d3c', [0, 10.6, 0.03], [1.1, 1.3, 0.06]); for (let k = 0; k < 6; k++) f.box(TRIM[0], [0, 10.05 + k * 0.22, 0.09], [1.1, 0.06, 0.16], [0.5, 0, 0])
      s.add(circle(), '#fffdf4', [0, 15, 0.18], [1.6, 1.6, 0.12]).ring(TRIM[0], [0, 15, 0.22], 1.62, 0.13, [0, 0, 0], 6, 28)
      for (let k = 0; k < 12; k++) f.box('#3a4152', [Math.sin(k * 0.5236) * 1.32, 15 + Math.cos(k * 0.5236) * 1.32, 0.25], [k % 3 ? 0.06 : 0.11, k % 3 ? 0.17 : 0.3, 0.04], [0, 0, -k * 0.5236])
      s.ball('#e8c25a', [0, 15, 0.3], [0.12, 0.12, 0.06])
      town.wall(i * Math.PI / 2, 3.5); s.as('wood').box(TRIM[0], [0, 0.6, 0.05], [1.4, 1.5, 0.12]).as('plain').box(look.ledge, [0, 1.4, 0.12], [1.9, 0.18, 0.4])
      for (const x of [-1, 1]) f.ball(look.ledge, [x * 3.2, 1.78, -0.3], [0.26, 0.26, 0.26])
    }
    town.front()
    for (let i = 0; i < 16; i++) { const r = rng(i + 640), a = i * 0.393; BEDS.push({ x: CHURCH.x + Math.cos(a) * 3.1, z: CHURCH.z + Math.sin(a) * 3.1, h: hy + (i % 2 ? 1.4 : 12.4 - (i % 4) * 0.01), size: i % 2 ? 0.55 : 0.4, kind: i % 3 ? 'bush' : 'flowers', start: 0.4 + r() * 0.3 }) }
  } else if (hall === 'glasshouse') {
    town.at(stand(CHURCH.x, CHURCH.z, hy, 0))
    s.as('stone').tube(look.ledge, [0, 0.2, 0], 6.4, 2.6, 6.4, 28).as('plain').tube(darker(look.ledge, 0.94), [0, 1.5, 0], 6.5, 0.14, 6.5, 28)
    for (let i = 0; i < 14; i++) { const a = i * 0.4488; f.tube('#c4714c', [Math.cos(a) * 6.9, 0.35, Math.sin(a) * 6.9], 0.24, 0.8, 0.36, 10) }
    const tier = (y0: number, r0: number, high: number) => { // a dome of glass panes between white ribs
      for (let k = 0; k < 4; k++) { const a = (k / 4) * 1.4, b = ((k + 1) / 4) * 1.4; s.as('glass').tube(look.glass[k % 2 ? 0 : 1], [0, y0 + ((Math.sin(a) + Math.sin(b)) / 2) * high, 0], r0 * Math.cos(a), (Math.sin(b) - Math.sin(a)) * high, r0 * Math.cos(b), 24).as('plain').tube('#ffffff', [0, y0 + Math.sin(a) * high, 0], r0 * Math.cos(a) + 0.08, 0.16, r0 * Math.cos(a) + 0.08, 24) }
      for (let i = 0; i < 24; i++) for (let k = 0; k < 4; k++) { const a = (k / 4) * 1.4, b = ((k + 1) / 4) * 1.4, w = (i / 24) * 6.283, r1 = r0 * Math.cos(a), r2 = r0 * Math.cos(b), m = (r1 + r2) / 2 + 0.05, len = Math.hypot(r1 - r2, (Math.sin(b) - Math.sin(a)) * high); (i % 2 ? f : s).box('#ffffff', [Math.cos(w) * m, y0 + ((Math.sin(a) + Math.sin(b)) / 2) * high, Math.sin(w) * m], [i % 2 ? 0.07 : 0.14, len, i % 2 ? 0.07 : 0.14], [0, -w, Math.atan2(r1 - r2, (Math.sin(b) - Math.sin(a)) * high)]) }
    }
    tier(1.5, 5.6, 5.4); s.tube('#ffffff', [0, 7, 0], 1.7, 0.4, 1.7, 20); tier(7.1, 1.5, 1.6)
    s.box('#ffffff', [0, 1.4, 5.8], [2.6, 2.8, 1.6]).as('tile').roof(ROOFS[0], [0, 2.8, 5.8], 3, 0.9, 2, [0, 0, 0]).as('plain'); town.wall(0, 6.6); arch(town, 0, 1.2, 1.4, 2.2, TRIM[0]); lantern(town, -1, 1.9); lantern(town, 1, 1.9); town.front()
    for (let i = 0; i < 22; i++) { const r = rng(i + 660), a = i * 0.2856; if (Math.abs(a - 1.571) > 0.3) BEDS.push({ x: CHURCH.x + Math.cos(a) * 6.1, z: CHURCH.z + Math.sin(a) * 6.1, h: hy + 1.5, size: 0.55 + r() * 0.4, kind: i % 5 === 0 ? 'tree' : i % 2 ? 'flowers' : 'bush', start: 0.35 + r() * 0.35 }) }
  }

  // an old ruined watchtower on the hill
  const ry = plan.hill === 'stones' ? height(RUIN.x, RUIN.z) - 0.4 : lowest(RUIN.x, RUIN.z, 4)
  town.at(stand(RUIN.x, RUIN.z, ry, 0.35))
  s.as('stone')
  if (plan.hill === 'castle') {
    const r = rng(12), stone = ['#dca489', '#cf9179', '#e3b197']
    s.box(stone[0], [-2, 4, 0], [4.4, 13, 4.4]).box('#7d5a57', [-2, 7, 2.22], [0.8, 1.8, 0.1]).box('#7d5a57', [-2, 3.4, 2.22], [0.9, 2.1, 0.1])
    for (let i = 0; i < 4; i++) for (const side of [-1, 1]) { s.box(stone[i % 3], [-3.8 + i * 1.2, 11, side * 1.95], [0.7, 0.6 + r() * 1.3, 0.5]); s.box(stone[(i + 1) % 3], [-2 + side * 1.95, 11, -1.8 + i * 1.2], [0.5, 0.6 + r() * 1.3, 0.7]) }
    for (let i = 0; i < 7; i++) s.box(stone[i % 3], [1 + i * 1.05, 0.8 + (5.2 - i * 0.66) * 0.4, 1.5 - i * 0.16], [1.12, 5.4 - i * 0.66 + r() * 0.9, 1])
    for (let i = 0; i < 5; i++) s.box(stone[(i + 2) % 3], [-1.4 + i * 1.1, 1.2, -5.4], [1.15, 4.6 - i * 0.5 + r(), 0.9])
    s.box(stone[1], [-4, 1.4, -3.6], [1, 4.4, 3.6])
    banner(town, -2, 10.4, 0, 4, ['#a85a4a', '#cda65c'], 2.1); s.as('stone')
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
    s.as('plain')
    const r = rng(12), stone = ['#cfc4b8', '#bfb2a6', '#ddd3c6']
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * 6.283, h = 4.4 + r() * 1.4, x = Math.cos(a) * 6, z = Math.sin(a) * 6
      s.box(stone[i % 3], [x, h / 2 - 1, z], [1.7, h + 2, 0.9], [(r() - 0.5) * 0.12, Math.PI / 2 - a, (r() - 0.5) * 0.14])
      if (i % 3 !== 2) s.box(stone[(i + 1) % 3], [Math.cos(a + 0.26) * 5.9, 5.7, Math.sin(a + 0.26) * 5.9], [3.3, 0.8, 1], [0, Math.PI / 2 - a - 0.26, 0])
    }
    s.box(stone[2], [0, 0.4, 0], [3, 1.2, 1.7], [0, 0.4, 0.05])
    for (let i = 0; i < 14; i++) BEDS.push({ x: RUIN.x + (r() - 0.5) * 9, z: RUIN.z + (r() - 0.5) * 9, h: height(RUIN.x, RUIN.z), size: 0.7 + r() * 0.4, kind: 'flowers', start: 0.3 + r() * 0.4 })
  }

  s.as('rock')

  // rocks: pale stones in the grass, darker ledges at the waterline
  for (let i = 0, n = 0; i < 5000 && n < 230; i++) {
    const r = rng(i + 5000), edge = n % 3 === 0 && plan.wet, u = r(), at = edge ? beachAt(u, r() * 4 - 1.6) : null, x = at?.x ?? (u - 0.5) * 180, z = at?.z ?? (r() - 0.5) * 180, size = (edge ? 0.45 : 0.25) + r() * r() * (edge ? 1.6 : 1.1)
    if (Math.hypot(x, z) > 104 || (!edge && shore(x, z) < 8) || roadDistance(x, z) < 2 + size || blocked(x, z, 0.6 + size) || nearPier(x, 3) || brook(x, z) < (edge ? 12 : 2.6) || Math.hypot(x - GIFT.x, z - GIFT.z) < 6 || Math.hypot(x - PLAZA.x, z - PLAZA.z) < 7.5 + size || (edge && Math.abs(x) < 30 && r() < 0.8)) continue
    const way = r() * 6.3
    town.at(stand(x, z, height(x, z), way))
    if (!shore && size > 0.4) OBSTACLES.push({ x, z, r: size * 1.05 })
    if (!shore) s.add(boulder(i), r() < 0.6 ? '#d9ccb8' : '#b9aca4', [0, size * 0.15, 0], [size * 1.35, size * 0.75, size])
    else for (let k = 0; k < 4; k++) { // a huddle of worn blocks, dark and weedy where the sea reaches them, pale on top
      const a = k * 1.9 + r(), out = k ? size * (0.8 + r() * 0.5) : 0, q = size * (k ? 0.35 + r() * 0.4 : 0.95), at: [number, number, number] = [Math.cos(a) * out * 1.3, q * 0.12, Math.sin(a) * out], turn: [number, number, number] = [(r() - 0.5) * 0.35, r() * 6, (r() - 0.5) * 0.35]
      if (q > 0.35) OBSTACLES.push({ x: x + at[0] * Math.cos(way) + at[2] * Math.sin(way), z: z - at[0] * Math.sin(way) + at[2] * Math.cos(way), r: q * 1.02 })
      s.add(boulder(i * 4 + k, 1), ['#a89a92', '#b8a99c', '#978b88'][(n + k) % 3], [at[0], at[1] + q * 0.16, at[2]], [q * 1.15, q * 0.72, q * 0.95], turn)
      s.add(boulder(i * 4 + k, 1), k % 2 ? '#5d5a4c' : '#6a5f59', at, [q * 1.24, q * 0.55, q * 1.04], turn)
    }
    n++
  }

  // lighthouse
  town.at(stand(LIGHTHOUSE.x, LIGHTHOUSE.z, height(LIGHTHOUSE.x, LIGHTHOUSE.z) - 0.4, 0))
  s.as('stone').tube('#d9c3a0', [0, -0.2, 0], 2.7, 1.6, 2.5, 20).as('plaster')
  for (let i = 0; i < 5; i++) s.tube(i % 2 ? '#e8544a' : '#fffaf0', [0, 1.1 + i * 2.2, 0], 1.75 - i * 0.17, 2.2, 1.58 - i * 0.17, 22)
  s.as('plain').tube('#fffaf0', [0, 11.05, 0], 1.0, 0.3, 1.5, 20).tube('#fffaf0', [0, 11.26, 0], 1.55, 0.14, 1.55, 20).tube('#fffaf0', [0, 11.5, 0], 0.86, 0.4, 0.86, 14).tube('#ffe9a3', [0, 12.2, 0], 0.5, 1.1, 0.5, 10).tube('#fffaf0', [0, 12.95, 0], 0.95, 0.14, 0.95, 16).cone('#e8544a', [0, 13.5, 0], 1.1, 1, 16).ball('#fffaf0', [0, 14.05, 0], [0.18, 0.18, 0.18]).tube('#fffaf0', [0, 14.5, 0], 0.03, 0.9, 0.02, 5)
  for (let i = 0; i < 10; i++) { const a = i * 0.6283; s.box('#e8544a', [Math.cos(a) * 0.8, 12.3, Math.sin(a) * 0.8], [0.07, 1.3, 0.07], [0, -a, 0]); f.box('#fffaf0', [Math.cos(a + 0.3) * 1.47, 11.7, Math.sin(a + 0.3) * 1.47], [0.05, 0.8, 0.05], [0, -a, 0]) }
  for (const y of [11.75, 12.1]) f.ring('#fffaf0', [0, y, 0], 1.47, 0.03, [Math.PI / 2, 0, 0], 4, 24)
  town.wall(0.5, 1.68); arch(town, 0, 1.5, 0.8, 1.7, '#3b7dbd'); town.wall(0.5, 1.3); pane(town, 0, 5.6, 0.5, 0.8, '#fff', 'none'); town.wall(0.5, 1.12); pane(town, 0, 8.4, 0.45, 0.7, '#fff', 'none'); town.wall(2.6, 1.3); pane(town, 0, 5.9, 0.5, 0.8, '#fff', 'none')

  town.front(); banner(town, 0, 14.05, 0, 2.3, ['#a85a4a', '#efe6d2', '#a85a4a'], 1.35)

  // plaza fountain, benches and lamps
  town.at(stand(PLAZA.x, PLAZA.z, height(PLAZA.x, PLAZA.z), 0))
  s.as('stone').tube('#ecdcbd', [0, 0.08, 0], 2.45, 0.3, 2.4, 24).tube('#f3e4c6', [0, 0.42, 0], 1.95, 0.7, 1.9, 24).as('plain').ring('#fff3dd', [0, 0.8, 0], 1.92, 0.13, [Math.PI / 2, 0, 0], 6, 28)
  s.tube('#62c9d6', [0, 0.74, 0], 1.83, 0.12, 1.83, 24).tube('#fff3dd', [0, 0.95, 0], 0.42, 0.5, 0.3, 12).tube('#fff3dd', [0, 1.5, 0], 0.2, 0.8, 0.26, 12).ball('#fff3dd', [0, 1.35, 0], [0.3, 0.18, 0.3]).tube('#fff3dd', [0, 1.98, 0], 0.3, 0.3, 1, 20).ring('#fff3dd', [0, 2.13, 0], 0.98, 0.07, [Math.PI / 2, 0, 0], 6, 24).tube('#62c9d6', [0, 2.12, 0], 0.93, 0.06, 0.93, 20).tube('#fff3dd', [0, 2.4, 0], 0.13, 0.6, 0.08, 10).ball('#fff3dd', [0, 2.76, 0], [0.16, 0.2, 0.16])
  for (let i = 0; i < 6; i++) { const a = i * 1.047, c = Math.cos(a), n = Math.sin(a); for (let k = 0; k < 6; k++) town.breeze.solid(drop(0.034, 0.085).translate(c * 0.98, 2.1, n * 0.98), k % 2 ? '#f2fdfd' : '#c4ecf0', () => [c * 0.34, 0.15, n * 0.34, DROP + k / 6 + i * 0.09]); f.tube('#eafcfb', [c * 1.2, 0.8, n * 1.2], 0.2, 0.03, 0.24, 10).ball('#e0c9a0', [c * 1.98, 0.42, n * 1.98], [0.14, 0.14, 0.14]) }
  for (let i = 0; i < 15; i++) { const a = i * 2.4; town.breeze.solid(drop(0.035, 0.05).translate(0, 2.9, 0), i % 3 ? '#f2fdfd' : '#c4ecf0', () => [Math.cos(a) * 0.62, 1.62, Math.sin(a) * 0.62, DROP + i / 15]) }
  for (let i = 0; i < 4; i++) { const a = i * 1.571 + 0.78; bench(s, Math.cos(a) * 4.4, Math.sin(a) * 4.4, -a - Math.PI / 2); BENCHES.push({ x: PLAZA.x + Math.cos(a) * 4.4, z: PLAZA.z + Math.sin(a) * 4.4, turn: -a - Math.PI / 2 }) }
  for (const { x, z, turn, odd } of promenade()) {
    if (brook(x, z) < 5 || !odd || blocked(x, z, 0.9) || (plan.kind !== 'bay' && roadDistance(x, z) < 1.9)) continue // lanterns stand in the gaps, see street.ts
    town.at(stand(x, z, height(x, z), turn))
    bench(s, 0, 0, 0); BENCHES.push({ x, z, turn })
  }

  // parasols and towels on the sand, and bunting across the square
  for (let i = 0, k = 0; i < 400 && k < 10; i++) {
    const r = rng(i + 7100), at = plan.sail ? beachAt(r(), plan.kind === 'bay' ? 4.2 + r() * 4 : plan.beach * (0.35 + r() * 0.4) + 1, -66, 58) : null
    if (!at) break
    const { x, z } = at
    if (OBSTACLES.some((o) => Math.hypot(o.x - x, o.z - z) < 3.4) || nearPier(x, 4) || brook(x, z) < 7 || Math.abs(x - GIFT.x) < 7) continue
    town.at(stand(x, z, height(x, z), r() * 6.3))
    const c = ['#b4604d', '#6f938c', '#d8c69e', '#c8a468'][k % 4]
    town.sized(0.65, 0, () => parasol(town, c, k % 3))
    OBSTACLES.push({ x, z, r: 0.75 })
    k++
  }
  {
    town.at(stand(PLAZA.x, PLAZA.z, height(PLAZA.x, PLAZA.z), 0))
    const post = Array.from({ length: 6 }, (_, i) => [Math.cos(i * 1.047 + 0.3) * 7.1, Math.sin(i * 1.047 + 0.3) * 7.1]), flags = ['#b4604d', '#cda65c', '#64899a', '#efe6d2', '#7a967e']
    post.forEach(([x, z], i) => {
      s.tube('#3d5f5a', [x, 2.2, z], 0.05, 4.8, 0.03, 7).tube('#3d5f5a', [x, 0.2, z], 0.1, 0.5, 0.06, 7).ball('#e8c25a', [x, 4.65, z], [0.06, 0.06, 0.06])
      const [u, w] = post[(i + 2) % 6], n = 20, face = Math.atan2(-(w - z), u - x)
      for (let k = 0; k <= n; k++) { const t = k / n, sag = 4.5 - Math.sin(t * Math.PI) * 0.9; town.breeze.solid(flag().rotateY(face).translate(x + (u - x) * t, sag, z + (w - z) * t), flags[(k + i) % 5], (_, y) => { const d = Math.max(0, sag - y); return [Math.sin(face) * d * 0.5, d * 0.12, Math.cos(face) * d * 0.5, k * 0.55 + i * 2] }); if (k) { const q = (k - 0.5) / n, s0 = 4.5 - Math.sin(((k - 1) / n) * Math.PI) * 0.9, len = Math.hypot(u - x, w - z) / n; f.box('#fff6e6', [x + (u - x) * q, (sag + s0) / 2, z + (w - z) * q], [len, 0.014, 0.014], [0, face, Math.atan2(sag - s0, len)]) } }
    })
  }

  // bridges where the roads cross the stream
  for (const b of BRIDGES) bridge(town, b)

  // piers, boats' home
  for (const [n, p] of PIERS.entries()) {
    town.at(stand(p.x, p.z, 0, 0))
    s.as('wood')
    // a ramp up from the sand
    const low = height(p.x, p.z + FOOT - RISE) + 0.03, tilt = Math.atan2(BOARDS - low, RISE), planks = 9, gap = RISE / planks
    for (let k = 0; k < planks; k++) { const t = (k + 0.5) / planks; s.box(['#dcb27c', '#cfa36c', '#e6c08c', '#c4966a'][(k * 5) % 4], [((k * 5) % 3 - 1) * 0.03, low + (BOARDS - low) * t - 0.06, FOOT - RISE + (k + 0.5) * gap], [2.5 + ((k * 7) % 5) * 0.04, 0.1, gap * 0.94], [-tilt, 0, 0]) }
    for (const px of [-0.95, 0.95]) s.box('#8f6444', [px, (low + BOARDS) / 2 - 0.2, FOOT - RISE / 2], [0.16, 0.2, Math.hypot(RISE, BOARDS - low)], [-tilt, 0, 0])
    const board = ['#dcb27c', '#cfa36c', '#e6c08c', '#c4966a']
    for (let k = 0; k < 40; k++) s.box(board[(k * 7 + (k >> 2)) % 4], [((k * 5) % 3 - 1) * 0.03, 0.98 + ((k * 3) % 4) * 0.008, -5.3 + k * 0.42], [2.6 + ((k * 7) % 5) * 0.04, 0.12, 0.385])
    for (let k = 0; k < 10; k++) s.box(board[(k * 3) % 4], [0, 0.98, 11.25 + k * 0.42], [6 + ((k * 7) % 3) * 0.05, 0.12, 0.385])
    for (const px of [-0.9, 0.9]) s.box('#8f6444', [px, 0.82, 3.5], [0.18, 0.22, 18])
    s.as('plain')
    for (const px of [-1.3, 1.3]) for (let k = -4; k < 11; k += 3) {
      s.tube('#8f6444', [px, -0.45, k], 0.17, 4.4, 0.15, 9); f.tube('#e8d6b6', [px, 1.78, k], 0.19, 0.08, 0.17, 9)
      f.ring('#e8dcc4', [px, 1.32, k], 0.18, 0.035, [Math.PI / 2, 0, 0], 5, 12).ring('#e8dcc4', [px, 1.24, k], 0.18, 0.035, [Math.PI / 2, 0, 0], 5, 12)
      if (k < 8) for (let q = 0; q < 6; q++) { const a = q / 6, e = (q + 1) / 6, ya = 1.55 - Math.sin(a * Math.PI) * 0.32, yb = 1.55 - Math.sin(e * Math.PI) * 0.32; f.box('#e8dcc4', [px, (ya + yb) / 2, k + (a + e) * 1.5], [0.045, 0.045, Math.hypot(0.5, yb - ya) + 0.02], [Math.atan2(ya - yb, 0.5), 0, 0]) }
      s.box('#8f6444', [px * 0.4, 0.3, k], [1.5, 0.1, 0.1], [0, 0, px > 0 ? 0.7 : -0.7])
    }
    for (const [px, pz] of [[-2.8, 11.4], [2.8, 11.4], [-2.8, 14.9], [2.8, 14.9], [0, 14.9]]) s.tube('#8f6444', [px, -0.45, pz], 0.17, 4, 0.15, 9)
    // a boathouse at the end, with a ladder, a lifebelt and a few crates
    const paint = n ? TRIM[n % TRIM.length] : '#2f9c95'
    town.at(stand(p.x, p.z, 0).multiply(new Matrix4().makeTranslation(0, 1.04, 13.4)))
    s.as('wood').box('#fffaf0', [0, 1, 0], [2.6, 2, 2]).as('plain'); tiled(town, 1.95, 2.6, 2, 0.95, paint, '#fffaf0', 'wood', false)
    for (const x of [-1, 1]) for (const z of [-1, 1]) s.box(paint, [x * 1.3, 1, z], [0.14, 2, 0.14])
    town.wall(Math.PI, 1); s.as('wood').box(paint, [0.5, 0.88, 0.05], [0.86, 1.72, 0.08]).as('plain'); pane(town, -0.62, 1.15, 0.6, 0.66, paint, 'none'); lantern(town, 0.5, 1.98)
    town.wall(Math.PI / 2, 1.3); pane(town, 0, 1.2, 0.7, 0.7, paint, 'open'); town.wall(-Math.PI / 2, 1.3)
    f.ring('#fffaf0', [0, 1.2, 0.08], 0.34, 0.1, [0, 0, 0], 7, 18); for (let q = 0; q < 4; q++) f.box('#e2574c', [Math.cos(q * 1.571) * 0.34, 1.2 + Math.sin(q * 1.571) * 0.34, 0.08], [0.23, 0.2, 0.23], [0, 0, q * 1.571])
    town.front(); banner(town, -2.55, 0, -1.6, 3.4, [['#5b7f96', '#efe6d2'], ['#c9a258', '#efe6d2', '#c9a258']][n % 2], 0.9)
    f.as('wood'); for (const [x, y, z, a] of [[-2.2, 0.26, 0.6, 0.2], [-2.3, 0.74, 0.55, 0.5], [2.3, 0.26, -0.9, -0.3]]) f.box('#c99a63', [x, y, z], [0.62, 0.48, 0.5], [0, a, 0])
    f.as('plain'); for (const x of [-0.24, 0.24]) f.box('#8f6444', [2.2 + x, -0.3, 1.72], [0.07, 2.6, 0.07]); for (let q = 0; q < 6; q++) f.box('#8f6444', [2.2, 0.6 - q * 0.36, 1.72], [0.5, 0.06, 0.07])
  }

  group.add(town.build())
  if (hall === 'clock') group.add(clockHands(stand(CHURCH.x, CHURCH.z, hy)))

  // ---- Things that are transformed as the bay heals ----
  const fy = height(FACTORY.x, FACTORY.z)
  const painted = material({ skin: true })
  const place = (shape: Shape, x: number, z: number, h: number, turn = 0, size = 1) => {
    const m = new Mesh(shape.build().scale(size, size, size), painted)
    stand(x, z, h, turn).decompose(m.position, m.quaternion, m.scale)
    m.castShadow = m.receiveShadow = true
    group.add(m)
    return m
  }
  const works = new Shape(true).as('brick').box('#c98a68', [0, 1.5, 0], [12, 7, 8]).as('plain').box('#e9d3b4', [0, 4.95, 0], [12.4, 0.3, 8.4]).box('#e9d3b4', [0, 0.2, 0], [12.3, 0.8, 8.3])
  for (let i = 0; i < 3; i++) {
    const x = -4 + i * 4
    works.as('tile').roof('#b95f4c', [x, 5.05, 0], 4.1, 2, 8.4).as('plain')
    for (const side of [1, -1]) { works.as('glass').box('#8fd0dc', [x, 2.6, side * 4.02], [2.6, 2.4, 0.06]).as('plain').box('#e9d3b4', [x, 3.95, side * 4.05], [3.1, 0.3, 0.2]).box('#e9d3b4', [x, 1.3, side * 4.08], [3, 0.2, 0.3]); for (let k = -2; k <= 2; k++) works.box('#5a6a68', [x + k * 0.65, 2.6, side * 4.05], [0.09, 2.4, 0.08]); for (let k = -1; k <= 1; k++) works.box('#5a6a68', [x, 2.6 + k * 0.6, side * 4.05], [2.6, 0.08, 0.08]) }
    for (const e of [-2, 2]) works.as('brick').box('#b87a5a', [x + e, 2.4, 4.08], [0.44, 5, 0.26]).as('plain')
  }
  place(works, FACTORY.x, FACTORY.z, fy)
  for (let i = 0; i < 26; i++) { const r = rng(i + 900); BEDS.push({ x: FACTORY.x + (r() - 0.5) * 11, z: FACTORY.z + (r() < 0.5 ? 4.2 : (r() - 0.5) * 7), h: fy + (i % 2 ? 5 : r() * 4), size: 0.6 + r() * 0.5, kind: i % 5 === 0 ? 'tree' : 'ivy', start: 0.4 + r() * 0.3 }) }
  const stacks = [-4.5, 0, 4.5].map((dx, i) => place(chimneyStack(), FACTORY.x + dx, FACTORY.z - 6 + (i % 2), height(FACTORY.x + dx, FACTORY.z - 6)))
  const turbines = TURBINES.map(({ x, z, size }) => {
    const mast = place(new Shape(true).tube('#fffdf7', [0, 5.6, 0], 0.42, 12.4, 0.2, 12).ball('#fffdf7', [0, 12, 0.2], [0.42, 0.42, 0.7]), x, z, height(x, z))
    const blades = new Shape(true)
    for (let i = 0; i < 3; i++) { const a = (i / 3) * 6.283; blades.box('#fffdf7', [Math.sin(a) * 2.7, Math.cos(a) * 2.7, 0], [0.42, 5.2, 0.09], [0, 0.25, -a]) }
    const rotor = new Mesh(blades.ball('#f2a63b', [0, 0, 0.1], [0.34, 0.34, 0.34]).build(), painted)
    rotor.position.set(0, 12, 0.95)
    rotor.castShadow = true
    mast.add(rotor)
    return { mast, rotor, size }
  })
  // things that turn slowly for the fun of it
  const wheels: { m: Mesh; speed: number }[] = []
  if (hall === 'wheel') {
    const rim = new Shape(true), n = 14, W = 8
    for (const side of [-0.9, 0.9]) {
      for (let i = 0; i < n * 2; i++) { const a = (i / (n * 2)) * 6.283; rim.box('#ffffff', [Math.cos(a) * W, Math.sin(a) * W, side], [0.26, 1.86, 0.26], [0, 0, a]) }
      for (let i = 0; i < n; i++) { const a = (i / n) * 6.283; rim.box(TRIM[0], [Math.cos(a) * W / 2, Math.sin(a) * W / 2, side], [W, 0.13, 0.13], [0, 0, a]) }
    }
    for (let i = 0; i < n; i++) { const a = (i / n) * 6.283; const x = Math.cos(a) * W, y = Math.sin(a) * W, c = ['#b4604d', '#cda65c', '#64899a', '#859a64'][i % 4]; rim.tube(c, [x, y, 0], 0.72, 1.2, 0.72, 16, [Math.PI / 2, 0, 0]).tube('#fffaf0', [x, y, 0], 0.1, 2, 0.1, 8, [Math.PI / 2, 0, 0]); for (const e of [-1, 1]) rim.as('glass').tube('#5fa8bd', [x, y, e * 0.61], 0.48, 0.05, 0.48, 14, [Math.PI / 2, 0, 0]).as('plain').ring('#fffaf0', [x, y, e * 0.63], 0.52, 0.06, [0, 0, 0], 5, 16) }
    const legs = new Shape(true).tube('#ffffff', [0, 9.6, 0], 0.55, 3.6, 0.55, 12, [Math.PI / 2, 0, 0]).box(look.ledge, [0, 0, 0], [8, 1.6, 5.4]).box(TRIM[0], [0, 1.4, 2.4], [2.2, 2, 1.2])
    for (const side of [-1.7, 1.7]) for (const lean of [-1, 1]) legs.box('#ffffff', [lean * 1.75, 4.8, side], [0.42, 10.4, 0.42], [0, 0, lean * 0.36])
    for (const side of [-1.7, 1.7]) for (const y of [2.6, 5.2]) legs.box('#ffffff', [0, y, side], [(9.6 - y) * 0.72, 0.2, 0.2])
    legs.as('wood'); for (let i = 0; i < 9; i++) legs.box('#cfa36c', [-3.6 + i * 0.9, 0.84, 0], [0.86, 0.08, 5.3]); legs.as('tile').roof(ROOFS[0], [0, 2.4, 2.4], 2.6, 0.7, 1.6).as('glass').box('#5fa8bd', [0, 1.75, 3.01], [1.2, 0.7, 0.06]).as('plain').box('#fffaf0', [0, 1.34, 3.06], [1.5, 0.08, 0.3])
    for (const z of [-2.6, 2.6]) for (let i = 0; i < 13; i++) if (z < 0 || Math.abs(i - 6) > 2) legs.box('#fffaf0', [-3.9 + i * 0.65, 1.2, z], [0.05, 0.7, 0.05])
    legs.box('#fffaf0', [0, 1.55, -2.6], [7.9, 0.06, 0.06]); for (const e of [-1, 1]) legs.box('#fffaf0', [e * 2.75, 1.55, 2.6], [2.3, 0.06, 0.06])
    const base = place(legs, CHURCH.x, CHURCH.z, hy, plan.side * 0.35), m = new Mesh(rim.build(), painted)
    m.position.set(0, 9.6, 0); m.castShadow = true; base.add(m); wheels.push({ m, speed: 0.12 })
  }
  if (plan.hill === 'windmills') for (const [dx, dz, size] of [[0, 0, 1.15], [-8.5, 2.5, 0.95], [7.5, 3.5, 0.9]] as const) {
    const x = RUIN.x + dx, z = RUIN.z + dz
    const mill = place(new Shape(true).as('stone').tube('#d9c3a0', [0, -0.4, 0], 2.5, 2.6, 2.3, 18).as('plaster').tube('#fffaf0', [0, 2.6, 0], 2.3, 8.4, 1.75, 18).as('plain').tube('#ecd9b4', [0, 6.72, 0], 1.95, 0.2, 1.95, 18).as('tile').cone(ROOFS[1], [0, 7.9, 0], 2.2, 2.4, 18).as('plain').box(TRIM[0], [0, 0.6, 2.2], [1.1, 2, 0.3]).box(look.glass[0], [0, 4.2, 2.02], [0.7, 0.9, 0.2]).tube('#8a6a4c', [0, 6.4, 1.9], 0.16, 1.3, 0.16, 8, [Math.PI / 2, 0, 0]), x, z, lowest(x, z, 2), 0.2)
    const sails = new Shape(true)
    for (let i = 0; i < 4; i++) { const a = i * 1.571; for (let k = 0; k < 6; k++) sails.box('#8a6a4c', [Math.sin(a) * (1.3 + k * 0.7) + Math.cos(a) * 0.5, Math.cos(a) * (1.3 + k * 0.7) - Math.sin(a) * 0.5, 0.08], [1, 0.06, 0.05], [0, 0, -a]); sails.box('#8a6a4c', [Math.sin(a) * 2.6, Math.cos(a) * 2.6, 0], [0.14, 5.2, 0.12], [0, 0, -a]).box('#fff6e2', [Math.sin(a) * 3 + Math.cos(a) * 0.5, Math.cos(a) * 3 - Math.sin(a) * 0.5, 0.03], [0.95, 4, 0.06], [0, 0, -a]) }
    const m = new Mesh(sails.build(), painted)
    m.position.set(0, 6.4, 2.6); m.castShadow = true; mill.add(m); mill.scale.multiplyScalar(size); wheels.push({ m, speed: 0.35 })
  }
  const rigShape = new Shape(true)
  for (const px of [-3, 3]) for (const pz of [-3, 3]) rigShape.tube('#d9723a', [px, 0, pz], 0.5, 11, 0.45, 10)
  for (const e of [-3, 3]) for (const k of [-1, 1]) rigShape.box('#c4622f', [0, 2.4, e], [7.4, 0.2, 0.2], [0, 0, k * 0.7]).box('#c4622f', [e, 2.4, 0], [0.2, 0.2, 7.4], [k * 0.7, 0, 0])
  for (let i = 0; i < 9; i++) for (const e of [-4.1, 4.1]) rigShape.box('#fff3dd', [-4.1 + i * 1.025, 6.25, e], [0.07, 0.95, 0.07]).box('#fff3dd', [e, 6.25, -4.1 + i * 1.025], [0.07, 0.95, 0.07])
  for (const y of [6.3, 6.72]) for (const e of [-4.1, 4.1]) rigShape.box('#fff3dd', [0, y, e], [8.3, 0.06, 0.06]).box('#fff3dd', [e, y, 0], [0.06, 0.06, 8.3])
  for (let i = 0; i < 3; i++) rigShape.as('glass').box('#5fa8bd', [-3.1 + i * 1.1, 7.3, 0.42], [0.66, 0.7, 0.06]).as('plain')
  rigShape.box('#e2a23c', [0, 5.4, 0], [8.4, 0.8, 8.4]).box('#e8e0d2', [-2, 7, -1.6], [3.4, 2.6, 4]).box('#c9573d', [2.4, 6.5, 2.4], [2.2, 1.5, 2.2])
  const derrick = new Shape(true)
  for (const [px, pz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) derrick.tube('#8c4a35', [px * 0.6, 4, pz * 0.6], 0.1, 8.2, 0.1, 5, [pz * 0.09, 0, -px * -0.09])
  for (let i = 0; i < 6; i++) { const w = 1.35 - i * 0.16, y = 0.8 + i * 1.3; for (const e of [-1, 1]) derrick.box('#8c4a35', [0, y, e * w / 2], [w, 0.1, 0.1]).box('#8c4a35', [e * w / 2, y, 0], [0.1, 0.1, w]).box('#8c4a35', [0, y + 0.62, e * w / 2], [Math.hypot(w, 1.2), 0.07, 0.07], [0, 0, (i % 2 ? 1 : -1) * Math.atan2(1.2, w)]).box('#8c4a35', [e * w / 2, y + 0.62, 0], [0.07, 0.07, Math.hypot(w, 1.2)], [(i % 2 ? 1 : -1) * Math.atan2(1.2, w), 0, 0]) }
  const rig = place(rigShape, RIG.x, RIG.z, 0)
  const derrickMesh = place(derrick, RIG.x + 2, RIG.z - 2, 5.8)
  if (!plan.sea) group.remove(rig, derrickMesh) // only the open sea has oil under it
  else for (let i = 0; i < 34; i++) { const r = rng(i + 700); BEDS.push({ x: RIG.x + (r() - 0.5) * 7.6, z: RIG.z + (r() - 0.5) * 7.6, h: 5.8, size: 0.6 + r() * 0.6, kind: i % 3 === 0 ? 'tree' : i % 3 === 1 ? 'flowers' : 'bush', start: 0.4 + r() * 0.3 }) }

  /** `fine` holds the little things on board, which are left out from far away; `tied` ones stay at the pier. */
  const boats: { m: Mesh; x: number; z: number; turn: number; fine?: Mesh; tied?: boolean }[] = []
  const RIGS = ['sloop', 'fishing', 'lateen', 'fishing'] as const
  const moor = (c: string, x: number, z: number, i: number) => { afloat(RIGS[plan.kind === 'oasis' ? 2 : (i + plan.city) % 4], c, x, z, i * 1.7, 0.65) }
  function afloat(kind: 'sloop' | 'fishing' | 'lateen' | 'rowing', c: string, x: number, z: number, turn: number, size: number, tied = false) {
    const [whole, bits] = BOATS[kind](c), m = place(whole, x, z, 0, turn, size), fine = bits && place(bits, x, z, 0, turn, size)
    m.userData.sails = true
    if (fine) { fine.userData.sails = true; fine.position.set(0, 0, 0); fine.quaternion.identity(); m.add(fine) }
    boats.push({ m, x, z, turn, fine: fine || undefined, tied })
  }
  if (plan.kind === 'bay') ([[-14, 34, '#a85a4a'], [2, 42, '#5f8c86'], [-30, 38, '#c9a258'], [34, 38, '#5b7f96']] as const).forEach(([x, z, c], i) => moor(c, x * plan.side, z + plan.out, i))
  else if (plan.wet) for (let i = 0, n = plan.kind === 'oasis' ? 1 : 4; i < 300 && boats.length < n; i++) {
    const r = rng(i + 8100), at = beachAt(r(), -(plan.kind === 'oasis' ? 7 : plan.kind === 'island' ? 12 + r() * 14 : 8 + r() * 5))!
    if (Math.hypot(at.x, at.z) > 100 || shore(at.x, at.z) > -6 || PIERS.some((p) => Math.abs(p.x - at.x) < 8 && Math.abs(p.z + 5 - at.z) < 17) || BRIDGES.some((b) => b.some((q) => Math.hypot(q.x - at.x, q.z - at.z) < 6)) || boats.some((o) => Math.hypot(o.x - at.x, o.z - at.z) < 22) || (plan.sea && Math.hypot(at.x - RIG.x, at.z - RIG.z) < 12)) continue
    moor(['#a85a4a', '#5f8c86', '#c9a258', '#5b7f96'][boats.length], at.x, at.z, boats.length)
  }
  // and rowing boats tied up beside the piers
  for (const [n, p] of PIERS.entries()) for (const [k, side] of [-1, 1].entries()) {
    const at = [5.6, 7.4, 3.8].map((z) => ({ x: p.x + side * 2.25, z: p.z + z + k * 0.5 })).find((o) => [-1.2, 0, 1.2].every((d) => bed(o.x, o.z + d) < -0.7 && shore(o.x, o.z + d) < -1))
    if (!at) continue
    afloat('rowing', ['#5f8c86', '#b4604d', '#c89c56', '#64899a'][(n * 2 + k + plan.city) % 4], at.x, at.z, k ? 0.04 : Math.PI - 0.05, 0.56, true)
    for (const d of [-0.75, 0, 0.75]) OBSTACLES.push({ x: at.x, z: at.z + d, r: 0.52 })
  }
  return { doors, group, stacks, turbines, wheels, rig, derrick: derrickMesh, boats }
}
function bridge(b: Builder, deck: Bridge) {
  const { big: s, small: f } = b, n = deck.length - 1, last = deck[n]
  const point = (i: number, side: number, up: number) => { const p = deck[i]; return [p.x - p.dz * side, p.h + up, p.z + p.dx * side] }
  /** A straight length of wood between two points. */
  const beam = (to: Shape, c: string, p: number[], q: number[], thick: number, wide: number, over = 0.04) => {
    const dx = q[0] - p[0], dz = q[2] - p[2], flat = Math.hypot(dx, dz)
    b.at(stand((p[0] + q[0]) / 2, (p[2] + q[2]) / 2, (p[1] + q[1]) / 2, Math.atan2(-dz, dx)))
    to.box(c, [0, 0, 0], [Math.hypot(flat, q[1] - p[1]) + over, thick, wide], [0, 0, Math.atan2(q[1] - p[1], flat)])
  }
  s.as('wood')
  for (let i = 0; i < n; i++) { // boards, a little uneven
    const p = deck[i], q = deck[i + 1], step = Math.hypot(q.x - p.x, q.z - p.z)
    b.at(stand((p.x + q.x) / 2, (p.z + q.z) / 2, (p.h + q.h) / 2 - 0.06 + ((i * 5) % 3) * 0.006, Math.atan2(-(q.z - p.z), q.x - p.x)))
    s.box(['#dcb27c', '#cfa36c', '#e6c08c', '#c4966a'][(i * 7) % 4], [0, 0, 0], [step * 0.93, 0.11, DECK * 2 + 0.16 + ((i * 3) % 4) * 0.05], [0, 0, Math.atan2(q.h - p.h, step)])
  }
  const posts: number[] = [], many = Math.max(4, Math.round(n / 3.4))
  for (let k = 0; k <= many; k++) posts.push(Math.round((k / many) * n))
  for (const side of [-DECK, DECK]) posts.forEach((i, k) => {
    s.as('wood'); b.at(stand(point(i, side, 0)[0], point(i, side, 0)[2], deck[i].h, Math.atan2(-deck[i].dz, deck[i].dx)))
    s.box('#8f6444', [0, 0.36, 0], [0.15, 1.05, 0.15]); f.as('plain').box('#e8d6b6', [0, 0.91, 0], [0.2, 0.06, 0.2])
    if (!k) return
    const o = posts[k - 1]
    beam(s, '#a97650', point(o, side, 0.8), point(i, side, 0.8), 0.09, 0.13); beam(s, '#a97650', point(o, side, 0.44), point(i, side, 0.44), 0.06, 0.06)
    beam(s, '#7d5638', point(o, side * 0.86, -0.2), point(i, side * 0.86, -0.2), 0.2, 0.16)
  })
  s.as('plain')
  for (const at of n < 50 ? [0.32, 0.68] : Array.from({ length: 9 }, (_, k) => (k + 1) / 10)) for (const side of [-1.3, 1.3]) { const i = Math.round(at * n), [x, h, z] = point(i, side, -0.2), foot = (n < 50 ? height(x, z) : bed(x, z)) - 0.5; if (h - foot > 0.6) { b.at(stand(x, z, foot, 0)); s.tube('#7d5638', [0, (h - foot) / 2, 0], n < 50 ? 0.12 : 0.2, h - foot, n < 50 ? 0.11 : 0.18, 8); if (n > 50 && side > 0) { b.at(stand(deck[i].x, deck[i].z, h - 0.1, Math.atan2(-deck[i].dz, deck[i].dx))); s.box('#7d5638', [0, 0, 0], [0.26, 0.26, 3.5]) } } }
  s.as('stone')
  for (const [p, way] of [[deck[0], -1], [last, 1]] as const) {
    const x = p.x + p.dx * way * RAMP, z = p.z + p.dz * way * RAMP; beam(s, '#cdb691', [p.x, p.h - 0.17, p.z], [x, height(x, z) - 0.14, z], 0.3, DECK * 2 + 0.1)
    b.at(stand(p.x, p.z, p.h, Math.atan2(-p.dz, p.dx))); s.box('#d9c3a0', [0, -0.62, 0], [0.75, 1.16, DECK * 2 + 0.5]) }
  s.as('plain')
}
function bench(s: Shape, x: number, z: number, turn: number) { // a seat 0.33 high
  const c = Math.cos(turn), n = Math.sin(turn), k = 0.64, at = (dx: number, y: number, dz: number): [number, number, number] => [x + (dx * 0.86 * c + dz * k * n), y * k, z + (dz * k * c - dx * 0.86 * n)], size = (w: number, h: number, d: number): [number, number, number] => [w > 1 ? w * 0.86 : w * k, h * k, d * k]
  for (let i = 0; i < 4; i++) s.box(i % 2 ? '#d2a06a' : '#c4925e', at(0, 0.52, -0.2 + i * 0.145), size(1.75, 0.06, 0.125), [0, turn, 0])
  for (let i = 0; i < 3; i++) s.box(i % 2 ? '#d2a06a' : '#c4925e', at(0, 0.72 + i * 0.155, -0.29 - i * 0.02), size(1.75, 0.13, 0.05), [0, turn, 0])
  for (const x of [-0.7, 0.7]) s.box('#3d5f5a', at(x, 0.46, 0), size(0.08, 0.07, 0.6), [0, turn, 0]).box('#3d5f5a', at(x, 0.2, 0.22), size(0.08, 0.5, 0.08), [0, turn, 0]).box('#3d5f5a', at(x, 0.55, -0.3), size(0.08, 1.1, 0.08), [0, turn, 0]).box('#3d5f5a', at(x, 0.76, 0.02), size(0.07, 0.06, 0.62), [0, turn, 0]).box('#3d5f5a', at(x, 0.62, 0.28), size(0.07, 0.28, 0.07), [0, turn, 0])
}
/** A window or doorway with a round head. `x`, `y` are the middle of its straight part. */
function arch(b: Builder, x: number, y: number, w: number, h: number, fill: string, door = false) {
  const { big: s, small: f } = b, top = y + h / 2, n = 7
  if (door) f.box('#5c3228', [x, y, 0.13], [0.05, h, 0.03])
  else s.as('glass').box(fill, [x, y, 0.03], [w, h, 0.06])
  s.tube(fill, [x, top, 0.03], w / 2, 0.06, w / 2, 16, [Math.PI / 2, 0, 0]).as('plain')
  for (const k of [-1, 1]) s.box('#efe0c2', [x + k * (w / 2 + 0.08), y, 0.07], [0.16, h, 0.18])
  for (let i = 0; i < n; i++) { const a = ((i + 0.5) / n) * Math.PI; s.box(i % 2 ? '#e4d0ae' : '#efe0c2', [x + Math.cos(a) * (w / 2 + 0.09), top + Math.sin(a) * (w / 2 + 0.09), 0.08], [(w * 1.75) / n + 0.05, 0.2, 0.2], [0, 0, a - Math.PI / 2]) }
  if (!door) { s.box('#efe0c2', [x, y - h / 2 - 0.06, 0.1], [w + 0.4, 0.13, 0.28]); f.box('#efe0c2', [x, y + w / 4, 0.08], [0.05, h + w / 2, 0.05]).box('#efe0c2', [x, y, 0.08], [w, 0.05, 0.05]) }
}
/** A striped parasol, with a towel, a sunbed or a bucket and spade beneath it. */
function parasol(b: Builder, c: string, what: number) {
  const { big: s, small: f } = b, n = 10, g = 6.2832 / n
  s.tube('#f4ead8', [0, 1.15, 0], 0.045, 2.6, 0.04, 6).ball('#f4ead8', [0, 2.75, 0], [0.07, 0.1, 0.07])
  for (let i = 0; i < n; i++) { // cloth panels, each with its own small flap
    const a = i * g, q = a + g, R = 1.4, m = 0.78, y0 = 2.18, y1 = 2.52, y2 = 2.68, p = (r: number, t: number, y: number) => [Math.cos(t) * r, y, Math.sin(t) * r]
    const A = p(R, a, y0), B = p(R, q, y0), C = p(m, a, y1), D = p(m, q, y1), T = [0, y2, 0], A2 = p(R + 0.01, a, y0 - 0.13), B2 = p(R + 0.01, q, y0 - 0.13), under = (v: number[]) => [v[0] * 0.985, v[1] - 0.025, v[2] * 0.985]
    const cloth = new BufferGeometry().setAttribute('position', new BufferAttribute(new Float32Array([B, A, C, B, C, D, D, C, T, B2, A2, A, B2, A, B, ...[A, B, C, C, B, D, C, D, T, A2, B2, A, A, B2, B].map(under)].flat()), 3))
    cloth.computeVertexNormals()
    s.add(cloth, i % 2 ? '#fff6e6' : c)
    f.box('#f4ead8', [Math.cos(a) * 0.68, 2.3, Math.sin(a) * 0.68], [1.4, 0.02, 0.02], [0, -a, -0.27])
  }
  if (what === 1) { // a slatted sunbed
    f.as('wood'); for (let i = 0; i < 9; i++) f.box('#dcb27c', [1.15, 0.34, -0.35 + i * 0.16], [0.7, 0.05, 0.12]); for (let i = 0; i < 5; i++) f.box('#dcb27c', [1.15, 0.4 + i * 0.1, -0.5 - i * 0.11], [0.7, 0.12, 0.05], [-0.85, 0, 0])
    f.as('plain'); for (const x of [0.84, 1.46]) f.box('#b98a5e', [x, 0.29, 0.25], [0.06, 0.07, 1.45]).box('#b98a5e', [x, 0.13, 0.85], [0.06, 0.3, 0.06]).box('#b98a5e', [x, 0.13, -0.4], [0.06, 0.3, 0.06]); s.box(c, [1.15, 0.39, 0.3], [0.6, 0.03, 1.25])
  } else {
    for (let i = 0; i < 7; i++) s.box(i % 2 ? '#fff6e6' : c, [1.1, 0.04 + (i % 2) * 0.004, -0.5 + i * 0.27], [0.85, 0.035, 0.27])
    if (what) f.tube(c, [-0.8, 0.16, 0.5], 0.12, 0.28, 0.17, 10).ring('#fff6e6', [-0.8, 0.32, 0.5], 0.16, 0.015, [0.5, 0, 0], 4, 12).box('#f0b23c', [-0.5, 0.12, 0.7], [0.05, 0.4, 0.03], [0.9, 0.3, 0]).cone('#e3c08a', [-1.05, 0.14, 0.75], 0.24, 0.3, 9)
    else f.ball('#fffaf0', [1.1, 0.15, -0.55], [0.3, 0.1, 0.16]).box('#8f6444', [0.45, 0.17, -0.3], [0.36, 0.3, 0.2], [0, 0.4, 0]).ring('#8f6444', [0.45, 0.36, -0.3], 0.1, 0.02, [0, 0.4, 0], 4, 10)
  }
}
/** A small sailing boat: a planked hull with a proper bow, seats, a tiller and rigging. */
/** Each kind of boat, and the small things on board where it has any. */
const BOATS: Record<'sloop' | 'fishing' | 'lateen' | 'rowing', (c: string) => [Shape, Shape?]> = {
  sloop: (c) => [boat(c).add(sail(), c, [0.02, 1.2, 0.2]).add(sail(), '#fffaf0', [-0.02, 1.2, 0.5], [1, 0.8, -0.6])],
  // a small trawler: a wheelhouse aft, a mast with a boom, and nets, crates and floats on deck
  fishing(c) {
    const b = hull(c), f = new Shape(true), CREAM = '#fffaf0', WOOD = '#a97745', DARK = '#8f6444', iron = '#4a5654', G = '#5fa8bd'
    b.as('wood').box(CREAM, [0, 1.16, -0.95], [1.16, 1.25, 1.15]).box(c, [0, 0.66, -0.95], [1.19, 0.26, 1.18]).box(darker(c, 0.9), [0, 1.84, -0.9], [1.42, 0.09, 1.5]).box(CREAM, [0, 1.9, -0.9], [1.3, 0.05, 1.38]).as('glass')
    for (const x of [-0.28, 0.28]) b.box(G, [x, 1.45, -0.37], [0.42, 0.4, 0.02]); for (const k of [-1, 1]) b.box(G, [k * 0.585, 1.45, -0.75], [0.02, 0.38, 0.42]).box(G, [k * 0.585, 1.45, -1.25], [0.02, 0.38, 0.32])
    b.as('plain').tube(WOOD, [0, 2, 0.55], 0.06, 3, 0.045, 8).box(WOOD, [0, 2.45, 1.25], [0.06, 0.06, 1.75], [-0.62, 0, 0]).tube(iron, [0.4, 2.2, -1.35], 0.07, 0.75, 0.07, 8).tube(iron, [0.4, 2.62, -1.35], 0.1, 0.12, 0.08, 8)
    for (const [z, y] of [[2.25, 0.95], [-0.5, 1.9]]) { const dy = 3.45 - y, dz = z - 0.55; b.box('#e8dcc4', [0, (3.45 + y) / 2, 0.55 + dz / 2], [0.018, Math.hypot(dy, dz), 0.018], [-Math.atan2(dz, dy), 0, 0]) }
    for (const x of [-0.28, 0.28]) { f.box(CREAM, [x, 1.66, -0.355], [0.48, 0.045, 0.04]).box(CREAM, [x, 1.24, -0.355], [0.48, 0.045, 0.04]); for (const k of [-0.23, 0.23]) f.box(CREAM, [x + k, 1.45, -0.355], [0.045, 0.44, 0.04]) }
    for (const k of [-1, 1]) for (const z of [-0.53, -0.97, -1.09, -1.42]) f.box(CREAM, [k * 0.6, 1.45, z], [0.03, 0.42, 0.045])
    // tyres along the side to keep her off the quay
    for (const k of [-1, 1]) for (const z of [-1.2, -0.1, 1]) f.ring('#3b3a3c', [k * (z > 0.5 ? 0.9 : 1.02), 0.47, z], 0.17, 0.06, [0, Math.PI / 2 - k * (z > 0.5 ? 0.35 : 0), 0], 6, 14).box('#e8dcc4', [k * (z > 0.5 ? 0.9 : 1), 0.68, z], [0.02, 0.24, 0.02])
    // a heap of net with its floats, fish crates, a lifebelt and a lamp
    for (let i = 0; i < 13; i++) f.ball(i % 3 ? '#5f8a7c' : '#4f7569', [-0.3 + Math.sin(i * 2.4) * 0.26, 0.6 + (i % 4) * 0.06, 1.15 + Math.cos(i * 2.4) * 0.3], [0.2, 0.11, 0.17], [0, i, 0]); for (let i = 0; i < 9; i++) f.ball(i % 2 ? '#d98338' : '#e9d9b8', [-0.3 + Math.sin(i * 1.9) * 0.36, 0.72 + (i % 3) * 0.05, 1.15 + Math.cos(i * 1.9) * 0.36], [0.06, 0.05, 0.06])
    f.as('wood'); for (const [x, y, z] of [[0.42, 0.55, 0.15], [0.42, 0.76, 0.17], [0.38, 0.55, 0.72]]) { f.box(DARK, [x, y - 0.07, z], [0.44, 0.03, 0.36]); for (const k of [-1, 1]) f.box('#c99a63', [x, y + 0.02, z + k * 0.17], [0.44, 0.14, 0.03]).box('#c99a63', [x + k * 0.21, y + 0.02, z], [0.03, 0.14, 0.34]); for (let i = 0; i < 4; i++) f.ball(i % 2 ? '#8ea5ab' : '#a9b9bc', [x - 0.13 + i * 0.09, y + 0.05, z], [0.035, 0.035, 0.13]) }
    f.as('plain').ring('#fffaf0', [0.6, 0.98, -0.98], 0.15, 0.045, [0, Math.PI / 2, 0], 6, 16); for (let q = 0; q < 4; q++) f.box('#d9573b', [0.6, 0.98 + Math.sin(q * 1.571) * 0.15, -0.98 + Math.cos(q * 1.571) * 0.15], [0.1, 0.1, 0.1], [q * 1.571, 0, 0])
    f.ball('#ffe9a8', [0, 2.02, -0.3], [0.08, 0.09, 0.08]).tube(iron, [0, 1.95, -0.3], 0.09, 0.05, 0.09, 8).ball('#c8503c', [-0.62, 1.97, -0.32], [0.05, 0.05, 0.05]).ball('#4f9a6c', [0.62, 1.97, -0.32], [0.05, 0.05, 0.05])
    for (let i = 0; i < 3; i++) f.ring('#d8c6a0', [0.05, 0.56 + i * 0.045, 1.75], 0.15, 0.024, [Math.PI / 2, 0, 0], 5, 14)
    f.box(c, [0, 3.38, 0.36], [0.02, 0.2, 0.36])
    return [b, f]
  },
  // the old kind, with one long slanting yard and a striped sail that bellies out
  lateen(c) {
    const b = hull(c), lo = [0, 1.15, 2.35], hi = [0, 5.1, -1.5], clew = [0.5, 1.3, -1.75], n = 7, at = (u: number, v: number) => [0, 1, 2].map((k) => { const top = lo[k] + (hi[k] - lo[k]) * u, foot = lo[k] + (clew[k] - lo[k]) * u; return top + (foot - top) * v + (k ? 0 : 0.5 * Math.sin(u * Math.PI * 0.85) * Math.sin(v * Math.PI)) })
    for (let i = 0; i < n; i++) { const p: number[] = []; for (let j = 0; j < 5; j++) { const A = at(i / n, j / 5), B = at((i + 1) / n, j / 5), C = at((i + 1) / n, (j + 1) / 5), D = at(i / n, (j + 1) / 5); p.push(...A, ...B, ...C, ...A, ...C, ...D, ...A, ...C, ...B, ...A, ...D, ...C) } const g = new BufferGeometry().setAttribute('position', new BufferAttribute(new Float32Array(p), 3)); g.computeVertexNormals(); b.add(g, i % 2 ? c : '#fffaf0') }
    const dy = hi[1] - lo[1], dz = hi[2] - lo[2]
    b.tube('#a97745', [0, 2, 0.5], 0.075, 3.1, 0.06, 8).tube('#b98a5e', [-0.05, (lo[1] + hi[1]) / 2, (lo[2] + hi[2]) / 2], 0.05, Math.hypot(dy, dz) + 0.5, 0.035, 7, [Math.atan2(dz, dy), 0, 0])
    for (const x of [-0.85, 0.85]) b.box('#e8dcc4', [x / 2, 2.05, 0.3], [0.018, Math.hypot(2.9, x), 0.018], [0.13, 0, Math.atan2(x, 2.9)])
    b.box('#e8dcc4', [0.25, 1, -1.85], [0.016, 0.75, 0.016], [0, 0, -0.65])
    const f = new Shape(true); f.as('plain'); for (let i = 0; i < 3; i++) f.ring('#d8c6a0', [0.1, 0.56 + i * 0.045, 1.6], 0.15, 0.024, [Math.PI / 2, 0, 0], 5, 14)
    f.as('wood'); for (const x of [-0.3, -0.18]) f.tube('#b98a5e', [x, 0.72, -0.1], 0.03, 2.5, 0.03, 6, [Math.PI / 2 - 0.02, 0, 0]).box('#d9b98c', [x, 0.72, -1.25], [0.13, 0.03, 0.5]); f.as('plain')
    f.tube('#a9824e', [0.4, 0.55, 0.3], 0.16, 0.24, 0.2, 12); for (let i = 0; i < 6; i++) f.ball('#8ea5ab', [0.4 + Math.cos(i * 2.4) * 0.09, 0.69, 0.3 + Math.sin(i * 2.4) * 0.08], [0.04, 0.035, 0.12], [0, i, 0])
    return [b, f]
  },
  rowing(c) {
    const b = hull(c), f = new Shape(true); f.as('wood')
    for (const k of [-1, 1]) { f.tube('#c99a63', [k * 0.34, 0.8, 0.1], 0.036, 3, 0.03, 7, [Math.PI / 2, 0, k * 0.07]).box('#e6c08c', [k * 0.24, 0.8, -1.5], [0.2, 0.035, 0.62], [0, k * -0.07, 0]); f.box('#a97745', [k * 0.93, 0.78, 0.1], [0.07, 0.16, 0.3]) }
    f.as('plain'); for (let i = 0; i < 3; i++) f.ring('#d8c6a0', [0, 0.5 + i * 0.05, 1.6], 0.2, 0.03, [Math.PI / 2, 0, 0], 5, 14)
    f.tube('#a9b2ae', [0.45, 0.58, -0.75], 0.13, 0.26, 0.17, 12).ring('#7f8a86', [0.45, 0.7, -0.75], 0.17, 0.012, [Math.PI / 2, 0, 0], 4, 14)
    // the rope that ties her up
    for (let i = 0; i < 6; i++) { const t = i / 6, y = (q: number) => 0.95 + q * 0.9 - Math.sin(q * Math.PI) * 0.35, x = (q: number) => -q * 1.45; f.box('#e8dcc4', [x(t + 1 / 12), (y(t) + y(t + 1 / 6)) / 2, 2.15 - t * 0.6], [0.035, Math.hypot(x(1 / 6), y(t + 1 / 6) - y(t)) + 0.03, 0.035], [0, 0, Math.atan2(-x(1 / 6), y(t + 1 / 6) - y(t))]) }
    return [b, f]
  },
}
/** The sloop: a hull with a mast, a boom and a tiller. */
function boat(color: string) {
  const b = hull(color)
  b.tube('#a97745', [0, 3, 0.3], 0.065, 5, 0.04, 8).tube('#a97745', [0, 1.12, -0.6], 0.045, 1.9, 0.045, 7, [Math.PI / 2, 0, 0]).box('#8f6444', [0, 0.95, -1.8], [0.05, 0.05, 0.8], [0.2, 0, 0])
  for (const [x, z] of [[0, 2.3], [0.85, 0.2], [-0.85, 0.2]]) { const dy = 4.6, dz = z - 0.3, len = Math.hypot(x, dy, dz); b.box('#e8dcc4', [x / 2, 3.1, 0.3 + dz / 2], [0.018, len, 0.018], [-Math.atan2(dz, dy) , 0, Math.atan2(x, dy)]) }
  return b.box(color, [0, 5.42, 0.12], [0.02, 0.2, 0.36])
}
function hull(color: string) {
  const b = new Shape(true), n = 10, rim: number[][][] = [], tri: number[][] = [], band: number[][] = []
  for (let i = 0; i <= n; i++) {
    const t = i / n, z = -2.1 + t * 4.5, w = 0.98 * Math.sqrt(Math.max(0, 1 - Math.max(0, (t - 0.32) / 0.68) ** 2.2)) * (0.78 + Math.min(t, 0.32) * 0.69), y = 0.66 + 0.32 * (t - 0.4) ** 2 * 2.2
    rim.push([[w, y, z], [w * 0.97, y - 0.2, z], [w * 0.66, 0.05, z - t * 0.12], [0, -0.35, z - t * 0.3]])
  }
  const quad = (to: number[][], a: number[], c: number[], d: number[], e: number[]) => to.push(a, c, d, a, d, e), flip = (p: number[]) => [-p[0], p[1], p[2]]
  for (let i = 0; i < n; i++) { const p = rim[i], q = rim[i + 1]; for (let k = 0; k < 3; k++) { const to = k ? tri : band; quad(to, p[k], p[k + 1], q[k + 1], q[k]); quad(to, flip(p[k + 1]), flip(p[k]), flip(q[k]), flip(q[k + 1])) } }
  const s0 = rim[0]; for (let k = 0; k < 3; k++) quad(tri, flip(s0[k]), flip(s0[k + 1]), s0[k + 1], s0[k])
  const deck: number[][] = [], low = (p: number[]) => [p[0] * 0.93, p[1] - 0.26, p[2]]
  for (let i = 0; i < n; i++) { const p = low(rim[i][0]), q = low(rim[i + 1][0]), P = rim[i][0], Q = rim[i + 1][0]; quad(deck, flip(p), p, q, flip(q)); quad(deck, P, Q, q, p); quad(deck, flip(Q), flip(P), flip(p), flip(q)) }
  const mesh = (v: number[][]) => { v.reverse(); const g = new BufferGeometry().setAttribute('position', new BufferAttribute(new Float32Array(v.flat()), 3)); g.computeVertexNormals(); return g }
  b.as('wood').add(mesh(tri), '#fffaf0').add(mesh(deck), '#d2a06a').as('plain').add(mesh(band), color)
  for (const z of [-1.35, 0.95]) b.box('#b98a5e', [0, 0.62, z], [1.5, 0.07, 0.34])
  return b.box('#8f6444', [0, 0.35, -2.2], [0.06, 1.1, 0.24])
}
/** A tall brick chimney with iron bands. */
function chimneyStack() {
  const b = new Shape(true).as('brick').tube('#b5533f', [0, 6, 0], 1.25, 14, 0.85, 18).box('#a24a38', [0, 0.2, 0], [3, 2, 3]).as('plain').tube('#fff3dd', [0, 11, 0], 0.98, 1, 0.94, 18).tube('#7a4a3c', [0, 12.9, 0], 0.9, 0.3, 1.02, 18).tube('#5c4a43', [0, 13.1, 0], 1.04, 0.2, 1.04, 18)
  for (const y of [3, 6, 9]) b.tube('#5a5250', [0, y, 0], 1.29 - y * 0.0286, 0.12, 1.29 - y * 0.0286, 18)
  for (let i = 0; i < 24; i++) b.box('#5a5250', [0, 1.6 + i * 0.46, 1.3 - (1.6 + i * 0.46) * 0.0286], [0.4, 0.04, 0.12])
  return b
}
/** Hands for all four faces of the clock tower, set to the real time of day. */
function clockHands(m: Matrix4) {
  const group = new Group(), dark = material({ skin: true }), hand = (long: number, wide: number, z: number) => new Shape(true).box('#3a4152', [0, long * 0.42, z], [wide, long, 0.05]).box('#3a4152', [0, long * 0.8, z], [wide * 1.7, wide * 1.7, 0.045], [0, 0, 0.785]).build()
  const small = hand(0.92, 0.13, 0.27), big = hand(1.32, 0.09, 0.32), all: { x: Mesh; hour: boolean }[] = []
  const set = () => { const d = new Date(), min = d.getMinutes() + d.getSeconds() / 60; for (const { x, hour } of all) x.rotation.z = -(hour ? ((d.getHours() % 12) + min / 60) / 12 : min / 60) * Math.PI * 2 }
  for (let i = 0; i < 4; i++) {
    const face = new Group(); face.applyMatrix4(m.clone().multiply(new Matrix4().makeRotationY((i * Math.PI) / 2)).multiply(new Matrix4().makeTranslation(0, 15, 2)))
    for (const hour of [true, false]) { const x = new Mesh(hour ? small : big, dark); x.onBeforeRender = set; all.push({ x, hour }); face.add(x) }
    group.add(face)
  }
  set()
  return group
}
/** One flag of the bunting, as a single layer of cloth. */
function flag() {
  const p = [-0.11, 0, 0, 0, -0.25, 0, 0.11, 0, 0]
  const g = new BufferGeometry().setAttribute('position', new BufferAttribute(new Float32Array(p), 3))
  g.computeVertexNormals()
  return g
}
/** A drop of water. It catches the light from every side. */
function drop(r: number, long: number) { const g = new IcosahedronGeometry(1, 0).scale(r, long, r), n = g.attributes.normal; for (let i = 0; i < n.count; i++) n.setXYZ(i, 0, 1, 0); return g }
const circle = () => new CylinderGeometry(1, 1, 1, 20).rotateX(Math.PI / 2)
function boulder(seed: number, detail = 0) {
  const r = rng(seed), g = new IcosahedronGeometry(1, detail), p = g.attributes.position, at = new Map<string, number>()
  for (let i = 0; i < p.count; i++) {
    const k = `${p.getX(i).toFixed(2)},${p.getY(i).toFixed(2)},${p.getZ(i).toFixed(2)}`
    if (!at.has(k)) at.set(k, (detail ? 0.86 : 0.72) + r() * (detail ? 0.24 : 0.5))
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
