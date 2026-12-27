// Your own little house: a door in the city, and a room behind it with your photos, your shells and your plants.
import { AmbientLight, Color, DirectionalLight, DoubleSide, Group, HalfFloatType, HemisphereLight, Matrix4, Mesh, MeshBasicMaterial, MeshLambertMaterial, PlaneGeometry, PointLight, Scene, Texture, TorusGeometry, Vector3, WebGLRenderTarget, type BufferGeometry, type Material } from 'three'
import { clamp, rng, stand } from './globe.ts'
import { material } from './heal.ts'
import { floorAt, HOUSES, PLAZA, type Spot } from './layout.ts'
import { Shape, type V3 } from './shape.ts'
import { shellShape } from './shells.ts'
import { plainDecor, POTS, type Decor, type Pot } from '../decor.ts'
import type { Den, Target } from './visitor.ts'

export type Thing = 'out' | 'frame' | 'pot' | 'wall' | 'rug' | 'bed' | 'lamp' | 'radio' | 'shelf'
const WALLS = ['#f0e2c8', '#cfe0d4', '#f0cdb4', '#c9dbe6', '#efd693', '#e3cbd6'], RUGS: [string, string, string][] = [['#b5503c', '#f0dfc0', '#d99a4a'], ['#2f7f86', '#f1e6cf', '#e3b24f'], ['#6d7f42', '#f3e9d0', '#c96f4a'], ['#7a5a8e', '#f0e2d6', '#d98a9a'], ['#35506f', '#efe4cf', '#c9583f']], QUILTS = [['#c9583f', '#f3e3c6'], ['#3f8a92', '#f0ead8'], ['#e0a63e', '#fbf1da'], ['#7d8f4c', '#f3ecd6'], ['#a5627f', '#f6e6df']]
const W = 3.3, D = 2.7, H = 2.55, OAK = '#b57f4c', DARK = '#7d5230', PALE = '#d8ab74', IRON = '#3d3f42', WHITE = '#f8f2e6'

/** Which house is yours: near the square, not too tall, with a door on the street and room in front of it. */
export function pickHome(doors: (number | null)[], free: (x: number, z: number, r: number) => boolean) {
  let best: { x: number; z: number; turn: number; i: number; far: number } | null = null
  HOUSES.forEach((o, i) => {
    const dx = doors[i]
    if (dx === null || dx === undefined) return
    const c = Math.cos(o.turn), s = Math.sin(o.turn), at = (a: number, b: number) => ({ x: o.x + a * c + b * s, z: o.z - a * s + b * c }), step = at(dx, o.d / 2 + 0.75), far = Math.hypot(o.x - PLAZA.x, o.z - PLAZA.z) + (o.floors > 2 ? 25 : 0) + (1 - c) * 14
    if ((best && far >= best.far) || !free(step.x, step.z, 0.4) || [1.4, 2.1, 2.8].some((k) => { const p = at(dx, o.d / 2 + k); return !free(p.x, p.z, 0.45) })) return
    best = { ...at(dx, o.d / 2), turn: o.turn, i, far }
  })
  return best as { x: number; z: number; turn: number; i: number; far: number } | null
}

/** A plant in a pot, `grown` from 0 to 1. */
function potted(kind: number, grown: number) {
  const s = new Shape(true), r = rng(kind * 31 + 7), g = 0.3 + 0.7 * grown, clay = ['#c4714a', '#e9e1cf', '#5d8a8f', '#d9a54e'][kind]
  s.tube(clay, [0, 0.13, 0], 0.12, 0.26, 0.165, 16).tube(clay, [0, 0.25, 0], 0.178, 0.05, 0.182, 16).tube('#4a382a', [0, 0.262, 0], 0.155, 0.03, 0.155, 14).tube(clay, [0, 0.012, 0], 0.17, 0.024, 0.185, 16)
  const leaf = (from: V3, a: number, up: number, long: number, wide: number, color: string) => { // a bent blade in four parts
    let [x, y, z] = from, lift = up
    for (let k = 0; k < 4; k++) { const step = long / 4, w = wide * Math.sin(((k + 0.75) / 4.6) * Math.PI), nx = x + Math.cos(a) * Math.cos(lift) * step, ny = y + Math.sin(lift) * step, nz = z + Math.sin(a) * Math.cos(lift) * step; s.ball(k % 2 ? color : tint(color, 0.93), [(x + nx) / 2, (y + ny) / 2, (z + nz) / 2], [step * 0.68, 0.007, w], [0, -a, lift]); x = nx; y = ny; z = nz; lift -= 0.42 }
  }
  if (kind === 0) for (let i = 0; i < 6 + 9 * grown; i++) { const a = i * 2.4, h = (0.25 + 0.5 * r()) * g; s.tube('#5f8a43', [Math.cos(a) * 0.05, 0.26 + h / 2, Math.sin(a) * 0.05], 0.007, h, 0.005, 5, [Math.sin(a) * 0.22, 0, -Math.cos(a) * 0.22]); leaf([Math.cos(a) * (0.05 + h * 0.2), 0.26 + h, Math.sin(a) * (0.05 + h * 0.2)], a, 0.55, 0.27 * g + 0.06, 0.1 * g + 0.02, i % 3 ? '#4f8a45' : '#6ba852') }
  else if (kind === 1) { // a lemon tree
    s.tube('#8a6a48', [0, 0.26 + 0.3 * g, 0], 0.022, 0.6 * g, 0.014, 7)
    for (let i = 0; i < 70 * g; i++) { const a = r() * 6.28, e = Math.acos(1 - 2 * r()), q = 0.13 + 0.15 * g * r(); s.ball(['#4c8040', '#5f9a4a', '#77ad52'][i % 3], [Math.sin(e) * Math.cos(a) * q, 0.28 + 0.68 * g + Math.cos(e) * q, Math.sin(e) * Math.sin(a) * q], [0.05, 0.012, 0.026], [r() * 2, r() * 6, r() * 2]) }
    for (let i = 0; i < 8 * grown; i++) { const a = i * 2.4; s.ball('#f0c832', [Math.cos(a) * 0.23 * g, 0.22 + 0.6 * g + (i % 3) * 0.07, Math.sin(a) * 0.23 * g], [0.03, 0.039, 0.03]) }
  } else if (kind === 2) { // a cactus with a flower
    const tall = 0.52 * g; s.tube('#5b8f58', [0, 0.27 + tall / 2, 0], 0.085, tall, 0.08, 12).ball('#5b8f58', [0, 0.27 + tall, 0], [0.08, 0.07, 0.08])
    if (grown > 0.35) for (const k of [-1, 1]) s.tube('#5b8f58', [k * 0.12, 0.3 + tall * (0.42 + k * 0.08), 0], 0.036, 0.1, 0.036, 9, [0, 0, 1.57]).tube('#5b8f58', [k * 0.17, 0.37 + tall * (0.42 + k * 0.08), 0], 0.038, 0.16, 0.036, 9).ball('#5b8f58', [k * 0.17, 0.45 + tall * (0.42 + k * 0.08), 0], [0.036, 0.034, 0.036])
    for (let i = 0; i < 80 * g; i++) { const a = (i % 10) * 0.6283, y = 0.29 + (Math.floor(i / 10) / 8) * tall; s.ball('#f2ead0', [Math.cos(a) * 0.088, y, Math.sin(a) * 0.088], [0.009, 0.009, 0.009]) }
    if (grown > 0.6) for (let i = 0; i < 9; i++) { const a = i * 0.698; s.ball('#e8628a', [Math.cos(a) * 0.045, 0.36 + tall, Math.sin(a) * 0.045], [0.035, 0.01, 0.016], [0, -a, 0.7]) }
  } else for (let i = 0; i < 5 + 13 * grown; i++) { // geraniums
    const a = i * 2.4, q = 0.05 + 0.13 * Math.sqrt(i / 18), h = (0.16 + 0.2 * r()) * g + 0.05
    s.tube('#6b9a4d', [Math.cos(a) * q, 0.26 + h / 2, Math.sin(a) * q], 0.006, h, 0.005, 5); leaf([Math.cos(a) * q, 0.27 + h * 0.4, Math.sin(a) * q], a, 0.5, 0.12, 0.05, '#5f9a4a')
    if (grown > 0.25) for (let k = 0; k < 6; k++) s.ball(['#e0503c', '#f07a5a', '#d63d52'][i % 3], [Math.cos(a) * q + Math.cos(k) * 0.025, 0.27 + h + (k % 2) * 0.014, Math.sin(a) * q + Math.sin(k) * 0.025], [0.022, 0.016, 0.022])
  }
  return s.build()
}
const tint = (c: string, k: number) => `#${new Color(c).multiplyScalar(k).getHexString()}`

/** The room. Its middle is at nought; the door is in the wall at +z. */
export function makeHome(mine: { x: number; z: number; turn: number } | null) {
  const scene = new Scene(), paint = material({ clean: true, skin: true }), outside = new Group()
  // ---- the door in the city
  const step = mine && { x: mine.x + Math.sin(mine.turn) * 0.8, z: mine.z + Math.cos(mine.turn) * 0.8 }, side = mine && { x: mine.x + Math.sin(mine.turn) * 0.5 + Math.cos(mine.turn) * 1.12, z: mine.z + Math.cos(mine.turn) * 0.5 - Math.sin(mine.turn) * 1.12 }
  const flag = new Mesh(new Shape(true).box('#d8402f', [0, 0.09, 0], [0.012, 0.2, 0.03]).box('#d8402f', [0, 0.165, 0.045], [0.012, 0.08, 0.09]).build(), paint)
  if (mine && side && step) {
    const s = new Shape(true)
    s.base.copy(stand(step.x - Math.sin(mine.turn) * 0.32, step.z - Math.cos(mine.turn) * 0.32, floorAt(step.x, step.z) + 0.012, mine.turn))
    s.box('#8a5a34', [0, 0.02, 0], [0.86, 0.03, 0.46]).box('#c08a4e', [0, 0.034, 0], [0.76, 0.012, 0.36]); for (const [x, z] of [[-0.09, 0.04], [0.09, 0.04], [0, 0.075], [0, 0], [-0.05, -0.02], [0.05, -0.02], [0, -0.07]]) s.ball('#b5402f', [x, 0.038, -z], [0.055, 0.008, 0.045])
    // a mailbox on a post, with a painted wave
    s.base.copy(stand(side.x, side.z, floorAt(side.x, side.z), mine.turn)); s.as('wood').tube('#8a6040', [0, 0.42, 0], 0.035, 0.9, 0.032, 8).box('#8a6040', [0, 0.8, 0.03], [0.05, 0.06, 0.3])
    s.as('plain').box('#2f8f8b', [0, 0.92, 0.02], [0.2, 0.16, 0.36]).tube('#2f8f8b', [0, 1, 0.02], 0.1, 0.36, 0.1, 14, [Math.PI / 2, 0, 0]).tube('#f1e6cf', [0, 1, 0.203], 0.09, 0.008, 0.09, 14, [Math.PI / 2, 0, 0]).box('#f1e6cf', [0, 0.925, 0.203], [0.18, 0.15, 0.008]).ball(IRON, [0, 1.03, 0.215], [0.014, 0.014, 0.014])
    for (let i = 0; i < 9; i++) for (const k of [-1, 1]) s.ball('#f7f1df', [k * 0.101, 0.915 + Math.sin(i * 1.3) * 0.018, -0.12 + i * 0.035], [0.004, 0.012, 0.022])
    // a wooden heart beside the door
    s.base.copy(stand(mine.x, mine.z, floorAt(step.x, step.z), mine.turn))
    s.as('wood').box('#d8ab74', [0.84, 1.62, 0.1], [0.44, 0.24, 0.03]).as('plain'); for (const k of [-1, 1]) s.ball('#c9402f', [0.84 + k * 0.035, 1.645, 0.118], [0.047, 0.047, 0.01]); s.box('#c9402f', [0.84, 1.612, 0.118], [0.082, 0.082, 0.012], [0, 0, 0.785])
    const m = new Mesh(s.build(), paint); m.castShadow = m.receiveShadow = true; outside.add(m, flag)
    stand(side.x + Math.cos(mine.turn) * 0.108, side.z - Math.sin(mine.turn) * 0.108, floorAt(side.x, side.z) + 0.88, mine.turn).decompose(flag.position, flag.quaternion, flag.scale); flag.visible = false
  }

  // ---- the room
  const put = (g: BufferGeometry, mat: Material = paint, into: Group | Scene = scene) => { const m = new Mesh(g, mat); m.castShadow = m.receiveShadow = true; into.add(m); return m }
  const s = new Shape(true), solid: [number, number, number, number, number][] = [] // x, z, half width, half depth, height
  const box = (x: number, z: number, w: number, d: number, h: number) => { solid.push([x, z, w / 2, d / 2, h]) }
  s.as('wood') // floor boards of different lengths, then beams and a boarded ceiling
  for (let i = 0; i < 27; i++) { const x = -W + (i + 0.5) * (2 * W / 27); let z = -D - (i % 3) * 0.7; while (z < D) { const l = 1.7 + ((i * 7) % 5) * 0.22; s.box(['#b98a58', '#ad7d4d', '#c39563', '#a87646', '#bd8d5b'][(i * 3 + Math.round(z * 2) + 20) % 5], [x, -0.05, z + l / 2], [2 * W / 27 - 0.008, 0.1, l - 0.008]); z += l } }
  for (let i = 0; i < 15; i++) s.box(i % 2 ? '#e2c69b' : '#dabd90', [-W + (i + 0.5) * (2 * W / 15), H + 0.05, 0], [2 * W / 15 - 0.006, 0.08, 2 * D + 0.4])
  for (let i = 0; i < 5; i++) s.box(DARK, [0, H - 0.09, -D + 0.45 + i * 1.12], [2 * W, 0.18, 0.15]).box('#8f6038', [0, H - 0.183, -D + 0.45 + i * 1.12], [2 * W, 0.008, 0.12])
  s.box('#c9a26c', [0, H + 0.2, 0], [2 * W + 2, 0.2, 2 * D + 2])
  // skirting, window frames, sills and curtains
  const WINDOWS: { wall: 'n' | 'w' | 'e'; at: number; w: number; low: number; high: number }[] = [{ wall: 'n', at: -1.45, w: 1.25, low: 0.92, high: 2.05 }, { wall: 'n', at: 1.35, w: 1.25, low: 0.92, high: 2.05 }, { wall: 'w', at: 0.35, w: 1.5, low: 0.85, high: 2.05 }]
  const face = (wall: 'n' | 'w' | 'e' | 's') => new Matrix4().makeRotationY({ n: 0, w: Math.PI / 2, s: Math.PI, e: -Math.PI / 2 }[wall]).multiply(new Matrix4().makeTranslation(0, 0, wall === 'n' || wall === 's' ? -D : -W))
  const walls = new Shape(true)
  for (const [wall, half] of [['n', W], ['s', W], ['w', D], ['e', D]] as const) {
    walls.base.copy(face(wall)); s.base.copy(face(wall))
    let from = -half
    // along each wall, x runs to the right as you look at it
    const holes = wall === 's' ? [{ at: 0, w: 1.02, low: 0, high: 2.08 }] : WINDOWS.filter((o) => o.wall === wall)
    for (const o of holes) { const a = o.at - o.w / 2, b = o.at + o.w / 2; walls.box('#ffffff', [(from + a) / 2, H / 2, -0.12], [a - from, H, 0.24]); if (o.low) walls.box('#ffffff', [o.at, o.low / 2, -0.12], [o.w, o.low, 0.24]); walls.box('#ffffff', [o.at, (o.high + H) / 2, -0.12], [o.w, H - o.high, 0.24]); from = b }
    walls.box('#ffffff', [(from + half) / 2, H / 2, -0.12], [half - from, H, 0.24])
    from = -half; s.as('plain'); for (const o of [...holes.filter((o) => !o.low), { at: half + 0.5, w: 1, low: 0, high: 0 }]) { const a = o.at - o.w / 2; s.box(WHITE, [(from + a) / 2, 0.07, 0.012], [a - from, 0.14, 0.024]); from = o.at + o.w / 2 }
    if (wall === 's') { // the front door
      s.as('wood').box('#2f7f86', [0, 1.03, -0.1], [0.96, 2.06, 0.06]).as('plain'); for (const y of [0.5, 1.3]) for (const k of [-1, 1]) s.box('#3f959b', [k * 0.23, y, -0.066], [0.34, y > 1 ? 0.86 : 0.6, 0.012]).box('#276c72', [k * 0.23, y, -0.061], [0.26, (y > 1 ? 0.86 : 0.6) - 0.08, 0.008])
      s.ball('#d9b04c', [0.4, 1.02, -0.03], [0.032, 0.032, 0.028]).box('#d9b04c', [0.4, 1.02, -0.066], [0.05, 0.16, 0.01]); for (const k of [-1, 1]) s.box(WHITE, [k * 0.55, 1.07, 0.015], [0.1, 2.14, 0.04]); s.box(WHITE, [0, 2.13, 0.015], [1.2, 0.1, 0.05])
      s.box('#8a5a34', [0, 0.012, 0.42], [0.86, 0.02, 0.46]).box('#b98a50', [0, 0.02, 0.42], [0.76, 0.016, 0.36])
      for (let i = 0; i < 4; i++) { const x = -0.9 - i * 0.2; s.ball(DARK, [x, 1.62, 0.06], [0.018, 0.018, 0.05]) } s.as('wood').box(OAK, [-1.2, 1.62, 0.02], [0.86, 0.1, 0.03]).as('plain')
      s.box('#d9a441', [-1.1, 1.25, 0.09], [0.24, 0.72, 0.07]).box('#c08f34', [-1.1, 1.58, 0.08], [0.1, 0.05, 0.05]).ball('#efe0b8', [-1.5, 1.56, 0.1], [0.17, 0.05, 0.17], [1.1, 0, 0]).ball('#efe0b8', [-1.5, 1.58, 0.13], [0.1, 0.09, 0.08]).ring('#b5503c', [-1.5, 1.57, 0.115], 0.095, 0.012) // coat and sun hat
    } else for (const o of holes) {
      const y = (o.low + o.high) / 2, h = o.high - o.low
      s.as('wood'); for (const k of [-1, 1]) s.box(WHITE, [o.at + k * (o.w / 2 - 0.03), y, -0.1], [0.06, h, 0.1]).box(WHITE, [o.at, y + k * (h / 2 - 0.03), -0.1], [o.w, 0.06, 0.1]); s.box(WHITE, [o.at, y, -0.1], [0.045, h, 0.05]).box(WHITE, [o.at, y + 0.12, -0.1], [o.w, 0.035, 0.05])
      s.box(PALE, [o.at, o.low - 0.02, 0.06], [o.w + 0.2, 0.045, 0.3]).tube(DARK, [o.at, o.high + 0.12, 0.07], 0.014, o.w + 0.5, 0.014, 8, [0, 0, Math.PI / 2]); s.as('plain')
      for (const k of [-1, 1]) { s.ball(DARK, [o.at + k * (o.w / 2 + 0.27), o.high + 0.12, 0.07], [0.03, 0.03, 0.03]); for (let i = 0; i < 6; i++) s.tube(i % 2 ? '#f6ead2' : '#ead9ba', [o.at + k * (o.w / 2 + 0.2 - i * 0.045), o.high + 0.1 - (h + 0.32) / 2, 0.07 + (i % 2) * 0.025], 0.036, h + 0.32, 0.024, 7) }
    }
  }
  s.base.identity(); walls.base.identity()
  const wallPaint = new MeshLambertMaterial({ color: WALLS[0] }); put(walls.build(), wallPaint)
  // the bed, in the far left corner
  s.as('wood').box(OAK, [-2.35, 0.24, -1.62], [1.36, 0.16, 2.02]).box(OAK, [-2.35, 0.62, -2.63], [1.44, 0.8, 0.07]).box(OAK, [-2.35, 0.38, -0.6], [1.44, 0.4, 0.07]); for (let i = 0; i < 7; i++) s.tube(DARK, [-2.92 + i * 0.19, 0.72, -2.585], 0.016, 0.5, 0.016, 7)
  for (const x of [-3.02, -1.68]) for (const z of [-2.63, -0.6]) s.tube(DARK, [x, z < -2 ? 0.55 : 0.32, z], 0.045, z < -2 ? 1.1 : 0.64, 0.04, 8).ball(DARK, [x, z < -2 ? 1.12 : 0.66, z], [0.055, 0.055, 0.055])
  s.as('plain').box('#f7f1e4', [-2.35, 0.41, -1.62], [1.28, 0.2, 1.94]); for (const k of [-1, 1]) s.ball('#fffaf0', [-2.35 + k * 0.32, 0.58, -2.3], [0.29, 0.085, 0.19], [0.25, 0, 0])
  box(-2.35, -1.62, 1.46, 2.14, 0.6)
  // bedside table with a book and a glass
  s.as('wood').box(PALE, [-1.35, 0.5, -2.4], [0.44, 0.04, 0.4]).box(PALE, [-1.35, 0.36, -2.42], [0.4, 0.2, 0.34]).as('plain').ball('#d9b04c', [-1.35, 0.36, -2.235], [0.02, 0.02, 0.02]); for (const x of [-1.53, -1.17]) for (const z of [-2.56, -2.24]) s.box(DARK, [x, 0.14, z], [0.04, 0.28, 0.04])
  s.box('#3f6d8a', [-1.42, 0.54, -2.36], [0.17, 0.035, 0.23], [0, 0.3, 0]).box('#f3ead6', [-1.42, 0.54, -2.357], [0.16, 0.026, 0.225], [0, 0.3, 0]).tube('#cfe6ea', [-1.22, 0.57, -2.46], 0.03, 0.1, 0.034, 10); box(-1.35, -2.4, 0.46, 0.42, 0.6)
  // kitchen along the right wall: cupboards, sink, stove, tiles, jars and pans
  s.as('wood').box('#6f9c8f', [2.98, 0.42, -1.35], [0.6, 0.84, 2.6]).box(PALE, [2.95, 0.87, -1.35], [0.7, 0.06, 2.66]).as('plain'); box(2.96, -1.35, 0.7, 2.7, 0.95)
  for (let i = 0; i < 4; i++) { const z = -2.35 + i * 0.62; s.box('#7dab9d', [2.67, 0.45, z], [0.02, 0.66, 0.54]).box('#64907f', [2.658, 0.45, z], [0.01, 0.52, 0.4]).ball('#d9b04c', [2.645, 0.62, z + 0.2], [0.018, 0.018, 0.018]) }
  for (let i = 0; i < 17; i++) for (let k = 0; k < 3; k++) s.box((i + k) % 2 ? '#f4ecd8' : (i * k) % 3 === 1 ? '#3f8fa0' : '#8fc0c4', [3.285, 0.98 + k * 0.155, -2.58 + i * 0.155], [0.02, 0.147, 0.147])
  s.tube('#dfe5e4', [2.92, 0.9, -1.9], 0.2, 0.02, 0.2, 18).tube('#a9b4b4', [2.92, 0.908, -1.9], 0.175, 0.016, 0.175, 18).tube('#b9c2c2', [3.17, 1.02, -1.9], 0.016, 0.24, 0.016, 8).tube('#b9c2c2', [3.08, 1.14, -1.9], 0.013, 0.2, 0.013, 8, [0, 0, Math.PI / 2])
  s.box(IRON, [2.95, 0.905, -0.75], [0.52, 0.02, 0.6]); for (const x of [-0.11, 0.11]) for (const z of [-0.14, 0.14]) s.ring('#23242a', [2.95 + x, 0.92, -0.75 + z], 0.07, 0.011, [Math.PI / 2, 0, 0])
  s.tube('#c8553d', [2.84, 0.98, -0.89], 0.085, 0.12, 0.1, 16).tube('#a8432f', [2.84, 1.045, -0.89], 0.102, 0.012, 0.08, 16).ball(DARK, [2.84, 1.065, -0.89], [0.02, 0.016, 0.02]); for (const k of [-1, 1]) s.ball(DARK, [2.84, 1, -0.89 + k * 0.115], [0.022, 0.012, 0.025])
  s.ball('#e8e2d2', [3.06, 0.99, -0.6], [0.09, 0.075, 0.09]).ring('#8a6040', [3.06, 1.05, -0.6], 0.075, 0.009).tube('#e8e2d2', [2.96, 1.0, -0.6], 0.012, 0.09, 0.012, 7, [0, 0, 0.9]) // kettle
  s.as('wood').box(OAK, [3.16, 1.62, -1.5], [0.26, 0.04, 2.1]).as('plain'); for (let i = 0; i < 8; i++) { const z = -2.4 + i * 0.25, c = ['#d98a3a', '#a5523f', '#cdbf9a', '#6d7f42', '#e6d5a8', '#7a4a34', '#c9b45a', '#b56a4a'][i]; if (i % 4 === 3) s.tube(['#f4ecd8', '#3f8fa0'][i > 4 ? 1 : 0], [3.16, 1.7, z], 0.05, 0.11, 0.055, 12).ring('#f4ecd8', [3.16, 1.7, z + 0.065], 0.03, 0.008, [0, Math.PI / 2, 0], 4, 10); else s.tube(c, [3.16, 1.7, z], 0.058, 0.12, 0.058, 12).tube('#dceaea', [3.16, 1.775, z], 0.058, 0.03, 0.05, 12).tube('#b98a58', [3.16, 1.8, z], 0.045, 0.03, 0.045, 10) }
  for (let i = 0; i < 4; i++) { const z = -2.3 + i * 0.42; s.tube(DARK, [3.12, 1.56, z], 0.006, 0.08, 0.006, 5); if (i % 2) s.tube('#b87333', [3.1, 1.36, z], 0.1, 0.03, 0.1, 16, [0, 0, Math.PI / 2]).box('#b87333', [3.1, 1.48, z], [0.014, 0.12, 0.024]); else s.tube(PALE, [3.1, 1.42, z], 0.01, 0.2, 0.01, 6).ball(PALE, [3.1, 1.3, z], [0.014, 0.05, 0.032]) }
  // a round table with two chairs, a cloth, a teapot and cups
  s.as('wood').tube(PALE, [0.95, 0.68, -0.35], 0.52, 0.045, 0.52, 26).tube(DARK, [0.95, 0.35, -0.35], 0.05, 0.64, 0.065, 10); for (let i = 0; i < 3; i++) { const a = i * 2.094 + 0.4; s.box(DARK, [0.95 + Math.cos(a) * 0.16, 0.05, -0.35 + Math.sin(a) * 0.16], [0.36, 0.06, 0.07], [0, -a, 0]) } box(0.95, -0.35, 0.96, 0.96, 0.72)
  s.as('plain').tube('#f7efdc', [0.95, 0.706, -0.35], 0.4, 0.006, 0.4, 26); for (let i = 0; i < 22; i++) { const a = i * 0.2856; s.ball(i % 2 ? '#c9583f' : '#3f8fa0', [0.95 + Math.cos(a) * 0.36, 0.71, -0.35 + Math.sin(a) * 0.36], [0.02, 0.003, 0.02]) }
  s.ball('#3f8fa0', [0.95, 0.8, -0.38], [0.1, 0.085, 0.1]).ball('#f4ecd8', [0.95, 0.885, -0.38], [0.03, 0.02, 0.03]).tube('#3f8fa0', [1.06, 0.815, -0.38], 0.015, 0.1, 0.011, 7, [0, 0, -0.9]).ring('#3f8fa0', [0.845, 0.8, -0.38], 0.045, 0.01, [0, 0, 0], 5, 12)
  for (const [x, z] of [[0.72, -0.2], [1.2, -0.52]]) s.tube('#f4ecd8', [x, 0.715, z], 0.075, 0.012, 0.08, 14).tube('#f4ecd8', [x, 0.752, z], 0.032, 0.06, 0.045, 12).tube('#8a4f2a', [x, 0.777, z], 0.038, 0.004, 0.038, 10)
  for (const [x, z, t] of [[0.95, 0.42, Math.PI], [0.22, -0.6, 1.2]] as const) { // ladder-back chairs with woven seats
    s.base.copy(new Matrix4().makeRotationY(t).setPosition(x, 0, z)); s.as('wood'); for (const a of [-0.18, 0.18]) s.tube(OAK, [a, 0.21, 0.17], 0.018, 0.42, 0.02, 7).tube(OAK, [a, 0.47, -0.18], 0.018, 0.94, 0.017, 7); for (const y of [0.6, 0.73, 0.86]) s.box(OAK, [0, y, -0.18], [0.35, 0.055, 0.016]); for (const y of [0.14, 0.25]) s.box(OAK, [0, y, 0.17], [0.35, 0.018, 0.018]).box(OAK, [-0.18, y, 0], [0.018, 0.018, 0.35]).box(OAK, [0.18, y, 0], [0.018, 0.018, 0.35])
    s.as('plain'); for (let i = 0; i < 9; i++) s.box(i % 2 ? '#d9bd84' : '#c9a968', [0, 0.425, -0.165 + i * 0.041], [0.4, 0.03 + (i % 2) * 0.006, 0.039]); s.base.identity(); box(x, z, 0.42, 0.42, 0.9)
  }
  // bookcase by the door, with books, a globe and a basket; a radio on top
  s.as('wood').box(OAK, [-2.35, 0.95, 2.52], [1.3, 0.04, 0.34]).box(OAK, [-2.35, 0.03, 2.52], [1.3, 0.06, 0.34]).box(OAK, [-2.35, 0.5, 2.52], [1.24, 0.03, 0.32]).box(DARK, [-2.35, 0.5, 2.68], [1.3, 0.95, 0.02]); for (const x of [-2.98, -1.72]) s.box(OAK, [x, 0.48, 2.52], [0.04, 0.96, 0.34]); box(-2.35, 2.5, 1.36, 0.4, 1.2)
  s.as('plain'); const rand = rng(12); for (const y of [0.06, 0.515]) { let x = -2.94; while (x < (y > 0.3 ? -2.2 : -1.95)) { const w = 0.028 + rand() * 0.034, h = 0.24 + rand() * 0.13, lean = rand() < 0.12 ? 0.14 : 0; s.box(['#a5523f', '#3f6d8a', '#d9a441', '#5a7a4a', '#7a5a8e', '#e6d9bd', '#2f5f5f', '#c9713f'][Math.floor(rand() * 8)], [x + w / 2 + lean * 0.12, y + h / 2, 2.5], [w, h, 0.2], [0, 0, -lean]).box('#f0dfb0', [x + w / 2, y + h * 0.75, 2.398], [w * 0.8, 0.014, 0.004]); x += w + 0.004 + lean * 0.3 } }
  s.ball('#4f93b8', [-1.98, 0.72, 2.5], [0.12, 0.12, 0.12]).ball('#7da352', [-2.02, 0.75, 2.42], [0.075, 0.06, 0.05]).ball('#7da352', [-1.92, 0.68, 2.44], [0.05, 0.05, 0.06]).ring('#d9b04c', [-1.98, 0.72, 2.5], 0.138, 0.007, [0, 0, 0.4], 5, 22).tube(DARK, [-1.98, 0.55, 2.5], 0.07, 0.03, 0.05, 12)
  for (let i = 0; i < 5; i++) s.add(new TorusGeometry(0.1 + i * 0.004, 0.016, 5, 16).rotateX(Math.PI / 2), i % 2 ? '#c99b5f' : '#b98a4c', [-1.84, 0.09 + i * 0.03, 2.48])
  const radio: V3 = [-2.6, 1.1, 2.5]; s.as('wood').box('#9a5f38', radio, [0.42, 0.25, 0.18]).as('plain').box('#e9d8b4', [-2.68, 1.1, 2.406], [0.22, 0.18, 0.01]); for (let i = 0; i < 7; i++) s.box('#a98a5c', [-2.68, 1.03 + i * 0.023, 2.4], [0.2, 0.007, 0.006]); for (const y of [1.15, 1.05]) s.tube('#e9d8b4', [-2.47, y, 2.4], 0.028, 0.02, 0.026, 12, [Math.PI / 2, 0, 0]); s.box('#f6c95a', [-2.47, 1.195, 2.405], [0.1, 0.018, 0.006]).tube(IRON, [-2.42, 1.4, 2.54], 0.004, 0.38, 0.003, 5, [0, 0, -0.3])
  // an armchair by the west window, with a cushion, and a floor lamp
  s.base.copy(new Matrix4().makeRotationY(2.1).setPosition(-2.55, 0, 1.25)); for (const [x, y, z, w, h, d] of [[0, 0.26, 0, 0.72, 0.24, 0.66], [0, 0.42, 0.03, 0.54, 0.14, 0.58], [0, 0.66, -0.29, 0.74, 0.66, 0.15]] as const) s.box('#5f8f7c', [x, y, z], [w, h, d]).box('#6d9f8b', [x, y + h / 2, z], [w * 0.94, 0.03, d * 0.92]); for (const k of [-1, 1]) { s.box('#5f8f7c', [k * 0.34, 0.45, 0.02], [0.13, 0.32, 0.64]).tube('#6d9f8b', [k * 0.34, 0.61, 0.02], 0.075, 0.64, 0.075, 12, [Math.PI / 2, 0, 0]); for (const z of [-0.26, 0.28]) s.tube(DARK, [k * 0.28, 0.07, z], 0.02, 0.14, 0.03, 7) } s.ball('#e2b04c', [0.05, 0.6, -0.12], [0.2, 0.2, 0.075], [-0.3, 0, 0.12]).tube('#6d9f8b', [0, 1, -0.29], 0.075, 0.74, 0.075, 12, [0, 0, Math.PI / 2]); s.base.identity(); box(-2.55, 1.25, 0.84, 0.84, 1)
  s.tube(IRON, [-2.95, 0.02, 0.42], 0.15, 0.03, 0.14, 18).tube('#b08a4a', [-2.95, 0.78, 0.42], 0.014, 1.5, 0.014, 8).ring('#b08a4a', [-2.95, 1.5, 0.42], 0.1, 0.007, [Math.PI / 2, 0, 0]); box(-2.95, 0.42, 0.3, 0.3, 1.8)
  // paint pots in the corner by the door
  for (const [x, z, c] of [[2.72, 2.35, '#d98a5a'], [2.98, 2.28, '#7fb0a4'], [2.86, 2.1, '#e6c25a']] as const) s.tube('#b9bdbb', [x, 0.09, z], 0.085, 0.18, 0.085, 16).tube(c, [x, 0.182, z], 0.076, 0.006, 0.076, 16).box(c, [x - 0.04, 0.12, z - 0.083], [0.03, 0.09, 0.012]); s.as('wood').tube(PALE, [2.8, 0.2, 2.1], 0.011, 0.24, 0.014, 7, [0.3, 0, 1.2]).as('plain').box('#8f5a3a', [2.93, 0.24, 2.14], [0.05, 0.03, 0.06]); box(2.86, 2.25, 0.5, 0.46, 0.3)
  // the shelf for shells, on the east wall, and rails to hang frames from
  const SHELF: V3 = [3.12, 1.32, 1.05]; s.as('wood').box(PALE, SHELF, [0.34, 0.04, 1.7]).box(PALE, [3.12, 1.68, 1.05], [0.34, 0.04, 1.7]); for (const z of [0.28, 1.82]) s.box(DARK, [3.16, 1.22, z], [0.22, 0.16, 0.03]).box(OAK, [3.12, 1.5, z - 0.07 + (z > 1 ? 0.14 : 0)], [0.34, 0.38, 0.03]); s.as('plain')
  // plant stands
  const SPOTS: V3[] = [[-1.45, 0.945, -2.62], [1.35, 0.945, -2.62], [2.2, 0.5, 2.3], [-1.35, 0.5, 2.3]]
  for (const [x, , z] of SPOTS.slice(2)) { s.as('wood').tube(OAK, [x, 0.48, z], 0.2, 0.035, 0.2, 18); for (let i = 0; i < 3; i++) { const a = i * 2.094; s.tube(DARK, [x + Math.cos(a) * 0.13, 0.23, z + Math.sin(a) * 0.13], 0.016, 0.48, 0.014, 6, [Math.sin(a) * 0.12, 0, -Math.cos(a) * 0.12]) } box(x, z, 0.36, 0.36, 1.1) }
  s.as('plain'); for (const [x, y, z] of SPOTS) s.tube('#efe6d2', [x, y + 0.006, z], 0.12, 0.012, 0.12, 16)
  put(s.build())

  // ---- what you choose yourself
  const FRAMED: [number, number, number, number, number, number][] = [[0, 1.52, -D + 0.02, 0, 0.78, 0.54], [W - 0.02, 1.02 + 1.12, 1.05, -Math.PI / 2, 0.6, 0.42], [-W + 0.02, 1.55, -1.55, Math.PI / 2, 0.78, 0.54], [-1.35, 1.6, D - 0.02, Math.PI, 0.66, 0.46], [-W + 0.02, 1.6, 1.9, Math.PI / 2, 0.66, 0.46]]
  const blank = new MeshBasicMaterial({ color: '#d9cbb0' }), pictures = FRAMED.map(([x, y, z, turn, w, h]) => {
    const f = new Shape(true).as('wood'), g = new Group(); for (const k of [-1, 1]) f.box(DARK, [k * (w / 2 + 0.03), 0, 0.02], [0.06, h + 0.12, 0.045]).box(DARK, [0, k * (h / 2 + 0.03), 0.02], [w + 0.12, 0.06, 0.045]); f.as('plain').box('#f7f0df', [0, 0, 0.004], [w, h, 0.012])
    put(f.build(), paint, g); const p = new Mesh(new PlaneGeometry(w - 0.07, h - 0.07), blank); p.position.z = 0.014; g.add(p); g.position.set(x, y, z); g.rotation.y = turn; scene.add(g); return p
  })
  const rug = put(new PlaneGeometry(0.01, 0.01)), quilt = put(new PlaneGeometry(0.01, 0.01)), plants: (Mesh | null)[] = Array(POTS).fill(null), shelf = new Group(); scene.add(shelf); rug.position.set(-0.55, 0, 0.72)
  const shade = put(new Shape(true).tube('#ffffff', [-2.95, 1.62, 0.42], 0.19, 0.26, 0.12, 20).build(), new MeshBasicMaterial({ color: '#f3dcae', side: DoubleSide })); shade.castShadow = false
  // ---- light: sun through the west and north windows, sky, and the lamp
  const sun = new DirectionalLight('#ffe2b0', 4.2), sky = new HemisphereLight('#f4f7f4', '#d8b48c', 2.5), glow = new PointLight('#ffb765', 3.2, 6, 1.6)
  sun.position.set(-7, 5.4, -4.6); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0008; sun.shadow.normalBias = 0.03; Object.assign(sun.shadow.camera, { left: -5, right: 5, top: 5, bottom: -5, near: 1, far: 20 }); glow.position.set(-2.8, 1.5, 0.5)
  scene.add(sun, sun.target, sky, glow, new AmbientLight('#fff1dc', 1.0)); scene.background = new Color('#bfe0ea')
  // the view out of the windows is a real picture of the city
  const view = new WebGLRenderTarget(1536, 640, { type: HalfFloatType, samples: 4 }), pane = new MeshBasicMaterial({ map: view.texture })
  for (const o of WINDOWS) { const g = new PlaneGeometry(o.w + 2.6, 2.7), uv = g.attributes.uv, k = o.wall === 'w' ? 0 : o.at < 0 ? 0.34 : 0.62; for (let i = 0; i < uv.count; i++) uv.setX(i, k + uv.getX(i) * 0.36); const m = new Mesh(g, pane); m.applyMatrix4(face(o.wall)); m.updateMatrix(); m.translateX(o.at); m.translateY(1.5); m.translateZ(-1.1); scene.add(m) }

  let deco = plainDecor(), hours = 0, found: number[] = []
  const swap = (m: Mesh, g: BufferGeometry) => { m.geometry.dispose(); m.geometry = g }
  const grown = (p: Pot) => clamp(0.12 + (hours - p.at) / 7_200_000)
  function dress() {
    wallPaint.color.set(WALLS[deco.wall % WALLS.length])
    const [a, b, c] = RUGS[deco.rug % RUGS.length], r = new Shape(true); [[1.05, a], [0.95, b], [0.88, a], [0.66, c], [0.6, a], [0.34, b], [0.28, c]].forEach(([q, k], i) => r.tube(k as string, [0, 0.006 + i * 0.0022, 0], q as number, 0.012, q as number, 44))
    for (let i = 0; i < 24; i++) { const t = i * 0.2618; r.box(b, [Math.cos(t) * 0.77, 0.018, Math.sin(t) * 0.77], [0.09, 0.006, 0.09], [0, 0.785 - t, 0]).box(a, [Math.cos(t) * 0.47, 0.022, Math.sin(t) * 0.47], [0.05, 0.006, 0.05], [0, -t, 0]) } for (let i = 0; i < 90; i++) { const t = i * 0.0698; r.box('#efe2c4', [Math.cos(t) * 1.08, 0.008, Math.sin(t) * 1.08], [0.07, 0.006, 0.012], [0, -t, 0]) }
    swap(rug, r.build())
    const [q, w] = QUILTS[deco.bed % QUILTS.length], u = new Shape(true); for (let i = 0; i < 7; i++) for (let j = 0; j < 7; j++) u.box((i + j) % 2 ? q : (i * j) % 3 ? w : tint(q, 1.25), [-2.35 + (i - 3) * 0.19, 0.525 + ((i * 3 + j) % 4) * 0.004, -1.86 + j * 0.19], [0.188, 0.05, 0.188]); for (const k of [-1, 1]) for (let j = 0; j < 7; j++) u.box(j % 2 ? q : w, [-2.35 + k * 0.665, 0.42, -1.86 + j * 0.19], [0.03, 0.24, 0.188]); u.box(w, [-2.35, 0.545, -2.0], [1.34, 0.04, 0.16])
    swap(quilt, u.build())
    deco.pots.forEach((p, i) => { plants[i]?.removeFromParent(); plants[i]?.geometry.dispose(); plants[i] = null; if (p) { const m = put(potted(p.kind, grown(p))); m.position.set(...SPOTS[i]); m.rotation.y = i * 1.7; if (i < 2) m.scale.setScalar(0.8); plants[i] = m } })
    shade.material = new MeshBasicMaterial({ color: deco.lamp ? '#ffe3a4' : '#bfa987', side: DoubleSide }); glow.intensity = deco.lamp ? 3.2 : 0
    for (const m of [...shelf.children] as Mesh[]) { m.removeFromParent(); m.geometry.dispose() }
    found.forEach((n, kind) => { for (let i = 0; i < Math.min(3, n); i++) { const m = put(shellShape(kind), paint, shelf as Group); m.scale.setScalar(i ? 0.18 : 0.28); m.position.set(3.05 + (i ? 0.03 : 0), (kind % 2 ? 1.34 : 1.7) + (kind === 0 ? 0.0 : 0), 0.45 + Math.floor(kind / 2) * 0.58 + (i === 1 ? 0.19 : i === 2 ? -0.17 : 0)); m.rotation.set(0, -Math.PI / 2 + kind + i, 0) } })
  }
  const textures = new Map<number, Texture>()
  const things: { what: Thing; i: number; at: V3; reach: number; loose: number }[] = [{ what: 'out', i: 0, at: [0, 1.1, D], reach: 2.2, loose: 0.36 }, ...FRAMED.map(([x, y, z], i) => ({ what: 'frame' as const, i, at: [x, y, z] as V3, reach: 2.9, loose: 0.24 })), ...SPOTS.map(([x, y, z], i) => ({ what: 'pot' as const, i, at: [x, y + 0.2, z] as V3, reach: 2.4, loose: 0.2 })),
    { what: 'wall', i: 0, at: [2.86, 0.15, 2.22], reach: 2.3, loose: 0.24 }, { what: 'rug', i: 0, at: [-0.55, 0, 0.72], reach: 2.2, loose: 0.3 }, { what: 'bed', i: 0, at: [-2.2, 0.5, -1.4], reach: 2.5, loose: 0.3 }, { what: 'lamp', i: 0, at: [-2.95, 1.55, 0.42], reach: 2.4, loose: 0.2 }, { what: 'radio', i: 0, at: radio, reach: 2.3, loose: 0.22 }, { what: 'shelf', i: 0, at: [3.05, 1.5, 1.05], reach: 2.4, loose: 0.26 }]
  const v = new Vector3(), hit = new Vector3()
  const den: Den = {
    move(at, dx, dz, slim) {
      for (const [x, z] of [[dx, 0], [0, dz]]) {
        const nx = clamp(at.x + x, -W + slim + 0.05, W - slim - 0.05), nz = clamp(at.z + z, -D + slim + 0.05, D - slim - 0.03)
        if (solid.some(([a, b, w, d]) => Math.abs(nx - a) < w + slim && Math.abs(nz - b) < d + slim && !(Math.abs(at.x - a) < w + slim && Math.abs(at.z - b) < d + slim))) continue
        at.x = nx; at.z = nz
      }
    },
    airy: (x, y, z) => Math.abs(x) < W - 0.14 && Math.abs(z) < D - 0.14 && y > 0.2 && y < H - 0.3 && !solid.some(([a, b, w, d, h]) => y < h + 0.1 && Math.abs(x - a) < w + 0.1 && Math.abs(z - b) < d + 0.1),
    seek(eye, dir): Target | null {
      let best: Target | null = null, least = 1
      for (const t of things) {
        const d = v.set(...t.at).sub(eye).length(), off = Math.acos(clamp(v.dot(dir) / d, -1, 1)), score = off / t.loose
        if (d < t.reach + 0.4 && off < t.loose && score < least) { least = score; best = { kind: 'home', id: t.i, name: t.what, at: hit.set(...t.at).clone(), thing: t } }
      }
      return best
    },
  }
  return {
    scene, group: outside, mine, step, den, start: { x: 0, z: D - 0.6 } as Spot, view,
    /** Where the mailbox stands. */
    mail: side && { ...side, h: floorAt(side.x, side.z) + 0.95 },
    set post(v: boolean) { flag.visible = v },
    /** Puts everything where you want it. `focused` is how long you have focused in all, and `shells` how many of each kind you have. */
    dress(d: Decor, focused: number, shells: number[]) { deco = d; hours = focused; found = shells; dress() },
    /** Hangs a photo, or takes one down. */
    hang(i: number, id: number, image: CanvasImageSource & { width: number; height: number } | null) {
      if (!image) { pictures[i].material = blank; return }
      let t = textures.get(id); if (!t) { t = new Texture(image as HTMLImageElement); t.colorSpace = 'srgb'; t.anisotropy = 8; t.needsUpdate = true; textures.set(id, t) }
      const [, , , , w, h] = FRAMED[i], own = t.clone(), k = (image.width / image.height) / (w / h); own.repeat.set(Math.min(1, 1 / k), Math.min(1, k)); own.offset.set((1 - own.repeat.x) / 2, (1 - own.repeat.y) / 2); own.needsUpdate = true
      if (pictures[i].material !== blank) (pictures[i].material as Material).dispose(); pictures[i].material = new MeshBasicMaterial({ map: own })
    },
    dispose() { view.dispose(); for (const t of textures.values()) t.dispose(); scene.traverse((o) => { const m = o as Mesh; m.geometry?.dispose(); if (m.material) for (const k of [m.material].flat()) k.dispose() }) },
  }
}
export type Home = ReturnType<typeof makeHome>
