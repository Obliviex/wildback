// People, animals, birds and sea life. Animals come home in groups as the bay heals.
import { type BufferGeometry, Group, InstancedBufferAttribute, InstancedMesh, Matrix4, Vector3, type Quaternion } from 'three'
import { bed, brook, channel, clamp, coast, height, R, rng, shore, stand, toWorld, inland } from './globe.ts'
import { plan } from './plan.ts'
import { healAt, inView, material, shadowMaterial, uniforms } from './heal.ts'
import { BENCHES } from './buildings.ts'
import { blocked, JUNK, LIGHTHOUSE, nearPier, OBSTACLES, PLAZA, type Spot, beachAt, CHURCH, RUIN } from './layout.ts'
import { Beast, type Gait, type Ring } from './beast.ts'
import { makePeople } from './people.ts'
import { TREES } from './plants.ts'
import { ease, roomFor } from './reef.ts'
import { touches } from './pier.ts'
import { ground } from './walk.ts'

export type Species = 'rabbit' | 'cat' | 'gull' | 'songbird' | 'fox' | 'deer' | 'turtle' | 'dolphin' | 'flamingo' | 'whale' | 'squirrel' | 'duck' | 'heron' | 'jellyfish' | 'ray' | 'seal'
/** How many pieces have to be cleared before each animal comes home. */
export const RETURNS: { kind: Species; at: number; name: string }[] = [
  { kind: 'gull', at: 12, name: 'Seagulls' }, { kind: 'rabbit', at: 30, name: 'Rabbits' }, { kind: 'songbird', at: 50, name: 'Songbirds' }, { kind: 'cat', at: 65, name: 'Cats' },
  { kind: 'squirrel', at: 80, name: 'Red squirrels' }, { kind: 'fox', at: 100, name: 'Foxes' }, { kind: 'deer', at: 120, name: 'Deer' }, { kind: 'turtle', at: 135, name: 'Sea turtles' },
  { kind: 'duck', at: 145, name: 'Ducks' }, { kind: 'heron', at: 155, name: 'Herons' }, { kind: 'dolphin', at: 165, name: 'Dolphins' }, { kind: 'flamingo', at: 180, name: 'Flamingos' }, { kind: 'whale', at: 200, name: 'A whale' },
  { kind: 'jellyfish', at: 4, name: 'Jellyfish' }, { kind: 'ray', at: 20, name: 'Rays' }, { kind: 'seal', at: 40, name: 'Seals' },
]

/** Whether an animal lives in this kind of place at all. */
export const livesHere = (kind: Species) => ['dolphin', 'whale', 'jellyfish', 'ray', 'seal', 'turtle'].includes(kind) ? plan.sea : ['duck', 'heron', 'flamingo'].includes(kind) ? plan.wet : true
/** The little ones, some pieces after their parents: how many, how big next to a grown-up, and how many share a mother. */
export const BABIES: Partial<Record<Species, { at: number; name: string; one: string; n: number; each: number; size: number }>> = {
  rabbit: { at: 42, name: 'Baby rabbits', one: 'baby rabbit', n: 8, each: 2, size: 0.52 }, cat: { at: 78, name: 'Kittens', one: 'kitten', n: 5, each: 3, size: 0.48 }, fox: { at: 112, name: 'Fox cubs', one: 'fox cub', n: 5, each: 3, size: 0.52 },
  deer: { at: 132, name: 'Fawns', one: 'fawn', n: 4, each: 1, size: 0.55 }, turtle: { at: 148, name: 'Turtle hatchlings', one: 'turtle hatchling', n: 9, each: 5, size: 0.24 }, duck: { at: 158, name: 'Ducklings', one: 'duckling', n: 10, each: 5, size: 0.45 },
}
/** Turns a grown-up's body into a young one's: a bigger head, and a softer coat. */
function younger(g: BufferGeometry, kind: Species) {
  const p = g.attributes.position, limb = g.attributes.aLimb, joint = g.attributes.aJoint, col = g.attributes.color, grow = kind === 'turtle' ? 1.35 : 1.28
  for (let i = 0; i < p.count; i++) {
    const part = limb.getX(i)
    if ((part === 2 || part === 4) && limb.getY(i) > 1) { const k = 1 + (grow - 1) * Math.min(1, limb.getY(i) - 1), y = joint.getZ(i), z = joint.getW(i); p.setXYZ(i, p.getX(i) * k, y + (p.getY(i) - y) * k, z + (p.getZ(i) - z) * k) }
    const c = [col.getX(i), col.getY(i), col.getZ(i)], light = Math.max(...c)
    if (kind === 'duck') { if (light > 0.09 && !(c[0] > 0.5 && c[1] < 0.42 && c[2] < 0.15)) { const k = 0.8 + 0.2 * Math.min(1, light * 1.6); col.setXYZ(i, 0.92 * k, 0.66 * k, 0.12 * k) } }
    else if (light > 0.05) col.setXYZ(i, c[0] + (0.82 - c[0]) * 0.1, c[1] + (0.7 - c[1]) * 0.1, c[2] + (0.55 - c[2]) * 0.1)
  }
  return g
}

const eyes = (b: Beast, x: number, y: number, z: number, r: number, color = '#241c20') => b.pair((s) => { b.ball(color, x * s, y, z, r * 0.7, r, r, 6); b.ball('#fff8ee', x * s + s * r * 0.45, y + r * 0.45, z + r * 0.4, r * 0.26, r * 0.26, r * 0.26, 4) })
/** An ear like a folded leaf, from its root to its tip. */
const ears = (b: Beast, out: string, inside: string, x: number, y: number, z: number, dx: number, dy: number, dz: number, wide: number) => b.pair((s) => { b.ear(s); const at = (t: number, w: number): Ring => [s * (x + dx * t), y + dy * t, z + dz * t, wide * w, wide * w * 0.32]; b.loft((up) => (up > 0.3 ? inside : out), [at(0, 0.55), at(0.35, 1), at(0.7, 0.72), at(1, 0.06)], 8, 2) }).head()
const WALK = (stride: number, lift: number): Gait => ({ stride, duty: 0.63, lift }), TROT = (stride: number, lift: number): Gait => ({ stride, duty: 0.48, lift }), BOUND = (stride: number, lift: number): Gait => ({ stride, duty: 0.34, lift })
/** When each foot lands, in turns: hind left, front left, hind right, front right. */
const FOUR = [0, 0.75, 0.5, 0.25], PAIRS = [0, 0.5, 0.5, 0], LEAP = [0, 0.45, 0.06, 0.52]

export const models: Record<Species, () => Beast> = {
  deer() {
    const b = new Beast(), a = '#a8683f', d = '#7d4a30', w = '#efdcc0', k = '#3a2a26', g = WALK(0.8, 0.13)
    const fur = (up: number, t: number) => (up < -0.72 ? w : t < 0.13 && Math.abs(up) < 0.75 ? w : up > 0.86 ? d : a)
    b.loft(fur, [[0, 0.8, -0.49, 0.03, 0.05], [0, 0.8, -0.45, 0.1, 0.125], [0, 0.795, -0.34, 0.148, 0.168], [0, 0.775, -0.12, 0.142, 0.158], [0, 0.755, 0.1, 0.15, 0.18], [0, 0.775, 0.28, 0.13, 0.18], [0, 0.82, 0.4, 0.085, 0.13], [0, 0.85, 0.45, 0.04, 0.07]], 14)
    b.feed(1.1, 0.5).neck([0.84, 0.34], [1.27, 0.55])
    b.loft((up) => (up < -0.8 ? w : a), [[0, 0.8, 0.3, 0.09, 0.15], [0, 0.93, 0.4, 0.078, 0.12], [0, 1.09, 0.49, 0.058, 0.083], [0, 1.24, 0.545, 0.052, 0.066]], 11)
    b.head().loft((up, t) => (t > 0.86 ? k : up < -0.45 && t > 0.35 ? w : up > 0.75 ? d : a), [[0, 1.27, 0.49, 0.03, 0.035], [0, 1.28, 0.535, 0.062, 0.066], [0, 1.268, 0.61, 0.06, 0.06], [0, 1.243, 0.69, 0.038, 0.041], [0, 1.226, 0.765, 0.034, 0.033], [0, 1.222, 0.8, 0.016, 0.018]], 11)
    eyes(b, 0.054, 1.287, 0.612, 0.015); ears(b, a, '#d9b797', 0.045, 1.315, 0.515, 0.14, 0.075, -0.05, 0.043)
    b.pair((s) => { b.loft('#8a6b52', [[s * 0.03, 1.33, 0.54, 0.014, 0.014], [s * 0.06, 1.42, 0.5, 0.011, 0.011], [s * 0.12, 1.52, 0.47, 0.009, 0.009], [s * 0.13, 1.63, 0.52, 0.003, 0.003]], 5, 2).loft('#8a6b52', [[s * 0.065, 1.42, 0.5, 0.009, 0.009], [s * 0.075, 1.48, 0.58, 0.003, 0.003]], 5, 2).loft('#8a6b52', [[s * 0.12, 1.52, 0.47, 0.008, 0.008], [s * 0.16, 1.58, 0.41, 0.003, 0.003]], 5, 2) })
    b.tail([0.88, -0.47], 0.35, 1.7, 0.2).loft((up) => (up > 0.2 ? d : w), [[0, 0.88, -0.46, 0.028, 0.025], [0, 0.82, -0.53, 0.034, 0.026], [0, 0.74, -0.55, 0.01, 0.012]], 7, 2)
    b.pair((s) => {
      b.leg((_u, t) => (t > 0.92 ? d : a), k, s * 0.082, [0.8, -0.32], [0.38, -0.44], [0.05, -0.35], [0.085, 0.056, 0.027, 0.019], FOUR[s > 0 ? 0 : 2], g, [0.026, 0.03, 0.042])
      b.leg((_u, t) => (t > 0.92 ? d : a), k, s * 0.078, [0.78, 0.3], [0.4, 0.335], [0.05, 0.3], [0.066, 0.042, 0.025, 0.018], FOUR[s > 0 ? 1 : 3], g, [0.025, 0.03, 0.04])
    })
    return b
  },
  fox() { // drawn with the shoulder at 1, then scaled
    const b = new Beast(), a = '#c8602c', d = '#9c4321', w = '#f6e9d8', k = '#33262a', g = TROT(1.7, 0.3)
    b.loft((up) => (up < -0.6 ? w : up > 0.85 ? d : a), [[0, 0.86, -0.86, 0.04, 0.05], [0, 0.86, -0.78, 0.15, 0.17], [0, 0.85, -0.55, 0.2, 0.225], [0, 0.82, -0.15, 0.185, 0.2], [0, 0.79, 0.25, 0.205, 0.245], [0, 0.82, 0.5, 0.17, 0.23], [0, 0.88, 0.66, 0.08, 0.12]], 13)
    b.feed(1, 0.5).neck([0.86, 0.45], [1.18, 0.82], 0.03)
    b.loft((up) => (up < 0 ? w : a), [[0, 0.86, 0.42, 0.17, 0.21], [0, 1.0, 0.62, 0.165, 0.18], [0, 1.14, 0.78, 0.14, 0.15]], 11)
    b.head().loft((up, t) => (t > 0.93 ? k : up < -0.1 && t > 0.3 ? w : a), [[0, 1.18, 0.7, 0.08, 0.08], [0, 1.2, 0.79, 0.172, 0.145], [0, 1.17, 0.94, 0.15, 0.12], [0, 1.12, 1.07, 0.07, 0.065], [0, 1.1, 1.22, 0.045, 0.043], [0, 1.1, 1.29, 0.02, 0.022]], 12)
    eyes(b, 0.098, 1.215, 1.0, 0.026); ears(b, k, w, 0.095, 1.27, 0.8, 0.055, 0.25, -0.02, 0.078)
    b.tail([0.9, -0.8], 0.28, 1.6, 0.35).loft((_u, t) => (t > 0.78 ? w : t > 0.66 ? d : a), [[0, 0.9, -0.78, 0.06, 0.06], [0, 0.8, -1.0, 0.1, 0.1], [0, 0.62, -1.28, 0.155, 0.15], [0, 0.5, -1.58, 0.14, 0.135], [0, 0.48, -1.86, 0.02, 0.02]], 10)
    b.pair((s) => {
      b.leg((_u, t) => (t > 0.5 ? k : a), k, s * 0.115, [0.88, -0.56], [0.42, -0.79], [0.07, -0.63], [0.15, 0.1, 0.05, 0.038], PAIRS[s > 0 ? 0 : 2], g, [0.05, 0.045, 0.085])
      b.leg((_u, t) => (t > 0.45 ? k : a), k, s * 0.115, [0.84, 0.4], [0.46, 0.27], [0.07, 0.38], [0.115, 0.07, 0.045, 0.037], PAIRS[s > 0 ? 1 : 3], g, [0.05, 0.045, 0.085])
    })
    return b
  },
  cat() {
    const b = new Beast(), a = '#d98a43', d = '#a85c28', w = '#f8ecd9', k = '#d98d86', g = WALK(1.15, 0.2)
    const tabby = (up: number, t: number) => (up < -0.55 ? w : up > -0.2 && Math.sin(t * 46) > 0.45 ? d : a)
    b.loft(tabby, [[0, 0.84, -0.88, 0.04, 0.05], [0, 0.85, -0.8, 0.16, 0.18], [0, 0.85, -0.55, 0.205, 0.235], [0, 0.8, -0.1, 0.195, 0.22], [0, 0.81, 0.35, 0.18, 0.225], [0, 0.86, 0.55, 0.14, 0.18], [0, 0.92, 0.66, 0.07, 0.1]], 13, 5)
    b.feed(0.95, 0.5).neck([0.88, 0.45], [1.18, 0.76], 0.02)
    b.loft((up) => (up < -0.1 ? w : a), [[0, 0.88, 0.42, 0.14, 0.18], [0, 1.02, 0.6, 0.13, 0.15], [0, 1.15, 0.7, 0.13, 0.135]], 10)
    b.head().loft((up, t) => (up < -0.05 && t > 0.45 ? w : up > 0.5 && Math.sin(t * 40) > 0.3 ? d : a), [[0, 1.2, 0.6, 0.08, 0.08], [0, 1.22, 0.69, 0.185, 0.168], [0, 1.2, 0.82, 0.178, 0.158], [0, 1.16, 0.92, 0.1, 0.09], [0, 1.145, 0.975, 0.06, 0.05], [0, 1.15, 1.0, 0.02, 0.02]], 12)
    b.ball(k, 0, 1.17, 0.995, 0.022, 0.018, 0.018, 5); eyes(b, 0.088, 1.235, 0.905, 0.03, '#3a4a2c'); ears(b, a, '#efc3ae', 0.105, 1.31, 0.72, 0.05, 0.17, 0, 0.075)
    b.tail([0.93, -0.84], 0.4, 1.3, -0.1).loft((_u, t) => (Math.sin(t * 40) > 0.3 ? d : a), [[0, 0.92, -0.82, 0.06, 0.06], [0, 0.97, -1.04, 0.05, 0.05], [0, 1.18, -1.24, 0.047, 0.047], [0, 1.45, -1.28, 0.045, 0.045], [0, 1.6, -1.2, 0.02, 0.02]], 8, 5)
    b.pair((s) => {
      b.leg((_u, t) => (t > 0.86 ? w : a), w, s * 0.11, [0.86, -0.58], [0.4, -0.83], [0.07, -0.66], [0.155, 0.105, 0.055, 0.044], FOUR[s > 0 ? 0 : 2], g, [0.055, 0.048, 0.08])
      b.leg((_u, t) => (t > 0.86 ? w : a), w, s * 0.105, [0.86, 0.36], [0.46, 0.21], [0.07, 0.34], [0.115, 0.075, 0.052, 0.044], FOUR[s > 0 ? 1 : 3], g, [0.055, 0.048, 0.08])
    })
    return b
  },
  rabbit() {
    const b = new Beast(), a = '#9c7a58', d = '#7c5d43', w = '#f3e8d8', g = BOUND(1.8, 0.3)
    b.loft((up) => (up < -0.6 ? w : up > 0.7 ? d : a), [[0, 0.5, -0.98, 0.05, 0.06], [0, 0.56, -0.88, 0.24, 0.27], [0, 0.66, -0.55, 0.36, 0.4], [0, 0.66, -0.12, 0.34, 0.38], [0, 0.62, 0.28, 0.27, 0.32], [0, 0.68, 0.5, 0.17, 0.22], [0, 0.74, 0.6, 0.08, 0.1]], 13)
    b.feed(0.8, 0.5).neck([0.7, 0.38], [0.98, 0.62], 0.02)
    b.loft((up) => (up < -0.3 ? w : a), [[0, 0.72, 0.34, 0.22, 0.25], [0, 0.86, 0.5, 0.18, 0.19], [0, 0.96, 0.58, 0.16, 0.16]], 10)
    b.head().loft((up, t) => (up < -0.45 ? w : up > 0.8 ? d : t > 0.93 ? '#c98c84' : a), [[0, 1.0, 0.44, 0.09, 0.1], [0, 1.03, 0.55, 0.185, 0.19], [0, 1.0, 0.72, 0.175, 0.175], [0, 0.95, 0.88, 0.115, 0.115], [0, 0.93, 0.98, 0.04, 0.045]], 11)
    eyes(b, 0.155, 1.05, 0.72, 0.038); ears(b, a, '#d9a898', 0.065, 1.16, 0.52, 0.07, 0.56, -0.16, 0.085)
    b.tail([0.68, -0.95], 0.2, 2.6).ball(w, 0, 0.68, -1.0, 0.13, 0.14, 0.12)
    b.pair((s) => {
      b.leg(a, w, s * 0.24, [0.62, -0.5], [0.3, -0.78], [0.08, -0.42], [0.26, 0.17, 0.085, 0.07], LEAP[s > 0 ? 0 : 2], g, [0.075, 0.07, 0.22])
      b.leg(a, w, s * 0.13, [0.62, 0.3], [0.33, 0.2], [0.07, 0.4], [0.13, 0.085, 0.06, 0.05], LEAP[s > 0 ? 1 : 3], g, [0.06, 0.055, 0.1])
    })
    return b
  },
  squirrel() {
    const b = new Beast(), a = '#b34a28', w = '#f3e4d2', g = BOUND(1.9, 0.35)
    b.loft((up) => (up < -0.55 ? w : a), [[0, 0.55, -0.95, 0.05, 0.06], [0, 0.6, -0.82, 0.2, 0.22], [0, 0.66, -0.48, 0.27, 0.29], [0, 0.62, -0.05, 0.23, 0.25], [0, 0.66, 0.32, 0.19, 0.22], [0, 0.74, 0.5, 0.1, 0.12]], 11)
    b.feed(0.8, 0.5).neck([0.7, 0.35], [0.94, 0.62], 0.02)
    b.loft((up) => (up < -0.2 ? w : a), [[0, 0.72, 0.32, 0.17, 0.19], [0, 0.9, 0.54, 0.14, 0.15]], 9)
    b.head().loft((up, t) => (up < -0.4 ? w : t > 0.92 ? '#33262a' : a), [[0, 0.96, 0.46, 0.07, 0.07], [0, 0.98, 0.58, 0.165, 0.16], [0, 0.95, 0.74, 0.15, 0.14], [0, 0.9, 0.88, 0.08, 0.08], [0, 0.89, 0.96, 0.03, 0.03]], 10)
    eyes(b, 0.13, 1.0, 0.72, 0.036); ears(b, a, '#d98a68', 0.09, 1.08, 0.56, 0.035, 0.24, -0.02, 0.055)
    b.tail([0.62, -0.88], 0.14, 2.2, 0.3).loft((up) => (up < -0.4 ? '#8f3519' : a), [[0, 0.6, -0.86, 0.08, 0.08], [0, 0.66, -1.15, 0.17, 0.15], [0, 1.0, -1.4, 0.24, 0.2], [0, 1.45, -1.36, 0.26, 0.21], [0, 1.72, -1.52, 0.17, 0.15], [0, 1.7, -1.72, 0.03, 0.03]], 10)
    b.pair((s) => {
      b.leg(a, a, s * 0.19, [0.62, -0.45], [0.3, -0.72], [0.07, -0.4], [0.2, 0.13, 0.065, 0.055], LEAP[s > 0 ? 0 : 2], g, [0.06, 0.055, 0.17])
      b.leg(a, a, s * 0.12, [0.62, 0.26], [0.33, 0.14], [0.06, 0.34], [0.1, 0.065, 0.05, 0.042], LEAP[s > 0 ? 1 : 3], g, [0.05, 0.045, 0.09])
    })
    return b
  },
  turtle() {
    const b = new Beast(), a = '#6f7f52', d = '#4c5a3c', shell = '#5b4a34', rim = '#8a7450', w = '#d9cfa0'
    b.loft((up, t, x) => (up < 0 ? w : Math.sin(t * 19) > 0.82 || Math.abs(Math.abs(x) - 0.55) < 0.09 ? rim : shell), [[0, 0.13, -0.46, 0.04, 0.03], [0, 0.15, -0.38, 0.17, 0.09], [0, 0.17, -0.1, 0.29, 0.16], [0, 0.17, 0.14, 0.29, 0.15], [0, 0.15, 0.32, 0.17, 0.08], [0, 0.14, 0.38, 0.05, 0.03]], 18, 5)
    b.neck([0.13, 0.3], [0.17, 0.44], 0).loft(a, [[0, 0.13, 0.28, 0.07, 0.055], [0, 0.16, 0.42, 0.055, 0.05]], 8)
    b.head().loft((up) => (up > 0.2 ? d : a), [[0, 0.17, 0.38, 0.03, 0.03], [0, 0.18, 0.44, 0.066, 0.058], [0, 0.17, 0.52, 0.054, 0.048], [0, 0.16, 0.57, 0.014, 0.016]], 9)
    eyes(b, 0.05, 0.19, 0.5, 0.012)
    b.pair((s) => {
      b.flipper(s, 0.2, 0.26, s > 0 ? 0 : 0.5, 0.55).loft((up) => (up > 0 ? d : a), [[s * 0.16, 0.1, 0.26, 0.09, 0.03], [s * 0.34, 0.07, 0.24, 0.075, 0.02], [s * 0.5, 0.04, 0.08, 0.05, 0.014], [s * 0.58, 0.03, -0.06, 0.008, 0.006]], 8, 2)
      b.flipper(s, 0.16, -0.3, s > 0 ? 0.5 : 0, 0.4).loft(a, [[s * 0.12, 0.09, -0.3, 0.06, 0.025], [s * 0.24, 0.05, -0.4, 0.055, 0.016], [s * 0.3, 0.03, -0.48, 0.012, 0.008]], 8, 2)
    }).still()
    return b
  },
  flamingo() {
    const b = new Beast(), a = '#ee8f94', p = '#f7bfba', d = '#d0606c', k = '#2c2628', g = WALK(0.42, 0.13)
    b.loft((up, t) => (t < 0.18 ? k : up > 0.2 ? p : a), [[0, 0.72, -0.32, 0.015, 0.015], [0, 0.74, -0.22, 0.06, 0.055], [0, 0.76, -0.06, 0.105, 0.115], [0, 0.755, 0.08, 0.1, 0.115], [0, 0.77, 0.17, 0.05, 0.065], [0, 0.78, 0.2, 0.025, 0.035]], 12)
    b.pair((s) => b.loft((_u, t) => (t < 0.35 ? d : p), [[s * 0.05, 0.75, -0.26, 0.01, 0.02], [s * 0.088, 0.775, -0.1, 0.02, 0.075], [s * 0.09, 0.775, 0.04, 0.018, 0.07], [s * 0.06, 0.78, 0.13, 0.008, 0.02]], 8, 2))
    b.feed(1.3, 0.8).neck([0.78, 0.17], [1.28, 0.22], 0.03).loft(a, [[0, 0.77, 0.14, 0.045, 0.055], [0, 0.82, 0.24, 0.031, 0.034], [0, 0.93, 0.28, 0.026, 0.028], [0, 1.05, 0.2, 0.024, 0.026], [0, 1.17, 0.13, 0.024, 0.025], [0, 1.27, 0.17, 0.026, 0.028]], 8)
    b.head().loft((_u, t) => (t > 0.72 ? k : t > 0.48 ? '#f4d9cf' : a), [[0, 1.28, 0.15, 0.02, 0.02], [0, 1.29, 0.19, 0.037, 0.038], [0, 1.28, 0.24, 0.032, 0.033], [0, 1.262, 0.29, 0.02, 0.022], [0, 1.23, 0.325, 0.017, 0.018], [0, 1.185, 0.335, 0.006, 0.006]], 8)
    eyes(b, 0.032, 1.298, 0.215, 0.009, '#d8b23a')
    b.pair((s) => b.leg(d, d, s * 0.04, [0.71, 0.0], [0.38, -0.035], [0.03, 0.02], [0.03, 0.015, 0.015, 0.0095], s > 0 ? 0 : 0.5, g, [0.036, 0.008, 0.045]))
    return b
  },
  heron() {
    const b = new Beast(), a = '#8795a8', d = '#4b5568', w = '#eceef0', k = '#262c3a', y = '#b98f3e', g = WALK(0.4, 0.12)
    b.loft((up) => (up < -0.4 ? w : a), [[0, 0.58, -0.33, 0.012, 0.012], [0, 0.6, -0.22, 0.05, 0.045], [0, 0.63, -0.05, 0.085, 0.095], [0, 0.65, 0.08, 0.08, 0.1], [0, 0.68, 0.17, 0.035, 0.05]], 11)
    b.pair((s) => b.loft((_u, t) => (t < 0.45 ? d : a), [[s * 0.03, 0.59, -0.31, 0.008, 0.02], [s * 0.074, 0.65, -0.12, 0.016, 0.06], [s * 0.07, 0.67, 0.06, 0.014, 0.05], [s * 0.04, 0.68, 0.13, 0.006, 0.015]], 8, 2))
    b.feed(1.2, 0.8).neck([0.67, 0.14], [1.08, 0.2], 0.05).loft((up) => (up < -0.75 ? k : w), [[0, 0.66, 0.12, 0.04, 0.05], [0, 0.74, 0.22, 0.026, 0.03], [0, 0.85, 0.22, 0.021, 0.024], [0, 0.96, 0.12, 0.02, 0.022], [0, 1.07, 0.15, 0.022, 0.024]], 8)
    b.head().loft((up, t) => (t > 0.45 ? y : up > 0.35 ? k : w), [[0, 1.085, 0.12, 0.014, 0.014], [0, 1.09, 0.17, 0.029, 0.03], [0, 1.085, 0.22, 0.022, 0.022], [0, 1.08, 0.3, 0.011, 0.012], [0, 1.07, 0.42, 0.003, 0.003]], 8).loft(k, [[0, 1.105, 0.15, 0.008, 0.006], [0, 1.09, 0.06, 0.005, 0.004], [0, 1.05, -0.02, 0.002, 0.002]], 5, 2)
    eyes(b, 0.022, 1.097, 0.205, 0.008, '#c9a227')
    b.pair((s) => b.leg(y, y, s * 0.035, [0.59, 0], [0.32, -0.03], [0.025, 0.02], [0.028, 0.014, 0.013, 0.008], s > 0 ? 0 : 0.5, g, [0.028, 0.007, 0.05]))
    return b
  },
  duck() {
    const b = new Beast(), a = '#8b7a68', d = '#4f3b30', w = '#d9d2c6', h = '#2f5b45', k = '#26262a'
    b.loft((up, t) => (t < 0.14 ? k : t > 0.82 ? d : up < 0 ? w : a), [[0, 0.1, -0.29, 0.02, 0.012], [0, 0.085, -0.22, 0.065, 0.04], [0, 0.07, -0.08, 0.115, 0.085], [0, 0.065, 0.08, 0.11, 0.09], [0, 0.085, 0.18, 0.06, 0.065], [0, 0.1, 0.21, 0.025, 0.03]], 12)
    b.pair((s) => b.loft((_u, t) => (t > 0.3 && t < 0.42 ? '#3f6f9c' : a), [[s * 0.045, 0.125, -0.25, 0.01, 0.012], [s * 0.098, 0.1, -0.08, 0.018, 0.05], [s * 0.095, 0.1, 0.06, 0.016, 0.045], [s * 0.06, 0.1, 0.13, 0.006, 0.012]], 8, 2))
    b.feed(0.95, 0, -0.01).neck([0.12, 0.15], [0.27, 0.19], 0.05).loft((_u, t) => (t > 0.25 && t < 0.45 ? '#f4f1ea' : t < 0.25 ? d : h), [[0, 0.1, 0.14, 0.05, 0.055], [0, 0.18, 0.18, 0.034, 0.038], [0, 0.26, 0.18, 0.036, 0.038]], 9)
    b.head().loft((_u, t) => (t > 0.52 ? '#c9a23c' : h), [[0, 0.275, 0.125, 0.02, 0.02], [0, 0.285, 0.17, 0.045, 0.045], [0, 0.28, 0.22, 0.036, 0.036], [0, 0.262, 0.26, 0.022, 0.014], [0, 0.257, 0.32, 0.024, 0.008], [0, 0.257, 0.335, 0.008, 0.004]], 9)
    return eyes(b, 0.038, 0.296, 0.202, 0.009)
  },
  gull() {
    const b = new Beast(), w = '#f6f6f2'
    b.loft(w, [[0, 0, -0.36, 0.06, 0.008], [0, 0, -0.24, 0.04, 0.03], [0, 0, -0.06, 0.075, 0.075], [0, 0.005, 0.1, 0.07, 0.07], [0, 0.025, 0.2, 0.05, 0.05], [0, 0.03, 0.26, 0.042, 0.042], [0, 0.022, 0.3, 0.022, 0.02]], 11).loft('#dba23a', [[0, 0.022, 0.29, 0.016, 0.016], [0, 0.016, 0.34, 0.011, 0.012], [0, 0.006, 0.365, 0.003, 0.004]], 6, 2)
    eyes(b, 0.036, 0.042, 0.265, 0.008)
    b.pair((s) => b.wing(s, 0.03, 0.03, 0.68, 0.2, '#b4bfc6', '#33363c'))
    b.pair((s) => { b.perch().loft('#d98f35', [[s * 0.032, -0.04, 0, 0.008, 0.008], [s * 0.034, -0.21, 0.01, 0.006, 0.006]], 5, 1).loft('#d98f35', [[s * 0.034, -0.212, -0.01, 0.01, 0.006], [s * 0.036, -0.212, 0.06, 0.026, 0.005]], 5, 1).still() })
    return b
  },
  songbird() {
    const b = new Beast(), a = '#3f7fae', o = '#c98a4e'
    b.loft((up, t) => (t < 0.35 ? '#2b5f88' : up < -0.1 ? o : a), [[0, 0, -0.17, 0.02, 0.005], [0, 0, -0.1, 0.018, 0.012], [0, 0, -0.03, 0.036, 0.038], [0, 0.005, 0.04, 0.038, 0.04], [0, 0.02, 0.085, 0.031, 0.032], [0, 0.02, 0.115, 0.014, 0.014]], 9).loft('#33302f', [[0, 0.018, 0.11, 0.007, 0.007], [0, 0.014, 0.14, 0.002, 0.002]], 5, 1)
    eyes(b, 0.026, 0.028, 0.092, 0.006)
    b.pair((s) => b.wing(s, 0.015, 0.02, 0.19, 0.085, '#2f6b96', '#24405a'))
    return b
  },
  dolphin() {
    const b = new Beast().swim(0.5, -1.2, 0.2, 5), a = '#5f7f94', d = '#46616f', w = '#dbe4e4'
    b.loft((up) => (up < -0.45 ? w : up > 0.55 ? d : a), [[0, 0.02, -1.12, 0.03, 0.04], [0, 0.01, -0.9, 0.055, 0.09], [0, 0, -0.5, 0.15, 0.17], [0, 0, 0, 0.225, 0.235], [0, 0, 0.45, 0.205, 0.215], [0, 0.0, 0.75, 0.145, 0.15], [0, -0.02, 0.88, 0.085, 0.08], [0, -0.045, 0.97, 0.045, 0.035], [0, -0.05, 1.1, 0.032, 0.022], [0, -0.05, 1.14, 0.01, 0.008]], 14)
    b.loft(d, [[0, 0.17, 0.02, 0.022, 0.13], [0, 0.32, -0.1, 0.014, 0.08], [0, 0.42, -0.22, 0.004, 0.02]], 8, 2)
    b.pair((s) => { b.loft(d, [[s * 0.02, 0.02, -1.08, 0.09, 0.02], [s * 0.16, 0.02, -1.15, 0.065, 0.014], [s * 0.33, 0.02, -1.26, 0.012, 0.005]], 8, 2); b.loft(d, [[s * 0.15, -0.1, 0.42, 0.085, 0.022], [s * 0.3, -0.2, 0.32, 0.055, 0.014], [s * 0.4, -0.26, 0.2, 0.01, 0.005]], 8, 2) })
    return eyes(b, 0.135, 0.02, 0.78, 0.018)
  },
  whale() {
    const b = new Beast().swim(1.5, -5.2, 0.75, 0.9), a = '#3d5566', d = '#2f4351', w = '#c9d2d0'
    b.loft((up, _t, x) => (up < -0.25 ? (Math.sin(x * 34) > 0.5 ? '#8fa0a4' : w) : up > 0.6 ? d : a), [[0, 0.1, -5, 0.14, 0.2], [0, 0.08, -4, 0.35, 0.45], [0, 0, -2.2, 0.95, 0.95], [0, -0.05, 0, 1.45, 1.35], [0, -0.1, 2, 1.45, 1.3], [0, -0.05, 3.6, 1.05, 0.85], [0, 0.05, 4.6, 0.6, 0.42], [0, 0.08, 5, 0.12, 0.1]], 26, 4)
    b.loft(d, [[0, 0.75, -2.0, 0.09, 0.42], [0, 1.15, -2.35, 0.04, 0.2], [0, 1.3, -2.55, 0.01, 0.03]], 8, 2)
    b.pair((s) => { b.loft(d, [[s * 0.05, 0.1, -4.9, 0.4, 0.09], [s * 0.8, 0.1, -5.25, 0.34, 0.06], [s * 1.6, 0.1, -5.75, 0.05, 0.02]], 9, 3); b.loft((up) => (up > 0 ? d : w), [[s * 1.2, -0.5, 2.1, 0.42, 0.12], [s * 2.1, -0.95, 1.5, 0.36, 0.08], [s * 2.9, -1.25, 0.7, 0.24, 0.05], [s * 3.3, -1.35, 0.2, 0.05, 0.02]], 9, 3) })
    return eyes(b, 1.02, -0.2, 3.65, 0.07)
  },
  jellyfish() { // a round golden dome in a wide pale brim, with short purple-tipped arms
    const b = new Beast(), w = '#e9e2cf', y = '#f0a531', p = '#8f63d6'
    b.loft((_u, t) => (t > 0.62 ? y : t > 0.45 ? '#f3c873' : w), [[0, 0.0, 0, 0.3, 0.3], [0, 0.015, 0, 0.36, 0.36], [0, 0.06, 0, 0.33, 0.33], [0, 0.085, 0, 0.21, 0.21], [0, 0.15, 0, 0.17, 0.17], [0, 0.2, 0, 0.1, 0.1], [0, 0.215, 0, 0.01, 0.01]], 22, 2)
    b.loft('#d8cdb8', [[0, 0.02, 0, 0.29, 0.29], [0, -0.03, 0, 0.16, 0.16], [0, -0.09, 0, 0.12, 0.12], [0, -0.13, 0, 0.02, 0.02]], 14, 1)
    for (let i = 0; i < 17; i++) { const a = i * 2.4, o = 0.05 + 0.2 * Math.sqrt(i / 17), x = Math.cos(a) * o, z = Math.sin(a) * o, l = 0.16 + (i % 5) * 0.045; b.tail([-0.02, z], 0.7, 1.5 + (i % 3) * 0.3).loft((_u, t) => (t > 0.72 ? p : '#e7d8ea'), [[x, -0.03, z, 0.018, 0.018], [x * 1.1, -0.03 - l * 0.5, z * 1.1, 0.013, 0.013], [x * 1.18, -0.03 - l, z * 1.18, 0.02, 0.02], [x * 1.18, -0.05 - l, z * 1.18, 0.004, 0.004]], 5, 1) }
    return b.still()
  },
  ray() {
    const b = new Beast(), a = '#54708c', d = '#3d566f', w = '#e9efe9'
    b.loft((up, t, x) => (up < -0.1 ? w : Math.sin(t * 40) * Math.sin(x * 9) > 0.72 ? '#a9d3e6' : a), [[0, 0, -0.62, 0.05, 0.03], [0, 0.005, -0.4, 0.22, 0.07], [0, 0.01, -0.05, 0.36, 0.1], [0, 0.01, 0.3, 0.32, 0.09], [0, 0.005, 0.55, 0.17, 0.055], [0, 0, 0.68, 0.03, 0.02]], 18)
    b.pair((s) => { b.wing(s, 0, -0.02, 1.05, 1.0, a, d); b.wing(s, -0.022, -0.02, 1.0, 0.94, w, '#c9d6d6') })
    b.tail([0.01, -0.55], 0.24, 1.3).loft(d, [[0, 0.01, -0.55, 0.045, 0.03], [0, 0.015, -1.0, 0.022, 0.018], [0, 0.02, -1.6, 0.012, 0.01], [0, 0.02, -2.1, 0.004, 0.004]], 7)
    return eyes(b.still(), 0.17, 0.085, 0.4, 0.028)
  },
  seal() { // round, spotted and curious
    const b = new Beast().swim(0.1, -1.1, 0.16, 5.2), a = '#6f7f8b', d = '#55646f', w = '#dfe3dc', k = '#2c2f36'
    b.loft((up, t, x) => (up < -0.35 ? w : Math.sin(t * 47 + x * 3) * Math.sin(x * 11 + t * 9) > 0.62 ? d : a), [[0, 0, -0.98, 0.05, 0.04], [0, 0, -0.8, 0.12, 0.1], [0, 0, -0.45, 0.24, 0.215], [0, 0, 0, 0.32, 0.29], [0, 0.01, 0.35, 0.28, 0.255], [0, 0.03, 0.62, 0.19, 0.18], [0, 0.045, 0.78, 0.165, 0.16], [0, 0.05, 0.93, 0.15, 0.14], [0, 0.03, 1.03, 0.09, 0.08], [0, 0.03, 1.07, 0.02, 0.02]], 18)
    b.pair((s) => { b.loft(d, [[s * 0.03, 0, -0.93, 0.05, 0.03], [s * 0.14, 0, -1.13, 0.075, 0.022], [s * 0.24, 0, -1.32, 0.03, 0.012]], 8, 2) }).still()
    b.pair((s) => { b.flipper(s, 0.24, 0.3, s > 0 ? 0 : 0.12, 0.5).loft(d, [[s * 0.22, -0.13, 0.33, 0.1, 0.035], [s * 0.38, -0.21, 0.2, 0.085, 0.024], [s * 0.5, -0.26, 0.05, 0.03, 0.01]], 8, 2) }).still()
    b.pair((s) => { b.ball(w, s * 0.045, 0.005, 1.02, 0.055, 0.045, 0.05, 8); for (const y of [-0.012, 0.004, 0.02]) b.loft(w, [[s * 0.08, y, 1.03, 0.0035, 0.0035], [s * 0.15, y * 2.2, 1.04, 0.0025, 0.0025], [s * 0.21, y * 4 - 0.01, 1.0, 0.001, 0.001]], 4, 1) }).ball(k, 0, 0.045, 1.065, 0.026, 0.019, 0.016, 7)
    return eyes(b, 0.1, 0.095, 0.95, 0.034)
  },
}
/** Animals that live under the surface, and how they get about: how many, how big, how fast, how deep they like to be and how wide their rounds are. */
const DEEP: Partial<Record<Species, { n: number; size: number; scale: number; speed: number; deep: [number, number]; round: [number, number]; body: number }>> = {
  jellyfish: { n: 22, size: 0.5, scale: 1.5, speed: 0.1, deep: [-1.6, -7], round: [1, 3], body: 0.7 }, ray: { n: 4, size: 0.6, scale: 1.25, speed: 0.95, deep: [-3.5, -9], round: [6, 13], body: 1.3 }, seal: { n: 5, size: 0.7, scale: 1.05, speed: 1.5, deep: [-1.8, -8], round: [5, 11], body: 1 },
}

type Being = { mum?: Being; x: number; z: number; tx: number; tz: number; turn: number; wait: number; step: number; hop: number; home: Spot; seed: number; shown: number; moving: number; feed: number; look: number; shy: number; play: number; spin: number; high: number; path: number[] | null; time: number; last: number; near: Map<Spot, number>; slot: number; /** Running from you, and how long until it looks up again. */ run: boolean; alarm: number; /** Food it has seen, or the way back home. */ lure: (Spot & { until: number; food: boolean; /** Which way round it is passing something. */ side: number; /** The way there, worked out properly, and when. */ trail?: Spot[]; sought?: number }) | null }
type Flock = { kind: Species; mesh: InstancedMesh; step: InstancedBufferAttribute; going: InstancedBufferAttribute; leaning: InstancedBufferAttribute; lean: number; sink: number; list: Being[]; size: number; at: number; /** How they get about on land, and whether these are the little ones. */ life?: Life; young: boolean }
/** `scale` turns a model into real size (1 unit is about 1.35 m), `size` is how tall that makes it, `stride` the ground covered by one full stride, `bob` how far its back rises, and `feeds` how often it puts its head down. */
type Life = { n: number; scale: number; size: number; speed: number; stride: number; bob: number; rock: number; feeds: number; long: number }
export const LAND: Partial<Record<Species, Life>> = {
  rabbit: { n: 18, scale: 0.24, size: 0.4, speed: 1.1, stride: 0.432, bob: 0.13, rock: 0.3, feeds: 0.7, long: 0.4 }, cat: { n: 9, scale: 0.34, size: 0.5, speed: 0.5, stride: 0.391, bob: 0.006, rock: 0.015, feeds: 0.15, long: 0.6 },
  fox: { n: 8, scale: 0.47, size: 0.6, speed: 1.05, stride: 0.799, bob: 0.02, rock: 0.02, feeds: 0.35, long: 0.9 }, deer: { n: 11, scale: 1, size: 1.4, speed: 0.72, stride: 0.8, bob: 0.014, rock: 0.012, feeds: 0.7, long: 1 },
  turtle: { n: 10, scale: 1, size: 0.35, speed: 0.13, stride: 0.3, bob: 0.01, rock: 0.02, feeds: 0, long: 0.9 }, flamingo: { n: 9, scale: 1, size: 1.2, speed: 0.3, stride: 0.42, bob: 0.01, rock: 0.02, feeds: 0.75, long: 0.5 },
  squirrel: { n: 20, scale: 0.17, size: 0.32, speed: 1, stride: 0.323, bob: 0.09, rock: 0.35, feeds: 0.6, long: 0.35 }, duck: { n: 10, scale: 1.15, size: 0.35, speed: 0.28, stride: 0.5, bob: 0, rock: 0, feeds: 0.45, long: 0.5 }, heron: { n: 5, scale: 1, size: 1, speed: 0.26, stride: 0.4, bob: 0.008, rock: 0.02, feeds: 0.4, long: 0.5 },
}
/** How close you can walk before it runs, how fast it runs, and how many bounds a second that takes at most. You walk at 2.7 and run at 4.8. */
export const FLEES: Partial<Record<Species, { near: number; speed: number; bounds: number }>> = {
  rabbit: { near: 3.4, speed: 3.9, bounds: 3.6 }, squirrel: { near: 3, speed: 3.6, bounds: 4 }, cat: { near: 2.2, speed: 3.6, bounds: 3.2 }, fox: { near: 4, speed: 4.3, bounds: 3 }, deer: { near: 5, speed: 5, bounds: 2.3 },
  turtle: { near: 1.6, speed: 0.34, bounds: 2 }, flamingo: { near: 3, speed: 1.5, bounds: 2.6 }, heron: { near: 3.4, speed: 1.5, bounds: 2.6 }, duck: { near: 2.8, speed: 1.5, bounds: 4 },
}
/** Half as wide as each animal is, for bumping into. */
export const WIDE: Partial<Record<Species, number>> = { rabbit: 0.1, squirrel: 0.08, cat: 0.1, fox: 0.13, deer: 0.2, turtle: 0.28, flamingo: 0.16, heron: 0.15, duck: 0.16, gull: 0.14 }
/** An animal's body: a line of `half` its length each way along `turn`, `wide` to each side of it. */
export type Body = Spot & { turn: number; wide: number; half: number; tall: number }
/** You, on foot. `noise` is 1 when you walk, more when you run and less when you sneak or stand still. */
export type Caller = Spot & { noise: number; /** How far below the surface your eyes are, as a number under 0; nothing on land. */ deep?: number }
const LEAPS = new Set<Species>(['rabbit', 'squirrel']), WADES = new Set<Species>(['flamingo', 'heron'])

/** Animals that race round in a circle when they are happy: how many bounds a second, and how high. */
const PLAYS: Partial<Record<Species, [number, number]>> = { rabbit: [2.2, 0.36], squirrel: [2.1, 0.36], cat: [1.9, 0.3], fox: [1.8, 0.34], deer: [1.4, 0.5] }
const PLAY = 3, TAU = Math.PI * 2

export function makeCreatures() {
  const group = new Group(), flocks: Flock[] = [], rand = rng(61)
  const make = (kind: Species, s: Beast, n: number, size: number, scale: number, at: number, being: (i: number) => Partial<Being> & Spot, life = LAND[kind], young = false) => {
    const k = { limbs: 'beast', clean: true } as const
    const mesh = new InstancedMesh(young ? younger(s.build(scale), kind) : s.build(scale), material({ own: 'fur', ...k }), n), step = new InstancedBufferAttribute(new Float32Array(n * 4), 4), going = new InstancedBufferAttribute(new Float32Array(n * 3), 3)
    const leaning = new InstancedBufferAttribute(new Float32Array(n * 3), 3)
    mesh.geometry.setAttribute('aLean', leaning); mesh.geometry.setAttribute('aStep', step); mesh.geometry.setAttribute('aGoing', going)
    mesh.castShadow = true
    mesh.customDepthMaterial = shadowMaterial(k)
    mesh.frustumCulled = false
    group.add(mesh)
    const list = Array.from({ length: n }, (_, i): Being => {
      const b = being(i)
      return { tx: b.x, tz: b.z, turn: rand() * 6.28, wait: 0.5 + rand() * 6, step: rand(), hop: 0, home: { x: b.x, z: b.z }, seed: rand(), shown: 0, moving: 0, feed: 0, look: 0, slot: -1, shy: rand() * 0.2, play: 0, spin: 1, high: 0, path: null, time: 0, last: 0, near: new Map(), lure: null, run: false, alarm: rand() * 0.2, ...b }
    })
    flocks.push({ kind, mesh, step, going, leaning, lean: s.lean, sink: s.lean * s.hips * scale, list, size, at, life, young })
    return list
  }
  const clear = (list: readonly Spot[], x: number, z: number, r: number) => { for (const o of list) if (Math.abs(o.x - x) < r && Math.abs(o.z - z) < r && Math.hypot(o.x - x, o.z - z) < r) return false; return true }
  // people cross the bridges; animals stay off them, and off the ends, where the boards stand clear of the ground
  const boards = (x: number, z: number) => (brook(x, z) < 7 || (plan.kind === 'river' && shore(x, z) < 8)) && [[0, 0], [0.6, 0], [-0.6, 0], [0, 0.6], [0, -0.6]].some(([a, b]) => ground(x + a, z + b) > Math.max(0, height(x + a, z + b)) + 0.05)
  const ok = (x: number, z: number, room = 0.4) => !touches(x, z, 0.35) && Math.hypot(x - PLAZA.x, z - PLAZA.z) > 3 && !blocked(x, z, room) && brook(x, z) > 2.8 && !boards(x, z) && clear(TREES, x, z, 0.8) && clear(BENCHES, x, z, 0.9) && !OBSTACLES.some((o) => Math.hypot(o.x - x, o.z - z) < o.r + 0.35) && !JUNK.some((j) => Math.hypot(j.x - x, j.z - z) < 1.3 && healAt(j.x, j.z) < 0.6)
  /** Land animals keep out of the sea all the way, not only where they are going. One that is already in may come out. */
  const dry = (kind: Species, b: Spot, x: number, z: number) => WADES.has(kind) || kind === 'duck' || shore(x, z) > Math.min(0.5, shore(b.x, b.z) - 1e-6)
  const people = makePeople(), gulls = plan.kind === 'bay' ? [[LIGHTHOUSE.x - 6, 16], [-5, 26], [20, 40], [-34, 20]] : [0.05, 0.3, 0.55, 0.8].map((u) => { const p = beachAt(u, -6) ?? { x: Math.cos(u * 6.28) * 48, z: Math.sin(u * 6.28) * 48 }; return [p.x, p.z] }), singers = plan.kind === 'bay' ? [[8, -16], [-28, -28], [28, -30]] : [[PLAZA.x, PLAZA.z], [RUIN.x * 0.7, RUIN.z * 0.7], [CHURCH.x, CHURCH.z]]
  const taken: Spot[] = [] // everyone starts with some room of their own, less where the shore is crowded
  const find = (test: (x: number, z: number, d: number) => boolean): Spot => {
    for (let i = 0; i < 16000; i++) { const x = (rand() - 0.5) * 150, z = (rand() - 0.5) * 150; if (Math.hypot(x, z) < 86 && test(x, z, inland(x, z)) && ok(x, z, 0.8) && clear(people.everyone, x, z, 1.3) && clear(taken, x, z, Math.max(0.6, 1.6 - i / 4000))) { const at = { x, z }; taken.push(at); return at } }
    return { x: 0, z: 0 }
  }
  const wants: Partial<Record<Species, (x: number, z: number, d: number) => boolean>> = {
    squirrel: (_x, _z, d) => d > 11 && d < 60, duck: (x, _z, d) => d < -1.2 && d > -7 && (plan.kind !== 'bay' || Math.abs(x + 12 * plan.side) < 30) && !nearPier(x, 3), heron: (x, _z, d) => d > -1.4 && d < 1 && (plan.kind !== 'bay' || Math.abs(x + 14 * plan.side) < 34) && !nearPier(x, 3),
    rabbit: (_x, _z, d) => d > 12 && d < 45, cat: (_x, _z, d) => d > 10 && d < 40, fox: (_x, _z, d) => d > 34 && d < 84, deer: (_x, _z, d) => d > 40 && d < 92, turtle: (_x, _z, d) => d > 1.5 && d < 8, flamingo: (x, _z, d) => d > -1.6 && d < 0.6 && (plan.kind !== 'bay' || brook(x, 20) < 13) && !nearPier(x, 3),
  }
  for (const r of RETURNS) {
    if (!livesHere(r.kind)) continue
    const land = LAND[r.kind], deep = DEEP[r.kind]
    if (deep) { // each keeps to a round of its own, clear of the cliffs
      make(r.kind, models[r.kind](), deep.n, deep.size, deep.scale, r.at, () => {
        let o = { x: 0, z: 0, rx: 1, rz: 1, y: -3 }
        for (let i = 0; i < 3000; i++) {
          const z = plan.kind === 'island' ? (rand() - 0.5) * 200 : plan.mid + 11 + rand() * 62, x = plan.kind === 'island' ? (rand() - 0.5) * 200 : channel(z) + (rand() - 0.5) * (i < 2000 ? 44 : 90), rx = deep.round[0] + rand() * (deep.round[1] - deep.round[0]), rz = deep.round[0] + rand() * (deep.round[1] - deep.round[0])
          let floor = -99, open = true
          for (let a = 0; a < TAU; a += 0.35) { const px = x + Math.cos(a) * rx, pz = z + Math.sin(a) * rz; floor = Math.max(floor, bed(px, pz)); if (Math.hypot(px, pz) > 106 || shore(px, pz) > -7) open = false }
          const low = Math.max(deep.deep[1], floor + deep.body + 0.6), y = low + rand() * (deep.deep[0] - low)
          if (!open || low > deep.deep[0]) continue
          for (let a = 0; a < TAU && open; a += 0.3) open = roomFor(x + Math.cos(a) * rx, y, z + Math.sin(a) * rz, deep.body + 0.3)
          if (open) { o = { x, z, rx, rz, y }; break }
        }
        return { x: o.x, z: o.z, path: [o.x, o.z, o.rx, o.rz, o.y], spin: rand() < 0.5 ? -1 : 1, high: o.y }
      })
      continue
    }
    if (land) make(r.kind, models[r.kind](), land.n, land.size, land.scale, r.at, () => find(wants[r.kind]!))
    else make(r.kind, models[r.kind](), { gull: 16, songbird: 22, dolphin: 4, whale: 1 }[r.kind as 'gull']!, { gull: 0.5, songbird: 0.3, dolphin: 1, whale: 3 }[r.kind as 'gull']!, r.kind === 'songbird' ? 1.5 : 1, r.at, () => ({ x: 0, z: 0 }))
  }
  // the little ones, each beside its mother; ducklings line up behind her
  for (const [kind, o] of Object.entries(BABIES) as [Species, NonNullable<(typeof BABIES)[Species]>][]) {
    const L = LAND[kind]!, k = o.size, life: Life = { ...L, n: o.n, scale: L.scale * k, size: L.size * k, speed: L.speed * 0.95, stride: L.stride * k, bob: L.bob * k, long: L.long * k, feeds: L.feeds * 0.6 }, mums = flocks.find((f) => f.kind === kind)?.list, near: { mum: Being; x: number; z: number }[] = []
    if (!mums) continue
    for (let i = 0; i < o.n; i++) {
      const mum = mums[Math.floor(i / o.each)]
      for (let t = 0; t < 400; t++) { const a = rand() * TAU, r = L.long * 0.5 + 0.35 + rand() * (0.5 + t / 150), x = mum.x + Math.cos(a) * r, z = mum.z + Math.sin(a) * r; if (ok(x, z, 0.3) && wants[kind]!(x, z, inland(x, z)) && clear(near, x, z, life.long * 1.1 + 0.2) && clear(mums, x, z, L.long * 0.5 + 0.3) && clear(people.everyone, x, z, 0.8)) { near.push({ mum, x, z }); break } }
    }
    if (!near.length) continue
    const list = make(kind, models[kind](), near.length, life.size, life.scale, o.at, (i) => ({ x: near[i].x, z: near[i].z, wait: rand() * 2 }), life, true)
    list.forEach((b, i) => { b.mum = near[i].mum; b.home = kind === 'duck' && i && near[i - 1].mum === near[i].mum ? list[i - 1] : b.mum })
  }
  /** Picks somewhere new nearby that can be reached in a straight, clear line, and that leads away from `from`. */
  const choose = (kind: Species, b: Being, from?: Spot) => {
    const off = from ? Math.atan2(b.z - from.z, b.x - from.x) : 0
    for (let k = 0; k < 10; k++) {
      const a = from ? off + (Math.random() - 0.5) * 2.6 : Math.random() * 6.283, r = from ? 1.2 + Math.random() * 1.6 : b.mum ? LAND[kind]!.long * 0.5 + 0.3 + Math.random() * 0.7 : 1.5 + Math.random() * 4.5, at = from ? b : b.home, x = at.x + Math.cos(a) * r, z = at.z + Math.sin(a) * r, far = Math.hypot(x - b.x, z - b.z), hops = Math.ceil(far / 0.4)
      if (far < (b.mum ? 0.3 : 0.8) || far > 9 || (kind === 'turtle' && shore(x, z) < 0.6) || (!wants[kind]!(x, z, inland(x, z)) && wants[kind]!(b.x, b.z, inland(b.x, b.z)))) continue
      let free = true
      for (let n = 1; n <= hops && free; n++) { const px = b.x + ((x - b.x) * n) / hops, pz = b.z + ((z - b.z) * n) / hops; free = ok(px, pz) && dry(kind, b, px, pz) }
      if (free) { b.tx = x; b.tz = z; return true }
    }
    return false
  }
  /** The shortest way from one spot to another round everything solid, on a grid of small steps. Costs a little, so it is only for the lost. */
  const route = (kind: Species, b: Being, to: Spot) => {
    const G = 0.5, pad = 12, x0 = Math.min(b.x, to.x) - pad, z0 = Math.min(b.z, to.z) - pad, w = Math.ceil((Math.abs(b.x - to.x) + pad * 2) / G), h = Math.ceil((Math.abs(b.z - to.z) + pad * 2) / G), from = new Int32Array(w * h).fill(-1)
    const cell = (o: Spot) => Math.floor((o.x - x0) / G) + Math.floor((o.z - z0) / G) * w, start = cell(b), queue = [start], spot = (c: number) => ({ x: x0 + ((c % w) + 0.5) * G, z: z0 + (Math.floor(c / w) + 0.5) * G })
    from[start] = start
    for (let i = 0; i < queue.length; i++) {
      const c = queue[i], here = spot(c)
      if (Math.hypot(here.x - to.x, here.z - to.z) < 1.3) { const way: Spot[] = []; for (let k = c; k !== start; k = from[k]) way.push(spot(k)); return way.reverse() }
      for (const d of [1, -1, w, -w]) { const n = c + d; if (n < 0 || n >= w * h || from[n] >= 0 || (Math.abs(d) === 1 && Math.floor(n / w) !== Math.floor(c / w))) continue; const p = spot(n); if (ok(p.x, p.z, 0.2) && dry(kind, b, p.x, p.z)) { from[n] = c; queue.push(n) } }
    }
    return []
  }
  /** One leg of the way to something it wants, round whatever stands between. */
  const toward = (kind: Species, b: Being, to: NonNullable<Being['lure']>) => {
    const d = Math.hypot(to.x - b.x, to.z - b.z), way = Math.atan2(to.z - b.z, to.x - b.x)
    if (b.mum && d > 4 && !to.food) {
      if (!to.trail?.length && uniforms.uTime.value - (to.sought ?? -9) > 4) { to.trail = route(kind, b, to); to.sought = uniforms.uTime.value }
      for (let k = Math.min(9, to.trail?.length ?? 0) - 1; k >= 0; k--) { // as far along it as there is a straight, clear line
        const p = to.trail![k], far = Math.hypot(p.x - b.x, p.z - b.z), hops = Math.ceil(far / 0.25); let free = true
        for (let n = 1; n <= hops && free; n++) { const px = b.x + ((p.x - b.x) * n) / hops, pz = b.z + ((p.z - b.z) * n) / hops; free = ok(px, pz, 0.2) && dry(kind, b, px, pz) }
        if (free || !k) { b.tx = p.x; b.tz = p.z; to.trail!.splice(0, k + 1); return true }
      }
    }
    for (const far of [5, 2.4, 1.1].map((v) => Math.min(v, d))) for (const bend of [0, 0.35, 0.8, 1.3, 1.9, -0.35, -0.8, -1.3, -1.9]) {
      const turn = bend * to.side, x = b.x + Math.cos(way + turn) * far, z = b.z + Math.sin(way + turn) * far, hops = Math.ceil(far / 0.4)
      let free = true
      for (let n = 1; n <= hops && free; n++) { const px = b.x + ((x - b.x) * n) / hops, pz = b.z + ((z - b.z) * n) / hops; free = ok(px, pz, 0.2) && dry(kind, b, px, pz) }
      if (free) { if (bend < 0) to.side = -to.side; b.tx = x; b.tz = z; return true }
    }
    return false
  }
  /** Finds a clear way off, straight away from somebody if it can, and past them if it must. */
  const bolt = (kind: Species, b: Being, from: Spot) => {
    const off = Math.atan2(b.z - from.z, b.x - from.x), side = Math.random() < 0.5 ? 1 : -1, wader = !!wants[kind] && (WADES.has(kind) || kind === 'duck' || kind === 'turtle'), room = LAND[kind]!.long * 0.4 + 0.45, now = Math.hypot(b.x - from.x, b.z - from.z)
    for (const far of [8, 5, 3, 1.6]) for (const bend of [0.15, -0.3, 0.6, -0.7, 1.05, -1.15, 1.6, -1.6, 2.1, -2.1, 2.6, -2.6]) {
      const x = b.x + Math.cos(off + bend * side) * far, z = b.z + Math.sin(off + bend * side) * far, d = shore(x, z), hops = Math.ceil(far / 0.35)
      if (Math.hypot(x, z) > 100 || (kind === 'turtle' && d < 0.6) || (wader ? !wants[kind]!(x, z, d) && wants[kind]!(b.x, b.z, shore(b.x, b.z)) : d < 1.5)) continue
      let free = true
      for (let n = 1; n <= hops && free; n++) { const px = b.x + ((x - b.x) * n) / hops, pz = b.z + ((z - b.z) * n) / hops; free = ok(px, pz, 0.3) && dry(kind, b, px, pz) && Math.hypot(px - from.x, pz - from.z) > Math.min(room, now - 0.01) }
      if (free) { b.tx = x; b.tz = z; return true }
    }
    return false
  }
  const SNACKS: Species[] = ['rabbit', 'squirrel', 'deer', 'fox', 'cat']
  group.add(people.group)
  for (const f of flocks) if (f.life) for (const at of f.list) people.animals.push({ at, long: f.life.long * 0.5 })

  /** Something breaks the surface. Whoever draws the spray listens in. */
  /** Every third time it comes up, the whale throws itself right out of the water. Time runs from the top of the leap. */
  const off = (wave: number, pace: number) => { const c = Math.asin(1), w = ((wave - c + Math.PI) % TAU + TAU) % TAU - Math.PI; return w / pace }, breach = (wave: number, turn: number, pace: number) => { if (turn % 3) return -9; const t = off(wave, pace); return 4 - 4.3 * t * t }
  let leapt = (_kind: 'whale' | 'dolphin', _x: number, _z: number) => {}
  let splash = (_x: number, _z: number, _big: number) => {}
  /** Off it goes, if there is room for a lap. True if there was. */
  const celebrate = (kind: Species, b: Being) => {
    const r = LAND[kind]!.long * 0.6 + 0.22
    for (const spin of b.seed > 0.5 ? [1, -1] : [-1, 1]) {
      const cx = b.x + Math.cos(b.turn) * r * spin, cz = b.z - Math.sin(b.turn) * r * spin
      let free = true
      for (let k = 0; k < 8 && free; k++) { const x = cx + Math.cos((k * TAU) / 8) * r, z = cz + Math.sin((k * TAU) / 8) * r; free = ok(x, z) && clear(people.everyone, x, z, 0.8) }
      if (free) { b.play = PLAY; b.spin = spin; b.tx = b.x; b.tz = b.z; b.wait = 1.5 + Math.random() * 2; return true }
    }
    return false
  }

  // some gulls stand about on the beach, and leave over the sea when anybody gets too close
  const beach = (from: Spot | null): Spot | null => {
    for (let k = 0; k < 60; k++) {
      const q = from ? Math.random : rand, spot = plan.kind === 'bay' ? null : beachAt(q(), 1.6 + q() * plan.beach), x = spot?.x ?? (from ? from.x + (q() - 0.5) * 34 : (q() - 0.5) * 90), z = spot?.z ?? coast(x) - 1.6 - q() * 10
      if (!plan.wet || (from && spot && Math.hypot(x - from.x, z - from.z) > 40)) continue
      if (ok(x, z, 0.8) && !nearPier(x, 2) && clear(people.everyone, x, z, 2.6) && (!from || Math.hypot(x - from.x, z - from.z) > 7) && clear(flocks[0].list.filter((o) => o.path === null), x, z, 0.7)) return { x, z }
    }
    return null
  }
  const stands = (i: number) => i % 3 === 0
  function perched(b: Being, dt: number, eye: Vector3, noise: number) {
    if (!b.path) {
      const near = people.everyone.find((o) => Math.hypot(o.x - b.x, o.z - b.z) < 1.5), seen = Math.hypot(eye.x - b.x, eye.z - b.z) < 3.4 * noise && eye.y < 4
      if (near || seen || b.hop > 0.55 || (b.wait < dt && Math.random() < 0.1)) {
        const to = beach(b), from = near ?? eye, l = Math.hypot(b.x - from.x, b.z - from.z) || 1
        if (to) { b.path = [b.x, b.z, b.x + ((b.x - from.x) / l) * 4, ...(plan.kind === 'bay' ? [Math.max(b.z, coast(b.x)) + 6, to.x, coast(to.x) + 8] : [b.z + ((b.z - from.z) / l) * 6, (b.x + to.x) / 2, (b.z + to.z) / 2]), to.x, to.z]; b.time = 0; b.last = 3.4 + Math.hypot(to.x - b.x, to.z - b.z) * 0.16 }
        b.hop = 0
      } else {
        b.wait -= dt
        if (b.wait < 0) { b.wait = 1.5 + Math.random() * 6; b.high = b.turn + (Math.random() - 0.5) * 2.4; b.play = 0.2 }
        if (b.play > 0) { b.play = Math.max(0, b.play - dt); b.turn += (b.high - b.turn) * Math.min(1, dt * 16) }
      }
      b.feed = Math.min(1, b.feed + dt * 5); b.moving = 0
      return b.play > 0 ? Math.sin((b.play / 0.2) * Math.PI) * 0.07 : 0
    }
    b.time = Math.min(b.last, b.time + dt)
    const P = b.path, s = b.time / b.last, u = s * s * (3 - 2 * s), v = 1 - u, was = [b.x, b.z], left = b.last - b.time
    b.x = v * v * v * P[0] + 3 * v * v * u * P[2] + 3 * v * u * u * P[4] + u * u * u * P[6]
    b.z = v * v * v * P[1] + 3 * v * v * u * P[3] + 3 * v * u * u * P[5] + u * u * u * P[7]
    const dx = b.x - was[0], dz = b.z - was[1]
    if (Math.hypot(dx, dz) > 1e-4) { const d = Math.atan2(dx, dz) - b.turn; b.turn += Math.atan2(Math.sin(d), Math.cos(d)) * Math.min(1, dt * 7) }
    b.feed = Math.max(clamp(1 - b.time / 0.22), clamp(1 - left / 0.25))
    const up = clamp(b.time / 1.5), down = clamp(left / 1.9), rise = up * (2 - up) * down * down * (3 - 2 * down)
    b.moving = Math.max(clamp(1.7 - b.time), clamp(1.5 - left), 0.3 + 0.5 * Math.max(0, Math.sin(b.time * 2.2)))
    b.step += dt * (1.2 + 2.2 * Math.max(clamp(1.7 - b.time), clamp(1.4 - left)))
    if (left <= 0) { b.path = null; b.wait = 1 + Math.random() * 3; b.home = { x: b.x, z: b.z } }
    return rise * (3.4 + b.seed * 2)
  }

  flocks[0].list.forEach((b, i) => { const at = stands(i) ? beach(null) : null; if (at) { b.x = at.x; b.z = at.z; b.home = at; b.feed = 1 } else b.path = [] })

  const m = new Matrix4(), pitch = new Matrix4(), HIDE = new Matrix4().makeScale(0, 0, 0)
  const point = new Vector3()
  function step(dt: number, cleared: number, scare: Spot | null, eye: { position: Vector3; quaternion: Quaternion }, visitor: Caller | null = null) {
    people.step(dt, eye, visitor)
    const time = uniforms.uTime.value
    for (const f of flocks) {
      const here = cleared >= f.at
      let n = 0
      f.list.forEach((b, i) => {
        const before = b.shown
        b.shown = clamp(b.shown + (here ? dt * (0.7 + b.seed) : -dt * 3))
        if (before < 1 && before > 0 && b.shown === 1 && b.seed < 0.5 && PLAYS[f.kind]) celebrate(f.kind, b) // glad to be back
        b.slot = -1
        if (b.shown <= 0) return
        let beat = 0, much = 0, bob = 0, rock = 0
        const s0 = b.shown - 1, pop = 1 + 2.7 * s0 * s0 * s0 + 1.7 * s0 * s0, size = (0.92 + b.seed * 0.16) * pop
        if (b.hop > 0.55 && PLAYS[f.kind] && (b.play > 0 || celebrate(f.kind, b))) b.hop = 0
        b.hop = Math.max(0, b.hop - dt * 1.7)
        let long = 0, whip = 0, leap = 0, gallop = 0
        const jump = Math.abs(Math.sin((1 - b.hop) * Math.PI * 2)) * b.hop * 1.6
        if (f.kind === 'gull' && stands(i) && b.home.x !== 0) {
          const up = perched(b, dt, eye.position, visitor?.noise ?? 1), k = size * 0.75
          stand(b.x, b.z, Math.max(0.02, height(b.x, b.z)) + up + 0.215 * k * b.feed, b.turn, k, k, k, m).multiply(pitch.makeRotationX(b.path ? -0.5 * clamp(1.2 - b.time) + 0.25 * clamp(1 - (b.last - b.time)) - 0.12 : -0.2 * b.feed))
          beat = b.step; much = b.moving
        } else if (f.kind === 'gull' || f.kind === 'songbird') {
          const gull = f.kind === 'gull', flockN = i % (gull ? 4 : 3), [cx, cz] = (gull ? gulls : singers)[flockN]
          const a = time * (gull ? 0.2 : 0.42) * (flockN % 2 ? 1 : -1) + i * (gull ? 0.62 : 0.3), r = (gull ? 13 : 8) + b.seed * 5 + Math.sin(time * 0.3 + i) * 2, way = flockN % 2 ? 1 : -1
          b.x = cx + Math.cos(a) * r; b.z = cz + Math.sin(a) * r
          const h = Math.max(0, height(b.x, b.z)) + (gull ? 11 : 9) + b.seed * 6 + Math.sin(time * 0.5 + i * 1.3) * 1.4 + b.hop * 5
          stand(b.x, b.z, h, Math.atan2(-Math.sin(a) * way, Math.cos(a) * way), size, size, size, m).multiply(pitch.makeRotationZ(way * 0.28))
          if (point.setFromMatrixPosition(m).distanceTo(eye.position) < 15) m.copy(HIDE) // never right in front of the camera
          const glide = gull ? 0.35 + 0.65 * Math.max(0, Math.sin(time * 0.7 + i * 2)) : 1
          b.step += dt * (gull ? 1.1 : 2.7) * (1 + b.hop)
          beat = b.step; much = glide
        } else if (f.kind === 'dolphin' || f.kind === 'whale') {
          const big = f.kind === 'whale', a = time * (big ? 0.055 : 0.17) + (big ? 1 : i * 0.13 + (i % 2) * 0.05), cx = big ? -24 : 4, cz = (big ? 56 : 40) + plan.out, rx = big ? 20 : 27, rz = big ? 9 : 6
          b.x = cx + Math.cos(a) * rx; b.z = cz + Math.sin(a) * rz
          // from deep to deep; now and then a dolphin goes right up on its tail
          const pace = big ? 0.4 : 1.35, wave = time * pace + i * 0.8, turn = Math.floor((wave + Math.PI / 2) / TAU), leaps = !big && (turn * 7 + i * 3) % 5 === 0, rise = big ? 1.3 : leaps ? 2.7 : 1.35
          let high = (big ? -1.8 : -2.1) + (Math.sin(wave) + 1) * rise; const jump = big ? breach(wave, turn, pace) : -9, climb = jump > high ? clamp(off(wave, pace) * -0.85, -0.9, 0.95) : Math.cos(wave) * (big ? 0.12 : leaps ? 1.15 : 0.62)
          if (big) high = Math.max(high, breach(wave, turn, pace)); if (!big && leaps && b.high < -0.3 && high >= -0.3) leapt('dolphin', b.x, b.z)
          if (big && high > 0.9 && b.high <= 0.9) { leapt('whale', b.x, b.z); splash(b.x, b.z, 2.4) }
          if (big && high < 1.1 && b.high >= 1.1) splash(b.x, b.z, 3)
          if (b.high * high < 0 && b.shown > 0.5 && dt > 0) splash(b.x, b.z, (big ? 2 : leaps ? 1.5 : 0.8) * (high < 0 ? 1 : 0.6))
          b.high = high
          stand(b.x, b.z, high + b.hop * 2, Math.atan2(-Math.sin(a) * rx, Math.cos(a) * rz), size, size, size, m).multiply(pitch.makeRotationX(-climb))
        } else if (DEEP[f.kind]) {
          const d = DEEP[f.kind]!, [cx, cz, rx, rz, cy] = b.path!, jelly = f.kind === 'jellyfish', pulse = Math.sin(time * 1.5 + b.seed * 40)
          b.time += (dt * d.speed * b.spin * (jelly ? 0.4 + 0.6 * Math.max(0, pulse) : 1 + 0.35 * Math.sin(time * 0.4 + b.seed * 9))) / ((rx + rz) / 2)
          let x = cx + Math.cos(b.time + b.seed * TAU) * rx, z = cz + Math.sin(b.time + b.seed * TAU) * rz, y = cy + Math.sin(time * (jelly ? 0.35 : 0.5) + b.seed * 30) * 0.45 + b.hop * 0.5
          // a seal can't leave you alone: it comes over and swims rings round you
          const down = visitor?.deep ?? 0
          if (f.kind === 'seal') {
            const near = visitor && down < 0 ? Math.hypot(visitor.x - b.x, visitor.z - b.z, down - b.high) : 99, keen = near < 15 && f.list.filter((o) => o !== b && o.feed > 0.5).length < 2 && b.shy <= 0
            b.feed = clamp(b.feed + (keen ? dt * 0.45 : -dt * 0.5)); b.last += keen ? dt : 0
            if (b.last > 16) { b.last = 0; b.shy = 14 } else if (b.shy > 0) b.shy -= dt
            if (b.feed > 0 && visitor) { const k = b.feed * b.feed * (3 - 2 * b.feed), a = time * 0.62 * b.spin + b.seed * TAU; x += (visitor.x + Math.cos(a) * 2.9 - x) * k; z += (visitor.z + Math.sin(a) * 2.9 - z) * k; y += (Math.max(bed(x, z) + 0.7, Math.min(-0.7, down + Math.sin(a * 0.7) * 0.6)) - y) * k }
          }
          const was = [b.x, b.z, b.high], p = { x: b.x + (x - b.x) * (1 - Math.exp(-dt * 4)), y: b.high + (y - b.high) * (1 - Math.exp(-dt * 3)), z: b.z + (z - b.z) * (1 - Math.exp(-dt * 4)) }
          if (Math.hypot(x - b.x, z - b.z) > 40) Object.assign(p, { x, y, z })
          ease(p, d.body * 0.5); p.y = Math.max(p.y, bed(p.x, p.z) + d.body * 0.5)
          b.x = p.x; b.z = p.z; b.high = p.y
          const go = Math.hypot(b.x - was[0], b.z - was[1])
          if (go > 1e-5 && dt > 0) { const turn = Math.atan2(b.x - was[0], b.z - was[1]) - b.turn, by = Math.atan2(Math.sin(turn), Math.cos(turn)); b.turn += by * Math.min(1, dt * 5); b.look += (clamp(by * 1.4 + b.spin * -0.25, -0.7, 0.7) - b.look) * Math.min(1, dt * 3) }
          const climb = go > 1e-5 && !jelly ? clamp((b.high - was[2]) / go, -0.6, 0.6) : 0
          stand(b.x, b.z, b.high, b.turn, size * (jelly ? 1 + pulse * 0.09 : 1), size * (jelly ? 1 - pulse * 0.12 : 1), size * (jelly ? 1 + pulse * 0.09 : 1), m).multiply(pitch.makeRotationX(-climb + (jelly ? 0.25 : 0)))
          if (!jelly) m.multiply(pitch.makeRotationZ(b.look * 0.5))
          b.step += dt * (f.kind === 'ray' ? 0.36 : 0.7); b.moving = 1
          beat = b.step; much = f.kind === 'ray' ? 0.62 : 1
          if (!inView(point.setFromMatrixPosition(m), 2)) return
          b.slot = n; f.step.setXYZW(n, beat, much, 0, b.seed); f.going.setXYZ(n, 0, 0, 0); f.leaning.setXYZ(n, 0, 0, 0); f.mesh.setMatrixAt(n++, m)
          return
        } else {
          const life = f.life!, lost = b.mum ? Math.hypot(b.home.x - b.x, b.home.z - b.z) : 0, leaps = LEAPS.has(f.kind)
          if (scare && f.kind !== 'cat' && Math.hypot(scare.x - b.x, scare.z - b.z) < 2.4 && b.wait > 0.2) b.wait = 0.05
          // it gets out of the way of anybody walking up to it
          b.shy -= dt
          if (lost > 1.5 + life.long && b.wait > 0.3 && b.play <= 0) b.wait = 0.05 + b.seed * 0.2 // never far from its mother
          if (b.shy <= 0 && !b.run) {
            b.shy = 0.15 + b.seed * 0.1
            const o = people.everyone.find((o) => { const now = Math.hypot(o.x - b.x, o.z - b.z), was = b.near.get(o); if (now < 2.6) b.near.set(o, now); else if (was !== undefined) b.near.delete(o); return now < 1.7 + life.long * 0.5 && was !== undefined && was - now > 0.03 })
            if (o && !b.lure?.food && (b.wait > 0 || Math.hypot(b.tx - o.x, b.tz - o.z) < 1.2) && choose(f.kind, b, o)) b.wait = 0
          }
          // you: it runs before you reach it, sooner if you make a racket, and later if you sneak or if there is something to eat
          const flees = FLEES[f.kind]!, gap = visitor ? Math.hypot(visitor.x - b.x, visitor.z - b.z) : 99, afar = Math.hypot(b.home.x - b.x, b.home.z - b.z) > (b.mum ? 2.6 + life.long : 7)
          b.alarm -= dt
          if (visitor && b.alarm <= 0 && b.shown > 0.5) {
            b.alarm = 0.1 + b.seed * 0.12
            const calm = flees.near * visitor.noise * (b.lure?.food ? 0.4 : 1) * (b.run ? 1.5 : 1)
            // once it is off it keeps to its way, unless you cut it off
            if (gap < calm && (!b.run || b.wait > 0 || Math.hypot(b.tx - b.x, b.tz - b.z) < 0.6 || Math.hypot(b.tx - visitor.x, b.tz - visitor.z) < Math.min(gap, 2)) && bolt(f.kind, b, visitor)) { b.run = true; b.wait = b.play = 0 }
          }
          if (!visitor) b.run = false
          if (b.lure && time > b.lure.until) {
            if (b.lure.food || !afar) b.lure = null
            else { b.lure = null; if (!b.mum) b.home = { x: b.x, z: b.z } } // it couldn't find the way back, so it stays
          }
          if (!b.lure && !b.run && afar && b.wait < 1) b.lure = { ...b.home, until: time + 70, food: false, side: 1 }
          if (b.mum && b.lure && !b.lure.food) { if (lost < LAND[f.kind]!.long * 0.5 + 1.2) { b.lure = null; b.tx = b.x; b.tz = b.z } else { b.lure.x = b.home.x; b.lure.z = b.home.z } } // it follows her round corners
          if (b.mum && b.mum.wait > 0 && b.mum.wait < 1 && !b.mum.run && Math.hypot(b.mum.x - b.x, b.mum.z - b.z) > 4.5) b.mum.wait = 1 // and she waits for it when it falls behind
          const near = b.lure ? Math.hypot(b.lure.x - b.x, b.lure.z - b.z) < 0.7 : false, speed = b.run ? flees.speed : life.speed * (b.lure?.food && !near ? 1.8 : lost > 2 ? 2.1 : lost > 1.2 ? 1.4 : 1), eating = near && b.lure!.food
          if (near && !eating) b.lure = null
          let dx = b.tx - b.x, dz = b.tz - b.z, want = 0, feeding = 0
          const d = Math.hypot(dx, dz)
          if (b.play > 0) {
            // a lap at full tilt, always facing the way it runs, slowing into the last bound
            const [rate, high] = PLAYS[f.kind]!, r = life.long * 0.6 + 0.22, laps = f.kind === 'deer' ? 1 : 2, ease = clamp(b.play / 0.35) * clamp((PLAY - b.play) / 0.2 + 0.3), go = ((laps * TAU) / PLAY) * ease
            b.play -= dt
            b.turn += b.spin * go * dt
            const x = b.x + Math.sin(b.turn) * go * r * dt, z = b.z + Math.cos(b.turn) * go * r * dt
            const mate = f.list.some((o) => { if (o === b || o.shown <= 0) return false; const near = Math.hypot(o.x - x, o.z - z); return near < life.long * 0.8 + 0.1 && near < Math.hypot(o.x - b.x, o.z - b.z) })
            if (!mate && ok(x, z, 0.3) && dry(f.kind, b, x, z) && clear(people.everyone, x, z, 0.6)) { b.x = x; b.z = z } else b.play = 0
            b.tx = b.x; b.tz = b.z
            want = 1
            b.moving = Math.max(b.moving, 0.8)
            b.step += rate * dt
            const swing = Math.sin((b.step - 0.22) * TAU)
            leap = Math.max(0, swing) * high * life.size * ease; long = swing * 0.15 * ease; whip = 0.55 * ease
          } else if (b.wait > 0) {
            b.wait -= dt
            feeding = eating ? 1 : b.wait > 0.9 && b.wait < 7 && b.seed * 7 % 1 < life.feeds ? 1 : 0
            if (eating) b.wait = 0.5
            else if (b.wait <= 0 && !(b.lure ? toward(f.kind, b, b.lure) : choose(f.kind, b))) b.wait = 1 + Math.random() * 2
            if (b.wait > 0 && b.run && gap > flees.near) b.run = false
          } else if (d < (b.run ? 0.35 : 0.18) || d > 9) { b.wait = b.run ? 1.5 + Math.random() * 3 : b.lure ? 0.05 : 2 + Math.random() * 9; b.tx = b.x; b.tz = b.z }
          else {
            // it turns to face where it is going, and only ever moves the way it faces
            let da = Math.atan2(dx, dz) - b.turn
            da = Math.atan2(Math.sin(da), Math.cos(da))
            const quick = (1.6 + speed * 1.4) * dt
            b.turn += clamp(da * (b.run ? 11 : 6) * dt, -quick, quick)
            const facing = clamp((Math.cos(da) - 0.55) / 0.4)
            want = facing > 0 ? Math.max(0.3, facing) * clamp(d * 1.6 + 0.25, 0, 1) : 0.28 // small steps on the spot while it turns
            const go = speed * b.moving * facing
            const x = b.x + Math.sin(b.turn) * go * dt, z = b.z + Math.cos(b.turn) * go * dt
            const into = (o: Spot, r: number) => { const near = Math.hypot(o.x - x, o.z - z); return near < r && near < Math.hypot(o.x - b.x, o.z - b.z) }
            if (!dry(f.kind, b, x, z) || f.list.some((o) => o !== b && o.shown > 0 && into(o, life.long * 1.1 + 0.15)) || (b.mum && into(b.mum, LAND[f.kind]!.long * 0.5 + life.long * 0.5 + 0.1)) || people.everyone.some((o) => into(o, life.long * 0.5 + 0.6)) || (visitor && into(visitor, life.long * 0.4 + 0.3))) { b.wait = b.run ? 0.1 : 0.4 + Math.random(); b.tx = b.x; b.tz = b.z } // never through each other, or anybody
            else { b.x = x; b.z = z }
            b.step += Math.min((Math.max(go, b.moving * life.speed * 0.3) * dt) / (life.stride * size), flees.bounds * dt)
            if (b.run && PLAYS[f.kind]) { // in long, low bounds
              const u = clamp(go / flees.speed), swing = Math.sin((b.step - 0.22) * TAU)
              leap = Math.max(0, swing) * PLAYS[f.kind]![1] * 0.55 * life.size * u; long = swing * 0.17 * u; whip = 0.6 * u; gallop = u
            }
          }
          b.moving += clamp(want - b.moving, -dt * 3.5, dt * (b.run ? 7 : 2.5))
          b.feed += clamp(feeding - b.feed, -dt * (b.run ? 6 : 1.6), dt * 0.9)
          // a resting animal lifts its head and watches whoever comes close
          const ex = eye.position.x - b.x, ez = eye.position.z - b.z, face = Math.atan2(ex, ez) - b.turn, aside = Math.atan2(Math.sin(face), Math.cos(face)), watch = !eating && b.play <= 0 && b.moving < 0.3 && Math.hypot(ex, ez, eye.position.y - 1) < 7 && Math.abs(aside) < 2
          if (watch) { b.look += (clamp(aside, -1.15, 1.15) - b.look) * Math.min(1, dt * 7); b.feed = Math.max(0, b.feed - dt * 2.6) }
          else b.look += (Math.sin(time * 0.31 + b.seed * 60) * Math.sin(time * 0.13 + b.seed * 90) * 1.1 * (1 - b.moving) - b.look) * Math.min(1, dt * 1.5)
          beat = b.step; much = b.moving
          if ((b.play > 0 || gallop) && !leaps) { bob = 0; rock = -Math.cos((b.step - 0.22) * TAU) * 0.2 * (gallop || 1) }
          else if (leaps) { if (!long) { long = Math.sin((b.step - 0.22) * TAU) * 0.08 * b.moving; whip = 0.22 * b.moving }; bob = life.bob * Math.max(0, Math.sin((b.step - 0.22) * 6.2832)); rock = -Math.cos((b.step - 0.22) * 6.2832) * life.rock }
          else { bob = Math.sin(b.step * 12.5664) * life.bob; rock = Math.sin(b.step * 12.5664 + 1) * life.rock }
          const place = toWorld(b.x, b.z, 0, point)
          if (!inView(place, f.size + 1)) return
          const low = WADES.has(f.kind) ? -0.3 : 0, floor = (x: number, z: number) => (low ? Math.max(low, height(x, z)) : ground(x, z)), sx = Math.sin(b.turn) * life.long * 0.4, sz = Math.cos(b.turn) * life.long * 0.4
          const front = floor(b.x + sx, b.z + sz), back = floor(b.x - sx, b.z - sz), float = f.kind === 'duck' ? Math.sin(time * 1.4 + i * 2) * 0.012 : 0.01
          stand(b.x, b.z, (front + back) / 2 + float + jump * f.size * 0.6 + leap, b.turn, size * (1 - long * 0.35), size * (1 - long * 0.55), size * (1 + long), m).multiply(pitch.makeRotationX(-Math.atan2(front - back, life.long * 0.8)))
        }
        if (!inView(point.setFromMatrixPosition(m), f.size)) return
        b.slot = n; f.step.setXYZW(n, beat, much, b.feed, b.seed); f.going.setXYZ(n, bob, rock, b.look); f.leaning.setXYZ(n, f.lean * b.feed, f.sink * b.feed, whip); f.mesh.setMatrixAt(n++, m)
      })
      f.mesh.count = n
      f.mesh.instanceMatrix.needsUpdate = true
      f.step.needsUpdate = f.going.needsUpdate = f.leaning.needsUpdate = true
    }
  }
  return {
    group, step, flocks, people, celebrate, onSplash(f: typeof splash) { splash = f }, onLeap(f: typeof leapt) { leapt = f },
    /** Every animal on the ground right next to a spot, as something to bump into. */
    bodies(at: Spot): Body[] {
      const near: Body[] = []
      for (const f of flocks) {
        const wide = WIDE[f.kind]
        if (wide) for (const b of f.list) if (b.shown > 0.5 && Math.abs(b.x - at.x) < 2 && Math.abs(b.z - at.z) < 2 && (f.kind !== 'gull' || !b.path)) near.push({ x: b.x, z: b.z, turn: b.turn, wide: f.young ? wide * BABIES[f.kind]!.size : wide, half: Math.max(0, (f.life?.long ?? 0.3) * 0.5 - (f.young ? wide * BABIES[f.kind]!.size : wide)), tall: f.size * 0.8 })
      }
      return near
    },
    /** Food on the ground: the nearest few animals come for it. Says how many. */
    invite(at: Spot, seconds: number) {
      const close = flocks.filter((f) => SNACKS.includes(f.kind) && !f.young).flatMap((f) => f.list.filter((b) => b.shown > 0.9).map((b) => ({ b, long: LAND[f.kind]!.long, d: Math.hypot(b.x - at.x, b.z - at.z) }))).filter((o) => o.d < 38).sort((a, b) => a.d - b.d).slice(0, 5)
      close.forEach(({ b, long }, i) => {
        // each gets a side of its own, somewhere it can stand
        const r = long * 0.55 + 0.35, first = Math.atan2(close[0].b.z - at.z, close[0].b.x - at.x) + (i * TAU) / close.length
        let a = first
        for (let k = 0; k < 9 && !ok(at.x + Math.cos(a) * r, at.z + Math.sin(a) * r, 0.2); k++) a = first + ((k % 2 ? 1 : -1) * (k + 2) * 0.17)
        b.lure = { x: at.x + Math.cos(a) * r, z: at.z + Math.sin(a) * r, until: uniforms.uTime.value + seconds, food: true, side: b.seed > 0.5 ? 1 : -1 }
        b.play = 0; if (b.wait > 0) b.wait = 0.1 + i * 0.25
      })
      return close.length
    },
    /** The animal or person nearest a point on screen, measured by `project`. */
    pick(project: (p: Vector3) => number) {
      let best: { kind: Species | 'person'; tall: number; being: { x: number; z: number; hop: number } } | null = null, near = 30
      for (const f of flocks) f.list.forEach((b) => {
        if (b.shown < 0.5 || b.slot < 0) return
        f.mesh.getMatrixAt(b.slot, m)
        const d = project(point.setFromMatrixPosition(m).addScaledVector(toUp(point), f.size * 0.8))
        if (d < near) { near = d; best = { kind: f.kind, tall: f.size, being: b } }
      })
      for (const w of people.everyone) {
        const d = project(toWorld(w.x, w.z, ground(w.x, w.z) + 1.1, point))
        if (d < near) { near = d; best = { kind: 'person', tall: 1.4, being: w } }
      }
      return best as { kind: Species | 'person'; tall: number; being: { x: number; z: number; hop: number } } | null
    },
    startle() { for (const f of flocks) for (const b of f.list) if (b.shown > 0.5) b.hop = 0.6 + Math.random() * 0.4; for (const w of people.everyone) if (Math.random() < 0.7) w.hop = 1 },
  }
}
const up = new Vector3(), centre = new Vector3(0, -R, 0)
const toUp = (p: Vector3) => up.copy(p).sub(centre).normalize()
