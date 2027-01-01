// The town's festival: lanterns over the square, a laid table, a gramophone, and rockets over the sea.
import { plan } from './plan.ts'
import { AdditiveBlending, BufferAttribute, BufferGeometry, CanvasTexture, CircleGeometry, Color, Group, InstancedMesh, LatheGeometry, Matrix4, Mesh, MeshBasicMaterial, Points, PointsMaterial, Quaternion, SRGBColorSpace, Vector2, Vector3 } from 'three'
import { BENCHES } from './buildings.ts'
import { clamp, coast, height, mix, rng, stand, toWorld } from './globe.ts'
import { material } from './heal.ts'
import { blocked, OBSTACLES, PLAZA, type Spot } from './layout.ts'
import { Shape } from './shape.ts'

/** Something that stands in the square only while the festival is on. `half` runs along `turn`. */
export type Stall = Spot & { turn: number; wide: number; half: number; tall: number }
const TAU_ = Math.PI * 2, PAPER = ['#e8573f', '#f2b53a', '#f7e6c0', '#4fa39a', '#e58aa0'], ROCKETS = 5, SPARKS = 90

/** A round paper lantern with ribs, caps and a tassel, hanging from its own top. */
function lantern(long: boolean) {
  const s = new Shape(), h = long ? 0.24 : 0.17, r = long ? 0.125 : 0.17, n = long ? 8 : 7
  for (let i = 0; i < n; i++) { // every rib stands out a little, so the paper looks folded
    const a = -1 + (i * 2) / n, b = -1 + ((i + 1) * 2) / n, R = (t: number) => r * Math.sqrt(Math.max(0.12, 1 - t * t * 0.9)), y = (t: number) => -0.1 - h + t * h
    s.tube(i % 2 ? '#ffffff' : '#f3ead8', [0, (y(a) + y(b)) / 2, 0], R(a), y(b) - y(a), R(b), 14).ring('#d9c7a4', [0, y(b), 0], R(b), 0.0045, [Math.PI / 2, 0, 0], 3, 14)
  }
  return { paper: s.build(), trim: new Shape().tube('#4a3527', [0, -0.095, 0], r * 0.42, 0.03, r * 0.36, 10).tube('#4a3527', [0, -0.105 - h * 2, 0], r * 0.36, 0.03, r * 0.42, 10).tube('#4a3527', [0, -0.04, 0], 0.005, 0.09, 0.005, 4).tube('#c9973f', [0, -0.16 - h * 2, 0], 0.016, 0.07, 0.006, 6).tube('#c9973f', [0, -0.23 - h * 2, 0], 0.024, 0.09, 0.012, 6).build() }
}
/** The long table, under a checked cloth and far too much food. */
function table(s: Shape) {
  s.as('wood')
  for (const x of [-1, 1]) for (const z of [-0.3, 0.3]) s.box('#8a6038', [x, 0.29, z], [0.07, 0.58, 0.07])
  for (let i = 0; i < 5; i++) s.box(i % 2 ? '#a9764a' : '#b98353', [0, 0.6, -0.36 + i * 0.18], [2.4, 0.045, 0.172])
  s.as('plain')
  for (let i = 0; i < 24; i++) for (let k = 0; k < 6; k++) s.box((i + k) % 2 ? '#c8463c' : '#f6ecd9', [-1.15 + i * 0.1, 0.627, -0.3 + k * 0.12], [0.1, 0.008, 0.12])
  for (const z of [-1, 1]) for (let i = 0; i < 24; i++) s.box(i % 2 ? '#c8463c' : '#f6ecd9', [-1.15 + i * 0.1, 0.545 - (i % 3) * 0.008, z * 0.372], [0.1, 0.16, 0.008], [z * 0.12, 0, 0])
  // a pan of paella, still in its pan
  s.tube('#2f2b2a', [-0.72, 0.655, 0], 0.25, 0.05, 0.29, 22).tube('#e2a72f', [-0.72, 0.682, 0], 0.27, 0.012, 0.27, 22).ring('#4a4542', [-0.72, 0.682, 0], 0.285, 0.012, [Math.PI / 2, 0, 0], 5, 22)
  for (const x of [-1, 1]) s.ring('#4a4542', [-0.72 + x * 0.32, 0.69, 0], 0.05, 0.011, [Math.PI / 2, 0, 0], 5, 10)
  const r = rng(77)
  for (let i = 0; i < 34; i++) { const a = r() * 6.28, d = Math.sqrt(r()) * 0.23; s.ball(['#d9573b', '#5f8f3c', '#f3c9a0', '#7fa64a', '#c8412f'][i % 5], [-0.72 + Math.cos(a) * d, 0.692, Math.sin(a) * d], [0.012 + r() * 0.018, 0.012, 0.012 + r() * 0.01], [0, a, 0]) }
  for (let i = 0; i < 6; i++) { const a = i * 1.047; s.add(new CircleGeometry(0.035, 8, 0, Math.PI), '#f5d94a', [-0.72 + Math.cos(a) * 0.19, 0.7, Math.sin(a) * 0.19], [1, 1, 1], [-0.5, -a, 0]) }
  // bread in a basket, a cake on its stand, fruit, jugs and plates
  s.tube('#a9824e', [-0.22, 0.675, 0.12], 0.13, 0.09, 0.17, 14).ring('#c39a60', [-0.22, 0.72, 0.12], 0.168, 0.014, [Math.PI / 2, 0, 0], 5, 16)
  for (let i = 0; i < 4; i++) { const x = -0.29 + i * 0.05; s.ball(i % 2 ? '#c98b45' : '#d79b52', [x, 0.745, 0.12], [0.04, 0.036, 0.15], [0.12, 0.3 - i * 0.2, 0]); for (let k = -1; k < 2; k++) s.box('#f0d29b', [x, 0.779, 0.12 + k * 0.06], [0.042, 0.005, 0.012], [0, 0.6, 0]) }
  s.tube('#f3efe6', [0.2, 0.68, -0.06], 0.08, 0.1, 0.03, 12).tube('#f3efe6', [0.2, 0.735, -0.06], 0.2, 0.014, 0.2, 22)
  for (const [i, c] of ['#f7e7cf', '#d9688a', '#f7e7cf', '#fff8ea'].entries()) s.tube(c, [0.2, 0.765 + i * 0.045, -0.06], 0.155 - (i > 1 ? 0.03 : 0), 0.045, 0.155 - (i > 1 ? 0.03 : 0), 20)
  for (let i = 0; i < 9; i++) { const a = i * 0.698; s.ball('#c8342f', [0.2 + Math.cos(a) * 0.095, 0.935, -0.06 + Math.sin(a) * 0.095], [0.018, 0.02, 0.018]).ball('#fff8ea', [0.2 + Math.cos(a + 0.35) * 0.14, 0.838, -0.06 + Math.sin(a + 0.35) * 0.14], [0.017, 0.014, 0.017]) }
  s.tube('#5f8a9a', [0.62, 0.66, 0.1], 0.09, 0.06, 0.17, 16)
  for (let i = 0; i < 9; i++) { const a = i * 2.4, d = i < 6 ? 0.09 : 0.03; s.ball(['#e8902f', '#c8342f', '#8fae3f'][i % 3], [0.62 + Math.cos(a) * d, i < 6 ? 0.715 : 0.775, 0.1 + Math.sin(a) * d], [0.045, 0.044, 0.045]).tube('#5b4030', [0.62 + Math.cos(a) * d, (i < 6 ? 0.715 : 0.775) + 0.047, 0.1 + Math.sin(a) * d], 0.004, 0.018, 0.003, 4) }
  for (const [x, z, c] of [[0.5, -0.22, '#d8c08a'], [0.9, -0.2, '#b2533c']] as const) { s.tube(c, [x, 0.7, z], 0.05, 0.14, 0.07, 14).tube(c, [x, 0.8, z], 0.07, 0.06, 0.035, 14).tube(c, [x, 0.845, z], 0.035, 0.04, 0.045, 14).ring(c, [x + 0.08, 0.76, z], 0.045, 0.01, [0, 0, 0], 5, 12); s.ring('#f6ecd9', [x, 0.72, z], 0.066, 0.006, [Math.PI / 2, 0, 0], 4, 16) }
  for (let i = 0; i < 6; i++) s.tube(i % 2 ? '#f3efe6' : '#e6ddcb', [1.03, 0.638 + i * 0.012, 0.14], 0.075, 0.01, 0.1, 18)
  for (let i = 0; i < 5; i++) s.tube('#bcd9d6', [0.33 + (i % 3) * 0.075, 0.665, 0.2 + (i > 2 ? 0.075 : 0)], 0.022, 0.07, 0.028, 10)
}
/** A gramophone on a wine barrel, its brass horn over the square. */
function gramophone(s: Shape) {
  s.as('wood').tube('#8a5c36', [0, 0.16, 0], 0.2, 0.32, 0.26, 18).tube('#8a5c36', [0, 0.48, 0], 0.26, 0.32, 0.2, 18).as('plain')
  for (const [y, r] of [[0.06, 0.216], [0.24, 0.254], [0.4, 0.254], [0.58, 0.216]]) s.ring('#5a5450', [0, y, 0], r, 0.012, [Math.PI / 2, 0, 0], 4, 20)
  s.as('wood').box('#6d3f27', [0, 0.73, 0], [0.34, 0.16, 0.34]).box('#83502f', [0, 0.655, 0], [0.38, 0.03, 0.38]).box('#83502f', [0, 0.815, 0], [0.37, 0.022, 0.37]).as('plain')
  s.tube('#1f1c1e', [0, 0.835, 0], 0.15, 0.012, 0.15, 24).tube('#b2412f', [0, 0.843, 0], 0.05, 0.006, 0.05, 16).tube('#d9b45a', [0, 0.856, 0], 0.007, 0.03, 0.005, 6)
  for (let i = 0; i < 4; i++) s.ring('#3a3539', [0, 0.842, 0], 0.065 + i * 0.022, 0.0016, [Math.PI / 2, 0, 0], 3, 24)
  s.tube('#c9973f', [0.21, 0.73, 0], 0.01, 0.09, 0.01, 6, [0, 0, Math.PI / 2]).tube('#c9973f', [0.25, 0.7, 0], 0.01, 0.08, 0.01, 6).ball('#4a2f20', [0.265, 0.66, 0], [0.02, 0.026, 0.02])
  // the horn: a flower of brass petals that opens forward and up
  const N = 10, lip: Vector2[] = [], R = (t: number) => 0.016 + 0.07 * t + 0.17 * t ** 3
  for (let i = 0; i <= N; i++) lip.push(new Vector2(R(i / N), (i / N) * 0.46))
  lip.push(new Vector2(R(1) + 0.012, 0.462), new Vector2(R(1) + 0.008, 0.452))
  const tilt = 1.02, at: [number, number, number] = [0, 0.9, -0.16], flute = (inner: boolean, from = 0, to = N) => { const g = new LatheGeometry(inner ? lip.slice(from, to + 1).map((p) => new Vector2(p.x - 0.006, p.y)).reverse() : lip, 60), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), t = y / 0.46, k = 1 + 0.09 * t ** 3 * (Math.abs(Math.sin(Math.atan2(z, x) * 5)) - 0.5); p.setXYZ(i, x * k, y + 0.03 * t ** 6 * (k - 1) * 9, z * k) } g.computeVertexNormals(); return g }
  s.ball('#c9973f', at, [0.022, 0.022, 0.022]).add(flute(false), '#d8a94c', at, [1, 1, 1], [tilt, 0, 0])
  // the inside, darker the deeper you look
  for (const [from, to, c] of [[3, 6, '#5c3a16'], [6, 8, '#94642a'], [8, 9, '#bd8737'], [9, N, '#dcae55']] as const) s.add(flute(true, from, to), c, at, [1, 1, 1], [tilt, 0, 0])
  s.add(new CircleGeometry(R(0.4) - 0.004, 20), '#1d120a', [0, at[1] + Math.cos(tilt) * 0.4 * 0.46, at[2] + Math.sin(tilt) * 0.4 * 0.46], [1, 1, 1], [tilt - Math.PI / 2, 0, 0])
  for (const [t, c] of [[0.3, '#8a6326'], [0.62, '#8a6326']] as const) s.ring(c, [0, at[1] + Math.cos(tilt) * t * 0.46, at[2] + Math.sin(tilt) * t * 0.46], R(t) + 0.002, 0.004, [tilt + Math.PI / 2, 0, 0], 4, 24)
}
const soft = () => { const c = document.createElement('canvas'), g = c.getContext('2d')!; c.width = c.height = 64; const r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, '#fff'); r.addColorStop(0.25, '#ffffff88'); r.addColorStop(0.6, '#ffffff1c'); r.addColorStop(1, '#fff0'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace; return t }

export function makeParty(clearOf: (x: number, z: number, room: number) => boolean) {
  const group = new Group(), base = height(PLAZA.x, PLAZA.z), stalls: Stall[] = [], put = new Shape(true)
  group.visible = false
  // room for the table and the music, clear of the benches and the ring of dancers
  const room = (x: number, z: number, r: number) => !blocked(x, z, r) && clearOf(x, z, r) && BENCHES.every((b) => Math.hypot(b.x - x, b.z - z) > r + 0.55) && OBSTACLES.every((o) => (Math.hypot(o.x - PLAZA.x, o.z - PLAZA.z) < 2.6) || Math.hypot(o.x - x, o.z - z) > o.r + r) && stalls.every((o) => Math.hypot(o.x - x, o.z - z) > o.half + r + 0.3)
  const place = (half: number, wide: number, tall: number, from: number, make: (s: Shape) => void) => {
    for (let k = 0; k < 72; k++) for (const r of [5.3, 5.8, 6.3]) {
      const a = from + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 0.087, x = PLAZA.x + Math.cos(a) * r, z = PLAZA.z + Math.sin(a) * r, turn = Math.atan2(PLAZA.x - x, PLAZA.z - z)
      if (![-1, 0, 1].every((s) => room(x + Math.cos(turn) * s * half * 0.8, z - Math.sin(turn) * s * half * 0.8, wide + 0.2))) continue
      put.base.copy(stand(x, z, height(x, z), turn)); make(put)
      stalls.push({ x, z, turn: turn + Math.PI / 2, wide, half, tall })
      return
    }
  }
  place(1.05, 0.38, 0.75, -1.57, table); place(0.01, 0.27, 1.2, 0, gramophone)
  const goods = new Mesh(put.build(), material({ clean: true })); goods.castShadow = goods.receiveShadow = true; goods.frustumCulled = false; group.add(goods)

  // strings from post to post, and across the fountain
  const posts = Array.from({ length: 6 }, (_, i) => [Math.cos(i * 1.047 + 0.3) * 7.1, Math.sin(i * 1.047 + 0.3) * 7.1]), hung: { p: Vector3; k: number; long: boolean; seed: number }[] = [], wire = new Shape()
  wire.base.copy(stand(PLAZA.x, PLAZA.z, base, 0))
  const string = (a: number[], b: number[], high: number, sag: number, n: number, k0: number) => {
    const q = (t: number): [number, number, number] => [mix(a[0], b[0], t), high - Math.sin(t * Math.PI) * sag, mix(a[1], b[1], t)], steps = 18
    for (let i = 0; i < steps; i++) { const u = q(i / steps), v = q((i + 1) / steps), dx = v[0] - u[0], dy = v[1] - u[1], dz = v[2] - u[2], l = Math.hypot(dx, dz); wire.box('#3a3230', [(u[0] + v[0]) / 2, (u[1] + v[1]) / 2, (u[2] + v[2]) / 2], [0.014, 0.014, Math.hypot(l, dy) * 1.02], [-Math.atan2(dy, l), Math.atan2(dx, dz), 0]) }
    for (let i = 0; i < n; i++) { const u = q((i + 0.5) / n); hung.push({ p: toWorld(PLAZA.x + u[0], PLAZA.z + u[2], base + u[1], new Vector3()), k: (i + k0) % PAPER.length, long: (i + k0) % 3 === 1, seed: i * 1.7 + k0 }) }
  }
  posts.forEach((p, i) => string(p, posts[(i + 1) % 6], 4.25, 0.75, 7, i))
  for (let i = 0; i < 3; i++) string(posts[i], posts[i + 3], 4.6, 0.7 - i * 0.12, 11, i + 2)
  const line = new Mesh(wire.build(), material({ clean: true })); line.frustumCulled = false; group.add(line)

  const tint = new Color(), sets = [false, true].map((long) => {
    const g = lantern(long), all = hung.filter((o) => o.long === long), paper = new InstancedMesh(g.paper, new MeshBasicMaterial({ vertexColors: true, fog: false }), all.length), trim = new InstancedMesh(g.trim, material({ clean: true }), all.length)
    all.forEach((o, i) => paper.setColorAt(i, tint.set(PAPER[o.k])))
    paper.frustumCulled = trim.frustumCulled = false; group.add(paper, trim)
    return { all, paper, trim }
  })
  // light you can see: a halo round every lantern, and a warm pool over the stones
  const glow = soft(), haloAt = new BufferGeometry(), haze = new PointsMaterial({ size: 1.5, map: glow, vertexColors: true, transparent: true, depthWrite: false, blending: AdditiveBlending, fog: false, opacity: 0 })
  haloAt.setAttribute('position', new BufferAttribute(new Float32Array(hung.flatMap((o) => { return [o.p.x, o.p.y - 0.28, o.p.z] })), 3))
  haloAt.setAttribute('color', new BufferAttribute(new Float32Array(hung.flatMap((o) => { tint.set(PAPER[o.k]).lerp(new Color('#ffb45e'), 0.45); return [tint.r, tint.g, tint.b] })), 3))
  const halo = new Points(haloAt, haze); halo.frustumCulled = false; halo.renderOrder = 6; group.add(halo)
  const floor = new BufferGeometry(), P: number[] = [], C: number[] = [], v = new Vector3(), RINGS = 14, WEDGES = 48
  const spill = (r: number) => (1 - r / 13) ** 2 * (r > 13 ? 0 : 1)
  for (let i = 0; i < RINGS; i++) for (let k = 0; k < WEDGES; k++) {
    const q = (a: number, b: number) => { const r = (a / RINGS) * 13, w = (b / WEDGES) * TAU_, x = PLAZA.x + Math.cos(w) * r, z = PLAZA.z + Math.sin(w) * r; toWorld(x, z, Math.max(0.03, height(x, z)) + 0.07, v); P.push(v.x, v.y, v.z); const s = spill(r); C.push(s, s * 0.5, s * 0.17) }
    q(i, k); q(i, k + 1); q(i + 1, k); q(i + 1, k); q(i, k + 1); q(i + 1, k + 1)
  }
  floor.setAttribute('position', new BufferAttribute(new Float32Array(P), 3)); floor.setAttribute('color', new BufferAttribute(new Float32Array(C), 3))
  const pool = new MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, blending: AdditiveBlending, fog: false, opacity: 0, polygonOffset: true, polygonOffsetFactor: -2 }), warm = new Mesh(floor, pool); warm.frustumCulled = false; warm.renderOrder = 4; group.add(warm)

  // rockets
  const N = ROCKETS * SPARKS, pos = new Float32Array(N * 3), col = new Float32Array(N * 3), vel = new Float32Array(N * 3), sky = new BufferGeometry(), rockets = Array.from({ length: ROCKETS }, () => ({ t: 99, x: 0, z: 0, high: 0, hue: new Color(), alt: new Color(), kind: 0, bang: false, from: new Vector3(), top: new Vector3(), up: new Vector3() }))
  sky.setAttribute('position', new BufferAttribute(pos, 3)); sky.setAttribute('color', new BufferAttribute(col, 3))
  const sparks = new Points(sky, new PointsMaterial({ size: 1.15, map: glow, vertexColors: true, transparent: true, depthWrite: false, blending: AdditiveBlending, fog: false })); sparks.frustumCulled = false; sparks.renderOrder = 7; group.add(sparks)
  let next = 2.5, on = false, dusk = 0, sway = 0
  const centre = new Vector3(0, 0, 0), RISE = 1.25, LAST = 3.6
  function launch() {
    const r = rockets.find((o) => o.t > LAST + RISE)
    if (!r) return
    const x = PLAZA.x + (Math.random() - 0.5) * 60, z = plan.kind === 'bay' ? coast(PLAZA.x) + 16 + Math.random() * 22 : PLAZA.z + (Math.random() - 0.5) * 60, low = Math.max(0, height(x, z))
    r.t = 0; r.bang = false; r.kind = Math.floor(Math.random() * 3); r.high = 20 + Math.random() * 13
    r.hue.set(['#ff8a5c', '#ffd36b', '#7fe0d0', '#ff8fb4', '#a9c4ff'][Math.floor(Math.random() * 5)]); r.alt.set(r.kind === 1 ? '#fff2c8' : '#ffc35a')
    toWorld(x, z, low + 0.4, r.from); toWorld(x + (Math.random() - 0.5) * 4, z, low + r.high, r.top); r.up.copy(r.top).sub(r.from).normalize()
  }
  const m = new Matrix4(), turn = new Matrix4(), q = new Quaternion()
  return {
    group, stalls,
    get on() { return on }, set on(v: boolean) { on = v; if (v) next = 2.5 },
    /** How far the light has gone down, 0 to 1. */
    get dusk() { return dusk },
    /** `still` keeps everything calm. Calls `bang` when one bursts, with how far off it was. */
    step(dt: number, time: number, still: boolean, eye: Vector3, bang: (far: number) => void) {
      dusk = clamp(dusk + (on ? dt : -dt) * (still ? 9 : 0.4))
      group.visible = dusk > 0
      if (!dusk) return
      const e = dusk * dusk * (3 - 2 * dusk)
      sway = still ? 0 : 0.09
      for (const { all, paper, trim } of sets) {
        all.forEach((o, i) => {
          q.setFromUnitVectors(centre.set(0, 1, 0), v.copy(o.p).setY(o.p.y + 680).normalize())
          m.compose(o.p, q, v.setScalar(Math.max(0.001, clamp(dusk * 1.6 - (o.seed % 6) * 0.08) * 1.12))).multiply(turn.makeRotationZ(Math.sin(time * 1.5 + o.seed) * sway)).multiply(turn.makeRotationX(Math.cos(time * 1.1 + o.seed * 2) * sway * 0.7))
          paper.setMatrixAt(i, m); trim.setMatrixAt(i, m)
        })
        paper.instanceMatrix.needsUpdate = trim.instanceMatrix.needsUpdate = true
      }
      haze.opacity = e * (0.75 + (still ? 0 : Math.sin(time * 2.3) * 0.02)); pool.opacity = e * 0.68
      if (still) { sparks.visible = false; return }
      sparks.visible = true
      if (on && (next -= dt) < 0) { launch(); next = Math.random() < 0.25 ? 0.35 : 1.6 + Math.random() * 3.4 }
      rockets.forEach((r, n) => {
        const k0 = n * SPARKS
        if (r.t > LAST + RISE) return
        r.t += dt
        const over = r.t > LAST + RISE
        if (r.t < RISE) { // a tail of sparks on the way up
          for (let i = 0; i < SPARKS; i++) {
            const lag = i < 14 ? i * 0.022 : 9, t = clamp((r.t - lag) / RISE), u = t * (2 - t), j = (k0 + i) * 3, l = i < 14 && t > 0 ? (1 - i / 14) * 0.9 : 0
            v.copy(r.from).lerp(r.top, u); pos[j] = v.x + (Math.random() - 0.5) * 0.12 * i * 0.2; pos[j + 1] = v.y; pos[j + 2] = v.z; col[j] = l; col[j + 1] = l * 0.72; col[j + 2] = l * 0.35
          }
          return
        }
        if (!r.bang) {
          r.bang = true; bang(r.top.distanceTo(eye))
          for (let i = 0; i < SPARKS; i++) { // evenly spread over a ball, or round a ring
            const j = (k0 + i) * 3, y = r.kind === 1 ? (Math.random() - 0.5) * 0.15 : 1 - ((i + 0.5) * 2) / SPARKS, a = i * 2.39996, w = Math.sqrt(1 - y * y), sp = (r.kind === 2 && i % 3 === 0 ? 4.5 : 9.5) * (0.93 + Math.random() * 0.14)
            vel[j] = Math.cos(a) * w * sp; vel[j + 1] = y * sp; vel[j + 2] = Math.sin(a) * w * sp; pos[j] = r.top.x; pos[j + 1] = r.top.y; pos[j + 2] = r.top.z
          }
        }
        const t = (r.t - RISE) / LAST, drag = Math.exp(-dt * 1.35), l = over ? 0 : (1 - t) ** 1.6
        for (let i = 0; i < SPARKS; i++) {
          const j = (k0 + i) * 3, c = r.kind === 2 && i % 3 === 0 ? r.alt : r.hue, tw = t > 0.45 ? 0.45 + 0.55 * Math.sin(time * 26 + i * 5) ** 2 : 1, fresh = Math.max(0, 1 - t * 6)
          for (let d = 0; d < 3; d++) { vel[j + d] = vel[j + d] * drag - (d === 1 ? 2.1 * dt : 0); pos[j + d] += vel[j + d] * dt }
          col[j] = mix(c.r, 1, fresh) * l * tw; col[j + 1] = mix(c.g, 1, fresh) * l * tw; col[j + 2] = mix(c.b, 1, fresh) * l * tw
        }
      })
      sky.attributes.position.needsUpdate = sky.attributes.color.needsUpdate = true
    },
  }
}
