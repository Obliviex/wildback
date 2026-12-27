// Things far away are only a few pixels tall, so they are drawn from a plainer copy of their shape, and so are all shadows.
// Nothing looks different, but the graphics chip has a fraction of the work.
import { BufferAttribute, BufferGeometry, InstancedBufferAttribute, InstancedMesh, Vector3, type Camera, type Object3D } from 'three'

const loose = (g: BufferGeometry) => { const own = Object.keys(g.attributes).filter((k) => !(g.attributes[k] as InstancedBufferAttribute).isInstancedBufferAttribute); return { own, n: g.index ? g.index.count : g.attributes.position.count, at: (i: number) => (g.index ? g.index.getX(i) : i) } }
/** Puts the chosen corners in one list, behind the full shape; `place` may move them. */
function join(g: BufferGeometry, corners: number[], place: (from: number, k: number, out: Vector3) => void) {
  const { own, n, at } = loose(g), out = new BufferGeometry(), count = g.attributes.position.count, v = new Vector3(), same = new Map<number, number>(), extra: number[] = [], index: number[] = [], spots: number[] = []
  for (let i = 0; i < n; i++) index.push(at(i))
  corners.forEach((from, k) => {
    place(from, k, v)
    let to = same.get(from)
    if (to === undefined) { to = count + extra.length; same.set(from, to); extra.push(from); spots.push(v.x, v.y, v.z) }
    index.push(to)
  })
  for (const name of own) {
    const a = g.attributes[name] as BufferAttribute, w = a.itemSize, Kind = a.array.constructor as new (n: number) => Float32Array, all = new Kind((count + extra.length) * w)
    all.set(a.array as Float32Array)
    extra.forEach((from, i) => { for (let c = 0; c < w; c++) all[(count + i) * w + c] = name === 'position' ? spots[i * 3 + c] : a.array[from * w + c] })
    out.setAttribute(name, new BufferAttribute(all, w, a.normalized))
  }
  out.setIndex(index)
  return { shape: out, full: n, plain: corners.length }
}
/** Solid things: corners that nearly touch become one, and the slivers in between disappear. */
export function plainer(g: BufferGeometry, step = 0.085) {
  if (!g.boundingSphere) g.computeBoundingSphere()
  const { n, at } = loose(g), p = g.attributes.position, size = g.boundingSphere!.radius * step, cells = new Map<number, { x: number; y: number; z: number; n: number }>(), of: { x: number; y: number; z: number; n: number }[] = []
  for (let i = 0; i < p.count; i++) {
    const key = ((Math.round(p.getX(i) / size) + 512) * 1024 + Math.round(p.getY(i) / size) + 512) * 1024 + Math.round(p.getZ(i) / size) + 512
    let c = cells.get(key)
    if (!c) cells.set(key, (c = { x: 0, y: 0, z: 0, n: 0 }))
    c.x += p.getX(i); c.y += p.getY(i); c.z += p.getZ(i); c.n++; of.push(c)
  }
  const corners: number[] = []
  for (let i = 0; i + 2 < n; i += 3) { const a = at(i), b = at(i + 1), c = at(i + 2); if (of[a] !== of[b] && of[b] !== of[c] && of[a] !== of[c]) corners.push(a, b, c) }
  return join(g, corners, (from, _k, v) => { const c = of[from]; v.set(c.x / c.n, c.y / c.n, c.z / c.n) })
}
/** Loose leaves and blades: one in `every`, made wider so the plant stays as full. */
export function sparser(g: BufferGeometry, every: number, wide: number) {
  const { n, at } = loose(g), p = g.attributes.position, ids = new Map<number, number>(), up: number[] = [], root = (i: number): number => { while (up[i] !== i) i = up[i] = up[up[i]]; return i }
  const spot = Array.from({ length: p.count }, (_, i) => { const k = ((Math.round(p.getX(i) * 8192) + 65536) * 131072 + Math.round(p.getY(i) * 8192) + 65536) * 131072 + Math.round(p.getZ(i) * 8192) + 65536; let t = ids.get(k); if (t === undefined) { t = up.length; ids.set(k, t); up.push(t) } return t })
  for (let i = 0; i + 2 < n; i += 3) { const a = root(spot[at(i)]); up[root(spot[at(i + 1)])] = a; up[root(spot[at(i + 2)])] = a }
  const order = new Map<number, number>(), middle = new Map<number, Vector3>(), many = new Map<number, number>(), corners: number[] = []
  for (let i = 0; i < p.count; i++) { const r = root(spot[i]), m = middle.get(r) ?? new Vector3(); m.x += p.getX(i); m.y += p.getY(i); m.z += p.getZ(i); middle.set(r, m); many.set(r, (many.get(r) ?? 0) + 1); if (!order.has(r)) order.set(r, order.size) }
  for (const [r, m] of middle) m.divideScalar(many.get(r)!)
  for (let i = 0; i + 2 < n; i += 3) if (order.get(root(spot[at(i)]))! % every === 0) corners.push(at(i), at(i + 1), at(i + 2))
  return join(g, corners, (from, _k, v) => { const m = middle.get(root(spot[from]))!; v.set(m.x + (p.getX(from) - m.x) * wide, p.getY(from), m.z + (p.getZ(from) - m.z) * wide) })
}

type Pair = { from: InstancedMesh; near: InstancedMesh; far: InstancedMesh; names: string[]; radius: number; limit: number; fixed: boolean; seen: number; count: number; eye: Vector3; zoom: number }
const pairs: Pair[] = []
/** The original mesh keeps the list of what stands where, and two others draw it: one for what is near, one for the rest.
    `limit` is a distance, or how many times its own size away something may be when `fixed` is off. */
export function detail(from: InstancedMesh, made: ReturnType<typeof join>, limit: number, fixed = false) {
  if (made.plain > made.full * 0.75) return
  const g = from.geometry, names = Object.keys(g.attributes).filter((k) => (g.attributes[k] as InstancedBufferAttribute).isInstancedBufferAttribute), many = from.instanceMatrix.count
  if (!g.boundingSphere) g.computeBoundingSphere()
  const copy = (plain: boolean) => {
    const shape = new BufferGeometry()
    for (const k of Object.keys(made.shape.attributes)) shape.setAttribute(k, made.shape.attributes[k])
    for (const k of names) { const a = g.attributes[k] as InstancedBufferAttribute; shape.setAttribute(k, new InstancedBufferAttribute(new Float32Array(many * a.itemSize), a.itemSize)) }
    shape.setIndex(made.shape.index); shape.boundingSphere = g.boundingSphere
    const m = new InstancedMesh(shape, from.material, many), simple = () => shape.setDrawRange(made.full, made.plain), full = () => shape.setDrawRange(0, made.full)
    if (from.instanceColor) m.instanceColor = new InstancedBufferAttribute(new Float32Array(many * 3), 3)
    m.count = 0; m.frustumCulled = false; m.castShadow = from.castShadow; m.receiveShadow = from.receiveShadow; m.customDepthMaterial = from.customDepthMaterial; m.renderOrder = from.renderOrder
    if (plain) simple(); else { full(); m.onBeforeShadow = simple; m.onAfterShadow = full }
    from.add(m)
    return m
  }
  from.layers.disableAll() // it is never drawn itself
  pairs.push({ from, near: copy(false), far: copy(true), names, radius: g.boundingSphere!.radius, limit, fixed, seen: -1, count: -1, eye: new Vector3(1e9, 0, 0), zoom: 1 })
}
/** Everything solid under `on` with a shape worth simplifying. */
export function detailAll(on: Object3D, limit = 34) {
  const found: InstancedMesh[] = []
  on.traverse((o) => { const m = o as InstancedMesh; if (m.isInstancedMesh && (m.geometry.index?.count ?? m.geometry.attributes.position.count) > 900) found.push(m) })
  for (const m of found) detail(m, plainer(m.geometry), limit)
}
export const forget = () => { pairs.length = 0 }
/** Called before every picture. Lists that have not changed are left alone. `zoom` is how many times closer things look than they are. */
export function sortByDistance(camera: Camera, zoom = 1) {
  const e = camera.position
  for (const t of pairs) {
    const { from, near, far } = t, version = from.instanceMatrix.version, n = from.visible ? from.count : 0
    if (!n) { near.count = far.count = 0; near.visible = far.visible = false; t.seen = -1; continue }
    if (version === t.seen && n === t.count && t.zoom === zoom && t.eye.distanceToSquared(e) < 1) continue
    t.seen = version; t.count = n; t.zoom = zoom; t.eye.copy(e)
    const m = from.instanceMatrix.array, c = from.instanceColor?.array, to = [near, far], used = [0, 0]
    for (let i = 0; i < n; i++) {
      const k = i * 16, sx = Math.hypot(m[k], m[k + 1], m[k + 2]), sy = Math.hypot(m[k + 4], m[k + 5], m[k + 6]), d = Math.hypot(m[k + 12] - e.x, m[k + 13] - e.y, m[k + 14] - e.z)
      const w = d / zoom > (t.fixed ? t.limit : t.limit * t.radius * Math.max(sx, sy)) ? 1 : 0, o = to[w], j = used[w]++
      for (let q = 0; q < 16; q++) o.instanceMatrix.array[j * 16 + q] = m[k + q]
      if (c) for (let q = 0; q < 3; q++) o.instanceColor!.array[j * 3 + q] = c[i * 3 + q]
      for (const name of t.names) { const a = from.geometry.attributes[name] as InstancedBufferAttribute, b = o.geometry.attributes[name] as InstancedBufferAttribute, s = a.itemSize; for (let q = 0; q < s; q++) b.array[j * s + q] = a.array[i * s + q] }
    }
    to.forEach((o, w) => {
      const u = used[w]
      o.count = u; o.visible = u > 0
      if (!u) return
      const send = (a: InstancedBufferAttribute) => { a.clearUpdateRanges(); a.addUpdateRange(0, u * a.itemSize); a.needsUpdate = true }
      send(o.instanceMatrix); if (o.instanceColor) send(o.instanceColor)
      for (const name of t.names) send(o.geometry.attributes[name] as InstancedBufferAttribute)
    })
  }
}
