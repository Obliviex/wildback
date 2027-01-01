// How plants are grown: a trunk that forks, a clump of leaves at the end of every branch, and a shell of small loose leaves around each clump.
import { BufferAttribute, BufferGeometry, CatmullRomCurve3, Color, IcosahedronGeometry, Vector3 } from 'three'
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js'
import { noise, rng } from './globe.ts'

/** Middle, half width and half height. */
export type Clump = [x: number, y: number, z: number, wide: number, high: number]
type Limb = { path: Vector3[]; r0: number; r1: number; root?: boolean }
export type Grown = { clumps: Clump[]; limbs: Limb[] }
const V = (x: number, y: number, z: number) => new Vector3(x, y, z), UP = V(0, 1, 0)

/** Where a clump's skin is in a given direction. Undersides are nearly flat. */
function skinAt(o: Clump, n: number, seed: number, dir: Vector3, size: number, out: Vector3) {
  const y = dir.y < 0 ? dir.y * 0.5 : dir.y, b = (0.84 + noise(dir.x * 1.7 + seed * 9 + n * 3, dir.y * 1.7 + 5, dir.z * 1.7 + n) * 0.36) * size
  return out.set(o[0] + dir.x * o[3] * b, o[1] + y * o[4] * b, o[2] + dir.z * o[3] * b)
}
const span = (l: Clump[]) => { const top = Math.max(...l.map((o) => o[1] + o[4])), low = Math.min(...l.map((o) => o[1] - o[4] * 0.5)); return (y: number) => Math.min(1, Math.max(0, (y - low) / (top - low))) }

/** The solid, shady middle of the leaves. */
export function core(clumps: Clump[], low: string, high: string, seed: number, size = 0.9, rough = 0) {
  const a = new Color(low), b = new Color(high), c = new Color(), v = V(0, 0, 0), up = span(clumps)
  return mergeGeometries(clumps.map((o, n) => {
    const raw = new IcosahedronGeometry(1, Math.max(0, (o[3] > 1.1 ? 2 : 1) - rough))
    raw.deleteAttribute('uv'); raw.deleteAttribute('normal')
    const g = mergeVertices(raw), p = g.attributes.position, col = new Float32Array(p.count * 3)
    for (let i = 0; i < p.count; i++) { skinAt(o, n, seed, v.fromBufferAttribute(p, i), size, v); p.setXYZ(i, v.x, v.y, v.z); c.copy(a).lerp(b, up(v.y)).toArray(col, i * 3) }
    g.setAttribute('color', new BufferAttribute(col, 3)); g.computeVertexNormals()
    return g.toNonIndexed()
  }))
}

type Leaf = { long: number; wide: number; /** How far leaves stand off the clump, 0 to 1. */ out: number; /** Pull towards the sky. */ lift?: number; droop?: number; /** Every so many leaves is a flower of this colour. */ bloom?: [every: number, color: string] }
/** Hundreds of small folded leaves over the clumps. They take the light of the clump they sit on, each a little differently. */
export function leaves(clumps: Clump[], count: number, k: Leaf, low: string, high: string, seed: number) {
  const r = rng(seed * 31 + 7), pos: number[] = [], nor: number[] = [], col: number[] = [], a = new Color(low), b = new Color(high), c = new Color(), t = new Color(), flower = new Color(k.bloom?.[1]), up = span(clumps)
  const area = clumps.map((o) => o[3] * (o[3] + o[4])), sum = area.reduce((x, y) => x + y, 0), dir = V(0, 0, 0), p = V(0, 0, 0), N = V(0, 0, 0), D = V(0, 0, 0), S = V(0, 0, 0), q = V(0, 0, 0), n1 = V(0, 0, 0)
  for (let i = 0, tries = 0; i < count && tries < count * 6; tries++) {
    let pick = r() * sum, n = 0
    while (n < clumps.length - 1 && (pick -= area[n]) > 0) n++
    const o = clumps[n], h = r() * 2 - 1, w = Math.sqrt(1 - h * h), f = r() * 6.283
    dir.set(Math.cos(f) * w, h, Math.sin(f) * w)
    if (h < -0.3 && r() < 0.5) continue
    skinAt(o, n, seed, dir, 0.97, p)
    if (clumps.some((m, j) => j !== n && ((p.x - m[0]) / m[3]) ** 2 + ((p.y - m[1]) / m[4]) ** 2 + ((p.z - m[2]) / m[3]) ** 2 < 0.66)) continue
    N.set(dir.x / o[3], dir.y / o[4], dir.z / o[3]).normalize()
    q.set(r() - 0.5, r() - 0.5, r() - 0.5); D.crossVectors(N, q).normalize().multiplyScalar(1 - k.out).addScaledVector(N, k.out).addScaledVector(UP, k.lift ?? 0).normalize()
    S.crossVectors(D, N); if (S.lengthSq() < 0.01) S.set(1, 0, 0); S.normalize()
    const L = k.long * (0.65 + r() * 0.7), W = k.wide * (0.75 + r() * 0.5), petal = k.bloom && i % k.bloom[0] === 0
    p.addScaledVector(N, -0.05)
    const x0 = p.x, y0 = p.y, z0 = p.z, mx = x0 + D.x * L * 0.45, my = y0 + D.y * L * 0.45, mz = z0 + D.z * L * 0.45, tx = x0 + D.x * L, ty = y0 + D.y * L - (k.droop ?? 0) * L, tz = z0 + D.z * L
    pos.push(x0, y0, z0, mx - S.x * W, my - S.y * W, mz - S.z * W, tx, ty, tz, x0, y0, z0, tx, ty, tz, mx + S.x * W, my + S.y * W, mz + S.z * W)
    q.multiplyScalar(0.8).add(N)
    for (const side of [-1, 1]) { n1.copy(q).addScaledVector(S, side * 0.22).normalize(); for (let m = 0; m < 3; m++) nor.push(n1.x, n1.y, n1.z) }
    if (petal) c.copy(flower); else c.copy(a).lerp(b, Math.min(1, up(p.y) * 0.85 + r() * 0.3))
    c.multiplyScalar(0.82 + r() * 0.34); t.copy(c).multiplyScalar(1.12)
    for (const e of [c, c, t, c, t, c]) col.push(e.r, e.g, e.b)
    i++
  }
  return shape(pos, nor, col)
}
export function shape(pos: number[], nor: number[], col: number[]) {
  return new BufferGeometry().setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)).setAttribute('normal', new BufferAttribute(new Float32Array(nor), 3)).setAttribute('color', new BufferAttribute(new Float32Array(col), 3))
}

/** Trunk and branches as smooth bent tubes, wide and ridged where they meet the ground. */
export function wood(limbs: Limb[], color: string, seed: number, scars = 0, rough = false) {
  const c = new Color(color), k = new Color(), T = V(0, 0, 0), A = V(0, 0, 0), B = V(0, 0, 0), p = V(0, 0, 0)
  return mergeGeometries((rough ? limbs.filter((l) => l.r0 > 0.1) : limbs).map((l, n) => {
    const curve = new CatmullRomCurve3(l.path), len = curve.getLength(), rows = rough ? (l.root ? 5 : 3) : Math.max(3, Math.min(l.root ? 16 : 7, Math.round(len * (l.root ? 2.6 : 1.8)))) + scars, sides = rough ? (l.root ? 6 : 4) : l.root ? 11 : l.r0 > 0.12 ? 7 : 5
    const pos: number[] = [], col: number[] = [], idx: number[] = []
    for (let j = 0; j <= rows; j++) {
      const t = j / rows
      curve.getPoint(t, p); curve.getTangent(t, T); A.crossVectors(T, Math.abs(T.y) > 0.9 ? V(1, 0, 0) : UP).normalize(); B.crossVectors(T, A)
      const base = l.r0 + (l.r1 - l.r0) * t ** 0.8, up = Math.max(0, p.y), flare = l.root ? 0.9 * Math.exp(-up * 2.6) : 0
      for (let i = 0; i < sides; i++) {
        const a = (i / sides) * 6.2832, w = base * (1 + flare * (1 + 0.55 * Math.sin(a * 4 + seed)) + (noise(Math.cos(a) * 1.4 + seed + n * 5, up * 0.9 + t * 2, Math.sin(a) * 1.4) - 0.5) * 0.42) * (scars && j % 2 ? 0.88 : 1)
        pos.push(p.x + (A.x * Math.cos(a) + B.x * Math.sin(a)) * w, p.y + (A.y * Math.cos(a) + B.y * Math.sin(a)) * w, p.z + (A.z * Math.cos(a) + B.z * Math.sin(a)) * w)
        k.copy(c).multiplyScalar((l.root ? 0.8 + 0.24 * Math.min(1, up * 0.7) : 0.96 + (n % 3) * 0.05) * (0.94 + noise(a * 0.9, up * 1.5 + n, seed) * 0.12)); col.push(k.r, k.g, k.b)
        if (j) { const u = (j - 1) * sides + i, v = (j - 1) * sides + ((i + 1) % sides); idx.push(u, u + sides, v, v, u + sides, v + sides) }
      }
    }
    const tip = pos.length / 3; curve.getPoint(1, p); pos.push(p.x, p.y, p.z); col.push(c.r * 1.15, c.g * 1.12, c.b * 1.05); for (let i = 0; i < sides; i++) idx.push(rows * sides + i, tip, rows * sides + ((i + 1) % sides))
    const g = new BufferGeometry().setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)).setAttribute('color', new BufferAttribute(new Float32Array(col), 3)); g.setIndex(idx); g.computeVertexNormals()
    return g.toNonIndexed()
  }))
}

const along = (path: Vector3[], t: number) => new CatmullRomCurve3(path).getPoint(t)
/** A branch that sets off outwards and then turns up towards the light. */
const reach = (from: Vector3, to: Vector3, sag: number, r: () => number) => [from, from.clone().lerp(to, 0.35).add(V((r() - 0.5) * 0.3, -sag, (r() - 0.5) * 0.3)), from.clone().lerp(to, 0.72).add(V((r() - 0.5) * 0.25, -sag * 0.6, (r() - 0.5) * 0.25)), to]
const stubs = (trunk: Vector3[], limbs: Limb[], n: number, r: () => number) => { for (let i = 0; i < n; i++) { const p = along(trunk, 0.28 + r() * 0.4), a = r() * 6.283, l = 0.45 + r() * 0.6; limbs.push({ path: [p, p.clone().add(V(Math.cos(a) * l * 0.6, l * 0.12, Math.sin(a) * l * 0.6)), p.clone().add(V(Math.cos(a) * l, l * 0.4, Math.sin(a) * l))], r0: 0.075, r1: 0.03 }) } }

/** Umbrella pine: one tall leaning trunk that opens at the top into a wide flat roof. */
export function pine(seed: number): Grown {
  const r = rng(seed * 77 + 3), a = r() * 6.283, lean = 0.4 + r() * 0.9, high = 4.3 + r() * 1.1, top = V(Math.cos(a) * lean, high, Math.sin(a) * lean), clumps: Clump[] = []
  const trunk = [V(0, -0.5, 0), V(Math.cos(a + 1) * 0.18, high * 0.3, Math.sin(a + 1) * 0.18), V(top.x * 0.5 + (r() - 0.5) * 0.3, high * 0.66, top.z * 0.5), top], limbs: Limb[] = [{ path: trunk, r0: 0.36, r1: 0.2, root: true }]
  const n = 5 + Math.floor(r() * 2), roof = high + 1.55
  for (let i = 0; i < n; i++) {
    const b = a + (i / n) * 6.283 + (r() - 0.5) * 0.5, far = 1.55 + r() * 0.85, end = V(top.x + Math.cos(b) * far, roof - 0.1 - far * 0.12 + (r() - 0.5) * 0.35, top.z + Math.sin(b) * far), path = reach(along(trunk, 0.68 + (i % 3) * 0.13), end, 0.28, r)
    limbs.push({ path, r0: 0.135, r1: 0.05 })
    const f = along(path, 0.6), e = V(f.x + Math.cos(b + 0.8) * 0.7, roof - 0.1, f.z + Math.sin(b + 0.8) * 0.7); limbs.push({ path: [f, f.clone().lerp(e, 0.5), e], r0: 0.06, r1: 0.03 })
    clumps.push([end.x, end.y + 0.28, end.z, 1.15 + r() * 0.45, 0.5 + r() * 0.16])
  }
  clumps.push([top.x, roof + 0.42, top.z, 1.75, 0.66])
  stubs(trunk, limbs, 3, r)
  return { clumps, limbs }
}
/** Holm oak: a short stout trunk, heavy forks, and a deep uneven crown. */
export function oak(seed: number): Grown {
  const r = rng(seed * 91 + 5), a = r() * 6.283, high = 1.5 + r() * 0.6, top = V(Math.cos(a) * 0.3, high, Math.sin(a) * 0.3), clumps: Clump[] = [], trunk = [V(0, -0.5, 0), V((r() - 0.5) * 0.25, high * 0.5, (r() - 0.5) * 0.25), top], limbs: Limb[] = [{ path: trunk, r0: 0.4, r1: 0.31, root: true }]
  const n = 3 + Math.floor(r() * 2)
  for (let i = 0; i < n; i++) {
    const b = a + (i / n) * 6.283 + (r() - 0.5) * 0.6, far = 1.2 + r() * 0.7, end = V(top.x + Math.cos(b) * far, high + 1.75 + r() * 0.8, top.z + Math.sin(b) * far), path = reach(along(trunk, 0.86 + (i % 2) * 0.12), end, 0.2, r)
    limbs.push({ path, r0: 0.2, r1: 0.07 }); clumps.push([end.x, end.y + 0.3, end.z, 0.95 + r() * 0.42, 0.74 + r() * 0.28])
    const f = along(path, 0.55), g = b + (r() < 0.5 ? 0.9 : -0.9), e = V(f.x + Math.cos(g) * 0.95, f.y + 0.6 + r() * 0.5, f.z + Math.sin(g) * 0.95)
    limbs.push({ path: reach(f, e, 0.08, r), r0: 0.09, r1: 0.04 }); clumps.push([e.x, e.y + 0.25, e.z, 0.72 + r() * 0.3, 0.56 + r() * 0.18])
  }
  const tip = V(top.x + (r() - 0.5) * 0.4, high + 2.5, top.z + (r() - 0.5) * 0.4); limbs.push({ path: reach(top, tip, 0, r), r0: 0.2, r1: 0.07 }); clumps.push([tip.x, tip.y + 0.45, tip.z, 1.25, 0.95])
  stubs(trunk, limbs, 1, r)
  return { clumps, limbs }
}
/** Weeping willow: a leaning trunk, a high round crown, and long curtains that hang nearly to the ground. */
export function willow(seed: number): Grown {
  const r = rng(seed * 67 + 9), a = r() * 6.283, high = 2.3 + r() * 0.5, top = V(Math.cos(a) * 0.5, high, Math.sin(a) * 0.5), clumps: Clump[] = [], trunk = [V(0, -0.5, 0), V(top.x * 0.2, high * 0.4, top.z * 0.2), top], limbs: Limb[] = [{ path: trunk, r0: 0.42, r1: 0.3, root: true }]
  for (let i = 0; i < 5; i++) {
    const b = a + i * 1.257 + (r() - 0.5) * 0.5, far = 1.1 + r() * 0.5, end = V(top.x + Math.cos(b) * far, high + 2 + r() * 0.6, top.z + Math.sin(b) * far)
    limbs.push({ path: reach(along(trunk, 0.9), end, 0.25, r), r0: 0.19, r1: 0.06 }); clumps.push([end.x, end.y, end.z, 0.95 + r() * 0.3, 0.62 + r() * 0.2])
  }
  clumps.push([top.x, high + 2.9, top.z, 1.25, 0.7])
  for (let i = 0; i < 17; i++) { // the curtains, an outer ring and a few further in
    const b = i * 2.4 + r() * 0.5, far = (i < 12 ? 1.95 : 1.15) + r() * 0.4, long = 0.95 + r() * 0.75, y = high + 1.75 + r() * 0.5
    clumps.push([top.x + Math.cos(b) * far, y - long * 0.8, top.z + Math.sin(b) * far, 0.27 + r() * 0.16, long])
  }
  return { clumps, limbs }
}
/** Almond and other blossom trees: low, open and many-stemmed. */
export function almond(seed: number): Grown {
  const r = rng(seed * 57 + 11), a = r() * 6.283, high = 0.8 + r() * 0.4, top = V(Math.cos(a) * 0.15, high, Math.sin(a) * 0.15), clumps: Clump[] = [], trunk = [V(0, -0.4, 0), V((r() - 0.5) * 0.12, high * 0.5, (r() - 0.5) * 0.12), top], limbs: Limb[] = [{ path: trunk, r0: 0.25, r1: 0.2, root: true }]
  const n = 4 + Math.floor(r() * 2)
  for (let i = 0; i < n; i++) {
    const b = a + (i / n) * 6.283 + (r() - 0.5) * 0.5, far = 0.9 + r() * 0.6, end = V(top.x + Math.cos(b) * far, high + 1.45 + r() * 0.95, top.z + Math.sin(b) * far), path = reach(top, end, 0.12, r)
    limbs.push({ path, r0: 0.11, r1: 0.035 }); clumps.push([end.x, end.y + 0.12, end.z, 0.56 + r() * 0.3, 0.42 + r() * 0.2])
    const f = along(path, 0.5), g = b + (r() < 0.5 ? 1 : -1), e = V(f.x + Math.cos(g) * 0.6, f.y + 0.5 + r() * 0.5, f.z + Math.sin(g) * 0.6)
    limbs.push({ path: [f, f.clone().lerp(e, 0.5).add(V(0, -0.05, 0)), e], r0: 0.05, r1: 0.02 }); clumps.push([e.x, e.y + 0.1, e.z, 0.42 + r() * 0.24, 0.32 + r() * 0.14])
  }
  clumps.push([top.x, high + 2.35, top.z, 0.72, 0.5]); limbs.push({ path: reach(top, V(top.x, high + 2.2, top.z), 0, r), r0: 0.1, r1: 0.03 })
  return { clumps, limbs }
}
/** Cypress: a dark flame, tight to its trunk. */
export function cypress(seed: number): Grown {
  const r = rng(seed * 43 + 2), clumps: Clump[] = [], high = 6.6 + r() * 1.4
  for (let i = 0; i < 9; i++) { const t = i / 8, w = 0.7 * Math.sin(Math.min(1, t * 0.86 + 0.24) * Math.PI) ** 0.7 + 0.06; clumps.push([(r() - 0.5) * 0.16, 0.5 + t * (high - 0.5), (r() - 0.5) * 0.16, w * (0.86 + r() * 0.24), 0.85 - t * 0.2]) }
  return { clumps, limbs: [{ path: [V(0, -0.4, 0), V(0.02, 0.3, 0), V(0, 1.2, 0)], r0: 0.19, r1: 0.14, root: true }] }
}
/** Date palm: a bent ringed trunk, arching fronds with separate leaflets, a skirt of dead ones and strings of fruit. */
export function palm(seed: number) {
  const r = rng(seed * 13 + 8), pos: number[] = [], nor: number[] = [], col: number[] = [], a = new Color('#4a6b4c'), b = new Color('#9aa556'), dead = new Color('#a88a5c'), c = new Color(), t = r() * 6.283, bend = 0.5 + r() * 0.8, top = V(Math.cos(t) * bend, 6.3, Math.sin(t) * bend)
  const trunk = [V(0, -0.5, 0), V(top.x * 0.1, 2, top.z * 0.1), V(top.x * 0.45, 4.3, top.z * 0.45), top]
  for (let i = 0; i < 30; i++) {
    const old = i >= 24, f = i * 2.4 + r() * 0.3, rise = old ? -0.5 : i < 9 ? 1.9 : i < 17 ? 1.1 : 0.35, fall = old ? 1.6 : 2.1 + r() * 0.7, len = (old ? 1.7 : 2.7) + r() * 0.5, cs = Math.cos(f), sn = Math.sin(f)
    const at = (s: number, side: number, drop: number) => { const q = s * len * (old ? 0.55 : 1 - s * 0.16); return [top.x + cs * q - sn * side, top.y + 0.1 + rise * s * 1.2 - fall * s * s - drop, top.z + sn * q + cs * side] }
    const put = (p: number[][], cl: Color[]) => p.forEach((v, k) => { pos.push(...v); nor.push(cs * 0.35, 0.88, sn * 0.35); col.push(cl[k].r, cl[k].g, cl[k].b) })
    for (let k = 0; k < 6; k++) { const s = k / 6, e = (k + 1) / 6, w = 0.045 * (1 - s * 0.7); c.copy(old ? dead : b); put([at(s, -w, 0), at(s, w, 0), at(e, 0, 0)], [c, c, c]) }
    for (let k = 1; k < (old ? 12 : 23); k++) for (const side of [-1, 1]) {
      const s = k / (old ? 12 : 23), w = (Math.sin(Math.min(1, s * 0.98 + 0.16) * Math.PI) * 0.72 + 0.12) * (0.85 + r() * 0.3), p0 = at(s - 0.012, 0, 0), p1 = at(s + 0.022, 0, 0), p2 = at(s + 0.13, side * w, w * (old ? 0.7 : 0.42) + r() * 0.06)
      if (old) c.copy(dead); else c.copy(a).lerp(b, s * 0.6 + (i < 9 ? 0.3 : 0) + r() * 0.12)
      c.multiplyScalar(0.88 + r() * 0.24); put([p0, p1, p2], [c, c, c.clone().lerp(old ? dead : b, 0.4)])
    }
  }
  const limbs: Limb[] = [{ path: trunk, r0: 0.23, r1: 0.18, root: true }]
  return { fronds: shape(pos, nor, col), trunk: wood(limbs, '#a8957f', seed, 22), fruit: core([[top.x + 0.28, 5.9, top.z + 0.15, 0.16, 0.34], [top.x - 0.2, 5.86, top.z + 0.26, 0.15, 0.32], [top.x + 0.02, 5.9, top.z - 0.3, 0.15, 0.3]], '#9c5a2c', '#d08a3c', seed, 1) }
}
