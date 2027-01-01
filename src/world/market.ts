// Market stalls, a food cart and a fishing hut, put together from the same planks, tiles, cloth and lanterns as the rest of the town.
import { Matrix4 } from 'three'
import { height, rng, stand } from './globe.ts'
import { awning, Builder, darker, lantern, pane, tiled } from './houses.ts'
import { plan } from './plan.ts'
import { STEP, type Stand } from './layout.ts'
import type { Shape, V3 } from './shape.ts'

const PALE = '#cbb591', WOOD = '#a98660', DARK = '#8f6444', CREAM = '#f4ead8', BRASS = '#c9973f', ROPE = '#d8c6a0', TIN = '#a9b2ae', ICE = '#dfeaec'
const CLOTH = ['#b4604d', '#5f8c86', '#c89c56', '#7a967e', '#64899a']
type R = () => number
/** How far the ground beside a stall lies above or below its own floor. */
let low = (_x: number, _z: number) => 0
const pick = <T,>(a: readonly T[], r: R) => a[Math.floor(r() * a.length) % a.length]
/** Draws something tipped forward, or turned, around a point. */
function tipped(b: Builder, at: V3, tip: number, turn: number, draw: (s: Shape) => void) {
  const was = b.small.base.clone()
  b.small.base.multiply(new Matrix4().makeTranslation(...at)).multiply(new Matrix4().makeRotationY(turn)).multiply(new Matrix4().makeRotationX(tip))
  draw(b.small); b.small.base.copy(was)
}
/** A slatted box, open at the top, `w` by `d`. */
function tray(s: Shape, w: number, d: number, h = 0.12) {
  s.as('wood').box(WOOD, [0, 0.01, 0], [w, 0.02, d])
  for (const k of [-1, 1]) for (const y of [0.04, 0.1]) s.box(y < 0.05 ? PALE : WOOD, [0, y * (h / 0.12), (k * d) / 2], [w, 0.05, 0.016]).box(y < 0.05 ? WOOD : PALE, [(k * w) / 2, y * (h / 0.12), 0], [0.016, 0.05, d])
  s.as('plain')
}
/** A slate on two legs with a drawing and a few lines of chalk. */
function slate(b: Builder, x: number, z: number, turn: number, c: string) {
  const y = low(x, z)
  tipped(b, [x, y, z], -0.16, turn, (s) => {
    s.as('wood'); for (const k of [-1, 1]) s.box(WOOD, [k * 0.19, 0.3, 0], [0.035, 0.6, 0.03]); s.box(WOOD, [0, 0.58, 0], [0.41, 0.035, 0.032]).box(WOOD, [0, 0.13, 0], [0.41, 0.035, 0.032]).as('plain').box('#2f3a38', [0, 0.355, 0], [0.35, 0.42, 0.014])
    s.box(c, [-0.09, 0.47, 0.009], [0.09, 0.08, 0.004], [0, 0, 0.3]); for (let i = 0; i < 4; i++) s.box('#e9e6dc', [0.02 - (i % 2) * 0.03, 0.39 - i * 0.055, 0.009], [0.22 - (i % 3) * 0.05, 0.012, 0.004], [0, 0, 0.02])
  })
  tipped(b, [x - Math.sin(turn) * 0.2, y, z - Math.cos(turn) * 0.2], 0.16, turn, (s) => { s.as('wood'); for (const k of [-1, 1]) s.box(WOOD, [k * 0.19, 0.3, 0], [0.03, 0.6, 0.025]); s.as('plain') })
}
function basket(s: Shape, x: number, y: number, z: number, r: number, h: number) {
  s.tube('#a9824e', [x, y + h / 2, z], r * 0.78, h, r, 14); for (let i = 0; i < 3; i++) s.ring(i % 2 ? '#b98f58' : '#c9a26a', [x, y + (h * (i + 0.6)) / 3, z], r * (0.84 + i * 0.07), 0.011, [Math.PI / 2, 0, 0], 4, 16)
  s.ring('#c9a26a', [x, y + h, z], r, 0.016, [Math.PI / 2, 0, 0], 5, 16).tube('#6b4d2e', [x, y + h - 0.02, z], r * 0.93, 0.01, r * 0.93, 14)
}

// ---- What is for sale ----
type Goods = (b: Builder, r: R) => void
const FRUIT: [string, string, number][] = [['#e08a35', '#d97a2a', 0.047], ['#e3c243', '#d8b53a', 0.043], ['#c0442f', '#cc5436', 0.042], ['#8aa145', '#789238', 0.046], ['#57324f', '#663d5c', 0.045], ['#d9a05a', '#c98f4c', 0.044]]
const fruit: Goods = (b, r) => {
  const from = Math.floor(r() * 6)
  for (let i = 0; i < 6; i++) {
    const [c, d, size] = FRUIT[(from + i) % 6], x = -0.72 + (i % 3) * 0.72, back = i > 2
    tipped(b, [x, back ? 0.9 : 0.73, back ? -0.02 : 0.32], 0.38, (r() - 0.5) * 0.06, (s) => {
      tray(s, 0.64, 0.34)
      for (let u = 0; u < 6; u++) for (let v = 0; v < 3; v++) s.knob(r() < 0.5 ? c : d, [-0.25 + u * 0.1 + (r() - 0.5) * 0.02, 0.085 + r() * 0.02, -0.11 + v * 0.11 + (r() - 0.5) * 0.02], [size, size * (0.9 + r() * 0.2), size])
      for (let k = 0; k < 4; k++) s.knob(c, [-0.13 + k * 0.09, 0.155, (r() - 0.5) * 0.12], [size, size, size])
      s.box(CREAM, [0.2, 0.2, -0.16], [0.13, 0.09, 0.008], [-0.1, 0, 0]).box('#5b4a3a', [0.2, 0.205, -0.154], [0.08, 0.012, 0.004], [-0.1, 0, 0]).box(WOOD, [0.2, 0.13, -0.163], [0.012, 0.1, 0.01])
    })
  }
  const s = b.small
  s.as('wood').box(DARK, [0, 0.8, -0.02], [2.16, 0.18, 0.06]).as('plain')
  // melons and a sack of onions on the ground, and bunches hung from the beam
  const g = low(-0.86, 0.86), k = low(0.95, 0.86)
  for (let i = 0; i < 4; i++) s.ball(i % 2 ? '#6f8f46' : '#86a255', [-0.98 + (i % 2) * 0.24, g + 0.1 + (i > 2 ? 0.18 : 0), 0.82 + (i >> 1) * 0.1], [0.13, 0.12, 0.14], [0, i, 0])
  s.tube('#b9a077', [0.95, k + 0.16, 0.86], 0.18, 0.34, 0.2, 12).ring('#a58c63', [0.95, k + 0.33, 0.86], 0.2, 0.035, [Math.PI / 2, 0, 0], 6, 14); for (let i = 0; i < 9; i++) s.knob(i % 3 ? '#c98d4b' : '#b3743c', [0.95 + Math.cos(i * 2.4) * 0.11, k + 0.34 + (i % 3) * 0.02, 0.86 + Math.sin(i * 2.4) * 0.11], [0.055, 0.05, 0.055])
  for (const x of [-0.55, 0.5]) { s.tube('#6b5a3a', [x, 1.79, 0.2], 0.008, 0.26, 0.008, 4); for (let i = 0; i < 8; i++) s.ball(x < 0 ? '#e3c243' : '#c0442f', [x + Math.cos(i * 2.4) * 0.05, 1.66 - i * 0.032, 0.2 + Math.sin(i * 2.4) * 0.05], x < 0 ? [0.022, 0.085, 0.022] : [0.03, 0.045, 0.03], [Math.sin(i) * 0.4, 0, Math.cos(i * 2.4) * 0.5]) }
  scales(s, 0.02, 1.0, -0.2)
}
function scales(s: Shape, x: number, y: number, z: number) {
  s.tube(BRASS, [x, y, z], 0.07, 0.02, 0.06, 12).tube(BRASS, [x, y + 0.16, z], 0.012, 0.32, 0.01, 6).box(BRASS, [x, y + 0.31, z], [0.42, 0.014, 0.014], [0, 0, 0.07])
  for (const k of [-1, 1]) { const top = y + 0.31 + k * 0.014, low = y + 0.13 + k * 0.014; s.tube(BRASS, [x + k * 0.2, low, z], 0.045, 0.02, 0.075, 12); for (let i = 0; i < 3; i++) { const a = i * 2.09; s.box(BRASS, [x + k * 0.2 + Math.cos(a) * 0.033, (top + low) / 2, z + Math.sin(a) * 0.033], [0.004, top - low, 0.004], [Math.sin(a) * 0.36, 0, -Math.cos(a) * 0.36]) } }
}
const BLOOMS = ['#c65f6e', '#e0b244', '#f1e7d6', '#7d78bd', '#d98a5b', '#b65a86']
function bunch(s: Shape, x: number, y: number, z: number, c: string, r: R, many = 9, tall = 0.26) {
  for (let i = 0; i < many; i++) { const a = i * 2.4, q = Math.sqrt(i / many), dx = Math.cos(a) * q * 0.12, dz = Math.sin(a) * q * 0.12, h = tall * (0.86 + r() * 0.3) - q * 0.05
    s.box('#5f7a42', [x + dx * 0.55, y + h / 2, z + dz * 0.55], [0.01, h, 0.01], [dz * 1.7, 0, -dx * 1.7]); s.knob(r() < 0.75 ? c : '#f4ead8', [x + dx, y + h, z + dz], [0.037, 0.03, 0.037]).ball('#d9a93e', [x + dx, y + h + 0.022, z + dz], [0.014, 0.012, 0.014])
    if (i % 2) s.box(i % 3 ? '#6c8a4b' : '#57743d', [x + dx * 1.15, y + h * 0.62, z + dz * 1.15], [0.05, 0.11, 0.008], [dz * 3, a, -dx * 3]) }
}
const flowers: Goods = (b, r) => {
  const s = b.small, tin = (x: number, y: number, z: number, big: number, c: string) => { s.tube(c, [x, y + 0.11 * big, z], 0.075 * big, 0.22 * big, 0.105 * big, 12).ring(darker(c, 0.85), [x, y + 0.22 * big, z], 0.105 * big, 0.008, [Math.PI / 2, 0, 0], 4, 14).ring(darker(c, 0.85), [x, y + 0.1 * big, z], 0.092 * big, 0.006, [Math.PI / 2, 0, 0], 4, 14); bunch(s, x, y + 0.14 * big, z, pick(BLOOMS, r), r, 11, 0.27 * big) }
  for (let i = 0; i < 5; i++) tin(-0.86 + i * 0.43, 0.7, 0.34, 0.95, pick([TIN, '#8aa39b', '#b9694d'], r))
  s.as('wood').box(WOOD, [0, 0.94, -0.06], [2.1, 0.035, 0.3]); for (const x of [-0.9, 0, 0.9]) s.box(WOOD, [x, 0.82, -0.06], [0.04, 0.24, 0.26]); s.as('plain')
  for (let i = 0; i < 4; i++) tin(-0.7 + i * 0.47, 0.96, -0.06, 0.85, pick([TIN, '#c9a258', '#8aa39b'], r))
  for (let i = 0; i < 5; i++) { const x = -1 + i * 0.5, g = low(x, 0.84 + (i % 2) * 0.1) - 0.01; s.tube(i % 2 ? '#b5694a' : '#a85c42', [x, g + 0.1, 0.84 + (i % 2) * 0.1], 0.1, 0.2, 0.14, 12).ring('#8f4d37', [x, g + 0.2, 0.84 + (i % 2) * 0.1], 0.14, 0.014, [Math.PI / 2, 0, 0], 4, 14); bunch(s, x, g + 0.16, 0.84 + (i % 2) * 0.1, BLOOMS[(i * 2 + 1) % 6], r, 14, 0.2) }
}
const fish: Goods = (b, r) => {
  const s = b.small
  for (let i = 0; i < 3; i++) tipped(b, [-0.72 + i * 0.72, 0.74, 0.22], 0.3, 0, (s) => {
    tray(s, 0.66, 0.6, 0.11); s.box(ICE, [0, 0.055, 0], [0.62, 0.06, 0.56]); for (let k = 0; k < 26; k++) s.ball(k % 3 ? '#f2f8f8' : '#cfe0e4', [(r() - 0.5) * 0.58, 0.09, (r() - 0.5) * 0.52], [0.03, 0.02, 0.026], [r() * 3, r() * 3, 0])
    if (i === 1) { for (let k = 0; k < 9; k++) { const x = -0.22 + (k % 3) * 0.22, z = -0.17 + Math.floor(k / 3) * 0.17; s.ball('#cf6a48', [x, 0.13, z], [0.055, 0.03, 0.045]); for (const q of [-1, 1]) { s.ball('#d97a55', [x + q * 0.07, 0.13, z + 0.04], [0.026, 0.018, 0.02]); for (let l = 0; l < 3; l++) s.box('#b9573a', [x + q * 0.06, 0.12, z - 0.03 + l * 0.022], [0.06, 0.008, 0.008], [0, q * (l - 1) * 0.4, q * -0.4]) } } return }
    for (let k = 0; k < 6; k++) { const x = -0.25 + k * 0.1, c = i ? pick(['#c98a78', '#d39a86'], r) : pick(['#7f97a0', '#94a9ae'], r), t = 0.12 + (r() - 0.5) * 0.14; s.ball(c, [x, 0.125, 0], [0.036, 0.03, 0.17], [0, t, 0]).ball('#e6e8e2', [x, 0.118, 0.01], [0.032, 0.026, 0.15], [0, t, 0]).cone(darker(c, 0.85), [x - Math.sin(t) * 0.19, 0.125, -Math.cos(t) * 0.19], 0.045, 0.07, 4, [Math.PI / 2, 0, t]).ball('#26292b', [x + Math.sin(t) * 0.13 + 0.026, 0.14, Math.cos(t) * 0.13], [0.007, 0.007, 0.007]) }
  })
  for (let i = 0; i < 5; i++) s.ball(i % 2 ? '#e3c243' : '#d8b53a', [0.9 + Math.cos(i * 2.4) * 0.06, 0.79 + (i > 3 ? 0.05 : 0), -0.16 + Math.sin(i * 2.4) * 0.06], [0.036, 0.033, 0.045], [0, i, 0])
  scales(s, -0.3, 0.74, -0.22)
  const g = low(1, 0.86)
  s.as('wood').tube(WOOD, [1, g + 0.18, 0.86], 0.17, 0.4, 0.19, 14).as('plain'); for (const y of [0.08, 0.28]) s.ring('#5a5450', [1, g + y, 0.86], 0.185, 0.01, [Math.PI / 2, 0, 0], 4, 16); s.tube('#35525a', [1, g + 0.365, 0.86], 0.175, 0.01, 0.175, 14)
}
const bread: Goods = (b, r) => {
  const s = b.small
  for (let i = 0; i < 4; i++) { const x = -0.8 + i * 0.53, n = 5; basket(s, x, 0.7, 0.28, 0.21, 0.14)
    if (i % 2) for (let k = 0; k < n; k++) { const t = (k - 2) * 0.1; s.ball(k % 2 ? '#c98b45' : '#d79b52', [x + (k - 2) * 0.055, 0.96, 0.27], [0.034, 0.24, 0.034], [0.3 + (k % 2) * 0.07, 0, -t]); for (let q = -1; q < 2; q++) s.box('#f0d29b', [x + (k - 2) * 0.055 + t * q * 0.08, 0.97 + q * 0.09, 0.307 + q * 0.027], [0.035, 0.011, 0.006], [0.3, 0, 0.5]) }
    else for (let k = 0; k < 6; k++) { const a = k * 1.05, top = k === 5; s.ball(k % 2 ? '#b9753a' : '#cb8a48', [x + (top ? 0 : Math.cos(a) * 0.1), top ? 0.94 : 0.86, 0.28 + (top ? 0 : Math.sin(a) * 0.1)], [0.085, 0.06, 0.085]).box('#efd6a6', [x + (top ? 0 : Math.cos(a) * 0.1), top ? 0.998 : 0.918, 0.28 + (top ? 0 : Math.sin(a) * 0.1)], [0.08, 0.006, 0.012], [0, a, 0]) } }
  s.as('wood').box(WOOD, [0, 1.02, -0.12], [2.1, 0.035, 0.3]); for (const x of [-0.95, 0, 0.95]) s.box(WOOD, [x, 0.86, -0.12], [0.04, 0.32, 0.26]); s.as('plain')
  // cheeses and jars of honey
  for (let i = 0; i < 3; i++) s.tube(pick(['#e0b95a', '#d9a648', '#eadcb8'], r), [-0.78 + i * 0.33, 1.085, -0.12], 0.13, 0.09, 0.13, 18).tube(CREAM, [-0.78 + i * 0.33, 1.132, -0.12], 0.07, 0.006, 0.07, 12)
  for (let i = 0; i < 7; i++) s.tube(i % 2 ? '#c9832c' : '#d99a3a', [0.26 + (i % 4) * 0.19, 1.1, -0.18 + (i >> 2) * 0.13], 0.045, 0.12, 0.045, 10).tube(CREAM, [0.26 + (i % 4) * 0.19, 1.17, -0.18 + (i >> 2) * 0.13], 0.05, 0.025, 0.044, 10)
}
const jars: Goods = (b, r) => {
  const s = b.small, CLAY = ['#b5694a', '#c07c5a', '#d9c3a0', '#5f8a9a', '#7a967e'], jug = (x: number, y: number, z: number, k: number, c: string) => {
    s.tube(c, [x, y + 0.06 * k, z], 0.06 * k, 0.12 * k, 0.105 * k, 14).tube(c, [x, y + 0.165 * k, z], 0.105 * k, 0.09 * k, 0.055 * k, 14).tube(c, [x, y + 0.24 * k, z], 0.05 * k, 0.07 * k, 0.065 * k, 14).ring(darker(c, 0.8), [x, y + 0.275 * k, z], 0.062 * k, 0.009 * k, [Math.PI / 2, 0, 0], 4, 14).ring(c, [x + 0.1 * k, y + 0.2 * k, z], 0.05 * k, 0.011 * k, [0, 0, 0], 4, 12)
    for (const h of [0.085, 0.125]) s.ring(CREAM, [x, y + h * k, z], (h === 0.085 ? 0.088 : 0.106) * k, 0.006, [Math.PI / 2, 0, 0], 3, 16) }
  for (let i = 0; i < 6; i++) jug(-0.9 + i * 0.36, 0.7, 0.3 + (i % 2) * 0.1, 0.95 + r() * 0.3, CLAY[(i + Math.floor(r() * 3)) % 5])
  s.as('wood').box(WOOD, [0, 1.06, -0.1], [2.1, 0.035, 0.28]); for (const x of [-0.95, 0, 0.95]) s.box(WOOD, [x, 0.88, -0.1], [0.04, 0.36, 0.24]); s.as('plain')
  for (let i = 0; i < 6; i++) { const c = CLAY[(i * 2) % 5], x = -0.86 + i * 0.345; if (i % 2) jug(x, 1.08, -0.1, 0.72, c); else tipped(b, [x, 1.22, -0.13], -0.2, 0, (q) => { q.tube(c, [0, 0, 0], 0.13, 0.016, 0.13, 20, [Math.PI / 2, 0, 0]).tube(CREAM, [0, 0, 0.009], 0.085, 0.006, 0.085, 18, [Math.PI / 2, 0, 0]); for (let k = 0; k < 8; k++) q.ball(darker(c, 0.75), [Math.cos(k * 0.785) * 0.107, Math.sin(k * 0.785) * 0.107, 0.01], [0.011, 0.011, 0.005]); q.ball(c, [0, 0, 0.013], [0.03, 0.03, 0.005]) }) }
  jug(-0.98, low(-0.98, 0.88) - 0.01, 0.88, 1.5, '#b5694a'); jug(1, low(1, 0.84) - 0.01, 0.84, 1.25, '#d9c3a0')
}
const GOODS: Record<string, Goods> = { fruit, flowers, fish, bread, jars }

/** A wooden counter under a striped awning. You buy from the front, which looks along z; the keeper stands behind it. */
function stall(b: Builder, o: Stand, r: R) {
  const { big: s, small: f } = b, c = pick(CLOTH, r), W = 2.3, paint = darker(c, 0.94)
  // it stands level, whatever the ground does, on posts that go a little way in
  s.as('wood')
  for (const x of [-W / 2, W / 2]) s.box(PALE, [x, 1, -0.45], [0.075, 2.6, 0.075]).box(PALE, [x, 0.75, 0.52], [0.075, 2.1, 0.075]).box(WOOD, [x, 1.9, 0.02], [0.05, 0.06, 1.16], [0.42, 0, 0])
  s.box(WOOD, [0, 0.66, 0.13], [W - 0.06, 0.06, 0.86]).box(DARK, [0, 2.24, -0.45], [W + 0.16, 0.08, 0.08]).box(DARK, [0, 1.83, 0.52], [W + 0.16, 0.07, 0.07])
  const n = 13; for (let i = 0; i < n; i++) s.box(i % 2 ? paint : darker(paint, 1.06), [-W / 2 + 0.09 + ((W - 0.18) * i) / (n - 1), 0.31 + ((i * 5) % 3) * 0.006, 0.54], [0.155, 0.64, 0.03])
  for (const x of [-1, 1]) for (let i = 0; i < 5; i++) s.box(i % 2 ? paint : darker(paint, 1.06), [x * (W / 2 - 0.01), 0.31, -0.2 + i * 0.16], [0.03, 0.64, 0.145])
  f.as('wood').box(CREAM, [0, 0.61, 0.565], [W, 0.07, 0.03]).box(CREAM, [0, 0.05, 0.565], [W, 0.07, 0.03]).box(WOOD, [0, 0.26, 0], [W - 0.1, 0.035, 0.66]); for (const x of [-0.75, 0.05, 0.7]) { f.box('#c99a63', [x, 0.4, -0.05], [0.46, 0.24, 0.42], [0, x * 0.1, 0]); for (const y of [0.34, 0.45]) f.box(DARK, [x, y, -0.27], [0.47, 0.012, 0.01], [0, x * 0.1, 0]) }
  f.as('plain')
  b.wall(0, -0.45); awning(b, 0, 2.3, W + 0.3, 1.25, c); b.front()
  GOODS[o.kind](b, r)
  lantern(b, -W / 2 + 0.02, 1.62); f.as('plain')
  slate(b, W / 2 + 0.36, 0.62, -0.25, ({ fruit: '#d98338', flowers: '#c65f6e', fish: '#7f9fab', bread: '#d79b52' } as Record<string, string>)[o.kind] ?? '#b5694a')
}
/** A food cart on two big spoked wheels, with a glass case of ices under a striped roof. */
function cart(b: Builder, _o: Stand, r: R) {
  const { big: s, small: f } = b, c = pick(['#5f8c86', '#b4604d', '#64899a'], r), L = 1.5
  s.as('wood').box(c, [0, 0.58, 0], [L, 0.5, 0.74]).box(darker(c, 0.8), [0, 0.3, 0], [L - 0.1, 0.09, 0.64]).box(CREAM, [0, 0.85, 0], [L + 0.1, 0.05, 0.84]).as('plain')
  for (const z of [-1, 1]) { // wheels of wood and iron
    f.ring('#4a3a30', [0.34, 0.31, z * 0.45], 0.28, 0.026, [0, 0, 0], 6, 28).ring('#5a5450', [0.34, 0.31, z * 0.45], 0.306, 0.009, [0, 0, 0], 4, 28).tube(BRASS, [0.34, 0.31, z * 0.47], 0.045, 0.07, 0.04, 10, [Math.PI / 2, 0, 0])
    for (let i = 0; i < 5; i++) f.box(CREAM, [0.34, 0.31, z * 0.45], [0.54, 0.024, 0.022], [0, 0, i * 0.628])
  }
  for (const z of [-0.28, 0.28]) s.as('wood').box(WOOD, [-0.6, 0.15, z], [0.055, 0.42, 0.055]).tube(WOOD, [-1, 0.72, z], 0.024, 0.66, 0.024, 7, [0, 0, 1.45])
  s.tube(DARK, [-1.32, 0.76, 0], 0.026, 0.64, 0.026, 8, [Math.PI / 2, 0, 0]).as('plain')
  // painted panels, a brass rail, and the case of ices
  for (const z of [-1, 1]) for (const x of [-0.5, 0, 0.5]) f.box(CREAM, [x, 0.6, z * 0.373], [0.42, 0.34, 0.012]).box(darker(c, 1.1), [x, 0.6, z * 0.38], [0.37, 0.29, 0.012]).cone('#d9a860', [x, 0.56, z * 0.392], 0.045, 0.13, 8, [Math.PI, 0, 0]).ball(['#e7b3b4', '#f4ead8', '#b9cf9c'][Math.round(x * 2) + 1], [x, 0.655, z * 0.392], [0.05, 0.05, 0.018])
  f.tube(BRASS, [0, 0.9, 0.43], 0.012, L + 0.06, 0.012, 6, [0, 0, Math.PI / 2]); for (const x of [-0.7, 0, 0.7]) f.tube(BRASS, [x, 0.885, 0.42], 0.01, 0.05, 0.01, 5)
  for (let i = 0; i < 6; i++) { const x = -0.36 + (i % 3) * 0.3, z = -0.13 + (i > 2 ? 0.25 : 0), ice = ['#e7b3b4', '#f4ead8', '#b9cf9c', '#8a5c44', '#eac36a', '#a98bb4'][i]; f.box(TIN, [x, 0.91, z], [0.27, 0.08, 0.22]); for (let k = 0; k < 4; k++) f.knob(ice, [x - 0.07 + (k % 2) * 0.13, 0.955 + r() * 0.015, z - 0.045 + (k >> 1) * 0.09], [0.075, 0.045, 0.06]) }
  for (const x of [-0.54, 0.42]) f.box(CREAM, [x, 1.03, 0.25], [0.025, 0.3, 0.025]).box(CREAM, [x, 1.03, -0.25], [0.025, 0.3, 0.025]); f.box(CREAM, [-0.06, 1.18, 0.25], [0.98, 0.022, 0.025]).box(CREAM, [-0.06, 1.18, -0.25], [0.98, 0.022, 0.025])
  for (let i = 0; i < 9; i++) f.cone('#d9a860', [0.6, 0.93 + i * 0.035, 0.05], 0.045, 0.13, 9, [Math.PI, 0, 0]); f.tube(BRASS, [0.6, 0.89, 0.05], 0.06, 0.03, 0.055, 10).tube('#bcd9d6', [0.6, 0.94, -0.2], 0.06, 0.14, 0.07, 12)
  // four thin posts carry an arched roof of cloth
  for (const x of [-0.68, 0.68]) for (const z of [-0.34, 0.34]) s.tube(CREAM, [x, 1.36, z], 0.02, 1.02, 0.018, 6)
  const n = 9, R = 0.72; for (let i = 0; i < n; i++) { const col = i % 2 ? '#fffaf0' : c, x = -0.86 + (1.72 * (i + 0.5)) / n, step = 1.72 / n
    for (let k = 0; k < 7; k++) { const a = -0.72 + (1.44 * (k + 0.5)) / 7; s.box(col, [x, 1.32 + Math.cos(a) * R, Math.sin(a) * R], [step, 0.03, (1.44 * R) / 7 + 0.015], [a, 0, 0]) }
    for (const z of [-1, 1]) b.breeze.sheet(col, 5, 1, (u, v) => [x + (u - 0.5) * step, 1.87 - v * (0.07 + 0.07 * Math.sin(u * Math.PI)), z * 0.48], (_, v) => [0, 0, v * 0.05, x * 2]) }
  // a bell for calling people over, and a big cornet so you can find it
  f.ball(BRASS, [-0.68, 1.62, 0.42], [0.045, 0.045, 0.045]).tube(BRASS, [-0.68, 1.575, 0.42], 0.06, 0.05, 0.035, 10)
  s.cone('#d9a860', [0.5, 2.2, 0], 0.1, 0.34, 10, [Math.PI, 0, 0]).orb('#e7b3b4', [0.5, 2.42, 0], [0.115, 0.11, 0.115]).orb('#f4ead8', [0.5, 2.56, 0], [0.09, 0.085, 0.09]); f.ball('#c0442f', [0.5, 2.66, 0], [0.03, 0.03, 0.03])
  slate(b, 1.12, 0.3, 0.3, '#e7b3b4')
}
/** A weathered hut for the fishing gear: nets on a rack, oars, floats, and lobster pots by the door. */
function hut(b: Builder, _o: Stand, r: R) {
  const { big: s, small: f } = b, c = pick(['#5f8c86', '#64899a', '#b4604d'], r), wall = pick(['#cdbfa4', '#b9c4bd', '#d9c9ab'], r), W = 2.5, D = 2
  s.as('stone').box('#c9b49a', [0, -0.12, 0], [W + 0.2, 0.5, D + 0.2]).as('wood').box(wall, [0, 1.1, 0], [W, 2, D])
  for (let i = 0; i <= 12; i++) for (const z of [-1, 1]) f.as('wood').box(darker(wall, i % 2 ? 0.86 : 0.93), [-W / 2 + (W * i) / 12, 1.12, z * (D / 2 + 0.008)], [0.045, 1.94, 0.03]); for (let i = 0; i <= 10; i++) for (const x of [-1, 1]) f.box(darker(wall, i % 2 ? 0.86 : 0.93), [x * (W / 2 + 0.008), 1.12, -D / 2 + (D * i) / 10], [0.03, 1.94, 0.045])
  s.as('plain'); for (const x of [-1, 1]) for (const z of [-1, 1]) s.box(CREAM, [x * W / 2, 1.12, z * D / 2], [0.13, 1.98, 0.13])
  tiled(b, 2.08, W, D, 0.9, pick(plan.look.roofs, r), wall, 'wood', false)
  b.wall(0, D / 2)
  s.as('wood').box(c, [0.55, 1.02, 0.04], [0.86, 1.72, 0.07]); f.as('wood'); for (let i = 0; i < 5; i++) f.box(darker(c, i % 2 ? 0.9 : 1.05), [0.21 + i * 0.17, 1.02, 0.085], [0.15, 1.7, 0.015]); for (const y of [0.5, 1.52]) f.box(darker(c, 0.75), [0.55, y, 0.1], [0.8, 0.09, 0.02]); f.as('plain').ball(BRASS, [0.25, 1, 0.13], [0.03, 0.03, 0.03])
  for (const k of [-1, 1]) s.as('plain').box(CREAM, [0.55 + k * 0.49, 1.08, 0.05], [0.11, 1.9, 0.11]); s.box(CREAM, [0.55, 1.98, 0.05], [1.12, 0.12, 0.13]).as('stone').box('#d9c3a0', [0.55, 0.06, 0.32], [1.1, 0.2, 0.55])
  pane(b, -0.6, 1.3, 0.62, 0.62, c, 'open'); lantern(b, 1.16, 1.75)
  // oars leaning by the window
  f.as('wood'); for (const x of [-0.06, 0.03]) f.tube(WOOD, [x - 0.04, 0.95, 0.24 + x], 0.022, 1.7, 0.02, 7, [-0.16, 0, x]).box(c, [x - 0.04, 1.86, 0.1 + x], [0.13, 0.4, 0.022], [-0.16, 0, x])
  f.as('plain')
  // painted floats on one side, and a lifebelt
  b.wall(Math.PI / 2, W / 2)
  for (let i = 0; i < 7; i++) { const x = -0.72 + i * 0.24, y = 1.56 - (i % 2) * 0.16, k = ['#c8503c', '#e0b244', '#f4ead8', '#5b7f96'][i % 4]; f.box(ROPE, [x, y + 0.2, 0.05], [0.012, 0.28, 0.012]).ball(k, [x, y, 0.11], [0.085, 0.11, 0.085]).ring(i % 4 === 2 ? '#c8503c' : CREAM, [x, y, 0.11], 0.084, 0.016, [Math.PI / 2, 0, 0], 4, 14) }
  f.ring('#fffaf0', [0.3, 0.8, 0.08], 0.25, 0.07, [0, 0, 0], 7, 20); for (let q = 0; q < 4; q++) f.box('#d9573b', [0.3 + Math.cos(q * 1.571) * 0.25, 0.8 + Math.sin(q * 1.571) * 0.25, 0.08], [0.16, 0.14, 0.16], [0, 0, q * 1.571])
  // a net hung out to dry beside the other wall, moving a little in the wind
  b.front(); s.as('wood'); for (const z of [-0.85, 0.85]) s.tube(PALE, [-2.05, 0.8, z], 0.04, 1.9, 0.035, 7); s.tube(PALE, [-2.05, 1.7, 0], 0.03, 1.95, 0.03, 7, [Math.PI / 2, 0, 0]).as('plain')
  const sway = (u: number, v: number): [number, number, number, number] => [v * 0.13, 0, 0, u * 2], hang = (u: number, v: number): V3 => [-2.05 + Math.sin(v * 2.6) * 0.17, 1.7 - v * (1.1 + Math.sin(u * 9) * 0.07), -0.8 + u * 1.6 + Math.sin(v * 5 + u * 6) * 0.03], T = 0.011
  for (let i = 0; i <= 14; i++) b.breeze.sheet(i % 3 ? '#7f9a8f' : '#6c887e', 1, 7, (u, v) => { const p = hang(i / 14, v); return [p[0], p[1], p[2] + (u - 0.5) * T] }, (_, v) => sway(i / 14, v))
  for (let j = 1; j <= 11; j++) b.breeze.sheet('#7f9a8f', 9, 1, (u, v) => { const p = hang(u, j / 11); return [p[0], p[1] + (0.5 - v) * T, p[2]] }, (u) => sway(u, j / 11))
  for (let i = 0; i < 8; i++) f.ball(i % 2 ? '#d98338' : '#c8503c', [-2.05, 1.74, -0.72 + i * 0.205], [0.04, 0.04, 0.055])
  // lobster pots, a coil of rope and a crate
  const pot = (x: number, y: number, z: number, turn: number) => tipped(b, [x, y, z], 0, turn, (q) => {
    q.as('wood').box(DARK, [0, 0.02, 0], [0.56, 0.035, 0.36]).as('plain'); for (const e of [-0.26, 0, 0.26]) for (let k = 0; k < 6; k++) { const a = (k + 0.5) * 0.5236; q.box(WOOD, [e, 0.03 + Math.sin(a) * 0.25, Math.cos(a) * 0.17], [0.022, 0.1, 0.022], [Math.atan2(-Math.sin(a) * 0.17, Math.cos(a) * 0.25) * -1, 0, 0]) }
    for (let k = 0; k < 7; k++) { const a = k * 0.5236; q.box('#8fa097', [0, 0.03 + Math.sin(a) * 0.25, Math.cos(a) * 0.17], [0.54, 0.012, 0.012]) }
  })
  const g = low(-0.6, 1.42); pot(-0.62, g, 1.42, 0.15); pot(-0.55, g + 0.3, 1.4, -0.1); pot(-1.22, low(-1.22, 1.5), 1.5, 0.5)
  for (let i = 0; i < 4; i++) f.ring(i % 2 ? ROPE : '#c9b68c', [1.45, low(1.45, 1.35) + 0.02 + i * 0.045, 1.35], 0.18 - i * 0.008, 0.026, [Math.PI / 2, 0, 0], 5, 20)
}
/** A low step of planks for whoever stands behind the counter. */
function platform(b: Builder) {
  const { big: s, small: f } = b
  s.as('wood'); for (let i = 0; i < 5; i++) s.box(i % 2 ? WOOD : PALE, [-0.6 + i * 0.32, STEP - 0.03, -1], [0.3, 0.05, 0.66])
  for (const z of [-1.28, -0.72]) s.box(DARK, [0.04, STEP / 2 - 0.1, z], [1.56, STEP + 0.1, 0.05]); f.as('plain')
}
/** Draws everything that has been given a place. */
export function makeMarket(stands: Stand[]) {
  const b = new Builder()
  for (const o of stands) { const r = rng(o.seed), c = Math.cos(o.turn), s = Math.sin(o.turn); low = (x, z) => height(o.x + x * c + z * s, o.z - x * s + z * c) - o.h; b.at(stand(o.x, o.z, o.h, o.turn), r() * 30); (o.kind === 'cart' ? cart : o.kind === 'hut' ? hut : stall)(b, o, r); if (o.kind !== 'hut') platform(b) }
  return b.build()
}
