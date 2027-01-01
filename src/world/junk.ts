// 200 pieces of rubbish, one for each minute, and the litter and heaps that fade with them.
import { BufferGeometry, CircleGeometry, Color, Euler, Group, IcosahedronGeometry, InstancedMesh, LatheGeometry, Matrix4, Mesh, type Object3D, PlaneGeometry, Vector2, Vector3 } from 'three'
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js'
import { clamp, height, rng, shore, stand } from './globe.ts'
import { healAt, material, shadowMaterial, thin } from './heal.ts'
import { blocked, HOUSES, JUNK, PLAZA, roadDistance, beachAt } from './layout.ts'
import { Shape, type V3 } from './shape.ts'

// Modelled in metres with people 1.7 tall, then brought to the world's own scale at the end. Small things come in piles.
const METRE = 0.74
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
function worn(s: Shape, n = 0, dirt = 0.5, reach = 0.42, rusty = false): BufferGeometry {
  const g = s.build().scale(METRE, METRE, METRE), p = g.attributes.position, c = g.attributes.color, m = g.attributes.normal, k = new Color(), dust = new Color('#a8977d'), mud = new Color('#54483c'), rust = new Color('#7d4428')
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), low = Math.max(0, 1 - y / reach), blot = swell(x * 1.6, y * 1.9, z * 1.6, n + 4)
    k.fromBufferAttribute(c, i).lerp(mud, Math.min(0.8, low * low * dirt + Math.max(0, blot) * 0.18)).lerp(dust, Math.max(0, m.getY(i)) * 0.16 + 0.04).multiplyScalar(1 + blot * 0.09)
    if (rusty) k.lerp(rust, clamp((swell(x * 4.3, y * 1.3, z * 4.3, n + 11) - 0.05) * 3) * 0.75) // in streaks, down the sides
    c.setXYZ(i, k.r, k.g, k.b)
  }
  return g
}

const S = () => new Shape(true), HALF = Math.PI / 2
/** A flat patch with an uneven edge, for rust, oil and froth. */
function ragged(n: number, sides = 11) {
  const g = new CircleGeometry(1, sides).rotateX(-HALF), p = g.attributes.position
  for (let i = 1; i < p.count; i++) { const a = ((i - 1) / sides) * 6.283, f = 1 + 0.2 * Math.sin(a * 2 + n) + 0.15 * Math.sin(a * 5 + n * 2); p.setX(i, p.getX(i) * f); p.setZ(i, p.getZ(i) * f) }
  return g
}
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
  s.as('wood')
  const o = Math.cos(turn), q = Math.sin(turn), at = (a: number, b: number, up: number): V3 => [x + a * o + b * q, y + up, z - a * q + b * o]
  for (const k of [-1, 1]) for (const e of [-1, 1]) s.box(TIMBER[3], at((k * (w - 0.08)) / 2, (e * (w - 0.08)) / 2, h / 2), [0.07, h, 0.07], [0, turn, 0])
  for (let i = 0; i < 4; i++) {
    const up = ((i + 0.5) * h) / 4, c = TIMBER[(i + color) % 3]
    for (const k of [-1, 1]) if ((i * 3 + k + color) % 7) { s.box(c, at(0, (k * w) / 2, up), [w, h * 0.2, 0.025], [0, turn, 0]); s.box(c, at((k * w) / 2, 0, up), [0.025, h * 0.2, w], [0, turn, 0]) }
  }
  return s.box(TIMBER[1], at(0, 0, 0.05), [w - 0.04, 0.04, w - 0.04], [0, turn, 0]).as('plain')
}
/** Bottles, cans and the like lying about in a pool that thins towards its edge. */
function strew(s: Shape, seed: number, n: number, wide: number, put: (s: Shape, r: () => number, x: number, y: number, z: number, i: number) => void) {
  const r = rng(seed)
  for (let i = 0; i < n; i++) { const a = r() * 6.283, q = wide * r() ** 0.8, y = Math.max(0, 0.26 - q * 0.4) * r(); put(s, r, Math.cos(a) * q, y, Math.sin(a) * q, i) }
  return s
}
const bottle = (s: Shape, r: () => number, x: number, y: number, z: number, i: number) => { const k = 0.95 + r() * 0.55, t = r() * 6.283; s.add(BOTTLE, GLASS[i % 5], [x, y + 0.045 * k, z], [k, k, k], [HALF, 0, t]); if (i % 3) s.add(LABEL, pick(r, ['#b9b2a4', '#7b8f9c', '#a86a58']), [x, y + 0.045 * k, z], [k, k, k], [HALF, 0, t]) }
const can = (s: Shape, r: () => number, x: number, y: number, z: number, i: number) => { const k = 1.05 + r() * 0.3; s.add(CAN, TINS[i % 6], [x, y + 0.036, z], [k * (0.65 + r() * 0.35), k * (0.6 + r() * 0.4), k], [HALF, r() * 0.4, r() * 6.283]) }

/** Rust that has run down a side from a seam or a bolt. `x`, `y` is where it starts and `len` how far it got. */
const rust = (s: Shape, n: number, at: V3, wide: number, len: number, face: 'x' | 'z') => {
  const q = rng(n)
  for (let i = 0; i < 5; i++) { const o = (q() - 0.5) * wide, l = len * (0.3 + q() * 0.7), w = 0.012 + q() * 0.03, c = pick(q, ['#7a4227', '#8d5230', '#613622']); s.box(c, face === 'x' ? [at[0], at[1] - l / 2, at[2] + o] : [at[0] + o, at[1] - l / 2, at[2]], face === 'x' ? [0.008, l, w] : [w, l, 0.008]) }
  return s
}
function wreck(v: number) { // a small hatchback on its rims; the second has its bonnet up
  const s = S(), P = ['#9a6253', '#7d8f92'][v], D = ['#7f4a3e', '#5f7073'][v], W = '#59686e', K = '#2f3034', R = '#74462f'
  s.box(P, [0, 0.62, 0], [1.56, 0.36, 3.5]).box(D, [0, 0.4, 0], [1.44, 0.16, 3.1]).box(P, [0, 1.32, -0.42], [1.22, 0.07, 1.42]).box(P, [0, 0.86, -1.5], [1.42, 0.12, 0.4])
  if (v) { s.box(P, [0, 1.2, 0.98], [1.44, 0.04, 0.96], [-0.95, 0, 0]).box(D, [0, 1.17, 0.96], [1.3, 0.03, 0.84], [-0.95, 0, 0]).box('#33312f', [0, 0.815, 1.25], [1.3, 0.03, 0.86]).box('#5d5a54', [0.05, 0.89, 1.22], [0.5, 0.16, 0.56]).box('#77736a', [0.05, 0.99, 1.2], [0.3, 0.06, 0.4]).box('#3d4744', [-0.48, 0.88, 1.36], [0.24, 0.17, 0.2]).tube('#444249', [0.45, 0.87, 1.42], 0.11, 0.08, 0.11, 9).box('#8a867b', [-0.5, 0.98, 1.0], [0.012, 0.46, 0.012], [0.5, 0, 0]) }
  else s.box(P, [0, 0.84, 1.24], [1.46, 0.1, 0.98], [0.06, 0, 0.03]).add(ragged(2), R, [0.36, 0.9, 1.3], [0.24, 1, 0.3], [0.06, 0.3, 0.03]).add(ragged(5), D, [-0.38, 0.893, 1.36], [0.3, 1, 0.13], [0.06, 0, 0.03])
  s.add(ragged(1 + v), R, [v ? 0.26 : -0.26, 1.36, -0.72], [0.27, 1, 0.33]).add(ragged(4), R, [0.12, 1.361, -0.02], [0.36, 1, 0.13]).add(ragged(7), '#5c3a28', [v ? 0.28 : -0.28, 1.363, -0.74], [0.13, 1, 0.17])
  s.as('glass').box(W, [0, 1.07, 0.55], [1.22, 0.5, 0.03], [-0.62, 0, 0]).box(W, [0, 1.08, -1.24], [1.2, 0.48, 0.03], [0.42, 0, 0]).as('plain')
  for (let i = 0; i < 6; i++) s.box('#c9d2cc', [0.28 + Math.cos(i * 1.05) * 0.11, 1.09 + Math.sin(i * 1.05) * 0.09, 0.562 - Math.sin(i * 1.05) * 0.064], [0.24, 0.007, 0.005], [-0.62, 0, i * 1.05])
  for (const k of [-1, 1]) {
    if (k < 0 || !v) s.as('glass').box(W, [k * 0.665, 1.07, -0.38], [0.025, 0.4, 1.5], [0, 0, k * 0.17]).as('plain')
    else s.box('#2c2d30', [k * 0.62, 1.05, -0.38], [0.02, 0.38, 1.46], [0, 0, k * 0.17]).box('#6d7f80', [k * 0.72, 0.9, -0.1], [0.02, 0.09, 0.3], [0.4, 0, k * 0.17]).box('#6d7f80', [k * 0.72, 0.9, -0.7], [0.02, 0.07, 0.24], [-0.6, 0, k * 0.17])
    rust(s, 7 + k + v * 9, [k * 0.79, 0.8, 0.45], 0.5, 0.3, 'x'); rust(s, 17 + k + v * 9, [k * 0.79, 0.8, -0.6], 0.5, 0.34, 'x'); s.box(R, [k * 0.783, 0.5, 0.75], [0.014, 0.12, 0.34]).box(R, [k * 0.783, 0.5, -0.62], [0.014, 0.1, 0.4])
    for (const [z, t] of [[0.58, -0.62], [-0.32, 0], [-1.24, 0.42]] as const) s.box(P, [k * 0.665, 1.08, z], [0.055, 0.54, 0.07], [t, 0, k * 0.17])
    s.box(D, [k * 0.785, 0.64, 0.42], [0.012, 0.36, 0.016]).box(D, [k * 0.785, 0.64, -0.5], [0.012, 0.36, 0.016]).box('#a9a59b', [k * 0.795, 0.74, -0.34], [0.02, 0.03, 0.15]).box(K, [k * 0.785, 0.5, 0], [0.02, 0.07, 3.3])
    for (const z of [1.08, -1.08]) {
      s.add(lathe([[0, -0.03], [0.36, -0.03], [0.37, 0.03], [0, 0.03]], 14), K, [k * 0.765, 0.46, z], [1, 1, 1], [0, 0, HALF])
      if (v ? k > 0 || z > 0 : k < 0 || z < 0) s.add(TYRE, RUBBER[0], [k * 0.74, 0.33, z], [0.86, 0.86, 0.86], [0, 0, HALF]).add(lathe([[0, -0.02], [0.17, -0.03], [0.18, 0.03], [0.07, 0.05], [0, 0.05]], 10), '#8d8c88', [k * 0.78, 0.33, z], [1, 1, 1], [0, 0, k * -HALF])
      else s.tube('#77716a', [k * 0.72, 0.3, z], 0.17, 0.12, 0.17, 10, [0, 0, HALF])
    }
    if (k > 0) s.tube('#c9c3b2', [k * 0.55, 0.68, 1.755], 0.13, 0.05, 0.13, 12, [HALF, 0, 0]); else s.tube('#3a3836', [k * 0.55, 0.68, 1.752], 0.13, 0.03, 0.13, 12, [HALF, 0, 0]).box('#6b665c', [k * 0.55, 0.6, 1.79], [0.05, 0.05, 0.08], [0.4, 0, 0.3])
    s.box('#8a4038', [k * 0.6, 0.72, -1.755], [0.2, 0.13, 0.03])
  }
  s.box('#83827e', [0.06, 0.46, 1.82], [1.6, 0.13, 0.1], [0, 0.05, 0.09]).box('#83827e', [0, 0.48, -1.8], [1.58, 0.13, 0.1]).box(K, [0, 0.66, 1.752], [0.62, 0.13, 0.03]).box('#c7c0ac', [0, 0.6, -1.765], [0.42, 0.1, 0.02])
  return tyre(s, 1, [1.25, 0.12, 0.95], [0.1, 0, 0.08], 0.86)
}
function trolley(over = false) {
  const s = S(), M = '#8c908f'
  if (over) s.base.makeRotationZ(HALF * 0.97).setPosition(0.62, 0.32, 0)
  for (let i = 0; i < 9; i++) { const x = -0.26 + i * 0.065; s.box(M, [x, 0.5, 0], [0.011, 0.012, 0.8]).box(M, [x, 0.74, 0.44], [0.011, 0.44, 0.011], [0.12, 0, 0]).box(M, [x, 0.74, -0.42], [0.011, 0.48, 0.011]) }
  for (const x of [-0.29, 0.29]) { for (let i = 0; i < 11; i++) s.box(M, [x, 0.73, -0.4 + i * 0.082], [0.011, 0.46, 0.011]); for (const y of [0.52, 0.66, 0.8, 0.97]) s.box(M, [x, y, 0], [0.016, y > 0.9 ? 0.026 : 0.012, 0.9]) }
  for (const y of [0.62, 0.8, 0.97]) s.box(M, [0, y, 0.46], [0.58, 0.014, 0.014]).box(M, [0, y, -0.42], [0.58, 0.014, 0.014])
  s.tube('#9b5a44', [0, 1.04, -0.5], 0.02, 0.6, 0.02, 7, [0, 0, HALF])
  for (const x of [-0.25, 0.25]) { s.box(M, [x, 0.3, 0], [0.025, 0.025, 0.9], [0.1, 0, 0]).box(M, [x, 0.42, -0.36], [0.022, 0.26, 0.022], [0.3, 0, 0]); for (const z of [-0.4, 0.4]) s.tube('#38383c', [x, 0.075, z], 0.07, 0.035, 0.07, 9, [0, 0, HALF]).box(M, [x, 0.17, z], [0.03, 0.15, 0.05]) }
  s.base.identity()
  if (over) { bag(s, 0, [-0.7, 0, 0.1], 0.32, 0.34); bag(s, 4, [-0.95, 0, -0.45], 0.27, 0.28); carton(s, 2, -0.55, 0.65, 0.4, 0.3, 0.34, 0.9); return strew(strew(s, 95, 10, 1.2, can), 96, 6, 1.2, bottle) }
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
    for (const [x, y, z] of [[0, 0.86, 0], [0.64, 0.84, 0.12], [0.3, 1.74, -0.2]] as const) for (let i = 0; i < 7; i++) { const a = i * 0.93 + x, l = 0.14 + ((i * 7) % 5) * 0.09; s.box(i % 3 ? '#6d3d26' : '#3c3532', [x + Math.sin(a) * 0.294, y - l / 2, z + Math.cos(a) * 0.294], [0.035 + (i % 2) * 0.03, l, 0.022], [0, a, 0]) }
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
  () => wreck(0),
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
    rust(s, 5, [0.326, 1.6, 0], 0.5, 0.5, 'x'); rust(s, 6, [-0.326, 0.6, 0.05], 0.5, 0.45, 'x'); rust(s, 8, [0, 1.25, 0.337], 0.5, 0.2, 'z')
    bag(s, 0, [0.12, 0, 0.72], 0.3, 0.32); return strew(s, 61, 6, 1.25, (o, r, x, _, z, i) => can(o, r, x * 0.7, 0, z * 0.4 + 0.85, i))
  },
  () => { // televisions and a dead computer
    const s = S(), tv = (x: number, y: number, z: number, w: number, t: number, c: string) => {
      const o = Math.cos(t), q = Math.sin(t), h = w * 0.78, at = (a: number, b: number, up: number): V3 => [x + a * o + b * q, y + up, z - a * q + b * o], turn: V3 = [0, t, 0]
      s.box(c, at(0, 0, h / 2), [w, h, w * 0.42], turn).box(c, at(0, -w * 0.33, h * 0.46), [w * 0.72, h * 0.7, w * 0.3], turn).box('#2f3033', at(-w * 0.07, w * 0.212, h * 0.52), [w * 0.76, h * 0.76, 0.012], turn).as('glass').box('#5e6f70', at(-w * 0.07, w * 0.218, h * 0.52), [w * 0.68, h * 0.66, 0.012], turn).as('plain')
      for (let i = 0; i < 5; i++) s.box('#b9c2bb', at(-w * 0.13 + Math.cos(i * 1.3) * w * 0.12, w * 0.228, h * 0.56 + Math.sin(i * 1.3) * w * 0.12), [w * 0.26, 0.006, 0.004], [0, t, i * 1.3])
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
/** A stained mattress whose cover has split over the springs. */
function mattress(s: Shape, at: V3, turn: V3) {
  s.base.makeRotationFromEuler(new Euler(...turn)).setPosition(...at)
  s.box('#a89c86', [0, 0, 0], [0.92, 0.17, 1.8]).box('#8d8069', [0, 0.078, 0], [0.95, 0.018, 1.83]).box('#8d8069', [0, -0.078, 0], [0.95, 0.018, 1.83]).box('#7d6a50', [-0.12, 0.089, -0.42], [0.46, 0.006, 0.52], [0, 0.4, 0]).box('#94836a', [0.2, 0.09, 0.1], [0.34, 0.006, 0.3], [0, 0.9, 0]).box('#4a4239', [0.1, 0.09, 0.56], [0.5, 0.008, 0.42], [0, 0.15, 0])
  for (let i = -3; i < 4; i++) for (const k of [-1, 1]) s.box('#8a93a0', [k * 0.3 + (i % 2) * 0.02, 0.0885, i * 0.25], [0.035, 0.004, 0.23])
  for (let i = 0; i < 6; i++) for (let k = 0; k < 3; k++) s.ring('#8b7560', [-0.06 + (i % 3) * 0.16, 0.11 + k * 0.032, 0.47 + Math.floor(i / 3) * 0.17], 0.045, 0.007, [HALF + 0.12, 0, 0], 3, 7)
  s.base.identity(); return s
}
function chair(s: Shape, at: V3, turn: V3, legs = 3) {
  s.base.makeRotationFromEuler(new Euler(...turn)).setPosition(...at); s.as('wood')
  s.box(TIMBER[0], [0, 0.45, 0], [0.42, 0.035, 0.42])
  for (let i = 0; i < 4; i++) { const x = i % 2 ? 0.18 : -0.18, z = i < 2 ? 0.18 : -0.18; s.box(TIMBER[1], [x, i < legs ? 0.22 : 0.36, z], [0.04, i < legs ? 0.45 : 0.14, 0.04]); if (z < 0) s.box(TIMBER[1], [x, 0.7, z], [0.04, 0.5, 0.035], [-0.08, 0, 0]) }
  for (const y of [0.62, 0.75, 0.88]) s.box(TIMBER[2], [0, y, -0.2], [0.38, 0.06, 0.02], [-0.08, 0, y === 0.75 ? 0.22 : 0])
  s.as('plain').base.identity(); return s
}
function pram(s: Shape, at: V3, turn: V3) {
  s.base.makeRotationFromEuler(new Euler(...turn)).setPosition(...at)
  const M = '#7f8181', C = '#4d5b66', wheel = (x: number, z: number, w: number) => { s.ring('#36353a', [x, w, z], w, 0.018, [0, HALF, 0], 4, 12); for (let i = 0; i < 3; i++) s.box(M, [x, w, z], [0.008, w * 1.9, 0.01], [(i * Math.PI) / 3, 0, 0]) }
  for (const x of [-0.25, 0.25]) { wheel(x, 0.34, 0.16); if (x < 0) wheel(x, -0.34, 0.16); s.box(M, [x * 0.92, 0.38, 0], [0.018, 0.018, 0.86], [0.55, 0, 0]).box(M, [x * 0.92, 0.38, 0], [0.018, 0.018, 0.86], [-0.55, 0, 0]).box(M, [x * 0.92, 0.82, -0.52], [0.018, 0.018, 0.52], [0.9, 0, 0]) }
  s.tube('#33333a', [0, 1.02, -0.68], 0.018, 0.5, 0.018, 6, [0, 0, HALF]).box(C, [0, 0.6, 0.02], [0.4, 0.03, 0.72]).box(C, [0, 0.72, 0.38], [0.4, 0.24, 0.03], [0.2, 0, 0]).box(C, [-0.2, 0.72, 0.02], [0.025, 0.22, 0.72]).box(C, [0.2, 0.72, 0.02], [0.025, 0.22, 0.72])
  for (let i = 0; i < 4; i++) s.box(i % 2 ? C : '#5d6c76', [0, 0.88 + Math.sin(i * 0.5 + 0.3) * 0.2, -0.16 - Math.cos(i * 0.5 + 0.3) * 0.22], [0.42, 0.13, 0.02], [i * 0.5 - 1.1, 0, 0])
  s.base.identity(); return s
}
/** Fishing net in a tangle, with rope through it and a few floats. */
function net(s: Shape, x: number, z: number, w: number) {
  const q = rng(83), c = ['#5c7567', '#6b7f6a', '#4c655d']
  s.add(lump(21, 0.3, 0, 1), '#43564e', [x, -0.03, z], [w * 0.8, w * 0.24, w * 0.62])
  for (let i = 0; i < 13; i++) s.ring(c[i % 3], [x + (q() - 0.5) * w * 1.1, w * (0.06 + q() * 0.26), z + (q() - 0.5) * w * 0.8], w * (0.2 + q() * 0.26), 0.009, [HALF + (q() - 0.5) * 1.3, (q() - 0.5) * 1.2, 0], 3, 9)
  for (let i = 0; i < 4; i++) s.ring('#a08b64', [x + w * 0.75, 0.03 + i * 0.035, z + w * 0.35], w * (0.25 - i * 0.02), 0.02, [HALF, 0, i], 4, 11)
  for (let i = 0; i < 5; i++) s.ball(i % 2 ? '#a8674b' : '#b5a888', [x + (q() - 0.5) * w * 1.7, 0.07, z + (q() - 0.5) * w * 1.4], [0.075, 0.075, 0.11])
  return s
}
const second = [
  () => { // tyres sunk in a tangle of net
    const s = net(S(), 0.35, 0.3, 0.8); tyre(s, 1, [-0.5, 0.115, -0.2]); tyre(s, 2, [-0.46, 0.34, -0.16], [0.08, 1, -0.05]); tyre(s, 0, [-0.62, 0.36, 0.5], [0.1, 0.9, 1.2]); return tyre(s, 1, [0.5, 0.13, -0.65], [0.1, 0, 0.05], 0.8)
  },
  () => { // drums knocked over, one dented, with what was in them on the ground
    const s = S(), drum = (c: string, at: V3, size: V3, t: V3) => s.add(DRUM, c, at, size, t)
    drum('#7d6a50', [-0.1, 0, -0.35], [1, 0.96, 1], [0.05, 0, 0.06]); drum('#5f7468', [0.1, 0.29, 0.3], [1, 1, 0.86], [HALF, 0, -1.1]); drum('#96603f', [-0.8, 0.3, 0.1], [1, 1, 1], [HALF, 0, 0.35]); drum('#6b6f70', [0.62, 0.02, -0.4], [1, 0.62, 1], [-0.12, 0, 0.1])
    for (let i = 0; i < 7; i++) { const a = i * 0.93, l = 0.18 + ((i * 5) % 4) * 0.12; s.box(i % 3 ? '#6d3d26' : '#2f2b2a', [-0.1 + Math.sin(a) * 0.294, 0.82 - l / 2, -0.35 + Math.cos(a) * 0.294], [0.045, l, 0.022], [0, a, 0]) }
    return strew(s.add(lump(9, 0.5, 0, 1), '#2b2829', [0.75, 0, 0.75], [0.7, 0.02, 0.45]), 31, 6, 1.2, can)
  },
  () => { // a mattress thrown on the bags
    const s = S(); let n = 1
    for (const [x, z, w] of [[-0.55, -0.35, 0.4], [-0.62, 0.42, 0.36], [0.72, 0.62, 0.35], [0.75, -0.5, 0.3]]) bag(s, n, [x, 0, z], w, w * 1.05, n++)
    mattress(s, [0.02, 0.4, 0], [0.05, 0.1, -0.42])
    return strew(strew(lay(lay(s, 1, PAPER[2], [0.95, 0, 0.15], [0.32, 0.18, 0.24]), 0, CARD[1], [-0.2, 0, 1.05], [0.6, 0.2, 0.42], [0, 0.7, 0]), 44, 8, 1.4, can), 45, 5, 1.4, bottle)
  },
  () => wreck(1),
  () => { // broken chairs, planks and sodden boxes
    const s = S(); chair(s, [-0.45, 0, -0.15], [0, 0.5, 0], 3); chair(s, [0.45, 0.24, 0.1], [HALF, 0, 0.6], 2); s.as('wood')
    for (let i = 0; i < 8; i++) s.box(TIMBER[i % 4], [-0.15 + i * 0.05, 0.03 + (i % 4) * 0.024, 0.62 - i * 0.12], [0.11, 0.022, 1.25 - (i % 3) * 0.28], [0.02, i * 0.61 + 0.4, (i % 3) * 0.05])
    s.as('plain'); carton(s, 1, 0.78, -0.6, 0.55, 0.36, 0.44, 0.4)
    return lay(lay(s, 0, CARD[0], [-0.9, 0, 0.6], [0.8, 0.14, 0.6], [0, 0.5, 0]), 1, CARD[1], [0.9, 0, 0.75], [0.6, 0.2, 0.5], [0, 1.9, 0])
  },
  () => { // a bag of empties that burst, with the plastic rings that held them
    const s = S(); bag(s, 3, [-0.35, 0, -0.1], 0.4, 0.4); s.add(WADS[1], '#aaa69a', [0.32, -0.03, -0.12], [0.36, 0.17, 0.3])
    for (let i = 0; i < 6; i++) s.ring('#b9bdb4', [0.62 + (i % 3) * 0.085, 0.015, 0.55 + Math.floor(i / 3) * 0.085], 0.04, 0.005, [HALF, 0, 0], 3, 8)
    return strew(strew(s, 27, 22, 1.2, bottle), 28, 7, 1.2, can)
  },
  () => { // a cooker and a washing machine on its back
    const s = S(), W = '#c3c1b4', K = '#3a3b3d'
    s.box(W, [-0.42, 0.44, 0], [0.56, 0.86, 0.56], [0, 0.2, 0]).as('glass').box('#45484a', [-0.363, 0.4, 0.279], [0.42, 0.34, 0.02], [0, 0.2, 0]).as('plain').box('#8a8a82', [-0.36, 0.62, 0.3], [0.42, 0.025, 0.03], [0, 0.2, 0]).box(K, [-0.42, 0.875, 0], [0.52, 0.015, 0.52], [0, 0.2, 0])
    for (let i = 0; i < 4; i++) { const x = i % 2 ? 0.12 : -0.12, z = i < 2 ? 0.12 : -0.12; s.ring('#6d6a63', [-0.42 + x, 0.89, z], 0.075, 0.014, [HALF, 0, 0], 4, 9).tube(K, [-0.52 + i * 0.09, 0.77, 0.305 - i * 0.018], 0.022, 0.03, 0.022, 7, [HALF, 0, 0]) }
    s.box(W, [0.52, 0.29, 0.1], [0.6, 0.56, 0.82], [0.06, -0.5, 0.05]).add(lathe([[0.14, 0], [0.21, 0], [0.21, 0.05], [0.14, 0.05], [0.14, 0]], 14), '#8f9290', [0.53, 0.565, 0.12], [1, 1, 1], [0.06, 0, 0.05]).tube('#2f3437', [0.53, 0.568, 0.12], 0.14, 0.02, 0.14, 12).add(lathe([[0, 0], [0.19, 0], [0.2, 0.04], [0, 0.06]], 14), '#7b8587', [0.16, 0.25, 0.72], [1, 1, 1], [1.1, 0, 0.3])
    rust(s, 12, [-0.4, 0.86, 0.305], 0.45, 0.4, 'z'); rust(s, 13, [-0.72, 0.8, 0], 0.4, 0.5, 'x')
    for (let i = 0; i < 6; i++) s.tube('#5b5b5c', [0.9 + Math.sin(i * 0.8) * 0.12, 0.04, 0.1 + i * 0.09], 0.028, 0.11, 0.028, 6, [HALF, 0, Math.cos(i * 0.8) * 0.7])
    return strew(s, 64, 8, 1.2, (o, q, x, _, z, i) => can(o, q, x, 0, z * 0.4 + 0.9, i))
  },
  () => { // a pram, a lampshade and a radio
    const s = pram(S(), [-0.2, 0, -0.1], [0, 0.5, 0.07])
    s.box('#6b5a49', [0.62, 0.15, 0.2], [0.44, 0.28, 0.16], [0, -0.5, 0]).tube('#3a3837', [0.56, 0.15, 0.3], 0.08, 0.02, 0.08, 10, [HALF, 0, 0.5]).box('#a59a80', [0.74, 0.19, 0.38], [0.15, 0.06, 0.012], [0, -0.5, 0]).tube('#8a867b', [0.5, 0.44, 0.08], 0.006, 0.42, 0.006, 4, [0, 0, 0.6])
    s.add(lathe([[0.11, 0.2], [0.2, 0], [0.19, 0], [0.1, 0.2]], 11), '#a08d6c', [0.35, 0.03, 0.8], [1, 1, 1], [0.9, 0, 0.5]); bag(s, 1, [-0.8, 0, 0.45], 0.32, 0.34)
    return strew(lay(s, 0, PAPER[0], [0.2, 0, 0.45], [0.3, 0.16, 0.22]), 65, 6, 1.1, can)
  },
  () => { // a stove-in water tank among paint tins
    const s = S(), tin = (n: number, x: number, z: number) => s.add(TIN, '#96989a', [x, 0, z]).tube(TINS[n], [x, 0.13, z], 0.133, 0.18, 0.133, 10)
    s.add(DRUM, '#7e8685', [0, 0.36, 0], [1.25, 1.3, 1.1], [HALF, 0, 0.8]); tin(3, 0.55, -0.62); tin(2, 0.72, -0.36); tin(0, -0.5, 0.75); s.add(lump(13, 0.5, 0, 1), '#77836f', [-0.65, 0, 1.0], [0.35, 0.015, 0.26])
    s.tube('#6a5a4c', [-0.6, 0.05, -0.35], 0.035, 1.3, 0.035, 7, [HALF, 0, 0.4]).tube('#8a8478', [-0.45, 0.09, -0.4], 0.028, 1.1, 0.028, 7, [HALF, 0, 0.9]).tube('#6a5a4c', [-0.1, 0.05, -0.9], 0.04, 0.8, 0.04, 7, [HALF, 0, 1.8])
    return strew(s, 77, 12, 1.2, (o, q, x, _, z, i) => can(o, q, x * 0.8 + Math.sign(x) * 0.25, 0, z * 0.8 + Math.sign(z) * 0.3, i))
  },
  () => trolley(true),
]
/** The first version of each kind, and then the second. */
export const models = [...built, ...second].map((make, k) => ({ build: () => worn(make(), k, 0.5, 0.42, k % 10 === 1 || k % 10 === 9) }))
const version = (j: { id: number; kind: number }) => j.kind + (j.id % 2) * 10

/** A small thing lying about that can be picked up by hand. `h` is the ground (or water) it lies on, `size` its longest side. */
export type Bit = { id: number; name: string; x: number; z: number; h: number; size: number }
type Loose = Bit & { kind: number; shape: number; at: Matrix4; scale: number; tint: Color }
type Drift = { wide: number; of: [name: string, many: number][] }
const ANY = ['#ffffff'], FLAT: V3 = [HALF, 0, 0]
/** Every kind of small litter: its shapes, the colours they come in, and how far off it can still be seen. */
const LITTER: { name: string; reach: number; tints: string[]; build: ((s: Shape) => Shape)[] }[] = [
  { name: 'newspaper', reach: 48, tints: ['#ffffff', '#efe6d2', '#dcd6ca'], build: [(s) => { // folded once, with a headline, a picture and columns
    s.box('#c9c1ae', [0, 0.012, 0], [0.3, 0.012, 0.21], [0, 0, 0.03]).box('#bbb29e', [0.012, 0.026, 0.006], [0.29, 0.01, 0.205], [0, 0.05, -0.02])
    return s.box('#55524d', [0, 0.032, -0.07], [0.22, 0.003, 0.022], [0, 0.05, -0.02]).box('#8a8478', [-0.065, 0.034, 0.012], [0.11, 0.003, 0.085], [0, 0.05, -0.02]).box('#979081', [0.07, 0.03, 0.012], [0.1, 0.003, 0.1], [0, 0.05, -0.02])
  }] },
  { name: 'sheet of paper', reach: 48, tints: PAPER, build: [(s) => lay(s, 0, '#ffffff', [0, 0, 0], [0.27, 0.14, 0.2]), (s) => lay(s, 1, '#ffffff', [0, 0, 0], [0.22, 0.16, 0.24])] },
  { name: 'tin can', reach: 48, tints: TINS, build: [(s) => s.add(CAN, '#ffffff', [0, 0.036, -0.06], [1.15, 1.15, 1.15], FLAT), (s) => s.add(CAN, '#ffffff', [0, 0.03, -0.04], [1.25, 0.7, 0.85], [HALF, 0.3, 0.2])] },
  { name: 'glass bottle', reach: 48, tints: GLASS, build: [(s) => s.add(BOTTLE, '#ffffff', [0, 0.055, -0.17], [1.2, 1.2, 1.2], FLAT).add(LABEL, '#fff4e2', [0, 0.055, -0.17], [1.2, 1.2, 1.2], FLAT), (s) => s.add(BOTTLE, '#ffffff', [0, 0.048, -0.15], [1.05, 1.05, 1.05], FLAT)] },
  { name: 'piece of cardboard', reach: 48, tints: CARD, build: [(s) => lay(s, 1, '#ffffff', [0, 0, 0], [0.46, 0.2, 0.28]), (s) => lay(s, 2, '#ffffff', [0, 0, 0], [0.36, 0.2, 0.3])] },
  { name: 'cardboard box', reach: 48, tints: CARD, build: [(s) => s.box('#ffffff', [0, 0.08, 0], [0.3, 0.16, 0.24]).box('#d8cdbb', [0, 0.163, 0], [0.05, 0.004, 0.242]).box('#efe6d8', [0.19, 0.15, 0], [0.1, 0.006, 0.23], [0, 0, -0.5])] },
  { name: 'plastic bag', reach: 48, tints: ['#4a4e54', '#b5afa2', '#7b8a8c', '#5a5d58'], build: [(s) => s.add(WADS[0], '#ffffff', [0, -0.01, 0], [0.16, 0.1, 0.13]), (s) => s.add(WADS[1], '#ffffff', [0, -0.01, 0], [0.19, 0.08, 0.13])] },
  { name: 'broken plank', reach: 40, tints: TIMBER, build: [(s) => s.box('#ffffff', [0, 0.02, 0], [0.07, 0.025, 0.5])] },
  { name: 'lump of brick', reach: 34, tints: ['#8c857a', '#94674f', '#7f786d'], build: [(s) => s.box('#ffffff', [0, 0.04, 0], [0.13, 0.08, 0.1], [0, 0.4, 0.05])] },
  { name: 'paper cup', reach: 34, tints: ['#c2b9a6', '#a08468', '#b3ada0'], build: [(s) => s.tube('#ffffff', [0, 0.045, 0], 0.032, 0.13, 0.046, 8, FLAT).tube('#b9b6ae', [0, 0.045, 0.07], 0.05, 0.012, 0.05, 8, FLAT), (s) => s.tube('#ffffff', [0, 0.045, 0], 0.032, 0.13, 0.046, 8, FLAT)] },
  { name: 'six-pack ring', reach: 34, tints: ['#b9bdb4'], build: [(s) => { for (let k = 0; k < 6; k++) s.ring('#ffffff', [((k % 3) - 1) * 0.085, 0.012, (Math.floor(k / 3) - 0.5) * 0.085], 0.04, 0.005, FLAT, 3, 7); return s }] },
  { name: 'crisp packet', reach: 34, tints: ['#8f5a4a', '#5f7884', '#a5935f', '#a6a49a'], build: [(s) => lay(s, 0, '#ffffff', [0, 0, 0], [0.14, 0.09, 0.19]).box('#d9d6cc', [0, 0.02, 0.088], [0.13, 0.006, 0.014])] },
  { name: 'sweet wrapper', reach: 28, tints: ['#a5564a', '#5f7884', '#a5935f'], build: [(s) => lay(s, 1, '#ffffff', [0, 0, 0], [0.09, 0.08, 0.06])] },
  { name: 'bottle top', reach: 28, tints: TINS, build: [(s) => s.tube('#ffffff', [0, 0.008, 0], 0.02, 0.012, 0.017, 7)] },
  { name: 'cork', reach: 28, tints: ANY, build: [(s) => s.tube('#c4a883', [0, 0.013, 0], 0.012, 0.05, 0.013, 6, FLAT)] },
]
/** What is found lying together. */
const DRIFTS: Drift[] = [
  { wide: 0.5, of: [['newspaper', 1], ['sheet of paper', 3]] }, { wide: 0.5, of: [['tin can', 4]] }, { wide: 0.5, of: [['glass bottle', 3]] }, { wide: 0.6, of: [['cardboard box', 1], ['piece of cardboard', 2]] },
  { wide: 0.5, of: [['plastic bag', 3], ['sheet of paper', 1]] }, { wide: 0.6, of: [['broken plank', 3], ['lump of brick', 2]] }, { wide: 0.5, of: [['paper cup', 3]] }, { wide: 0.5, of: [['six-pack ring', 1], ['crisp packet', 2], ['sweet wrapper', 2], ['bottle top', 2], ['cork', 1]] },
]

export function makeJunk() {
  const group = new Group(), all = new Group(), litter = new Group(), mat = material({ clean: true, skin: true, worn: true })
  const slot: number[] = [], count = models.map(() => 0)
  for (const j of JUNK) slot[j.id] = count[version(j)]++
  const make = (into: Group) => models.map((s, k) => {
    const m = new InstancedMesh(s.build(), mat, count[k])
    m.castShadow = m.receiveShadow = true
    m.frustumCulled = false
    into.add(m)
    return m
  })
  const live = make(group), before = make(all)
  const sunk = JUNK.map((j) => shore(j.x, j.z) >= 1 ? 0.03 : j.kind === 5 || j.kind === 8 ? 0 : 0.1 + (j.id % 4) * 0.05)
  const rest = JUNK.map((j) => stand(j.x, j.z, j.h - sunk[j.id], j.turn, j.size).multiply(new Matrix4().makeRotationZ(j.tilt * 0.6)))
  const fade = new Color()
  JUNK.forEach((j) => {
    const v = (j.turn * 37.7) % 1, w = (j.tilt * 91.3 + 50) % 1
    for (const m of [live, before]) { m[version(j)].setMatrixAt(slot[j.id], rest[j.id]); m[version(j)].setColorAt(slot[j.id], fade.setRGB(0.84 + v * 0.26, 0.85 + v * 0.2 + w * 0.05, 0.82 + v * 0.16 + w * 0.1)) }
  })
  all.visible = false
  const order = models.map((_, k) => JUNK.filter((j) => version(j) === k).map((j) => j.id))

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
  const heaps: Matrix4[] = [], mounds = JUNK.map((j): [number, number, number] => [j.x, j.z, j.kind === 3 ? 1.1 : 0.55]), drifts: [number, number, number][] = []
  for (let i = 0; i < 4000 && heaps.length < 64; i++) {
    const q = 86 * Math.sqrt(r()), a = r() * 6.283, x = q * Math.cos(a), z = q * Math.sin(a)
    if (shore(x, z) < 5 || blocked(x, z, 1.6) || roadDistance(x, z) < 3.2 || Math.hypot(x - PLAZA.x, z - PLAZA.z) < 5) continue
    const turn = r() * 6, wide = 0.7 + r() * 0.7
    heaps.push(stand(x, z, height(x, z) - 0.1, turn, wide, 0.62 + r() * 0.6)); mounds.push([x, z, wide * 1.75])
    drifts.push([x, z, 3.1])
  }
  for (const j of JUNK) if (shore(j.x, j.z) > -3) drifts.push([j.x, j.z, 1.6])

  // Small litter gathers around the heaps, as the wind leaves it. Each piece stands alone, so any of them can be picked up.
  const kinds = LITTER.map((k) => ({ ...k, shapes: k.build.map((b, n) => worn(b(S()), n, 0.3, 0.1)) }))
  const stains: Matrix4[] = [], scum: Matrix4[] = [], bits: Loose[] = [], pr = rng(501)
  const onDisc = (radius: number): [number, number] => { const q = radius * Math.sqrt(r()), a = r() * 6.283; return [q * Math.cos(a), q * Math.sin(a)] }
  /** Lets a few things fall together. Their numbers follow from the city alone, so what was picked up can be saved. */
  const drop = (what: Drift, x: number, z: number) => {
    for (const [name, many] of what.of) for (let i = 0; i < many; i++) {
      const a = pr() * 6.283, q = what.wide * Math.sqrt(pr()), px = x + Math.cos(a) * q, pz = z + Math.sin(a) * q, turn = pr() * 6.283, scale = 0.95 + pr() * 0.4, shape = pr(), tint = pr(), tone = 0.86 + pr() * 0.2
      if (blocked(px, pz, 0) || mounds.some((o) => (o[0] - px) ** 2 + (o[1] - pz) ** 2 < o[2] ** 2)) continue // nothing out of reach under a heap
      const kind = kinds.findIndex((k) => k.name === name), k = kinds[kind], h = Math.max(0, height(px, pz))
      bits.push({ id: bits.length, name, x: px, z: pz, h, size: 0, kind, shape: Math.floor(shape * k.shapes.length), at: stand(px, pz, h + 0.008, turn, scale), scale, tint: new Color(k.tints[Math.floor(tint * k.tints.length)]).multiplyScalar(tone) })
    }
  }
  for (let i = 0, n = 0; i < 40000 && n < 2500; i++) {
    let x = 0, z = 0
    const where = i % 20
    if (where < 6 && HOUSES.length) { // blown up against a wall
      const o = pick(r, HOUSES), a = r() * 6.283
      let q = 1.4
      while (q < 8 && blocked(o.x + Math.cos(a) * q, o.z + Math.sin(a) * q, 0.05)) q += 0.25
      q += r() * r() * 1.1; x = o.x + Math.cos(a) * q; z = o.z + Math.sin(a) * q
    } else if (where < 10) { // washed along the kerb
      [x, z] = onDisc(92)
      const k = roadDistance(x, z)
      if (k < 1.1 || k > 1.75) continue
    } else if (where < 13) { // left by the tide, in a line that comes and goes
      const u = r(), q = r() * r(), x0 = (u - 0.5) * 176, at = beachAt(u, 1.7 + Math.sin(x0 * 0.31) * 0.7 + q * 1.4, -88, 88)
      if (!at) continue
      x = at.x; z = at.z
      if (Math.sin(x * 0.17 + 1) + Math.sin(x * 0.41) < -0.5) continue
    } else if (where < 19) {
      const [a, b, wide] = pick(r, drifts), t = r() * 6.283, d = wide * (0.3 + 0.4 * Math.sqrt(-2 * Math.log(1 - r() * 0.95)))
      x = a + Math.cos(t) * d; z = b + Math.sin(t) * d
    } else [x, z] = onDisc(94)
    const d = shore(x, z)
    if (d < -9 || (d < 1 && i % 3) || Math.hypot(x, z) > 96 || blocked(x, z, 0)) continue
    // only light things float
    drop(DRIFTS[d < 1 ? [0, 2, 4, 6][n % 4] : n % 8], x, z); r(); r(); n++
  }
  // what has leaked out underneath, wherever the ground is flat enough to hold it
  for (const [x, z, wide] of drifts) {
    const w = wide > 3 ? 2.1 : 1.15, h = height(x, z)
    if ([[w, 0], [-w, 0], [0, w], [0, -w]].every(([a, b]) => Math.abs(height(x + a * 0.7, z + b * 0.7) - h) < 0.1) && r() < (wide > 3 ? 1 : 0.5)) stains.push(stand(x + (r() - 0.5) * 0.7, z + (r() - 0.5) * 0.7, h + 0.035, r() * 6, w * (0.75 + r() * 0.4), 1, w * (0.6 + r() * 0.4)))
  }
  for (const j of JUNK) if (shore(j.x, j.z) < -1) scum.push(stand(j.x, j.z, 0.05, r() * 6, 1.1 + r() * 0.4, 1, 0.9 + r() * 0.4))
  const oil = S(), foam = S(), fr = rng(29)
  oil.add(ragged(1), '#4d443a', [0, 0, 0], [0.92, 1, 0.92]).add(ragged(1.3), '#37322e', [0.05, 0.006, 0.03], [0.74, 1, 0.74])
  for (let i = 0; i < 5; i++) oil.add(ragged(i), '#37322e', [Math.cos(i * 1.4) * 1.15, 0.002, Math.sin(i * 1.4) * 1.1], [0.1 + (i % 3) * 0.06, 1, 0.1 + (i % 3) * 0.06])
  // scum: a broken trail of froth and flecks that has caught on whatever floats there
  for (let i = 0; i < 26; i++) { const a = fr() * 6.283, q = 0.75 + fr() * fr() * 1.1, w = 0.03 + fr() * fr() * 0.17; foam.add(ragged(i), pick(fr, ['#77766a', '#85836f', '#6a6a60', '#8f8c7c']), [Math.cos(a) * q, 0, Math.sin(a) * q * 0.75], [w * 1.7, 1, w], [0, fr() * 3, 0]) }
  const lm = material({ grows: 'litter', clean: true, skin: true, worn: true }), ls = shadowMaterial({ grows: 'litter' })
  const put = (g: BufferGeometry, list: Matrix4[], shadow: boolean, reach?: number) => {
    if (!list.length) return
    const m = new InstancedMesh(g, lm, list.length), tone = new Color()
    list.forEach((t, i) => { m.setMatrixAt(i, t); const v = (i * 0.618) % 1; m.setColorAt(i, tone.setRGB(0.86 + v * 0.2, 0.86 + v * 0.17, 0.84 + v * 0.14)) })
    m.frustumCulled = false
    m.receiveShadow = true
    if (shadow) { m.castShadow = true; m.customDepthMaterial = ls }
    litter.add(m)
    thin(m, list, (h) => h < 0.56, reach)
  }
  const taken = new Set<number>(), GONE = new Matrix4().makeScale(0, 0, 0), sets: { mesh: InstancedMesh; list: Matrix4[]; own: Loose[] }[] = [], setOf = new Map<number, [number, number]>()
  kinds.forEach((k, kind) => k.shapes.forEach((g, shape) => {
    const own = bits.filter((b) => b.kind === kind && b.shape === shape)
    if (!own.length) return
    g.computeBoundingBox()
    const wide = g.boundingBox!.getSize(new Vector3()), mesh = new InstancedMesh(g, lm, own.length), list = own.map((b) => b.at.clone())
    own.forEach((b, i) => { b.size = Math.max(wide.x, wide.y, wide.z) * b.scale; setOf.set(b.id, [sets.length, i]); mesh.setMatrixAt(i, b.at); mesh.setColorAt(i, b.tint) })
    mesh.frustumCulled = false
    mesh.receiveShadow = true
    litter.add(mesh)
    sets.push({ mesh, list, own })
    thin(mesh, list, (h, i) => h < 0.56 && !taken.has(own[i].id), k.reach, 0, k.reach < 40) // too small to see from further off
  }))
  /** Takes the ones in `gone` out of what is on screen now; the lists leave them out the next time the land heals. */
  const wipe = (n: number, gone: Loose[]) => {
    const { mesh } = sets[n], a = mesh.instanceMatrix.array, where = new Set(gone.map((b) => `${Math.fround(b.at.elements[12])},${Math.fround(b.at.elements[14])}`))
    for (let i = 0; i < mesh.count; i++) if (where.has(`${a[i * 16 + 12]},${a[i * 16 + 14]}`)) mesh.setMatrixAt(i, GONE)
    mesh.instanceMatrix.needsUpdate = true
  }
  const CELL = 2, squares = new Map<number, Loose[]>(), square = (u: number, v: number) => (u + 500) * 1000 + v + 500
  for (const b of bits) { const k = square(Math.floor(b.x / CELL), Math.floor(b.z / CELL)), l = squares.get(k); if (l) l.push(b); else squares.set(k, [b]) }
  const bare = material({ clean: true, skin: true, worn: true })
  const loose = {
    total: bits.length, kinds,
    /** What lies within `reach` and can still be picked up, nearest first. */
    near(x: number, z: number, reach: number): Bit[] {
      const found: [number, Loose][] = []
      for (let u = Math.floor((x - reach) / CELL); u <= Math.floor((x + reach) / CELL); u++) for (let v = Math.floor((z - reach) / CELL); v <= Math.floor((z + reach) / CELL); v++) for (const b of squares.get(square(u, v)) ?? []) {
        const d = Math.hypot(b.x - x, b.z - z)
        if (d <= reach && !taken.has(b.id) && healAt(b.x, b.z) < 0.4) found.push([d, b])
      }
      return found.sort((a, b) => a[0] - b[0]).map((f) => f[1])
    },
    /** The bits picked up most recently, at most `n`. */
    last: (n: number) => [...taken].slice(-n).reverse(),
    /** Picks one up: it leaves the ground at once, and comes back as a thing of its own for a hand to hold. Dispose of its geometry afterwards. */
    take(id: number): Object3D {
      const b = bits[id], [n, i] = setOf.get(id)!
      const g = kinds[b.kind].shapes[b.shape].clone(), c = g.attributes.color
      g.center().scale(b.scale, b.scale, b.scale)
      for (let k = 0; k < c.count; k++) c.setXYZ(k, c.getX(k) * b.tint.r, c.getY(k) * b.tint.g, c.getZ(k) * b.tint.b)
      if (!taken.has(id)) { taken.add(id); wipe(n, [b]); sets[n].list[i].copy(GONE) }
      const mesh = new Mesh(g, bare)
      mesh.name = b.name; mesh.castShadow = true
      return mesh
    },
    /** Exactly these have been picked up. Call it before `setHealed`, which then leaves them out of the drawing altogether. */
    setTaken(ids: Iterable<number>) {
      taken.clear()
      for (const id of ids) if (bits[id]) taken.add(id)
      sets.forEach(({ list, own }, n) => { own.forEach((b, i) => list[i].copy(taken.has(b.id) ? GONE : b.at)); const gone = own.filter((b) => taken.has(b.id)); if (gone.length) wipe(n, gone) })
    },
  }
  put(oil.build(), stains, false, 80)
  put(foam.build(), scum, false, 60)
  put(worn(heap, 2, 0.28, 0.5), heaps, true)

  const m = new Matrix4(), n = new Matrix4()
  return {
    group, all, litter, loose,
    /** Draws one piece lifted by `up`, turned by `spin` and scaled by `size`; 0 hides it. */
    pose(id: number, up = 0, spin = 0, size = 1, squash = 1) {
      const j = JUNK[id], k = version(j), mesh = live[k], here = order[k]
      // pieces that are gone wait at the end of the list, where they cost nothing
      const trade = (to: number) => {
        const from = slot[id], other = here[to]
        if (from === to) return
        for (const a of [mesh.instanceMatrix, mesh.instanceColor!]) { const w = a.itemSize, l = a.array as Float32Array, t = l.slice(from * w, from * w + w); l.copyWithin(from * w, to * w, to * w + w); l.set(t, to * w); a.needsUpdate = true }
        here[from] = other; slot[other] = from; here[to] = id; slot[id] = to
      }
      if (size <= 0) { if (slot[id] < mesh.count) { trade(mesh.count - 1); mesh.count--; mesh.visible = mesh.count > 0 } return }
      if (slot[id] >= mesh.count) { trade(mesh.count); mesh.count++; mesh.visible = true }
      if (!up && !spin && size === 1 && squash === 1) mesh.setMatrixAt(slot[id], rest[id])
      else mesh.setMatrixAt(slot[id], stand(j.x, j.z, j.h + up - sunk[j.id], j.turn + spin, j.size * size, j.size * size * squash, j.size * size, m).multiply(n.makeRotationZ(j.tilt * 0.6)))
      mesh.instanceMatrix.needsUpdate = true
    },
  }
}
