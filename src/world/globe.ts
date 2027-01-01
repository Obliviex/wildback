// The planet is a real sphere. The town is laid out flat, in x (east) and z (south), and wrapped onto the top of it.
import { Matrix4, Quaternion, Vector3 } from 'three'
import { CITIES, placeOf, plan, raw } from './plan.ts'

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
/** How far a spot is from the edge of a pool: below 0 in the water. */
function rim(x: number, z: number) {
  const o = plan.pool, dx = x - o.x, dz = z - o.z, t = Math.atan2(dz / o.b, dx / o.a), k = 1 + o.wob * (Math.sin(t * 2 + o.ph) * 0.6 + Math.sin(t * 3 + o.ph * 2.3) * 0.55 + Math.sin(t * 5 + o.ph * 4.1) * 0.25), a = o.a * k, b = o.b * k
  const u = dx / a, v = dz / b, r = Math.hypot(u, v)
  return r < 1e-3 ? -Math.min(a, b) : (r * (r - 1)) / Math.hypot(u / a, v / b)
}
/** The middle of a big river. */
export const riverZ = (x: number) => plan.pool.z + plan.wave * Math.sin(x * plan.freq + plan.phase)
/** How far inland a spot is: below 0 in the sea, a lake or a big river. Far from any water it only says so. */
export function shore(x: number, z: number) {
  switch (plan.kind) {
    case 'bay': return seaside(x) - z
    case 'lake': case 'oasis': return rim(x, z)
    case 'island': return -rim(x, z)
    case 'river': return Math.abs(z - riverZ(x)) / Math.hypot(1, plan.wave * plan.freq * Math.cos(x * plan.freq + plan.phase)) - plan.pool.b
    default: return 50
  }
}
const seaside = (x: number) => plan.mid + plan.wave * Math.sin(x * plan.freq + plan.phase) + Math.min((x / 45) ** 2, plan.cap) * plan.curve
let front: Float32Array | null = null, frontOf = -1
/** The front of town: where the land ends, going south from the middle. Where there is no water, a line across town that the main street follows. */
export function coast(x: number) {
  if (plan.kind === 'bay') return seaside(x)
  if (plan.kind === 'river') return riverZ(x) - plan.pool.b * Math.hypot(1, plan.wave * plan.freq * Math.cos(x * plan.freq + plan.phase))
  if (!hasFront()) return plan.mid + plan.wave * Math.sin(x * plan.freq + plan.phase)
  if (!front || frontOf !== plan.city) {
    front = new Float32Array(281); frontOf = plan.city
    const o = plan.pool, isle = plan.kind === 'island', f = front, edge = (X: number) => { for (let k = 0; k < 400; k++) { const z = isle ? o.z + o.b * 1.4 - k * 0.5 : o.z - o.b * 1.4 + k * 0.5; if (isle ? z < o.z : z > o.z) return NaN; if (isle ? rim(X, z) < 0 : rim(X, z) < 0) { let a = isle ? z + 0.5 : z - 0.5, b = z; for (let q = 0; q < 14; q++) { const m = (a + b) / 2; if (rim(X, m) < 0) b = m; else a = m } return b } } return NaN }
    const reach = o.a * 0.84
    for (let i = 0; i < 281; i++) f[i] = edge(Math.min(o.x + reach, Math.max(o.x - reach, i - 140)))
    for (let i = 1; i < 281; i++) if (Number.isNaN(f[i])) f[i] = f[i - 1]
    for (let i = 279; i >= 0; i--) if (Number.isNaN(f[i])) f[i] = f[i + 1]
  }
  const t = clamp(x + 140, 0, 279.999), i = Math.floor(t)
  return front[i] + (front[i + 1] - front[i]) * (t - i)
}
const hasFront = () => plan.kind === 'lake' || plan.kind === 'island' || plan.kind === 'oasis'
/** A spot a given way inland from the front, or nothing where the shore bends away and that spot is really somewhere else. */
export function along(x: number, d: number): { x: number; z: number } | null {
  const z = coast(x) - d
  return plan.kind === 'bay' || Math.abs(shore(x, z) - d) < 0.9 + Math.abs(d) * 0.2 ? { x, z } : null
}
export const streamX = (z: number) => plan.stream + plan.bend * Math.sin(z * plan.twist + plan.lean)
/** Where the stream ends: at the water it runs into, or wherever it leaves town. */
export const mouth = () => (plan.to < 900 ? plan.to : coast(streamX(coast(plan.stream))) + 5)
let ends = 0, endsOf = -1
/** How far a spot is from the middle of the stream. Nowhere near it in a city that has none. */
export function brook(x: number, z: number) {
  if (plan.kind === 'bay') return Math.abs(x - streamX(z))
  if (plan.from > plan.to) return 999
  if (endsOf !== plan.city) { endsOf = plan.city; ends = mouth() }
  return z > ends ? 999 : Math.abs(x - streamX(z))
}

const turned = [0, 0, 0]
/** How high the planet itself is in a direction, before anybody built a city there. Marisol Bay lies at the very top. */
export function farAt(x: number, y: number, z: number) {
  const f = 3.1
  const n = noise(x * f + 9, y * f + 4, z * f + 7) * 0.62 + noise(x * f * 2.3 + 3, y * f * 2.3, z * f * 2.3 + 5) * 0.27 + noise(x * 13, y * 13, z * 13) * 0.11
  const v = (n - 0.49) * 60
  return v < 0 ? Math.max(-6, v) : 0.8 + v * 0.8
}
/** Turns a direction as seen from the city you are in into one on the planet. */
export function onPlanet(x: number, y: number, z: number, out = turned) {
  const [e, u, s] = plan.turned
  out[0] = e[0] * x + u[0] * y + s[0] * z; out[1] = e[1] * x + u[1] * y + s[1] * z; out[2] = e[2] * x + u[2] * y + s[2] * z
  return out
}
function farHeight(d: Vector3) { const [x, y, z] = onPlanet(d.x, d.y, d.z); return farAt(x, y, z) }
/** Long dunes with a sharp crest. */
const dunes = (x: number, z: number) => 1 - Math.abs(noise(x * 0.034 + plan.shift, 6, z * 0.06) * 2 - 1)
function townHeight(x: number, z: number) {
  const d = shore(x, z), kind = plan.kind
  if (d < 0) { const sea = Math.max(-6, d * 0.24); return plan.islet ? Math.max(sea, -6 + 8.8 * smooth(14, 4, Math.hypot(x - plan.light.x, z - plan.light.z))) : sea }
  let h = Math.min(d, 11) * 0.14
  if (kind === 'bay') {
    const hills = smooth(plan.hillFrom, plan.hillTo, d)
    h += hills * (plan.hillUp + plan.hillRough * noise(x * 0.05 + 20 + plan.shift, 0, z * 0.05 + 20)) + smooth(20, 40, d) * (noise(x * 0.09 + plan.shift, 3, z * 0.09) * 1.6)
    // the lighthouse headland
    if (!plan.islet) h += 6.5 * smooth(12.5, 4, Math.hypot(x - plan.light.x, z - plan.light.z))
  } else {
    const r = Math.hypot(x, z), low = noise(x * 0.05 + 20 + plan.shift, 0, z * 0.05 + 20), fine = noise(x * 0.09 + plan.shift, 3, z * 0.09)
    if (kind === 'lake' || kind === 'river') h += smooth(plan.hillFrom, plan.hillTo, kind === 'lake' ? r : Math.max(Math.abs(z), r * 0.8)) * (plan.hillUp + plan.hillRough * low) + smooth(14, 34, d) * fine * 1.6
    else if (kind === 'island') { const c = Math.hypot(x - plan.crest.x, (z - plan.crest.z) * 1.1); h += smooth(44, 3, c) * plan.hillUp * (0.86 + 0.28 * low) * smooth(4, 22, d) + smooth(18, 36, d) * fine * 1.3 }
    else if (kind === 'valley') { const c = Math.abs(x - streamX(z)); h += smooth(plan.hillFrom, plan.hillTo, c) * (plan.hillUp + plan.hillRough * low) + smooth(9, 22, c) * (1.5 + fine * 1.5) + (60 - z) * 0.022 }
    else if (kind === 'hill') { const c = Math.hypot(x - plan.crest.x, z - plan.crest.z); h += smooth(86, 9, c) * plan.hillUp + smooth(14, 40, c) * fine * 1.6 + smooth(84, 130, c) * plan.hillRough * low }
    else if (kind === 'woods') h += (plan.hillUp + plan.hillRough * 0.6 * fine) * Math.max(0, low - 0.25) * 1.6 * smooth(8, 24, Math.hypot(x - plan.crest.x, z - plan.crest.z)) * smooth(3, 22, Math.abs(x - streamX(z))) + 0.6 + (80 - z) * 0.018
    else if (kind === 'oasis') h += smooth(48, 92, r) * (plan.hillUp * dunes(x, z) + 2) + smooth(20, 44, d) * fine * 1.2
    h = Math.max(h, Math.min(d, 11) * 0.12)
  }
  const s = brook(x, z)
  return s > 5 ? h : h - smooth(4.4, 1.4, s) * Math.min(1.1, h + 0.4)
}
/** How far a spot is from that path. Round an island it is a ring. */
export const lane = (x: number, z: number) => plan.kind === 'island' ? Math.abs(-shore(x, z) - 11 - 2.5 * Math.sin(Math.atan2(x, z) * 5 + plan.phase)) : Math.abs(x - channel(z))
/** How far from the middle of things a spot feels, in the same measure as the distance from a shore. */
export const inland = (x: number, z: number) => plan.wet ? shore(x, z) : Math.hypot(x, z) * 0.85 + 8
/** The sandy path that winds over the bottom of the water. */
export const channel = (z: number) => plan.kind === 'bay' ? 7 + 9 * Math.sin(z * 0.06 + plan.phase + 0.6) + 3 * Math.sin(z * 0.13 + plan.lean) : plan.kind === 'island' ? 5 + 8 * Math.sin(z * 0.06 + plan.phase) : plan.kind === 'river' ? 8 * Math.sin(z * 0.09 + plan.phase) : plan.pool.x + plan.pool.b * 0.3 * Math.sin(z * 0.1 + plan.phase)
/** How high the sea floor really is. `height` stays the gentle shelf that the waves are worked out from. */
export function bed(x: number, z: number) {
  const h = height(x, z), out = -shore(x, z), r = Math.hypot(x, z)
  if (out <= 1 || r > 137) return h
  const drop = smooth(4, plan.shelf, out), hills = (5.6 * smooth(0.4, 0.74, noise(x * 0.052 + 7 + plan.shift, 5, z * 0.052)) + 1.5 * noise(x * 0.16, 9, z * 0.16) - 0.6) * (plan.deep / 9.6)
  const path = smooth(7, 2.2, lane(x, z)), low = -0.24 * Math.min(out, 6) - plan.deep * drop
  let b = Math.min(-0.2, mix(low + hills * drop, low - 0.7 * drop, path))
  // the lighthouse rock goes all the way down
  if (plan.islet && Math.hypot(x - plan.light.x, z - plan.light.z) < 16) b = Math.max(b, h < -2 ? h + (h + 2) * 1.4 : h)
  return r > 100 ? mix(b, h, smooth(100, 137, r)) : b
}
const dv = new Vector3()
/** The other cities as they lie around this one: which way each is, its own east and south, how big its picture is and how high it stands. */
export type Neighbour = { city: number; up: number[]; east: number[]; south: number[]; size: number; level: number }
let round: Neighbour[] = [], roundOf = -1
export function neighbours(): Neighbour[] {
  if (roundOf === plan.city) return round
  roundOf = plan.city; round = []
  const [e, u, s] = plan.turned, into = (v: number[]) => new Vector3(v[0] * e[0] + v[1] * e[1] + v[2] * e[2], v[0] * u[0] + v[1] * u[1] + v[2] * u[2], v[0] * s[0] + v[1] * s[1] + v[2] * s[2])
  for (let city = 0; city < CITIES; city++) {
    if (city === plan.city) continue
    const p = placeOf(city), up = into(p), south = into([p[3], p[4], p[5]]), far = Math.acos(clamp(up.y, -1, 1)) * R, size = clamp((far - 145) / 100, 0.42, 0.6), least = 145 + size * 96
    if (far < least) { const flat = Math.hypot(up.x, up.z), t = least / R; up.set((up.x / flat) * Math.sin(t), Math.cos(t), (up.z / flat) * Math.sin(t)) } // a close one moves over a little, clear of the streets you are in
    south.addScaledVector(up, -south.dot(up)).normalize()
    const east = new Vector3().crossVectors(up, south)
    round.push({ city, up: up.toArray(), east: east.toArray(), south: south.toArray(), size, level: clamp(farHeight(up), 1.2, 9) })
  }
  return round
}
/** Level ground under each of those cities. */
function padded(d: Vector3, h: number) {
  for (const o of neighbours()) { const c = d.x * o.up[0] + d.y * o.up[1] + d.z * o.up[2]; if (c > 0.985) { const r = Math.acos(Math.min(1, c)) * R / (o.size * 96); if (r < 1.35) h = mix(o.level, h, smooth(0.98, 1.35, r)) } }
  return h
}
export function height(x: number, z: number) {
  const r = Math.hypot(x, z)
  if (r < 100) return townHeight(x, z)
  let far = farHeight(dirAt(x, z, dv))
  if (r > 146) far = padded(dv, far)
  // open water all round an island, and a river that goes on until it is lost between the hills
  if (plan.kind === 'island' && r < 215) far = Math.min(far, mix(-4, far, smooth(160, 215, r)))
  else if (plan.kind !== 'bay' && r < 190) far = Math.max(far, mix(1.4, far, smooth(137, 190, r))) // and no stray sea at the gates of an inland town
  if (plan.kind === 'river' && r < 300) { const out = shore(x, z), cut = (out < 0 ? Math.max(-6, out * 0.24) : out * 0.5) + smooth(210, 300, r) * 30; far = Math.min(far, cut) }
  return r > 137 ? far : mix(townHeight(x, z), far, smooth(100, 137, r))
}
