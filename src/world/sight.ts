// Knows what stands where, so the camera never ends up inside a building or behind one.
import { Vector3, type Mesh, type Object3D } from 'three'
import { clamp, height, PATCH, R } from './globe.ts'
import { CHURCH, FACTORY, HOUSES, LIGHTHOUSE, RUIN, TOWERS } from './layout.ts'

const CELL = 0.5, N = Math.round((2 * PATCH) / CELL), at = (v: number) => Math.floor((v + PATCH) / CELL)
/** Room to keep between the camera and a wall. */
const ROOM = 0.9

const TURNS = 720, FAR = 96, RING = 3, RINGS = FAR / RING
/** Works out what stands completely behind a building, so it needn't be drawn. Only the solid middle of each building counts, up to the
 *  top of its walls, and there is a little air all round: whatever might still show by a corner is always drawn. */
export function makeScreen(roof: Float32Array, landAt: (x: number, z: number) => number) {
  const wall = new Float32Array(N * N).fill(-1e3), rise = new Float32Array(TURNS * RINGS), up = new Vector3(), AIR = 0.8
  const block = (x: number, z: number, w: number, d: number, turn: number, tall: number) => {
    w -= AIR + 0.2; d -= AIR + 0.2; if (w <= 0 || d <= 0) return
    const cs = Math.cos(turn), sn = Math.sin(turn), base = Math.max(0, height(x, z)) + tall
    for (let a = -w; a <= w; a += CELL * 0.6) for (let b = -d; b <= d; b += CELL * 0.6) {
      const px = x + a * cs + b * sn, pz = z - a * sn + b * cs, i = at(px), j = at(pz); if (i < 2 || j < 2 || i >= N - 2 || j >= N - 2) continue
      // as high as the lowest bit of roof close by: a tower that gets narrower only hides things behind its lower half
      let low = 1e3; for (let u = -2; u <= 2; u++) for (let v = -2; v <= 2; v++) { const o = roof[(j + v) * N + i + u]; if (o < low) low = o }
      if (low > 1.3 && height(px, pz) > 0.5) wall[j * N + i] = Math.max(wall[j * N + i], Math.min(base, landAt(px, pz) + low - 0.3))
    }
  }
  for (const h of HOUSES) block(h.x, h.z, h.w / 2, h.d / 2, h.turn, h.floors * 2.1)
  for (const t of TOWERS) block(t.x, t.z, t.r * 0.66, t.r * 0.66, 0, t.floors * 2.1)
  let x0 = 0, z0 = 0, eye = 0, on = false
  return {
    /** How far the eye may move before `from` must be called again. */
    slack: 0.6,
    get on() { return on }, set off(v: boolean) { on = !v && on },
    from(p: Vector3) {
      const r = Math.hypot(p.x, p.z), y = p.y + R, k = r > 0.01 ? (Math.atan2(r, y) * R) / r : 1
      x0 = p.x * k; z0 = p.z * k; eye = up.copy(p).setY(y).length() - R
      on = eye < 60 && Math.hypot(x0, z0) < PATCH
      // never from inside a wall, and under a house on stilts you can look right through
      for (let u = -2; on && u <= 2; u++) for (let v = -2; v <= 2; v++) if ((wall[clamp(at(z0) + v, 0, N - 1) * N + clamp(at(x0) + u, 0, N - 1)]) > eye) { on = false; break }
      if (!on) return
      for (let a = 0; a < TURNS; a++) {
        const c = Math.cos((a / TURNS) * 6.28319), s = Math.sin((a / TURNS) * 6.28319); let most = -9
        for (let ring = 0, t = 1; ring < RINGS; ring++) { for (; t < (ring + 1) * RING; t += 0.45) { const i = at(x0 + c * t), j = at(z0 + s * t); if (i < 0 || j < 0 || i >= N || j >= N) break; const h = wall[j * N + i]; if (h > -1e3) most = Math.max(most, (h - (t * t) / (2 * R) - eye) / t) } rise[a * RINGS + ring] = most }
      }
    },
    /** `top` is how high it reaches above the sea, and `r` how wide it is. */
    hides(x: number, z: number, top: number, r: number) {
      if (!on) return false
      const dx = x - x0, dz = z - z0, d = Math.hypot(dx, dz), ring = Math.min(RINGS, Math.floor((d - r - AIR) / RING)) - 1
      if (ring < 3) return false
      const high = top + 0.7 - (d * d) / (2 * R) - eye, slope = high / (high > 0 ? d - r - AIR : d + r), mid = (Math.atan2(dz, dx) / 6.28319) * TURNS, half = ((r + AIR) / (d - r)) * (TURNS / 6.28319)
      for (let a = Math.floor(mid - half); a <= Math.ceil(mid + half); a++) if (rise[(((a % TURNS) + TURNS) % TURNS) * RINGS + ring] <= slope) return false
      return true
    },
  }
}
export type Screen = ReturnType<typeof makeScreen>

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
  const roof = top.slice()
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
  return { roof, landAt, solid, blocked, open, topAt: (x: number, z: number) => { const i = at(clamp(x, -PATCH + 1, PATCH - 1)), j = at(clamp(z, -PATCH + 1, PATCH - 1)); return top[j * N + i] } }
}
export type Sight = ReturnType<typeof makeSight>
