// A small modelling kit: coloured parts are added one by one and joined into a single mesh.
import { BoxGeometry, BufferAttribute, BufferGeometry, Color, ConeGeometry, CylinderGeometry, Euler, IcosahedronGeometry, Matrix4, Quaternion, TorusGeometry, Vector3 } from 'three'
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js'

export type V3 = [number, number, number]
const c = new Color(), FADE = new Color(0.72, 0.66, 0.72)
export class Shape {
  parts: BufferGeometry[] = []
  base = new Matrix4()
  limb: [number, number, number, number] = [0, 0, 0, 0]
  add(g: BufferGeometry, color: string | number, at: V3 = [0, 0, 0], size: V3 = [1, 1, 1], turn: V3 = [0, 0, 0]) {
    const m = new Matrix4().compose(new Vector3(...at), new Quaternion().setFromEuler(new Euler(...turn)), new Vector3(...size))
    g = g.index ? g.toNonIndexed() : g.clone()
    for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k)
    g.applyMatrix4(m.premultiply(this.base))
    const n = g.attributes.position.count, col = new Float32Array(n * 3), limb = new Float32Array(n * 4)
    c.set(color)
    // big walls fade a little darker and cooler towards the ground
    const tall = size[1] > 2.2 && !turn[0] && !turn[2], p0 = g.attributes.position, low = tall ? c.clone().multiply(FADE) : c
    let mid = 0
    if (tall) { for (let i = 0; i < n; i++) mid += p0.getY(i) / n }
    for (let i = 0; i < n; i++) { (tall && p0.getY(i) < mid ? low : c).toArray(col, i * 3); limb.set(this.limb, i * 4) }
    g.setAttribute('color', new BufferAttribute(col, 3))
    g.setAttribute('aLimb', new BufferAttribute(limb, 4))
    this.parts.push(g)
    return this
  }
  box(color: string | number, at: V3, size: V3, turn?: V3) { return this.add(BOX, color, at, size, turn) }
  /** Small balls get far fewer triangles; nobody can tell. */
  ball(color: string | number, at: V3, size: V3, turn?: V3) { return this.add(Math.max(...size) < 0.13 ? TINY : Math.max(...size) < 0.45 ? SMALL : BALL, color, at, size, turn) }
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
const BOX = new BoxGeometry()
const round = (detail: number) => {
  const g = new IcosahedronGeometry(1, detail)
  g.deleteAttribute('uv'); g.deleteAttribute('normal')
  const m = mergeVertices(g)
  m.computeVertexNormals()
  return m
}
const TINY = round(0), SMALL = round(1), BALL = round(2)
