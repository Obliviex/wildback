// The painted ground picture, and the thick carpet of grass that follows the camera around.
import { BufferAttribute, BufferGeometry, Color, DataTexture, DataUtils, DoubleSide, HalfFloatType, InstancedBufferAttribute, InstancedBufferGeometry, LinearFilter, Mesh, RedFormat, RGBAFormat, SRGBColorSpace, UnsignedByteType } from 'three'
import { PATCH, coast, height, rng, smooth, streamX } from './globe.ts'
import { groundColor } from './ground.ts'
import { material, uniforms } from './heal.ts'
import { CHURCH, FACTORY, HOUSES, LIGHTHOUSE, PLAZA, RUIN, TOWERS, blocked, roadDistance } from './layout.ts'
import { TREES } from './plants.ts'

const N = 448
/** One picture holds the ground's colours, with how grassy each spot is in the see-through part. A second holds its height. */
export function paintGround() {
  const px = new Uint8Array(N * N * 4), hi = new Uint16Array(N * N), c = new Color()
  for (let v = 0, k = 0; v < N; v++) for (let u = 0; u < N; u++, k++) {
    const x = ((u + 0.5) / N) * 2 * PATCH - PATCH, z = ((v + 0.5) / N) * 2 * PATCH - PATCH, h = height(x, z), d = coast(x) - z
    groundColor(x, z, h, c).convertLinearToSRGB()
    const inTown = Math.hypot(x, z) < 126
    let grass = inTown ? smooth(9.6, 11.4, d) : smooth(1.4, 2.2, h)
    if (inTown && grass) grass *= smooth(1.25, 1.9, roadDistance(x, z)) * smooth(PLAZA.r, PLAZA.r + 0.8, Math.hypot(x - PLAZA.x, z - PLAZA.z)) * smooth(2.1, 3, Math.abs(x - streamX(z))) * (blocked(x, z, -1.3) ? 0 : 1)
    px.set([c.r * 255, c.g * 255, c.b * 255, grass * 255], k * 4)
    hi[k] = DataUtils.toHalfFloat(h)
  }
  const a = new DataTexture(px, N, N, RGBAFormat, UnsignedByteType), b = new DataTexture(hi, N, N, RedFormat, HalfFloatType)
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
