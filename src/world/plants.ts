// Trees with real branching trunks and hundreds of leaves, plus bushes, flowers and long grass.
import { BufferAttribute, BufferGeometry, Color, CylinderGeometry, DoubleSide, Group, IcosahedronGeometry, InstancedBufferAttribute, InstancedMesh, Matrix4, Mesh, Quaternion, Vector3 } from 'three'
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js'
import { coast, height, noise, rng, stand, streamX } from './globe.ts'
import { groundColor } from './ground.ts'
import { material, shadowMaterial, thin } from './heal.ts'
import { blocked, FACTORY, GIFT, PLAZA, roadDistance } from './layout.ts'
import { plan } from './plan.ts'
import { BEDS } from './buildings.ts'
import { Shape } from './shape.ts'

type Blob = [x: number, y: number, z: number, rx: number, ry?: number]
/** Solid, chunky clumps with flattened undersides: pale olive where the sun lands, cool slate green beneath. */
function canopy(blobs: Blob[], low: string, high: string, seed: number) {
  const r = rng(seed), a = new Color(low), b = new Color(high), c = new Color(), v = new Vector3()
  const top = Math.max(...blobs.map((o) => o[1] + (o[4] ?? o[3]))), bottom = Math.min(...blobs.map((o) => o[1] - (o[4] ?? o[3]) * 0.6))
  return mergeGeometries(blobs.map(([bx, by, bz, rx, ry = rx], n) => {
    const raw = new IcosahedronGeometry(1, rx > 1.6 ? 2 : 1)
    raw.deleteAttribute('uv'); raw.deleteAttribute('normal')
    const g = mergeVertices(raw), p = g.attributes.position, turn = r() * 6.283, col = new Float32Array(p.count * 3)
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i)
      const bump = 0.86 + noise(v.x * 1.7 + seed * 9 + n * 3, v.y * 1.7 + 5, v.z * 1.7 + n) * 0.32
      if (v.y < 0) v.y *= 0.52
      v.multiplyScalar(bump).applyAxisAngle(UP, turn)
      p.setXYZ(i, bx + v.x * rx, by + v.y * ry, bz + v.z * rx)
      c.copy(a).lerp(b, Math.min(1, Math.max(0, ((by + v.y * ry - bottom) / (top - bottom)) * 1.1 - 0.05))).toArray(col, i * 3)
    }
    g.setAttribute('color', new BufferAttribute(col, 3))
    g.computeVertexNormals()
    return g.toNonIndexed()
  }))
}
const UP = new Vector3(0, 1, 0)
/** Broad flat blades in a clump; tall ones carry a loose diamond of seed. */
function reeds(n: number, h: number, w: number, spread: number, low: string, high: string, seed: number, heads?: string) {
  const r = rng(seed), pos: number[] = [], nor: number[] = [], uv: number[] = [], col: number[] = [], a = new Color(low), b = new Color(high), s = new Color(heads ?? '#fff')
  const put = (p: number[][], cs: Color[]) => p.forEach((q, i) => { pos.push(...q); nor.push(0, 1, 0); uv.push(0, 0); cs[i].toArray(col, col.length) })
  for (let i = 0; i < n; i++) {
    const t = (i / n) * 6.283 + r(), out = r() * spread, x = Math.cos(t) * out, z = Math.sin(t) * out, H = h * (0.6 + r() * 0.5), lean = (0.1 + r() * 0.28) * H, dx = Math.cos(t) * lean, dz = Math.sin(t) * lean, f = r() * 6.283, sx = Math.cos(f) * w, sz = Math.sin(f) * w
    const m = a.clone().lerp(b, 0.45), l = [x - sx * 0.5, 0, z - sz * 0.5], k = [x + sx * 0.5, 0, z + sz * 0.5], l2 = [x + dx * 0.35 - sx, H * 0.55, z + dz * 0.35 - sz], k2 = [x + dx * 0.35 + sx, H * 0.55, z + dz * 0.35 + sz], tip = [x + dx, H, z + dz]
    put([l, k, k2, l, k2, l2, l2, k2, tip], [a, a, m, a, m, m, m, m, b])
    if (heads && i % 3 === 0) { const g = f + 1.4, u = Math.cos(g), o = Math.sin(g), y = H * (0.3 + r() * 0.3), px = x + dx * 0.3, pz = z + dz * 0.3; put([[px, y, pz], [px + u * 0.36 - o * 0.09, y + 0.34, pz + o * 0.36 + u * 0.09], [px + u * 0.36 + o * 0.09, y + 0.3, pz + o * 0.36 - u * 0.09], [px + u * 0.36 - o * 0.09, y + 0.34, pz + o * 0.36 + u * 0.09], [px + u * 0.95, y + 0.36, pz + o * 0.95], [px + u * 0.36 + o * 0.09, y + 0.3, pz + o * 0.36 - u * 0.09]], [m, m, m, m, b, m]) }
    if (heads && i % 2 === 0) for (let j = 0; j < 5; j++) {
      const y = H * (0.9 + j * 0.055), q = 0.15 - j * 0.014, g = f + j * 2.4, ox = x + dx * (0.95 + j * 0.06), oz = z + dz * (0.95 + j * 0.06), ux = Math.cos(g), uz = Math.sin(g), w2 = q * 0.3
      put([[ox, y - q * 0.5, oz], [ox + ux * q * 0.9 - uz * w2, y + q * 0.6, oz + uz * q * 0.9 + ux * w2], [ox + ux * q * 1.1, y + q * 2, oz + uz * q * 1.1], [ox, y - q * 0.5, oz], [ox + ux * q * 1.1, y + q * 2, oz + uz * q * 1.1], [ox + ux * q * 0.7 + uz * w2, y + q * 0.8, oz + uz * q * 0.7 - ux * w2]], [s, s, s, s, s, s])
    }
  }
  return geo(pos, nor, uv, col)
}
function geo(pos: number[], nor: number[], uv: number[], col: number[]) {
  return new BufferGeometry().setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)).setAttribute('normal', new BufferAttribute(new Float32Array(nor), 3))
    .setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2)).setAttribute('color', new BufferAttribute(new Float32Array(col), 3))
}

/** Tapered limbs from point to point; each one is [from, to, radius at start, radius at end]. */
function wood(limbs: [number[], number[], number, number][], color: string) {
  const up = new Vector3(0, 1, 0), c = new Color(color)
  return mergeGeometries(limbs.map(([f, t, r0, r1], i) => {
    const a = new Vector3(...f), d = new Vector3(...t).sub(a), len = d.length(), g = new CylinderGeometry(r1 * 1.45, r0 * (i ? 1.4 : 2.1), len, 9, 1, true).translate(0, len / 2, 0)
    g.applyMatrix4(new Matrix4().compose(a, new Quaternion().setFromUnitVectors(up, d.normalize()), new Vector3(1, 1, 1)))
    const col = new Float32Array(g.attributes.position.count * 3)
    for (let k = 0; k < col.length; k += 3) c.clone().multiplyScalar(0.92 + (i % 3) * 0.06).toArray(col, k)
    return g.setAttribute('color', new BufferAttribute(col, 3))
  }))
}

function palm() {
  const pos: number[] = [], nor: number[] = [], uv: number[] = [], col: number[] = [], a = new Color('#4c7355'), b = new Color('#a9b45c'), c = new Color(), r = rng(8)
  for (let i = 0; i < 15; i++) {
    const t = (i / 15) * 6.283 * 2.02 + r() * 0.2, rise = i < 7 ? 1.5 : 0.55, len = 2.9 + r() * 0.5, cs = Math.cos(t), sn = Math.sin(t)
    const at = (s: number, side: number, drop: number) => { const q = s * len; return [cs * q - sn * side, 5.9 + rise * s * 1.3 - 2.7 * s * s - drop, sn * q + cs * side] }
    // each frond is a spine with separate leaflets on both sides
    for (let k = 1; k < 15; k++) for (const side of [-1, 1]) {
      const s = k / 15, w = Math.sin(Math.min(1, s * 1.15 + 0.12) * Math.PI) * 0.82 + 0.1
      const p0 = at(s - 0.035, 0, 0), p1 = at(s + 0.035, 0, 0), p2 = at(s + 0.1, side * w, w * 0.42)
      pos.push(...p0, ...p1, ...p2)
      c.copy(a).lerp(b, s * 0.7 + (i < 7 ? 0.3 : 0)).toArray(col, col.length); c.toArray(col, col.length); c.lerp(b, 0.4).toArray(col, col.length)
      for (let m = 0; m < 3; m++) { nor.push(cs * s * 0.6, 0.85, sn * s * 0.6); uv.push(0.02, 0.98) }
    }
  }
  return geo(pos, nor, uv, col)
}

function blades(n: number, h: number, w: number, seed: number) {
  const r = rng(seed), pos: number[] = [], nor: number[] = [], uv: number[] = [], col: number[] = []
  for (let i = 0; i < n; i++) {
    const a = r() * 6.283, x = (r() - 0.5) * 0.5, z = (r() - 0.5) * 0.5, H = h * (0.6 + r() * 0.6), lx = Math.cos(a), lz = Math.sin(a), b = (r() - 0.5) * 0.5
    pos.push(x - lx * w, 0, z - lz * w, x + lx * w, 0, z + lz * w, x + lz * b, H, z - lx * b)
    for (let k = 0; k < 3; k++) { nor.push(0, 1, 0); uv.push(0.02, 0.98); const v = k === 2 ? 1.22 : 0.93; col.push(v, v, v * 0.9) }
  }
  return geo(pos, nor, uv, col)
}
function flower() {
  const g = blades(3, 0.42, 0.03, 4), pos: number[] = [], nor: number[] = [], uv: number[] = [], col: number[] = []
  const r = rng(11), green = new Color('#5fa844')
  const c = g.attributes.color as BufferAttribute
  for (let i = 0; i < c.count; i++) green.toArray(c.array, i * 3)
  for (let i = 0; i < 4; i++) {
    const x = (r() - 0.5) * 0.6, z = (r() - 0.5) * 0.6, y = 0.34 + r() * 0.2
    for (let k = 0; k < 5; k++) {
      const a = (k / 5) * 6.283, b = a + 1.15, q = 0.17
      pos.push(x, y, z, x + Math.cos(a) * q, y + 0.09, z + Math.sin(a) * q, x + Math.cos(b) * q, y + 0.09, z + Math.sin(b) * q)
      for (let m = 0; m < 3; m++) { nor.push(0, 1, 0); uv.push(0.02, 0.98); const v = m ? 1 : 0.8; col.push(v, v, v) }
    }
  }
  return { petals: geo(pos, nor, uv, col), stems: g }
}

/** Prickly pear: flat pads stacked at angles, with a few red fruits. */
function pear() {
  const r = rng(52), s = new Shape(), pads: [number, number, number, number][] = [[0, 0.45, 0, 0.42], [0.35, 0.4, 0.2, 0.36], [-0.32, 0.42, -0.15, 0.38]]
  for (let i = 0; i < 9; i++) { const p = pads[i], a = r() * 6.283; pads.push([p[0] + Math.cos(a) * p[3] * 0.55, p[1] + p[3] * 1.35, p[2] + Math.sin(a) * p[3] * 0.55, p[3] * (0.78 + r() * 0.14)]) }
  pads.forEach(([x, y, z, q], i) => { s.ball(i % 2 ? '#a3ad6d' : '#8f9d63', [x, y, z], [q * 0.8, q, q * 0.24], [(r() - 0.5) * 0.4, r() * 3.1, (r() - 0.5) * 0.7]); if (i > 6) s.ball('#d6506a', [x, y + q * 1.05, z], [0.07, 0.11, 0.07]) })
  const g = s.build(); g.deleteAttribute('aLimb')
  return g
}
type Put = { m: Matrix4; start: number; tint?: Color }
export type Tree = { x: number; z: number; r: number }
export const TREES: Tree[] = []

export function makePlants() {
  TREES.length = 0
  const group = new Group()
  const leafy = material({ grows: 'plant', sway: 0.012, leaves: true })
  const leafyShadow = shadowMaterial({ grows: 'plant', sway: 0.012, leaves: true })
  const barky = material({ grows: 'plant', sway: 0.012, bark: true }), barkyShadow = shadowMaterial({ grows: 'plant', sway: 0.012 })
  const grassy = material({ grows: 'plant', sway: 0.16 }, { side: DoubleSide }), fronds = material({ grows: 'plant', sway: 0.012 }, { side: DoubleSide })
  const spawn = (g: BufferGeometry, mat: typeof leafy, list: Put[], shadow?: ReturnType<typeof shadowMaterial>, reach?: number) => {
    if (!list.length) return
    const mesh = new InstancedMesh(g.clone(), mat, list.length), start = new Float32Array(list.length)
    list.forEach((p, i) => { mesh.setMatrixAt(i, p.m); start[i] = p.start; if (p.tint) mesh.setColorAt(i, p.tint) })
    mesh.geometry.setAttribute('aStart', new InstancedBufferAttribute(start, 1))
    mesh.frustumCulled = false
    mesh.receiveShadow = true
    if (shadow) { mesh.castShadow = true; (mesh as Mesh).customDepthMaterial = shadow }
    group.add(mesh)
    thin(mesh, list.map((p) => p.m), (h, i) => h > list[i].start, reach)
  }
  const bloom = plan.grove.bloom
  const kinds = {
    oak: [canopy([[0, 4.1, 0, 1.75, 1.45], [1.35, 3.5, 0.5, 1.2, 1], [-1.25, 3.6, 0.6, 1.25, 1.05], [0.1, 3.4, -1.3, 1.2, 1], [0.4, 5, -0.2, 1.1, 0.95]], '#5b6b46', '#84904f', 1),
      wood([[[0, -0.3, 0], [0.1, 1.5, 0.05], 0.36, 0.24], [[0.1, 1.5, 0.05], [0, 4, 0], 0.22, 0.1], [[0.1, 1.4, 0.05], [1.3, 3.2, 0.5], 0.17, 0.07], [[0.1, 1.6, 0], [-1.2, 3.3, 0.6], 0.17, 0.07], [[0.05, 1.9, 0], [0.1, 3.2, -1.2], 0.14, 0.06]], '#b3a298')],
    pine: [canopy([[0, 5.9, 0, 2, 0.8], [1.5, 5.5, 0.4, 1.35, 0.62], [-1.4, 5.55, -0.5, 1.45, 0.65], [0.2, 5.5, 1.5, 1.25, 0.6], [-0.1, 5.5, -1.5, 1.3, 0.6]], '#4a5e47', '#71804c', 2),
      wood([[[0, -0.3, 0], [0.35, 2.6, 0.1], 0.32, 0.22], [[0.35, 2.6, 0.1], [0, 5.4, 0], 0.22, 0.12], [[0.25, 3.6, 0.1], [1.5, 5.2, 0.4], 0.12, 0.06], [[0.3, 3.3, 0], [-1.3, 5.2, -0.5], 0.13, 0.06], [[0.2, 3.9, 0], [0.2, 5.2, 1.4], 0.1, 0.05]], '#b5a296')],
    cypress: [canopy([[0, 1.5, 0, 0.72, 1.2], [0, 3, 0, 0.68, 1.3], [0, 4.6, 0, 0.5, 1.25], [0, 5.9, 0, 0.26, 0.8]], '#42594a', '#66794b', 3), wood([[[0, -0.3, 0], [0, 1.6, 0], 0.2, 0.14]], '#a08e8a')],
    blossom: [canopy([[0, 3.5, 0, 1.4, 1.1], [1.15, 3, 0.4, 1.05, 0.85], [-1.1, 3.1, -0.3, 1.1, 0.9], [0, 2.9, -1.1, 0.95, 0.8]], bloom[0], bloom[1], 4),
      wood([[[0, -0.3, 0], [-0.1, 1.2, 0.05], 0.26, 0.18], [[-0.1, 1.2, 0.05], [0.1, 3.3, 0], 0.17, 0.08], [[-0.1, 1.1, 0], [1.1, 2.8, 0.4], 0.13, 0.05], [[-0.1, 1.3, 0], [-1, 2.9, -0.3], 0.13, 0.05]], '#957f80')],
    palm: [palm(), wood([[[0, -0.3, 0], [0.16, 1.4, 0], 0.27, 0.2], [[0.16, 1.4, 0], [0.22, 3, 0], 0.2, 0.17], [[0.22, 3, 0], [0.13, 4.6, 0], 0.17, 0.15], [[0.13, 4.6, 0], [0, 6, 0], 0.15, 0.17]], '#b39a86')],
  } as const
  const mini = {
    oak: canopy([[0, 3.9, 0, 1.85, 1.6], [1, 3.4, 0.6, 1.2, 1]], '#5b6b46', '#8b9552', 21), cypress: canopy([[0, 2, 0, 0.75, 1.9], [0, 4.4, 0, 0.55, 1.9]], '#42594a', '#66794b', 22), blossom: canopy([[0, 3.3, 0, 1.6, 1.3], [-0.9, 3, -0.3, 1.1, 0.9]], bloom[0], bloom[1], 23),
  }
  type Kind = keyof typeof kinds
  const puts: Record<Kind, Put[]> = { oak: [], pine: [], cypress: [], blossom: [], palm: [] }, small: Record<keyof typeof mini, Put[]> = { oak: [], cypress: [], blossom: [] }, bushes: Put[] = [], ivy: Put[] = [], petals: Put[] = [], grass: Put[] = []
  const g = plan.grove, rand = rng(23), petal = ['#4f60d6', '#5f74ea', '#fbf3df', '#4f60d6', '#6a62dc', '#f6dd7a'].map((c) => new Color(c)), green = () => new Color().setHSL(0.17 + rand() * 0.12, 0.3, 0.84 + rand() * 0.12)

  for (const p of [[-46, 5], [-36, 3], [-28, 5], [-10, 5.5], [14, 6], [22, 7], [30, 9], [38, 12], [-40, 8], [2, 8], [-54, 9], [-64, 14], [-73, 20], [46, 12], [54, 13], [62, 17], [68, 20]]) {
    const z = plan.city ? coast(p[0]) - 7 - (p[1] % 3) * 0.8 : Math.min(p[1], coast(p[0]) - 7)
    if (plan.city && (Math.abs(p[0] - GIFT.x) < 4 || Math.abs(p[0] - streamX(z)) < 5 || blocked(p[0], z, 1) || roadDistance(p[0], z) < 2.2 || Math.hypot(p[0], z) > 104)) continue
    puts.palm.push({ m: stand(p[0], z, height(p[0], z), rand() * 6, 0.9 + rand() * 0.35), start: 0.25 + rand() * 0.3 }); TREES.push({ x: p[0], z, r: 1.4 })
  }
  puts.blossom.push({ m: stand(GIFT.x, GIFT.z, height(GIFT.x, GIFT.z), 1, 1.05), start: 0.6 }); TREES.push({ ...GIFT, r: 1.6 })
  for (let i = 0; i < 60000 && TREES.length < 820; i++) {
    const q = 124 * Math.sqrt(rand()), a = rand() * 6.283, x = q * Math.cos(a), z = q * Math.sin(a), d = coast(x) - z, h = height(x, z)
    if (d < 11 || h < 0.8 || roadDistance(x, z) < 2.9 || blocked(x, z, 0.9) || Math.abs(x - streamX(z)) < 3.4 || Math.hypot(x - PLAZA.x, z - PLAZA.z) < 8.5) continue
    const wild = d > plan.hillFrom + 8, gap = wild ? 2.5 : 3.6
    if (!wild && noise(x * 0.1 + plan.shift, 9, z * 0.1) < 0.36) continue
    if (TREES.some((t) => Math.hypot(t.x - x, t.z - z) < gap) || Math.hypot(x - FACTORY.x, z - FACTORY.z) < 11) continue
    const v = rand(), kind: Kind = wild ? (v < 0.42 + (0.34 - g.oak) * 0.47 ? 'pine' : v < 0.85 + (0.2 - g.cypress) * 0.6 ? 'oak' : 'cypress') : v < g.oak ? 'oak' : v < g.oak + g.blossom ? 'blossom' : v < g.oak + g.blossom + g.cypress ? 'cypress' : 'pine'
    puts[kind].push({ m: stand(x, z, h, rand() * 6.3, (wild ? 0.95 : 0.8) + rand() * 0.45), start: 0.22 + rand() * 0.5, tint: kind === 'blossom' ? undefined : green() })
    TREES.push({ x, z, r: 1.6 })
  }
  for (const b of BEDS) {
    const m = stand(b.x, b.z, b.h, rand() * 6.3, b.size)
    if (b.kind === 'tree') small[rand() < 0.35 ? 'blossom' : rand() < 0.5 ? 'cypress' : 'oak'].push({ m: stand(b.x, b.z, b.h, rand() * 6.3, b.size * 0.62), start: b.start })
    else if (b.kind === 'flowers') for (let i = 0; i < 2; i++) petals.push({ m: stand(b.x + (rand() - 0.5) * 0.5, b.z + (rand() - 0.5) * 0.3, b.h, rand() * 6, b.size * 1.25), start: b.start, tint: petal[Math.floor(rand() * 6)] })
    else (b.kind === 'ivy' ? ivy : bushes).push({ m, start: b.start, tint: green() })
  }
  for (let i = 0, n = 0; i < 16000 && n < 560; i++) {
    const x = (rand() - 0.5) * 190, z = (rand() - 0.5) * 190, d = coast(x) - z
    if (d < 9 || Math.hypot(x, z) > 106 || roadDistance(x, z) < 2.4 || blocked(x, z, 0.1) || Math.abs(x - streamX(z)) < 2.7 || Math.hypot(x - PLAZA.x, z - PLAZA.z) < 7.4) continue
    bushes.push({ m: stand(x, z, height(x, z), rand() * 6, 0.55 + rand() * 0.6), start: 0.15 + rand() * 0.5, tint: green() }); n++
  }
  const c = new Color()
  for (let i = 0; i < 90000 && grass.length < 9500; i++) {
    const q = 102 * Math.sqrt(rand()), a = rand() * 6.283, x = q * Math.cos(a), z = q * Math.sin(a), d = coast(x) - z
    if (d < 10.8 || roadDistance(x, z) < 1.7 || blocked(x, z, -0.6) || Math.abs(x - streamX(z)) < 2.5 || Math.hypot(x - PLAZA.x, z - PLAZA.z) < 7) continue
    const h = height(x, z), meadow = noise(x * 0.13 + 5 + plan.shift, 4, z * 0.13)
    grass.push({ m: stand(x, z, h - 0.03, rand() * 6, 0.8 + rand() * 0.5 + 0.2, 0.6 + meadow * 1.1), start: 0.05 + rand() * 0.45, tint: groundColor(x, z, h, c).clone() })
    if (meadow > 0.52 && rand() < 0.42) petals.push({ m: stand(x + 0.4, z, h, rand() * 6, 1.1 + rand() * 0.6), start: 0.3 + rand() * 0.4, tint: petal[Math.floor(noise(x * 0.09, 6, z * 0.09) * 11.9) % 6] })
  }
  for (const k of Object.keys(kinds) as Kind[]) {
    spawn(kinds[k][0], k === 'palm' ? fronds : leafy, puts[k], leafyShadow)
    spawn(kinds[k][1], barky, puts[k].map(({ m, start }) => ({ m, start })), barkyShadow)
  }
  const bush = canopy([[0, 0.42, 0, 0.8, 0.7], [0.55, 0.3, 0.2, 0.55, 0.48], [-0.45, 0.32, -0.2, 0.62, 0.5]], '#66744a', '#9a9f58', 6)
  spawn(bush, leafy, bushes, leafyShadow)
  spawn(canopy([[0, 0.5, 0, 0.7, 0.8]], '#5a6d48', '#87924f', 7), leafy, ivy)
  for (const k of ['oak', 'cypress', 'blossom'] as const) { spawn(mini[k], leafy, small[k], leafyShadow); spawn(kinds[k][1], barky, small[k].map(({ m, start }) => ({ m, start }))) }
  // reeds crowd the stream, and gather in loose stands behind the beach
  const tall: Put[] = [], rust: Put[] = [], agave: Put[] = [], pears: Put[] = []
  for (let i = 0; i < 16000 && tall.length < 600; i++) {
    const nearStream = rand() < 0.6, z = nearStream ? -98 + rand() * 112 : rand() * 130 - 100, x = nearStream ? streamX(z) + (rand() < 0.5 ? -1 : 1) * (2.5 + rand() * 2.4) : (rand() - 0.5) * 180, d = coast(x) - z
    if (d < 7 || Math.hypot(x, z) > 106 || roadDistance(x, z) < 2.6 || blocked(x, z, 0.6) || Math.hypot(x - GIFT.x, z - GIFT.z) < 9 || (!nearStream && noise(x * 0.11 + 30, 8, z * 0.11) < 0.62)) continue
    const m = stand(x, z, height(x, z) - 0.05, rand() * 6.3, 0.75 + rand() * 0.55)
    if (rand() < 0.2) rust.push({ m, start: 0.1 + rand() * 0.4 }); else tall.push({ m, start: 0.12 + rand() * 0.45, tint: new Color().setHSL(0.13, 0.4, 0.86 + rand() * 0.12) })
  }
  for (let i = 0; i < 8000 && agave.length < 130; i++) {
    const x = (rand() - 0.5) * 190, z = (rand() - 0.5) * 190, d = coast(x) - z
    if (d < 10 || Math.hypot(x, z) > 106 || roadDistance(x, z) < 2.6 || blocked(x, z, 0.8) || Math.abs(x - streamX(z)) < 4 || Math.hypot(x - GIFT.x, z - GIFT.z) < 5) continue
    if (agave.length % 3 === 2) { pears.push({ m: stand(x + 1.2, z, height(x + 1.2, z), rand() * 6.3, 0.8 + rand() * 0.5), start: 0.25 + rand() * 0.4 }) }
    agave.push({ m: stand(x, z, height(x, z), rand() * 6.3, 0.7 + rand() * 0.6), start: 0.2 + rand() * 0.4 })
  }
  const stiff = material({ grows: 'plant', sway: 0.03 }, { side: DoubleSide }), stiffShadow = shadowMaterial({ grows: 'plant', sway: 0.03 })
  spawn(reeds(15, 2.7, 0.125, 0.75, '#4e6650', '#a7a763', 14, '#dfb878'), stiff, tall, stiffShadow)
  spawn(reeds(10, 1, 0.07, 0.45, '#7b3f3a', '#b0604a', 15), stiff, rust)
  spawn(reeds(26, 1.15, 0.085, 0.95, '#4f7a68', '#9db98a', 16), stiff, agave, stiffShadow)
  spawn(pear(), leafy, pears, leafyShadow)
  const f = flower()
  spawn(f.petals, grassy, petals, undefined, 95)
  spawn(f.stems, grassy, petals.map(({ m, start }) => ({ m, start })), undefined, 60)
  spawn(reeds(4, 0.52, 0.085, 0.4, '#ececec', '#ffffff', 9), grassy, grass, undefined, 90)
  return group
}
