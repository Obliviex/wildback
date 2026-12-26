// Knows what stands where, so the camera never ends up inside a building or behind one.
import { Vector3, type Mesh, type Object3D } from 'three'
import { clamp, height, PATCH, R } from './globe.ts'
import { CHURCH, FACTORY, HOUSES, LIGHTHOUSE, RUIN, TOWERS } from './layout.ts'

const CELL = 0.5, N = Math.round((2 * PATCH) / CELL), at = (v: number) => Math.floor((v + PATCH) / CELL)
/** Room to keep between the camera and a wall. */
const ROOM = 0.9

/** `parts` are the buildings, already in place. For every spot on the ground it keeps the lowest and highest solid thing above it. */
export function makeSight(parts: Object3D[]) {
  const low = new Float32Array(N * N).fill(1e3), top = new Float32Array(N * N)
  const mark = (x: number, z: number, h: number) => {
    const i = at(x), j = at(z)
    if (i < 0 || j < 0 || i >= N || j >= N) return
    const k = j * N + i
    if (h > top[k]) top[k] = h
    if (h < low[k]) low[k] = h
  }
  /** The land under each square, looked up once: working it out for every scrap of wall made opening the app slow. */
  const land = new Float32Array(N * N).fill(-1)
  const landAt = (x: number, z: number) => { const i = at(x), j = at(z), k = j * N + i; return i < 0 || j < 0 || i >= N || j >= N ? 0 : land[k] >= 0 ? land[k] : (land[k] = Math.max(0, height((i + 0.5) * CELL - PATCH, (j + 0.5) * CELL - PATCH))) }
  const v = new Vector3(), P = [[0, 0, 0], [0, 0, 0], [0, 0, 0]]
  for (const part of parts) {
    part.updateMatrixWorld(true)
    part.traverse((o) => {
      const m = o as Mesh & { isInstancedMesh?: boolean }
      if (!m.isMesh || m.isInstancedMesh) return
      const p = m.geometry.attributes.position, idx = m.geometry.index, n = idx ? idx.count : p.count
      for (let i = 0; i + 2 < n; i += 3) {
        for (let c = 0; c < 3; c++) { // unroll the planet: where it is on the map, and how high above the ground
          v.fromBufferAttribute(p, idx ? idx.getX(i + c) : i + c).applyMatrix4(m.matrixWorld)
          const r = Math.hypot(v.x, v.z), up = v.y + R, k = r > 0.01 ? (Math.atan2(r, up) * R) / r : 1
          P[c][0] = v.x * k; P[c][2] = v.z * k; P[c][1] = Math.hypot(r, up) - R
        }
        const [a, b, c] = P, wide = Math.max(Math.abs(a[0] - b[0]), Math.abs(a[0] - c[0]), Math.abs(b[0] - c[0]), Math.abs(a[2] - b[2]), Math.abs(a[2] - c[2]), Math.abs(b[2] - c[2]))
        if (Math.max(Math.abs(a[0]), Math.abs(a[2])) > PATCH - 2) continue
        const steps = Math.min(80, Math.ceil(wide / (CELL * 0.8)))
        for (let s = 0; s <= steps; s++) for (let t = 0; t <= steps - s; t++) {
          const e = steps ? s / steps : 0, f = steps ? t / steps : 0, g = 1 - e - f, x = a[0] * g + b[0] * e + c[0] * f, z = a[2] * g + b[2] * e + c[2] * f, h = a[1] * g + b[1] * e + c[1] * f - landAt(x, z)
          if (h > 1.3) mark(x, z, h)
        }
      }
    })
  }
  // walls and roofs are only skins, so the rooms behind them are filled in too
  const fill = (x: number, z: number, w: number, d: number, turn: number, floors: number) => {
    const cs = Math.cos(turn), sn = Math.sin(turn)
    for (let a = -w; a <= w; a += CELL * 0.7) for (let b = -d; b <= d; b += CELL * 0.7) { const i = at(x + a * cs + b * sn), j = at(z - a * sn + b * cs); if (i >= 0 && j >= 0 && i < N && j < N) { const k = j * N + i; low[k] = 0; top[k] = Math.max(top[k], floors * 2.35) } }
  }
  for (const h of HOUSES) fill(h.x, h.z, h.w / 2, h.d / 2, h.turn, h.floors)
  for (const t of TOWERS) fill(t.x, t.z, t.r * 0.7, t.r * 0.7, 0, t.floors)
  fill(FACTORY.x, FACTORY.z, 6, 4, 0, 2); fill(CHURCH.x, CHURCH.z, 2.5, 2.5, 0, 2); fill(RUIN.x, RUIN.z, 2.5, 2.5, 0, 1); fill(LIGHTHOUSE.x, LIGHTHOUSE.z, 1.2, 1.2, 0, 4)

  /** Is there something solid here, `up` above the ground? */
  const solid = (x: number, z: number, up: number, room = 0) => {
    const r = Math.ceil(room / CELL), i = at(x), j = at(z)
    for (let a = -r; a <= r; a++) for (let b = -r; b <= r; b++) {
      const u = i + a, w = j + b
      if (u < 0 || w < 0 || u >= N || w >= N) continue
      const k = w * N + u
      if (top[k] > 0 && up < top[k] + room && up > low[k] - room) return true
    }
    return false
  }
  /**
   * How badly the view from a camera to the spot it looks at is blocked; 0 means it is clear.
   * Close views must see the spot itself. Wide ones only need open air around the camera.
   */
  function blocked(x: number, z: number, yaw: number, pitch: number, dist: number, whole = false) {
    const base = Math.max(0, height(x, z)) + 1.1, c = Math.cos(pitch), s = Math.sin(pitch), sx = Math.sin(yaw) * c, sz = Math.cos(yaw) * c
    const up = (t: number) => { const f = t * c, px = x + sx * t, pz = z + sz * t; return base + t * s + (f * f) / (2 * R) - Math.max(0, height(px, pz)) }
    if (solid(x + sx * dist, z + sz * dist, up(dist), ROOM)) return 99
    let bad = 0, leaving = true
    for (let t = whole || dist < 26 ? 0.8 : Math.max(0.8, dist - 9); t < dist - 0.4; t += 0.45) {
      const hit = solid(x + sx * t, z + sz * t, up(t))
      if (leaving && hit && t < dist * 0.45) continue // looking at a building, from its own middle outwards
      if (hit) bad++; else leaving = false
    }
    return bad
  }
  const RISE = [0, 0.05, 0.1, 0.16, 0.24, 0.34, 0.46, 0.6, 0.78, 1, 1.25], REACH = [1, 0.85, 0.7, 0.55, 0.42, 1.25, 1.6, 2.1]
  /** The smallest change that opens the view up again: how much to rise, and how far to come in or back off. */
  function open(x: number, z: number, yaw: number, pitch: number, dist: number) {
    let least = Infinity, rise = 0, reach = 1
    for (const q of REACH) for (const r of RISE) {
      if (pitch + r > 1.5 || dist * q < 4) continue
      const cost = r + (q < 1 ? (1 - q) * 1.1 : (q - 1) * 1.6)
      if (cost >= least) break
      if (blocked(x, z, yaw, pitch + r, dist * q)) continue
      least = cost; rise = r; reach = q
    }
    return { rise, reach }
  }
  return { solid, blocked, open, topAt: (x: number, z: number) => { const i = at(clamp(x, -PATCH + 1, PATCH - 1)), j = at(clamp(z, -PATCH + 1, PATCH - 1)); return top[j * N + i] } }
}
export type Sight = ReturnType<typeof makeSight>
