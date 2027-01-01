// The painted ground picture, and the thick carpet of grass that follows the camera around.
import { BufferAttribute, Color, DataTexture, DataUtils, DoubleSide, Group, HalfFloatType, InstancedBufferAttribute, InstancedBufferGeometry, LinearFilter, Mesh, RGBAFormat, SRGBColorSpace, UnsignedByteType } from 'three'
import { brook, height, noise, PATCH, rng, shore, smooth } from './globe.ts'
import { groundColor } from './ground.ts'
import { material, uniforms } from './heal.ts'
import { CHURCH, FACTORY, HOUSES, LIGHTHOUSE, PLAZA, ROADS, RUIN, STANDS, TOWERS, atStand, blocked } from './layout.ts'
import { plan } from './plan.ts'
import { TREES } from './plants.ts'

const N = 640
/** Calls back for every spot of the ground picture within `r` of a point. */
function near(x: number, z: number, r: number, f: (k: number, x: number, z: number) => void) {
  const s = N / (2 * PATCH), a = (v: number) => Math.max(0, Math.floor((v - r + PATCH) * s)), b = (v: number) => Math.min(N - 1, Math.ceil((v + r + PATCH) * s))
  for (let v = a(z); v <= b(z); v++) for (let u = a(x); u <= b(x); u++) f(v * N + u, (u + 0.5) / s - PATCH, (v + 0.5) / s - PATCH)
}
/** One picture holds the ground's colours, with how grassy each spot is in the see-through part.
    A second holds its height, how much it is cobbled, how much it is paved with slabs, and how shaded it is. */
export function paintGround() {
  const px = new Uint8Array(N * N * 4), lay = new Uint16Array(N * N * 4), c = new Color(), shade = new Float32Array(N * N), road = new Float32Array(N * N).fill(99), walk = new Float32Array(N * N).fill(99), full = new Uint8Array(N * N)
  for (const [n, line] of ROADS.entries()) for (let i = 1; i < line.length; i++) {
    const p = line[i - 1], q = line[i], dx = q.x - p.x, dz = q.z - p.z, len = Math.hypot(dx, dz), into = n ? road : walk
    near((p.x + q.x) / 2, (p.z + q.z) / 2, len / 2 + 4, (k, x, z) => { const t = Math.max(0, Math.min(1, ((x - p.x) * dx + (z - p.z) * dz) / (len * len))); into[k] = Math.min(into[k], Math.hypot(x - p.x - dx * t, z - p.z - dz * t)) })
  }
  // walls keep the light off the ground beside them
  for (const o of HOUSES) near(o.x, o.z, 5.2, (k, x, z) => {
    const cs = Math.cos(o.turn), sn = Math.sin(o.turn), dx = x - o.x, dz = z - o.z, a = Math.abs(dx * cs - dz * sn) - o.w / 2, b = Math.abs(dx * sn + dz * cs) - o.d / 2, d = Math.hypot(Math.max(a, 0), Math.max(b, 0))
    shade[k] = Math.max(shade[k], smooth(1.5, 0, d) * 0.85); if (d < 0.2) full[k] = 1
  })
  for (const o of TOWERS) near(o.x, o.z, o.r + 2, (k, x, z) => { const d = Math.hypot(x - o.x, z - o.z) - o.r; shade[k] = Math.max(shade[k], smooth(1.8, 0, d) * 0.85); if (d < -0.2) full[k] = 1 })
  // nothing grows under a stall, and it keeps the light off the ground
  for (const o of STANDS) near(o.x, o.z, 3.4, (k, x, z) => { const cs = Math.cos(o.turn), sn = Math.sin(o.turn), dx = x - o.x, dz = z - o.z, hut = o.kind === 'hut', d = Math.hypot(Math.max(0, Math.abs(dx * cs - dz * sn) - (hut ? 1.3 : 1.05)), Math.max(0, Math.abs(dx * sn + dz * cs) - (hut ? 1.05 : 0.55))); shade[k] = Math.max(shade[k], smooth(0.9, 0, d) * 0.7); if (atStand(x, z, -0.2)) full[k] = 1 })
  // pools of olive shade under the trees, running into each other
  const under = new Float32Array(N * N)
  for (const t of TREES) near(t.x, t.z, 5, (k, x, z) => { under[k] = Math.max(under[k], smooth(4.7, 2.2, Math.hypot(x - t.x, z - t.z) + (noise(x * 0.8, 2, z * 0.8) - 0.5) * 3)) })
  const olive = new Color(), leafy = new Color(plan.land.lush[1]).lerp(new Color('#5a5f3a'), 0.55)
  for (let v = 0, k = 0; v < N; v++) for (let u = 0; u < N; u++, k++) {
    const x = ((u + 0.5) / N) * 2 * PATCH - PATCH, z = ((v + 0.5) / N) * 2 * PATCH - PATCH, r = Math.hypot(x, z)
    if (r > PATCH * 1.06) continue
    const h = height(x, z), d = shore(x, z), near = Math.min(road[k], walk[k]), square = Math.hypot(x - PLAZA.x, z - PLAZA.z), inTown = r < 126
    groundColor(x, z, h, c, near)
    let grass = inTown ? smooth(9.6, 11.4, d) : smooth(1.4, 2.2, h)
    if (inTown && grass) grass *= smooth(1.25, 1.9, near) * smooth(PLAZA.r, PLAZA.r + 0.8, square) * smooth(2.1, 3, brook(x, z)) * (full[k] || (near > 2 && blocked(x, z, -1.3)) ? 0 : 1)
    if (grass) c.lerp(olive.copy(leafy).multiplyScalar(0.9 + noise(x * 0.6, 8, z * 0.6) * 0.2), under[k] * grass * 0.72)
    c.convertLinearToSRGB()
    px.set([c.r * 255, c.g * 255, c.b * 255, grass * 255], k * 4)
    // the old middle of town is cobbled; further out the streets are trodden earth
    const old = smooth(56, 40, square + (noise(x * 0.12, 4, z * 0.12) - 0.5) * 16), slabs = Math.max(smooth(1.72, 1.5, walk[k]), smooth(PLAZA.r + 0.1, PLAZA.r - 0.15, square))
    lay.set([DataUtils.toHalfFloat(h), DataUtils.toHalfFloat(smooth(1.62, 1.42, road[k]) * old * (1 - slabs)), DataUtils.toHalfFloat(slabs), DataUtils.toHalfFloat(Math.max(shade[k], under[k] * 0.35))], k * 4)
  }
  const a = new DataTexture(px, N, N, RGBAFormat, UnsignedByteType), b = new DataTexture(lay, N, N, RGBAFormat, HalfFloatType)
  a.colorSpace = SRGBColorSpace
  for (const t of [a, b]) { t.magFilter = t.minFilter = LinearFilter; t.needsUpdate = true }
  uniforms.uPaint.value = a; uniforms.uLay.value = b
}

/** A small map of what stands where and how tall it is, so the sea can mirror the town without drawing it twice. */
export function paintTall() {
  const S = 280, px = new Uint8Array(S * S * 4), c = new Color(), k = S / (2 * PATCH)
  const put = (x: number, z: number, r: number, tall: number, color: string) => {
    c.set(color).convertLinearToSRGB()
    for (let v = Math.floor((z - r + PATCH) * k); v <= (z + r + PATCH) * k; v++) for (let u = Math.floor((x - r + PATCH) * k); u <= (x + r + PATCH) * k; u++) {
      const i = (v * S + u) * 4, a = Math.min(255, (tall / 32) * 255)
      if (u < 0 || v < 0 || u >= S || v >= S || px[i + 3] > a || Math.hypot((u + 0.5) / k - PATCH - x, (v + 0.5) / k - PATCH - z) > r + 0.4) continue
      px.set([c.r * 255, c.g * 255, c.b * 255, a], i)
    }
  }
  for (const t of TREES) put(t.x, t.z, 2, 6, '#5f6f45')
  for (const [i, o] of HOUSES.entries()) put(o.x, o.z, 2.6, o.floors * 2.35 + 1.6, ['#f3d9b4', '#e8a988', '#f2e4c8', '#e3835c'][i % 4])
  for (const o of TOWERS) put(o.x, o.z, o.r, Math.min(31, o.floors * 2.5), '#c4d0c8')
  put(LIGHTHOUSE.x, LIGHTHOUSE.z, 1.6, 13, '#f0c9bd'); put(CHURCH.x, CHURCH.z, 4, 9, '#f6eedd'); put(FACTORY.x, FACTORY.z, 6, 7, '#e2c9a8'); put(RUIN.x, RUIN.z, 5, 11, '#d99c80')
  const t = new DataTexture(px, S, S, RGBAFormat, UnsignedByteType)
  t.colorSpace = SRGBColorSpace; t.magFilter = t.minFilter = LinearFilter; t.needsUpdate = true
  uniforms.uTall.value = t
}

/** One kind of tuft, written as bare triangles. The tone runs from below 0 (dark, at the root) to above 1 (pale). */
class Tuft {
  pos: number[] = []; col: number[] = []
  tri(...points: [number[], number][]) { for (const [p, v] of points) { this.pos.push(...p); this.col.push(v, v, v) } }
  /** A tapering blade that rises, then bows over in the direction `a`. */
  blade(x: number, z: number, a: number, H: number, w: number, bow: number, tone = 0, slight = false) {
    const cx = Math.cos(a), cz = Math.sin(a), at = (f: number, side: number): number[] => { const out = bow * f * f, half = w * side * (1 - f * 0.45); return [x + cx * out - cz * half, H * (f - bow * 0.35 * f * f), z + cz * out + cx * half] }
    const l0 = at(0, -1), r0 = at(0, 1), l1 = at(0.55, -1), r1 = at(0.55, 1), tip = at(1, 0), low = tone - 1.3, mid = tone + 0.25, top = tone + 1.35
    if (slight) { const b = at(0, 0); this.tri([b, low], [r1, mid], [l1, mid]); this.tri([l1, mid], [r1, mid], [tip, top]); return }
    this.tri([l0, low], [r0, low], [r1, mid]); this.tri([l0, low], [r1, mid], [l1, mid]); this.tri([l1, mid], [r1, mid], [tip, top])
  }
  /** A flat leaf held out on nothing, for clover and broad weeds. */
  leaf(x: number, y: number, z: number, a: number, long: number, wide: number, lift: number, tone: number) {
    const c = Math.cos(a), s = Math.sin(a), mid = [x + c * long * 0.6, y + lift * 0.7, z + s * long * 0.6], tip: number[] = [x + c * long, y + lift * 0.75, z + s * long]
    const l = [mid[0] - s * wide, mid[1] + 0.012, mid[2] + c * wide], r = [mid[0] + s * wide, mid[1] + 0.012, mid[2] - c * wide]
    this.tri([[x, y, z], tone - 0.5], [r, tone + 0.25], [tip, tone + 0.5]); this.tri([[x, y, z], tone - 0.5], [tip, tone + 0.5], [l, tone])
  }
}

export function makeLawn() {
  const r = rng(404), turn = () => r() * 6.283
  const fine = new Tuft(), long = new Tuft(), seeded = new Tuft(), clover = new Tuft()
  for (let i = 0; i < 7; i++) { const a = turn(), o = r() * 0.24; fine.blade(Math.cos(a) * o, Math.sin(a) * o, a + (r() - 0.5) * 1.6, 0.2 + r() * 0.24, 0.021 + r() * 0.012, 0.06 + r() * 0.15, (r() - 0.5) * 0.9, true) }
  for (let i = 0; i < 9; i++) { const a = i * 0.7 + r() * 0.5, o = r() * 0.07; long.blade(Math.cos(a) * o, Math.sin(a) * o, a, 0.38 + r() * 0.28, 0.02 + r() * 0.01, 0.12 + r() * 0.24, (r() - 0.6) * 0.9, i % 3 > 0) }
  for (let i = 0; i < 4; i++) { // thin stalks, each carrying a narrow ear of seed
    const a = turn(), o = r() * 0.1, x = Math.cos(a) * o, z = Math.sin(a) * o, H = 0.5 + r() * 0.2, bow = 0.08 + r() * 0.1, tx = x + Math.cos(a) * bow, tz = z + Math.sin(a) * bow, y = H * (1 - bow * 0.35)
    seeded.blade(x, z, a, H, 0.008, bow, 0.3, true)
    for (const b of [a, a + 1.57]) { const c = Math.cos(b) * 0.016, s = Math.sin(b) * 0.016, k = y - 0.07; seeded.tri([[tx, y - 0.12, tz], 1.1], [[tx + c, k, tz + s], 1.7], [[tx, y + 0.05, tz], 2.2]); seeded.tri([[tx, y - 0.12, tz], 1.1], [[tx, y + 0.05, tz], 2.2], [[tx - c, k, tz - s], 1.5]) }
  }
  for (let i = 0; i < 3; i++) { const a = turn(); seeded.blade(Math.cos(a) * 0.05, Math.sin(a) * 0.05, a, 0.26 + r() * 0.12, 0.02, 0.16, -0.2, true) }
  for (let i = 0; i < 5; i++) { // three round leaves on a short stem
    const a = turn(), o = 0.05 + r() * 0.2, x = Math.cos(a) * o, z = Math.sin(a) * o, y = 0.07 + r() * 0.07, b = turn()
    for (let k = 0; k < 3; k++) clover.leaf(x, y, z, b + k * 2.094, 0.07, 0.034, 0.015, -0.35 + r() * 0.3)
  }

  const group = new Group(), skin = material({ lawn: true, own: 'leaf' }, { side: DoubleSide })
  /** Most tufts gather round a few middles, so the grass grows in drifts with thinner places between. */
  const sow = (t: Tuft, count: number, middles: number, wide: number, loose: number, low: number, high: number) => {
    const g = new InstancedBufferGeometry(), seed = new Float32Array(count * 4), up = new Float32Array(t.pos.length)
    for (let i = 1; i < up.length; i += 3) up[i] = 1
    const spots = Array.from({ length: middles }, () => [r() * 2 - 1, r() * 2 - 1, r()])
    const wrap = (v: number) => v - 2 * Math.floor((v + 1) / 2)
    for (let i = 0; i < count; i++) {
      const s = spots[i % middles], a = turn(), d = wide * Math.sqrt(-Math.log(1 - r() * 0.98)), free = r() < loose
      seed.set([free ? r() * 2 - 1 : wrap(s[0] + Math.cos(a) * d), free ? r() * 2 - 1 : wrap(s[1] + Math.sin(a) * d), r(), low + (high - low) * (s[2] * 0.6 + r() * 0.4)], i * 4)
    }
    g.setAttribute('position', new BufferAttribute(new Float32Array(t.pos), 3)); g.setAttribute('normal', new BufferAttribute(up, 3)); g.setAttribute('color', new BufferAttribute(new Float32Array(t.col), 3))
    g.setAttribute('aSeed', new InstancedBufferAttribute(seed, 4))
    g.instanceCount = count
    const mesh = new Mesh(g, skin)
    mesh.frustumCulled = false
    mesh.receiveShadow = true
    group.add(mesh)
  }
  sow(fine, 9500, 1, 1, 1, 0, 1)
  sow(long, 2600, 90, 0.045, 0.2, 0.2, 1)
  sow(seeded, 700, 26, 0.035, 0.15, 0.4, 1)
  sow(clover, 900, 30, 0.04, 0.1, 0, 0.6)
  return group
}
