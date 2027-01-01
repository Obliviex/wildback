// Under the bay: cliffs with green lids, drowned ruins, kelp and coral, the fish that live there, and the trash somebody dropped in.
import { AdditiveBlending, BufferAttribute, BufferGeometry, Color, DoubleSide, Group, IcosahedronGeometry, InstancedBufferAttribute, InstancedBufferGeometry, InstancedMesh, Matrix4, Mesh, Points, ShaderMaterial, Vector3, type DataTexture } from 'three'
import { bed, channel, clamp, coast, mix, noise, PATCH, R, rng, smooth, stand, toWorld, lane, shore } from './globe.ts'
import { floorOf } from './ground.ts'
import { DEEP_GLSL, DEEP_VIEW, GLSL, lookAgain, material, thin, uniforms } from './heal.ts'
import { LIGHTHOUSE, PIERS, RIG, type Spot, BRIDGES } from './layout.ts'
import { plan } from './plan.ts'
import { Shape, type V3 } from './shape.ts'

/** Something solid under water: a ball, or a post when `tall` is set. `y` is its middle, below 0 is under water. */
type Lump = Spot & { y: number; r: number; tall?: number }
export const LUMPS: Lump[] = []
/** Whether something this big fits here. */
export const roomFor = (x: number, y: number, z: number, r: number) => y - r > bed(x, z) && !LUMPS.some((l) => { const dy = l.tall ? Math.max(0, Math.abs(y - l.y) - l.tall) : y - l.y; return (l.x - x) ** 2 + dy * dy + (l.z - z) ** 2 < (l.r + r) ** 2 })
/** Moves a swimmer out of whatever they have bumped into. */
export function ease(p: { x: number; y: number; z: number }, r: number) {
  for (let n = 0; n < 3; n++) for (const l of LUMPS) {
    const far = l.r + r, dx = p.x - l.x, dz = p.z - l.z
    if (Math.abs(dx) > far || Math.abs(dz) > far) continue
    const dy = l.tall ? Math.sign(p.y - l.y) * Math.max(0, Math.abs(p.y - l.y) - l.tall) : p.y - l.y, d = Math.hypot(dx, dy, dz)
    if (d >= far || d < 1e-4) continue
    const k = far / d - 1
    p.x += dx * k; p.y += dy * k; p.z += dz * k
  }
}

// ---- Shapes ----
type Dab = { p: number[]; n: number[]; c: number[] }
const dab = (): Dab => ({ p: [], n: [], c: [] })
const tint = new Color()
/** A soft blade or leaf along a line of points, `wide` at each; lit as if it faced mostly up. */
function leaf(d: Dab, line: V3[], wide: number[], side: V3, low: Color, high: Color, lit: V3 = [0, 1, 0]) {
  const at = (i: number, s: number) => [line[i][0] + side[0] * wide[i] * s, line[i][1] + side[1] * wide[i] * s, line[i][2] + side[2] * wide[i] * s]
  for (let i = 0; i + 1 < line.length; i++) {
    const quad: [number, number][] = [[i, -1], [i, 1], [i + 1, 1], [i, -1], [i + 1, 1], [i + 1, -1]]
    for (const [k, s] of quad) { d.p.push(...at(k, s)); d.n.push(lit[0] + side[0] * s * 0.5, lit[1], lit[2] + side[2] * s * 0.5); tint.copy(low).lerp(high, k / (line.length - 1)).multiplyScalar(s > 0 ? 1.06 : 0.92); d.c.push(tint.r, tint.g, tint.b) }
  }
}
const done = (d: Dab) => new BufferGeometry().setAttribute('position', new BufferAttribute(new Float32Array(d.p), 3)).setAttribute('normal', new BufferAttribute(new Float32Array(d.n), 3)).setAttribute('color', new BufferAttribute(new Float32Array(d.c), 3))
/** A round stem along points, each with its own radius and colour. */
function stem(d: Dab, line: V3[], r: number[], cs: Color[], sides = 6) {
  const T = new Vector3(), S = new Vector3(), U = new Vector3(), rings = line.map((q, i) => {
    const a = line[Math.max(0, i - 1)], b = line[Math.min(line.length - 1, i + 1)]
    T.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize(); S.set(T.y > 0.95 ? 1 : T.y, T.y > 0.95 ? 0 : -T.x, 0).addScaledVector(T, -S.dot(T)); if (S.lengthSq() < 1e-4) S.set(1, 0, 0); S.normalize(); U.crossVectors(T, S)
    return Array.from({ length: sides }, (_, k) => { const g = (k / sides) * 6.2832, x = Math.cos(g), y = Math.sin(g), n = [S.x * x + U.x * y, S.y * x + U.y * y, S.z * x + U.z * y]; return { p: [q[0] + n[0] * r[i], q[1] + n[1] * r[i], q[2] + n[2] * r[i]], n, c: cs[i] } })
  })
  const put = (v: (typeof rings)[0][0]) => { d.p.push(...v.p); d.n.push(...v.n); d.c.push(v.c.r, v.c.g, v.c.b) }
  for (let i = 0; i + 1 < rings.length; i++) for (let k = 0; k < sides; k++) { const m = (k + 1) % sides, a = rings[i][k], b = rings[i][m], c = rings[i + 1][m], e = rings[i + 1][k]; put(a); put(b); put(c); put(a); put(c); put(e) }
}
const C = (h: string) => new Color(h)

/** Tall kelp: a rope of a stem with pairs of ruffled leaves all the way up. */
function kelp(seed: number, tall: number, low: string, high: string) {
  const r = rng(seed), d = dab(), a = C(low), b = C(high)
  for (let s = 0; s < 3; s++) {
    const h = tall * (1 - s * 0.24), ox = Math.cos(s * 2.3 + seed) * 0.34 * Math.min(1, s), oz = Math.sin(s * 2.3 + seed) * 0.34 * Math.min(1, s), n = Math.round(h * 2.6), line: V3[] = [], bend = r() * 6.28
    for (let i = 0; i <= 8; i++) { const t = i / 8; line.push([ox + Math.cos(bend) * t * t * 0.5, t * h, oz + Math.sin(bend) * t * t * 0.5]) }
    stem(d, line, line.map((_, i) => 0.045 - i * 0.004), line.map((_, i) => a.clone().lerp(b, i / 12)), 5)
    for (let i = 1; i < n; i++) for (const side of [0, Math.PI]) {
      const t = i / n, turn = i * 1.35 + side + r() * 0.5, y = t * h, x = ox + Math.cos(bend) * t * t * 0.5, z = oz + Math.sin(bend) * t * t * 0.5, long = (0.86 - 0.4 * t) * (0.8 + r() * 0.4), cx = Math.cos(turn), cz = Math.sin(turn), up = 0.32 + r() * 0.25
      const mid = a.clone().lerp(b, t * 0.8 + r() * 0.2), tip = b.clone().lerp(C('#f3f7a0'), 0.12 + t * 0.2)
      leaf(d, [0, 0.3, 0.65, 1].map((k): V3 => [x + cx * long * k, y + long * up * Math.sin(k * 2.2), z + cz * long * k]), [0.03, 0.23, 0.25, 0.04].map((w) => w * (1.1 - t * 0.35)), [-cz, 0.25, cx], mid, tip, [cx * 0.5, 0.8, cz * 0.5])
    }
  }
  return done(d)
}
/** A giant leaf like a parasol, standing on one stem. */
function parasol(seed: number, high: number, wide: number) {
  const r = rng(seed), d = dab(), dark = C('#1d6b3c'), light = C('#9fd03a'), rim = C('#d8ee6a'), n = 26, lean = r() * 6.28, tx = Math.cos(lean) * high * 0.12, tz = Math.sin(lean) * high * 0.12
  stem(d, [0, 0.35, 0.7, 1].map((t): V3 => [tx * t * t, high * t, tz * t * t]), [0.13, 0.08, 0.07, 0.16], [dark, dark, C('#3f8f3f'), light], 7)
  const ring = (k: number, i: number): V3 => { const a = (i / n) * 6.2832, notch = i % n === 0 ? 0.35 : 1, w = wide * k * (1 + 0.05 * Math.sin(a * 5 + seed)) * (k > 0.5 ? notch : 1); return [tx + Math.cos(a) * w, high + 0.02 + wide * (0.16 * k - 0.12 * k ** 4 + 0.035 * Math.sin(a * 6) * k), tz + Math.sin(a) * w] }
  const ks = [0.02, 0.35, 0.72, 1], cs = [light, C('#6cb535'), C('#4c9c37'), rim]
  for (const under of [0, 1]) for (let j = 0; j + 1 < ks.length; j++) for (let i = 0; i < n; i++) {
    const q = [[j, i], [j + 1, i + 1], [j + 1, i], [j, i], [j, i + 1], [j + 1, i + 1]]
    for (const [a, b] of under ? q : [...q].reverse()) { const p = ring(ks[a], b); d.p.push(p[0], p[1] - under * 0.03, p[2]); d.n.push(0, under ? -1 : 1, 0); tint.copy(cs[a]).multiplyScalar((under ? 0.55 : 1) * (b % 2 ? 0.88 : 1.06)); d.c.push(tint.r, tint.g, tint.b) }
  }
  return done(d)
}
/** Lamps of the deep: closed cups of petals on thin stalks, lit from inside. */
function lamps(seed: number, low: string, high: string) {
  const r = rng(seed), d = dab(), g = C('#2f7d3a'), a = C(low), b = C(high)
  for (let i = 0; i < 6; i++) {
    const t = i * 2.4 + r(), out = 0.12 + r() * 0.35, h = 0.55 + r() * 0.95, x = Math.cos(t) * out, z = Math.sin(t) * out, s = 0.13 + r() * 0.1
    stem(d, [0, 0.5, 1].map((k): V3 => [x * (0.3 + 0.7 * k), h * k, z * (0.3 + 0.7 * k)]), [0.022, 0.016, 0.03], [g, g, a], 4)
    for (let k = 0; k < 6; k++) { const q = (k / 6) * 6.2832, cx = Math.cos(q), cz = Math.sin(q); leaf(d, [[x, h, z], [x + cx * s * 0.75, h + s * 0.7, z + cz * s * 0.75], [x + cx * s * 0.62, h + s * 1.6, z + cz * s * 0.62], [x + cx * s * 0.8, h + s * 2.1, z + cz * s * 0.8]], [s * 0.2, s * 0.62, s * 0.5, 0.01], [-cz, 0, cx], a, b, [cx * 0.6, 0.6, cz * 0.6]) }
    if (i % 2) leaf(d, [[x, 0, z], [x * 1.8, h * 0.35, z * 1.8], [x * 3, h * 0.42, z * 3]], [0.03, 0.09, 0.01], [-Math.sin(t), 0, Math.cos(t)], g, C('#8fce4b'))
  }
  return done(d)
}
/** Branching coral, flat like a fan or round like a bush. */
function branches(seed: number, flat: number, low: string, high: string) {
  const r = rng(seed), d = dab(), a = C(low), b = C(high)
  const grow = (x: number, y: number, z: number, way: number, up: number, long: number, thick: number, left: number) => {
    const e = way + (r() - 0.5) * 0.5, x2 = x + Math.cos(e) * Math.cos(up) * long, y2 = y + Math.sin(up) * long, z2 = z + Math.sin(e) * Math.cos(up) * long * flat, t = 1 - left / 5
    stem(d, [[x, y, z], [(x + x2) / 2 + (r() - 0.5) * long * 0.2, (y + y2) / 2, (z + z2) / 2], [x2, y2, z2]], [thick, thick * 0.85, thick * (left ? 0.72 : 0.9)], [a.clone().lerp(b, t), a.clone().lerp(b, t + 0.1), a.clone().lerp(b, Math.min(1, t + 0.25))], left > 2 ? 6 : 4)
    if (left) for (let k = 0, n = left > 3 ? 3 : 2; k < n; k++) grow(x2, y2, z2, flat < 0.5 ? (k % 2 ? 0 : Math.PI) + (r() - 0.5) * 0.7 : way + ((k + 0.5) / n - 0.5) * 4 + (r() - 0.5), clamp(up + (k === n - 1 ? 0.15 : -0.75) * (0.6 + r() * 0.6), 0.35, 1.45), long * (0.7 + r() * 0.16), thick * 0.72, left - 1)
  }
  grow(0, -0.05, 0, r() * 6.28, 1.45, 0.26, 0.085, 5)
  return done(d)
}
/** Fingers of sponge with glowing ends. */
function fingers(seed: number, low: string, mid: string, tip: string) {
  const r = rng(seed), d = dab(), a = C(low), m = C(mid), b = C(tip)
  for (let i = 0; i < 9; i++) {
    const t = i * 2.4, out = 0.09 * Math.sqrt(i), h = (1.7 - out * 2.4) * (0.65 + r() * 0.5), w = 0.075 + r() * 0.045, lean = 0.25 + r() * 0.35, x = Math.cos(t) * out, z = Math.sin(t) * out
    const line = [0, 0.3, 0.6, 0.82, 0.92, 0.98, 1].map((k): V3 => [x + Math.cos(t) * lean * k * k * h * 0.5, h * k, z + Math.sin(t) * lean * k * k * h * 0.5])
    stem(d, line, [w, w * 0.9, w, w * 1.2, w * 1.12, w * 0.7, 0.01], [a, a.clone().lerp(m, 0.5), m, m.clone().lerp(b, 0.45), b.clone().lerp(m, 0.2), b, b], 9)
  }
  return done(d)
}
/** Wavy round shelves, one above the other. */
function shelves(seed: number, low: string, high: string) {
  const r = rng(seed), d = dab(), a = C(low), b = C(high)
  for (let i = 0; i < 5; i++) {
    const y = 0.14 + i * 0.2, w = (0.85 - i * 0.1) * (0.7 + r() * 0.5), ox = (r() - 0.5) * 0.6, oz = (r() - 0.5) * 0.6, n = 18, f = r() * 6
    const at = (k: number, j: number): V3 => { const t = (j / n) * 6.2832, q = w * k * (1 + 0.13 * Math.sin(t * 3 + f) + 0.05 * Math.sin(t * 7)); return [ox + Math.cos(t) * q, y + k * k * 0.13 + Math.sin(t * 5 + f) * 0.045 * k, oz + Math.sin(t) * q] }
    for (let j = 0; j < n; j++) for (const [k0, k1] of [[0.03, 0.6], [0.6, 1]]) for (const [k, q] of [[k0, j], [k1, j + 1], [k1, j], [k0, j], [k0, j + 1], [k1, j + 1]]) { const p = at(k, q); d.p.push(...p); d.n.push(0, 1, 0); tint.copy(a).lerp(b, k * k).multiplyScalar(q % 2 ? 0.9 : 1.05); d.c.push(tint.r, tint.g, tint.b) }
    stem(d, [[ox * 0.4, 0, oz * 0.4], [ox, y, oz]], [0.1, 0.07], [a, a], 5)
  }
  return done(d)
}
/** Sea anemones: a crown of soft arms. */
function crown(seed: number, low: string, high: string) {
  const r = rng(seed), d = dab(), a = C(low), b = C(high)
  stem(d, [[0, -0.05, 0], [0, 0.16, 0], [0, 0.2, 0]], [0.17, 0.15, 0.02], [a, a, b], 9)
  for (let i = 0; i < 26; i++) { const t = i * 2.4, o = 0.03 + 0.11 * Math.sqrt(i / 26), l = 0.2 + r() * 0.13, x = Math.cos(t), z = Math.sin(t), f = o * 5; stem(d, [[x * o, 0.17, z * o], [x * (o + l * 0.3 * f), 0.17 + l * 0.75, z * (o + l * 0.3 * f)], [x * (o + l * 0.75 * f), 0.17 + l, z * (o + l * 0.75 * f)]], [0.02, 0.016, 0.022], [a.clone().lerp(b, 0.3), b, C('#fff3ea')], 4) }
  return done(d)
}
/** A tuft of sea grass. */
function tuft(seed: number, n: number, tall: number, low: string, high: string, wide = 0.035) {
  const r = rng(seed), d = dab(), a = C(low), b = C(high)
  for (let i = 0; i < n; i++) { const t = i * 2.4 + r(), o = r() * 0.34, h = tall * (0.55 + r() * 0.6), x = Math.cos(t) * o, z = Math.sin(t) * o, l = 0.12 + r() * 0.3, f = r() * 6.28; leaf(d, [[x, -0.05, z], [x + Math.cos(t) * l * 0.3 * h, h * 0.55, z + Math.sin(t) * l * 0.3 * h], [x + Math.cos(t) * l * h, h, z + Math.sin(t) * l * h]], [wide, wide * 0.9, 0.003], [Math.cos(f), 0, Math.sin(f)], a, b) }
  return done(d)
}
/** A great soft-edged stone. `lid` turns it into a cliff with a wide flat top on a narrower foot. */
function crag(seed: number, lid: boolean) {
  const g = new IcosahedronGeometry(1, lid ? 15 : 7), p = g.attributes.position, v = new Vector3(), col = new Float32Array(p.count * 3), a = C(seed % 2 ? '#7fa3b0' : '#8fa8aa')
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i)
    const n = noise(v.x * 1.3 + seed * 9, v.y * 1.3 + 4, v.z * 1.3 + seed) - 0.5, f = noise(v.x * 3.7 + seed, v.y * 3.7, v.z * 3.7 + 8) - 0.5, s = noise(v.x * 9 + seed, v.y * 5, v.z * 9) - 0.5
    if (lid) { // a waist, a brow that hangs over it, and a nearly level top
      const y = v.y, w = Math.hypot(v.x, v.z) || 1e-3, t = Math.atan2(v.z, v.x), reach = 1 + 0.24 * Math.sin(t * 2 + seed) + 0.13 * Math.sin(t * 3 + seed * 2)
      const out = mix(mix(0.95, 0.5, smooth(-0.9, 0.05, y)), 1.05, smooth(0.08, 0.62, y)) * reach + n * 0.42 + f * 0.17 + s * 0.05, round = Math.min(1, w * 1.75)
      p.setXYZ(i, (v.x / w) * out * round, (y > 0.55 ? 0.55 + (y - 0.55) * 0.28 : y) + f * 0.1 + n * 0.12 * round, (v.z / w) * out * round * 0.86)
    } else { const k = 0.88 + n * 0.62 + f * 0.2 + s * 0.05; p.setXYZ(i, v.x * k * 1.1, Math.max(-0.5, v.y * k * 0.72), v.z * k * 0.92) }
    tint.copy(a).multiplyScalar(0.86 + f * 0.4).toArray(col, i * 3)
  }
  g.deleteAttribute('uv'); g.setAttribute('color', new BufferAttribute(col, 3))
  // welded normals, so that it looks smooth
  g.computeVertexNormals()
  const sum = new Map<string, Vector3>(), nn = g.attributes.normal, key = (i: number) => `${Math.round(p.getX(i) * 500)},${Math.round(p.getY(i) * 500)},${Math.round(p.getZ(i) * 500)}`
  for (let i = 0; i < p.count; i++) { const k = key(i), s = sum.get(k); if (s) s.add(v.fromBufferAttribute(nn, i)); else sum.set(k, new Vector3().fromBufferAttribute(nn, i)) }
  for (let i = 0; i < p.count; i++) { const s = v.copy(sum.get(key(i))!).normalize(); nn.setXYZ(i, s.x, s.y, s.z) }
  return g
}

// ---- Fish ----
/** One fish, nose towards +z, 1 long. */
function fish() {
  const d = dab(), rings: [number, number, number][] = [[0.5, 0.01, 0.012], [0.42, 0.055, 0.085], [0.24, 0.092, 0.17], [0.02, 0.088, 0.185], [-0.2, 0.05, 0.11], [-0.34, 0.018, 0.04]], white = C('#ffffff')
  stem(d, rings.map(([z]): V3 => [0, 0, z]), rings.map(() => 1), rings.map(() => white), 8)
  for (let i = 0; i < d.p.length; i += 3) { // the round pipe becomes a body: thin across, tall in the middle
    const z = d.p[i + 2], k = rings.findIndex((q) => Math.abs(q[0] - z) < 1e-4)
    const x = d.p[i] * rings[k][1], y = d.p[i + 1] * rings[k][2]; d.p[i] = x; d.p[i + 1] = y
    const l = Math.hypot(d.n[i], d.n[i + 1] * 0.5) || 1; d.n[i] /= l; d.n[i + 1] = (d.n[i + 1] * 0.5) / l
    const eye = Math.abs(z - 0.42) < 1e-3 && Math.abs(y - 0.06) < 0.025 ? 0.05 : 1; d.c[i] = d.c[i + 1] = d.c[i + 2] = eye
  }
  const fin = (q: V3[], v: number) => { for (const p of q) { d.p.push(...p); d.n.push(1, 0.2, 0); d.c.push(v, v, v) } }
  fin([[0, 0.02, -0.31], [0, 0.17, -0.54], [0, 0.03, -0.45]], 0.8); fin([[0, -0.02, -0.31], [0, -0.03, -0.45], [0, -0.17, -0.54]], 0.8); fin([[0, 0.02, -0.31], [0, 0.03, -0.45], [0, -0.03, -0.45]], 0.8); fin([[0, 0.02, -0.31], [0, -0.03, -0.45], [0, -0.02, -0.31]], 0.8)
  fin([[0, 0.17, 0.12], [0, 0.27, -0.08], [0, 0.12, -0.2]], 0.75); fin([[0, -0.15, 0], [0, -0.1, -0.2], [0, -0.22, -0.14]], 0.75)
  for (const s of [-1, 1]) fin([[s * 0.085, -0.03, 0.2], [s * 0.19, -0.09, 0.06], [s * 0.085, -0.07, 0.1]], 0.85)
  return done(d)
}
type School = { x: number; z: number; y: number; rx: number; rz: number; n: number; speed: number; spread: number; tall: number; size: number; look: [string, string]; fat: number; ball?: boolean }
function makeFish(schools: School[]) {
  const one = fish(), g = new InstancedBufferGeometry(), n = schools.reduce((s, o) => s + o.n, 0), r = rng(903)
  for (const k of ['position', 'normal', 'color']) g.setAttribute(k, one.attributes[k])
  const way = new Float32Array(n * 4), own = new Float32Array(n * 4), more = new Float32Array(n * 4), top = new Float32Array(n * 3), low = new Float32Array(n * 3), order = Array.from({ length: n }, (_, i) => i).sort((a, b) => ((a * 7919) % 1009) - ((b * 7919) % 1009))
  let i = 0
  for (const s of schools) for (let k = 0; k < s.n; k++) {
    const q = order[i++], u = r() * 2 - 1, f = r()
    way.set([s.x, s.z, s.rx, s.rz], q * 4)
    // a ball of fish turns on the spot, wide at the top; the others follow each other round
    if (s.ball) { const h = r(), w = (0.45 + 0.75 * h ** 1.4) * Math.sqrt(0.5 + 0.5 * f); own.set([r() * 6.2832, s.y + (h - 0.5) * s.tall, s.rx * (w - 1), s.speed * (1.25 - 0.4 * h)], q * 4) }
    else own.set([u * s.spread / Math.max(s.rx, 2) + s.z, s.y + (r() - 0.5) * s.tall, (r() - 0.5) * s.spread * 0.8, s.speed], q * 4)
    more.set([s.size * (0.75 + r() * 0.5), s.fat, r() * 6.28, s.ball ? 1 : 0], q * 4)
    tint.set(s.look[0]).multiplyScalar(0.85 + r() * 0.3).toArray(top, q * 3); tint.set(s.look[1]).toArray(low, q * 3)
  }
  for (const [name, a, w] of [['aWay', way, 4], ['aOwn', own, 4], ['aMore', more, 4], ['aTop', top, 3], ['aLow', low, 3]] as const) g.setAttribute(name, new InstancedBufferAttribute(a, w))
  const diver = { value: new Vector3(0, 1e5, 0) }
  const mesh = new Mesh(g, new ShaderMaterial({
    side: DoubleSide, uniforms: { ...uniforms, uDiver: diver },
    vertexShader: `${GLSL} attribute vec3 color; attribute vec4 aWay, aOwn, aMore; attribute vec3 aTop, aLow; uniform vec3 uDiver; varying vec3 vC, vN, vAt; varying float vShine;
      vec3 place(vec2 q, float h){ float r = max(length(q), 1e-3), a = r / ${R.toFixed(1)}; return vec3(q.x / r * sin(a), cos(a), q.y / r * sin(a)) * (${R.toFixed(1)} + h) - vec3(0., ${R.toFixed(1)}, 0.); }
      vec3 path(float t){ float a = aOwn.x + t * aOwn.w; float w = aOwn.z + sin(t * .7 + aMore.z) * .25; return vec3(aWay.x + cos(a) * (aWay.z + w), aOwn.y + sin(t * .55 + aMore.z) * .3, aWay.y + sin(a) * (aWay.w + w)); }
      void main(){
        float t = uTime; vec3 a = path(t), b = path(t + .12); vec3 A = place(a.xz, a.y), B = place(b.xz, b.y), f = normalize(B - A);
        // they dart away from you, and close up again behind
        vec3 away = A - uDiver; float d = length(away), scare = exp(-d * d * .13); A += away / max(d, .05) * scare * 2.6; f = normalize(f + away / max(d, .05) * scare * .9);
        vec3 up = normalize(A + vec3(0., ${R.toFixed(1)}, 0.)), side = normalize(cross(up, f)), over = cross(f, side);
        vec3 p = position; p.y *= aMore.y; p.x *= mix(1., aMore.y, .5); float beat = t * (7. + aOwn.w * 6. + scare * 14.) + aMore.z * 5.; p.x += sin(beat + p.z * 5.) * .075 * smoothstep(.45, -.5, p.z);
        p *= aMore.x; vec3 W = A + side * p.x + over * p.y + f * p.z; vN = normalize(side * normal.x + over * normal.y + f * normal.z); vAt = W;
        vC = mix(aLow, aTop, smoothstep(-.06, .05, position.y)) * color; vShine = pow(max(0., sin(beat * .23 + aMore.z * 9.)), 12.);
        gl_Position = projectionMatrix * viewMatrix * vec4(W, 1.); }`,
    fragmentShader: `${GLSL}\n${DEEP_GLSL} varying vec3 vC, vN, vAt; varying float vShine;
      void main(){ vec3 n = normalize(vN), v = normalize(cameraPosition - vAt); if (dot(n, v) < 0.) n = -n; float s = smoothstep(-.1, .35, dot(n, uSunDir)); vec3 c = vC * mix(vec3(.42,.60,.72), vec3(1.25,1.2,1.08), s); c += vec3(.5,.65,.7) * vShine * s;
        float l = dot(c, vec3(.3,.55,.15)); c = mix(vec3(l), c, .45 + .55 * wakeOf(townXZ(vAt))); gl_FragColor = vec4(sunk(c, vAt), 1.);
        #include <colorspace_fragment>
      }`,
  }))
  mesh.frustumCulled = false
  return { mesh, diver, some(share: number) { g.instanceCount = Math.round(n * share) } }
}

// ---- The surface from below, sunbeams, and what drifts in the water ----
function makeCeiling() {
  const pos: number[] = [], idx: number[] = [], v = new Vector3(), round = 72, rows = 34
  for (let j = 0; j <= rows; j++) for (let i = 0; i < round; i++) { const r = 0.5 + 320 * (j / rows) ** 1.5, a = (i / round) * 6.2832; toWorld(Math.cos(a) * r, Math.sin(a) * r, 0, v); pos.push(v.x, v.y, v.z); if (j < rows) { const k = j * round + i, m = j * round + ((i + 1) % round); idx.push(k, m, k + round, m, m + round, k + round) } }
  const g = new BufferGeometry().setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.setIndex(idx)
  const mesh = new Mesh(g, new ShaderMaterial({
    side: DoubleSide, uniforms,
    vertexShader: 'varying vec3 vAt; void main(){ vAt = (modelMatrix * vec4(position, 1.)).xyz; gl_Position = projectionMatrix * viewMatrix * vec4(vAt, 1.); }',
    fragmentShader: `${GLSL}\n${DEEP_GLSL} varying vec3 vAt;
      void main(){
        vec3 to = vAt - cameraPosition; float d = length(to); vec3 v = to / max(d, 1e-3), up = seaUp(); vec2 q = townXZ(vAt); float t = uTime, u = max(dot(v, up), 0.);
        // long flat ripples that stretch out towards the horizon
        vec2 w = vec2(soft(q * .5 + t * .12), soft(q * .5 - t * .1 + 7.)) - .5; float a = soft(q * vec2(.42, 1.5) + w * 1.6 + t * vec2(.10, .22)), b = soft(q * vec2(1.1, 3.6) - w * 2. - t * vec2(.16, -.31)), rip = a * .62 + b * .38, line = smoothstep(.06, .0, abs(a - .5)) * .6 + smoothstep(.07, .0, abs(b - .52)) * .4;
        // lying flat it mirrors the deep; straight up you look out at the sky
        vec3 mirror = mix(vec3(.010,.150,.400), vec3(.030,.340,.660), smoothstep(.35, .68, rip)) + vec3(.04,.18,.22) * line; vec3 sky = mix(vec3(.08,.50,.80), vec3(.36,.82,.96), smoothstep(.42, .62, rip)) + vec3(.16,.22,.20) * line;
        float open = smoothstep(.50, .84, u + (rip - .5) * .34); vec3 c = mix(mirror, sky, open);
        vec3 n = normalize(v + vec3(w.x, 0., w.y) * .20 + vec3(b - .5, 0., a - .5) * .22), s = normalize(uSunDir + up * .75); float sun = max(dot(n, s), 0.);
        c += vec3(.95,1.02,.92) * (smoothstep(.978, .986, sun) * 1.1 + smoothstep(.93, .985, sun) * .28 + pow(sun, 9.) * .14);
        c = mix(vec3(dot(c, vec3(.3,.55,.15))) * vec3(.62,.86,.72), c, .4 + .6 * uPure);
        gl_FragColor = vec4(mix(c, seaGlow(v), 1. - exp(-pow(d / mix(16., 36., uPure), 1.5))), 1.);
        #include <colorspace_fragment>
      }`,
  }))
  mesh.frustumCulled = false
  return mesh
}
function makeBeams() {
  const N = 26, r = rng(77), corner: number[] = [], seed: number[] = [], idx: number[] = []
  for (let i = 0; i < N; i++) { const s = [r(), r(), r(), r()]; for (const c of [[-1, 0], [1, 0], [1, 1], [-1, 1]]) { corner.push(c[0], c[1], 0); seed.push(...s) } const k = i * 4; idx.push(k, k + 1, k + 2, k, k + 2, k + 3) }
  const g = new BufferGeometry().setAttribute('position', new BufferAttribute(new Float32Array(corner), 3)).setAttribute('aSeed', new BufferAttribute(new Float32Array(seed), 4)); g.setIndex(idx)
  const mesh = new Mesh(g, new ShaderMaterial({
    uniforms, transparent: true, depthWrite: false, side: DoubleSide, blending: AdditiveBlending,
    vertexShader: `${GLSL}\n${DEEP_VIEW} attribute vec4 aSeed; varying vec2 vU; varying float vK;
      void main(){ vec3 up = seaUp(); vec2 eye = townXZ(cameraPosition), cell = aSeed.xy * 56., q = eye + mod(cell - eye + 28., 56.) - 28.; float r = max(length(q), 1e-3), a = r / ${R.toFixed(1)};
        vec3 top = vec3(q.x / r * sin(a), cos(a), q.y / r * sin(a)) * ${R.toFixed(1)} - vec3(0., ${R.toFixed(1)}, 0.), down = -normalize(uSunDir + up * 1.1); float wide = .5 + aSeed.z * 1.7, reach = 9. + aSeed.w * 7.;
        vec3 mid = top + down * reach * position.y, side = normalize(cross(down, mid - cameraPosition)); vec3 p = mid + side * position.x * wide * (.55 + position.y * .8);
        float far = length(top - cameraPosition); vK = smoothstep(27., 15., far) * smoothstep(1.5, 6., length(mid - cameraPosition)) * (.45 + .55 * sin(uTime * (.22 + aSeed.z * .3) + aSeed.w * 40.)); vU = position.xy; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.); }`,
    fragmentShader: `uniform float uPure; varying vec2 vU; varying float vK; void main(){ float e = 1. - vU.x * vU.x; gl_FragColor = vec4(vec3(.50,.86,.84) * e * e * (1. - vU.y) * smoothstep(0., .3, vU.y) * max(vK, 0.) * .34 * (.35 + .65 * uPure), 1.); }`,
  }))
  mesh.frustumCulled = false; mesh.renderOrder = 6
  return mesh
}
/** Specks that hang in the water around you, and bubbles: from cracks in the sea floor and from you. */
function makeDrift(vents: { x: number; z: number; y: number }[]) {
  const SPECKS = 420, r = rng(31), seed = new Float32Array(SPECKS * 4).map(() => r())
  const motes = new Points(new BufferGeometry().setAttribute('position', new BufferAttribute(new Float32Array(SPECKS * 3), 3)).setAttribute('aSeed', new BufferAttribute(seed, 4)), new ShaderMaterial({
    uniforms, transparent: true, depthWrite: false,
    vertexShader: `uniform float uTime; attribute vec4 aSeed; varying float vA; void main(){ vec3 q = aSeed.xyz * 18. + vec3(sin(uTime * .17 + aSeed.w * 30.), sin(uTime * .13 + aSeed.w * 50.) + uTime * .05, cos(uTime * .15 + aSeed.w * 20.)) * .8; vec3 p = cameraPosition + mod(q - cameraPosition + 9., 18.) - 9.;
      vec4 v = viewMatrix * vec4(p, 1.); float d = length(v.xyz); vA = smoothstep(9., 5., d) * smoothstep(.5, 1.6, d) * (.3 + .7 * pow(.5 + .5 * sin(uTime * 1.3 + aSeed.w * 60.), 3.)); gl_PointSize = clamp((14. + 22. * aSeed.w) / d, 1.5, 12.); gl_Position = projectionMatrix * v; }`,
    fragmentShader: 'varying float vA; void main(){ float d = length(gl_PointCoord - .5); gl_FragColor = vec4(vec3(.80,1.,.93), smoothstep(.5, .1, d) * vA * .62); }',
  }))
  const B = 260, at = new Float32Array(B * 3), big = new Float32Array(B), bubbles = Array.from({ length: B }, () => ({ x: 0, z: 0, y: 1, r: 0, s: 0, top: -0.05 }))
  const g = new BufferGeometry().setAttribute('position', new BufferAttribute(at, 3)).setAttribute('aBig', new BufferAttribute(big, 1))
  const foam = new Points(g, new ShaderMaterial({
    uniforms: { ...uniforms, uTallPx: { value: 800 } }, transparent: true, depthWrite: false,
    vertexShader: 'uniform float uTallPx; attribute float aBig; varying float vD; void main(){ vec4 v = viewMatrix * vec4(position, 1.); vD = length(v.xyz); gl_PointSize = aBig > 0. ? clamp(aBig * uTallPx * projectionMatrix[1][1] / -v.z, 1.5, 90.) : 0.; gl_Position = projectionMatrix * v; }',
    fragmentShader: 'varying float vD; void main(){ vec2 p = gl_PointCoord * 2. - 1.; float d = length(p); if (d > 1.) discard; float rim = smoothstep(.62, .95, d) * smoothstep(1., .93, d), shine = smoothstep(.26, .1, length(p - vec2(-.34, -.38))) + .5 * smoothstep(.16, .05, length(p - vec2(.36, .4))); gl_FragColor = vec4(vec3(.80,.98,1.), (rim * .75 + shine * .95 + .09) * smoothstep(26., 8., vD)); }',
  }))
  for (const p of [motes, foam]) { p.frustumCulled = false; p.renderOrder = 7 }
  let next = 0, due = 0
  const v = new Vector3()
  const blow = (x: number, y: number, z: number, r: number) => { Object.assign(bubbles[next], { x, y, z, r, s: Math.random() * 9 }); next = (next + 1) % B }
  return {
    motes, foam, blow,
    step(dt: number, eye: Spot, tall: number) {
      foam.material.uniforms.uTallPx.value = tall
      due -= dt
      if (due < 0) { due = 0.07; for (const o of vents) if (Math.hypot(o.x - eye.x, o.z - eye.z) < 30 && Math.random() < 0.6) blow(o.x + (Math.random() - 0.5) * 0.3, o.y, o.z + (Math.random() - 0.5) * 0.3, 0.02 + Math.random() ** 2 * 0.07) }
      bubbles.forEach((b, i) => {
        if (b.r) { b.y += dt * (0.75 + b.r * 9); b.s += dt * 5; b.x += Math.sin(b.s) * dt * 0.22; b.z += Math.cos(b.s * 0.8) * dt * 0.22; if (b.y > b.top) b.r = 0 }
        big[i] = b.r; toWorld(b.x, b.z, b.y, v).toArray(at, i * 3)
      })
      g.attributes.position.needsUpdate = g.attributes.aBig.needsUpdate = true
    },
  }
}

// ---- All together ----
export type Sunk = Spot & { id: number; y: number; name: string; size: number }
type Junkyard = { name: string; shapes: BufferGeometry[]; tints: string[] }[]
/** Sunken trash is numbered from here, well clear of the litter on land. */
export const SUNK = 100_000
export const SUNKEN = 46

export function makeReef(kinds: Junkyard) {
  LUMPS.length = 0
  const group = new Group(), r = rng(431), sea = (x: number, z: number) => -shore(x, z), river = lane, first = plan.mid, isle = plan.kind === 'island'
  /** Round an island the sea floor goes on all the way, so things are spread round it too. */
  const spin = (x: number, z: number): [number, number] => { if (!isle || r() < 0.3) return [x, z]; const a = r() * 6.283, c = Math.cos(a), s = Math.sin(a); return [x * c - z * s, x * s + z * c] }
  group.visible = false
  const clearOf = (x: number, z: number, room: number) => !LUMPS.some((l) => Math.hypot(l.x - x, l.z - z) < l.r + room)
  const inst = (g: BufferGeometry, mat: ReturnType<typeof material>, list: Matrix4[], reach: number, shadow = false, tints?: Color[]) => {
    if (!list.length) return
    const m = new InstancedMesh(g, mat, list.length)
    list.forEach((o, i) => { m.setMatrixAt(i, o); if (tints) m.setColorAt(i, tints[i]) })
    m.frustumCulled = false; m.castShadow = shadow; m.receiveShadow = true
    group.add(m); thin(m, list, () => true, reach, 0, true)
    return m
  }
  const stone = material({ clean: true, reef: 'stone' })

  // cliffs with overhanging tops line the sandy path; they shrink to fit under the surface
  const crags: Matrix4[][] = [[], []], tops: { x: number; z: number; y: number; r: number }[] = []
  for (let i = 0; i < 700 && tops.length < 13; i++) {
    const [x, z] = isle ? spin((r() - 0.5) * 128, first + 10 + r() * 30) : ((q: number): [number, number] => [(r() - 0.5) * 128, q])(first + 16 + r() * 72), wide = (3 + r() * 2.7) * (plan.sea ? 1 : 0.6), off = river(x, z)
    if (sea(x, z) < (plan.sea ? 17 : 13) || BRIDGES.some((b) => b.length > 50 && b.some((q) => Math.hypot(q.x - x, q.z - z) < wide + 3)) || Math.hypot(x, z) > 104 || off < wide + 2.4 || (tops.length < 7 && off > 15) || !clearOf(x, z, wide + 2) || (plan.sea && Math.hypot(x - RIG.x, z - RIG.z) < 9 + wide) || (plan.islet && Math.hypot(x - LIGHTHOUSE.x, z - LIGHTHOUSE.z) < 18 + wide)) continue
    const b = bed(x, z), top = Math.min(-2.3, b + 5 + r() * 4), tall = (top - b + 1) / 1.45
    if (tall < 2.2) continue
    const y = b - 0.6 + tall * 0.86, turn = r() * 6.28
    crags[tops.length % 2].push(stand(x, z, y, turn, wide, tall, wide)); tops.push({ x, z, y: y + tall * 0.62, r: wide * 0.62 })
    LUMPS.push({ x, z, y: y + tall * 0.36, r: wide * 0.84, tall: tall * 0.1 }, { x, z, y: b + tall * 0.4, r: wide * 0.58, tall: tall * 0.5 })
  }
  crags.forEach((l, i) => inst(crag(i + 3, true), stone, l, 95, true))
  const boulders: Matrix4[][] = [[], [], []]
  for (let i = 0; i < 2600 && boulders[0].length + boulders[1].length + boulders[2].length < 190; i++) {
    const [x, z] = ((q: number) => spin((r() - 0.5) * 180, q))(first - 4 + r() * 92), s = 0.22 + r() ** 3 * 2.1, near = LUMPS.some((l) => l.r > 2 && Math.hypot(l.x - x, l.z - z) < l.r + 3)
    if (sea(x, z) < 5 + s * 3 || Math.hypot(x, z) > 108 || river(x, z) < 1.4 + s || (!near && r() < 0.72) || !clearOf(x, z, s > 0.6 ? s * 0.4 : -0.6) || PIERS.some((p) => Math.hypot(p.x - x, p.z + 5 - z) < 6)) continue
    const b = bed(x, z); if (b + s * 1.3 > -0.3) continue
    boulders[i % 3].push(stand(x, z, b + s * 0.1, r() * 6.28, s, s * (0.8 + r() * 0.5), s)); if (s > 0.5) LUMPS.push({ x, z, y: b + s * 0.15, r: s * 0.82 })
  }
  boulders.forEach((l, i) => inst(crag(i + 11, false), stone, l, 70, true))

  // a drowned hall on the way out: broken arches and columns either side of the path
  const ruin = new Shape(), old = ['#8fa39a', '#7d938f', '#9aa997']
  const post = (x: number, z: number, h: number, w = 0.42) => { const b = bed(x, z); ruin.base.copy(stand(x, z, b, r() * 6)); ruin.box(old[1], [0, 0.15, 0], [w * 3, 0.6, w * 3]); for (let k = 0; k < Math.ceil(h / 0.8); k++) ruin.tube(old[k % 3], [(r() - 0.5) * 0.05, 0.75 + k * 0.8, (r() - 0.5) * 0.05], w * 1.02, 0.78, w * 0.98, 12); LUMPS.push({ x, z, y: b + h / 2, r: w * 1.1, tall: h / 2 }); return b }
  const arch = (x: number, z: number, turn: number, span: number, h: number) => {
    const dx = Math.cos(turn) * span / 2, dz = -Math.sin(turn) * span / 2, b = Math.max(post(x - dx, z - dz, h), post(x + dx, z + dz, h))
    ruin.base.copy(stand(x, z, b, turn))
    for (let k = 0; k <= 10; k++) { const a = (k / 10) * Math.PI, y = h + 0.35 + Math.sin(a) * span * 0.36; ruin.box(old[k % 3], [-Math.cos(a) * span / 2, y, (r() - 0.5) * 0.08], [span * 0.165, 0.7, 0.95], [0, 0, Math.atan2(Math.cos(a) * 0.72, Math.sin(a))]); toWorld(x, z, 0, new Vector3()); LUMPS.push({ x: x - Math.cos(a) * dx, z: z - Math.cos(a) * dz, y: b + y, r: 0.55 }) }
    for (const s of [-1, 1]) ruin.box(old[0], [s * span / 2, h + 0.12, 0], [1.3, 0.3, 1.3])
  }
  if (plan.kind === 'bay' || isle) for (const [k, out] of (isle ? [20, 27, 34] : [30, 38, 46]).entries()) { const z = coast(channel(first + out)) + out, x = channel(z); if (LUMPS.every((l) => Math.hypot(l.x - x, l.z - z) > l.r + 3.4)) arch(x, z, Math.atan2(channel(z - 1) - channel(z + 1), 2) * -1, 5.6 - k * 0.4, 3.1 - k * 0.3) }
  if (plan.sea || plan.kind === 'lake') for (let i = 0, n = 0; i < 300 && n < 9; i++) { const z = first + 22 + r() * 34, x = channel(z) + (r() < 0.5 ? -1 : 1) * (4.4 + r() * 4); if (!clearOf(x, z, 1.3) || bed(x, z) > -6) continue; post(x, z, 0.9 + r() * 3.2); n++ }
  // the pier and the oil platform stand on the bottom too
  const wood = new Shape()
  for (const p of PIERS) for (const [px, k] of [...[-1.3, 1.3].flatMap((x) => [-4, -1, 2, 5, 8].map((q) => [x, q])), [-2.8, 11.4], [2.8, 11.4], [-2.8, 14.9], [2.8, 14.9], [0, 14.9]]) {
    const b = bed(p.x + px, p.z + k); wood.base.copy(stand(p.x + px, p.z + k, 0)); wood.tube('#7b6248', [0, (b - 1.2) / 2, 0], 0.18, -b + 0.4, 0.17, 8); if (b < -0.9) LUMPS.push({ x: p.x + px, z: p.z + k, y: b / 2, r: 0.2, tall: -b / 2 })
  }
  if (plan.sea) for (const px of [-3, 3]) for (const pz of [-3, 3]) { const b = bed(RIG.x + px, RIG.z + pz); wood.base.copy(stand(RIG.x, RIG.z, 0)); wood.tube('#a8674a', [px, b / 2 - 1, pz], 0.52, -b + 2, 0.5, 12); LUMPS.push({ x: RIG.x + px, z: RIG.z + pz, y: b / 2, r: 0.55, tall: -b / 2 }) }
  // the legs of the long bridges, for whoever swims between them
  for (const d of BRIDGES) if (d.length > 50) for (let k = 1; k < 10; k++) for (const side of [-1.3, 1.3]) { const p = d[Math.round((k / 10) * (d.length - 1))], x = p.x - p.dz * side, z = p.z + p.dx * side, b = bed(x, z); if (b < -0.5) LUMPS.push({ x, z, y: b / 2, r: 0.24, tall: -b / 2 }) }
  // an old rowing boat that never came home
  if (plan.swim) { let x = 0, z = 0; for (let i = 0; i < 400; i++) { z = first + 15 + r() * 14; x = channel(z) + (r() < 0.5 ? -1 : 1) * (3 + r() * 4); if (clearOf(x, z, 2.4) && sea(x, z) > 7) break }
    const b = bed(x, z); wood.base.copy(stand(x, z, b + 0.5, 0.8)).multiply(new Matrix4().makeRotationZ(0.5))
    for (let k = 0; k < 9; k++) { const t = k / 8 - 0.5, w = 1.05 * Math.sqrt(1 - (t * 1.9) ** 2 + 0.02); for (const s of [-1, 1]) { wood.box('#8a6a49', [s * w * 0.85, 0.32, t * 4.2], [0.09, 0.85, 0.1], [0, 0, -s * 0.5]); if (k < 8 && !(k === 3 && s > 0)) for (const y of [0, 0.3, 0.6]) wood.box(['#7a6047', '#91714f', '#6b563f'][(k + (y > 0 ? 1 : 0)) % 3], [s * w * (0.62 + y * 0.5), y, t * 4.2 + 0.26], [0.06, 0.29, 0.56], [0, s * (t + 0.06) * 0.9, -s * 0.45]) } }
    wood.box('#6b563f', [0, -0.14, 0], [0.25, 0.14, 4.2]).box('#91714f', [0, 0.5, 0.6], [1.6, 0.06, 0.3]); LUMPS.push({ x, z, y: b + 0.4, r: 1 }) }
  for (const s of [ruin, wood]) { if (!s.parts.length) continue; const m = new Mesh(s.build(), material({ clean: true, reef: 'stone' })); m.castShadow = m.receiveShadow = true; group.add(m) }

  // ---- what grows
  const weed = (swell: number) => material({ clean: true, reef: 'weed', swell }, { side: DoubleSide }), glow = (swell: number) => material({ clean: true, reef: 'glow', swell }, { side: DoubleSide })
  type Bed = { g: BufferGeometry; mat: ReturnType<typeof material>; n: number; reach: number; size: [number, number]; near?: number; fit: (x: number, z: number, green: number, b: number) => boolean; gather: number; shadow?: boolean; tall?: number; ledge?: boolean }
  const sway = weed(0.07), low = weed(0.16), firm = weed(0.012), lit = glow(0.05), still = glow(0.02), meadow = (_x: number, _z: number, g: number) => g > 0.45, edge = (x: number, z: number, g: number) => g < 0.6 && river(x, z) > 2 && river(x, z) < 15
  const beds: Bed[] = [
    { g: kelp(1, 6.6, '#1c5c3b', '#a9cf3f'), mat: sway, n: 120, reach: 62, size: [0.7, 1.1], fit: meadow, gather: 0.56, tall: 6.8, shadow: true }, { g: kelp(2, 5, '#2b7a4a', '#d6df48'), mat: sway, n: 90, reach: 62, size: [0.7, 1.1], fit: meadow, gather: 0.6, tall: 5.2, shadow: true }, { g: kelp(3, 4.4, '#17627a', '#5fc6b4'), mat: sway, n: 70, reach: 62, size: [0.7, 1.15], fit: edge, gather: 0.55, tall: 4.6 },
    { g: parasol(1, 2.6, 1.9), mat: firm, n: 34, reach: 65, size: [0.7, 1.3], fit: meadow, gather: 0.5, tall: 3, shadow: true }, { g: parasol(2, 1.3, 1.1), mat: firm, n: 46, reach: 55, size: [0.6, 1.2], fit: meadow, gather: 0.48, shadow: true },
    { g: lamps(4, '#5fa21c', '#fff79a'), mat: lit, n: 170, reach: 46, size: [0.45, 1.05], fit: (x, z, g) => g > 0.3 && river(x, z) < 22, gather: 0.52 }, { g: lamps(5, '#2461b8', '#c9f4ff'), mat: lit, n: 100, reach: 46, size: [0.4, 0.9], fit: edge, gather: 0.56 },
    { g: fingers(6, '#1b3f86', '#2f86c9', '#aef3ff'), mat: still, n: 95, reach: 50, size: [0.7, 1.5], fit: edge, gather: 0.54 }, { g: fingers(7, '#7a2f6e', '#d0628f', '#ffd2c4'), mat: still, n: 60, reach: 48, size: [0.5, 1.1], fit: edge, gather: 0.57 },
    { g: branches(8, 0.22, '#d8303c', '#ff9a4a'), mat: still, n: 95, reach: 46, size: [0.8, 1.6], fit: edge, gather: 0.55 }, { g: branches(9, 1, '#f0601c', '#ffd060'), mat: still, n: 85, reach: 46, size: [0.6, 1.2], fit: edge, gather: 0.57 }, { g: branches(10, 1, '#e0508c', '#ffc0d2'), mat: still, n: 70, reach: 46, size: [0.5, 1.05], fit: edge, gather: 0.55 },
    { g: shelves(11, '#51307f', '#b779dd'), mat: firm, n: 80, reach: 48, size: [0.6, 1.5], fit: edge, gather: 0.53 }, { g: crown(12, '#7fa6d8', '#dff3ff'), mat: low, n: 90, reach: 32, size: [0.8, 1.9], fit: edge, gather: 0.5 }, { g: crown(13, '#c2567d', '#ffc9b8'), mat: low, n: 60, reach: 32, size: [0.7, 1.6], fit: edge, gather: 0.52 },
    { g: tuft(14, 13, 0.8, '#1f3f9a', '#6fb7ff', 0.045), mat: low, n: 160, reach: 38, size: [0.7, 1.4], fit: edge, gather: 0.5 }, { g: tuft(15, 15, 0.62, '#12613f', '#a5d245'), mat: low, n: 3600, reach: 27, size: [0.6, 1.3], fit: meadow, gather: 0 }, { g: tuft(16, 9, 1.15, '#1c7a4e', '#cfe35c', 0.05), mat: low, n: 420, reach: 40, size: [0.7, 1.3], fit: (_x, _z, g) => g > 0.2, gather: 0.5 },
  ]
  for (const [k, o] of beds.entries()) {
    const list: Matrix4[] = []
    for (let i = 0; i < o.n * 60 && list.length < o.n; i++) {
      const [x, z] = ((q: number) => spin((r() - 0.5) * 170, q))(first - 6 + r() * 98), s = mix(...o.size, r())
      if (Math.hypot(x, z) > 108 || sea(x, z) < 7 || (o.gather && noise(x * 0.13 + k * 13, k, z * 0.13) < o.gather)) continue
      const b = bed(x, z)
      if (b + (o.tall ?? 1.4) * s > -0.7 || !o.fit(x, z, floorOf(x, z, b)[0], b) || !clearOf(x, z, -0.5)) continue
      list.push(stand(x, z, b - 0.04, r() * 6.28, s, s * (0.85 + r() * 0.3), s))
    }
    // some of it grows on the ledges, and hangs over the edge
    if (o.g !== beds[14].g && !(o.tall && o.tall > 4)) for (const t of tops) for (let i = 0, n = k === 16 ? 26 : k === 15 ? 2 : 1; i < n; i++) if (n > 2 || r() < 0.45) { const a = r() * 6.28, q = Math.sqrt(r()) * t.r, s = mix(...o.size, r()) * 0.8; if (t.y + s * 1.4 < -0.5) list.push(stand(t.x + Math.cos(a) * q, t.z + Math.sin(a) * q, t.y - 0.1, r() * 6.28, s)) }
    inst(o.g, o.mat, list, o.reach, o.shadow)
  }

  // ---- fish, wherever there is open water for them
  const LOOKS: [string, string][] = [['#5f9fc0', '#e8f6f6'], ['#ff8a2a', '#ffd9a0'], ['#2557c8', '#7fc3ff'], ['#ffc22e', '#fff3b8'], ['#d8527e', '#ffd4d0'], ['#43b3a0', '#f2ffd8']]
  const schools: School[] = []
  const round = (o: School) => { let top = -99; for (let a = 0; a < 6.28; a += 0.25) { const x = o.x + Math.cos(a) * o.rx, z = o.z + Math.sin(a) * o.rz; if (Math.hypot(x, z) > 110 || sea(x, z) < 6) return false; top = Math.max(top, bed(x, z)); if (LUMPS.some((l) => Math.hypot(l.x - x, l.z - z) < l.r + o.spread * 0.45 && Math.abs(l.y - o.y) < (l.tall ?? 0) + l.r + o.tall * 0.5)) return false } return o.y - o.tall / 2 > top + 0.5 && o.y + o.tall / 2 < -0.5 }
  const hall = channel(first + 27)
  for (let i = 0; i < 400 && !schools.length; i++) { const z = first + 22 + r() * 30, x = hall + (r() - 0.5) * 30, o: School = { x, z, y: -4.6, rx: 3.6, rz: 3.6, n: 520, speed: 0.55, spread: 2.4, tall: 5.4, size: 0.34, look: LOOKS[0], fat: 0.72, ball: true }; if (round({ ...o, tall: 4.6 }) || (i > 380 && plan.kind === 'bay')) schools.push(o) }
  if (plan.swim) for (let i = 0; i < 9000 && schools.length < 30; i++) {
    const k = schools.length, kind = k % 6, [x, z] = ((q: number) => spin((k < 16 ? channel(q) : 0) + (r() - 0.5) * (k < 16 ? 26 : 120), q))(first + 9 + r() * (isle ? 30 : 74)), few = [70, 14, 22, 16, 12, 34][kind], size = [0.3, 0.62, 0.42, 0.5, 0.46, 0.34][kind]
    const o: School = { x, z, y: -1.4 - r() * 8, rx: 2.5 + r() * 7, rz: 2.5 + r() * 6, n: few, speed: 0, spread: [3.4, 2.4, 2.4, 2.6, 2, 3][kind], tall: [1.8, 0.9, 1.3, 1, 0.9, 1.4][kind], size, look: LOOKS[kind], fat: [0.72, 1.05, 1.35, 1.5, 1.15, 0.8][kind] }
    o.speed = ((r() < 0.5 ? -1 : 1) * [1.1, 0.5, 0.6, 0.55, 0.45, 0.9][kind]) / ((o.rx + o.rz) / 2)
    if (round(o)) schools.push(o)
  }
  const swarm = makeFish(schools), ceiling = makeCeiling(), beams = makeBeams()
  const vents: { x: number; z: number; y: number }[] = []
  for (let i = 0; i < 900 && vents.length < 9; i++) { const z = first + 14 + r() * 60, x = channel(z) + (r() - 0.5) * 20; if (clearOf(x, z, 0.5) && bed(x, z) < (plan.sea ? -4.5 : -2) && vents.every((v) => Math.hypot(v.x - x, v.z - z) > 9)) vents.push({ x, z, y: bed(x, z) }) }
  const drift = makeDrift(vents)
  group.add(swarm.mesh, ceiling, beams, drift.motes, drift.foam)

  // ---- the trash that sank
  const bits: (Sunk & { kind: number; shape: number; mesh: Mesh })[] = [], pr = rng(977), bare = material({ clean: true, skin: true, worn: true }), taken = new Set<number>()
  if (plan.swim) for (let i = 0; i < 9000 && bits.length < (plan.kind === 'oasis' ? 16 : SUNKEN); i++) {
    const q = first + 1 + pr() * 66, c0 = channel(q) + (pr() - 0.5) * (pr() < 0.6 ? 14 : 64), a = isle && pr() > 0.4 ? pr() * 6.283 : 0, x = c0 * Math.cos(a) - q * Math.sin(a), z = c0 * Math.sin(a) + q * Math.cos(a), k = Math.floor(pr() * kinds.length), shape = Math.floor(pr() * kinds[k].shapes.length)
    if (sea(x, z) < 6 || bed(x, z) > -1.5 || Math.hypot(x, z) > 100 || !clearOf(x, z, 0.4) || bits.some((b) => Math.hypot(b.x - x, b.z - z) < 2.2)) continue
    const g = kinds[k].shapes[shape]; if (!g.boundingSphere) g.computeBoundingSphere()
    const scale = clamp(0.2 / g.boundingSphere!.radius, 0.6, 1.9), y = bed(x, z), mesh = new Mesh(g.clone(), bare); tint.set(kinds[k].tints[Math.floor(pr() * kinds[k].tints.length)])
    const c = mesh.geometry.attributes.color; for (let q = 0; q < c.count; q++) c.setXYZ(q, c.getX(q) * tint.r, c.getY(q) * tint.g, c.getZ(q) * tint.b)
    stand(x, z, y + 0.02, pr() * 6.28, scale).decompose(mesh.position, mesh.quaternion, mesh.scale); mesh.rotateX((pr() - 0.5) * 0.5); mesh.castShadow = true
    group.add(mesh); bits.push({ id: SUNK + bits.length, x, z, y, name: kinds[k].name, size: g.boundingSphere!.radius * scale, kind: k, shape, mesh })
  }
  // where it has been picked up, the colours come back
  const map = uniforms.uWake.value as DataTexture, N = map.image.width, cell = (v: number) => (v / N) * 2 * PATCH - PATCH, want = new Float32Array(N * N), now = new Float32Array(N * N)
  let moving = false, share = 0
  const wake = (b: Spot) => { for (let v = 0; v < N; v++) { const dz = cell(v) - b.z; if (Math.abs(dz) > 13) continue; for (let u = 0; u < N; u++) { const d = Math.hypot(cell(u) - b.x, dz); if (d < 13) want[v * N + u] = Math.max(want[v * N + u], smooth(13, 5, d)) } } moving = true }
  const write = () => { const px = map.image.data as Uint8Array; for (let k = 0; k < now.length; k++) px[k] = now[k] * 255; map.needsUpdate = true }
  const tell = () => { uniforms.uPure.value = clamp(0.22 + 0.78 * Math.max(share, bits.length ? taken.size / bits.length : 1)); swarm.some(0.35 + 0.65 * uniforms.uPure.value); for (const b of bits) b.mesh.visible = !taken.has(b.id) }
  write(); tell()

  return {
    group, drift, vents, bits,
    total: bits.length,
    get left() { return bits.length - taken.size },
    /** How much of the city above has healed; the sea follows. */
    set healed(v: number) { if (Math.abs(v - share) > 1e-3) { share = v; tell() } },
    setTaken(ids: number[]) { taken.clear(); want.fill(0); for (const id of ids) { const b = bits[id - SUNK]; if (b) { taken.add(id); wake(b) } } now.set(want); write(); tell() },
    /** Trash close enough to reach for. */
    near: (x: number, y: number, z: number, far: number) => bits.filter((b) => !taken.has(b.id) && Math.hypot(b.x - x, b.y - y, b.z - z) < far),
    take(id: number) {
      const b = bits[id - SUNK], mesh = new Mesh(b.mesh.geometry.clone(), bare); mesh.name = b.name
      if (!taken.has(id)) { taken.add(id); wake(b); tell() }
      b.mesh.matrixWorld.decompose(mesh.position, mesh.quaternion, mesh.scale)
      return mesh
    },
    show(on: boolean) { if (group.visible !== on) { group.visible = on; uniforms.uUnder.value = on ? 1 : 0; lookAgain() } },
    step(dt: number, eye: Vector3, me: Spot, tall: number) {
      if (moving) { moving = false; const f = 1 - Math.exp(-dt * 1.4); for (let k = 0; k < now.length; k++) { const d = want[k] - now[k]; if (d > 0.004) { now[k] += d * f; moving = true } else now[k] = want[k] } write() }
      if (!group.visible) return
      swarm.diver.value.copy(eye); drift.step(dt, me, tall)
    },
  }
}
export type Reef = ReturnType<typeof makeReef>
