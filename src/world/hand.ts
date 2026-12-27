// What you see of yourself on foot: an arm with a litter picker, and a sack that slowly fills.
import { Box3, BufferAttribute, BufferGeometry, CatmullRomCurve3, DoubleSide, Group, IcosahedronGeometry, Mesh, Vector3, type Object3D } from 'three'
import { clamp, mix } from './globe.ts'
import { material } from './heal.ts'
import { Shape, type V3 } from './shape.ts'

/** One slice through a limb: where it is, then half its width and half its height. */
type Slice = [number, number, number, number, number]
const SKIN = '#a8765a', CREASE = '#8a5c46', NAIL = '#c9a28c', SHIRT = '#6f8795', FOLD = '#566c7a', GRIP = '#3c4644', BODY = '#5f8c86', METAL = '#b4b8b2', DARK = '#50565a', RUBBER = '#a5583f'
const SACK = '#c4ae84', HEM = '#a48a5f', INSIDE = '#8a7656'

/** Draws a smooth skin over a row of slices, with rounded ends. */
function loft(slices: Slice[], sides = 10, fine = 2, up: V3 = [0, 1, 0], round: [boolean, boolean] = [true, true]) {
  const line = new CatmullRomCurve3(slices.map((s) => new Vector3(s[0], s[1], s[2])), false, 'centripetal'), n = (slices.length - 1) * fine
  const rings: { p: Vector3; t: Vector3; w: number; h: number }[] = []
  for (let i = 0; i <= n; i++) {
    const k = Math.min(slices.length - 2, Math.floor(i / fine)), f = i / fine - k, e = f * f * (3 - 2 * f)
    rings.push({ p: line.getPoint(i / n), t: line.getTangent(i / n), w: mix(slices[k][3], slices[k + 1][3], e), h: mix(slices[k][4], slices[k + 1][4], e) })
  }
  const cap = (r: (typeof rings)[number], way: number) => [0.62, 0.97].map((a) => { const out = Math.sin(a * 1.571), s = Math.max(0.05, Math.cos(a * 1.571)); return { p: r.p.clone().addScaledVector(r.t, way * out * Math.min(r.w, r.h)), t: r.t, w: r.w * s, h: r.h * s } })
  if (round[0]) rings.unshift(...cap(rings[0], -1).reverse())
  if (round[1]) rings.push(...cap(rings[rings.length - 1], 1))
  const at: number[] = [], faces: number[] = [], top = new Vector3(...up), side = new Vector3(), rise = new Vector3(), v = new Vector3()
  rings.forEach((r, i) => {
    side.crossVectors(top, r.t).normalize(); rise.crossVectors(r.t, side)
    for (let j = 0; j < sides; j++) {
      const a = (j / sides) * Math.PI * 2, k = i * sides + j, m = i * sides + ((j + 1) % sides)
      v.copy(r.p).addScaledVector(side, Math.cos(a) * r.w).addScaledVector(rise, Math.sin(a) * r.h); at.push(v.x, v.y, v.z)
      if (i < rings.length - 1) faces.push(k, m, m + sides, k, m + sides, k + sides)
    }
  })
  const g = new BufferGeometry().setAttribute('position', new BufferAttribute(new Float32Array(at), 3))
  g.setIndex(faces); g.computeVertexNormals()
  return g
}

/** A right hand closed around an upright handle at the origin. The wrist is at WRIST. */
export const WRIST: V3 = [0.017, -0.004, 0.078]
export function fist() {
  const s = new Shape(true)
  s.add(loft([[...WRIST, 0.0165, 0.0225], [0.021, -0.005, 0.054, 0.0165, 0.029], [0.025, -0.005, 0.03, 0.0155, 0.034], [0.026, -0.006, 0.006, 0.0125, 0.034]], 11), SKIN)
  s.add(loft([[0.013, -0.011, 0.07, 0.0125, 0.0155], [0.0135, -0.018, 0.046, 0.0145, 0.0205], [0.0165, -0.021, 0.02, 0.0125, 0.0195]], 8, 1), SKIN) // the heel of the hand
  const size = [0.0078, 0.0082, 0.0078, 0.0068]
  for (let i = 0; i < 4; i++) {
    const y = 0.0185 - i * 0.0163, r = size[i], out = i ? 0 : 0.006, short = i === 3 ? 0.88 : 1
    s.add(loft([[0.0262, y, 0.01, r, r * 1.06], [0.0275, y, -0.006, r * 1.06, r * 1.06], [0.0205 * short, y - 0.001, -0.028 * short - out, r * 1.02, r], [0.001, y - 0.002, -0.0345 * short - out, r * 0.94, r * 0.94], [-0.0165 * short, y - 0.002, -0.021 * short - out, r * 0.84, r * 0.84]], 7, 1, [0, 1, 0], [false, true]), SKIN)
  }
  s.add(loft([[0.012, 0.012, 0.056, 0.0125, 0.0135], [0.002, 0.0225, 0.032, 0.0112, 0.0105], [-0.0135, 0.0245, 0.01, 0.0088, 0.0086], [-0.0205, 0.0195, -0.013, 0.0072, 0.0074]], 8), SKIN)
  s.add(loft([[-0.0262, 0.0215, -0.0065, 0.0016, 0.0042], [-0.0278, 0.0195, -0.0165, 0.0014, 0.0036]], 6, 1), NAIL)
  return s.build()
}
/** An open left hand seen from behind, fingers up. The wrist is at the origin. */
function palm() {
  const s = new Shape(true), z: V3 = [0, 0, 1]
  s.add(loft([[0, 0, 0, 0.0225, 0.0165], [0, 0.03, 0, 0.029, 0.016], [0, 0.058, 0, 0.034, 0.0145], [0, 0.076, 0, 0.032, 0.011]], 12, 2, z), SKIN)
  const long = [0.052, 0.062, 0.057, 0.044], w = [0.0078, 0.0082, 0.0078, 0.0068]
  for (let i = 0; i < 4; i++) {
    const x = 0.0245 - i * 0.0163, lean = 0.2 - i * 0.14, l = long[i], y = 0.073 - Math.abs(i - 1) * 0.003, r = w[i]
    s.add(loft([[x, y, 0, r, r], [x + lean * l * 0.5, y + l * 0.5, -0.001, r, r * 0.98], [x + lean * l, y + l, -0.006, r * 0.8, r * 0.8]], 8, 2, z), SKIN)
    s.add(loft([[x + lean * l * 0.86, y + l * 0.88, r * 0.62, r * 0.5, 0.0014], [x + lean * l, y + l * 1.04, r * 0.38, r * 0.45, 0.0012]], 6, 1, z), NAIL)
    s.add(loft([[x + lean * l * 0.45 - r * 0.5, y + l * 0.45, r * 0.93, 0.0009, 0.0009], [x + lean * l * 0.45 + r * 0.5, y + l * 0.45, r * 0.93, 0.0009, 0.0009]], 4, 1), CREASE)
  }
  s.add(loft([[0.014, 0.012, 0, 0.0125, 0.0125], [0.036, 0.036, -0.004, 0.0108, 0.0105], [0.052, 0.056, -0.008, 0.0088, 0.0086], [0.0585, 0.076, -0.009, 0.0072, 0.0072]], 9, 2, z), SKIN)
  return s.build()
}
/** A forearm that starts at the wrist and runs back along +z into a rolled-up sleeve. */
export function forearm(sleeve = true) {
  const s = new Shape(true)
  s.add(loft([[0, 0, -0.012, 0.0195, 0.0165], [0, 0, 0.012, 0.0205, 0.0172], [0, 0, 0.055, 0.0255, 0.0225], [0, 0, 0.1, 0.032, 0.03], [0, 0, 0.15, 0.035, 0.034], [0, 0, 0.3, 0.038, 0.038]].slice(0, sleeve ? 5 : 6) as Slice[], 12, 1, [0, 1, 0], [true, false]), SKIN)
  if (!sleeve) return s.build()
  // two turns of cloth, then the loose sleeve with its creases
  s.add(loft([[0, 0, 0.128, 0.0345, 0.0335], [0, 0, 0.126, 0.0395, 0.0385], [0, 0, 0.133, 0.0425, 0.0415], [0, 0, 0.15, 0.0428, 0.042], [0, 0, 0.158, 0.041, 0.04]], 14, 1, [0, 1, 0], [false, false]), SHIRT)
  s.add(loft([[0, 0, 0.152, 0.0405, 0.0395], [0, 0, 0.1535, 0.0455, 0.0445], [0, 0, 0.162, 0.0475, 0.047], [0, 0, 0.18, 0.047, 0.047], [0, 0, 0.187, 0.0445, 0.0445]], 14, 1, [0, 1, 0], [false, false]), SHIRT)
  s.add(loft([[0, 0, 0.183, 0.045, 0.045], [0, 0, 0.21, 0.049, 0.05], [0, -0.004, 0.27, 0.052, 0.055], [0, -0.01, 0.42, 0.06, 0.066]], 12, 1, [0, 1, 0], [false, false]), SHIRT)
  for (const [z, r] of [[0.1515, 0.0418], [0.185, 0.0458]]) s.ring(FOLD, [0, 0, z], r, 0.0012, [0, 0, 0], 3, 12)
  for (const [a, z] of [[1.9, 0.2], [1.1, 0.225], [2.5, 0.235]]) s.add(loft([0, 1, 2].map((k): Slice => { const b = a + (k - 1) * 0.36, r = 0.0495 + (z - 0.2) * 0.05; return [Math.cos(b) * r, Math.sin(b) * r, z + (k - 1) * 0.012, 0.0012, 0.0012] }), 3, 1, [0, 1, 0], [false, false]), FOLD)
  return s.build()
}
const POLE = 0.045, TIP = -0.6
function picker() {
  const s = new Shape(true), z: V3 = [0, 0, 1]
  s.add(loft([[0, 0.036, -0.002, 0.0115, 0.0165], [0, 0.005, 0.002, 0.0118, 0.0155], [0, -0.03, 0.007, 0.0122, 0.0165], [0, -0.062, 0.015, 0.0135, 0.0185]], 10, 2, z), GRIP)
  s.add(loft([[0, POLE - 0.002, 0.03, 0.0105, 0.0125], [0, POLE, 0.012, 0.0145, 0.017], [0, POLE, -0.03, 0.015, 0.0175], [0, POLE, -0.066, 0.0115, 0.0125], [0, POLE, -0.088, 0.0098, 0.0098]], 12), BODY)
  for (const x of [-1, 1]) s.tube(DARK, [x * 0.0142, POLE - 0.001, -0.026], 0.0045, 0.003, 0.0045, 8, [0, 0, Math.PI / 2])
  // the guard in front of the fingers
  s.add(loft([[0, POLE - 0.014, -0.062, 0.0042, 0.0026], [0, 0.01, -0.07, 0.0042, 0.0026], [0, -0.032, -0.056, 0.0042, 0.0026], [0, -0.056, -0.018, 0.0042, 0.0026], [0, -0.058, 0.008, 0.0042, 0.0026]], 5, 2, z, [false, false]), BODY)
  s.tube(METAL, [0, POLE, (TIP - 0.08) / 2], 0.0062, -TIP - 0.08, 0.0062, 10, [Math.PI / 2, 0, 0])
  s.tube(DARK, [0, POLE - 0.0095, (TIP - 0.08) / 2], 0.0014, -TIP - 0.08, 0.0014, 4, [Math.PI / 2, 0, 0])
  for (const at of [-0.11, -0.33, -0.35]) s.tube(DARK, [0, POLE - 0.001, at], 0.0082, 0.012, 0.0082, 10, [Math.PI / 2, 0, 0])
  s.tube(RUBBER, [0, POLE, -0.34], 0.0074, 0.012, 0.0074, 10, [Math.PI / 2, 0, 0])
  s.add(loft([[0, POLE - 0.002, TIP + 0.035, 0.009, 0.0095], [0, POLE - 0.002, TIP + 0.012, 0.012, 0.011], [0, POLE - 0.002, TIP - 0.006, 0.0145, 0.0095]], 10), DARK)
  return s.build()
}
/** The right-hand jaw; the other is its mirror image. */
function jaw() {
  const s = new Shape(true)
  s.add(loft([[0, 0, 0.004, 0.0045, 0.0085], [0.017, 0, -0.022, 0.0036, 0.0095], [0.0205, 0, -0.05, 0.0032, 0.011], [0.0085, 0, -0.078, 0.003, 0.013]], 6, 2, [0, 1, 0], [false, false]), DARK)
  s.add(loft([[0.0125, 0, -0.066, 0.0046, 0.0145], [0.0045, 0, -0.083, 0.0044, 0.0165], [0.0035, 0, -0.09, 0.003, 0.0155]], 7, 1), RUBBER)
  return s.build()
}

/** The sack is one sheet of cloth: down the outside and, from the hem, a little way down the inside. */
const ROUND = 24, DOWN = 10, DEEP = 5
function sack() {
  const s = new Shape(true), one = new BufferGeometry(), rows = DOWN + DEEP, at = new Float32Array(rows * ROUND * 3), faces: number[] = []
  for (let i = 0; i < rows - 1; i++) for (let j = 0; j < ROUND; j++) { const a = i * ROUND + j, b = i * ROUND + ((j + 1) % ROUND); faces.push(a, a + ROUND, b + ROUND, a, b + ROUND, b) }
  one.setAttribute('position', new BufferAttribute(at, 3)); one.setIndex(faces)
  /** Works out the cloth for how full it is. Rows run from the bottom of the lining, over the hem, to the foot. */
  const shape = (full: number) => {
    for (let i = 0; i < rows; i++) for (let j = 0; j < ROUND; j++) {
      const a = (j / ROUND) * Math.PI * 2, inner = i < DEEP, v = inner ? ((DEEP - 1 - i) / (DEEP - 1)) * 0.6 : ((i - DEEP) / (DOWN - 1)) ** 1.15
      const belly = Math.sin(Math.min(1, v * 1.05) * Math.PI) ** 0.8, foot = Math.sqrt(Math.max(0, 1 - Math.max(0, (v - 0.72) / 0.28) ** 2))
      const slack = (1 - full * 0.72) * (0.35 + v), fold = (Math.sin(a * 5 + v * 2.2) * 0.6 + Math.sin(a * 8 - v * 3 + 1) * 0.4) * 0.075 * slack
      const r = (0.122 - 0.012 * Math.sin(Math.min(1, v * 6) * Math.PI) + belly * mix(-0.012, 0.05, full)) * (0.16 + 0.84 * foot) * (1 + fold) - (inner ? 0.004 : v < 0.075 ? -0.0025 : 0)
      const k = (i * ROUND + j) * 3, dip = Math.sin(a * 2 + 0.7) * 0.007 + Math.sin(a * 3) * 0.004
      at[k] = Math.cos(a) * r * 1.04; at[k + 1] = dip * (1 - v) - v * mix(0.36, 0.34, full); at[k + 2] = Math.sin(a) * r * 0.94
    }
    one.computeVertexNormals()
  }
  shape(0)
  s.add(one, SACK)
  const g = s.build(), tint = g.attributes.color as BufferAttribute, hem = new Shape(true).add(one, HEM).build().attributes.color, dark = new Shape(true).add(one, INSIDE).build().attributes.color, order = one.index!.array
  for (let q = 0; q < order.length; q++) { const row = Math.floor(order[q - (q % 6)] / ROUND), from = row < DEEP - 1 ? dark : row < DEEP + 1 ? hem : null; if (from) tint.setXYZ(q, from.getX(q), from.getY(q), from.getZ(q)) }
  const fill = (full: number) => {
    shape(full)
    const p = g.attributes.position as BufferAttribute, n = g.attributes.normal as BufferAttribute, P = one.attributes.position, N = one.attributes.normal
    for (let q = 0; q < order.length; q++) { p.setXYZ(q, P.getX(order[q]), P.getY(order[q]), P.getZ(order[q])); n.setXYZ(q, N.getX(order[q]), N.getY(order[q]), N.getZ(order[q])) }
    p.needsUpdate = n.needsUpdate = true
  }
  g.boundingSphere!.radius = 0.4
  return { g, fill }
}
/** A ball of paper, dented out of round. */
function crumple(seed: number) {
  const g = new IcosahedronGeometry(1, 1), p = g.attributes.position as BufferAttribute
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 0.9 + 0.2 * Math.sin(x * 5.1 + seed * 2) * Math.sin(y * 4.7 + seed) + 0.12 * Math.sin(z * 7.3 + seed * 3); p.setXYZ(i, x * k, y * k, z * k) }
  g.computeVertexNormals()
  return g
}
/** What lies on top inside the sack: cans, a bottle, crumpled paper and card. */
function rubbish() {
  const s = new Shape(true)
  s.add(loft([[0, -0.05, 0, 0.1, 0.095], [0, -0.014, 0, 0.1, 0.095], [0, -0.002, 0, 0.06, 0.055], [0, 0.002, 0, 0.004, 0.004]], 12, 1, [0, 0, 1], [false, false]), '#4f463c')
  const paper: [string, V3, number][] = [['#cfc6b0', [0.045, 0.012, 0.03], 0.034], ['#a9a08c', [-0.05, 0.008, -0.03], 0.038], ['#8a7a5c', [-0.01, 0.006, 0.058], 0.032], ['#b9a988', [0.012, 0.012, -0.062], 0.03], ['#6f7f80', [-0.07, 0, 0.03], 0.03], ['#c4b48e', [0.03, 0.006, -0.012], 0.03]]
  paper.forEach(([c, at, r], i) => s.add(crumple(i), c, at, [r, r * 0.8, r * 0.9], [i, i * 2, 0.4]))
  s.tube('#a35a48', [-0.022, 0.02, 0.012], 0.0215, 0.066, 0.0215, 9, [1.35, 0, 0.7]).tube(METAL, [-0.022, 0.02, 0.012], 0.0195, 0.0675, 0.0195, 9, [1.35, 0, 0.7])
  s.add(loft([[0.02, 0.018, -0.045, 0.021, 0.021], [0.05, 0.026, -0.03, 0.021, 0.021], [0.072, 0.034, -0.018, 0.008, 0.008], [0.082, 0.038, -0.012, 0.008, 0.008]], 9, 1), '#7d9c8a')
  s.box('#a98a60', [-0.045, 0.018, -0.06], [0.06, 0.004, 0.05], [0.5, 0.4, 0.3]).box('#c2a874', [0.07, 0.012, 0.004], [0.05, 0.004, 0.04], [0.2, 1, -0.4])
  return s.build()
}

const ease = (t: number) => { t = clamp(t); return t * t * (3 - 2 * t) }
/** Runs a little past the end and settles back, so movement has a snap to it. */
const spring = (t: number, past = 1.5) => { t = clamp(t) - 1; return 1 + (past + 1) * t * t * t + past * t * t }
/** Where the handle is, then how far the pole points up, left, and how far the wrist is turned. */
type Pose = [number, number, number, number, number, number]
const REST: Pose = [0.215, -0.2, -0.5, -0.36, 0.3, 0.06], AIM: Pose = [0.18, -0.185, -0.53, -0.1, 0.22, 0], REACH: Pose = [0.135, -0.165, -0.66, -0.06, 0.17, -0.05], BAG: Pose = [0.2, -0.125, -0.44, -0.12, 0.86, 0.3]
const between = (a: Pose, b: Pose, t: number) => a.map((v, i) => mix(v, b[i], t)) as Pose
const PUFF = new Shape(true).ball('#f5f1e6', [0, 0, 0], [0.4, 0.4, 0.4]).build()
const SEIZE = 0.25, SHUT = 0.31, OVER = 0.54, LAND = 0.7, BACK = 1.05, WAVE = 1.9

export function makeHand() {
  const group = new Group(), arm = new Group(), jaws = new Group(), bag = new Group(), greet = new Group()
  const paint = material({ clean: true, own: 'hand' }), cloth = material({ clean: true, own: 'sack' }, { side: DoubleSide })
  const closed = fist(), limb = forearm(), claw = jaw()
  const put = (to: Group, g: BufferGeometry, m = paint) => { const x = new Mesh(g, m); to.add(x); return x }

  // the right arm
  put(arm, closed); put(arm, picker())
  const trigger = put(arm, new Shape(true).add(loft([[0, 0.004, 0.003, 0.0046, 0.004], [0, -0.016, -0.004, 0.0048, 0.0036], [0, -0.034, -0.002, 0.0046, 0.0036], [0, -0.05, 0.007, 0.004, 0.003]], 6, 2, [0, 0, 1]), RUBBER).build())
  trigger.position.set(0, 0.03, -0.042)
  jaws.position.set(0, POLE - 0.002, TIP - 0.004); jaws.scale.setScalar(1.35); arm.add(jaws)
  const right = put(jaws, claw), left = put(jaws, claw)
  right.position.x = 0.007; left.position.x = -0.007; left.scale.x = -1
  const sleeve = put(group, limb)

  // the left arm holds the sack by its hem
  const cloak = sack(), body = put(bag, cloak.g, cloth), inside = put(bag, rubbish()), hold = new Group()
  put(hold, closed).scale.x = -1
  hold.position.set(-0.055, 0.006, 0.108); hold.rotation.set(0.25, -0.42, -Math.PI / 2 + 0.25, 'YXZ'); bag.add(hold)
  const other = put(group, forearm(false)), waving = put(group, limb)
  put(greet, palm())
  group.add(arm, bag, greet)
  // bare arms for swimming
  const strokes = [1, -1].map((side) => { const hold = new Group(), h = put(hold, palm()), l = put(group, forearm(false)); h.scale.x = side; hold.visible = l.visible = false; group.add(hold); return { side, hold, l } })
  let soak = 0

  // round white puffs jump out of the sack when something lands in it
  const puffs = [[0.5, 1, 0.026], [1.7, 0.75, 0.02], [2.9, 1.1, 0.03], [4.2, 0.8, 0.018], [5.4, 0.95, 0.024]].map(([turn, far, r]) => { const m = put(bag, PUFF); m.visible = false; return { m, turn, far, r } })
  /** Seconds: how long tipping the sack out takes, and from when to when things fall out. */
  const TIP_OUT = 2.1, POUR = 0.62, FALLEN = 1.5
  let tipping = TIP_OUT, was = 0, spilt: (() => void) | null = null
  let puff = 9, drop = 0, fall = 0, leaning = 0

  let clock = 0, aim = 0, eager = 0, pace = 0, shown = 0, drawn = -1, wave = WAVE, queued = false
  let job: { t: number; piece: Object3D | null; done: () => void; size: Vector3; small: number; from: Vector3; start?: Vector3; stage: number } | null = null, back = BACK
  const v = new Vector3(), w = new Vector3(), box = new Box3(), MOUTH = new Vector3(0, -0.07, 0)
  /** Lays a forearm from a wrist towards an elbow that stays out of sight. */
  const reach = (m: Mesh, wrist: Vector3, x: number, y: number, z: number) => { m.position.copy(wrist); m.up.set(0, 1, 0); v.set(x, y, z).sub(wrist).normalize(); m.rotation.set(-Math.asin(v.y), Math.atan2(v.x, v.z), 0, 'YXZ') }
  const finish = () => {
    if (!job) return
    const { piece, done, size, t } = job
    if (piece) { piece.removeFromParent(); piece.scale.copy(size) }
    back = Math.max(LAND, t); job = null
    if (piece && t >= LAND) { puff = 0; fall -= 0.62 } else fall -= 0.2
    done()
  }

  const hand = {
    group,
    /** 0..1, how full the sack looks. */
    full: 0,
    step(dt: number, s: { pace: number; stride: number; aim: number; swim?: boolean; under?: boolean; arms?: number; push?: number }) {
      dt = Math.min(dt, 0.1); clock += dt
      const soft = (rate: number) => 1 - Math.exp(-dt * rate)
      pace += (clamp(s.pace) - pace) * soft(7); shown += (clamp(hand.full) - shown) * soft(5);
      // aiming and the sack both hang on springs, so they overshoot a touch and settle
      for (let left = dt; left > 1e-6; left -= 0.008) {
        const h = Math.min(left, 0.008)
        eager += ((clamp(s.aim) - aim) * 210 - eager * 19) * h; aim += eager * h
        fall += (-drop * 300 - fall * 12) * h; drop += fall * h
      }

      // reach, close, swing over the sack, let go, come back
      const ready = between(REST, AIM, aim)
      let p = ready, open = mix(0.2, 0.5, clamp(aim)), snap = 0
      if (job) {
        job.t += dt
        const t = job.t, over = spring((t - SHUT - 0.03) / (OVER - SHUT), 0.9)
        // draw back for a moment, dart out, bite, then swing it home
        const dart = spring((t - 0.06) / (SEIZE - 0.08), 1.3) * (t > 0.06 ? 1 : 0) - Math.sin(clamp(t / 0.09) * Math.PI) * 0.16
        p = between(between(ready, REACH, dart), BAG, over)
        snap = t > SEIZE ? Math.exp(-(t - SEIZE) * 16) : 0
        p[1] += Math.sin(clamp(over) * Math.PI) * 0.045; p[2] += snap * 0.022; p[5] -= Math.sin(clamp((t - SHUT) / (OVER - SHUT)) * Math.PI) * 0.22
        const grip = ease((t - SEIZE) / (SHUT - SEIZE))
        open = t < OVER ? mix(mix(open, 0.62, ease(t / SEIZE)), job.piece ? 0.24 : 0.02, grip) : 0.55
      } else if (back < BACK) { back += dt; p = between(BAG, ready, spring((back - LAND) / (BACK - LAND), 0.8)) }

      // the body rocks with each step, and breathes when it stands still
      const step = Math.abs(Math.sin(s.stride)), breath = Math.sin(clock * 1.5) * 0.0022 * (1 - pace), calm = job ? 0.35 : 1
      arm.position.set(p[0] + Math.sin(s.stride) * 0.009 * pace * calm, p[1] + breath - step * 0.011 * pace * calm, p[2] + Math.cos(s.stride) * 0.012 * pace * calm)
      leaning += (Math.sin(s.stride - 0.5) * pace - leaning) * soft(10)
      arm.rotation.set(p[3] + snap * 0.05 + Math.sin(s.stride * 2) * 0.014 * pace * calm + breath * 2, p[4] + Math.sin(s.stride) * 0.022 * pace * calm, p[5], 'YXZ')
      right.rotation.y = -open; left.rotation.y = open
      trigger.rotation.x = -0.25 * (1 - clamp(open / 0.5))
      reach(sleeve, w.set(...WRIST).applyEuler(arm.rotation).add(arm.position), 0.3, -0.36, -0.06)

      // the other hand
      if (queued && !job) { queued = false; wave = 0 }
      if (wave < WAVE) wave += dt
      const up = wave < WAVE ? spring(wave / 0.38, 1.6) * ease((WAVE - wave) / 0.3) : 0, hidden = wave < WAVE ? ease(wave / 0.25) * ease((WAVE - wave) / 0.25) : 0
      const heavy = 1 + shown * 0.5
      bag.position.set(-0.262 + Math.sin(s.stride + 0.5) * 0.008 * pace, -0.262 - shown * 0.01 + breath - Math.abs(Math.sin(s.stride + 0.35)) * 0.01 * pace * heavy + drop - hidden * 0.42, -0.6)
      bag.rotation.set(0.2 + Math.cos(s.stride + 0.4) * 0.035 * pace, 0.12, leaning * 0.05 - 0.04 + drop * 0.9, 'YXZ')
      other.scale.z = 1
      if (tipping < TIP_OUT) { // held up and turned over sideways
        tipping += dt
        const k = ease((tipping - 0.2) / 0.4) * ease((TIP_OUT - tipping) / 0.45), shake = k * Math.sin(tipping * 27) * 0.016 * (tipping > POUR && tipping < FALLEN ? 1 : 0)
        bag.position.x += 0.1 * k; bag.position.y += 0.17 * k + shake; bag.position.z -= 0.12 * k; bag.rotation.z -= 1.95 * k; bag.rotation.x -= 0.25 * k; other.scale.z = 1 + k
        shown = was * (1 - clamp((tipping - POUR) / (FALLEN - POUR)))
        if (tipping > FALLEN && spilt) { const f = spilt; spilt = null; f() }
      }
      bag.visible = other.visible = hidden < 0.98
      if (Math.abs(shown - drawn) > 0.004) { drawn = shown; cloak.fill(shown); inside.position.y = mix(-0.2, -0.018, shown); inside.scale.setScalar(mix(0.86, 1.02, shown)) }
      body.scale.set(1 - drop * 1.6, 1 + drop * 2.4, 1 - drop * 1.6)
      puff += dt
      for (const { m, turn, far, r } of puffs) {
        const k = clamp(puff / (0.42 + r * 5)); m.visible = k < 1
        if (!m.visible) continue
        const out = 1 - (1 - k) ** 3; m.position.set(Math.cos(turn) * 0.13 * far * out, 0.01 + out * 0.085 * far, Math.sin(turn) * 0.1 * far * out); m.scale.setScalar(r / 0.4 * spring(puff / 0.12, 2) * (1 - ease((k - 0.35) / 0.65)))
      }
      bag.updateMatrix(); hold.updateMatrix()
      reach(other, w.set(-WRIST[0], WRIST[1], WRIST[2]).applyMatrix4(hold.matrix).applyMatrix4(bag.matrix), -0.36, -0.46 - hidden * 0.4, -0.04)
      greet.visible = waving.visible = up > 0.001
      if (greet.visible) {
        const swing = Math.sin((wave - 0.35) * 11.5) * ease((wave - 0.25) / 0.2) * ease((WAVE - 0.2 - wave) / 0.3)
        greet.position.set(-0.2 - swing * 0.018, mix(-0.62, -0.13, up), -0.52); greet.rotation.set(-0.12, 0.1, 0.1 + swing * 0.3)
        reach(waving, w.copy(greet.position), -0.27 + swing * 0.02, -0.55 + (up - 1) * 0.4, -0.4)
      }

      // in the water the sack hangs on your back; the grabber only comes out to take hold of something
      soak += ((s.swim ? 1 : 0) - soak) * soft(6)
      if (soak > 0.01) {
        const away = soak * (job ? 0 : 1 - clamp(aim) * 0.92)
        arm.position.y -= away * 0.55; sleeve.position.y -= away * 0.55; bag.position.y -= soak * 0.7; other.position.y -= soak * 0.7
      }
      sleeve.visible = arm.visible = soak < 0.9 || !!job || aim > 0.12; if (soak > 0.6) bag.visible = other.visible = false
      for (const { side, hold, l } of strokes) {
        hold.visible = l.visible = soak > 0.05
        if (!hold.visible) continue
        // reach out ahead, sweep round to the side, fold back in under your chin
        const u = ((s.arms ?? 0) % 1 + 1) % 1, push = clamp(s.push ?? 0), out = ease(u / 0.3), sweep = ease((u - 0.3) / 0.38), home = ease((u - 0.68) / 0.32), rest = Math.sin(clock * 1.3 + side) * 0.012, busy = side > 0 && (job || aim > 0.12) ? 1 : 0
        const px = mix(mix(mix(0.11, 0.075, out), 0.46, sweep), 0.11, home), py = mix(mix(mix(-0.3, -0.135, out), -0.2, sweep), -0.3, home), pz = mix(mix(mix(-0.34, -0.66, out), -0.36, sweep), -0.34, home)
        const calm = 1 - push, x = mix(px, 0.33, calm), y = mix(py, -0.27, calm) + rest - (1 - soak) * 0.4 - busy * 0.5, z = mix(pz, -0.5, calm)
        hold.position.set(side * x, y, z)
        const flat = -1.35, open = mix(mix(0, -0.75, sweep), 0, home)
        hold.rotation.set(mix(flat, -1.15, calm), side * mix(open * 0.9, -0.3, calm), side * mix(mix(0.15, -0.9, sweep) * (1 - home) + 0.15 * home, -0.25, calm), 'YXZ')
        reach(l, w.copy(hold.position), side * mix(0.27 + x * 0.35, 0.42, calm), y - 0.3, z + 0.52)
      }

      if (job) {
        const { piece, t, from } = job
        if (piece && t >= SEIZE) {
          if (job.stage === 0) { // take hold of it wherever it was
            job.stage = 1
            group.updateWorldMatrix(true, true)
            if (piece.parent) jaws.attach(piece); else jaws.add(piece)
            box.setFromObject(piece); const was = jaws.getWorldScale(v).x || 1
            job.small = Math.min(1, 0.13 / Math.max(1e-3, ...box.getSize(w).toArray().map((n) => n / was)))
            from.copy(piece.position); job.start = piece.scale.clone()
          }
          const k = job.start!
          if (t < OVER) { const e = ease((t - SEIZE) / (SHUT - SEIZE + 0.07)); piece.position.lerpVectors(from, v.set(0, -0.004, -0.085), e); piece.scale.copy(k).multiplyScalar(mix(1, job.small, e)) }
          else {
            if (job.stage === 1) { job.stage = 2; group.updateWorldMatrix(true, true); bag.attach(piece); from.copy(piece.position); job.start = piece.scale.clone() }
            const e = clamp((t - OVER) / (LAND - OVER)); piece.position.lerpVectors(from, MOUTH, e); piece.position.y = mix(from.y, MOUTH.y, e * e); piece.rotation.x += dt * 5; piece.scale.copy(job.start!).multiplyScalar(mix(1, 0.8, e))
          }
        }
        if (t >= LAND) finish()
      }
    },
    /** Reaches out, closes on the piece, and drops it in the sack. `done` is called as it lands. */
    grab(piece: Object3D | null, done: () => void) {
      finish()
      if (wave < WAVE) wave = Math.max(wave, WAVE - 0.25)
      job = { t: 0, piece, done, size: piece ? piece.scale.clone() : new Vector3(), small: 1, from: new Vector3(), stage: 0 }
    },
    /** Turns the sack over; `done` is called when it has emptied. */
    tip(done: () => void) { finish(); tipping = 0; was = shown; spilt = done },
    /** How much of it has fallen out so far, 0 to 1. */
    get poured() { return tipping < TIP_OUT ? clamp((tipping - POUR) / (FALLEN - POUR)) : 1 },
    /** Stops tipping at once; what was in it is gone. */
    settle() { tipping = TIP_OUT; const f = spilt; spilt = null; f?.() },
    /** Where things fall out of the sack, in the world. */
    mouth(out: Vector3) { bag.updateWorldMatrix(true, false); return bag.localToWorld(out.set(0, -0.03, 0)) },
    get tipping() { return tipping < TIP_OUT },
    wave() { if (wave >= WAVE) queued = true },
  }
  hand.step(0, { pace: 0, stride: 0, aim: 0 })
  return hand
}
