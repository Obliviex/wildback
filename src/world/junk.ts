// 200 pieces of rubbish, one for each minute, and the litter and heaps that fade with them.
import { BufferGeometry, Color, Group, IcosahedronGeometry, InstancedMesh, LatheGeometry, Matrix4, PlaneGeometry, Vector2, Vector3 } from 'three'
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js'
import { coast, height, rng, stand } from './globe.ts'
import { material, shadowMaterial, thin } from './heal.ts'
import { blocked, JUNK, PLAZA } from './layout.ts'
import { Shape, type V3 } from './shape.ts'

// One unit is about a metre and people are 1.7 tall, so everything here keeps its real size. Small things come in piles.
const lathe = (points: [number, number][], steps = 14) => new LatheGeometry(points.map(([r, y]) => new Vector2(r, y)), steps)
const TYRE = lathe([[0.2, -0.08], [0.29, -0.115], [0.36, -0.1], [0.385, -0.045], [0.385, 0.045], [0.36, 0.1], [0.29, 0.115], [0.2, 0.08]], 14)
const DRUM = lathe([[0, 0], [0.295, 0], [0.285, 0.05], [0.285, 0.27], [0.302, 0.295], [0.285, 0.32], [0.285, 0.56], [0.302, 0.585], [0.285, 0.61], [0.285, 0.83], [0.3, 0.86], [0.3, 0.885], [0.27, 0.885], [0, 0.85]], 12)
const BOTTLE = lathe([[0, 0], [0.045, 0.004], [0.045, 0.19], [0.014, 0.265], [0.014, 0.3], [0, 0.3]], 6), LABEL = lathe([[0.047, 0.05], [0.047, 0.13]], 6)
const CAN = lathe([[0, 0], [0.032, 0], [0.034, 0.112], [0, 0.118]], 7)
const TIN = lathe([[0, 0], [0.13, 0], [0.13, 0.27], [0.138, 0.28], [0.138, 0.3], [0.115, 0.3], [0, 0.268]], 10)
const swell = (x: number, y: number, z: number, n: number) => Math.sin(x * 3.1 + n * 1.7) * Math.sin(y * 2.7 + n * 2.3) * Math.sin(z * 3.3 + n) + 0.5 * Math.sin(x * 7.3 + z * 5.1 + n * 3.1) * Math.sin(y * 6.7 - x * 2.2 + n)
/** A soft lump that has slumped onto the ground; `neck` gathers the top like a tied bag. */
function lump(n: number, rough = 0.16, neck = 0, detail = 2) {
  const g = new IcosahedronGeometry(1, detail)
  g.deleteAttribute('uv'); g.deleteAttribute('normal')
  const m = mergeVertices(g), p = m.attributes.position, v = new Vector3()
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i)
    const top = Math.max(0, v.y - 0.72) / 0.28
    v.multiplyScalar(1 + rough * swell(v.x, v.y, v.z, n))
    if (neck) { const k = 1 - 0.72 * Math.min(1, top * 1.5); v.x *= k; v.z *= k; v.y += neck * top }
    if (v.y < -0.45) { v.y = -0.45 - (v.y + 0.45) * -0.12; v.x *= 1.1; v.z *= 1.1 }
    p.setXYZ(i, v.x, v.y + 0.5, v.z)
  }
  m.computeVertexNormals()
  return m
}
// coarser copies for the heaps, where only a corner of each thing shows
const ROUGH = { bag: [1, 2, 3].map((n) => lump(n * 5, 0.13, 0.12, 1)), tyre: lathe([[0.2, -0.09], [0.36, -0.1], [0.385, 0], [0.36, 0.1], [0.2, 0.09]], 11), drum: lathe([[0, 0], [0.29, 0], [0.29, 0.88], [0, 0.86]], 10) }
const BAGS = [1, 2, 3].map((n) => lump(n * 5, 0.13, 0.12)), WADS = [4, 5].map((n) => lump(n * 3, 0.42, 0, 1))
/** A sheet of something thin that has curled. */
function sheet(n: number, curl: number) {
  const g = new PlaneGeometry(1, 1, 2, 2).rotateX(-Math.PI / 2), p = g.attributes.position
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i); p.setY(i, Math.max(0, x * x * curl + swell(x * 2, n, z * 2, n) * curl * 0.35) + 0.015) }
  const back = g.clone().scale(1, -1, 1).translate(0, 0, 0), q = back.attributes.position
  for (let i = 0; i < q.count; i++) q.setY(i, p.getY(i) - 0.006)
  g.computeVertexNormals(); back.computeVertexNormals()
  return [g, back]
}
const SHEETS = [sheet(1, 0.5), sheet(2, 0.9), sheet(6, 0.25)]
const lay = (s: Shape, n: number, color: string, at: V3, size: V3, turn?: V3) => { for (const g of SHEETS[n % 3]) s.add(g, color, at, size, turn); return s }
const pick = <T,>(r: () => number, list: readonly T[]) => list[Math.floor(r() * list.length)]

/** Dirt gathers low down, dust settles on top and paint fades unevenly, so nothing looks new. */
function worn(s: Shape, n = 0, dirt = 0.5, reach = 0.55): BufferGeometry {
  const g = s.build(), p = g.attributes.position, c = g.attributes.color, m = g.attributes.normal, k = new Color(), dust = new Color('#a8977d'), mud = new Color('#54483c')
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), low = Math.max(0, 1 - y / reach), blot = swell(x * 1.6, y * 1.9, z * 1.6, n + 4)
    k.fromBufferAttribute(c, i).lerp(mud, Math.min(0.8, low * low * dirt + Math.max(0, blot) * 0.18)).lerp(dust, Math.max(0, m.getY(i)) * 0.16 + 0.04).multiplyScalar(1 + blot * 0.09)
    c.setXYZ(i, k.r, k.g, k.b)
  }
  return g
}

const S = () => new Shape(), HALF = Math.PI / 2
const RUBBER = ['#38363a', '#403e41', '#33323a'], BAG = ['#33363d', '#3b3f45', '#2f3237', '#4c5450', '#6b7078'], CARD = ['#ab8359', '#9b7650', '#b8916a'], GLASS = ['#7d9c8c', '#8fa9a6', '#a9b8b4', '#6f8f78', '#a08b62'], TINS = ['#a5564a', '#8d9298', '#5f7f92', '#b0a083', '#78876a', '#9aa0a2'], PAPER = ['#cfc5b0', '#c2b79f', '#d6cfbf', '#a9a18f', '#8f9a9c'], TIMBER = ['#94785a', '#836a50', '#a18869', '#75614c']
const bag = (s: Shape, n: number, at: V3, w: number, h: number, turn = 0) => s.add(BAGS[n % 3], BAG[n % 5], at, [w, h, w * 0.92], [0, turn, 0])
  .tube('#b3a06a', [at[0], at[1] + h * 1.42, at[2]], w * 0.26, h * 0.07, w * 0.24, 7).cone(BAG[n % 5], [at[0] + w * 0.1, at[1] + h * 1.62, at[2]], w * 0.3, h * 0.36, 5, [Math.PI + 0.35, turn, 0.3]).cone(BAG[n % 5], [at[0] - w * 0.12, at[1] + h * 1.6, at[2] + w * 0.05], w * 0.26, h * 0.32, 5, [Math.PI - 0.3, turn, -0.4])
const tyre = (s: Shape, n: number, at: V3, turn: V3 = [0, 0, 0], size = 1) => s.add(TYRE, RUBBER[n % 3], at, [size, size, size], turn)
/** A cardboard box standing open. */
function carton(s: Shape, n: number, x: number, z: number, w: number, h: number, d: number, turn: number, y = 0) {
  const c = CARD[n % 3], o = Math.cos(turn), q = Math.sin(turn), at = (a: number, b: number, up: number): V3 => [x + a * o + b * q, y + up, z - a * q + b * o]
  s.box(c, at(0, 0, 0.02), [w, 0.03, d], [0, turn, 0]).box('#6d5337', at(0, 0, h * 0.55), [w - 0.05, 0.02, d - 0.05], [0, turn, 0])
  for (const k of [-1, 1]) {
    s.box(c, at((k * w) / 2, 0, h / 2), [0.025, h, d], [0, turn, 0]).box(c, at(0, (k * d) / 2, h / 2), [w, h, 0.025], [0, turn, 0])
    s.box(CARD[(n + 1) % 3], at(k * (w / 2 + h * 0.13), 0, h - 0.02), [h * 0.32, 0.02, d * 0.96], [0, turn, k * (-0.35 - (n % 3) * 0.25)])
  }
  return s.box('#c9b48f', at(0, d / 2 + 0.015, h * 0.5), [0.07, h * 0.98, 0.006], [0, turn, 0])
}
function crate(s: Shape, x: number, y: number, z: number, w: number, h: number, turn: number, color = 0) {
  const o = Math.cos(turn), q = Math.sin(turn), at = (a: number, b: number, up: number): V3 => [x + a * o + b * q, y + up, z - a * q + b * o]
  for (const k of [-1, 1]) for (const e of [-1, 1]) s.box(TIMBER[3], at((k * (w - 0.08)) / 2, (e * (w - 0.08)) / 2, h / 2), [0.07, h, 0.07], [0, turn, 0])
  for (let i = 0; i < 4; i++) {
    const up = ((i + 0.5) * h) / 4, c = TIMBER[(i + color) % 3]
    for (const k of [-1, 1]) if ((i * 3 + k + color) % 7) { s.box(c, at(0, (k * w) / 2, up), [w, h * 0.2, 0.025], [0, turn, 0]); s.box(c, at((k * w) / 2, 0, up), [0.025, h * 0.2, w], [0, turn, 0]) }
  }
  return s.box(TIMBER[1], at(0, 0, 0.05), [w - 0.04, 0.04, w - 0.04], [0, turn, 0])
}
/** Bottles, cans and the like lying about in a pool that thins towards its edge. */
function strew(s: Shape, seed: number, n: number, wide: number, put: (s: Shape, r: () => number, x: number, y: number, z: number, i: number) => void) {
  const r = rng(seed)
  for (let i = 0; i < n; i++) { const a = r() * 6.283, q = wide * r() ** 0.8, y = Math.max(0, 0.26 - q * 0.4) * r(); put(s, r, Math.cos(a) * q, y, Math.sin(a) * q, i) }
  return s
}
const bottle = (s: Shape, r: () => number, x: number, y: number, z: number, i: number) => { const k = 0.95 + r() * 0.55, t = r() * 6.283; s.add(BOTTLE, GLASS[i % 5], [x, y + 0.045 * k, z], [k, k, k], [HALF, 0, t]); if (i % 3) s.add(LABEL, pick(r, ['#b9b2a4', '#7b8f9c', '#a86a58']), [x, y + 0.045 * k, z], [k, k, k], [HALF, 0, t]) }
const can = (s: Shape, r: () => number, x: number, y: number, z: number, i: number) => { const k = 1.05 + r() * 0.3; s.add(CAN, TINS[i % 6], [x, y + 0.036, z], [k * (0.65 + r() * 0.35), k * (0.6 + r() * 0.4), k], [HALF, r() * 0.4, r() * 6.283]) }

function wreck() { // a small hatchback on its rims
  const s = S(), P = '#9c5b4b', D = '#7f4a3e', W = '#46525a', K = '#2f3034'
  s.box(P, [0, 0.62, 0], [1.56, 0.36, 3.5]).box(D, [0, 0.4, 0], [1.44, 0.16, 3.1]).box(P, [0, 0.84, 1.24], [1.46, 0.1, 0.98], [0.06, 0, 0.03]).box(P, [0, 1.32, -0.42], [1.22, 0.07, 1.42]).box(P, [0, 0.86, -1.5], [1.42, 0.12, 0.4])
  s.box(W, [0, 1.07, 0.55], [1.22, 0.5, 0.03], [-0.62, 0, 0]).box(W, [0, 1.08, -1.24], [1.2, 0.48, 0.03], [0.42, 0, 0])
  for (const k of [-1, 1]) {
    s.box(W, [k * 0.665, 1.07, -0.38], [0.025, 0.4, 1.5], [0, 0, k * 0.17])
    for (const [z, t] of [[0.58, -0.62], [-0.32, 0], [-1.24, 0.42]] as const) s.box(P, [k * 0.665, 1.08, z], [0.055, 0.54, 0.07], [t, 0, k * 0.17])
    s.box(D, [k * 0.785, 0.64, 0.42], [0.012, 0.36, 0.016]).box(D, [k * 0.785, 0.64, -0.5], [0.012, 0.36, 0.016]).box('#a9a59b', [k * 0.795, 0.74, -0.34], [0.02, 0.03, 0.15]).box(K, [k * 0.785, 0.5, 0], [0.02, 0.07, 3.3])
    for (const z of [1.08, -1.08]) {
      s.add(lathe([[0, -0.03], [0.36, -0.03], [0.37, 0.03], [0, 0.03]], 14), K, [k * 0.765, 0.46, z], [1, 1, 1], [0, 0, HALF])
      if (k < 0 || z < 0) s.add(TYRE, RUBBER[0], [k * 0.74, 0.33, z], [0.86, 0.86, 0.86], [0, 0, HALF]).add(lathe([[0, -0.02], [0.17, -0.03], [0.18, 0.03], [0.07, 0.05], [0, 0.05]], 10), '#8d8c88', [k * 0.78, 0.33, z], [1, 1, 1], [0, 0, k * -HALF])
      else s.tube('#77716a', [k * 0.72, 0.3, z], 0.17, 0.12, 0.17, 10, [0, 0, HALF])
    }
    s.tube('#c9c3b2', [k * 0.55, 0.68, 1.755], 0.13, 0.05, 0.13, 12, [HALF, 0, 0]).box('#8a4038', [k * 0.6, 0.72, -1.755], [0.2, 0.13, 0.03])
  }
  s.box('#83827e', [0.06, 0.46, 1.82], [1.6, 0.13, 0.1], [0, 0.05, 0.09]).box('#83827e', [0, 0.48, -1.8], [1.58, 0.13, 0.1]).box(K, [0, 0.66, 1.752], [0.62, 0.13, 0.03]).box('#c7c0ac', [0, 0.6, -1.765], [0.42, 0.1, 0.02])
  return tyre(s, 1, [1.25, 0.12, 0.95], [0.1, 0, 0.08], 0.86)
}
function trolley() {
  const s = S(), M = '#8c908f'
  for (let i = 0; i < 9; i++) { const x = -0.26 + i * 0.065; s.box(M, [x, 0.5, 0], [0.011, 0.012, 0.8]).box(M, [x, 0.74, 0.44], [0.011, 0.44, 0.011], [0.12, 0, 0]).box(M, [x, 0.74, -0.42], [0.011, 0.48, 0.011]) }
  for (const x of [-0.29, 0.29]) { for (let i = 0; i < 11; i++) s.box(M, [x, 0.73, -0.4 + i * 0.082], [0.011, 0.46, 0.011]); for (const y of [0.52, 0.66, 0.8, 0.97]) s.box(M, [x, y, 0], [0.016, y > 0.9 ? 0.026 : 0.012, 0.9]) }
  for (const y of [0.62, 0.8, 0.97]) s.box(M, [0, y, 0.46], [0.58, 0.014, 0.014]).box(M, [0, y, -0.42], [0.58, 0.014, 0.014])
  s.tube('#9b5a44', [0, 1.04, -0.5], 0.02, 0.6, 0.02, 7, [0, 0, HALF])
  for (const x of [-0.25, 0.25]) { s.box(M, [x, 0.3, 0], [0.025, 0.025, 0.9], [0.1, 0, 0]).box(M, [x, 0.42, -0.36], [0.022, 0.26, 0.022], [0.3, 0, 0]); for (const z of [-0.4, 0.4]) s.tube('#38383c', [x, 0.075, z], 0.07, 0.035, 0.07, 9, [0, 0, HALF]).box(M, [x, 0.17, z], [0.03, 0.15, 0.05]) }
  s.add(BAGS[0], BAG[0], [0.02, 0.44, 0.1], [0.27, 0.36, 0.32]).add(BAGS[1], BAG[3], [-0.04, 0.6, -0.2], [0.22, 0.28, 0.2]).add(BAGS[2], BAG[4], [0.62, -0.02, 0.35], [0.28, 0.3, 0.27])
  carton(s, 1, -0.68, -0.3, 0.42, 0.3, 0.36, 0.5)
  return strew(s, 91, 7, 1, can)
}
const built = [
  () => { // old tyres, some stacked and one leaning
    const s = S()
    for (let i = 0; i < 4; i++) tyre(s, i, [Math.sin(i * 2.4) * 0.05, 0.115 + i * 0.225, Math.cos(i * 2.1) * 0.05], [i * 0.02, i, 0])
    tyre(s, 2, [0.72, 0.115, 0.22]); tyre(s, 0, [0.7, 0.34, 0.27], [0.06, 1, 0.09]); tyre(s, 1, [-0.55, 0.35, 0.22], [0.1, 0.3, 1.18]); return tyre(s, 1, [0.1, 0.13, 0.86], [0.09, 0, 0])
  },
  () => { // oil drums
    const s = S(), drum = (c: string, at: V3, t?: V3) => s.add(DRUM, c, at, [1, 1, 1], t)
    drum('#a3613f', [0, 0, 0]); drum('#5d7a82', [0.64, 0, 0.12]); drum('#8f7a4c', [0.28, 0.01, -0.58]); drum('#8a5540', [-0.75, 0.3, 0.62], [HALF, 0, 0.9]); drum('#6f8067', [0.3, 0.886, -0.2], [0, 1, 0])
    s.tube('#4a4540', [0.1, 0.893, 0.13], 0.04, 0.03, 0.04, 7).tube('#4a4540', [0.7, 0.86, 0.25], 0.04, 0.05, 0.04, 7)
    s.add(lump(9, 0.5, 0, 1), '#2b2829', [-0.2, 0, 0.95], [0.8, 0.02, 0.5])
    return s.tube('#6d6459', [0.95, 0.05, 0.75], 0.035, 1.5, 0.035, 7, [HALF, 0, 0.8])
  },
  () => { // bin bags, one of them split
    const s = S(); let n = 0
    for (const [x, y, z, w, h] of [[0, 0, 0, 0.43, 0.5], [0.68, 0, 0.16, 0.37, 0.4], [-0.62, 0, 0.26, 0.4, 0.44], [0.16, 0, 0.72, 0.35, 0.36], [0.1, 0.42, 0.18, 0.34, 0.38], [-0.3, 0, -0.55, 0.36, 0.38], [0.95, 0, -0.42, 0.29, 0.3]]) bag(s, n, [x, y, z], w, h, n++ * 1.9)
    strew(s, 41, 9, 1.35, can); strew(s, 42, 4, 1.4, bottle)
    return lay(lay(lay(s, 0, PAPER[1], [0.75, 0, 0.85], [0.34, 0.2, 0.26], [0, 0.6, 0]), 1, PAPER[4], [-0.95, 0, 0.85], [0.3, 0.16, 0.24], [0, 2, 0]), 2, CARD[0], [-0.95, 0, -0.35], [0.6, 0.2, 0.45], [0, 0.4, 0])
  },
  wreck,
  () => { // crates and cardboard boxes
    const s = S(); crate(s, -0.3, 0, -0.1, 0.72, 0.56, 0.15); crate(s, -0.24, 0.56, -0.14, 0.62, 0.48, 0.5, 1)
    carton(s, 0, 0.52, 0.14, 0.56, 0.42, 0.46, -0.3); carton(s, 1, 0.22, 0.78, 0.48, 0.32, 0.4, 0.7); carton(s, 2, 0.6, -0.55, 0.62, 0.5, 0.5, 0.2)
    for (let i = 0; i < 5; i++) s.box(TIMBER[i % 4], [-0.9 + i * 0.05, 0.03 + i * 0.012, 0.55 + i * 0.09], [0.1, 0.022, 1 - i * 0.09], [0.02, 0.5 + i * 0.37, 0])
    return lay(lay(s, 2, CARD[2], [1.05, 0, 0.75], [0.7, 0.16, 0.5], [0, 1, 0]), 1, PAPER[0], [-0.5, 0, 0.95], [0.3, 0.16, 0.22])
  },
  () => { // empty bottles spilling out of a crate
    const s = S(), c = '#8d5a49', r = rng(17)
    for (const k of [-1, 1]) { for (const y of [0.05, 0.16, 0.27]) s.box(c, [0, y, k * 0.19], [0.52, 0.06, 0.02]).box(c, [k * 0.26, y, 0], [0.02, 0.06, 0.38]); for (const e of [-1, 1]) s.box(c, [k * 0.25, 0.16, e * 0.18], [0.04, 0.3, 0.04]) }
    s.box(c, [0, 0.02, 0], [0.5, 0.02, 0.36])
    for (let i = 0; i < 9; i++) s.add(BOTTLE, GLASS[i % 5], [-0.17 + (i % 4) * 0.115, 0.03, -0.11 + Math.floor(i / 4) * 0.11], [1.15, 1.15, 1.15], [(r() - 0.5) * 0.16, 0, (r() - 0.5) * 0.16])
    bag(s, 4, [-0.62, 0, 0.2], 0.33, 0.33); bag(s, 3, [0.2, 0, -0.62], 0.3, 0.3)
    return strew(s, 23, 18, 1.15, (o, q, x, y, z, i) => { const f = Math.abs(x) < 0.36 && Math.abs(z) < 0.28 ? 0.42 : 0; bottle(o, q, x + Math.sign(x) * f, f ? 0 : y, z + Math.sign(z) * f * 0.6, i) })
  },
  () => { // a fridge with its door hanging open, and a washing machine
    const s = S(), W = '#cfcdc2', I = '#a9aaa2'
    s.box(W, [0, 0.86, -0.3], [0.62, 1.64, 0.03]).box(W, [-0.3, 0.86, 0], [0.04, 1.64, 0.62]).box(W, [0.3, 0.86, 0], [0.04, 1.64, 0.62]).box(W, [0, 1.67, 0], [0.64, 0.05, 0.62]).box(W, [0, 0.09, 0], [0.64, 0.12, 0.62])
    s.box('#8c8a80', [0, 0.86, -0.27], [0.56, 1.56, 0.02]); for (const y of [0.45, 0.8, 1.15]) s.box(I, [0, y, -0.02], [0.55, 0.015, 0.46], [0, 0, y === 0.8 ? 0.14 : 0])
    s.box(W, [0.56, 0.62, 0.52], [0.05, 1.02, 0.6], [0, 0.72, 0.05]).box(I, [0.52, 0.42, 0.48], [0.07, 0.1, 0.46], [0, 0.72, 0.05]).box(W, [0, 1.44, 0.31], [0.62, 0.42, 0.05]).box('#77776f', [-0.24, 1.36, 0.35], [0.025, 0.2, 0.03])
    s.box('#c0beb3', [-0.92, 0.42, 0.12], [0.6, 0.84, 0.56], [0, 0.25, 0]).box('#8f9290', [-0.853, 0.76, 0.392], [0.56, 0.11, 0.02], [0, 0.25, 0]).add(lathe([[0.13, 0], [0.2, 0], [0.2, 0.05], [0.14, 0.05], [0.13, 0]], 16), '#8f9290', [-0.85, 0.4, 0.39], [1, 1, 1], [HALF, 0, -0.25]).tube('#3f464b', [-0.85, 0.4, 0.385], 0.14, 0.05, 0.14, 14, [HALF, 0, -0.25])
    for (const x of [-0.99, -0.92]) s.tube('#5d5f60', [x, 0.76, 0.43], 0.024, 0.03, 0.024, 8, [HALF, 0, 0])
    bag(s, 0, [0.12, 0, 0.72], 0.3, 0.32); return strew(s, 61, 6, 1.25, (o, r, x, _, z, i) => can(o, r, x * 0.7, 0, z * 0.4 + 0.85, i))
  },
  () => { // televisions and a dead computer
    const s = S(), tv = (x: number, y: number, z: number, w: number, t: number, c: string) => {
      const o = Math.cos(t), q = Math.sin(t), h = w * 0.78, at = (a: number, b: number, up: number): V3 => [x + a * o + b * q, y + up, z - a * q + b * o], turn: V3 = [0, t, 0]
      s.box(c, at(0, 0, h / 2), [w, h, w * 0.42], turn).box(c, at(0, -w * 0.33, h * 0.46), [w * 0.72, h * 0.7, w * 0.3], turn).box('#2f3033', at(-w * 0.07, w * 0.212, h * 0.52), [w * 0.76, h * 0.76, 0.012], turn).box('#5e6f70', at(-w * 0.07, w * 0.218, h * 0.52), [w * 0.68, h * 0.66, 0.012], turn)
      for (const k of [0.72, 0.56]) s.tube('#8a867b', at(w * 0.41, w * 0.22, h * k), w * 0.034, 0.03, w * 0.034, 8, [HALF, 0, -t])
      for (let i = 0; i < 4; i++) s.box('#2f3033', at(w * 0.41, w * 0.212, h * (0.18 + i * 0.06)), [w * 0.09, 0.01, 0.01], turn)
    }
    tv(0, 0, 0, 0.78, 0.12, '#5b4b40'); tv(0.05, 0.61, -0.02, 0.56, -0.32, '#55555a'); tv(-0.82, 0, 0.3, 0.6, 0.62, '#77736a')
    s.box('#b5af9f', [0.72, 0.21, 0.12], [0.19, 0.42, 0.44], [0, -0.4, 0]).box('#6f6c64', [0.8, 0.33, 0.33], [0.14, 0.05, 0.01], [0, -0.4, 0]).box('#b5af9f', [0.42, 0.025, 0.66], [0.46, 0.03, 0.17], [0, 0.35, 0.03]).box('#7d7a72', [0.42, 0.043, 0.66], [0.42, 0.01, 0.13], [0, 0.35, 0.03])
    for (let i = 0; i < 9; i++) { const a = i * 0.5; s.tube('#33333a', [-0.1 + a * 0.13, 0.015, 0.55 + Math.sin(a * 1.7) * 0.16], 0.012, 0.13, 0.012, 5, [0, Math.cos(a * 1.7) * -0.9, HALF]) }
    return carton(s, 2, -0.2, 0.92, 0.4, 0.24, 0.34, 0.3)
  },
  () => { // paint tins, jerrycans and drinks cans
    const s = S(), tin = (n: number, x: number, y: number, z: number, t?: V3) => { s.add(TIN, '#96989a', [x, y, z], [1, 1, 1], t); if (!t) s.tube(TINS[n], [x, y + 0.13, z], 0.133, 0.18, 0.133, 12).tube(TINS[(n + 3) % 6], [x, y + 0.268, z], 0.11, 0.012, 0.11, 10) }
    tin(0, 0, 0, 0); tin(2, 0.29, 0, 0.07); tin(4, 0.12, 0, -0.26); tin(3, 0.14, 0.3, -0.04); tin(1, -0.55, 0.135, 0.42, [HALF, 0, 0.7]); tin(5, 0.62, 0.135, 0.52, [HALF, 0, -0.5])
    const jerry = (c: string, x: number, z: number, t: number) => s.box(c, [x, 0.22, z], [0.36, 0.42, 0.17], [0, t, 0]).box(c, [x, 0.47, z], [0.2, 0.03, 0.05], [0, t, 0]).tube('#3b3b3e', [x + Math.cos(t) * 0.13, 0.46, z - Math.sin(t) * 0.13], 0.03, 0.07, 0.03, 8).box('#4c4c4a', [x, 0.22, z], [0.22, 0.03, 0.18], [0, t, 0.8]).box('#4c4c4a', [x, 0.22, z], [0.22, 0.03, 0.18], [0, t, -0.8])
    jerry('#6e7a57', -0.36, -0.12, 0.3); jerry('#96604a', -0.42, 0.13, 0.1)
    s.add(lump(13, 0.5, 0, 1), '#9a8b72', [0.62, 0, 0.8], [0.32, 0.015, 0.24])
    return strew(s, 73, 17, 1.1, (o, r, x, _, z, i) => can(o, r, x * 0.8 + Math.sign(x) * 0.2, 0, z * 0.8 + Math.sign(z) * 0.28, i))
  },
  trolley,
]
export const models = built.map((make, k) => ({ build: () => worn(make(), k) }))

const HIDDEN = new Matrix4().makeScale(0, 0, 0)
export function makeJunk() {
  const group = new Group(), all = new Group(), litter = new Group(), mat = material({ clean: true })
  const slot: number[] = [], count = models.map(() => 0)
  for (const j of JUNK) slot[j.id] = count[j.kind]++
  const make = (into: Group) => models.map((s, k) => {
    const m = new InstancedMesh(s.build(), mat, count[k])
    m.castShadow = m.receiveShadow = true
    m.frustumCulled = false
    into.add(m)
    return m
  })
  const live = make(group), before = make(all)
  const rest = JUNK.map((j) => stand(j.x, j.z, j.h - 0.05, j.turn, j.size).multiply(new Matrix4().makeRotationZ(j.tilt * 0.6)))
  const fade = new Color()
  JUNK.forEach((j) => {
    const v = (j.turn * 37.7) % 1, w = (j.tilt * 91.3 + 50) % 1
    for (const m of [live, before]) { m[j.kind].setMatrixAt(slot[j.id], rest[j.id]); m[j.kind].setColorAt(slot[j.id], fade.setRGB(0.84 + v * 0.26, 0.85 + v * 0.2 + w * 0.05, 0.82 + v * 0.16 + w * 0.1)) }
  })
  all.visible = false

  const r = rng(77), hr = rng(3)
  // big heaps of rubbish: a mound of dirt with whole and broken things sunk into it
  const heap = S()
  heap.add(lump(7, 0.12, 0, 2), '#6f6153', [0, -0.72, 0], [2.3, 1.22, 2.1]).add(lump(11, 0.2, 0, 2), '#7a6a58', [1.3, -0.62, 0.9], [1.6, 0.6, 1.4])
  const over = (q: number) => Math.max(0, 1.16 * (1 - q * q) - 0.02)
  for (let i = 0; i < 96; i++) {
    const a = i * 2.4 + hr() * 0.5, q = Math.sqrt((i + 0.5) / 96) * 1.12, x = Math.cos(a) * q * 2.4, z = Math.sin(a) * q * 2.2, y = over(q), t: V3 = [(hr() - 0.5) * 0.9 + Math.sin(a) * q * 0.5, hr() * 6.283, (hr() - 0.5) * 0.9 - Math.cos(a) * q * 0.5]
    switch (i % 11) {
      case 0: case 5: { const w = 0.34 + hr() * 0.16, h = 0.38 + hr() * 0.16; heap.add(ROUGH.bag[i % 3], BAG[i % 5], [x, y - 0.1, z], [w, h, w], [0, t[1], 0]).cone(BAG[i % 5], [x + w * 0.05, y - 0.1 + h * 1.6, z], w * 0.32, h * 0.4, 5, [Math.PI + 0.3, t[1], 0.2]); break }
      case 1: case 6: heap.box(TIMBER[i % 4], [x, y + 0.08, z], [0.13, 0.03, 0.9 + hr() * 0.9], t); break
      case 2: heap.add(ROUGH.tyre, RUBBER[i % 3], [x, y + 0.08, z], [1, 1, 1], t); break
      case 3: heap.box(pick(hr, ['#8f897d', '#7d7a74', '#99836b']), [x, y, z], [0.3 + hr() * 0.3, 0.16 + hr() * 0.16, 0.24 + hr() * 0.24], t); break
      case 4: heap.box(CARD[i % 3], [x, y + 0.06, z], [0.46, 0.3 + hr() * 0.12, 0.38], t); break
      case 7: lay(heap, i, pick(hr, ['#8b8d8a', '#8a6a55', '#74838a']), [x, y + 0.03, z], [1, 0.5, 0.75], t); break
      case 8: heap.add(WADS[i % 2], pick(hr, ['#8d7568', '#66747c', '#96907f', '#8a5d50']), [x, y - 0.1, z], [0.42, 0.24, 0.34], t); break
      case 9: heap.tube('#7a746b', [x, y + 0.08, z], 0.04, 1 + hr() * 0.6, 0.04, 5, [HALF + t[0], 0, t[1]]); break
      default: heap.add(i % 2 ? ROUGH.drum : TIN, pick(hr, ['#8a5f48', '#66797c', '#8c8672']), [x, y, z], [0.9, 0.9, 0.9], [HALF + t[0], 0, t[1]])
    }
    if (i % 4 === 1) lay(heap, i, pick(hr, PAPER), [x + 0.3, over(Math.min(1, q + 0.05)) + 0.05, z + 0.2], [0.3, 0.18, 0.24], t)
  }
  const heaps: Matrix4[] = [], drifts: [number, number, number][] = []
  for (let i = 0; i < 4000 && heaps.length < 60; i++) {
    const q = 86 * Math.sqrt(r()), a = r() * 6.283, x = q * Math.cos(a), z = q * Math.sin(a)
    if (coast(x) - z < 5 || blocked(x, z, 2) || Math.hypot(x - PLAZA.x, z - PLAZA.z) < 5) continue
    heaps.push(stand(x, z, height(x, z) - 0.1, r() * 6, 0.7 + r() * 0.7, 0.62 + r() * 0.6))
    drifts.push([x, z, 3.6])
  }
  for (const j of JUNK) if (coast(j.x) - j.z > -3) drifts.push([j.x, j.z, 1.9])

  // Small litter gathers around the heaps, as the wind leaves it. Every one of these is a handful of things.
  const handful = (seed: number, put: (s: Shape, q: () => number, i: number, x: number, z: number) => void, n: number, wide = 0.5) => { const s = S(), q = rng(seed); for (let i = 0; i < n; i++) { const a = q() * 6.283, d = wide * Math.sqrt(q()); put(s, q, i, Math.cos(a) * d, Math.sin(a) * d) } return s }
  const scraps = [
    handful(5, (s, q, i, x, z) => lay(s, i, PAPER[i % 5], [x, 0, z], [0.2 + q() * 0.14, 0.14, 0.16 + q() * 0.1], [0, q() * 6.3, 0]), 5),
    handful(6, (s, q, i, x, z) => can(s, q, x, 0, z, i), 4),
    handful(7, (s, q, i, x, z) => bottle(s, q, x, 0, z, i), 3),
    handful(8, (s, q, i, x, z) => i ? lay(s, i, CARD[i % 3], [x, 0, z], [0.36 + q() * 0.2, 0.2, 0.28], [0, q() * 6.3, 0]) : s.box(CARD[1], [x, 0.09, z], [0.3, 0.16, 0.24], [0.05, 1, 0.08]), 3, 0.6),
    handful(9, (s, q, i, x, z) => s.add(WADS[i % 2], ['#4a4e54', '#b5afa2', '#7b8a8c', '#5a5d58'][i % 4], [x, -0.02, z], [0.12 + q() * 0.08, 0.07 + q() * 0.05, 0.1 + q() * 0.06], [0, q() * 6, 0]), 4),
    handful(10, (s, q, i, x, z) => s.box(i % 2 ? TIMBER[i % 4] : '#8c857a', [x, 0.03, z], i % 2 ? [0.07, 0.025, 0.3 + q() * 0.4] : [0.12, 0.08, 0.1], [0, q() * 6, 0.05]), 6, 0.6),
  ]
  const spots = scraps.map(() => [] as Matrix4[])
  for (let i = 0, n = 0; i < 14000 && n < 2300; i++) {
    let x, z
    if (i % 6) { const [a, b, wide] = pick(r, drifts), t = r() * 6.283, d = wide * (0.35 + 0.75 * Math.sqrt(-2 * Math.log(1 - r() * 0.95)) * 0.6); x = a + Math.cos(t) * d; z = b + Math.sin(t) * d }
    else { const q = 94 * Math.sqrt(r()), a = r() * 6.283; x = q * Math.cos(a); z = q * Math.sin(a) }
    const d = coast(x) - z
    if (d < -9 || (d < 1 && i % 5) || Math.hypot(x, z) > 96 || blocked(x, z, 0.2)) continue
    // only light things float
    spots[d < 1 ? [0, 2, 4][n % 3] : n % 6].push(stand(x, z, Math.max(0, height(x, z)) + 0.01, r() * 6.3, 1.15 + r() * 0.7)); n++
  }
  const lm = material({ grows: 'litter', clean: true }), ls = shadowMaterial({ grows: 'litter' })
  const put = (g: BufferGeometry, list: Matrix4[], shadow: boolean, reach?: number) => {
    const m = new InstancedMesh(g, lm, list.length)
    list.forEach((t, i) => m.setMatrixAt(i, t))
    m.frustumCulled = false
    m.receiveShadow = true
    if (shadow) { m.castShadow = true; m.customDepthMaterial = ls }
    litter.add(m)
    thin(m, list, (h) => h < 0.56, reach)
  }
  scraps.forEach((s, i) => put(worn(s, i, 0.3, 0.12), spots[i], false, 70)) // too small to see from further off
  put(worn(heap, 2, 0.28, 0.6), heaps, true)

  const m = new Matrix4(), n = new Matrix4()
  return {
    group, all, litter,
    /** Draws one piece lifted by `up`, turned by `spin` and scaled by `size`; 0 hides it. */
    pose(id: number, up = 0, spin = 0, size = 1, squash = 1) {
      const j = JUNK[id], mesh = live[j.kind]
      if (size <= 0) mesh.setMatrixAt(slot[id], HIDDEN)
      else if (!up && !spin && size === 1 && squash === 1) mesh.setMatrixAt(slot[id], rest[id])
      else mesh.setMatrixAt(slot[id], stand(j.x, j.z, j.h + up, j.turn + spin, j.size * size, j.size * size * squash, j.size * size, m).multiply(n.makeRotationZ(j.tilt * 0.6)))
      mesh.instanceMatrix.needsUpdate = true
    },
  }
}
