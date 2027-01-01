// The people of the bay. Knees and elbows bend, feet keep pace with the ground, and friends stop to talk.
import { plan } from './plan.ts'
import { Color, Group, InstancedBufferAttribute, InstancedMesh, Matrix4, Quaternion, Vector3 } from 'three'
import { BENCHES } from './buildings.ts'
import { clamp, coast, mix, rng, stand, toWorld } from './globe.ts'
import { ARM, EYE, HEAD, LEG, MOUTH, REACH, SKIRT, TORSO, strideOf, personShadow, personSkin, skin } from './body.ts'
import { behind, healAt, inView, material, uniforms } from './heal.ts'
import { blocked, JUNK, MEET, OBSTACLES, PLAZA, ROADS, STANDS, STEP, type Spot, type Stand } from './layout.ts'
import { bend, ground, obstacles } from './walk.ts'
import { lighter, Shape } from './shape.ts'
import type { Feel } from '../talk.ts'

/** Gestures, by the numbers body.ts knows them by. */
const ACT: Record<Feel | 'stretch' | 'scratch' | 'watch' | 'bend' | 'hold', number> = { talk: 0, think: 1, hips: 2, shrug: 3, heart: 4, point: 5, stretch: 6, scratch: 7, watch: 8, laugh: 9, cross: 10, clap: 11, bend: 12, hold: 16 }
const IDLE = [ACT.hips, ACT.scratch, ACT.watch, ACT.stretch, ACT.cross, ACT.think, ACT.hips, ACT.cross], SEATED = [ACT.think, ACT.scratch, ACT.watch, ACT.stretch], TELLING = [ACT.shrug, ACT.point, ACT.heart, ACT.hips, ACT.laugh, ACT.think], HEARING = [ACT.cross, ACT.hips, ACT.think, ACT.laugh], GLAD = [ACT.clap, ACT.laugh, ACT.hips]

const SHIRTS = ['#e2574c', '#f3b63f', '#3f8fa8', '#f0855d', '#7b6bb0', '#5d8a5a', '#f4ead6', '#d9688a', '#4f6fa8'], SKIN = ['#e3a67c', '#b9744c', '#8a5539', '#f0bf98', '#6b4230', '#cf8f63'], HAIR = ['#33262a', '#6d4230', '#c98d45', '#cfc7c0', '#4a2f28', '#a5502f'], LOWER = ['#3f5f9a', '#c9a878', '#5b4a5c', '#e8dcc4', '#4f6b58']
const shade = (color: string, k: number) => '#' + new Color(color).multiplyScalar(k).getHexString()

/** One of the twelve people of the town, 1.8 tall. */
export function person(i: number) {
  const s = new Shape(), shirt = SHIRTS[(i * 4) % 9], flesh = SKIN[(i * 5 + 3) % 6], hair = i === 5 || i === 11 ? HAIR[0] : HAIR[(i * 7 + (i >> 1)) % 6], lower = LOWER[(i * 3) % 5]
  const dress = i % 4 === 2, long = !dress && i % 3 === 1, sleeves = i % 5 === 1, shoe = ['#4a5f8f', '#a5523f', '#5b4a44', '#f1e6d2', '#d9a441'][i % 5], woman = i % 2 === 0, w = woman ? 0.93 : 1.04
  const stripes = i % 6 === 4 ? (t: number) => (Math.floor(t * 13) % 2 ? '#fbf3e2' : shirt) : null
  const plain = (part: number, side = 0): [number, number, number, number] => [part, side, 0, 0]
  for (const side of [-1, 1]) {
    // legs: hip, thigh, knee, calf, ankle
    const x = side * 0.088, L = plain(LEG, side), cloth = long ? 1.12 : 1
    skin(s, [[x * 0.92, long ? 0.94 : 0.84, 0, long ? 0.088 : 0.07, long ? 0.1 : 0.08], [x, long ? 0.84 : 0.78, 0.004, 0.098 * cloth, 0.108 * cloth], [x, 0.66, 0.008, 0.078 * cloth, 0.086 * cloth], [x, 0.5, 0.012, 0.06 * cloth, 0.066 * cloth], [x, 0.4, -0.006, 0.058 * cloth, 0.068 * cloth], [x, 0.27, -0.012, 0.05 * cloth * cloth, 0.056 * cloth * cloth], [x, 0.12, 0, long ? 0.056 : 0.036, long ? 0.062 : 0.042]], long ? lower : (t) => (t > 0.9 ? '#fbf6ec' : flesh), L, 9, 2)
    if (!long && !dress) skin(s, [[x * 0.92, 0.93, 0, 0.088, 0.102], [x * 1.04, 0.78, 0.004, 0.112, 0.118], [x * 1.06, 0.6, 0.008, 0.11, 0.115], [x * 1.06, 0.592, 0.008, 0.094, 0.098]], (t) => (t > 0.9 ? shade(lower, 0.86) : lower), L, 10, 2)
    // shoes with a sole, a toe and a heel
    skin(s, [[x, 0.052, -0.075, 0.03, 0.03], [x, 0.066, -0.05, 0.046, 0.052], [x, 0.072, 0, 0.048, 0.056], [x * 1.04, 0.056, 0.075, 0.052, 0.042], [x * 1.06, 0.045, 0.145, 0.045, 0.03], [x * 1.04, 0.04, 0.178, 0.022, 0.018]], shoe, L, 8, 2)
    s.limb = L; s.box('#efe6d8', [x * 1.03, 0.012, 0.045], [0.092, 0.024, 0.235])
    // arms: shoulder, upper arm, elbow, forearm, wrist, then a hand with a thumb
    const a = plain(ARM, side), ax = (y: number) => side * (0.176 * w + (1.4 - y) * 0.1)
    skin(s, [[ax(1.42) - side * 0.055, 1.426, -0.004, 0.024, 0.043], [ax(1.4) - side * 0.016, 1.402, 0, 0.046, 0.056], [ax(1.35), 1.355, 0, 0.056, 0.061], [ax(1.24), 1.24, -0.002, 0.046, 0.05], [ax(1.12), 1.12, -0.004, 0.038, 0.041], [ax(1.03), 1.03, 0, 0.039, 0.042], [ax(0.88), 0.875, 0.004, 0.026, 0.03]], sleeves ? shirt : flesh, a, 8, 2)
    if (!sleeves) skin(s, [[ax(1.42) - side * 0.055, 1.428, -0.004, 0.026, 0.045], [ax(1.4) - side * 0.016, 1.408, -0.002, 0.05, 0.06], [ax(1.35), 1.355, 0, 0.063, 0.068], [ax(1.26), 1.265, -0.001, 0.064, 0.067], [ax(1.2), 1.205, -0.002, 0.066, 0.069], [ax(1.2), 1.198, -0.002, 0.05, 0.053]], stripes ? (t) => stripes(t * 0.7) : (t) => (t > 0.86 ? shade(shirt, 0.88) : shirt), a, 9, 2)
    skin(s, [[ax(0.88), 0.885, 0.004, 0.025, 0.03], [ax(0.84), 0.84, 0.008, 0.024, 0.043], [ax(0.79), 0.79, 0.014, 0.021, 0.041], [ax(0.74), 0.745, 0.022, 0.015, 0.031], [ax(0.72), 0.722, 0.028, 0.008, 0.015]], flesh, a, 7, 2)
    skin(s, [[ax(0.85), 0.85, 0.036, 0.012, 0.012], [ax(0.82) - side * 0.006, 0.815, 0.06, 0.012, 0.012], [ax(0.8) - side * 0.01, 0.785, 0.066, 0.006, 0.006]], flesh, a, 5, 1)
  }
  // the trunk, from the seat to the collar
  const T = plain(TORSO), waist = woman ? 0.122 : 0.14
  skin(s, [[0, 0.8, 0, 0.06, 0.07], [0, 0.84, -0.004, 0.152, 0.112], [0, 0.92, -0.004, 0.156, 0.11], [0, 0.99, 0, 0.11, 0.08]], dress ? shirt : lower, T, 12, 2)
  skin(s, [[0, 0.875, 0, 0.198, 0.132], [0, 0.882, 0, 0.214, 0.146], [0, 0.95, 0, 0.196, 0.136], [0, 1.08, 0.002, (waist + 0.016) * w, 0.104], [0, 1.22, 0.008, 0.163 * w, 0.116], [0, 1.33, 0, 0.18 * w, 0.112], [0, 1.4, -0.006, 0.168 * w, 0.088], [0, 1.435, -0.008, 0.11 * w, 0.074], [0, 1.452, -0.008, 0.07, 0.062], [0, 1.468, -0.006, 0.056, 0.054]],
    stripes ?? ((t, up, x) => (t > 0.96 ? shade(shirt, 0.8) : i % 6 === 3 && up > 0.75 && Math.abs(x) < 0.28 ? '#fff6e6' : t < 0.05 ? shade(shirt, 0.86) : shirt)), T, 14, 2)
  if (dress) skin(s, [[0, 0.99, 0, 0.142, 0.106], [0, 0.88, 0, 0.18, 0.146], [0, 0.72, 0, 0.222, 0.19], [0, 0.585, 0, 0.246, 0.214], [0, 0.58, 0, 0.2, 0.17]], (t) => (t > 0.78 && t < 0.93 ? shade(shirt, 1.18) : shirt), plain(SKIRT), 16, 2)
  if (i % 3 === 0) { // a backpack, with its straps over the shoulders
    const bag = ['#5a6f4a', '#c9713f', '#3f6d8a', '#8a5a44'][(i / 3) % 4]
    skin(s, [[0, 1.36, -0.16, 0.07, 0.045], [0, 1.32, -0.185, 0.112, 0.074], [0, 1.16, -0.195, 0.126, 0.09], [0, 1.02, -0.18, 0.112, 0.074], [0, 1, -0.17, 0.08, 0.05]], (t) => (t < 0.3 ? shade(bag, 0.84) : bag), T, 10, 2)
    skin(s, [[0, 1.17, -0.275, 0.07, 0.02], [0, 1.09, -0.285, 0.08, 0.03], [0, 1.03, -0.265, 0.07, 0.02]], shade(bag, 1.15), T, 8, 1)
    for (const x of [-0.088, 0.088]) skin(s, [[x, 1.3, -0.12, 0.018, 0.012], [x, 1.42, -0.05, 0.02, 0.012], [x, 1.41, 0.058, 0.02, 0.012], [x * 1.06, 1.28, 0.124, 0.02, 0.01], [x * 1.25, 1.12, 0.088, 0.018, 0.01]], shade(bag, 0.76), T, 5, 2)
  }
  // neck, then a face with cheeks, a jaw and a real nose
  const H = plain(HEAD)
  skin(s, [[0, 1.42, -0.012, 0.05, 0.052], [0, 1.5, -0.006, 0.043, 0.047], [0, 1.54, 0, 0.044, 0.05]], shade(flesh, 0.93), H, 9, 1)
  skin(s, [[0, 1.464, 0.05, 0.022, 0.018], [0, 1.482, 0.036, 0.06, 0.062], [0, 1.53, 0.014, 0.098, 0.1], [0, 1.6, 0.004, 0.121, 0.124], [0, 1.68, -0.004, 0.126, 0.132], [0, 1.755, -0.01, 0.106, 0.114], [0, 1.8, -0.012, 0.055, 0.06], [0, 1.808, -0.012, 0.015, 0.015]], flesh, H, 16, 2)
  skin(s, [[0, 1.636, 0.124, 0.009, 0.006], [0, 1.6, 0.139, 0.015, 0.016], [0, 1.576, 0.143, 0.021, 0.018], [0, 1.562, 0.128, 0.012, 0.01]], shade(flesh, 0.95), H, 6, 2)
  for (const x of [-1, 1]) {
    skin(s, [[x * 0.12, 1.66, -0.004, 0.012, 0.02], [x * 0.134, 1.632, -0.01, 0.015, 0.03], [x * 0.126, 1.592, -0.002, 0.01, 0.015]], shade(flesh, 0.94), H, 6, 1)
    const E = plain(EYE, x), oval = (cx: number, cy: number, cz: number, r: number, color: string) => skin(s, [[cx, cy + r * 1.4, cz, r * 0.2, r * 0.12], [cx, cy + r * 0.8, cz, r * 0.86, r * 0.45], [cx, cy - r * 0.2, cz, r, r * 0.5], [cx, cy - r * 1.15, cz, r * 0.55, r * 0.3], [cx, cy - r * 1.4, cz, r * 0.15, r * 0.1]], color, E, 8, 1)
    oval(x * 0.048, 1.625, 0.115, 0.0165, '#2b1d1c'); oval(x * 0.048 + 0.006, 1.634, 0.1235, 0.0045, '#fffaf2')
    s.limb = H; s.box(hair === '#cfc7c0' ? '#a59b94' : shade(hair, 0.85), [x * 0.05, 1.667, 0.122], [0.04, 0.0085, 0.012], [0, x * 0.32, x * -0.16])
  }
  s.limb = plain(MOUTH); s.ball('#8a3a38', [0, 1.535, 0.114], [0.024, 0.009, 0.008])
  s.limb = H; for (const x of [-1, 1]) s.box(shade(flesh, 0.7), [x * 0.024, 1.5375, 0.1125], [0.016, 0.005, 0.008], [0, x * 0.3, x * 0.42])
  // hair grows as one shape, open at the face
  const style = i % 6, cap = (grow: number, brow: number, nape: number) => skin(s, [[0, nape, -0.05, 0.075, 0.05], [0, nape + 0.035, -0.045, 0.108 * grow, 0.085 * grow], [0, 1.64, -0.036, 0.13 * grow, 0.108 * grow], [0, brow, -0.026, 0.134 * grow, 0.126 * grow], [0, brow + 0.04, -0.008, 0.129 * grow, 0.138 * grow], [0, 1.785, -0.01, 0.106 * grow, 0.118 * grow], [0, 1.815, -0.014, 0.075 * grow, 0.086 * grow], [0, 1.835, -0.016, 0.02, 0.02]], (t, up) => (up > 0.4 && t > 0.62 ? shade(hair, 1.12) : hair), H, 14, 2)
  if (style === 1) { cap(1.05, 1.7, 1.47); skin(s, [[0, 1.76, -0.07, 0.1, 0.07], [0, 1.6, -0.095, 0.13, 0.062], [0, 1.44, -0.1, 0.125, 0.05], [0, 1.33, -0.105, 0.1, 0.034], [0, 1.29, -0.1, 0.05, 0.018]], (t) => shade(hair, 1.05 - t * 0.15), H, 10, 2) } // long and loose
  else if (style === 2) { cap(1.03, 1.71, 1.52); skin(s, [[0, 1.7, -0.13, 0.028, 0.028], [0, 1.69, -0.185, 0.05, 0.05], [0, 1.58, -0.215, 0.046, 0.044], [0, 1.45, -0.2, 0.026, 0.024], [0, 1.41, -0.19, 0.008, 0.008]], hair, H, 8, 2); s.ring('#e2574c', [0, 1.7, -0.142], 0.028, 0.009, [0.2, 0, 0], 5, 10) } // ponytail
  else if (style === 4) { for (let k = 0; k < 20; k++) { const a = k * 2.4, y = 1.68 + (k / 20) * 0.14, q = Math.sqrt(Math.max(0, 1 - ((y - 1.66) / 0.19) ** 2)) * 0.122; s.ball(k % 3 ? hair : shade(hair, 1.15), [Math.cos(a) * q, y, Math.sin(a) * q - 0.03], [0.056, 0.05, 0.056]) } cap(0.98, 1.72, 1.54) } // curls
  else if (style === 0 || style === 3 || i === 11) skin(s, [[0, 1.53, -0.05, 0.075, 0.05], [0, 1.565, -0.045, 0.111, 0.088], [0, 1.64, -0.036, 0.133, 0.108], [0, 1.71, -0.02, 0.134, 0.128], [0, 1.74, -0.014, 0.1, 0.1]], hair, H, 14, 2) // under a hat
  else cap(1.03, 1.715, 1.53)
  if (style === 0) { skin(s, [[0, 1.7, -0.012, 0.139, 0.147], [0, 1.75, -0.012, 0.139, 0.146], [0, 1.815, -0.014, 0.108, 0.114], [0, 1.852, -0.016, 0.045, 0.048], [0, 1.856, -0.016, 0.01, 0.01]], (_t, up) => (up > 0.55 ? '#fff6e6' : '#cf3a35'), H, 14, 2); skin(s, [[0, 1.714, 0.09, 0.118, 0.01], [0, 1.712, 0.17, 0.1, 0.01], [0, 1.7, 0.225, 0.055, 0.008], [0, 1.698, 0.236, 0.02, 0.004]], '#b8312d', H, 10, 2) } // cap
  if (style === 3) skin(s, [[0, 1.722, -0.01, 0.14, 0.145], [0, 1.708, -0.01, 0.27, 0.275], [0, 1.722, -0.01, 0.272, 0.277], [0, 1.732, -0.01, 0.15, 0.156], [0, 1.755, -0.012, 0.14, 0.146], [0, 1.84, -0.014, 0.116, 0.122], [0, 1.858, -0.014, 0.05, 0.054]], (t) => (t > 0.45 && t < 0.72 ? '#c25a48' : t > 0.7 ? '#ecc98a' : '#e0b974'), H, 18, 1) // straw hat
  if (style === 5 && i > 5) skin(s, [[0, 1.725, -0.01, 0.138, 0.144], [0, 1.68, -0.01, 0.2, 0.208], [0, 1.69, -0.01, 0.204, 0.212], [0, 1.745, -0.012, 0.142, 0.148], [0, 1.83, -0.014, 0.112, 0.118], [0, 1.842, -0.014, 0.04, 0.044]], (t) => (t > 0.5 && t < 0.62 ? '#7d6b45' : '#a08a5a'), H, 16, 1) // sun hat
  if (i === 5 || i === 9) for (const x of [-1, 1]) s.ring('#3a2c2a', [x * 0.05, 1.625, 0.134], 0.028, 0.0035, [0, x * 0.2, 0], 4, 12) // glasses
  if (i === 1 || i === 7) skin(s, [[0, 1.462, 0.05, 0.03, 0.02], [0, 1.49, 0.036, 0.072, 0.074], [0, 1.535, 0.012, 0.104, 0.104], [0, 1.6, -0.02, 0.124, 0.1]], hair, H, 12, 1) // beard
  s.limb = [0, 0, 0, 0]
  // heads a tenth smaller, closer to a grown-up's
  for (const g of s.parts) { const at = g.attributes.position, l = g.attributes.aLimb; for (let n = 0; n < at.count; n++) if (l.getX(n) >= HEAD && l.getX(n) <= EYE) at.setXYZ(n, at.getX(n) * 0.9, 1.47 + (at.getY(n) - 1.47) * 0.9, at.getZ(n) * 0.9) }
  return s
}

type Who = {
  /** Their number among the people of the city. */
  id: number
  /** The gesture they are making, how far into it they are (0 to 1), and how long until they let go of it. */
  act: number; into: number; hold: number; rest: number; feel: Feel
  /** How fast they are turning on the spot, how much they lean into a bend, and how much they nod along. */
  pivot: number; lean: number; nod: number
  /** How high they stand: it follows the ground smoothly over kerbs and ramps. */
  y: number
  x: number; z: number; turn: number; face: number; road: Spot[]; leg: number; dir: number; tx: number; tz: number; speed: number; size: number; seed: number
  phase: number; walk: number; talk: number; sit: number; wave: number; hop: number; shown: number
  state: 'walk' | 'rest' | 'talk' | 'sit' | 'dance'; /** Their part in the dance: in the ring, half of a pair, or clapping along. */ part: { kind: 'ring' | 'pair' | 'clap'; a: number; x: number; z: number; mate?: Who } | null; left: number; friends: Who[]; voice: number; shy: number; skip: boolean; lane: number; stuck: number; goal: number; via: 0 | 1 | 2
  /** The stall they look after, or the one they have stopped at. */
  keeps: Stand | null; visit: Stand | null
  host: Spot | null; speech: number; quiet: boolean; look: number; held: number; bye: Spot | null; skips: number; spell: number
  /** Which square metre or so they are in, and time saved up while they are too far off to need every frame. */
  room: number; due: number
}

export function makePeople() {
  const group = new Group(), rand = rng(88), KINDS = 12, EACH = 11, everyone: Who[] = [], solid = obstacles(), head = { x: 0, z: 0 }, way = { x: 0, z: 0 }, ROOM = 0.2, APART = 0.42
  // who stands near whom: looking everybody up against everybody else would take too long in a crowd
  const SIDE = 2, rooms = new Map<number, Who[]>(), roomOf = (x: number, z: number) => Math.floor(x / SIDE + 200) * 1024 + Math.floor(z / SIDE + 200), some: Who[] = []
  const settle = (w: Who) => { const k = roomOf(w.x, w.z); if (w.room === k) return; const old = rooms.get(w.room); if (old) { const i = old.indexOf(w); if (i >= 0) old.splice(i, 1) } w.room = k; const l = rooms.get(k); if (l) l.push(w); else rooms.set(k, [w]) }
  /** Everybody within two metres or so. The list is used again by the next call. */
  const close = (x: number, z: number) => { some.length = 0; for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) { const l = rooms.get(roomOf(x + i * SIDE, z + j * SIDE)); if (l) for (const o of l) some.push(o) } return some }
  const meshes = Array.from({ length: KINDS * 2 }, (_, i) => {
    const full = person(i % KINDS).build(), mesh = new InstancedMesh(i < KINDS ? full : lighter(full, 0.07), personSkin(), EACH), step = new InstancedBufferAttribute(new Float32Array(EACH * 4), 4), mood = new InstancedBufferAttribute(new Float32Array(EACH * 4), 4), way = new InstancedBufferAttribute(new Float32Array(EACH * 4), 4)
    mesh.geometry.setAttribute('aStep', step); mesh.geometry.setAttribute('aMood', mood); mesh.geometry.setAttribute('aWay', way)
    mesh.castShadow = mesh.receiveShadow = true
    mesh.customDepthMaterial = personShadow()
    mesh.frustumCulled = false
    group.add(mesh)
    return { mesh, step, mood, way }
  })
  /** Animals on the ground, put here by creatures.ts: people walk round them. `long` is half of one's length. */
  const animals: { at: Spot & { shown: number }; long: number }[] = []
  const RING = 3.25, gone = { x: 0, z: 0 }, dance = { on: false, a: 0, way: 1, pace: 0, left: 9, wait: 0 }
  let guest: Spot | null = null // whoever is walking about in first person
  for (let n = 0; n < KINDS * EACH; n++) {
    const road = ROADS[Math.floor(rand() * ROADS.length)], leg = Math.floor(rand() * (road.length - 1)), t = rand(), kid = n % 7 === 3
    const w: Who = { id: n, act: 0, into: 0, hold: 0, rest: 1 + ((n * 0.618) % 1) * 9, feel: 'talk', pivot: 0, lean: 0, nod: 0,
      x: mix(road[leg].x, road[leg + 1].x, t), z: mix(road[leg].z, road[leg + 1].z, t), turn: 0, face: 0, road, leg, dir: 1, tx: 0, tz: 0, speed: kid ? 0.68 : 0.75 + rand() * 0.25, size: kid ? 0.47 : 0.69 + rand() * 0.05, seed: rand(),
      phase: rand() * 6, walk: 0, talk: 0, sit: 0, wave: 0, hop: 0, shown: 1, state: 'walk', part: null, left: 0, friends: [], voice: 0, shy: rand() * 20, skip: kid, lane: (0.2 + rand() * 0.75) * (rand() < 0.5 ? -1 : 1), stuck: 0, goal: 1e9, via: 0, keeps: null, visit: null, host: null, speech: 0, quiet: false, look: 0, held: 0, bye: null, y: 0, skips: 0, spell: rand() * 6 - 2, room: -1, due: 0,
    }
    everyone.push(w); settle(w)
    for (let k = 0; k < 200 && !(solid.free(w.x, w.z, ROOM) && !crowded(w, w.x, w.z)); k++) {
      if (k) { w.road = ROADS[Math.floor(rand() * ROADS.length)]; w.leg = Math.floor(rand() * (w.road.length - 1)) }
      const a = w.road[w.leg], b = w.road[w.leg + 1], t = rand()
      w.x = mix(a.x, b.x, t) + (rand() - 0.5) * 1.6; w.z = mix(a.z, b.z, t) + (rand() - 0.5) * 1.6
    }
    settle(w); aim(w)
    w.turn = Math.atan2(w.tx - w.x, w.tz - w.z)
  }
  // ---- Somebody behind every stall, and now and then a customer in front ----
  const beside = (o: Stand, a: number, b: number) => ({ x: o.x + a * Math.cos(o.turn) + b * Math.sin(o.turn), z: o.z - a * Math.sin(o.turn) + b * Math.cos(o.turn) })
  /** What they stand on: a keeper has a step behind the counter. */
  const under = (w: Who) => w.keeps ? w.keeps.h + STEP : ground(w.x, w.z)
  const serving = new Map<Stand, { who: Who; guest: Who | null; wait: number }>(), helpers = everyone.filter((_, n) => n % 5 === 2 && n % 7 !== 3)
  for (const o of STANDS) {
    if (o.kind === 'hut') continue
    const w = helpers[serving.size], at = [-0.9, -1.05, -1.2].map((b) => beside(o, 0.1, b)).find((p) => solid.free(p.x, p.z, ROOM) && !everyone.some((q) => q !== w && Math.hypot(q.x - p.x, q.z - p.z) < 0.5))
    if (!w || !at) continue
    Object.assign(w, at, { turn: o.turn, face: o.turn, state: 'rest', left: 1e9, keeps: o }); settle(w); serving.set(o, { who: w, guest: null, wait: rand() * 8 })
  }
  /** Whoever strolls past a stall may stop, look things over and have a word. */
  function trade(dt: number) {
    for (const [o, s] of serving) {
      if (s.guest && s.guest.visit !== o) { s.guest = null; s.wait = 4 + Math.random() * 14 }
      if (s.guest || dance.on || (s.wait -= dt) > 0) continue
      s.wait = 0.5
      const at = beside(o, (Math.random() - 0.5) * 0.9, 1.25)
      if (!solid.free(at.x, at.z, ROOM)) continue
      const w = everyone.find((w) => w.state === 'walk' && !w.via && !w.host && !w.visit && w.wave <= 0 && Math.hypot(w.x - at.x, w.z - at.z) < 4 && [0.25, 0.5, 0.75].every((t) => solid.free(mix(w.x, at.x, t), mix(w.z, at.z, t), ROOM)))
      if (w) { s.guest = w; Object.assign(w, { visit: o, tx: at.x, tz: at.z, via: 2, goal: 1e9, stuck: 0 }) }
    }
  }
  // some are already sitting, and some are already deep in conversation
  const sitters = everyone.filter((_, n) => n % 5 === 1 && n % 7 !== 3)
  BENCHES.filter((b) => ![...OBSTACLES, ...JUNK.map((j) => ({ ...j, r: j.size * 0.8 }))].some((o) => Math.hypot(o.x - b.x, o.z - b.z) < o.r + 0.75) && solid.free(b.x + Math.sin(b.turn) * 0.7, b.z + Math.cos(b.turn) * 0.7, 0.22)).slice(0, 9).forEach((b, i) => {
    const w = sitters[i], side = i % 2 ? 0.4 : -0.4
    Object.assign(w, { x: b.x + Math.cos(b.turn) * side + Math.sin(b.turn) * 0.02, z: b.z - Math.sin(b.turn) * side + Math.cos(b.turn) * 0.02, turn: b.turn, face: b.turn, state: 'sit', sit: 1 }); if (w) settle(w)
  })
  for (const [i, at] of MEET.entries()) {
    const set = everyone.filter((w) => w.state === 'walk').slice(i, i + (i % 2 ? 3 : 2)), cz = plan.kind === 'bay' ? Math.min(at.z, coast(at.x) - 11) : at.z
    for (let k = 0; k < 40; k++) { // a clear bit of ground, as near the meeting place as there is
      const x = at.x + Math.cos(k * 2.4) * k * 0.12, z = cz + Math.sin(k * 2.4) * k * 0.12, spots = set.map((_, n) => { const a = (n / set.length) * 6.283 + i; return { x: x + Math.cos(a) * 0.46, z: z + Math.sin(a) * 0.46 } })
      if (!spots.every((p) => solid.free(p.x, p.z, ROOM) && everyone.every((o) => set.includes(o) || Math.hypot(o.x - p.x, o.z - p.z) > 0.6))) continue
      set.forEach((w, n) => settle(Object.assign(w, spots[n])))
      chat(set, 25 + rand() * 40)
      break
    }
  }
  for (const w of everyone) w.y = under(w)
  /** Would this spot put them on top of somebody? Stepping away from someone is always allowed. */
  function crowded(w: Who, x: number, z: number) {
    for (const o of close(x, z)) {
      if (o === w || Math.abs(o.x - x) > APART || Math.abs(o.z - z) > APART) continue
      const d = Math.hypot(o.x - x, o.z - z)
      if (d < APART && d <= Math.hypot(o.x - w.x, o.z - w.z)) return true
    }
    if (guest) { const d = Math.hypot(guest.x - x, guest.z - z); if (d < 0.55 && d <= Math.hypot(guest.x - w.x, guest.z - w.z)) return true }
    for (const { at, long } of animals) {
      if (!at.shown || Math.abs(at.x - x) > long + ROOM || Math.abs(at.z - z) > long + ROOM) continue
      const d = Math.hypot(at.x - x, at.z - z)
      if (d < long + ROOM && d <= Math.hypot(at.x - w.x, at.z - w.z)) return true
    }
    return false
  }
  function shift(w: Who, dx: number, dz: number) {
    way.x = w.x; way.z = w.z
    if (!solid.move(way, dx, dz, ROOM) || crowded(w, way.x, way.z)) return false
    w.x = way.x; w.z = way.z; settle(w)
    return true
  }
  /** Heads for the next corner, keeping to one side of the street. */
  function aim(w: Who) {
    const to = w.road[w.dir > 0 ? w.leg + 1 : w.leg], from = w.road[w.dir > 0 ? w.leg : w.leg + 1], dx = to.x - from.x, dz = to.z - from.z, l = Math.hypot(dx, dz) || 1
    w.tx = to.x - (dz / l) * w.lane * w.dir; w.tz = to.z + (dx / l) * w.lane * w.dir
    if (Math.hypot(to.x - PLAZA.x, to.z - PLAZA.z) < 1) { const r = dance.on ? 7 : 3.6; w.tx = PLAZA.x + Math.cos(w.seed * 44) * r; w.tz = PLAZA.z + Math.sin(w.seed * 44) * r }
    way.x = w.tx; way.z = w.tz; solid.clear(way, 0.3)
    for (let k = 0; k < 12 && !solid.free(way.x, way.z, 0.1); k++) { way.x = mix(way.x, from.x, 0.12); way.z = mix(way.z, from.z, 0.12) } // a street that ends in the water
    w.tx = way.x; w.tz = way.z
    w.goal = 1e9; w.stuck = 0; w.via = 0
  }
  /** Takes up the closest street, so nobody sets off through the houses. */
  function join(w: Who) {
    let best = 1e9
    for (const road of ROADS) for (let i = 1; i < road.length; i++) {
      const a = road[i - 1], b = road[i], dx = b.x - a.x, dz = b.z - a.z, t = clamp(((w.x - a.x) * dx + (w.z - a.z) * dz) / (dx * dx + dz * dz)), x = a.x + dx * t, z = a.z + dz * t, d = Math.hypot(w.x - x, w.z - z)
      if (d < best) { best = d; w.road = road; w.leg = i - 1; w.tx = x; w.tz = z }
    }
    way.x = w.tx; way.z = w.tz; solid.clear(way, 0.3); w.tx = way.x; w.tz = way.z
    w.goal = 1e9; w.stuck = 0; w.via = 1
  }
  /** Boxed in: picks open ground close by, and finds the street again from there. */
  function wander(w: Who) {
    for (let k = 0; k < 24; k++) {
      const a = Math.random() * 6.283, r = 1 + Math.random() * 2.5, x = w.x + Math.sin(a) * r, z = w.z + Math.cos(a) * r
      if (![0.35, 0.7, 1].every((t) => solid.free(mix(w.x, x, t), mix(w.z, z, t), ROOM))) continue
      w.tx = x; w.tz = z; w.goal = 1e9; w.stuck = 0; w.via = 2
      return
    }
    w.stuck = 0
  }
  function chat(set: Who[], time: number) {
    const cx = set.reduce((s, w) => s + w.x, 0) / set.length, cz = set.reduce((s, w) => s + w.z, 0) / set.length
    set.forEach((w, i) => { w.state = 'talk'; w.left = time; w.friends = set; w.face = Math.atan2(cx - w.x, cz - w.z); w.voice = i === 0 ? 2 + Math.random() * 2 : 0 })
  }

  // ---- The festival: a ring round the fountain, pairs turning beside it, and everybody else clapping along ----
  function party(on: boolean) {
    if (dance.on === on) return
    dance.on = on
    if (!on) { for (const w of everyone) if (w.part) { w.part = null; w.state = 'walk'; join(w); w.shy = 8 + Math.random() * 20; w.hold = 0 } return }
    const free = everyone.filter((w) => !w.host && !w.keeps && w.state !== 'sit'), near = (w: Who) => Math.hypot(w.x - PLAZA.x, w.z - PLAZA.z)
    free.sort((a, b) => near(a) - near(b)) // whoever is close by comes first, so nobody is left standing in the way
    const take = (kind: 'ring' | 'pair' | 'clap', a: number, x: number, z: number) => { const w = free.shift(); if (w) { for (const o of w.friends) if (o !== w && o.state === 'talk') { o.state = 'walk'; o.friends = []; o.voice = 0; join(o) } Object.assign(w, { state: 'dance', part: { kind, a, x, z }, visit: null, friends: [], voice: 0, wave: 0, hold: 0, into: 0, x, z, skips: 0, walk: 0, pivot: 0, turn: Math.atan2(PLAZA.x - x, PLAZA.z - z) }); w.y = ground(x, z) } }
    for (let i = 0; i < 12; i++) { const a = (i / 12) * 6.28318; take('ring', a, PLAZA.x + Math.cos(a) * RING, PLAZA.z + Math.sin(a) * RING) }
    const spots: Spot[] = [], open = (x: number, z: number, r: number) => solid.free(x, z, r) && !blocked(x, z, 0.1) && spots.every((o) => Math.hypot(o.x - x, o.z - z) > r + 0.55) && animals.every(({ at, long }) => !at.shown || Math.hypot(at.x - x, at.z - z) > long + r) && everyone.every((o) => (!o.part && free.includes(o)) || Math.hypot(o.x - x, o.z - z) > r + 0.4)
    for (const [many, room, kind] of [[3, 0.8, 'pair'], [11, 0.3, 'clap']] as const) for (let i = 0, k = 0; i < many && k < 90; k++) {
      const a = k * 2.39996 + (kind === 'pair' ? 0.4 : 0), r = kind === 'pair' ? 5.2 + (k % 4) * 0.35 : 5 + (k % 7) * 0.4, x = PLAZA.x + Math.cos(a) * r, z = PLAZA.z + Math.sin(a) * r
      if (!open(x, z, room)) continue
      i++; spots.push({ x, z })
      if (kind === 'clap') take('clap', 0, x, z)
      else { const two: Who[] = []; for (const h of [0, Math.PI]) { take('pair', h, x + Math.cos(h) * 0.37, z + Math.sin(h) * 0.37); const w = everyone.find((o) => o.part?.a === h && o.part.kind === 'pair' && Math.hypot(o.x - x, o.z - z) < 0.5); if (w) { w.part!.x = x; w.part!.z = z; two.push(w) } } if (two[1]) { two[0].part!.mate = two[1]; two[1].part!.mate = two[0] } }
    }
  }
  function conduct(dt: number) {
    const ring = everyone.filter((w) => w.part?.kind === 'ring')
    dance.left -= dt
    if (dance.left < -2.8) { dance.left = 8 + Math.random() * 3; dance.way = -dance.way }
    // the ring waits for anybody who is talking to you, or standing in the way
    const step = 1.15 / RING, held = ring.some((w) => { if (w.host || w.wave > 0) return true; const a = w.part!.a + dance.a + dance.way * 0.16, x = PLAZA.x + Math.cos(a) * RING, z = PLAZA.z + Math.sin(a) * RING, by = (o: Spot) => Math.hypot(o.x - x, o.z - z) < 0.5; return (!!guest && by(guest)) || everyone.some((o) => !o.part && by(o)) })
    dance.wait = held ? dance.wait + dt : 0
    if (dance.wait > 1.6 && !ring.some((w) => w.host)) { dance.wait = 0; dance.way = -dance.way }
    dance.pace += ((held || dance.left < 0 ? 0 : 1) - dance.pace) * Math.min(1, dt * (held ? 14 : 4)); if (dance.pace < 0.01) dance.pace = 0
    if (held) dance.pace = Math.min(dance.pace, 0.02)
    dance.a += dance.way * step * dance.pace * dt
  }
  function dancing(w: Who, dt: number) {
    const p = w.part!
    let act = 0
    if (p.kind === 'ring') {
      const a = p.a + dance.a, going = dance.pace > 0.15
      w.x = PLAZA.x + Math.cos(a) * RING; w.z = PLAZA.z + Math.sin(a) * RING
      turnTo(w, going ? Math.atan2(-Math.sin(a) * dance.way, Math.cos(a) * dance.way) : Math.atan2(PLAZA.x - w.x, PLAZA.z - w.z), dt * 7)
      const was = Math.floor(w.phase / Math.PI)
      w.walk = dance.pace; w.skips = dance.pace; w.phase += ((1.15 * dance.pace * dt) / w.size / strideOf(REACH, w.skips)) * 6.28318
      if (w.skips > 0.6 && Math.floor(w.phase / Math.PI) !== was) puff(w)
      act = going ? 0 : ACT.clap
    } else if (p.kind === 'pair') { // round each other, one way and then the other
      const open = !everyone.some((o) => !o.part && Math.abs(o.x - p.x) < 0.9 && Math.hypot(o.x - p.x, o.z - p.z) < 0.9) && !(guest && Math.hypot(guest.x - p.x, guest.z - p.z) < 0.85) // they wait for whoever has to get by
      const s = open && p.mate && !p.mate.host && p.mate.wave <= 0 ? Math.sin(uniforms.uTime.value * 0.42 + p.x) : 0, a = (p.a += Math.sign(s) * Math.min(1, Math.abs(s) * 3) * 1.5 * dt)
      w.x = p.x + Math.cos(a) * 0.37; w.z = p.z + Math.sin(a) * 0.37; w.turn = Math.atan2(p.x - w.x, p.z - w.z)
      w.walk = 0; w.pivot += (Math.min(1, Math.abs(s) * 3) - w.pivot) * Math.min(1, dt * 6); w.phase += dt * 8 * w.pivot; act = p.mate?.host ? ACT.hips : ACT.hold
    } else { turnTo(w, Math.atan2(PLAZA.x - w.x, PLAZA.z - w.z), dt * 3); w.walk = 0; act = Math.sin(uniforms.uTime.value * 0.35 + w.seed * 40) > -0.55 ? ACT.clap : ACT.laugh; w.pivot += (0.35 - w.pivot) * dt; w.phase += dt * 5 }
    if (act !== w.act && w.into > 0.05) w.into = Math.max(0, w.into - dt * 5)
    else { w.act = act; w.into += ((act ? 1 : 0) - w.into) * Math.min(1, dt * 5) }
    w.nod += ((p.kind === 'clap' ? 1 : 0) - w.nod) * Math.min(1, dt * 3); w.lean *= 1 - Math.min(1, dt * 4); w.hold = 0
  }

  /** Stops someone for a word: they finish their step, face you and wave. */
  function hail(w: Who, eye: Spot) { w.host = eye; w.bye = null; w.wave = 1.5; w.speech = 0; w.quiet = true; if (w.voice > 0) pass(w) }
  /** They talk to you for this long. */
  function speak(w: Who, seconds: number, feel: Feel = 'talk') { w.speech = seconds; w.quiet = true; w.feel = feel; w.hold = 0; w.rest = 0.25 }
  /** A small wave, and back to what they were doing. */
  function bye(w: Who) { if (w.host) { w.bye = { x: w.host.x, z: w.host.z }; w.wave = 1 } w.host = null; w.speech = 0; w.shy = Math.max(w.shy, 12); w.stuck = 0 }
  /** Somebody else in the group takes over the talking, if there is anybody free to. */
  function pass(w: Who) {
    const others = w.friends.filter((o) => o !== w && o.state === 'talk' && !o.host)
    w.voice = 0
    if (others.length) others[Math.floor(Math.random() * others.length)].voice = 1.6 + Math.random() * 2.8
  }

  // the little "…" that floats over whoever is speaking
  const b = new Shape().ball('#ffffff', [0, 0, 0], [0.46, 0.27, 0.06]).cone('#ffffff', [0, -0.28, 0], 0.1, 0.2, 3, [Math.PI, 0, 0])
  for (const x of [-0.18, 0, 0.18]) b.ball('#4c5a70', [x, 0, 0.055], [0.05, 0.05, 0.03])
  const bubbles = new InstancedMesh(b.build(), material({ clean: true }), 14)
  bubbles.frustumCulled = false
  group.add(bubbles)

  // little puffs of dust where a skipping foot comes down
  const dust = new InstancedMesh(new Shape().ball('#f3e6cd', [0, 0, 0], [1, 0.85, 1]).build(), material({ clean: true }), 30), puffs = Array.from({ length: 30 }, () => ({ x: 0, z: 0, dx: 0, dz: 0, age: 9, size: 0 }))
  let next = 0
  dust.frustumCulled = false
  group.add(dust)
  function puff(w: Who) {
    for (let k = -1; k < 2; k++) {
      const a = w.turn + Math.PI + k * 0.8, o = puffs[next = (next + 1) % puffs.length]
      o.x = w.x + Math.sin(a) * 0.06; o.z = w.z + Math.cos(a) * 0.06; o.dx = Math.sin(a) * 0.35; o.dz = Math.cos(a) * 0.35; o.age = 0; o.size = 0.035 + Math.random() * 0.03
    }
  }

  const m = new Matrix4(), p = new Vector3(), q = new Quaternion() , one = new Vector3()
  const turnTo = (w: Who, to: number, rate: number) => { const d = to - w.turn; w.turn += Math.atan2(Math.sin(d), Math.cos(d)) * Math.min(1, rate) }
  const by = (a: number, b: number) => Math.atan2(Math.sin(b - a), Math.cos(b - a))
  /** What they do with themselves: small habits while waiting, hands that go with the words, nodding along, and stepping round when they turn. */
  function gesture(w: Who, dt: number, you: boolean, heal: number, turned: number) {
    const rate = dt > 0 ? turned / dt : 0, still = w.state !== 'sit' && w.walk < 0.12
    w.pivot += ((still && Math.abs(rate) > 0.5 ? 1 : 0) - w.pivot) * Math.min(1, dt * 7)
    if (still && w.pivot > 0.05) w.phase += dt * 7.5 * w.pivot // little steps on the spot
    w.lean += ((w.walk > 0.3 ? clamp(rate * 0.09, -0.16, 0.16) : 0) - w.lean) * Math.min(1, dt * 4)
    const talking = w.speech > 0 || (w.state === 'talk' && w.voice > 0), hearing = !talking && (w.state === 'talk' || (you && !!w.host))
    w.nod += ((hearing ? 1 : 0) - w.nod) * Math.min(1, dt * 3)
    const calm = w.walk < 0.15 && w.wave < 0.2
    if (w.hold > 0 && calm) { w.hold -= dt; w.into += (1 - w.into) * Math.min(1, dt * 5.5) }
    else {
      w.hold = 0; w.into = Math.max(0, w.into - dt * 3.2); w.rest -= dt
      if (w.into === 0 && w.rest <= 0 && calm) {
        const from = talking ? TELLING : hearing ? HEARING : w.state === 'sit' ? SEATED : IDLE
        w.act = talking && w.feel !== 'talk' ? ACT[w.feel] : w.skip && !talking && Math.random() < 0.4 ? GLAD[Math.floor(Math.random() * 3)] : from[Math.floor(Math.random() * from.length)]
        w.feel = 'talk'
        w.hold = talking ? 0.9 + Math.random() * 1.3 : w.act === ACT.watch || w.act === ACT.laugh ? 1.6 : 2.5 + Math.random() * 4
        w.rest = talking ? 0.5 + Math.random() * 1.4 : hearing ? 2 + Math.random() * 5 : 3 + Math.random() * (9 - heal * 3)
      }
    }
  }
  let frame = 0, said = 0
  const used = new Array<number>(KINDS * 2).fill(0)
  function step(all: number, eye: { position: Vector3; quaternion: Quaternion }, visitor: Spot | null = null) {
    guest = visitor
    if (dance.on) conduct(all)
    trade(all)
    said = 0; used.fill(0)
    frame++
    everyone.forEach((w, n) => {
      let dt = all
      // far away, every third picture is enough to keep somebody going
      if (all < 0.045 && !w.host && !w.part && w.wave <= 0 && Math.abs(eye.position.x - w.x) + Math.abs(eye.position.z - w.z) + Math.abs(eye.position.y) > 70) { w.due += all; if ((frame + n) % 3) { draw(w, n); return } dt = w.due }
      w.due = 0
      let go = 0
      const was = w.turn
      w.hop = Math.max(0, w.hop - dt * 1.7)
      if (w.hop > 0.9 && w.part) w.hop = 0.89
      if (w.hop > 0.9) { w.wave = 2.4; w.hop = 0.89; w.bye = null }
      w.wave = Math.max(0, w.wave - dt)
      const heal = healAt(w.x, w.z)
      w.speech = Math.max(0, w.speech - dt)
      const you = w.host ? visitor ?? w.host : w.wave > 0 ? w.bye : null
      if (you) { // in conversation with you
        const to = Math.atan2(you.x - w.x, you.z - w.z), by = Math.atan2(Math.sin(to - w.turn), Math.cos(to - w.turn))
        if (w.state !== 'sit') turnTo(w, to, dt * 5)
        w.look += (clamp(by, -1.25, 1.25) - w.look) * Math.min(1, dt * 7)
        // the rest of the group waits a moment for them, rather than wandering off
        if (w.host && w.state === 'talk') for (const o of w.friends) o.left = Math.max(o.left, 1.5)
      } else if (w.wave > 0) { // they stop, turn to you and wave
        const [ex, ez] = [eye.position.x, eye.position.z]
        if (w.state !== 'sit') turnTo(w, Math.atan2(ex - w.x, ez - w.z), dt * 6)
      } else if (w.part) dancing(w, dt)
      else if (w.state === 'walk') {
        const dx = w.tx - w.x, dz = w.tz - w.z, d = Math.hypot(dx, dz)
        if (d < w.goal - 0.05) { w.goal = d; w.stuck = 0 } else w.stuck += dt
        if (d < 0.4) {
          if (w.visit) { w.state = 'rest'; w.left = 7 + Math.random() * 11; w.via = 0 }
          else if (w.via === 2) join(w)
          else {
            if (!w.via) {
              w.leg += w.dir
              if (w.leg < 0 || w.leg > w.road.length - 2) { w.dir = -w.dir; w.leg = clamp(w.leg, 0, w.road.length - 2) }
              if (Math.random() < 0.22) { w.state = 'rest'; w.left = 1.5 + Math.random() * 4 }
            }
            aim(w)
          }
        } else if (w.stuck > 6) { w.visit = null; w.dir = -w.dir; wander(w) }
        else {
          head.x = dx / d; head.z = dz / d
          solid.steer(w, head, ROOM, 1.3)
          let push = 0
          for (const o of close(w.x, w.z)) { // and round each other, keeping to the right when it is a toss-up
            const ox = o.x - w.x, oz = o.z - w.z
            if (o === w || Math.abs(ox) > 1.7 || Math.abs(oz) > 1.7) continue
            const f = ox * head.x + oz * head.z, side = oz * head.x - ox * head.z
            if (f > 0 && f < 1.7 && Math.abs(side) < 0.55) push -= (side < -0.12 ? -1 : 1) * (1 - f / 1.8) * 1.1
          }
          if (guest) { // you, too
            const ox = guest.x - w.x, oz = guest.z - w.z, f = ox * head.x + oz * head.z, side = oz * head.x - ox * head.z
            if (f > 0 && f < 2.2 && Math.abs(side) < 0.75) push -= (side < -0.12 ? -1 : 1) * (1 - f / 2.3) * 1.5
          }
          for (const { at, long } of animals) {
            const ox = at.x - w.x, oz = at.z - w.z, wide = long + ROOM + 0.15, far = wide + 1.4
            if (!at.shown || Math.abs(ox) > far || Math.abs(oz) > far) continue
            const f = ox * head.x + oz * head.z, side = oz * head.x - ox * head.z
            if (f > 0 && f < far && Math.abs(side) < wide) push -= (side < 0 ? -1 : 1) * (1 - f / far) * 1.8
          }
          if (push) bend(head, push)
          turnTo(w, Math.atan2(head.x, head.z), dt * 4)
          const nx = Math.sin(w.turn) * 0.1, nz = Math.cos(w.turn) * 0.1
          way.x = w.x; way.z = w.z
          if (!crowded(w, w.x + nx, w.z + nz) && solid.move(way, nx, nz, ROOM)) go = 1
        }
        w.shy -= dt
        if (w.shy < 0) { // meeting someone they know
          w.shy = 1 + Math.random()
          // lookalikes don't stroll side by side: one of them turns back
          if (everyone.some((o, k) => k < n && k % KINDS === n % KINDS && Math.hypot(o.x - w.x, o.z - w.z) < 5)) { w.dir = -w.dir; aim(w); w.shy = 9 }
          const o = close(w.x, w.z).find((o) => o !== w && !o.host && o.state === 'walk' && o.shy < 6 && Math.hypot(o.x - w.x, o.z - w.z) < 1.7)
          if (o && Math.random() < 0.55) chat([w, o], 8 + Math.random() * 12)
        }
      } else if (w.state === 'talk') {
        w.left -= dt
        turnTo(w, w.face, dt * 5)
        for (const o of w.friends) if (o !== w) { // not nose to nose, and not shouting distance
          const dx = w.x - o.x, dz = w.z - o.z, d = Math.hypot(dx, dz) || 1, want = 1.2 * (w.size + o.size) * 0.5
          if (Math.abs(d - want) > 0.05) { const s = clamp(want - d, -0.5, 0.5) * dt; shift(w, (dx / d) * s, (dz / d) * s) }
        }
        if (w.voice > 0) { w.voice -= dt; if (w.voice <= 0) pass(w) }
        else if (!w.friends.some((o) => o.voice > 0 || o.host)) w.voice = 1 + Math.random() * 2 // picking up the thread again
        if (w.left <= 0) { join(w); w.state = 'walk'; w.shy = 15 + Math.random() * 25; w.voice = 0; if (Math.random() < 0.5) w.wave = 1.1; w.friends = [] }
      } else if (w.state === 'rest') {
        const s = w.keeps && serving.get(w.keeps), o = s ? s.guest?.state === 'rest' ? s.guest : guest && Math.hypot(guest.x - w.x, guest.z - w.z) < 3.4 ? guest : null : w.visit && serving.get(w.visit)!.who
        if (s) turnTo(w, o ? Math.atan2(o.x - w.x, o.z - w.z) : w.keeps!.turn, dt * 4)
        else if (o) turnTo(w, Math.atan2(o.x - w.x, o.z - w.z), dt * 4)
        // taking turns: first one talks, then the other
        if (o && o !== guest && Math.sin(uniforms.uTime.value * 0.9 + (s ? 0 : Math.PI)) > 0.15) w.speech = Math.max(w.speech, 0.2)
        w.left -= dt
        if (w.left <= 0 && !w.keeps) { w.state = 'walk'; if (w.visit) { w.visit = null; join(w); w.shy = 12 } }
      }
      const want = go
      if (w.part && (you || w.wave > 0)) w.skips = Math.max(0, w.skips - dt * 5)
      if (w.skip && !w.part) { // children skip for a while, walk for a while, and skip more the better things are
        w.spell -= dt
        if (w.spell < -4) w.spell = 3 + Math.random() * 5 * (0.4 + heal)
        w.skips += ((go && w.spell > 0 && w.walk > 0.6 ? 1 : 0) - w.skips) * Math.min(1, dt * 5)
        if (w.skips < 0.01) w.skips = 0
      }
      const own = w.part && !you && w.wave <= 0 // the dance has its own steps
      if (!own) w.walk += (want - w.walk) * Math.min(1, dt * 4)
      if (w.state !== 'sit' && !w.part && w.walk > 0.02) { // sets off and slows down in step, so feet never slide
        const by = mix(w.speed * mix(1.12, 1, heal), 1.2, w.skips) * dt, half = Math.floor(w.phase / Math.PI)
        if (shift(w, Math.sin(w.turn) * by * w.walk, Math.cos(w.turn) * by * w.walk)) w.phase += (by / w.size / strideOf(REACH, w.skips)) * 6.28318
        else w.walk *= 0.5
        if (w.skips > 0.6 && Math.floor(w.phase / Math.PI) !== half) puff(w)
      }
      w.talk += ((w.speech > 0 || (w.state === 'talk' && w.voice > 0) ? 1 : 0) - w.talk) * Math.min(1, dt * 7)
      w.held += ((you ? 1 : 0) - w.held) * Math.min(1, dt * 5)
      if (w.quiet && !w.host && !w.speech && w.talk < 0.1) w.quiet = false
      if (!own) gesture(w, dt, !!you, heal, by(was, w.turn))
      // you come very close to somebody who is standing about: they look up and step aside
      if (guest && !w.host && !w.part && !w.keeps && w.state !== 'sit' && w.walk < 0.3) { const gx = w.x - guest.x, gz = w.z - guest.z, d = Math.hypot(gx, gz); if (d < 1.5) { w.look += (clamp(by(w.turn, Math.atan2(-gx, -gz)), -1.1, 1.1) - w.look) * Math.min(1, dt * 6); w.held = Math.max(w.held, 0.9) } if (d < 0.85 && d > 0.01 && (guest.x - gone.x) * gx + (guest.z - gone.z) * gz > 0) { const s = dt * 1.1; if (shift(w, (gx / d) * s, (gz / d) * s) || shift(w, (-gz / d) * s, (gx / d) * s) || shift(w, (gz / d) * s, (-gx / d) * s)) { w.pivot = Math.max(w.pivot, 0.8); w.phase += dt * 8 } } }
      w.y += clamp(under(w) - w.y, -dt * 2.6, dt * 2.6)
      settle(w); draw(w, n)
    })
    if (guest) { gone.x = guest.x; gone.z = guest.z }
    function draw(w: Who, n: number) {
      const y = w.y + 0.02
      if (!inView(toWorld(w.x, w.z, y, p), 2) || behind(w.x, w.z, y + 2.4, 0.6)) return
      const k = n % KINDS + (p.distanceToSquared(eye.position) > 32 * 32 ? KINDS : 0), { mesh, step, mood, way: ways } = meshes[k], i = used[k]++
      mesh.setMatrixAt(i, stand(w.x, w.z, y, w.turn, w.size, w.size, w.size, m))
      step.setXYZW(i, w.phase, Math.max(w.walk + w.skips * w.walk, w.pivot * 0.42), w.talk, w.seed * 0.999 + (w.skip ? 1 : 0))
      ways.setXYZW(i, w.act, w.into, w.lean, w.nod)
      mood.setXYZW(i, w.sit, clamp(w.wave * 3), w.look, w.held)
      const far = w.talk > 0.3 && !w.quiet && said < 14 ? toWorld(w.x, w.z, y + (guest ? 2.12 : 2.35) * w.size, p).distanceTo(eye.position) : 99
      if (far < 95 && !(guest && far < 5 && everyone.some((o) => o.host))) bubbles.setMatrixAt(said++, m.compose(p, q.copy(eye.quaternion), one.setScalar(clamp(w.talk * 1.2 - 0.2) * 0.52 * (guest ? clamp((far - 2.2) / 1.5) : 1) * (guest ? clamp(far / 12, 0.34, 1) : 1))))
    }
    let blown = 0
    for (const o of puffs) {
      const dt = all
      if (o.age > 0.5) continue
      o.age += dt
      const t = o.age / 0.5, r = o.size * Math.sin(Math.min(1, t * 0.8 + 0.2) * Math.PI) * 1.3
      o.x += o.dx * dt * (1 - t); o.z += o.dz * dt * (1 - t)
      if (r > 0) dust.setMatrixAt(blown++, stand(o.x, o.z, ground(o.x, o.z) + 0.03 + t * 0.07, 0, r, r, r, m))
    }
    dust.count = blown; dust.visible = blown > 0; dust.instanceMatrix.needsUpdate = true
    bubbles.count = said
    bubbles.visible = said > 0
    bubbles.instanceMatrix.needsUpdate = true
    for (const [k, o] of meshes.entries()) { o.mesh.count = used[k]; o.mesh.visible = used[k] > 0; if (!used[k]) continue; o.mesh.instanceMatrix.needsUpdate = true; o.step.needsUpdate = true; o.mood.needsUpdate = true; o.way.needsUpdate = true }
  }
  return { group, step, party, everyone, animals, hail, speak, bye, meshes: meshes.map((o) => o.mesh), kinds: KINDS }
}
