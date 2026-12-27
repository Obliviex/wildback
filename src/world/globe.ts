// The planet is a real sphere. The town is laid out flat, in x (east) and z (south), and wrapped onto the top of it.
import { Matrix4, Quaternion, Vector3 } from 'three'
import { plan, raw } from './plan.ts'

export const R = 680
/** How far the detailed ground reaches from the middle of town. */
export const PATCH = 140

/** Chance, but the same every time in the same city. */
export const rng = (seed: number) => raw(seed + plan.salt)

export const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v))
export const mix = (a: number, b: number, t: number) => a + (b - a) * t
export const smooth = (a: number, b: number, v: number) => {
  const t = clamp((v - a) / (b - a))
  return t * t * (3 - 2 * t)
}

const hash = (x: number, y: number, z: number) => {
  let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 2147483647 - 61)
  h = Math.imul(h ^ (h >>> 13), 1274126177)
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296
}
export function noise(x: number, y: number, z: number) {
  const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z)
  const a = x - X, b = y - Y, c = z - Z, u = a * a * (3 - 2 * a), v = b * b * (3 - 2 * b), w = c * c * (3 - 2 * c)
  // written out, since this runs millions of times while the world is built
  const low = mix(mix(hash(X, Y, Z), hash(X + 1, Y, Z), u), mix(hash(X, Y + 1, Z), hash(X + 1, Y + 1, Z), u), v)
  return mix(low, mix(mix(hash(X, Y, Z + 1), hash(X + 1, Y, Z + 1), u), mix(hash(X, Y + 1, Z + 1), hash(X + 1, Y + 1, Z + 1), u), v), w)
}

const UP = new Vector3(0, 1, 0)
export function dirAt(x: number, z: number, out = new Vector3()) {
  const r = Math.hypot(x, z)
  if (r < 1e-6) return out.copy(UP)
  const a = r / R, s = Math.sin(a) / r
  return out.set(x * s, Math.cos(a), z * s)
}
export const toWorld = (x: number, z: number, h: number, out = new Vector3()) => {
  dirAt(x, z, out).multiplyScalar(R + h)
  out.y -= R
  return out
}
export function fromWorld(p: Vector3): [number, number] {
  const y = p.y + R, r = Math.hypot(p.x, p.z)
  if (r < 1e-6) return [0, 0]
  const k = (Math.atan2(r, y) * R) / r
  return [p.x * k, p.z * k]
}

const q1 = new Quaternion(), q2 = new Quaternion(), v1 = new Vector3(), v2 = new Vector3(), v3 = new Vector3()
/** Stands something on the ground at x, z, turned by `turn`. */
export function stand(x: number, z: number, h: number, turn = 0, sx = 1, sy = sx, sz = sx, out = new Matrix4()) {
  q1.setFromUnitVectors(UP, dirAt(x, z, v1))
  q2.setFromAxisAngle(UP, turn)
  return out.compose(toWorld(x, z, h, v2), q1.multiply(q2), v3.set(sx, sy, sz))
}

// ---- The lie of the land ----
export const coast = (x: number) => plan.mid + plan.wave * Math.sin(x * plan.freq + plan.phase) + Math.min((x / 45) ** 2, plan.cap) * plan.curve
export const streamX = (z: number) => plan.stream + plan.bend * Math.sin(z * plan.twist + plan.lean)

function farHeight(d: Vector3) {
  const f = 3.1
  const n = noise(d.x * f + 9, d.y * f + 4, d.z * f + 7) * 0.62 + noise(d.x * f * 2.3 + 3, d.y * f * 2.3, d.z * f * 2.3 + 5) * 0.27 + noise(d.x * 13, d.y * 13, d.z * 13) * 0.11
  const v = (n - 0.49) * 60
  return v < 0 ? Math.max(-6, v) : 0.8 + v * 0.8
}
function townHeight(x: number, z: number) {
  const d = coast(x) - z
  if (d < 0) { const sea = Math.max(-6, d * 0.24); return plan.islet ? Math.max(sea, -6 + 8.8 * smooth(14, 4, Math.hypot(x - plan.light.x, z - plan.light.z))) : sea }
  let h = Math.min(d, 11) * 0.14
  const hills = smooth(plan.hillFrom, plan.hillTo, d)
  h += hills * (plan.hillUp + plan.hillRough * noise(x * 0.05 + 20 + plan.shift, 0, z * 0.05 + 20)) + smooth(20, 40, d) * (noise(x * 0.09 + plan.shift, 3, z * 0.09) * 1.6)
  // the lighthouse headland
  if (!plan.islet) h += 6.5 * smooth(12.5, 4, Math.hypot(x - plan.light.x, z - plan.light.z))
  const s = Math.abs(x - streamX(z))
  return h - smooth(4.4, 1.4, s) * Math.min(1.1, h + 0.4)
}
/** The sandy path that winds over the bottom of the bay. */
export const channel = (z: number) => 7 + 9 * Math.sin(z * 0.06 + plan.phase + 0.6) + 3 * Math.sin(z * 0.13 + plan.lean)
/** How high the sea floor really is. `height` stays the gentle shelf that the waves are worked out from. */
export function bed(x: number, z: number) {
  const h = height(x, z), out = z - coast(x), r = Math.hypot(x, z)
  if (out <= 1 || r > 137) return h
  const drop = smooth(4, 30, out), hills = 5.6 * smooth(0.4, 0.74, noise(x * 0.052 + 7 + plan.shift, 5, z * 0.052)) + 1.5 * noise(x * 0.16, 9, z * 0.16) - 0.6
  const path = smooth(7, 2.2, Math.abs(x - channel(z))), low = -0.24 * Math.min(out, 6) - 9.6 * drop
  let b = Math.min(-0.2, mix(low + hills * drop, low - 0.7 * drop, path))
  // the lighthouse rock goes all the way down
  if (plan.islet && Math.hypot(x - plan.light.x, z - plan.light.z) < 16) b = Math.max(b, h < -2 ? h + (h + 2) * 1.4 : h)
  return r > 100 ? mix(b, h, smooth(100, 137, r)) : b
}
const dv = new Vector3()
export function height(x: number, z: number) {
  const r = Math.hypot(x, z)
  if (r < 100) return townHeight(x, z)
  const far = farHeight(dirAt(x, z, dv))
  return r > 137 ? far : mix(townHeight(x, z), far, smooth(100, 137, r))
}
