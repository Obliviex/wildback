// The houses and towers people live in. Big shapes go into one mesh; the small things you only notice up close go into another that is left out from afar.
import { BoxGeometry, BufferAttribute, BufferGeometry, Color, CylinderGeometry, DoubleSide, Euler, Group, LOD, Matrix3, Matrix4, Mesh, Object3D, Quaternion, TorusGeometry, Vector3 } from 'three'
import { R } from './globe.ts'
import { material } from './heal.ts'
import { Shape, type V3 } from './shape.ts'

/** How near the camera has to be, in metres, before the small things on a building are drawn. */
const CLOSE = 78
const WHITE = '#fffaf0', IRON = '#3d4648', TIMBER = '#a97650', LEAD = '#8b9391', CLAY = '#c4714c'
const pick = <T,>(a: T[], r: number) => a[Math.floor(r * a.length) % a.length]

/** One block of a town, filled up as buildings are added. */
class Block {
  n = 0
  data = [new Float32Array(9000), new Float32Array(9000), new Float32Array(9000), new Float32Array(9000)] // place, facing, colour, surface
  room(more: number) {
    if ((this.n + more) * 3 > this.data[0].length) this.data = this.data.map((old) => { const big = new Float32Array(Math.max(old.length * 2, (this.n + more) * 3)); big.set(old); return big })
  }
  build() {
    const g = new BufferGeometry()
    ;['position', 'normal', 'color', 'aSurf'].forEach((name, i) => g.setAttribute(name, new BufferAttribute(this.data[i].slice(0, this.n * 3), 3)))
    g.computeBoundingSphere()
    return g
  }
}
const FADE = [0.72, 0.66, 0.72], tint = new Color(), local = new Matrix4(), turned = new Matrix4(), spin = new Quaternion(), lean = new Euler(), place = new Vector3(), scale = new Vector3(), facing = new Matrix3(), nrm = new Vector3(), across = new Vector3(), rise = new Vector3(), dot = new Vector3()
const FACES = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]].map((n) => {
  const u = n[1] ? [1, 0, 0] : [n[2], 0, -n[0]], v = [n[1] * u[2] - n[2] * u[1], n[2] * u[0] - n[0] * u[2], n[0] * u[1] - n[1] * u[0]]
  return { n, corners: [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]].map(([a, b]) => n.map((k, i) => (k + u[i] * a + v[i] * b) / 2)) }
})
/** Railings, pots and pipes come in the same few sizes, so each size is only worked out once. */
const shelf = new Map<string, BufferGeometry>()
const made = (key: string, make: () => BufferGeometry) => {
  let g = shelf.get(key)
  if (!g) { g = make().toNonIndexed(); g.deleteAttribute('uv'); if (shelf.size < 4000) shelf.set(key, g) }
  return g
}
/** The same modelling kit, but parts go straight into the block they stand in. A town has tens of thousands of boxes, so those skip the general route. */
class Bulk extends Shape {
  blocks = new Map<string, Block>()
  private size: number
  constructor(size: number) { super(true); this.size = size }
  private block(x: number, z: number, more: number) {
    const k = `${Math.floor(x / this.size)},${Math.floor(z / this.size)}`
    let b = this.blocks.get(k)
    if (!b) this.blocks.set(k, (b = new Block()))
    b.room(more)
    return b
  }
  override add(g: BufferGeometry, color: string | number, at?: V3, size?: V3, turn?: V3) {
    super.add(g, color, at, size, turn)
    const p = this.parts.pop()!, n = p.attributes.position.count
    p.computeBoundingBox()
    const box = p.boundingBox!, b = this.block((box.min.x + box.max.x) / 2, (box.min.z + box.max.z) / 2, n)
    ;['position', 'normal', 'color', 'aSurf'].forEach((name, i) => b.data[i].set(p.attributes[name].array as Float32Array, b.n * 3))
    b.n += n
    return this
  }
  override tube(color: string | number, at: V3, r: number, h: number, top = r, sides = 10, turn?: V3) { return this.add(made(`t${top},${r},${h},${sides}`, () => new CylinderGeometry(top, r, h, sides)), color, at, [1, 1, 1], turn) }
  override ring(color: string | number, at: V3, r: number, t: number, turn?: V3, sides = 7, steps = 16) { return this.add(made(`r${r},${t},${sides},${steps}`, () => new TorusGeometry(r, t, sides, steps)), color, at, [1, 1, 1], turn) }
  override box(color: string | number, at: V3, size: V3, turn?: V3) {
    local.compose(place.set(...at), turn ? spin.setFromEuler(lean.set(...turn)) : spin.identity(), scale.set(...size))
    turned.multiplyMatrices(this.base, local)
    facing.getNormalMatrix(turned)
    const b = this.block(turned.elements[12], turned.elements[14], 36), [P, N, C, S] = b.data, tall = size[1] > 2.2 && !turn?.[0] && !turn?.[2], mid = turned.elements[13]
    tint.set(color)
    let o = b.n * 3
    for (const f of FACES) {
      // laid out flat from where the part was modelled, exactly as Shape does it
      nrm.set(f.n[0] / size[0], f.n[1] / size[1], f.n[2] / size[2]).applyQuaternion(spin).normalize()
      if (Math.abs(nrm.y) > 0.96) { across.set(1, 0, 0); rise.set(0, 0, 1) } else { across.set(nrm.z, 0, -nrm.x).normalize(); rise.crossVectors(nrm, across) }
      nrm.set(f.n[0], f.n[1], f.n[2]).applyMatrix3(facing).normalize()
      for (const c of f.corners) {
        dot.set(c[0], c[1], c[2]).applyMatrix4(local)
        S[o] = dot.dot(across) + this.seed; S[o + 1] = dot.dot(rise); S[o + 2] = this.skin
        dot.set(c[0], c[1], c[2]).applyMatrix4(turned)
        P[o] = dot.x; P[o + 1] = dot.y; P[o + 2] = dot.z
        N[o] = nrm.x; N[o + 1] = nrm.y; N[o + 2] = nrm.z
        const low = tall && dot.y < mid
        C[o] = tint.r * (low ? FADE[0] : 1); C[o + 1] = tint.g * (low ? FADE[1] : 1); C[o + 2] = tint.b * (low ? FADE[2] : 1)
        o += 3
      }
    }
    b.n += 36
    return this
  }
}

/** How far, and with which rhythm, each point is carried by the wind: x, y, z, phase. */
type Move = [number, number, number, number]
/** Add this to the phase and the point falls like a drop of water instead, thrown off at x, y, z. */
export const DROP = 100
/** Cloth, flags, hanging signs and falling water. All of it moves in the shader, so it costs nothing to animate. */
class Breeze {
  base = new Matrix4()
  private cells = new Map<string, number[][]>()
  /** `move` is asked about every point, in the building's own metres. `far` things are drawn at any distance. */
  solid(g: BufferGeometry, color: string, move: (x: number, y: number, z: number) => Move, far = false) {
    if (g.index) g = g.toNonIndexed()
    if (!g.attributes.normal) g.computeVertexNormals()
    const p = g.attributes.position, n = g.attributes.normal
    let cell: number[][] | undefined
    tint.set(color); facing.getNormalMatrix(this.base)
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i), m = move(x, y, z)
      dot.set(x, y, z).applyMatrix4(this.base); nrm.fromBufferAttribute(n as BufferAttribute, i).applyMatrix3(facing).normalize(); across.set(m[0], m[1], m[2])
      const long = across.length(); if (long) across.transformDirection(this.base).multiplyScalar(long * rise.setFromMatrixColumn(this.base, 1).length())
      if (!cell) { const k = far ? 'far' : `${Math.floor(dot.x / 32)},${Math.floor(dot.z / 32)}`; cell = this.cells.get(k); if (!cell) this.cells.set(k, (cell = [[], [], [], [], []])) }
      cell[0].push(dot.x, dot.y, dot.z); cell[1].push(nrm.x, nrm.y, nrm.z); cell[2].push(tint.r, tint.g, tint.b); cell[3].push(x + z, y, 0); cell[4].push(across.x, across.y, across.z, m[3])
    }
  }
  /** A piece of cloth. `at` says where each point hangs, `u` across and `v` down. */
  sheet(color: string, nu: number, nv: number, at: (u: number, v: number) => V3, move: (u: number, v: number) => Move, far = false) {
    const p: number[] = [], m: Move[] = []
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) for (const [a, b] of [[0, 1], [1, 1], [1, 0], [0, 1], [1, 0], [0, 0]]) { const u = (i + a) / nu, v = (j + b) / nv; p.push(...at(u, v)); m.push(move(u, v)) }
    let k = 0
    this.solid(new BufferGeometry().setAttribute('position', new BufferAttribute(new Float32Array(p), 3)), color, () => m[k++], far)
  }
  build(group: Group) {
    if (!this.cells.size) return
    const cloth = material({ skin: true }, { side: DoubleSide }), key = cloth.customProgramCacheKey(), patch = cloth.onBeforeCompile
    cloth.customProgramCacheKey = () => key + 'breeze'
    cloth.onBeforeCompile = (s, r) => {
      patch.call(cloth, s, r)
      s.vertexShader = s.vertexShader.replace('void main() {', `attribute vec4 aMove;
        // gusts roll across the town, so neighbours never quite move together
        vec3 blown(){
          vec3 at = (modelMatrix * vec4(position, 1.)).xyz; float ph = aMove.w;
          if (ph >= ${DROP.toFixed(1)}) { float t = fract(uTime * (uWind < .5 ? .5 : 1.35) + ph); return aMove.xyz * t * .74 - normalize(at + vec3(0., ${R.toFixed(1)}, 0.)) * 3.65 * t * t * .5476; }
          float gust = .5 + .5 * soft(vec2(uTime * .42 - at.x * .07, at.z * .07)) + .25 * sin(uTime * .6 - at.x * .1 - at.z * .06);
          return aMove.xyz * (sin(uTime * 2.4 + ph) * .62 + sin(uTime * 4.3 + ph * 1.7) * .26 + .3) * gust * uWind;
        }
        void main() {`)
        .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nvec3 blow = blown(); if (aMove.w < 100.) objectNormal = normalize(objectNormal + blow * 2.2);')
        .replace('vSurf = aSurf;', 'vSurf = aSurf; transformed += blow;')
    }
    for (const [k, [P, N, C, S, M]] of this.cells) {
      const g = new BufferGeometry(), put = (name: string, a: number[], size = 3) => g.setAttribute(name, new BufferAttribute(new Float32Array(a), size))
      put('position', P); put('normal', N); put('color', C); put('aSurf', S); put('aMove', M, 4)
      g.computeBoundingSphere(); g.boundingSphere!.radius += 1
      const m = new Mesh(g, cloth); m.receiveShadow = true
      if (k === 'far') { group.add(m); continue }
      const mid = g.boundingSphere!.center.clone(), near = new LOD()
      g.translate(-mid.x, -mid.y, -mid.z); g.boundingSphere!.radius += 1
      near.position.copy(mid); near.addLevel(m, 0).addLevel(new Object3D(), CLOSE, 0.06); group.add(near)
    }
  }
}
export const plank = (at: V3, size: V3) => new BoxGeometry(...size).translate(...at)
/** A flag on a pole: `x`, `y`, `z` is the foot of the pole. */
export function banner(b: Builder, x: number, y: number, z: number, high: number, colors: string[], wide = 0.95) {
  const tall = wide * 0.62, n = colors.length
  b.big.as('plain').tube('#f4ead8', [x, y + high / 2, z], 0.035, high, 0.025, 6).ball('#e8c25a', [x, y + high, z], [0.055, 0.055, 0.055])
  colors.forEach((c, i) => b.breeze.sheet(c, 7, 1, (u, v) => [x + 0.03 + u * wide * 0.96, y + high - 0.07 - ((i + v) / n) * tall * (1 - u * 0.12) - u * u * wide * 0.16, z], (u) => [-u * 0.05 * wide, u * 0.06 * wide, u * 0.3 * wide, -u * 4.6 + x + y], true))
}

/** Two shapes drawn as one building: `big` is always there, `small` only close by. Walls are worked on lying flat: x along, y up, z outwards. */
export class Builder {
  big = new Bulk(32)
  small = new Bulk(24)
  /** What the wind can move. */
  breeze = new Breeze()
  private home = new Matrix4()
  /** Moves the origin to a building's foot. */
  at(m: Matrix4, seed = 0) { this.home.copy(m); this.big.seed = this.small.seed = seed; return this.front() }
  front() { this.big.base.copy(this.home); this.follow(); return this }
  private follow() { this.small.base.copy(this.big.base); this.breeze.base.copy(this.big.base) }
  /** Works on the wall that faces `turn`, `out` metres from the middle. */
  wall(turn: number, out: number, x = 0, y = 0) {
    this.front().big.base.multiply(new Matrix4().makeRotationY(turn)).multiply(new Matrix4().makeTranslation(x, y, out))
    this.follow()
    return this
  }
  /** Draws something at another size, keeping its foot where it is. */
  sized(size: number, x: number, draw: () => void, wide = size) {
    const big = this.big.base.clone(), small = this.small.base.clone(), k = new Matrix4().makeTranslation(x, 0, 0).multiply(new Matrix4().makeScale(wide, size, size))
    this.big.base.multiply(k); this.small.base.multiply(k); this.breeze.base.copy(this.small.base)
    draw()
    this.big.base.copy(big); this.small.base.copy(small); this.breeze.base.copy(small)
  }
  /** Each neighbourhood becomes a mesh of its own, so only the ones in view are drawn. */
  build() {
    const group = new Group(), skin = material({ skin: true })
    const mesh = (b: Block, shade: boolean) => { const m = new Mesh(b.build(), skin); m.castShadow = shade; m.receiveShadow = true; return m }
    for (const b of this.big.blocks.values()) group.add(mesh(b, true))
    for (const b of this.small.blocks.values()) {
      const m = mesh(b, false), mid = m.geometry.boundingSphere!.center.clone(), near = new LOD()
      m.geometry.translate(-mid.x, -mid.y, -mid.z)
      near.position.copy(mid)
      near.addLevel(m, 0).addLevel(new Object3D(), CLOSE, 0.06)
      group.add(near)
    }
    this.breeze.build(group)
    return group
  }
}

export const darker = (c: string, by: number) => '#' + [1, 3, 5].map((i) => Math.max(0, Math.min(255, Math.round(parseInt(c.slice(i, i + 2), 16) * by))).toString(16).padStart(2, '0')).join('')

// ---- Parts of a wall ----
type Shutter = 'open' | 'ajar' | 'shut' | 'none'
/** A window with its frame, sill, bars and shutters. `x`, `y` are its middle. */
export function pane(b: Builder, x: number, y: number, w: number, h: number, trim: string, shutter: Shutter = 'open', frame = WHITE) {
  const { big: s, small: f } = b
  s.as('glass').box('#5fa8bd', [x, y, 0.02], [w, h, 0.05]).as('plain')
  for (const k of [-1, 1]) s.box(frame, [x + k * (w / 2 + 0.05), y, 0.05], [0.1, h + 0.2, 0.14])
  s.box(frame, [x, y + h / 2 + 0.05, 0.06], [w + 0.2, 0.1, 0.16]).box(frame, [x, y - h / 2 - 0.05, 0.1], [w + 0.34, 0.1, 0.26])
  f.as('plain').box(frame, [x, y, 0.055], [0.055, h, 0.05])
  f.box(frame, [x, y + h * 0.17, 0.055], [w, 0.045, 0.045])
  const drawn = Math.abs(Math.sin(x * 12.9 + y * 78.2 + s.seed * 3.7)), cloth = drawn < 0.5 ? '#efe6d2' : drawn < 0.7 ? '#d9b9a0' : '#c3cfc4'
  if (drawn > 0.16) for (const k of [-1, 1]) { const cw = w * (0.1 + ((drawn * 7) % 1) * 0.16); f.box(cloth, [x + k * (w - cw) / 2, y, 0.046], [cw, h, 0.02]).box(darker(cloth, 0.86), [x + k * (w / 2 - cw * 0.45), y, 0.052], [cw * 0.16, h, 0.02]) }
  if (h > 1.5) f.box(frame, [x, y - h * 0.18, 0.055], [w, 0.045, 0.045])
  if (shutter === 'none') return
  const sw = w / 2 + 0.02
  s.as('louvre')
  for (const k of [-1, 1]) {
    if (shutter === 'shut') s.box(trim, [x + k * sw * 0.5, y, 0.1], [sw - 0.03, h, 0.05])
    else { // hinged at the frame, folded back against the wall or standing half open
      const a = shutter === 'open' ? 0.1 : 0.75
      s.box(trim, [x + k * (w / 2 + 0.11 + (sw / 2) * Math.cos(a)), y, 0.09 + (sw / 2) * Math.sin(a)], [sw, h, 0.05], [0, -k * a, 0])
    }
  }
  s.as('plain')
}
/** A striped cloth awning, held out on two arms. */
export function awning(b: Builder, x: number, y: number, w: number, out: number, color: string, stripe = WHITE) {
  const { big: s, small: f } = b, n = Math.max(3, Math.round(w / 0.34) | 1), step = w / n, tilt = 0.42, len = out / Math.cos(tilt)
  for (let i = 0; i < n; i++) {
    const cx = x - w / 2 + step * (i + 0.5), c = i % 2 ? stripe : color
    s.box(c, [cx, y - (out / 2) * Math.tan(tilt), out / 2], [step, 0.045, len], [tilt, 0, 0])
    const lip = y - out * Math.tan(tilt)
    s.box(c, [cx, lip - 0.02, out], [step * 0.99, 0.07, 0.03])
    b.breeze.sheet(c, 6, 1, (u, v) => [cx + (u - 0.5) * step, lip - 0.03 - v * (0.1 + 0.11 * Math.sin(u * Math.PI)), out + 0.01], (_, v) => [0, v * 0.02, v * 0.085, cx * 1.6 + y])
  }
  s.tube(WHITE, [x, y + 0.02, 0.06], 0.07, w, 0.07, 6, [0, 0, Math.PI / 2])
  for (const k of [-1, 1]) f.box(IRON, [x + k * (w / 2 - 0.06), y - 0.2 - out * Math.tan(tilt) * 0.5, out / 2], [0.03, 0.03, out], [0.12, 0, 0])
}
/** Iron railings around a ledge that sticks `out` from the wall. */
function railing(b: Builder, x: number, y: number, w: number, out: number, high = 0.7, color = IRON) {
  const { big: s, small: f } = b
  s.box(color, [x, y + high, out], [w + 0.05, 0.055, 0.055])
  for (const k of [-1, 1]) { s.box(color, [x + k * w / 2, y + high, out / 2], [0.05, 0.055, out]); f.box(color, [x + k * w / 2, y + 0.09, out / 2], [0.03, 0.035, out]) }
  f.box(color, [x, y + 0.09, out], [w, 0.035, 0.03])
  const n = Math.round(w / 0.17), m = Math.round(out / 0.2)
  for (let i = 0; i <= n; i++) f.box(color, [x - w / 2 + (w * i) / n, y + high / 2, out], [0.026, high, 0.026])
  for (const k of [-1, 1]) for (let i = 1; i < m; i++) f.box(color, [x + (k * w) / 2, y + high / 2, (out * i) / m], [0.026, high, 0.026])
}
/** A small balcony on brackets, with a glass door behind it. */
function balcony(b: Builder, x: number, floor: number, w: number, out: number, trim: string, shutter: Shutter) {
  const { big: s, small: f } = b
  pane(b, x, floor + 0.98, 0.84, 1.72, trim, shutter)
  s.box('#efe2cb', [x, floor + 0.02, out / 2], [w, 0.13, out])
  for (const k of [-1, 1]) f.box('#d9c8aa', [x + k * (w / 2 - 0.22), floor - 0.13, 0.18], [0.12, 0.2, 0.36]).box('#d9c8aa', [x + k * (w / 2 - 0.22), floor - 0.27, 0.1], [0.12, 0.12, 0.2])
  railing(b, x, floor + 0.08, w - 0.08, out - 0.05)
  const luck = Math.abs(Math.sin(x * 37.1 + floor * 11.3 + s.seed * 5.9))
  if (luck < 0.4) { // a towel or a rug airing over the rail
    const c = pick(['#b4604d', '#cda65c', '#64899a', '#7a967e'], luck * 2.5), wide = 0.46, left = x + (luck < 0.2 ? -1 : 1) * (w / 2 - 0.5), top = floor + 0.82, long = 0.5 + luck * 0.5
    for (let i = 0; i < 5; i++) b.breeze.sheet(i % 2 ? '#f3e9d6' : c, 1, 3, (u, v) => [left + ((i + u) / 5 - 0.5) * wide, top - v * long, out + 0.02 + Math.sin(v * 3) * 0.012], (u, v) => [0, 0, v * 0.06, left * 3 + v * -1.2 + (i + u) * 0.12])
    f.box(c, [left, top, out - 0.03], [wide, 0.03, 0.11])
  }
}
export function lantern(b: Builder, x: number, y: number) {
  b.small.as('plain').box(IRON, [x, y + 0.22, 0.13], [0.04, 0.04, 0.26]).box(IRON, [x, y + 0.16, 0.25], [0.19, 0.04, 0.19]).box('#ffe9a8', [x, y, 0.25], [0.13, 0.27, 0.13]).box(IRON, [x, y - 0.15, 0.25], [0.16, 0.03, 0.16])
}
const door = (b: Builder, x: number, trim: string, r: () => number) => b.sized(0.82, x, () => doorway(b, 0, trim, r))
function doorway(b: Builder, x: number, trim: string, r: () => number) {
  const { big: s, small: f } = b, arched = r() < 0.4, stone = '#e8d6b6'
  s.as('plain').box(stone, [x, 0.02, 0.32], [1.6, 0.26, 0.64]).box(stone, [x, 0.17, 0.18], [1.4, 0.14, 0.36])
  s.as('wood').box(trim, [x, 1.2, 0.05], [0.98, 1.95, 0.08]).as('plain')
  for (const k of [-1, 1]) s.box(WHITE, [x + k * 0.57, 1.25, 0.08], [0.16, 2.1, 0.2])
  if (arched) { // a ring of wedges over a fan of glass
    s.as('glass').tube('#5fa8bd', [x, 2.2, 0.03], 0.5, 0.06, 0.5, 14, [Math.PI / 2, 0, 0]).as('plain')
    for (let i = 0; i < 7; i++) { const a = ((i + 0.5) / 7) * Math.PI; s.box(i === 3 ? stone : WHITE, [x + Math.cos(a) * 0.58, 2.22 + Math.sin(a) * 0.58, 0.09], [i === 3 ? 0.24 : 0.17, 0.28, i === 3 ? 0.26 : 0.2], [0, 0, a - Math.PI / 2]) }
    f.box(WHITE, [x, 2.44, 0.08], [0.04, 0.5, 0.04]).box(WHITE, [x, 2.2, 0.08], [1, 0.07, 0.08])
  } else s.box(WHITE, [x, 2.28, 0.1], [1.34, 0.16, 0.26]).box(WHITE, [x, 2.4, 0.16], [1.5, 0.08, 0.36])
  const deep = darker(trim, 0.78)
  for (const k of [-1, 1]) for (const [py, ph] of [[0.72, 0.62], [1.62, 0.8]]) f.box(deep, [x + k * 0.23, py, 0.095], [0.34, ph, 0.03]).box(trim, [x + k * 0.23, py, 0.11], [0.24, ph - 0.12, 0.03])
  f.ball('#e8c25a', [x + 0.38, 1.15, 0.13], [0.045, 0.045, 0.05]).box('#e8c25a', [x - 0.02, 1.42, 0.12], [0.2, 0.05, 0.03])
  f.box('#7a5a48', [x, 0.26, 0.24], [0.8, 0.03, 0.34])
  lantern(b, x + (r() < 0.5 ? -0.92 : 0.92), 2)
  if (r() < 0.6) for (const k of [-1, 1]) f.tube(CLAY, [x + k * 0.98, 0.3, 0.3], 0.13, 0.36, 0.19, 9).tube('#d98860', [x + k * 0.98, 0.49, 0.3], 0.21, 0.07, 0.21, 9)
}

// ---- Shops ----
// three wide and five tall, one digit for each row
const LETTERS: Record<string, string> = { A: '25755', B: '65656', C: '34443', D: '65556', E: '74647', F: '74644', G: '34553', I: '72227', L: '44447', M: '57755', N: '65555', O: '25552', P: '65644', R: '65655', S: '34216', T: '72222', U: '55557', V: '55552', Z: '71247' }
const SHOPS = ['BAR SOL', 'CAFE', 'GELATO', 'PAN', 'LIBROS', 'FLORES', 'SURF', 'MERCADO', 'PIZZA', 'BAR MAR', 'FRUTA', 'TE']
function sign(b: Builder, text: string, y: number, z: number, high: number, color: string) {
  const u = high / 5, wide = (text.length * 4 - 1) * u
  b.small.as('plain')
  ;[...text].forEach((c, i) => {
    const rows = LETTERS[c]
    if (!rows) return
    ;[...rows].forEach((row, k) => {
      const bits = +row, at = (from: number, n: number) => b.small.box(color, [-wide / 2 + (i * 4 + from + n / 2) * u, y + (2 - k) * u, z], [n * u, u * 1.02, 0.05])
      if (bits === 7) at(0, 3); else if (bits === 6) at(0, 2); else if (bits === 3) at(1, 2); else for (const [m, from] of [[4, 0], [2, 1], [1, 2]]) if (bits & m) at(from, 1)
    })
  })
}
const shop = (b: Builder, w: number, trim: string, r: () => number) => b.sized(0.83, 0, () => front(b, w, trim, r), 1)
function front(b: Builder, w: number, trim: string, r: () => number) {
  const { big: s, small: f } = b, name = pick(SHOPS, r()), wide = w - 0.7, dark = darker(trim, 0.72), side = r() < 0.5 ? -1 : 1
  s.as('wood').box(trim, [0, 0.35, 0.09], [wide, 0.7, 0.18]).as('plain')
  s.as('glass').box('#5fa8bd', [0, 1.35, 0.04], [wide - 0.1, 1.35, 0.06]).as('plain')
  const dx = side * (wide / 2 - 0.62)
  for (const x of [-wide / 2 + 0.06, wide / 2 - 0.06, dx - side * 0.56]) s.box(trim, [x, 1.05, 0.11], [0.12, 2.1, 0.2])
  s.as('glass').box('#5fa8bd', [dx, 1.15, 0.19], [0.62, 1.5, 0.04]).as('plain').box(dark, [dx, 0.2, 0.18], [0.94, 0.4, 0.08])
  for (const k of [-1, 1]) f.box(dark, [dx + k * 0.39, 1.12, 0.2], [0.14, 1.9, 0.07])
  f.box(dark, [dx, 2.02, 0.2], [0.92, 0.14, 0.07]).box('#e8c25a', [dx - side * 0.3, 1.05, 0.26], [0.04, 0.34, 0.04])
  s.box(dark, [0, 2.3, 0.14], [wide + 0.16, 0.5, 0.26]).box(WHITE, [0, 2.58, 0.18], [wide + 0.3, 0.08, 0.38])
  sign(b, name, 2.3, 0.28, Math.min(0.3, (wide - 0.5) / (name.length * 4 - 1) * 5), '#fff3d2')
  // bars, and things for sale in the window
  const sx = -side * 0.55, sw = wide - 1.3
  for (const k of [-1, 0, 1]) f.box(trim, [sx + (k * sw) / 3.2, 1.38, 0.09], [0.05, 1.3, 0.06])
  f.box(trim, [sx, 1.72, 0.09], [sw, 0.05, 0.06])
  for (let i = 0; i < 7; i++) { const c = pick(['#bb6a57', '#cda65c', '#859a64', '#e88a5a', '#fff3d2', '#857a9c'], r()), h = 0.12 + r() * 0.2; f.box(c, [sx - sw / 2 + 0.2 + (i * (sw - 0.4)) / 6, 0.74 + h / 2, 0.1], [0.17, h, 0.08]) }
  if (r() < 0.85) awning(b, 0, 2.95, wide + 0.1, 0.95, pick([trim, '#b4604d', '#5f8c86', '#c89c56'], r()))
  { // a round board swinging from an iron arm
    const x = side * -(wide / 2 + 0.14), top = 3.02, z = 0.52, sway = (_: number, y: number): Move => [(top - y) * 0.16, 0, 0, w * 5 + name.length], disc = (r: number, thick: number) => new CylinderGeometry(r, r, thick, 16).rotateZ(Math.PI / 2).translate(x, top - 0.36, z)
    f.as('plain').box(IRON, [x, top, 0.4], [0.035, 0.035, 0.8]).box(IRON, [x, top - 0.13, 0.17], [0.025, 0.025, 0.4], [-0.75, 0, 0])
    for (const e of [-0.12, 0.12]) b.breeze.solid(plank([x, top - 0.06, z + e], [0.014, 0.13, 0.014]), IRON, sway)
    b.breeze.solid(disc(0.27, 0.045), trim, sway); b.breeze.solid(disc(0.225, 0.06), '#f3e9d6', sway)
    ;[...LETTERS[name[0]]].forEach((row, k) => { for (const [m, col] of [[4, -1], [2, 0], [1, 1]]) if (+row & m) for (const e of [-1, 1]) b.breeze.solid(plank([x + e * 0.033, top - 0.36 + (2 - k) * 0.052, z - e * col * 0.052], [0.012, 0.053, 0.053]), dark, sway) })
  }
  // out on the pavement, close to the wall where nobody walks
  const p = r()
  b.sized(0.8, sx, () => {
  const sx = 0
  if (p < 0.5) { // crates of fruit
    for (let i = 0; i < 3; i++) {
      const x = sx + (i - 1) * 0.62, c = pick(['#bb6a57', '#f0943c', '#8fb04a', '#f2c94c'], r())
      f.as('wood').box('#c99a63', [x, 0.42, 0.52], [0.56, 0.24, 0.46], [0.3, 0, 0]).box('#a97650', [x, 0.16, 0.44], [0.5, 0.34, 0.36]).as('plain')
      for (let k = 0; k < 8; k++) f.ball(c, [x - 0.19 + (k % 4) * 0.125, 0.56 - Math.floor(k / 4) * 0.06, 0.43 + Math.floor(k / 4) * 0.18], [0.075, 0.075, 0.075])
    }
  } else { // a little table for two
    f.tube(WHITE, [sx, 0.76, 0.56], 0.34, 0.045, 0.34, 14).tube(IRON, [sx, 0.4, 0.56], 0.03, 0.72, 0.03, 6).tube(IRON, [sx, 0.06, 0.56], 0.2, 0.04, 0.16, 10).tube('#bb6a57', [sx + 0.1, 0.83, 0.5], 0.035, 0.1, 0.045, 7).tube(WHITE, [sx - 0.12, 0.81, 0.6], 0.045, 0.06, 0.05, 7)
    for (const k of [-1, 1]) { const x = sx + k * 0.62; f.box(trim, [x, 0.46, 0.56], [0.36, 0.045, 0.36]).box(trim, [x + k * 0.17, 0.74, 0.56], [0.035, 0.4, 0.34]); for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) f.box(trim, [x + u * 0.15, 0.23, 0.56 + v * 0.15], [0.032, 0.46, 0.032]) }
  }
  })
}

// ---- Roofs ----
/** A roof that slopes to all four sides. */
const hip = (w: number, h: number, d: number, ridge: number) => {
  const a = w / 2, c = d / 2, e = ridge / 2
  const p = [[-a, 0, c], [a, 0, c], [e, h, 0], [-a, 0, c], [e, h, 0], [-e, h, 0], [a, 0, -c], [-a, 0, -c], [-e, h, 0], [a, 0, -c], [-e, h, 0], [e, h, 0], [a, 0, c], [a, 0, -c], [e, h, 0], [-a, 0, -c], [-a, 0, c], [-e, h, 0]]
  const g = new BufferGeometry().setAttribute('position', new BufferAttribute(new Float32Array(p.flat()), 3))
  g.computeVertexNormals()
  return g
}
const gable = (w: number, h: number, d: number) => { // only the two pointed ends
  const a = w / 2, c = d / 2, p = [[a, 0, c], [a, 0, -c], [a, h, 0], [-a, 0, -c], [-a, 0, c], [-a, h, 0]]
  const g = new BufferGeometry().setAttribute('position', new BufferAttribute(new Float32Array(p.flat()), 3))
  g.computeVertexNormals()
  return g
}
/** Tiled roof over a box `w` by `d`, ridge along x. `y` is the top of the walls. */
export function tiled(b: Builder, y: number, w: number, d: number, rise: number, color: string, wall: string, skin: 'plaster' | 'wood', hipped: boolean) {
  const { big: s, small: f } = b, over = 0.42, cap = darker(color, 0.9), wood = darker(TIMBER, 0.8)
  s.as('plain').box('#efe2cb', [0, y + 0.03, 0], [w + 0.24, 0.16, d + 0.24])
  if (hipped) {
    const W = w + over * 2, D = d + over * 2, ridge = Math.max(0.3, W - D), hr = rise + 0.2
    s.as('plain').box(wood, [0, y + 0.13, 0], [W, 0.08, D]).as('tile').add(hip(W, hr, D, ridge), color, [0, y + 0.16, 0]).as('plain')
    s.tube(cap, [0, y + 0.18 + hr, 0], 0.11, ridge + 0.1, 0.11, 7, [0, 0, Math.PI / 2])
    const run = Math.hypot((W - ridge) / 2, D / 2, hr), from = new Vector3()
    for (const u of [-1, 1]) for (const v of [-1, 1]) { // caps down the four corners, laid end to end
      const n = 6
      for (let i = 0; i < n; i++) { const t = (i + 0.5) / n; from.set(u * (ridge / 2 + ((W - ridge) / 2) * t), y + 0.19 + hr * (1 - t), v * (D / 2) * t); const yaw = Math.atan2(u * (W - ridge) / 2, (v * D) / 2), g = new Matrix4().makeRotationY(yaw).multiply(new Matrix4().makeRotationX(Math.asin(hr / run))); f.add(rod().applyMatrix4(g), cap, [from.x, from.y, from.z], [1, 1, 1]) }
    }
  } else {
    const half = d / 2 + over, a = Math.atan2(rise, d / 2), len = half / Math.cos(a), W = w + 0.5
    s.as(skin).add(gable(w, rise, d), wall, [0, y + 0.05, 0])
    for (const k of [-1, 1]) {
      const cy = y + rise - (half / 2) * Math.tan(a) + 0.12, cz = (k * half) / 2
      s.as('tile').box(color, [0, cy, cz], [W, 0.13, len], [k * a, 0, 0]).as('plain')
      s.box(wood, [0, cy - 0.095, cz], [W - 0.06, 0.06, len - 0.06], [k * a, 0, 0])
      for (const e of [-1, 1]) f.box(WHITE, [e * (W / 2 + 0.015), cy - 0.05, cz], [0.05, 0.2, len], [k * a, 0, 0])
      for (let i = 0; i <= Math.round(w / 0.62); i++) f.box(wood, [-w / 2 + (w * i) / Math.round(w / 0.62), y + rise - half * 0.94 * Math.tan(a) + 0.0, k * half * 0.93], [0.09, 0.12, 0.42], [k * a, 0, 0])
    }
    s.tube(cap, [0, y + rise + 0.17, 0], 0.12, W + 0.04, 0.12, 7, [0, 0, Math.PI / 2])
    for (let i = 0, n = Math.round(W / 0.42); i <= n; i++) f.tube(darker(color, i % 2 ? 0.98 : 0.82), [-W / 2 + (W * i) / n, y + rise + 0.175, 0], 0.145, 0.07, 0.145, 7, [0, 0, Math.PI / 2])
  }
}
const rod = () => { const g = new Shape().tube('#fff', [0, 0, 0], 0.115, 0.62, 0.085, 6, [Math.PI / 2, 0, 0]).parts[0]; for (const k of ['color', 'aLimb']) g.deleteAttribute(k); return g }
function chimney(b: Builder, x: number, y: number, z: number, high: number, wall: string) {
  const { big: s, small: f } = b
  s.as('plaster').box(wall, [x, y + high / 2, z], [0.62, high, 0.5]).as('plain').box('#e8d6b6', [x, y + high + 0.05, z], [0.78, 0.1, 0.66])
  for (const k of [-1, 1]) f.tube(CLAY, [x + k * 0.15, y + high + 0.26, z], 0.1, 0.34, 0.085, 8).tube(darker(CLAY, 0.8), [x + k * 0.15, y + high + 0.42, z], 0.12, 0.05, 0.12, 8)
}
/** Something on a washing line: a towel, a shirt or a pair of trousers. */
function hang(b: Builder, x: number, y: number, z: number, c: string, luck: number) {
  const move = (_: number, v: number): Move => [0, v * v * 0.07, v ** 1.2 * 0.24, x * 2.1 + z * 3 - v * 1.5]
  if (luck < 0.35) for (const k of [-1, 1]) b.breeze.sheet(k > 0 ? c : darker(c, 0.93), 1, 5, (u, v) => [x + k * (0.085 + v * 0.03) + (u - 0.5) * (0.18 - v * 0.03), y - v * 0.78, z], move) // trousers
  else if (luck < 0.7) { // shirt, hung by its hem
    b.breeze.sheet(c, 2, 5, (u, v) => [x + (u - 0.5) * 0.34, y - v * 0.55, z], move)
    for (const k of [-1, 1]) b.breeze.sheet(darker(c, 0.92), 1, 2, (u, v) => [x + k * (0.16 + u * 0.13), y - 0.36 - u * -0.05 - v * 0.17, z], (u, v) => move(0, 0.65 + v * 0.3 + u * 0.06))
  } else for (let i = 0; i < 3; i++) b.breeze.sheet(i === 1 ? '#fffaf0' : c, 1, 5, (u, v) => [x + ((i + u) / 3 - 0.5) * 0.42, y - v * (0.5 + luck * 0.35), z], move)
  for (const k of [-1, 1]) b.small.box('#c99a63', [x + k * 0.12, y + 0.01, z], [0.02, 0.07, 0.03])
}
/** Everything that ends up on a flat roof: a stair hut, a pergola, washing, a tank, chairs in the sun. */
function terrace(b: Builder, y: number, w: number, d: number, wall: string, trim: string, r: () => number) {
  const { big: s, small: f } = b, side = r() < 0.5 ? 1 : -1, hut = r() < 0.55, x0 = side * (w / 2 - 0.95), z0 = -d / 2 + 0.95
  if (hut) {
    s.as('plaster').box(wall, [x0, y + 0.95, z0], [1.5, 1.9, 1.5]).as('plain').box('#efe2cb', [x0, y + 1.95, z0], [1.72, 0.14, 1.72])
    s.as('wood').box(trim, [x0 - side * 0.76, y + 0.8, z0], [0.06, 1.55, 0.72]).as('plain')
    f.box(IRON, [x0 + 0.3, y + 2.75, z0], [0.035, 1.5, 0.035]); for (let i = 0; i < 4; i++) f.box(IRON, [x0 + 0.3, y + 3.0 + i * 0.14, z0], [0.7 - i * 0.12, 0.025, 0.025])
  }
  const kind = r(), px = -side * (w / 2 - 1.15), wood = '#b98a5e'
  if (kind < 0.45) { // a pergola with slatted shade
    s.as('wood')
    for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) s.box(wood, [px + u * 0.85, y + 1, v * (d / 2 - 0.55)], [0.12, 2, 0.12])
    for (const u of [-1, 1]) s.box(wood, [px + u * 0.85, y + 2.05, 0], [0.11, 0.16, d - 0.6])
    for (let i = 0; i < 9; i++) f.as('wood').box(wood, [px, y + 2.17, -d / 2 + 0.55 + (i * (d - 1.1)) / 8], [2.25, 0.1, 0.07])
    f.as('plain').box(trim, [px, y + 0.42, 0], [0.62, 0.07, 1.5], [0, 0, 0]).box(trim, [px, y + 0.62, -0.86], [0.62, 0.06, 0.62], [-0.8, 0, 0])
  } else if (kind < 0.8) { // washing day
    const x1 = px - 0.9, x2 = px + 1.2
    for (const x of [x1, x2]) f.as('plain').box('#e8e0d2', [x, y + 0.9, 0.5], [0.06, 1.8, 0.06]).box('#e8e0d2', [x, y + 1.75, 0.5], [0.05, 0.05, 0.9])
    for (const z of [0.12, 0.88]) { f.box('#fff', [(x1 + x2) / 2, y + 1.77, z], [x2 - x1, 0.015, 0.015]); for (let i = 0; i < 4; i++) hang(b, x1 + 0.3 + i * 0.5, y + 1.765, z, pick(['#fffaf0', '#d3ab5e', '#bb6a57', '#8fb0ba', '#e2c0b0', '#8fb58a'], r()), r()) }
  } else { // sun panels
    for (let i = 0; i < 3; i++) s.as('glass').box('#2f4a78', [px + 0.1, y + 0.42, -d / 2 + 0.95 + i * 1.15], [1.6, 0.05, 0.95], [0.5, 0, 0]).as('plain').box(WHITE, [px + 0.1, y + 0.38, -d / 2 + 0.95 + i * 1.15], [1.68, 0.04, 1.02], [0.5, 0, 0])
  }
}

export type HouseLook = { wall: string; roof: string; trim: string; w: number; d: number; floors: number; flat: boolean; boards: boolean }
export type Pot = (x: number, y: number, z: number, size: number, kind: 'bush' | 'tree' | 'flowers' | 'ivy', start: number) => void
/** One house. `pot` marks a place where something will grow, measured from the house's own middle. */
/** Says where along the front the door is, unless it is a shop. */
export function house(b: Builder, m: Matrix4, o: HouseLook, r: () => number, pot: Pot): number | null {
  const { w, d, floors, wall, trim } = o, { big: s, small: f } = b.at(m, r() * 40), H = floors * 2.35 + 0.3, skin = o.boards ? 'wood' as const : 'plaster' as const
  const stone = pick(['#d9c3a0', '#cdb79a', '#e3cfae'], r()), ivy = r() < 0.55 ? (r() < 0.5 ? 1 : -1) : 0, shopping = r() < 0.38, tone = r()
  s.as(skin).box(wall, [0, H / 2 - 1, 0], [w, H + 2, d])
  s.as('stone').box(stone, [0, -0.4, 0], [w + 0.14, 1.7, d + 0.14]).as('plain')
  // a line of moulding between floors, and dressed corners on the smarter houses
  if (floors > 1 && !o.boards) s.box('#f3e6cd', [0, 2.62, 0], [w + 0.12, 0.13, d + 0.12])
  if (tone < 0.35 && !o.boards) for (const x of [-1, 1]) for (const z of [-1, 1]) for (let i = 0; i < (H - 1.05) / 0.52; i++) { const wide = i % 2 ? 0.34 : 0.22, deep = i % 2 ? 0.22 : 0.34; f.box(i % 3 ? '#efdfc2' : '#e4d0ae', [x * (w / 2 - wide / 2 + 0.04), 0.72 + i * 0.52, z * (d / 2 - deep / 2 + 0.04)], [wide, 0.46, deep]) }
  if (o.boards) for (const x of [-1, 1]) for (const z of [-1, 1]) s.box(WHITE, [x * (w / 2), H / 2, z * (d / 2)], [0.18, H, 0.18])

  const shut = (): Shutter => { const k = r(); return k < 0.62 ? 'open' : k < 0.82 ? 'ajar' : k < 0.93 ? 'shut' : 'none' }
  const three = w > 4.9, cols = three ? [-w / 2 + 0.95, 0, w / 2 - 0.95] : [-w / 2 + 1.1, w / 2 - 1.1], ww = three ? 0.62 : 0.78
  // the street side
  b.wall(0, d / 2)
  const dx = three ? 0 : cols[r() < 0.5 ? 0 : 1]
  if (shopping) shop(b, w, trim, r)
  else {
    door(b, dx, trim, r)
    for (const x of cols) if (Math.abs(x - dx) > 0.9 || (!three && x !== dx)) { pane(b, x, 1.55, ww, 1.25, trim, three ? 'none' : shut()); f.box('#b5835a', [x, 0.86, 0.2], [ww + 0.2, 0.2, 0.26]); pot(x, 0.95, d / 2 + 0.2, 0.36, 'flowers', 0.35 + r() * 0.3) }
    if (r() < 0.3) awning(b, dx, 2.85, 1.7, 0.75, trim)
  }
  const wide = r() < 0.3 && three // one long balcony instead of small ones
  for (let k = 1; k < floors; k++) {
    const fy = k * 2.35 + 0.3
    if (wide && k === 1) { for (const x of cols) if (x) pane(b, x, fy + 1.15, ww, 1.25, trim, 'none'); balcony(b, 0, fy, w - 0.5, 0.78, trim, 'none'); for (const x of [-w / 2 + 0.6, w / 2 - 0.6]) pot(x, fy + 0.12, d / 2 + 0.5, 0.36, 'bush', 0.35 + r() * 0.3); continue }
    for (const [i, x] of cols.entries()) {
      if (r() < 0.34 && (!three || i === 1)) { balcony(b, x, fy, 1.5, 0.66, trim, three ? 'none' : 'open'); if (r() < 0.6) pot(x + 0.45, fy + 0.12, d / 2 + 0.36, 0.3, 'flowers', 0.35 + r() * 0.3); if (r() < 0.35) awning(b, x, fy + 2.32, 1.5, 0.6, pick([trim, '#c89c56', '#7fa85a'], r())) }
      else { pane(b, x, fy + 1.15, ww, 1.25, trim, three ? (r() < 0.3 ? 'shut' : 'none') : shut()); f.as('plain').box('#b5835a', [x, fy + 0.42, 0.2], [ww + 0.24, 0.2, 0.26]); pot(x, fy + 0.5, d / 2 + 0.21, 0.38, 'flowers', 0.35 + r() * 0.3) }
    }
  }
  // the back, and a smaller window or two up the sides
  b.wall(Math.PI, d / 2)
  for (let k = 0; k < floors; k++) for (const x of [-w / 2 + 1.1, w / 2 - 1.1]) pane(b, x, k * 2.35 + 1.5, 0.74, 1.15, trim, shut())
  if (r() < 0.4) { // a lean-to shed against the back wall
    const x = (r() < 0.5 ? -1 : 1) * (w / 2 - 1.15)
    s.as('wood').box('#b99a72', [x, 0.7, 0.42], [1.7, 2, 0.84]).as('tile').box(o.roof, [x, 1.86, 0.5], [2, 0.09, 1.2], [0.42, 0, 0]).as('plain')
    f.as('wood').box('#8f7352', [x + 0.3, 0.72, 0.86], [0.66, 1.4, 0.05]).as('plain').box(IRON, [x + 0.08, 0.75, 0.9], [0.04, 0.12, 0.03]).box('#7d6448', [x, 2.12, 0.05], [2, 0.08, 0.08])
    for (let i = 0; i < 9; i++) f.tube(i % 3 ? '#a98660' : '#c4a47c', [x - 0.68 + (i % 3) * 0.16 + (i > 5 ? 0 : 0.04), 0.1 + Math.floor(i / 3) * 0.13, 0.98], 0.075, 0.3, 0.075, 7, [Math.PI / 2, 0, 0])
  }
  for (const side of [1, -1]) {
    b.wall(side * Math.PI / 2, w / 2)
    const pipe = d / 2 - 0.22
    f.as('plain').tube(o.boards ? WHITE : LEAD, [pipe, H / 2, 0.1], 0.055, H, 0.055, 6); for (let y = 0.8; y < H; y += 1.5) f.box(LEAD, [pipe, y, 0.07], [0.18, 0.06, 0.14])
    if (side === ivy) continue
    for (let k = 0; k < floors; k++) if (r() < 0.7) pane(b, -0.35, k * 2.35 + 1.62, 0.62, 0.95, trim, r() < 0.4 ? 'open' : 'none')
    if (r() < 0.4) { const y = 2.35 * Math.max(1, floors - 1) + 0.2; f.box('#ece7dc', [1.05, y, 0.24], [0.86, 0.56, 0.34]).box('#cfcabf', [1.05, y - 0.32, 0.2], [0.7, 0.05, 0.3]).tube('#b9b6ac', [0.95, y, 0.42], 0.21, 0.03, 0.21, 12, [Math.PI / 2, 0, 0]).tube('#7b7d78', [0.95, y, 0.435], 0.05, 0.04, 0.05, 6, [Math.PI / 2, 0, 0]) }
  }
  b.front()

  if (o.flat) {
    s.as('brick').box('#d79a72', [0, H + 0.02, 0], [w, 0.1, d]).as('plain')
    s.box('#efe2cb', [0, H - 0.08, d / 2 + 0.05], [w + 0.3, 0.16, 0.2]).box('#efe2cb', [0, H - 0.08, -d / 2 - 0.05], [w + 0.3, 0.16, 0.2]); for (const k of [-1, 1]) s.box('#efe2cb', [k * (w / 2 + 0.05), H - 0.08, 0], [0.2, 0.16, d + 0.1])
    for (let i = 0, n = Math.round(w / 0.42); i <= n; i++) f.box('#e4d3b4', [-w / 2 + (w * i) / n, H - 0.24, d / 2 + 0.07], [0.13, 0.17, 0.14])
    s.as(skin)
    for (const [x, z, sx, sz] of [[0, d / 2 - 0.09, w, 0.18], [0, -d / 2 + 0.09, w, 0.18], [w / 2 - 0.09, 0, 0.18, d], [-w / 2 + 0.09, 0, 0.18, d]]) s.box(wall, [x, H + 0.32, z], [sx, 0.66, sz])
    s.as('plain')
    for (const [x, z, sx, sz] of [[0, d / 2 - 0.09, w + 0.1, 0.3], [0, -d / 2 + 0.09, w + 0.1, 0.3], [w / 2 - 0.09, 0, 0.3, d + 0.1], [-w / 2 + 0.09, 0, 0.3, d + 0.1]]) s.box('#f3e6cd', [x, H + 0.69, z], [sx, 0.09, sz])
    terrace(b, H + 0.07, w, d, wall, trim, r)
    for (let i = 0; i < 5; i++) { const a = r(), px = (r() - 0.5) * (w - 1.1), pz = (i % 2 ? 1 : -1) * (d / 2 - 0.5); f.tube(CLAY, [px, H + 0.24, pz], 0.2, 0.36, 0.28, 9); pot(px, H + 0.36, pz, 0.42 + a * 0.3, i === 0 ? 'tree' : a < 0.4 ? 'flowers' : 'bush', 0.45 + r() * 0.3) }
  } else {
    const kind = r(), rise = o.boards ? 2.3 : 1.25 + r() * 0.4
    if (kind < 0.36 || o.boards) { // the pointed end looks at the street
      const turn = new Matrix4().makeRotationY(Math.PI / 2)
      s.base.multiply(turn); f.base.multiply(turn)
      tiled(b, H, d, w, rise, o.roof, wall, skin, false)
      b.wall(0, d / 2)
      if (o.boards) pane(b, 0, H + 0.85, 0.7, 0.9, trim, 'none')
      else { s.as('plain').tube(WHITE, [0, H + 0.62, 0.03], 0.36, 0.1, 0.36, 14, [Math.PI / 2, 0, 0]).as('glass').tube('#5fa8bd', [0, H + 0.62, 0.06], 0.26, 0.08, 0.26, 14, [Math.PI / 2, 0, 0]).as('plain'); f.box(WHITE, [0, H + 0.62, 0.11], [0.04, 0.52, 0.03]).box(WHITE, [0, H + 0.62, 0.11], [0.52, 0.04, 0.03]) }
      b.front()
    } else {
      tiled(b, H, w, d, rise, o.roof, wall, skin, kind > 0.68)
      const g = d / 2 + 0.47
      for (const k of [-1, 1]) f.as('plain').tube(LEAD, [0, H + (kind > 0.68 ? 0.1 : -0.2), k * g], 0.075, w + 0.6, 0.075, 6, [0, 0, Math.PI / 2])
      if (floors > 1 && kind < 0.68 && r() < 0.5) { // a dormer looking over the street
        const y = H + 0.42, z = d / 2 - 0.62
        s.as(skin).box(wall, [0, y + 0.3, z - 0.35], [1.15, 1.1, 1.3]).as('tile').roof(o.roof, [0, y + 0.84, z - 0.4], 1.6, 0.5, 1.75, [0, Math.PI / 2, 0]).as('plain')
        b.wall(0, z + 0.3); pane(b, 0, y + 0.38, 0.6, 0.66, trim, 'none'); b.front()
      }
    }
    if (r() < 0.75) chimney(b, (r() < 0.5 ? 1 : -1) * w * 0.27, H + 0.35, -d * 0.18, rise + 0.45, wall)
    else f.as('plain').tube('#e6e2d8', [w * 0.28, H + rise * 0.7, -d * 0.2], 0.36, 0.1, 0.4, 14, [1.1, 0.5, 0]).box(LEAD, [w * 0.28, H + rise * 0.4, -d * 0.28], [0.05, 0.8, 0.05])
  }
  if (ivy) for (let i = 0; i < 8; i++) pot(ivy * (w / 2 + 0.05), 0.1 + (i / 8) * H * 0.88, (i / 8) * 1.4 - 1.5 + r() * 1.1, 0.34 + r() * 0.24, 'ivy', 0.4 + i * 0.04)
  return shopping ? null : dx
}

// ---- Towers ----
type TowerLook = { x: number; z: number; r: number; floors: number; n: number }
type Paint = { wall: string; trim: string; ledge: string; glass: [string, string] }
/** Apartments with a balcony for everyone, the kind that stands behind every beach. */
export function flats(b: Builder, m: Matrix4, t: TowerLook, c: Paint, r: () => number, pot: Pot) {
  const { big: s, small: f } = b.at(m, t.n * 13), W = t.r * 1.7, D = t.r * 1.25, H = t.floors * 2.5, blind = pick(['#c89c56', '#b4604d', '#7a967e', '#64899a'], r()), bay = W * 0.42
  s.as('plaster').box(c.wall, [0, H / 2 - 1, 0], [W, H + 2, D]).as('stone').box('#d9c3a0', [0, 0.1, 0], [W + 0.2, 2.2, D + 0.2]).as('plain')
  s.box('#f1e4cb', [0, H + 0.08, 0], [W + 0.5, 0.26, D + 0.5]).box('#e2d1b2', [0, H - 0.12, 0], [W + 0.26, 0.16, D + 0.26])
  s.as('brick').box('#d3a07c', [0, H + 0.23, 0], [W + 0.1, 0.06, D + 0.1]).as('plain')
  for (const k of [-1, 1]) { s.box(c.wall, [0, H + 0.55, k * (D / 2 + 0.1)], [W + 0.4, 0.7, 0.16]).box(c.wall, [k * (W / 2 + 0.1), H + 0.55, 0], [0.16, 0.7, D + 0.1]) }
  // the lift house, tanks and aerials
  s.as('plaster').box(c.wall, [W * 0.18, H + 1.3, -D * 0.1], [W * 0.32, 2.4, D * 0.42]).as('plain').box(c.trim, [W * 0.18, H + 2.56, -D * 0.1], [W * 0.37, 0.16, D * 0.5])
  s.tube('#e6e0d2', [-W * 0.24, H + 1.1, -D * 0.18], 0.62, 1.3, 0.62, 14).cone('#cfc8b8', [-W * 0.24, H + 1.9, -D * 0.18], 0.7, 0.34, 14)
  for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) f.box(IRON, [-W * 0.24 + u * 0.4, H + 0.35, -D * 0.18 + v * 0.4], [0.07, 0.4, 0.07])
  for (const x of [0.08, 0.27]) { f.box(IRON, [W * x, H + 3.6, -D * 0.1], [0.05, 2, 0.05]); for (let i = 0; i < 4; i++) f.box(IRON, [W * x, H + 3.8 + i * 0.2, -D * 0.1], [0.9 - i * 0.16, 0.03, 0.03]) }
  for (const [turn, side] of [[0, 1], [Math.PI, -1]] as const) {
    b.wall(turn, D / 2)
    for (let k = 0; k < t.floors; k++) {
      const fy = k * 2.5
      if (!k && side > 0) { // the way in, under a canopy, with a shop on either side
        s.as('glass').box('#5fa8bd', [0, 1.2, 0.12], [1.5, 2.1, 0.06]).as('plain').box(c.trim, [0, 2.4, 0.6], [2.2, 0.16, 1.3]).box(WHITE, [0, 1.2, 0.16], [0.08, 2.1, 0.06])
        for (const x of [-1, 1]) { s.box(WHITE, [x * 0.82, 1.2, 0.15], [0.12, 2.2, 0.14]); f.tube(WHITE, [x * 0.95, 1.2, 1.1], 0.06, 2.3, 0.06, 8) }
        for (const x of [-1, 1]) { s.as('glass').box('#5fa8bd', [x * W * 0.31, 1.25, 0.12], [W * 0.28, 1.6, 0.06]).as('plain').box(c.trim, [x * W * 0.31, 2.25, 0.15], [W * 0.31, 0.36, 0.14]).box(WHITE, [x * W * 0.31, 0.42, 0.14], [W * 0.31, 0.12, 0.14]); awning(b, x * W * 0.31, 2.55, W * 0.31, 0.8, blind) }
        continue
      }
      for (const x of [-W * 0.27, W * 0.27]) {
        // a dark recess with a sliding door, a slab, and a parapet or a railing in front
        s.box(darker(c.wall, 0.62), [x, fy + 1.32, 0.01], [bay - 0.1, 2.05, 0.06]).as('glass').box('#5fa8bd', [x - bay * 0.12, fy + 1.2, 0.05], [bay * 0.6, 1.8, 0.06]).as('plain')
        f.box(WHITE, [x - bay * 0.12, fy + 1.2, 0.09], [0.06, 1.8, 0.05]).box(WHITE, [x - bay * 0.12, fy + 2.12, 0.09], [bay * 0.62, 0.07, 0.05]); for (const q of [-1, 1]) f.box(WHITE, [x - bay * 0.12 + q * bay * 0.3, fy + 1.2, 0.09], [0.06, 1.8, 0.05])
        s.box('#f3e8d3', [x, fy + 0.2, 0.55], [bay, 0.18, 1.12])
        for (const q of [-1, 1]) s.box(c.wall, [x + q * (bay / 2 - 0.04), fy + 1.35, 0.5], [0.1, 2.3, 1])
        if (t.n % 2) s.box(c.trim, [x, fy + 0.72, 1.06], [bay, 0.72, 0.09]).box('#f3e8d3', [x, fy + 1.12, 1.06], [bay + 0.06, 0.07, 0.16])
        else railing(b, x, fy + 0.29, bay - 0.1, 1.04, 0.7, '#f3efe4')
        const u = r()
        if (u < 0.34) awning(b, x, fy + 2.5, bay - 0.22, 1.12, blind)
        else if (u < 0.6) { const n = 3; for (let i = 0; i < n; i++) f.box(pick(['#fffaf0', '#d3ab5e', '#bb6a57', '#8fb0ba', '#e2c0b0'], r()), [x - bay * 0.28 + i * bay * 0.26, fy + 1.72, 0.92], [bay * 0.2, 0.66, 0.02]); f.box(WHITE, [x, fy + 2.06, 0.92], [bay - 0.2, 0.02, 0.02]) }
        else if (u < 0.8) { f.box(blind, [x + bay * 0.22, fy + 0.62, 0.6], [0.4, 0.05, 0.4]).box(blind, [x + bay * 0.22, fy + 0.86, 0.42], [0.4, 0.5, 0.05]); f.box('#ece7dc', [x + bay * 0.3, fy + 2, 0.24], [0.7, 0.42, 0.3]) }
        if (r() < 0.72) pot(x + (r() - 0.5) * bay * 0.7, fy + 0.34, side * (D / 2 + 0.82), 0.32 + r() * 0.2, r() < 0.45 ? 'flowers' : 'bush', 0.4 + k * 0.025 + r() * 0.1)
      }
      pane(b, 0, fy + 1.5, W * 0.1, 0.95, c.trim, 'none')
    }
  }
  for (const turn of [Math.PI / 2, -Math.PI / 2]) {
    b.wall(turn, W / 2)
    for (let k = 0; k < t.floors; k++) for (const x of [-D * 0.24, D * 0.24]) { pane(b, x, k * 2.5 + 1.5, 0.72, 1.05, c.trim, 'none'); if (r() < 0.45) s.as('louvre').box('#f3e8d3', [x, k * 2.5 + 1.78, 0.07], [0.72, 0.5, 0.05]).as('plain') }
    f.tube(LEAD, [0, H / 2, 0.08], 0.06, H, 0.06, 6)
  }
  b.front()
  for (let i = 0; i < 6; i++) pot((r() - 0.5) * W * 0.8, H + 0.25, (r() < 0.5 ? -1 : 1) * D * 0.34, 0.55 + r() * 0.45, i < 3 ? 'tree' : 'bush', 0.6 + r() * 0.15)
}
/** Round glass towers, a planted ledge around every floor. */
export function round(b: Builder, m: Matrix4, t: TowerLook, c: Paint, r: () => number, pot: Pot) {
  const { big: s, small: f } = b.at(m, t.n * 13), slim = 0.38 / t.floors
  for (let k = 0; k < t.floors; k++) {
    const R1 = t.r * (1 - k * slim), a = k * 0.5, ox = Math.cos(a) * 0.45, oz = Math.sin(a) * 0.45, fy = k * 2.5, gx = ox * 0.5, gz = oz * 0.5, G = R1 * 0.72, n = 16
    s.tube(c.ledge, [ox, fy + 0.05 - (k ? 0 : 1), oz], R1 * (k ? 0.95 : 1), k ? 0.42 : 2.4, R1, 26)
    s.tube(darker(c.ledge, 0.88), [ox, fy + 0.29, oz], R1 * 0.93, 0.08, R1 * 0.93, 26) // soil behind the lip
    s.as('glass').tube(c.glass[k % 2 ? 0 : 1], [gx, fy + 1.4, gz], G, 2.4, G, n).as('plain')
    s.tube(darker(c.wall, 0.95), [gx, fy + 0.5, gz], G + 0.05, 0.6, G + 0.05, n).tube(WHITE, [gx, fy + 2.36, gz], G + 0.12, 0.2, G + 0.12, n)
    for (let i = 0; i < n; i++) {
      const q = (i / n) * 6.283, x = Math.cos(q), z = Math.sin(q)
      ;(i % 2 ? f : s).box(WHITE, [gx + x * (G + 0.02), fy + 1.4, gz + z * (G + 0.02)], [0.1, 2.2, 0.1], [0, -q, 0])
      const v = q + 3.1416 / n, vx = Math.cos(v), vz = Math.sin(v), C = G * Math.cos(3.1416 / n)
      f.box(WHITE, [gx + vx * (C + 0.02), fy + 1.72, gz + vz * (C + 0.02)], [0.05, 0.05, G * 0.38], [0, -v, 0])
      if ((i * 7 + k * 3 + t.n) % 5 === 0) f.as('louvre').box('#f3e2b8', [gx + vx * (C + 0.03), fy + 1.98, gz + vz * (C + 0.03)], [0.04, 0.5, G * 0.36], [0, -v, 0]).as('plain')
    }
    if (k) { // a slim rail at the edge
      const E = R1 - 0.09, p = 22
      f.ring(WHITE, [ox, fy + 1.02, oz], E, 0.03, [Math.PI / 2, 0, 0], 4, 26).ring(WHITE, [ox, fy + 0.66, oz], E, 0.018, [Math.PI / 2, 0, 0], 3, 26)
      for (let i = 0; i < p; i++) { const q = (i / p) * 6.283; f.box(WHITE, [ox + Math.cos(q) * E, fy + 0.64, oz + Math.sin(q) * E], [0.04, 0.78, 0.04], [0, -q, 0]) }
    } else { // the way in
      s.box(c.trim, [0, 2.3, t.r * 0.86], [2.6, 0.18, 1.7]).as('glass').box('#5fa8bd', [0, 1.35, t.r * 0.74], [1.7, 1.9, 0.1]).as('plain')
      for (const x of [-1, 1]) f.box(WHITE, [x * 1.1, 1.35, t.r * 0.86 + 0.7], [0.1, 2, 0.1])
    }
    for (let i = 0; i < 11; i++) { const q = (i / 11) * 6.283 + r() * 0.3, e = R1 * 0.86; pot(ox + Math.cos(q) * e, fy + 0.3, oz + Math.sin(q) * e, 0.42 + r() * 0.36, i % 4 === 0 ? 'tree' : i % 3 === 0 ? 'flowers' : 'bush', 0.45 + k * 0.035 + r() * 0.08) }
  }
  const top = t.floors * 2.5, R1 = t.r * (1 - t.floors * slim)
  s.tube(c.ledge, [0, top + 0.05, 0], R1, 0.42, R1, 26).tube(c.wall, [0, top + 1.1, 0], R1 * 0.34, 1.9, R1 * 0.34, 14).tube(c.trim, [0, top + 2.12, 0], R1 * 0.42, 0.16, R1 * 0.42, 14)
  f.ring(WHITE, [0, top + 1, 0], R1 - 0.1, 0.03, [Math.PI / 2, 0, 0], 4, 26).tube(IRON, [0, top + 3.1, 0], 0.03, 2, 0.02, 5)
  for (let i = 0; i < 16; i++) { const q = (i / 16) * 6.283; f.box(WHITE, [Math.cos(q) * (R1 - 0.1), top + 0.62, Math.sin(q) * (R1 - 0.1)], [0.04, 0.78, 0.04], [0, -q, 0]) }
  for (let i = 0; i < 7; i++) { const q = r() * 6.283, e = (0.5 + r() * 0.32) * R1; pot(Math.cos(q) * e, top + 0.2, Math.sin(q) * e, 0.6 + r() * 0.45, i < 4 ? 'tree' : 'bush', 0.7) }
}
/** A hill of terraces, each one a garden. */
export function steps(b: Builder, m: Matrix4, t: TowerLook, c: Paint, r: () => number, pot: Pot) {
  const { big: s, small: f } = b.at(m, t.n * 13), tiers = Math.max(3, Math.ceil(t.floors / 2))
  for (let k = 0; k < tiers; k++) {
    const w = t.r * 1.75 * (1 - (k / tiers) * 0.62), fy = k * 4, dx = Math.sin(k * 1.3 + t.n) * t.r * 0.1, n = w > 4.6 ? 3 : 2, gap = w / n
    s.as('plaster').box(c.wall, [dx, fy + (k ? 2 : 1), 0], [w, k ? 4 : 6, w]).as('plain')
    if (!k) s.as('stone').box('#d9c3a0', [dx, 0, 0], [w + 0.16, 1.6, w + 0.16]).as('plain')
    s.box(c.ledge, [dx, fy + 4.05, 0], [w + 0.5, 0.3, w + 0.5]).box(darker(c.ledge, 0.9), [dx, fy + 3.82, 0], [w + 0.24, 0.16, w + 0.24])
    f.box(c.ledge, [dx, fy + 2.02, 0], [w + 0.1, 0.12, w + 0.1])
    for (let q = 0; q < 4; q++) {
      const turn = (q * Math.PI) / 2, off = q === 0 ? dx : q === 2 ? -dx : 0, out = w / 2 + (q === 1 ? dx : q === 3 ? -dx : 0)
      b.wall(turn, out)
      for (let i = 0; i < n; i++) for (const up of [0, 1]) {
        const x = off + (i - (n - 1) / 2) * gap
        if (!k && !up && q === 0 && Math.abs(x - off) < gap * 0.6) { if (n === 3 || i === 0) door(b, off, c.trim, r); continue }
        if (up && (i + q + k) % 3 === 0 && gap > 1.7) balcony(b, x, fy + 2.05, Math.min(1.5, gap - 0.15), 0.6, c.trim, 'none')
        else pane(b, x, fy + (up ? 3.02 : 1.25), Math.min(0.8, gap * 0.45), up ? 1.1 : 1.25, c.trim, gap > 2 ? 'open' : 'none')
      }
      // a rail around each garden
      { const e = w + 0.4; f.box(IRON, [off, fy + 4.98, 0.18], [e, 0.05, 0.05]).box(IRON, [off, fy + 4.6, 0.18], [e, 0.03, 0.03]); for (let i = 0, p = Math.round(e / 0.5); i < p; i++) f.box(IRON, [off - e / 2 + (e * i) / p, fy + 4.58, 0.18], [0.04, 0.8, 0.04]) }
    }
    b.front()
    for (let i = 0; i < 12; i++) { const a = (i / 12) * 6.283 + r() * 0.3, q = (w / 2 - 0.25) / Math.max(Math.abs(Math.cos(a)), Math.abs(Math.sin(a))); pot(dx + Math.cos(a) * q, fy + 4.2, Math.sin(a) * q, 0.46 + r() * 0.4, i % 4 === 0 ? 'tree' : i % 3 === 0 ? 'flowers' : 'bush', 0.42 + k * 0.05 + r() * 0.08) }
    if (k === tiers - 1) { // shade on the very top
      s.as('wood'); for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) s.box('#b98a5e', [dx + u * w * 0.24, fy + 5.2, v * w * 0.24], [0.14, 2.1, 0.14])
      for (let i = 0; i < 7; i++) s.box('#b98a5e', [dx, fy + 6.28, (i / 6 - 0.5) * w * 0.6], [w * 0.62, 0.12, 0.1]); s.as('plain')
    }
  }
}
