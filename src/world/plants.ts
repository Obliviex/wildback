// Everything that grows: where the trees, bushes, reeds, flowers and long grass stand. trees.ts holds how trees are shaped.
import { BufferAttribute, BufferGeometry, Color, DoubleSide, Group, IcosahedronGeometry, InstancedBufferAttribute, InstancedMesh, Matrix4, Mesh, Vector3 } from 'three'
import { brook, coast, height, noise, rng, shore, stand, streamX, smooth } from './globe.ts'
import { groundColor } from './ground.ts'
import { material, shadowMaterial, thin } from './heal.ts'
import { atStand, BRIDGES, blocked, FACTORY, GIFT, OBSTACLES, PLAZA, roadDistance, beachAt, nearPier } from './layout.ts'
import { plan } from './plan.ts'
import { BEDS, BENCHES } from './buildings.ts'
import { Shape } from './shape.ts'
import { almond, core, cypress, leaves, oak, palm, pine, wood, type Clump, type Grown, willow } from './trees.ts'

/** Broad flat blades in a clump; tall ones carry a loose diamond of seed. */
function reeds(n: number, h: number, w: number, spread: number, low: string, high: string, seed: number, heads?: string) {
  w *= 0.58; n = Math.round(n * 1.3)
  const r = rng(seed), pos: number[] = [], nor: number[] = [], uv: number[] = [], col: number[] = [], a = new Color(low), b = new Color(high), s = new Color(heads ?? '#fff')
  const put = (p: number[][], cs: Color[]) => p.forEach((q, i) => { pos.push(...q); nor.push(0, 1, 0); uv.push(0, 0); cs[i].toArray(col, col.length) })
  for (let i = 0; i < n; i++) {
    const t = (i / n) * 6.283 + r(), out = r() * spread, x = Math.cos(t) * out, z = Math.sin(t) * out, H = h * (0.6 + r() * 0.5), lean = (0.1 + r() * 0.28) * H, dx = Math.cos(t) * lean, dz = Math.sin(t) * lean, f = r() * 6.283, sx = Math.cos(f) * w, sz = Math.sin(f) * w
    const m = a.clone().lerp(b, 0.45), l = [x - sx * 0.5, 0, z - sz * 0.5], k = [x + sx * 0.5, 0, z + sz * 0.5], l2 = [x + dx * 0.25 - sx, H * 0.42, z + dz * 0.25 - sz], k2 = [x + dx * 0.25 + sx, H * 0.42, z + dz * 0.25 + sz], tip = [x + dx, H, z + dz]
    put([l, k, k2, l, k2, l2, l2, k2, tip], [a, a, m, a, m, m, m, m, b])
    if (heads && i % 3 === 0) { const g = f + 1.4, u = Math.cos(g), o = Math.sin(g), y = H * (0.3 + r() * 0.3), px = x + dx * 0.3, pz = z + dz * 0.3; put([[px, y, pz], [px + u * 0.36 - o * 0.09, y + 0.34, pz + o * 0.36 + u * 0.09], [px + u * 0.36 + o * 0.09, y + 0.3, pz + o * 0.36 - u * 0.09], [px + u * 0.36 - o * 0.09, y + 0.34, pz + o * 0.36 + u * 0.09], [px + u * 0.95, y + 0.36, pz + o * 0.95], [px + u * 0.36 + o * 0.09, y + 0.3, pz + o * 0.36 - u * 0.09]], [m, m, m, m, b, m]) }
    if (heads && i % 2 === 0) for (let j = 0; j < 5; j++) {
      const y = H * (0.9 + j * 0.034), q = 0.092 - j * 0.009, g = f + j * 2.4, ox = x + dx * (0.95 + j * 0.06), oz = z + dz * (0.95 + j * 0.06), ux = Math.cos(g), uz = Math.sin(g), w2 = q * 0.3
      put([[ox, y - q * 0.5, oz], [ox + ux * q * 0.9 - uz * w2, y + q * 0.6, oz + uz * q * 0.9 + ux * w2], [ox + ux * q * 1.1, y + q * 2, oz + uz * q * 1.1], [ox, y - q * 0.5, oz], [ox + ux * q * 1.1, y + q * 2, oz + uz * q * 1.1], [ox + ux * q * 0.7 + uz * w2, y + q * 0.8, oz + uz * q * 0.7 - ux * w2]], [s, s, s, s, s, s])
    }
  }
  return geo(pos, nor, uv, col)
}
function geo(pos: number[], nor: number[], uv: number[], col: number[]) {
  return new BufferGeometry().setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)).setAttribute('normal', new BufferAttribute(new Float32Array(nor), 3))
    .setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2)).setAttribute('color', new BufferAttribute(new Float32Array(col), 3))
}

/** A loose handful of small flowers on thin stems. */
function flower() {
  const pos: number[] = [], nor: number[] = [], uv: number[] = [], col: number[] = [], r = rng(11), stem = { pos: [] as number[], nor: [] as number[], uv: [] as number[], col: [] as number[] }, green = new Color('#7c8f4c')
  for (let i = 0; i < 9; i++) {
    const a = i * 2.4, out = 0.09 + 0.1 * Math.sqrt(i) * (0.7 + r() * 0.6), x = Math.cos(a) * out, z = Math.sin(a) * out, y = 0.2 + r() * 0.17, lean = r() * 6.283, q = 0.048 + r() * 0.022
    for (let k = 0; k < 6; k++) { // cupped petals, darker at the heart
      const b = lean + (k / 6) * 6.283, w = 0.4, tx = Math.cos(b), tz = Math.sin(b), l = [x + Math.cos(b - w) * q * 0.72, y + 0.022, z + Math.sin(b - w) * q * 0.72], m = [x + Math.cos(b + w) * q * 0.72, y + 0.022, z + Math.sin(b + w) * q * 0.72], tip = [x + tx * q * 1.25, y + 0.012, z + tz * q * 1.25]
      pos.push(x, y, z, ...m, ...l, ...l, ...m, ...tip)
      for (let n = 0; n < 6; n++) { nor.push(tx * 0.3, 0.9, tz * 0.3); uv.push(0, 0); const v = n ? 0.9 + (k % 2) * 0.14 : 0.5; col.push(v, v, v) }
    }
    const bx = x * 0.45, bz = z * 0.45, s = 0.007
    stem.pos.push(bx - s, 0, bz, bx + s, 0, bz, x, y, z, bx, 0, bz - s, bx, 0, bz + s, x, y, z, bx, 0, bz, bx + 0.02, 0, bz + 0.02, bx + Math.cos(lean) * 0.12, 0.13, bz + Math.sin(lean) * 0.12)
    for (let n = 0; n < 9; n++) { stem.nor.push(0, 1, 0); stem.uv.push(0, 0); const v = n % 3 === 2 ? 1.15 : 0.8; stem.col.push(green.r * v, green.g * v, green.b * v) }
  }
  return { petals: geo(pos, nor, uv, col), stems: geo(stem.pos, stem.nor, stem.uv, stem.col) }
}
/** Dry leaves and needles lying about under a tree. */
function fallen() {
  const r = rng(61), pos: number[] = [], nor: number[] = [], uv: number[] = [], col: number[] = [], shades = ['#a9793f', '#8d6a3d', '#b99550', '#75673c'].map((c) => new Color(c))
  for (let i = 0; i < 70; i++) {
    const a = r() * 6.283, q = 2.3 * Math.sqrt(r()), x = Math.cos(a) * q, z = Math.sin(a) * q, f = r() * 6.283, l = 0.05 + r() * 0.05, w = 0.022, cs = Math.cos(f), sn = Math.sin(f), y = 0.03, c = shades[i % 4]
    pos.push(x - cs * l, y, z - sn * l, x + sn * w, y + 0.02, z - cs * w, x + cs * l, y + 0.015, z + sn * l, x - cs * l, y, z - sn * l, x + cs * l, y + 0.015, z + sn * l, x - sn * w, y + 0.008, z + cs * w)
    for (let n = 0; n < 6; n++) { nor.push(0, 1, 0); uv.push(0, 0); const v = n < 3 ? 1.1 : 0.85; col.push(c.r * v, c.g * v, c.b * v) }
  }
  return geo(pos, nor, uv, col)
}
/** Pale weathered stones with flat faces. */
function stone(seed: number) {
  const g = new IcosahedronGeometry(1, 2), p = g.attributes.position, v = new Vector3(), a = new Color(seed % 2 ? '#c6b7a2' : '#aea2a0'), c = new Color(), col = new Float32Array(p.count * 3)
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const k = 0.70 + noise(v.x * 1.5 + seed * 7, v.y * 1.5, v.z * 1.5 + seed) * 0.52 + noise(v.x * 4 + seed, v.y * 4, v.z * 4) * 0.13; v.multiplyScalar(k); v.y = Math.max(-0.25, v.y * 0.62); p.setXYZ(i, v.x * 1.15, v.y, v.z * 0.9); c.copy(a).multiplyScalar(0.84 + Math.max(0, v.y) * 0.35).toArray(col, i * 3) }
  g.setAttribute('color', new BufferAttribute(col, 3)); g.deleteAttribute('uv'); g.computeVertexNormals()
  return g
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
/** What a plant is drawn from. `petals` take a colour of their own. */
export type Part = { g: BufferGeometry; mat: ReturnType<typeof material>; shadow?: ReturnType<typeof shadowMaterial>; petals?: boolean }
export type GardenParts = Record<'flower' | 'bush' | 'tree', Part[][]>

export function makePlants() {
  TREES.length = 0
  const group = new Group()
  const leafy = material({ grows: 'plant', sway: 0.012, leaves: true })
  const leafyShadow = shadowMaterial({ grows: 'plant', sway: 0.012, leaves: true })
  const barky = material({ grows: 'plant', sway: 0.012, bark: true }), barkyShadow = shadowMaterial({ grows: 'plant', sway: 0.012 })
  const grassy = material({ own: 'leaf', grows: 'plant', sway: 0.16 }, { side: DoubleSide }), fronds = material({ own: 'leaf', grows: 'plant', sway: 0.012 }, { side: DoubleSide }), frondShadow = shadowMaterial({ grows: 'plant', sway: 0.012 })
  const CLOSE = 24, dainty = material({ own: 'leaf', grows: 'plant', sway: 0.012, leaves: true, fine: CLOSE }, { side: DoubleSide }), LEAFY = 62, loose = material({ grows: 'plant', sway: 0.012, leaves: true, fine: LEAFY }, { side: DoubleSide }), stiff = material({ grows: 'plant', sway: 0.03 }, { side: DoubleSide })
  const spawn = (g: BufferGeometry, mat: typeof leafy, list: Put[], shadow?: ReturnType<typeof shadowMaterial>, reach?: number, from = 0, sharp = from > 0) => {
    if (!list.length) return
    const mesh = new InstancedMesh(g.clone(), mat, list.length), start = new Float32Array(list.length)
    list.forEach((p, i) => { mesh.setMatrixAt(i, p.m); start[i] = p.start; if (p.tint) mesh.setColorAt(i, p.tint) })
    mesh.geometry.setAttribute('aStart', new InstancedBufferAttribute(start, 1))
    mesh.frustumCulled = false
    mesh.receiveShadow = true
    if (shadow) { mesh.castShadow = true; (mesh as Mesh).customDepthMaterial = shadow }
    if (shadow && mat === leafy) mesh.userData.crown = true
    if (mat === loose || mat === grassy || mat === stiff) mesh.userData.blades = mat === grassy ? 20 : 26 // further off, fewer and broader leaves do
    group.add(mesh)
    thin(mesh, list.map((p) => p.m), (h, i) => h > list[i].start, reach, from, sharp)
  }
  const bloom = plan.grove.bloom.map((c) => '#' + new Color(c).lerp(new Color('#b9a892'), 0.16).getHexString())
  const PINE = ['#3a5136', '#8b9a4a'], OAK = ['#45592f', '#a6b04c'], WILLOW = ['#56692f', '#c3c258'], CYPRESS = ['#2f4438', '#566b41'], BARK = '#a3979a'
  // two or three different trees of every kind
  type Model = { middle: BufferGeometry; leaf?: BufferGeometry; /** Smaller leaves that fill the gaps when you stand close. */ sprigs?: BufferGeometry; wood: BufferGeometry; /** A plainer copy for when it is far off. */ far?: { middle: BufferGeometry; wood: BufferGeometry } }
  const grown = (g: Grown, n: number, leaf: Parameters<typeof leaves>[2], [low, high]: string[], bark: string, seed: number): Model => ({ middle: core(g.clumps, low, high, seed), leaf: leaves(g.clumps, n, leaf, low, high, seed), sprigs: leaves(g.clumps, Math.round(n * 1.5), { ...leaf, long: leaf.long * 0.62, wide: leaf.wide * 0.7, out: Math.min(1, leaf.out + 0.18) }, low, high, seed + 50), wood: wood(g.limbs, bark, seed), far: { middle: core(g.clumps, low, high, seed, 1.02, 1), wood: wood(g.limbs, bark, seed, 0, true) } })
  const palms = [1, 2].map(palm)
  const kinds = {
    oak: [1, 2, 3].map((n) => grown(oak(n), 1150, { long: 0.3, wide: 0.085, out: 0.32, droop: 0.1 }, OAK, BARK, n)),
    pine: [4, 5, 6].map((n) => grown(pine(n), 1350, { long: 0.36, wide: 0.055, out: 0.42, lift: 0.3 }, PINE, '#ab9b98', n)),
    cypress: [7, 8].map((n) => grown(cypress(n), 1100, { long: 0.42, wide: 0.05, out: 0.22, lift: 1.3 }, CYPRESS, '#93857f', n)),
    blossom: [9, 10].map((n) => grown(almond(n), 1000, { long: 0.2, wide: 0.075, out: 0.4, bloom: [9, '#8f9a56'] }, bloom, '#87767c', n)),
    willow: [1, 2].map((n) => grown(willow(n), 2100, { long: 0.62, wide: 0.036, out: 0.16, droop: 1.9 }, WILLOW, BARK, n + 20)),
    palm: palms.map((p): Model => ({ middle: p.fronds, wood: p.trunk })),
  }
  type Kind = keyof typeof kinds
  const puts: Record<Kind, Put[]> = { oak: [], pine: [], cypress: [], blossom: [], willow: [], palm: [] }, bushes: Put[] = [], litter: Put[] = [], ivy: Put[] = [], petals: Put[] = [], grass: Put[] = []
  const g = plan.grove, rand = rng(23), petal = ['#5666c4', '#6a7bd0', '#f3ead6', '#5666c4', '#7a70c4', '#ead183'].map((c) => new Color(c)), green = () => new Color().setHSL(0.17 + rand() * 0.12, 0.3, 0.84 + rand() * 0.12)

  if (plan.kind === 'bay') for (const p of [[-46, 5], [-36, 3], [-28, 5], [-10, 5.5], [14, 6], [22, 7], [30, 9], [38, 12], [-40, 8], [2, 8], [-54, 9], [-64, 14], [-73, 20], [46, 12], [54, 13], [62, 17], [68, 20]]) {
    const z = plan.city ? coast(p[0]) - 7 - (p[1] % 3) * 0.8 : Math.min(p[1], coast(p[0]) - 7)
    if (plan.city && (Math.abs(p[0] - GIFT.x) < 4 || Math.abs(p[0] - streamX(z)) < 5 || blocked(p[0], z, 1) || roadDistance(p[0], z) < 2.2 || Math.hypot(p[0], z) > 104)) continue
    puts.palm.push({ m: stand(p[0], z, height(p[0], z), rand() * 6, 0.85 + rand() * 0.4), start: 0.25 + rand() * 0.3 }); TREES.push({ x: p[0], z, r: 1.4 })
  }
  if (plan.kind === 'lake' || plan.kind === 'river') for (let i = 0, n = 0; i < 2500 && n < 30; i++) { // willows lean over the banks
    const p = beachAt(rand(), 1.6 + rand() * 2.6)!
    if (Math.hypot(p.x - GIFT.x, p.z - GIFT.z) < 5 || nearPier(p.x, 4.5) || blocked(p.x, p.z, 1) || roadDistance(p.x, p.z) < 2.6 || brook(p.x, p.z) < 4.5 || BRIDGES.some((b) => b.some((q) => Math.hypot(q.x - p.x, q.z - p.z) < 5)) || BENCHES.some((o) => Math.hypot(o.x - p.x, o.z - p.z) < 2.2) || OBSTACLES.some((o) => Math.hypot(o.x - p.x, o.z - p.z) < o.r + 0.8) || TREES.some((t) => Math.hypot(t.x - p.x, t.z - p.z) < 9)) continue
    puts.willow.push({ m: stand(p.x, p.z, height(p.x, p.z), rand() * 6, 0.85 + rand() * 0.4), start: 0.2 + rand() * 0.35, tint: green() }); TREES.push({ x: p.x, z: p.z, r: 1.5 }); n++
  }
  if (plan.kind === 'island' || plan.kind === 'oasis') for (let i = 0, n = 0, want = plan.kind === 'oasis' ? 64 : 46; i < 3000 && n < want; i++) { // palms all the way round the water
    const p = beachAt(rand(), plan.beach * 0.6 + rand() * (plan.kind === 'oasis' ? 16 : 5))!
    if (Math.hypot(p.x - GIFT.x, p.z - GIFT.z) < 4.5 || Math.hypot(p.x - PLAZA.x, p.z - PLAZA.z) < 8 || blocked(p.x, p.z, 1) || nearPier(p.x, 3) || roadDistance(p.x, p.z) < 2 || BENCHES.some((o) => Math.hypot(o.x - p.x, o.z - p.z) < 1.8) || OBSTACLES.some((o) => Math.hypot(o.x - p.x, o.z - p.z) < o.r + 0.7) || TREES.some((t) => Math.hypot(t.x - p.x, t.z - p.z) < 2.8)) continue
    puts.palm.push({ m: stand(p.x, p.z, height(p.x, p.z), rand() * 6, 0.8 + rand() * 0.5), start: 0.25 + rand() * 0.3 }); TREES.push({ x: p.x, z: p.z, r: 1.4 }); n++
  }
  puts.blossom.push({ m: stand(GIFT.x, GIFT.z, height(GIFT.x, GIFT.z), 1, 1.05), start: 0.6 }); TREES.push({ ...GIFT, r: 1.6 })
  const many = { bay: 640, lake: 680, river: 640, island: 420, valley: 680, hill: 560, woods: 800, oasis: 190 }[plan.kind]
  for (let i = 0; i < 60000 && TREES.length < many; i++) {
    const q = 124 * Math.sqrt(rand()), a = rand() * 6.283, x = q * Math.cos(a), z = q * Math.sin(a), d = shore(x, z), h = height(x, z)
    if (d < plan.edge - 1.5 || h < 0.8 || roadDistance(x, z) < 2.9 || blocked(x, z, 1.35) || atStand(x, z, 0.7) || brook(x, z) < 3.4 || Math.hypot(x - PLAZA.x, z - PLAZA.z) < 8.5) continue
    const wild = plan.kind === 'bay' ? d > plan.hillFrom + 8 : plan.kind === 'valley' ? Math.abs(x - streamX(z)) > 50 : Math.hypot(x, z) > plan.wild, gap = wild ? 3.3 : 4.2
    if (plan.kind === 'oasis' && rand() < smooth(16, 40, d)) continue // nothing but sand further out
    if (!wild && noise(x * 0.1 + plan.shift, 9, z * 0.1) < 0.36) continue
    if (OBSTACLES.some((o) => Math.hypot(o.x - x, o.z - z) < o.r + 0.7) || TREES.some((t) => Math.hypot(t.x - x, t.z - z) < gap) || Math.hypot(x - FACTORY.x, z - FACTORY.z) < 11) continue
    const v = rand(); let kind: Kind = wild ? (v < 0.42 + (0.34 - g.oak) * 0.47 ? 'pine' : v < 0.85 + (0.2 - g.cypress) * 0.6 ? 'oak' : 'cypress') : v < g.oak ? 'oak' : v < g.oak + g.blossom ? 'blossom' : v < g.oak + g.blossom + g.cypress ? 'cypress' : 'pine', leafy_ = { lake: 0.7, river: 0.8, valley: 0.6, woods: 0.55, oasis: 0.5, hill: 0.3, bay: 0, island: 0 }[plan.kind], wet = (plan.wet && !plan.sea && d < 17) || brook(x, z) < 9
    if (leafy_ && kind !== 'blossom' && wet && plan.kind !== 'oasis' && rand() < 0.62) kind = 'willow'; else if (leafy_ && kind === 'pine' && rand() < leafy_) kind = 'oak'
    puts[kind].push({ m: stand(x, z, h, rand() * 6.3, (wild ? 0.9 : 0.74) + rand() * 0.42), start: 0.22 + rand() * 0.5, tint: kind === 'blossom' ? undefined : green() })
    litter.push({ m: stand(x, z, h, rand() * 6.3, 0.9 + rand() * 0.3), start: 0.3 + rand() * 0.4 })
    TREES.push({ x, z, r: 1.6 })
  }
  for (const b of BEDS) {
    const m = stand(b.x, b.z, b.h, rand() * 6.3, b.size)
    if (b.kind === 'tree') puts[rand() < 0.35 ? 'blossom' : rand() < 0.5 ? 'cypress' : 'oak'].push({ m: stand(b.x, b.z, b.h, rand() * 6.3, b.size * 0.5), start: b.start })
    else if (b.kind === 'flowers') for (let i = 0; i < 2; i++) petals.push({ m: stand(b.x + (rand() - 0.5) * 0.4, b.z + (rand() - 0.5) * 0.25, b.h, rand() * 6, Math.max(0.75, b.size * 1.3)), start: b.start, tint: petal[Math.floor(rand() * 6)] })
    else (b.kind === 'ivy' ? ivy : bushes).push({ m, start: b.start, tint: green() })
  }
  for (let i = 0, n = 0; i < 16000 && n < 760; i++) {
    const x = (rand() - 0.5) * 190, z = (rand() - 0.5) * 190, d = shore(x, z)
    if (d < plan.edge - 3.5 || Math.hypot(x, z) > 106 || roadDistance(x, z) < 2.4 || blocked(x, z, 0.1) || atStand(x, z, 0.3) || brook(x, z) < 2.7 || Math.hypot(x - PLAZA.x, z - PLAZA.z) < 7.4) continue
    bushes.push({ m: stand(x, z, height(x, z), rand() * 6, 0.6 + rand() * 0.7), start: 0.15 + rand() * 0.5, tint: green() }); n++
  }
  const c = new Color()
  for (let i = 0; i < 90000 && grass.length < 9500; i++) {
    const q = 102 * Math.sqrt(rand()), a = rand() * 6.283, x = q * Math.cos(a), z = q * Math.sin(a), d = shore(x, z)
    if (d < plan.beach + 1.3 || roadDistance(x, z) < 1.7 || blocked(x, z, -0.6) || atStand(x, z, 0) || brook(x, z) < 2.5 || Math.hypot(x - PLAZA.x, z - PLAZA.z) < 7) continue
    const h = height(x, z), meadow = noise(x * 0.13 + 5 + plan.shift, 4, z * 0.13)
    grass.push({ m: stand(x, z, h - 0.03, rand() * 6, 0.8 + rand() * 0.5 + 0.2, 0.6 + meadow * 1.1), start: 0.05 + rand() * 0.45, tint: groundColor(x, z, h, c).clone() })
    if (meadow > 0.5 && rand() < 0.75) for (let k = 0; k < 2; k++) petals.push({ m: stand(x + (rand() - 0.5) * 1.3, z + (rand() - 0.5) * 1.3, h, rand() * 6, 0.9 + rand() * 0.6), start: 0.3 + rand() * 0.4, tint: petal[Math.floor(noise(x * 0.09, 6, z * 0.09) * 11.9) % 6] })
  }
  for (const k of Object.keys(kinds) as Kind[]) kinds[k].forEach((g: Model, n) => {
    const list = puts[k].filter((_, i) => i % kinds[k].length === n), bare = list.map(({ m, start }) => ({ m, start }))
    const near = g.far ? LEAFY : undefined
    spawn(g.middle, k === 'palm' ? fronds : leafy, list, k === 'palm' ? frondShadow : leafyShadow, near, 0, !!g.far)
    if (g.leaf) spawn(g.leaf, loose, list, undefined, LEAFY, 0, true)
    if (g.sprigs) spawn(g.sprigs, dainty, list, undefined, CLOSE, 0, true)
    spawn(g.wood, barky, bare, barkyShadow, near, 0, !!g.far)
    if (g.far) { spawn(g.far.middle, leafy, list, leafyShadow, undefined, LEAFY); spawn(g.far.wood, barky, bare, undefined, 130, LEAFY) }
    if (k === 'palm') spawn(palms[n].fruit, leafy, bare, undefined, 80)
  })
  // bushes: broad and glossy, stiff and grey-green with blue flowers, or yellow broom
  const mound = (seed: number, many: number): Clump[] => { const r = rng(seed); return Array.from({ length: many }, (_, i) => { const a = i * 2.4, q = i ? 0.3 + r() * 0.22 : 0; return [Math.cos(a) * q, 0.22 + r() * 0.16, Math.sin(a) * q, 0.34 + r() * 0.16, 0.3 + r() * 0.2] as Clump }) }
  const shrubs = [
    { on: mound(21, 5), low: '#3f5038', high: '#86914c', leaf: { long: 0.17, wide: 0.05, out: 0.45, lift: 0.2 } }, { on: mound(22, 6), low: '#4a5a3e', high: '#959c55', leaf: { long: 0.14, wide: 0.05, out: 0.5 } },
    { on: mound(23, 4), low: '#4c6152', high: '#8c9f80', leaf: { long: 0.32, wide: 0.02, out: 0.8, lift: 0.7, bloom: [7, '#7f88cf'] as [number, string] } }, { on: mound(24, 5), low: '#55693f', high: '#9aa24f', leaf: { long: 0.36, wide: 0.018, out: 0.7, lift: 0.9, bloom: [4, '#e2bf4a'] as [number, string] } },
  ]
  shrubs.forEach((o, n) => { const list = bushes.filter((_, i) => i % 4 === n); spawn(core(o.on, o.low, o.high, 40 + n, 0.86), leafy, list, leafyShadow, LEAFY, 0, true); spawn(core(o.on, o.low, o.high, 40 + n, 1, 1), leafy, list, undefined, undefined, LEAFY); spawn(leaves(o.on, n < 2 ? 430 : 520, o.leaf, o.low, o.high, 40 + n), loose, list, undefined, LEAFY, 0, true) })
  const vine: Clump[] = [[0, 0.3, 0, 0.46, 0.5], [0.12, -0.12, 0.05, 0.3, 0.42]]
  spawn(core(vine, '#3f5038', '#6f7f45', 60, 0.62), leafy, ivy); spawn(leaves(vine, 210, { long: 0.17, wide: 0.075, out: 0.3, droop: 0.35 }, '#44573a', '#8a9650', 60), loose, ivy, undefined, LEAFY, 0, true)
  spawn(fallen(), grassy, litter, undefined, 45)
  // stones lie about on the slopes and along the paths
  const rocks: Matrix4[][] = [[], [], []]
  for (let i = 0; i < 9000 && rocks[2].length < 110; i++) {
    const x = (rand() - 0.5) * 210, z = (rand() - 0.5) * 210, d = shore(x, z), size = 0.09 + rand() ** 3 * 0.55
    if (d < plan.beach * 0.5 || Math.hypot(x, z) > 118 || roadDistance(x, z) < 1.7 + size || blocked(x, z, size) || atStand(x, z, size) || brook(x, z) < 2 || Math.hypot(x - PLAZA.x, z - PLAZA.z) < 7.5 || noise(x * 0.09 + 60, 3, z * 0.09) < 0.45) continue
    rocks[i % 3].push(stand(x, z, height(x, z), rand() * 6.3, size)); if (size > 0.3) OBSTACLES.push({ x, z, r: size })
  }
  const rocky = material({ rock: true })
  rocks.forEach((list, n) => { const mesh = new InstancedMesh(stone(n + 1), rocky, list.length); list.forEach((m, i) => mesh.setMatrixAt(i, m)); mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false; group.add(mesh); thin(mesh, list, () => true, 90) })
  // reeds crowd the stream, and gather in loose stands behind the beach
  const tall: Put[] = [], rust: Put[] = [], agave: Put[] = [], pears: Put[] = []
  for (let i = 0; i < 16000 && tall.length < 600; i++) {
    const fringe = (plan.wet && !plan.sea) && i % 3 > 0 ? beachAt(rand(), 0.2 + rand() ** 1.6 * 3.4) : null, nearStream = rand() < 0.6 && plan.from < plan.to, z = fringe?.z ?? (nearStream ? -98 + rand() * (plan.to < 900 ? 200 : 112) : rand() * 190 - 100), x = fringe?.x ?? (nearStream ? streamX(z) + (rand() < 0.5 ? -1 : 1) * (2.5 + rand() * 2.4) : (rand() - 0.5) * 180), d = shore(x, z)
    if (fringe && (noise(x * 0.16 + 5, 4, z * 0.16) < 0.46 || nearPier(x, 2.5) || brook(x, z) < 3 || BENCHES.some((o) => Math.hypot(o.x - x, o.z - z) < 1.6))) continue // reeds stand in beds, with open water between
    if (d < (fringe ? 0.1 : plan.beach - 2.5) || Math.hypot(x, z) > 106 || roadDistance(x, z) < 2.6 || blocked(x, z, 0.6) || atStand(x, z, 0.4) || Math.hypot(x - GIFT.x, z - GIFT.z) < 9 || (!fringe && !nearStream && noise(x * 0.11 + 30, 8, z * 0.11) < 0.62)) continue
    const m = stand(x, z, height(x, z) - 0.05, rand() * 6.3, 0.75 + rand() * 0.55)
    if (rand() < 0.2) rust.push({ m, start: 0.1 + rand() * 0.4 }); else tall.push({ m, start: 0.12 + rand() * 0.45, tint: new Color().setHSL(0.13, 0.4, 0.86 + rand() * 0.12) })
  }
  for (let i = 0; i < 8000 && agave.length < 130; i++) {
    const x = (rand() - 0.5) * 190, z = (rand() - 0.5) * 190, d = shore(x, z)
    if (d < plan.beach + 0.5 || Math.hypot(x, z) > 106 || roadDistance(x, z) < 2.6 || blocked(x, z, 0.8) || atStand(x, z, 0.5) || brook(x, z) < 4 || Math.hypot(x - GIFT.x, z - GIFT.z) < 5) continue
    if (agave.length % 3 === 2) { pears.push({ m: stand(x + 1.2, z, height(x + 1.2, z), rand() * 6.3, 0.8 + rand() * 0.5), start: 0.25 + rand() * 0.4 }) }
    agave.push({ m: stand(x, z, height(x, z), rand() * 6.3, 0.75 + rand() * 0.6), start: 0.2 + rand() * 0.4 })
  }
  const stiffShadow = shadowMaterial({ grows: 'plant', sway: 0.03 })
  spawn(reeds(24, 3, 0.085, 0.8, '#46604a', '#a3a45e', 14, '#d8b47c'), stiff, tall, stiffShadow)
  spawn(reeds(18, 1, 0.04, 0.45, '#7b3f3a', '#b0604a', 15), stiff, rust)
  spawn(reeds(34, 0.85, 0.055, 0.7, '#4f7a68', '#9db98a', 16), stiff, agave, stiffShadow)
  spawn(pear(), leafy, pears, leafyShadow)
  const f = flower()
  spawn(f.petals, grassy, petals, undefined, 70)
  spawn(f.stems, grassy, petals.map(({ m, start }) => ({ m, start })), undefined, 38)
  spawn(reeds(4, 0.52, 0.085, 0.4, '#ececec', '#ffffff', 9), grassy, grass, undefined, 90)
  // the same plants, for the ones you put in the ground yourself
  const grew = (m: Model): Part[] => [{ g: m.middle, mat: leafy, shadow: leafyShadow }, { g: m.leaf!, mat: loose }, { g: m.sprigs!, mat: dainty }, { g: m.wood, mat: barky, shadow: barkyShadow }]
  const shrub = (n: number): Part[] => [{ g: core(shrubs[n].on, shrubs[n].low, shrubs[n].high, 40 + n, 0.86), mat: leafy, shadow: leafyShadow }, { g: leaves(shrubs[n].on, 520, shrubs[n].leaf, shrubs[n].low, shrubs[n].high, 40 + n), mat: loose }]
  group.userData.garden = { flower: [[{ g: f.petals, mat: grassy, petals: true }, { g: f.stems, mat: grassy }]], bush: [shrub(2), shrub(3), shrub(0)], tree: [grew(kinds.blossom[0]), grew(kinds.oak[1]), grew(kinds.blossom[1])] } satisfies GardenParts
  return group
}
