// How animals are shaped and how they move. Bodies are smooth skins drawn over a few rings, and every leg reaches for a spot on the ground.
import { BufferAttribute, BufferGeometry, Color, Vector3 } from 'three'
import { raw } from './plan.ts'

type V4 = [number, number, number, number]
/** x, y, z of the middle, then half the width and half the height. */
export type Ring = [number, number, number, number, number]
type Paint = string | ((up: number, along: number, x: number) => string)
/** What a vertex belongs to. The shader below reads these. */
const STILL = 0, LEG = 1, NECK = 2, TAIL = 3, EAR = 4, WING = 5, FLIPPER = 6, SWIM = 7, PERCH = 8
export type Gait = { stride: number; duty: number; lift: number }

/** One colour on top and another below, meeting at `edge` (-1 is the belly line, 1 is the back). */
export const coat = (top: string, belly: string, edge = -0.35): Paint => (up) => (up > edge ? top : belly)
const c = new Color()

export class Beast {
  private p: number[] = []; private col: number[] = []; private limb: number[] = []; private joint: number[] = []; private gait: number[] = []; private index: number[] = []
  private rand = raw(7)
  private tag: (along: number) => V4 = () => [STILL, 0, 0, 0]
  private j: V4 = [0, 0, 0, 0]; private g: V4 = [0, 0, 0, 0]
  /** The most any leg has to stretch to reach its next step; 1 is not at all. */
  stretch = 1
  /** While feeding: how far the body tips forward, how far back the hips are, and how high the mouth ends up. */
  lean = 0; hips = 0; mouth = 0
  private feeds: { angle: number; most: number; floor: number } | null = null
  private base: [number, number] = [0, 0]; private skull: [number, number] = [0, 0]

  /** A smooth skin over the rings, in order from one end to the other. */
  loft(paint: Paint, rings: Ring[], sides = 10, steps = 3) {
    const at = (t: number): Ring => { // a soft curve through every ring
      const i = Math.min(rings.length - 2, Math.floor(t)), f = t - i, a = rings[Math.max(0, i - 1)], b = rings[i], d = rings[i + 1], e = rings[Math.min(rings.length - 1, i + 2)]
      return b.map((v, k) => { const o = 0.5 * (2 * v + (d[k] - a[k]) * f + (2 * a[k] - 5 * v + 4 * d[k] - e[k]) * f * f + (3 * v - a[k] - 3 * d[k] + e[k]) * f * f * f); return k > 2 ? Math.max(Math.min(v, d[k]) * 0.9, o) : o }) as Ring
    }
    const n = (rings.length - 1) * steps, first = this.p.length / 3, T = new Vector3(), S = new Vector3(), U = new Vector3()
    for (let i = 0; i <= n; i++) {
      const t = i / steps, r = at(t), before = at(Math.max(0, t - 0.05)), after = at(Math.min(rings.length - 1, t + 0.05))
      T.set(after[0] - before[0], after[1] - before[1], after[2] - before[2]).normalize()
      S.set(Math.abs(T.x) > 0.9 ? 0 : 1, 0, Math.abs(T.x) > 0.9 ? -1 : 0).addScaledVector(T, -T.dot(S)).normalize()
      U.crossVectors(T, S)
      for (let k = 0; k < sides; k++) {
        const a = (k / sides) * Math.PI * 2, x = Math.cos(a) * r[3], y = Math.sin(a) * r[4]
        this.p.push(r[0] + S.x * x + U.x * y, r[1] + S.y * x + U.y * y, r[2] + S.z * x + U.z * y)
        c.set(typeof paint === 'string' ? paint : paint(Math.sin(a), i / n, Math.cos(a))).multiplyScalar(0.95 + this.rand() * 0.1)
        this.col.push(c.r, c.g, c.b); this.limb.push(...this.tag(i / n)); this.joint.push(...this.j); this.gait.push(...this.g)
        if (i < n) { const q = first + i * sides, m = (k + 1) % sides; this.index.push(q + k, q + m, q + sides + k, q + m, q + sides + m, q + sides + k) }
      }
    }
    return this
  }
  ball(color: Paint, x: number, y: number, z: number, rx: number, ry = rx, rz = rx, sides = 7) {
    return this.loft(color, [-1, -0.72, 0, 0.72, 1].map((k): Ring => { const s = Math.sqrt(1.0001 - k * k); return [x, y, z + k * rz, rx * s, ry * s] }), sides, 1)
  }
  /** Both sides at once. */
  pair(draw: (side: number) => void) { draw(1); draw(-1); return this }

  still() { this.tag = () => [STILL, 0, 0, 0]; return this }
  /** The neck bends from its base to the head; everything after `head()` turns with the head. */
  neck(base: [number, number], skull: [number, number], nod = 0.04) { this.base = base; this.skull = skull; this.j = [...base, ...skull]; this.g = [0, 0, nod, 0]; this.tag = (t) => [NECK, t, 0, 0]; return this }
  /** Puts its mouth to the ground to feed, with the head tipped by `angle` and the body leaning no more than `most`. */
  feed(angle: number, most: number, floor = 0.012) { this.feeds = { angle, most, floor }; return this }
  /** Finds the least lean, and the neck bend to go with it, that brings the mouth to the ground. */
  private settle() {
    if (!this.feeds) return
    const { angle, most, floor } = this.feeds, [by, bz] = this.base, [sy, sz] = this.skull, tips: [number, number][] = [], L = this.limb
    for (let i = 0; i < L.length; i += 4) if (L[i] === NECK && L[i + 1] === 2) tips.push([this.p[(i / 4) * 3 + 1], this.p[(i / 4) * 3 + 2]])
    const spin = (y: number, z: number, oy: number, oz: number, a: number): [number, number] => { const c = Math.cos(a), s = Math.sin(a); return [oy + (y - oy) * c - (z - oz) * s, oz + (y - oy) * s + (z - oz) * c] }
    const limit = Math.atan2(sy - by, sz - bz) + 1.02 // a neck hangs forward, never back between the legs
    let best = { down: 0, lean: 0, off: Infinity, low: 0 }
    for (let lean = 0; lean <= most + 1e-6 && best.off > 0.012; lean += 0.02) for (let down = 0.1; down < limit; down += 0.02) {
      let low = Infinity
      for (const [y, z] of tips) { const [y1, z1] = spin(y, z, sy, sz, angle - down), [y2, z2] = spin(y1, z1, by, bz, down); low = Math.min(low, y2 - z2 * Math.sin(lean) - lean * this.hips) }
      if (Math.abs(low - floor) < best.off) best = { down, lean, off: Math.abs(low - floor), low }
    }
    this.lean = best.lean; this.mouth = best.low
    for (let i = 0; i < L.length; i += 4) if (L[i] === NECK || L[i] === EAR) { this.gait[i] = best.down; this.gait[i + 1] = best.down - angle }
  }
  head() { this.tag = () => [NECK, 2, 0, 0]; return this }
  ear(side: number) { this.tag = (t) => [EAR, 2, side, t]; return this }
  tail(base: [number, number], sway: number, pace: number, raise = 0) { this.j = [...base, 0, 0]; this.g = [sway, pace, raise, 0]; this.tag = (t) => [TAIL, t, 0, 0]; return this }
  flipper(side: number, x: number, z: number, phase: number, much: number) { this.j = [x * side, z, 0, 0]; this.g = [much, 0, 0, 0]; this.tag = () => [FLIPPER, 1, side, phase]; return this }
  /** A tail that drives the whole body through the water, up and down. */
  swim(from: number, to: number, much: number, pace: number) { this.j = [from, to, 0, 0]; this.g = [much, pace, 0, 0]; this.tag = () => [SWIM, 0, 0, 0]; return this }

  /** A leg from hip to joint to foot. `phase` is when in each stride it lands, and the joint bends towards the side it already leans to. */
  leg(color: Paint, foot: string, x: number, hip: [number, number], knee: [number, number], sole: [number, number], thick: V4, phase: number, gait: Gait, paw: [number, number, number]) {
    const [hy, hz] = hip, [ky, kz] = knee, [fy, fz] = sole, bend = Math.sign((fy - hy) * (kz - hz) - (fz - hz) * (ky - hy)) || 1
    const long = Math.hypot(ky - hy, kz - hz) + Math.hypot(fy - ky, fz - kz), sweep = (gait.stride * gait.duty) / 2
    this.hips = Math.max(this.hips, -hz)
    this.stretch = Math.max(this.stretch, Math.hypot(hy - fy, Math.abs(hz - fz) + sweep) / long)
    this.j = [hy, hz, ky, kz]; this.g = [fz, gait.stride, gait.lift, gait.duty]
    this.tag = (t) => [LEG, Math.min(1, Math.max(0, (t - 0.4) / 0.2)), bend * fy, phase]
    const mid = (a: number, b: number, f: number) => a + (b - a) * f
    this.loft(color, [[x, hy, hz, thick[0], thick[0] * 1.35], [x, mid(hy, ky, 0.55), mid(hz, kz, 0.55), thick[1], thick[1] * 1.2], [x, ky, kz, thick[2] * 1.12, thick[2] * 1.2], [x, mid(ky, fy, 0.5), mid(kz, fz, 0.5), thick[3], thick[3]], [x, fy, fz, thick[3] * 1.15, thick[3] * 1.15]], 7, 2)
    this.tag = () => [LEG, 2, bend * fy, phase]
    this.ball(foot, x, paw[1], fz + paw[2] * 0.35, paw[0], paw[1], paw[2], 6)
    return this.still()
  }
  /** A wing reaching out to one side: broad arm feathers, then long fingers that lag behind. */
  wing(side: number, y: number, z: number, span: number, chord: number, top: string, tip: string) {
    const wrist = span * 0.45
    this.j = [0, wrist, y, 0]; this.g = [0, 0, 0, 0]; this.tag = (t) => [WING, t, side, 0]
    const rings: Ring[] = [[0.02, 0.92, 0.02], [0.2, 1, 0.05], [0.45, 0.88, 0.09], [0.72, 0.56, -0.05], [1, 0.08, -0.34]].map(([s, w, sweep]) => [side * s * span, y, z + sweep * span * 0.5, chord * w * 0.5, chord * 0.05 * (1.15 - s)])
    this.loft((_up, t) => (t > 0.8 ? tip : top), rings, 8, 3)
    return this.still()
  }
  /** Bird legs, tucked away in the air and out on the ground. */
  perch() { this.tag = () => [PERCH, 0, 0, 0]; return this }
  build(scale = 1) {
    this.settle()
    const g = new BufferGeometry(), k = scale, J = this.joint, G = this.gait, L = this.limb
    for (let i = 0; i < L.length; i += 4) { // lengths grow with the animal, angles and timings do not
      const part = L[i]
      if (part === LEG) { L[i + 2] *= k; G[i] *= k; G[i + 1] *= k; G[i + 2] *= k }
      if (part === SWIM) G[i] *= k
      for (let n = 0; n < 4; n++) J[i + n] *= k
    }
    g.setAttribute('position', new BufferAttribute(new Float32Array(this.p.map((v) => v * k)), 3))
    for (const [name, list, n] of [['color', this.col, 3], ['aLimb', L, 4], ['aJoint', J, 4], ['aGait', G, 4]] as const) g.setAttribute(name, new BufferAttribute(new Float32Array(list), n))
    g.setIndex(this.index)
    g.computeVertexNormals(); g.computeBoundingSphere()
    return g
  }
}

/** Where a foot is, ahead of or behind its resting place, and how high. The shader does the same sums; this copy is for the tests. */
export function footAt(turns: number, { stride, duty, lift }: Gait) {
  const u = turns - Math.floor(turns)
  if (u < duty) return { z: stride * duty * (0.5 - u / duty), y: 0 }
  const t = (u - duty) / (1 - duty)
  return { z: stride * duty * (t * t * (3 - 2 * t) - 0.5), y: lift * Math.sin(t * Math.PI) }
}

/** aStep: how far through its strides (in turns), how much it is moving, how far its head is down, and a number of its own. aGoing: hop height, body pitch and which way it looks. aLean: how far the body tips forward to feed, how far it sinks, and how hard the tail whips. */
export const BEAST = /* glsl */ `attribute vec4 aLimb, aJoint, aGait, aStep; attribute vec3 aGoing; attribute vec3 aLean;
vec2 cmul(vec2 a, vec2 b){ return vec2(a.x * b.x - a.y * b.y, a.x * b.y + a.y * b.x); }
vec2 cdiv(vec2 a, vec2 b){ return vec2(dot(a, b), a.y * b.x - a.x * b.y) / max(dot(b, b), 1e-6); }
vec2 turned(vec2 q, vec2 o, float a){ return o + cmul(q - o, vec2(cos(a), sin(a))); }
// the trunk rises, falls and rocks a little; hips go with it and feet do not
vec2 trunk(vec2 q){ return turned(q, vec2(q.x, 0.), aGoing.y * aStep.y + aLean.x) + vec2(aGoing.x * aStep.y - aLean.y, 0.); }
vec3 beast(vec3 p){
  float part = aLimb.x, move = aStep.y, graze = aStep.z, seed = aStep.w * 40., t = uTime, still = 1. - move;
  if (part == 1.) {
    vec2 H = aJoint.xy, K = aJoint.zw, F = vec2(abs(aLimb.z), aGait.x), H2 = trunk(H);
    float duty = aGait.w, u = fract(aStep.x + aLimb.w), sw = max(0., (u - duty) / (1. - duty)), air = sin(sw * 3.14159);
    float z = u < duty ? .5 - u / duty : sw * sw * (3. - 2. * sw) - .5;
    vec2 F2 = F + vec2(aGait.z * air + aGoing.x * step(duty, u), aGait.y * duty * z) * move, D = F2 - H2;
    float a = length(K - H), b = length(F - K), d = length(D), k = max(1., d / ((a + b) * .999)); a *= k; b *= k;
    float at = acos(clamp((a * a + d * d - b * b) / (2. * a * d), -1., 1.)) * sign(aLimb.z);
    vec2 K2 = H2 + cmul(D / d, vec2(cos(at), sin(at))) * a;
    vec2 up = H2 + cmul(p.yz - H, cdiv(K2 - H2, K - H)), low = K2 + cmul(p.yz - K, cdiv(F2 - K2, F - K)), sole = F2 + cmul(p.yz - F, vec2(cos(air * .8 * move), sin(air * .8 * move)));
    p.yz = aLimb.y > 1.5 ? sole : mix(up, low, aLimb.y);
    return p;
  }
  if (part == 7.) { float w = smoothstep(aJoint.x, aJoint.y, p.z); p.y += sin(t * aGait.y + seed - w * 1.3) * aGait.x * w * w; return p; }
  if (part == 6.) { vec2 q = p.xz - aJoint.xy; float a = sin((aStep.x + aLimb.w) * 6.2832) * aGait.x * move * aLimb.z; p.xz = aJoint.xy + cmul(q, vec2(cos(a), sin(a))); p.y += max(0., cos((aStep.x + aLimb.w) * 6.2832)) * abs(q.x) * .25 * move; return p; }
  if (part == 8.) { p.yz = mix(vec2(-.03, -.04), p.yz, graze); p.x *= graze; return p; }
  if (part == 5.) {
    vec3 shut = vec3(aLimb.z * (.058 + .018 * sin(min(1., abs(p.x) / .68) * 3.1416)), aJoint.z + .012 + p.z * .42, .1 - abs(p.x) * .66); // folded back along its sides
    float beat = aStep.x * 6.2832, s = aLimb.z, x = p.x * s, wr = aJoint.y, a1 = (sin(beat) * .62 + .06) * move + .13, a2 = (sin(beat - .9) * .62 - .02) * move - .1;
    float ty = p.y - aJoint.z, inX = min(x, wr), outX = max(0., x - wr);
    p.x = s * (cos(a1) * inX + cos(a1 + a2) * outX); p.y = aJoint.z + ty + sin(a1) * inX + sin(a1 + a2) * outX;
    p = mix(p, shut, graze);
    return p;
  }
  if (part == 2. || part == 4.) {
    float w = min(aLimb.y, 1.), up = max(0., aLimb.y - 1.);
    if (part == 4.) { float flick = pow(max(0., sin(t * .9 + seed + aLimb.z * 1.7)), 24.) * sin(t * 26.) * .35 - .3 * move; p.z += flick * aLimb.w * .12 * length(aJoint.zw - aJoint.xy); }
    float bite = graze * sin(t * 5. + seed) * .05, down = (aGait.x * graze + sin(aStep.x * 12.5664) * aGait.z * move + sin(t * 1.3 + seed) * .025 * still);
    // the head looks about on its own, then the neck carries it
    float look = aGoing.z * (up + w * .25) * (1. - graze); vec2 q = p.xz - vec2(0., aJoint.w); p.xz = vec2(0., aJoint.w) + cmul(q, vec2(cos(look), -sin(look)));
    p.yz = turned(p.yz, aJoint.zw, -(aGait.y * graze + bite) * up);
    p.yz = turned(p.yz, aJoint.xy, down * w * w * (3. - 2. * w));
  }
  if (part == 3.) {
    float w = aLimb.y, a = sin(t * aGait.y * (1. + move) + seed - w * 1.6) * aGait.x * w; vec2 q = p.xz - vec2(0., aJoint.y);
    p.xz = vec2(0., aJoint.y) + cmul(q, vec2(cos(a), sin(a))); p.yz = turned(p.yz, aJoint.xy, (aGait.z * move + sin(t * .7 + seed) * .06 + aLean.z * cos((aStep.x - .3 - w * .28) * 6.2832)) * w); // the tail always arrives a moment after the body
  }
  if (part == 0.) p.x *= 1. + sin(t * 2.2 + seed) * .012;
  p.yz = trunk(p.yz);
  return p;
}
`
