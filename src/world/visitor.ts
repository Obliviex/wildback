// Walking through the city yourself, at eye height: where you stand, where you look and what is within reach.
import { Matrix4, Quaternion, Vector3, type PerspectiveCamera } from 'three'
import { R, clamp, dirAt, smooth, toWorld } from './globe.ts'
import type { Body } from './creatures.ts'
import { floorAt, type Spot } from './layout.ts'
import { obstacles } from './walk.ts'

/** Something you could reach for. `at` is where it is in the world. */
export type Target = { kind: 'person' | 'animal' | 'bit' | 'junk' | 'bin' | 'spot'; id: number; name: string; at: Vector3; thing: unknown }
type Hooks = {
  still(): boolean
  /** The best thing to reach for along a line of sight. */
  seek(eye: Vector3, dir: Vector3): Target | null
  act(t: Target): void
  aim(t: Target | null, x: number, y: number): void
  ground(cx: number, cy: number): Spot | null
  others: Spot[]
  /** The animals right beside you. */
  beasts(at: Spot): Body[]
  stepped(): void
  jumped(): void
  /** Takes a photo, while the camera is up. */
  shoot(): void
}
const EYE = 1.17, SLIM = 0.24, WALK = 2.7, RUN = 4.8, SNEAK = 1.15, CROUCH = 0.42, STRIDE = 1.45
/** How fast you leave the ground, and how fast you are pulled back to it. A jump is about knee high. */
const SPRING = 3.6, PULL = 10.5
/** How wide you see when walking, in degrees. */
export const LENS = 60
/** How far the camera zooms. */
export const ZOOM = 9
const MOVES: Record<string, string> = { KeyW: 'on', ArrowUp: 'on', KeyS: 'back', ArrowDown: 'back', KeyA: 'left', KeyD: 'right', ArrowLeft: 'turnLeft', ArrowRight: 'turnRight', ShiftLeft: 'sneak', ShiftRight: 'sneak', Space: 'jump' }

export function makeVisitor(canvas: HTMLCanvasElement, hooks: Hooks) {
  const me = { x: 0, z: 0, yaw: 0, pitch: 0, up: 0 }, solid = obstacles(), held = new Set<string>()
  /** How high off the ground you are, how fast you rise, how far you duck (0 to 1) and how much the landing bends your knees.
   *  Your eyes follow all that softly: `lift` is where they are and `sway` how fast they move, so no landing or leap jerks the view. */
  const body = { air: 0, rise: 0, duck: 0, dip: 0, lift: 0, sway: 0 }
  /** Something to stand still and look down into, and how far you are up on your toes. */
  let stare: (Spot & { h: number }) | null = null, toes = 0
  let tapped = -9, running = false, leap = false
  /** The camera: whether it is up, how far it is zoomed, and how far it is about to be. */
  const lens = { up: false, zoom: 1, want: 1 }
  const pace = { x: 0, z: 0, now: 0, stride: 0 }, P = new Vector3(), N = new Vector3(), E = new Vector3(), S = new Vector3(), dir = new Vector3(), q = new Quaternion(), turned = new Quaternion(), m = new Matrix4(), to = new Vector3()
  let on = false, busy: (Spot & { size: number; sit: number }) | null = null, target: Target | null = null, goal: (Spot & { left: number; then?: Target }) | null = null, pointer: { x: number; y: number } | null = null, moved = 0, since = 0, canLock = true
  const fingers = new Map<number, { x: number; y: number }>(), locked = () => document.pointerLockElement === canvas

  /** The nearest spot to this one with room to stand. */
  function open(at: Spot): Spot {
    for (let r = 0; r < 30; r += 0.4) for (let i = 0, n = Math.max(1, Math.round(r * 8)); i < n; i++) { const a = (i / n) * 6.283, x = at.x + Math.cos(a) * r, z = at.z + Math.sin(a) * r; if (solid.free(x, z, SLIM + 0.1)) return { x, z } }
    return at
  }
  function look(dx: number, dy: number) {
    if (busy || stare) return
    me.yaw += dx / lens.zoom; me.pitch = clamp(me.pitch + dy / lens.zoom, -1.25, 1.1)
  }
  function lock() {
    if (!canLock || locked()) return
    try { void Promise.resolve(canvas.requestPointerLock()).catch(() => { canLock = false }) } catch { canLock = false }
  }
  const free = () => { if (locked()) document.exitPointerLock(); held.clear() }
  function act(t = target) { if (lens.up) { hooks.shoot(); return } if (t && !busy && !stare) hooks.act(t) }

  const keydown = (e: KeyboardEvent) => {
    if (e.metaKey || e.ctrlKey || e.altKey || (e.target as HTMLElement).closest?.('input, dialog, webview')) return
    const k = MOVES[e.code]
    if (k) {
      if (k === 'jump') { if (busy) return; e.preventDefault(); if (!e.repeat) leap = !body.air || body.air < 0.15 } else goal = null
      if (k === 'on' && !e.repeat) { running = since - tapped < 0.32; tapped = since } // tap forward twice to run
      held.add(k)
      if (e.code.startsWith('Arrow')) e.preventDefault()
    }
    else if ((e.code === 'KeyE' || (e.code === 'Enter' && !(e.target as HTMLElement).closest?.('button'))) && !e.repeat) act()
  }
  const keyup = (e: KeyboardEvent) => { const k = MOVES[e.code]; if (!k) return; held.delete(k); if (k === 'on') running = false }
  const drop = () => { held.clear(); running = false }

  function step(dt: number) {
    if (!on) return
    since += dt
    lens.zoom += (lens.want - lens.zoom) * (1 - Math.exp(-dt * 11)); if (Math.abs(lens.zoom - lens.want) < 0.004) lens.zoom = lens.want
    const turn = (held.has('turnLeft') ? 1 : 0) - (held.has('turnRight') ? 1 : 0)
    if (turn) look(turn * dt * 2.1, 0)
    let f = (held.has('on') ? 1 : 0) - (held.has('back') ? 1 : 0), s = (held.has('right') ? 1 : 0) - (held.has('left') ? 1 : 0)
    let sx = -Math.sin(me.yaw), sz = -Math.cos(me.yaw), wx = sx * f - sz * s, wz = sz * f + sx * s
    if (goal && !busy) { // on the way to a spot that was tapped
      const dx = goal.x - me.x, dz = goal.z - me.z, d = Math.hypot(dx, dz), near = goal.then ? 1.5 : 0.35
      goal.left -= dt
      if (d < near || goal.left < 0) { const t = goal.then; goal = null; if (t && d < 2.6) act(t) }
      else { const h = { x: dx / d, z: dz / d }; solid.steer(me, h, SLIM, 1.1); wx = h.x; wz = h.z }
    }
    if (busy || stare) wx = wz = 0
    const l = Math.hypot(wx, wz), fast = l ? (held.has('sneak') ? SNEAK : running ? RUN : WALK) / Math.max(1, l) : 0, k = 1 - Math.exp(-dt * (body.air ? 3 : 11))
    pace.x += (wx * fast - pace.x) * k; pace.z += (wz * fast - pace.z) * k
    const wasX = me.x, wasZ = me.z
    for (let i = 0; i < 2; i++) {
      const dx = (pace.x * dt) / 2, dz = (pace.z * dt) / 2
      if (Math.hypot(dx, dz) < 1e-5) break
      if (!solid.move(me, dx, dz, SLIM) && !solid.move(me, dx, 0, SLIM)) solid.move(me, 0, dz, SLIM)
    }
    for (const o of hooks.others) { // people are solid too
      const dx = me.x - o.x, dz = me.z - o.z, d = Math.hypot(dx, dz)
      if (d < 0.46 && d > 0.001) solid.move(me, (dx / d) * (0.46 - d), (dz / d) * (0.46 - d), SLIM)
    }
    // and so are animals, all along their backs. You can jump over the little ones
    const beasts = hooks.beasts(me)
    const inside = (x: number, z: number, push: boolean) => {
      let deep = 0
      for (const o of beasts) {
        if (body.air > o.tall) continue
        const ax = Math.sin(o.turn), az = Math.cos(o.turn), t = clamp((x - o.x) * ax + (z - o.z) * az, -o.half, o.half), dx = x - o.x - ax * t, dz = z - o.z - az * t, d = Math.hypot(dx, dz), e = SLIM + o.wide - d
        if (e <= 0) continue
        deep = Math.max(deep, e)
        if (push) { const by = Math.min(e, dt * 6), nx = d > 0.001 ? dx / d : az, nz = d > 0.001 ? dz / d : -ax; if (!solid.move(me, nx * by, nz * by, SLIM) && !solid.move(me, -nz * by, nx * by, SLIM)) solid.move(me, nz * by, -nx * by, SLIM) }
      }
      return deep
    }
    if (inside(me.x, me.z, true)) { const before = inside(wasX, wasZ, false), now = inside(me.x, me.z, false); if (now > 0.01 && now > before) { me.x = wasX; me.z = wasZ } } // no room to slide past
    const r = Math.hypot(me.x, me.z)
    if (r > 112) { me.x *= 112 / r; me.z *= 112 / r }
    const went = Math.hypot(me.x - wasX, me.z - wasZ), was = Math.floor(pace.stride / Math.PI)
    const sneaking = held.has('sneak') && !busy
    if (!body.air) { pace.stride += (went / STRIDE) * Math.PI * 2; if (Math.floor(pace.stride / Math.PI) !== was && !sneaking) hooks.stepped() }
    if ((leap || (held.has('jump') && body.dip < 0.7)) && !body.air && !busy && !stare) { leap = false; body.rise = SPRING; hooks.jumped() } // even a tap too short to see counts
    if (body.rise || body.air) {
      body.air += body.rise * dt - 0.5 * PULL * dt * dt; body.rise -= PULL * dt
      if (body.air <= 0) { body.dip = 1; body.air = body.rise = 0; hooks.stepped() }
    }
    const want = body.air - (hooks.still() ? 0 : body.dip * 0.08), stiff = 27, x = stiff * dt, ease = 1 / (1 + x + 0.48 * x * x + 0.235 * x * x * x), gap = body.lift - want, carry = (body.sway + stiff * gap) * dt
    body.sway = (body.sway - stiff * carry) * ease; body.lift = want + (gap + carry) * ease
    body.dip *= Math.exp(-dt * 9); body.duck += ((sneaking ? 1 : 0) - body.duck) * (1 - Math.exp(-dt * 12))
    pace.now += (clamp(went / Math.max(dt, 0.001) / WALK, 0, 1.4) - pace.now) * Math.min(1, dt * 9)
    me.up += (floorAt(me.x, me.z) - me.up) * (1 - Math.exp(-dt * 13))
    toes += ((stare ? 0.3 : 0) - toes) * (1 - Math.exp(-dt * 7))
    if (stare) { // step up to it and lean over
      const dx = stare.x - me.x, dz = stare.z - me.z, d = Math.max(0.3, Math.hypot(dx, dz)), a = Math.atan2(-dx, -dz) - me.yaw, e = 1 - Math.exp(-dt * 8), go = clamp((d - 0.85) * 5, -1.2, 2) * dt
      me.yaw += Math.atan2(Math.sin(a), Math.cos(a)) * e; me.pitch += (clamp(Math.atan2(stare.h - me.up - EYE - toes, d) + 0.12, -1.1, 0.2) - me.pitch) * e
      solid.move(me, (dx / d) * go, (dz / d) * go, SLIM)
    }
    if (busy) { // turn to face whoever you are talking to
      const a = Math.atan2(me.x - busy.x, me.z - busy.z) - me.yaw, e = 1 - Math.exp(-dt * 6)
      const d = Math.max(0.6, Math.hypot(me.x - busy.x, me.z - busy.z)), face = floorAt(busy.x, busy.z) + busy.size * (busy.sit ? 1.2 : 1.6) - me.up - EYE - body.air
      // their face goes in the upper part of the view, above the words
      me.yaw += Math.atan2(Math.sin(a), Math.cos(a)) * e; me.pitch += (clamp(Math.atan2(face, d) - 0.17, -0.7, 0.2) - me.pitch) * e
      if (d < 1.35) solid.move(me, ((me.x - busy.x) / d) * dt * 0.8, ((me.z - busy.z) / d) * dt * 0.8, SLIM)
    }
    see()
  }
  /** Puts the eye in place and looks for something to reach for. */
  function see() {
    pose(P, turned)
    if (busy || lens.up) { target = null; hooks.aim(null, 0, 0); return }
    const w = canvas.clientWidth || 1, h = canvas.clientHeight || 1, aim = locked() || !pointer ? { x: w / 2, y: h / 2 } : pointer, tall = Math.tan((LENS * Math.PI) / 360)
    dir.set(((aim.x / w) * 2 - 1) * tall * (w / h), (1 - (aim.y / h) * 2) * tall, -1).normalize().applyQuaternion(turned)
    target = hooks.seek(P, dir)
    if (!target) { hooks.aim(null, 0, 0); return }
    to.copy(target.at).sub(P).applyQuaternion(q.copy(turned).invert())
    hooks.aim(target, ((to.x / -to.z / tall / (w / h) + 1) / 2) * w, ((1 - to.y / -to.z / tall) / 2) * h)
  }
  /** Where your eyes are and which way they point. */
  function pose(at: Vector3, turn: Quaternion) {
    dirAt(me.x, me.z, N)
    q.setFromUnitVectors(to.set(0, 1, 0), N)
    E.set(1, 0, 0).applyQuaternion(q); S.set(0, 0, 1).applyQuaternion(q)
    const calm = hooks.still() ? 0 : Math.min(1, pace.now), c = Math.cos(me.pitch), sn = Math.sin(me.yaw), cs = Math.cos(me.yaw)
    toWorld(me.x, me.z, me.up + EYE + toes + body.lift - body.duck * CROUCH + Math.cos(pace.stride * 2) * 0.02 * calm, at)
    at.addScaledVector(E, cs * Math.sin(pace.stride) * 0.012 * calm).addScaledVector(S, -sn * Math.sin(pace.stride) * 0.012 * calm)
    dir.copy(E).multiplyScalar(-sn * c).addScaledVector(S, -cs * c).addScaledVector(N, Math.sin(me.pitch))
    turn.setFromRotationMatrix(m.lookAt(at, to.copy(at).add(dir), N))
  }

  return {
    /** How much you startle animals. */
    get noise() { return body.duck > 0.5 ? 0.4 : pace.now < 0.12 ? 0.6 : running ? 1.35 : 1 },
    me, pace, body, step, lens, room: (x: number, z: number, r: number) => solid.free(x, z, r) && Math.hypot(x - me.x, z - me.z) > r + 0.3,
    /** Raises the camera to your eye, or puts it away. */
    raise(up: boolean) { if (up && (!on || busy || stare)) return; lens.up = up; lens.want = 1; goal = null },
    zoom(by: number) { if (lens.up) lens.want = clamp(lens.want * by, 1, ZOOM) },
    pose, act, free, lock,
    get on() { return on },
    /** Whether you point with the middle of the view, not with a free mouse. */
    get centred() { return locked() || !pointer },
    enter(at: Spot, yaw: number) {
      Object.assign(me, open(at), { yaw, pitch: -0.08 }); me.up = floorAt(me.x, me.z)
      Object.assign(lens, { up: false, zoom: 1, want: 1 })
      on = true; busy = goal = pointer = stare = null; toes = 0; pace.x = pace.z = pace.now = 0; held.clear(); since = 0; tapped = -9; running = leap = false; Object.assign(body, { air: 0, rise: 0, duck: 0, dip: 0, lift: 0, sway: 0 })
      addEventListener('keydown', keydown); addEventListener('keyup', keyup); addEventListener('blur', drop)
      lock()
    },
    leave() {
      lens.up = false; on = false; busy = goal = target = stare = null; free(); fingers.clear()
      removeEventListener('keydown', keydown); removeEventListener('keyup', keyup); removeEventListener('blur', drop)
      hooks.aim(null, 0, 0)
    },
    /** Stands still and looks down into something at height `h`; null lets you go again. */
    peer(at: typeof stare) { stare = at; goal = null; if (at) leap = false },
    /** Stands still and faces someone; null lets you go again. */
    face(at: typeof busy) { busy = at; goal = null; held.clear(); if (at) free() },
    down(e: PointerEvent) { if (!locked()) canvas.setPointerCapture(e.pointerId); /* a held mouse refuses this, and the click would be lost */ fingers.set(e.pointerId, { x: e.clientX, y: e.clientY }); moved = 0 },
    over(e: PointerEvent) {
      const b = canvas.getBoundingClientRect(), was = fingers.get(e.pointerId)
      if (locked()) { if (since > 0.25) look(-clamp(e.movementX, -120, 120) * 0.0021, -clamp(e.movementY, -120, 120) * 0.0021); return }
      pointer = e.pointerType === 'mouse' ? { x: e.clientX - b.left, y: e.clientY - b.top } : null
      if (!was) return
      const dx = e.clientX - was.x, dy = e.clientY - was.y
      moved += Math.abs(dx) + Math.abs(dy)
      if (moved > 5) look(dx * 0.0042, dy * 0.0042)
      was.x = e.clientX; was.y = e.clientY
    },
    up(e: PointerEvent) {
      if (!fingers.delete(e.pointerId) || e.type !== 'pointerup' || moved > 6 || busy) return
      if (lens.up) { hooks.shoot(); if (e.pointerType === 'mouse') lock(); return }
      if (locked()) { act(); return }
      const b = canvas.getBoundingClientRect()
      pointer = { x: e.clientX - b.left, y: e.clientY - b.top }; see()
      if (target) act()
      else if (e.pointerType === 'mouse' && canLock) lock()
      else { const g = hooks.ground(e.clientX, e.clientY); if (g) goal = { ...g, left: Math.min(14, 1.5 + Math.hypot(g.x - me.x, g.z - me.z) / WALK) } }
      if (e.pointerType !== 'mouse') pointer = null
    },
  }
}
/** Moves one camera pose smoothly into another. */
export function makeShift(camera: PerspectiveCamera) {
  const at = new Vector3(), turn = new Quaternion(), centre = new Vector3(0, -R, 0), live = new Vector3()
  let t = 1, lens = 44
  return {
    /** Remember this view, to glide on from it. */
    from(quick: boolean) { at.copy(camera.position); turn.copy(camera.quaternion); lens = camera.fov; t = quick ? 1 : 0 },
    step(dt: number) { t = Math.min(1, t + dt / 1.5) },
    get moving() { return t < 1 },
    blend() {
      if (t >= 1) return
      const k = smooth(0, 1, t)
      live.copy(camera.position)
      camera.position.lerpVectors(at, live, k)
      camera.position.addScaledVector(live.copy(camera.position).sub(centre).normalize(), Math.sin(k * Math.PI) * 1.5)
      camera.quaternion.slerpQuaternions(turn, camera.quaternion.clone(), k)
      camera.fov = lens + (camera.fov - lens) * k
    },
  }
}
