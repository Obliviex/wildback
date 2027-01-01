// Seashells. New ones wash up on the beach every day, and what you find goes on the shelf in your house.
import { plan } from './plan.ts'
import { BufferAttribute, BufferGeometry, CatmullRomCurve3, Group, Mesh, TubeGeometry, Vector3 } from 'three'
import { height, rng, stand } from './globe.ts'
import { material } from './heal.ts'
import { OBSTACLES, JUNK, beachAt } from './layout.ts'
import { touches } from './pier.ts'
import { Shape, type V3 } from './shape.ts'

export const SHELLS = ['scallop', 'spiral shell', 'cone shell', 'starfish', 'sand dollar', 'cowrie'] as const
const MANY = 26

/** A surface from rows of points, painted row by row. */
function sheet(rows: V3[][], paint: (row: number, i: number) => string, s: Shape) {
  for (let j = 0; j + 1 < rows.length; j++) for (let i = 0; i + 1 < rows[j].length; i++) {
    const a = rows[j][i], b = rows[j][i + 1], c = rows[j + 1][i], d = rows[j + 1][i + 1], g = new BufferGeometry()
    g.setAttribute('position', new BufferAttribute(new Float32Array([...a, ...c, ...b, ...b, ...c, ...d]), 3)); g.computeVertexNormals()
    s.add(g, paint(j, i))
  }
}
/** Shells about as big as your palm, lying flat, one unit across. */
function shell(kind: number) {
  const s = new Shape(true)
  if (kind === 0) { // a fan with ribs
    for (const [lift, dark] of [[1, 0], [0.35, 1]]) {
      const rows: V3[][] = []
      for (let j = 0; j <= 7; j++) { const t = j / 7, row: V3[] = []; for (let i = 0; i <= 32; i++) { const a = (i / 32 - 0.5) * 2.5, rib = Math.cos((i / 32) * Math.PI * 16), r = t * (0.92 + rib * 0.035 * t); row.push([Math.sin(a) * r * 0.62, lift * (Math.sin(Math.min(1, t * 1.05) * Math.PI * 0.82) * 0.2 * Math.cos(a * 0.8) + rib * 0.016 * t) + 0.01, Math.cos(a) * r - 0.46]) } rows.push(row) }
      if (dark) rows.forEach((r) => r.reverse())
      sheet(rows, (j, i) => dark ? '#e9c9b4' : ['#f3dccb', '#eebfa6', '#f6e3d3', '#e79f86', '#f2cdb8', '#dc8470', '#efb9a0'][j] ?? (i % 2 ? '#f3dccb' : '#e8b39c'), s)
    }
    for (const k of [-1, 1]) s.box('#e3a48e', [k * 0.12, 0.03, -0.43], [0.16, 0.05, 0.1], [0, k * 0.3, 0])
  } else if (kind === 1 || kind === 2) { // wound round and round to a point
    const turns = kind === 1 ? 5 : 3.2, slim = kind === 1 ? 0.2 : 0.3, pts: Vector3[] = [], n = 60
    for (let i = 0; i <= n; i++) { const t = i / n, a = t * turns * 6.283, r = slim * (1 - t) ** (kind === 1 ? 0.9 : 0.7) * 0.62; pts.push(new Vector3(Math.cos(a) * r, slim + Math.sin(a) * r, -0.42 + t * 0.94)) }
    const path = new CatmullRomCurve3(pts), g = new TubeGeometry(path, 90, 1, 8), p = g.attributes.position, mid = new Vector3()
    for (let j = 0; j <= 90; j++) { const t = j / 90, r = slim * (1 - t) ** 0.85 * 0.62 + 0.004; path.getPointAt(t, mid); for (let i = 0; i <= 8; i++) { const k = j * 9 + i; p.setXYZ(k, mid.x + (p.getX(k) - mid.x) * r, mid.y + (p.getY(k) - mid.y) * r, mid.z + (p.getZ(k) - mid.z) * r) } }
    g.computeVertexNormals(); s.add(g, kind === 1 ? '#e9cfae' : '#d9a779')
    for (let i = 4; i < 56; i += 2) { const t = i / 60, a = t * turns * 6.283, r = slim * (1 - t) ** 0.8 * 1.16; s.ball(kind === 1 ? '#b9764f' : '#f7ead4', [Math.cos(a) * r, slim + Math.sin(a) * r, -0.42 + t * 0.94], [0.028 * (1.1 - t), 0.028 * (1.1 - t), 0.05 * (1.1 - t)]) }
    s.ball('#f3b9a0', [slim * 0.6, slim * 0.8, -0.44], [slim * 0.55, slim * 0.72, 0.05])
  } else if (kind === 3) { // five arms with rows of little bumps
    for (let a = 0; a < 5; a++) {
      const w = (a / 5) * 6.283, at = (r: number, side: number, y: number): V3 => [Math.sin(w) * r + Math.cos(w) * side, y, Math.cos(w) * r - Math.sin(w) * side], rows: V3[][] = []
      for (let j = 0; j <= 8; j++) { const t = j / 8, r = t * 0.52, half = 0.13 * (1 - t) ** 0.7 + 0.018; rows.push([[1, 0.005], [0.72, 0.7], [0, 1], [-0.72, 0.7], [-1, 0.005]].map(([k, y]) => at(r, k * half, (0.11 * (1 - t * 0.72)) * y + 0.004))) }
      sheet(rows, (j) => (j > 5 ? '#e8905e' : '#dd7747'), s)
      for (let j = 1; j < 8; j++) { const t = j / 8; s.ball('#f6c79a', at(t * 0.52, 0, 0.11 * (1 - t * 0.72) + 0.006), [0.019, 0.015, 0.019]); for (const k of [-1, 1]) if (j < 7) s.ball('#f0b083', at(t * 0.52 + 0.02, k * 0.085 * (1 - t) ** 0.7, 0.075 * (1 - t * 0.72) + 0.008), [0.013, 0.011, 0.013]) }
    }
  } else if (kind === 4) { // a disc with a flower on it
    s.ball('#efe6d3', [0, 0.05, 0], [0.42, 0.075, 0.42])
    for (let a = 0; a < 5; a++) { const w = (a / 5) * 6.283; for (const k of [-1, 1]) for (let j = 0; j < 7; j++) { const t = j / 6, r = 0.05 + t * 0.2, off = k * Math.sin(t * Math.PI) * 0.048; s.ball('#b7a88c', [Math.sin(w) * r + Math.cos(w) * off, 0.124 - r * r * 0.26, Math.cos(w) * r - Math.sin(w) * off], [0.011, 0.008, 0.011]) } }
    s.ball('#a89a7e', [0, 0.125, 0], [0.018, 0.008, 0.018]); for (let a = 0; a < 30; a++) s.ball('#dccfb4', [Math.sin(a * 0.2094) * 0.405, 0.05, Math.cos(a * 0.2094) * 0.405], [0.026, 0.032, 0.026])
  } else { // smooth, egg-shaped and spotted
    s.orb('#c98a4f', [0, 0.17, 0], [0.28, 0.2, 0.42]).ball('#f5e6d2', [0, 0.06, 0], [0.27, 0.075, 0.4])
    const r = rng(5); for (let i = 0; i < 46; i++) { const a = r() * 6.283, e = 0.35 + r() * 1.1, n: V3 = [Math.cos(a) * Math.cos(e), Math.sin(e), Math.sin(a) * Math.cos(e)]; s.ball(i % 3 ? '#6d3f26' : '#f3dcb8', [n[0] * 0.278, 0.17 + n[1] * 0.197, n[2] * 0.418], [0.022 + r() * 0.016, 0.008, 0.022 + r() * 0.016], [Math.asin(n[2]) * 1, 0, -Math.asin(n[0])]) }
  }
  return s.build()
}
let made: BufferGeometry[] = []
export const shellShape = (kind: number) => (made[kind] ??= shell(kind)).clone()

export function makeShells() {
  const group = new Group(), mat = material({ clean: true, skin: true }), all: { id: number; kind: number; x: number; z: number; m: Mesh; gone: boolean }[] = []
  return {
    group, all,
    /** Lays out what washed up today; `day` is any number that changes with the date. */
    wash(day: number, taken: number[]) {
      for (const o of all) { o.m.removeFromParent(); o.m.geometry.dispose() }
      all.length = 0
      const r = rng(day * 7 + 31)
      for (let i = 0; i < 4000 && all.length < MANY; i++) {
        const spot = beachAt(r(), 0.5 + r() ** 1.5 * Math.min(4.2, plan.beach), -75, 75)
        if (!spot) break
        const { x, z } = spot, kind = Math.floor(r() ** 1.25 * 6), turn = r() * 6.28, size = 0.17 + r() * 0.07
        if (Math.hypot(x, z) > 104 || height(x, z) > 1.3 || touches(x, z, 0.4) || OBSTACLES.some((o) => Math.hypot(o.x - x, o.z - z) < o.r * 1.5 + 0.3) || JUNK.some((j) => Math.hypot(j.x - x, j.z - z) < 1.6) || all.some((o) => Math.hypot(o.x - x, o.z - z) < 2.2)) continue
        const m = new Mesh(shellShape(kind), mat), id = all.length
        stand(x, z, height(x, z) - 0.008, turn, size).decompose(m.position, m.quaternion, m.scale)
        m.castShadow = m.receiveShadow = true; m.visible = !taken.includes(id); group.add(m)
        all.push({ id, kind, x, z, m, gone: taken.includes(id) })
      }
    },
    /** Picks one up and hands over a copy to carry off. */
    take(id: number) { const o = all[id]; o.gone = true; o.m.visible = false; const m = new Mesh(shellShape(o.kind), mat); m.position.copy(o.m.position); m.quaternion.copy(o.m.quaternion); m.scale.copy(o.m.scale); return m },
    /** Far away they are too small to see. */
    near(at: { x: number; z: number }) { for (const o of all) o.m.visible = !o.gone && Math.abs(o.x - at.x) < 26 && Math.abs(o.z - at.z) < 26 },
  }
}
