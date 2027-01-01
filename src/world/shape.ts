// A small modelling kit: coloured parts are added one by one and joined into a single mesh.
import { BoxGeometry, BufferAttribute, BufferGeometry, Color, ConeGeometry, CylinderGeometry, Euler, IcosahedronGeometry, Matrix4, Quaternion, TorusGeometry, Vector3 } from 'three'
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js'

export type V3 = [number, number, number]
/** The painted surfaces that heal.ts knows how to draw. */
const SKINS = { plain: 0, tile: 1, plaster: 2, stone: 3, wood: 4, glass: 5, louvre: 6, brick: 7, rock: 8 }
const c = new Color(), FADE = new Color(0.72, 0.66, 0.72)
export class Shape {
  parts: BufferGeometry[] = []
  base = new Matrix4()
  limb: [number, number, number, number] = [0, 0, 0, 0]
  skin = 0
  seed = 0
  /** `town` parts carry a painted surface instead of joints. */
  readonly town: boolean
  constructor(town = false) { this.town = town }
  as(skin: keyof typeof SKINS) { this.skin = SKINS[skin]; return this }
  add(g: BufferGeometry, color: string | number, at: V3 = [0, 0, 0], size: V3 = [1, 1, 1], turn: V3 = [0, 0, 0]) {
    const m = new Matrix4().compose(new Vector3(...at), new Quaternion().setFromEuler(new Euler(...turn)), new Vector3(...size))
    g = g.index ? g.toNonIndexed() : g.clone()
    for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k)
    const n = g.attributes.position.count, col = new Float32Array(n * 3), limb = new Float32Array(this.town ? 0 : n * 4)
    if (this.town) {
      g.applyMatrix4(m)
      g.setAttribute('aSurf', new BufferAttribute(this.unfold(g.attributes.position as BufferAttribute), 3))
      g.applyMatrix4(this.base)
    } else g.applyMatrix4(m.premultiply(this.base))
    c.set(color)
    // big walls fade a little darker and cooler towards the ground
    const tall = size[1] > 2.2 && !turn[0] && !turn[2], p0 = g.attributes.position, low = tall ? c.clone().multiply(FADE) : c
    let mid = 0
    if (tall) { for (let i = 0; i < n; i++) mid += p0.getY(i) / n }
    for (let i = 0; i < n; i++) { (tall && p0.getY(i) < mid ? low : c).toArray(col, i * 3); if (!this.town) limb.set(this.limb, i * 4) }
    g.setAttribute('color', new BufferAttribute(col, 3))
    if (!this.town) g.setAttribute('aLimb', new BufferAttribute(limb, 4))
    this.parts.push(g)
    return this
  }
  /** Lays every face out flat, in real lengths: across, up the slope, and which surface it is. */
  private unfold(p: BufferAttribute) {
    const out = new Float32Array(p.count * 3)
    for (let i = 0; i < p.count; i += 3) {
      A.fromBufferAttribute(p, i); B.fromBufferAttribute(p, i + 1).sub(A); C.fromBufferAttribute(p, i + 2).sub(A)
      B.cross(C).normalize()
      if (Math.abs(B.y) > 0.96) { C.set(1, 0, 0); A.set(0, 0, 1) } else { C.set(B.z, 0, -B.x).normalize(); A.crossVectors(B, C) }
      for (let k = 0; k < 3; k++) { B.fromBufferAttribute(p, i + k); out[(i + k) * 3] = B.dot(C) + this.seed; out[(i + k) * 3 + 1] = B.dot(A); out[(i + k) * 3 + 2] = this.skin }
    }
    return out
  }
  box(color: string | number, at: V3, size: V3, turn?: V3) { return this.add(BOX, color, at, size, turn) }
  /** Small balls get far fewer triangles; nobody can tell. */
  ball(color: string | number, at: V3, size: V3, turn?: V3) { return this.add(Math.max(...size) < 0.13 ? TINY : Math.max(...size) < 0.45 ? SMALL : BALL, color, at, size, turn) }
  /** A round lump of any size with few triangles, for crowds of them. */
  knob(color: string | number, at: V3, size: V3) { return this.add(SMALL, color, at, size) }
  /** Always smooth, for faces and hats. */
  orb(color: string | number, at: V3, size: V3, turn?: V3) { return this.add(BALL, color, at, size, turn) }
  tube(color: string | number, at: V3, r: number, h: number, top = r, sides = 10, turn?: V3) { return this.add(new CylinderGeometry(top, r, h, sides), color, at, [1, 1, 1], turn) }
  cone(color: string | number, at: V3, r: number, h: number, sides = 10, turn?: V3) { return this.add(new ConeGeometry(r, h, sides), color, at, [1, 1, 1], turn) }
  ring(color: string | number, at: V3, r: number, t: number, turn?: V3, sides = 7, steps = 16) { return this.add(new TorusGeometry(r, t, sides, steps), color, at, [1, 1, 1], turn) }
  /** A pitched roof, `w` wide, `h` tall and `d` deep. */
  roof(color: string | number, at: V3, w: number, h: number, d: number, turn: V3 = [0, 0, 0]) {
    const a = w / 2, b = d / 2
    const p = [[-a, 0, b], [a, 0, b], [a, h, 0], [-a, 0, b], [a, h, 0], [-a, h, 0], [a, 0, -b], [-a, 0, -b], [-a, h, 0], [a, 0, -b], [-a, h, 0], [a, h, 0], [a, 0, b], [a, 0, -b], [a, h, 0], [-a, 0, -b], [-a, 0, b], [-a, h, 0]]
    const g = new BufferGeometry().setAttribute('position', new BufferAttribute(new Float32Array(p.flat()), 3))
    g.computeVertexNormals()
    return this.add(g, color, at, [1, 1, 1], turn)
  }
  build() {
    const g = mergeGeometries(this.parts)
    g.computeBoundingSphere()
    return g
  }
}
const A = new Vector3(), B = new Vector3(), C = new Vector3()
const BOX = new BoxGeometry()
const round = (detail: number) => {
  const g = new IcosahedronGeometry(1, detail)
  g.deleteAttribute('uv'); g.deleteAttribute('normal')
  const m = mergeVertices(g)
  m.computeVertexNormals()
  return m
}
const TINY = round(0), SMALL = round(1), BALL = round(2)

/** The same thing with far fewer triangles, for seeing it from a distance: corners closer together than `cell` become one. Moving parts stay apart. */
export function lighter(g: BufferGeometry, cell: number): BufferGeometry {
  const pos = g.attributes.position, col = g.attributes.color, limb = g.attributes.aLimb, surf = g.attributes.aSurf, ix = g.index, n = ix ? ix.count : pos.count, first = new Map<string, number>(), rep = new Int32Array(pos.count).fill(-1), keep: number[] = []
  const of = (v: number) => {
    if (rep[v] >= 0) return rep[v]
    const k = [Math.round(pos.getX(v) / cell), Math.round(pos.getY(v) / cell), Math.round(pos.getZ(v) / cell), ...(limb ? [limb.getX(v), limb.getY(v)] : []), ...(col ? [Math.round(col.getX(v) * 12), Math.round(col.getY(v) * 12), Math.round(col.getZ(v) * 12)] : []), ...(surf ? [surf.getZ(v)] : [])].join()
    let f = first.get(k); if (f === undefined) first.set(k, f = v)
    return rep[v] = f
  }
  for (let i = 0; i < n; i += 3) { const [a, b, c] = [0, 1, 2].map((k) => of(ix ? ix.getX(i + k) : i + k)); if (a !== b && b !== c && a !== c) keep.push(a, b, c) }
  const out = new BufferGeometry()
  for (const [name, a] of Object.entries(g.attributes)) { const size = a.itemSize, from = a.array as Float32Array, to = new (from.constructor as Float32ArrayConstructor)(keep.length * size); keep.forEach((v, i) => { for (let k = 0; k < size; k++) to[i * size + k] = from[v * size + k] }); out.setAttribute(name, new BufferAttribute(to, size, a.normalized)) }
  out.computeBoundingSphere()
  return out
}
