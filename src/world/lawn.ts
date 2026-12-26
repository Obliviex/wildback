// The painted ground picture, and the thick carpet of grass that follows the camera around.
import { BufferAttribute, BufferGeometry, Color, DataTexture, DataUtils, DoubleSide, HalfFloatType, InstancedBufferAttribute, InstancedBufferGeometry, LinearFilter, Mesh, RGBAFormat, SRGBColorSpace, UnsignedByteType } from 'three'
import { PATCH, coast, height, noise, rng, smooth, streamX } from './globe.ts'
import { groundColor } from './ground.ts'
import { material, uniforms } from './heal.ts'
import { CHURCH, FACTORY, HOUSES, LIGHTHOUSE, PLAZA, ROADS, RUIN, TOWERS, blocked } from './layout.ts'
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
  // pools of olive shade under the trees, running into each other
  const under = new Float32Array(N * N)
  for (const t of TREES) near(t.x, t.z, 5, (k, x, z) => { under[k] = Math.max(under[k], smooth(4.7, 2.2, Math.hypot(x - t.x, z - t.z) + (noise(x * 0.8, 2, z * 0.8) - 0.5) * 3)) })
  const olive = new Color(), leafy = new Color(plan.land.lush[1]).lerp(new Color('#5a5f3a'), 0.55)
  for (let v = 0, k = 0; v < N; v++) for (let u = 0; u < N; u++, k++) {
    const x = ((u + 0.5) / N) * 2 * PATCH - PATCH, z = ((v + 0.5) / N) * 2 * PATCH - PATCH, r = Math.hypot(x, z)
    if (r > PATCH * 1.06) continue
    const h = height(x, z), d = coast(x) - z, near = Math.min(road[k], walk[k]), square = Math.hypot(x - PLAZA.x, z - PLAZA.z), inTown = r < 126
    groundColor(x, z, h, c, near)
    let grass = inTown ? smooth(9.6, 11.4, d) : smooth(1.4, 2.2, h)
    if (inTown && grass) grass *= smooth(1.25, 1.9, near) * smooth(PLAZA.r, PLAZA.r + 0.8, square) * smooth(2.1, 3, Math.abs(x - streamX(z))) * (full[k] || (near > 2 && blocked(x, z, -1.3)) ? 0 : 1)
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

export function makeLawn() {
  const r = rng(404), BLADES = 5, TUFTS = 14000, pos: number[] = [], nor: number[] = [], col: number[] = []
  for (let i = 0; i < BLADES; i++) { // broad little leaves, widest in the middle
    const a = r() * 6.283, o = r() * 0.34, x = Math.cos(a) * o, z = Math.sin(a) * o, f = r() * 6.283, w = 0.05 + r() * 0.025, H = 0.24 + r() * 0.32, sx = Math.cos(f) * w, sz = Math.sin(f) * w, lx = (r() - 0.5) * 0.3, lz = (r() - 0.5) * 0.3
    const b = [x, 0, z], l = [x + lx * 0.4 - sx, H * 0.5, z + lz * 0.4 - sz], m = [x + lx * 0.4 + sx, H * 0.5, z + lz * 0.4 + sz], t = [x + lx, H, z + lz]
    for (const [p, v] of [[b, 0], [m, 0.45], [l, 0.45], [l, 0.45], [m, 0.45], [t, 1]] as [number[], number][]) { pos.push(...p); nor.push(0, 1, 0); col.push(v, v, v) }
  }
  const g = new InstancedBufferGeometry()
  const plain = new BufferGeometry().setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)).setAttribute('normal', new BufferAttribute(new Float32Array(nor), 3)).setAttribute('color', new BufferAttribute(new Float32Array(col), 3))
  for (const k of ['position', 'normal', 'color']) g.setAttribute(k, plain.attributes[k])
  const seed = new Float32Array(TUFTS * 4)
  for (let i = 0; i < seed.length; i++) seed[i] = i % 4 < 2 ? r() * 2 - 1 : r()
  g.setAttribute('aSeed', new InstancedBufferAttribute(seed, 4))
  g.instanceCount = TUFTS
  const mesh = new Mesh(g, material({ lawn: true }, { side: DoubleSide }))
  mesh.frustumCulled = false
  mesh.receiveShadow = true
  return mesh
}
