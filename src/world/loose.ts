// Barrels, crates and balls that lie about the streets. They stand still until you walk, run or cycle into them; then they slide, tip over and roll like the real thing.
import { Color, Group, InstancedMesh, Matrix4, Quaternion, SphereGeometry, Vector3 } from 'three'
import { FEEL } from './feel.ts'
import { bed, clamp, rng, shore, stand, toWorld } from './globe.ts'
import { inView, material } from './heal.ts'
import { floorAt, type Spot } from './layout.ts'
import { Shape } from './shape.ts'
import { moveThing } from './walk.ts'

export type Kind = 'barrel' | 'crate' | 'ball'
/** Put here by street.ts. `h` is how far over the ground it starts, for crates on top of crates. */
export const LOOSE: { kind: Kind; x: number; z: number; h: number; turn: number; tint: number; spot: Spot }[] = []
const ring = (r: number, y: number, n: number) => Array.from({ length: n }, (_, i) => new Vector3(Math.cos((i / n) * 6.2832) * r, y, Math.sin((i / n) * 6.2832) * r))
const corners = (a: number, b: number, c: number) => [-1, 1].flatMap((i) => [-1, 1].flatMap((j) => [-1, 1].map((k) => new Vector3(i * a, j * b, k * c))))
/** What each weighs, how wide it is for bumping into, how far its middle is from the ground, and the points it can rest on. */
const KINDS: Record<Kind, { mass: number; wide: number; half: number; spin: [number, number, number]; feet: Vector3[] }> = {
  barrel: { mass: 11, wide: 0.27, half: 0.34, spin: [0.058, 0.03, 0.058], feet: [...ring(0.2, -0.34, 10), ...ring(0.2, 0.34, 10), ...ring(0.26, 0, 12)] },
  crate: { mass: 5, wide: 0.23, half: 0.15, spin: [0.016, 0.02, 0.021], feet: corners(0.2, 0.15, 0.17) },
  ball: { mass: 0.5, wide: 0.19, half: 0.19, spin: [0.0145, 0.0145, 0.0145], feet: [] },
}
type Body = { kind: Kind; home: (typeof LOOSE)[number]; x: number; y: number; z: number; v: Vector3; w: Vector3; q: Quaternion; awake: boolean; calm: number; /** Moved from its place, and since when. */ away: number; set: boolean; shown: number; id: number }
type Here = { /** Whether you can see that spot. */ seen?(b: Spot & { y: number }): boolean; clear(at: Spot, room: number): boolean; /** People nearby: nothing ever rolls into them. */ people(x: number, z: number, reach: number): Spot[]; knock?(hard: number, kind: Kind, x: number, z: number): void }

export function makeLoose(w: Here) {
  const group = new Group(), bodies: Body[] = LOOSE.map((home, id) => ({ kind: home.kind, home, x: 0, y: 0, z: 0, v: new Vector3(), w: new Vector3(), q: new Quaternion(), awake: false, calm: 0, away: 0, set: true, shown: 0, id }))
  const Y = new Vector3(0, 1, 0), r = new Vector3(), at = new Vector3(), vel = new Vector3(), imp = new Vector3(), t = new Vector3(), m = new Matrix4(), turn = new Matrix4(), p = new Vector3(), inv = new Quaternion(), spot = { x: 0, z: 0 }, dq = new Quaternion()
  const back = (b: Body) => { const { home } = b, k = KINDS[b.kind]; b.x = home.x; b.z = home.z; b.y = floorAt(home.x, home.z) + home.h + k.half; b.q.setFromAxisAngle(Y, home.turn); b.v.set(0, 0, 0); b.w.set(0, 0, 0); b.awake = false; b.away = 0; b.shown = 0; if (!b.set) moveThing(home.spot, home.spot.x, home.spot.z); b.set = true }
  for (const b of bodies) back(b)

  // ---- What they look like ----
  const barrel = new Shape(true), crate = new Shape(true), ball = new Shape(true), WOOD = '#a98660', PALE = '#cbb591'
  barrel.as('wood').tube(WOOD, [0, -0.17, 0], 0.2, 0.34, 0.255, 16).tube(WOOD, [0, 0.17, 0], 0.255, 0.34, 0.2, 16).tube('#8d6b49', [0, 0.335, 0], 0.18, 0.02, 0.18, 14).as('plain'); for (const y of [-0.23, 0, 0.23]) barrel.tube('#5b534b', [0, y, 0], y ? 0.238 : 0.262, 0.035, y ? 0.238 : 0.262, 16); barrel.tube('#4a3626', [0.02, 0.348, 0.05], 0.025, 0.02, 0.025, 8)
  for (const k of [-1, 1]) for (const y of [-0.095, 0, 0.095]) crate.as('wood').box(PALE, [0, y, 0.155 * k], [0.4, 0.075, 0.022]).box(PALE, [0.19 * k, y, 0], [0.022, 0.075, 0.3])
  for (const i of [-1, 1]) for (const k of [-1, 1]) crate.box('#a98e67', [0.17 * i, 0, 0.135 * k], [0.035, 0.29, 0.035])
  for (let i = 0; i < 4; i++) crate.box('#b9a17c', [-0.15 + i * 0.1, -0.135, 0], [0.085, 0.018, 0.31])
  const STRIPES = ['#d9573f', '#f6efe0', '#3f8fa8', '#f6efe0', '#e3b23c', '#f6efe0']
  STRIPES.forEach((c, i) => ball.as('plain').add(new SphereGeometry(0.19, 5, 16, (i / 6) * 6.2832, 6.2832 / 6), c)); for (const k of [-1, 1]) ball.ball('#f6efe0', [0, 0.186 * k, 0], [0.04, 0.012, 0.04])
  const shapes = { barrel, crate, ball }, paint = material({ skin: true }), tint = new Color()
  const meshes = (Object.keys(KINDS) as Kind[]).map((kind) => { const list = bodies.filter((b) => b.kind === kind), mesh = new InstancedMesh(shapes[kind].build(), paint, Math.max(1, list.length)); mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false; list.forEach((b, i) => mesh.setColorAt(i, tint.setScalar(0.84 + b.home.tint * 0.22))); group.add(mesh); return { mesh, list } })

  /** A push at one point: it moves the whole thing, and turns it round its middle. */
  const spin = (b: Body, arm: Vector3, by: Vector3) => { const k = KINDS[b.kind]; t.copy(arm).cross(by).applyQuaternion(inv.copy(b.q).invert()); t.x /= k.spin[0] * k.mass; t.y /= k.spin[1] * k.mass; t.z /= k.spin[2] * k.mass; b.w.add(t.applyQuaternion(b.q)) }
  const hit = (b: Body, arm: Vector3, by: Vector3) => { b.v.addScaledVector(by, 1 / KINDS[b.kind].mass); spin(b, arm, by) }
  const heavy = (b: Body, arm: Vector3, n: Vector3) => { const k = KINDS[b.kind]; t.copy(arm).cross(n).applyQuaternion(inv.copy(b.q).invert()); return 1 / k.mass + (t.x * t.x / k.spin[0] + t.y * t.y / k.spin[1] + t.z * t.z / k.spin[2]) / k.mass }
  const dir = new Vector3()
  function touch(b: Body, arm: Vector3, deep: number) {
    vel.copy(b.w).cross(arm).add(b.v)
    if (vel.y < 0) {
      const j = (-(1 + (vel.y < -0.7 ? FEEL.bounce * (b.kind === 'ball' ? 3.6 : 1) : 0)) * vel.y) / heavy(b, arm, Y)
      const side = Math.hypot(vel.x, vel.z); let f = 0
      if (side > 1e-4) { dir.set(vel.x / side, 0, vel.z / side); f = Math.min(FEEL.grip * j, side / heavy(b, arm, dir)) }
      imp.set(-dir.x * f, j, -dir.z * f); if (side <= 1e-4) imp.set(0, j, 0)
      hit(b, arm, imp)
    }
    b.y += Math.min(deep, 0.05) * 0.25
  }
  function wake(b: Body) { if (!b.awake) { b.awake = true; b.calm = 0; for (const o of bodies) if (!o.awake && Math.hypot(o.x - b.x, o.z - b.z) < 0.75) wake(o) } if (b.set) { b.set = false; moveThing(b.home.spot, null, 0) } b.away = Math.max(b.away, 0.01) }
  function move(b: Body, dt: number) {
    const k = KINDS[b.kind]
    b.v.y -= 9.8 * dt
    const sea = shore(b.x, b.z) < 0 && bed(b.x, b.z) < floorAt(b.x, b.z) + 0.01 && bed(b.x, b.z) < 0
    if (sea && b.y < k.half * 0.6) { b.v.y += (k.half * 0.6 - b.y) * 60 * dt; b.v.multiplyScalar(1 - 1.6 * dt); b.w.multiplyScalar(1 - 2 * dt) } // wood and balls float
    b.x += b.v.x * dt; b.y += b.v.y * dt; b.z += b.v.z * dt
    const s = b.w.length(); if (s > 1e-4) { if (s > 24) b.w.multiplyScalar(24 / s); b.q.premultiply(dq.setFromAxisAngle(at.copy(b.w).multiplyScalar(1 / s), Math.min(s, 24) * dt)).normalize() }
    let ground = sea ? bed(b.x, b.z) : floorAt(b.x, b.z)
    if (!sea && ground > b.y + 0.3) { b.x -= b.v.x * dt * 2; b.z -= b.v.z * dt * 2; b.v.x *= -0.3; b.v.z *= -0.3; ground = Math.min(floorAt(b.x, b.z), b.y - k.half) } // the side of a bridge or a quay, not a slope
    if (b.kind === 'ball') { const deep = ground + k.half - b.y; if (deep > 0) { touch(b, r.set(0, -k.half, 0), deep); b.y += deep * 0.6 } b.w.multiplyScalar(1 - 0.55 * dt); b.v.multiplyScalar(1 - 0.12 * dt) }
    else { for (const f of k.feet) { r.copy(f).applyQuaternion(b.q); const f2 = sea ? ground : floorAt(b.x + r.x, b.z + r.z), g = f2 > b.y + 0.3 ? -99 : f2, deep = g - b.y - r.y; if (deep > 0) touch(b, r, deep) } b.w.multiplyScalar(1 - 0.9 * dt) }
    // walls and people do not give way
    spot.x = b.x; spot.z = b.z
    if (w.clear(spot, k.wide * 0.8)) { const nx = spot.x - b.x, nz = spot.z - b.z, d = Math.hypot(nx, nz); if (d > 1e-5) { const into = (b.v.x * nx + b.v.z * nz) / d; if (into < 0) { b.v.x -= (1.25 * into * nx) / d; b.v.z -= (1.25 * into * nz) / d; if (into < -1.2) w.knock?.(clamp(-into / 6), b.kind, b.x, b.z) } b.x = spot.x; b.z = spot.z } }
  }
  const near: Spot[] = []
  return {
    group, bodies,
    /** Runs into whatever is in the way of somebody this wide. Says how much it slows them down, from 0 to 1. */
    push(x: number, z: number, up: number, vx: number, vz: number, wide: number, mass: number): number {
      let drag = 0
      for (const b of bodies) {
        const k = KINDS[b.kind], dx = b.x - x, dz = b.z - z, reach = wide + k.wide
        if (Math.abs(dx) > reach || Math.abs(dz) > reach || b.y - k.half > up + 1.2 || b.y + k.half < up + 0.02) continue
        const d = Math.hypot(dx, dz) || 0.001, deep = reach - d; if (deep <= 0) continue
        const nx = dx / d, nz = dz / d, into = (vx - b.v.x) * nx + (vz - b.v.z) * nz
        wake(b)
        const give = Math.min(deep, 0.06); b.x += nx * give; b.z += nz * give
        if (into <= 0) continue
        // a stroll only slides it along, low down; a run or a bicycle catches it higher up and tips it over
        const pace = Math.hypot(vx, vz), high = clamp((pace - 1.6) / 2.4), share = (mass * k.mass) / (mass + k.mass)
        imp.set(nx, 0.10 * high, nz).multiplyScalar(into * share * (0.6 + 0.2 * high)); r.set(-nx * k.wide, k.half * (b.kind === 'ball' ? 0 : -0.5 + 1.15 * high), -nz * k.wide)
        hit(b, r, imp); drag = Math.max(drag, (k.mass / (mass + k.mass)) * (0.4 + high))
        if (into > 1.2) w.knock?.(clamp(into / 7), b.kind, b.x, b.z)
      }
      return drag
    },
    step(dt: number, eye: Vector3) {
      const many = Math.max(1, Math.ceil(dt / (1 / 120))), h = dt / many
      for (const b of bodies) {
        if (b.awake) {
          near.length = 0; near.push(...w.people(b.x, b.z, 0.8))
          for (let i = 0; i < many; i++) move(b, h)
          const k = KINDS[b.kind]
          for (const o of near) { const dx = b.x - o.x, dz = b.z - o.z, d = Math.hypot(dx, dz) || 0.001, deep = k.wide + 0.24 - d; if (deep > 0) { b.x += (dx / d) * deep; b.z += (dz / d) * deep; const into = (b.v.x * dx + b.v.z * dz) / d; if (into < 0) { b.v.x -= (into * dx) / d; b.v.z -= (into * dz) / d } } }
          for (const o of bodies) if (o !== b && Math.abs(o.x - b.x) < 0.6 && Math.abs(o.z - b.z) < 0.6) { // and against each other
            at.set(b.x - o.x, b.y - o.y, b.z - o.z); const d = at.length() || 0.001, reach = (k.wide + KINDS[o.kind].wide) * 0.86, deep = reach - d; if (deep <= 0) continue
            at.multiplyScalar(1 / d); const into = vel.copy(b.v).sub(o.v).dot(at), share = KINDS[o.kind].mass / (k.mass + KINDS[o.kind].mass); if (into < -0.15 && !o.awake) wake(o)
            b.x += at.x * deep * 0.5; b.z += at.z * deep * 0.5; if (into < 0) { b.v.addScaledVector(at, -1.15 * into * share); if (o.awake) o.v.addScaledVector(at, 1.15 * into * (1 - share)) }
          }
          b.calm = b.v.length() < 0.16 && b.w.length() < 0.35 ? b.calm + dt : 0
          if (b.calm > 0.5 && shore(b.x, b.z) > 0) { b.awake = false; b.v.set(0, 0, 0); b.w.set(0, 0, 0) }
        } else if (b.away) {
          if (!b.set && !w.people(b.x, b.z, 0.6).some((o) => Math.hypot(o.x - b.x, o.z - b.z) < KINDS[b.kind].wide + 0.25)) { b.set = true; moveThing(b.home.spot, b.x, b.z, KINDS[b.kind].wide + 0.08) }
        }
        b.shown = b.awake || !b.set ? 1 : 0
        // somebody tidies up once you have gone
        if (b.away && (b.away += dt) > 30 && Math.hypot(eye.x - b.x, eye.z - b.z) > 22 && Math.hypot(eye.x - b.home.x, eye.z - b.home.z) > 22 && !(w.seen ? w.seen(b) : inView(toWorld(b.x, b.z, b.y, p), 4))) { b.set = false; back(b) }
      }
      for (const { mesh, list } of meshes) {
        const close = list.length > 0 && eye.y < 130; mesh.visible = close
        if (!close) continue
        list.forEach((b, i) => { stand(b.x, b.z, b.y, 0, 1, 1, 1, m); mesh.setMatrixAt(i, m.multiply(turn.makeRotationFromQuaternion(b.q))) }); mesh.instanceMatrix.needsUpdate = true
      }
    },
  }
}
/** A few balls that somebody left lying about. */
export const ballSpots = (seed: number, ok: (x: number, z: number) => boolean) => { const r = rng(seed + 4242), out: Spot[] = []; for (let i = 0; i < 400 && out.length < 4; i++) { const a = r() * 6.283, d = 5 + r() * 34, x = Math.cos(a) * d, z = Math.sin(a) * d; if (ok(x, z) && out.every((o) => Math.hypot(o.x - x, o.z - z) > 12)) out.push({ x, z }) } return out }
