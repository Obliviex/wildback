// Walking through the city yourself, at eye height: where you stand, where you look and what is within reach.
import { FEEL, springy } from './feel.ts'
import { Matrix4, Quaternion, Vector3, type PerspectiveCamera } from 'three'
import { bed, clamp, dirAt, fromWorld, R, shore, smooth, toWorld, height } from './globe.ts'
import type { Body } from './creatures.ts'
import { deckAt, floorAt, type Spot } from './layout.ts'
import { boards, mayStep } from './pier.ts'
import type { Ride } from './rides.ts'
import { plan } from './plan.ts'
import { ease } from './reef.ts'
import { obstacles } from './walk.ts'

/** Something you could reach for. `at` is where it is in the world. */
export type Target = { kind: 'person' | 'animal' | 'bit' | 'junk' | 'bin' | 'spot' | 'ride' | 'shell' | 'door' | 'mail' | 'climb' | 'home'; id: number; name: string; at: Vector3; thing: unknown }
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
  /** In or out of the water: you start to swim or stand up again, your head goes under or comes up, or you push off with your arms. */
  wet(what: 'in' | 'out' | 'under' | 'up' | 'stroke' | 'gasp'): void
  /** Takes a photo, while the camera is up. */
  shoot(): void
  /** Whether a camera could float here, `up` over the ground. */
  airy(x: number, z: number, up: number): boolean
  /** You click while riding, or get off. */
  ring(r: Ride): void; off(r: Ride): void
}
const EYE = 1.17, SLIM = 0.24, WALK = 2.7, RUN = 4.8, SNEAK = 1.15, CROUCH = 0.42, STRIDE = 1.45
/** How fast you leave the ground, and how fast you are pulled back to it. A jump is about knee high. */
const SPRING = 3.6, PULL = 10.5
/** Swimming: how fast, how fast after a good run-up, how high your eyes float, how deep it has to be, and how many seconds a breath lasts. */
const SWIM = 2.9, GLIDE = 4.6, FLOAT = 0.27, WADE = -0.92, BREATH = 75
/** How wide you see when walking, in degrees. */
export const LENS = 60
/** How far the camera zooms. */
export const ZOOM = 9
const MOVES: Record<string, string> = { KeyW: 'on', ArrowUp: 'on', KeyS: 'back', ArrowDown: 'back', KeyA: 'left', KeyD: 'right', ArrowLeft: 'turnLeft', ArrowRight: 'turnRight', ShiftLeft: 'sneak', ShiftRight: 'sneak', Space: 'jump' }

/** A room to walk about in: how far you get, and how to see it. */
export type Den = { airy(x: number, y: number, z: number): boolean;  move(at: Spot, dx: number, dz: number, slim: number): void; seek(eye: Vector3, dir: Vector3): Target | null }
const BOARD = 1.03

export function makeVisitor(canvas: HTMLCanvasElement, hooks: Hooks) {
  const me = { x: 0, z: 0, yaw: 0, pitch: 0, up: 0 }, solid = obstacles(true), held = new Set<string>()
  /** How high off the ground you are, how fast you rise, how far you duck (0 to 1) and how much the landing bends your knees.
   *  Your eyes follow all that softly: `lift` is where they are and `sway` how fast they move, so no landing or leap jerks the view. */
  const tips = springy(FEEL.foot), nods = springy(FEEL.foot), list = { roll: 0, nod: 0, x: 0, z: 0 }
  const body = { air: 0, rise: 0, duck: 0, dip: 0, lift: 0, sway: 0 }
  /** In the water. `y` is how high your eyes are over the surface, `v*` how you are drifting, `air` what is left of your breath, `arms` where your arms are in their stroke. */
  const swim = { on: false, y: 0, vx: 0, vy: 0, vz: 0, air: 1, arms: 0, push: 0, long: 0 }
  /** How high your feet stand: on the sea floor while you wade. */
  const footing = (x: number, z: number) => stage(x, z) ?? over(x, z) ?? (shore(x, z) < 1 ? bed(x, z) : plan.kind === 'river' ? Math.max(0, height(x, z)) : floorAt(x, z))
  /** The deck of a long bridge, if you are up on it and not below. */
  const over = (x: number, z: number) => { if (plan.kind !== 'river') return undefined; const d = deckAt(x, z); return d !== undefined && me.up + body.air > d - 0.5 ? d : undefined }
  /** The boards of a pier, if your feet are high enough to be on them and not underneath. */
  const stage = (x: number, z: number) => { const b = boards(x, z); return b !== undefined && me.up + body.air > b - 0.42 ? b : undefined }
  /** Takes a step on land or on a pier. */
  function walk(dx: number, dz: number) {
    solid.at.low = plan.kind === 'river' && deckAt(me.x, me.z) !== undefined && over(me.x, me.z) === undefined
    const to = { x: me.x + dx, z: me.z + dz }, up = stage(me.x, me.z), b = boards(to.x, to.z)
    if (up === undefined && b === undefined) return solid.move(me, dx, dz, SLIM, 'sea')
    if (up === undefined && stage(to.x, to.z) === undefined) { // under the pier, if there is room for your head
      return b! - bed(to.x, to.z) > 1.5 && solid.move(me, dx, dz, SLIM, 'sea')
    }
    if (!mayStep(me, to, SLIM)) return false
    if (b === undefined || b < BOARD) return solid.move(me, dx, dz, SLIM, 'sea') // the ramp, and off it
    me.x = to.x; me.z = to.z
    return true
  }
  /** What you ride, and the room you are in: there, `den` is where you stand. */
  let ride: Ride | null = null, room: Den | null = null
  const den = { x: 0, z: 0 }
  /** Something to stand still and look down into, and how far you are up on your toes. */
  let stare: (Spot & { h: number }) | null = null, toes = 0
  let tapped = -9, running = false, leap = false
  /** The camera: whether it is up, how far it is zoomed, and how far it is about to be. */
  const lens = { up: false, zoom: 1, want: 1 }
  const pace = { x: 0, z: 0, now: 0, stride: 0 }, P = new Vector3(), N = new Vector3(), E = new Vector3(), S = new Vector3(), dir = new Vector3(), q = new Quaternion(), turned = new Quaternion(), m = new Matrix4(), to = new Vector3()
  let on = false, busy: (Spot & { size: number; sit: number }) | null = null, target: Target | null = null, goal: (Spot & { left: number; then?: Target }) | null = null, pointer: { x: number; y: number } | null = null, moved = 0, since = 0, canLock = true
  /** Seeing yourself from behind: whether you want to, how far that has got, and how far back the camera is. */
  const back = { on: false, t: 0, far: 0, near: false }, eye = new Vector3(), side = new Vector3(), spot = new Vector3()
  const fingers = new Map<number, { x: number; y: number }>(), locked = () => document.pointerLockElement === canvas

  /** The nearest spot to this one with room to stand. */
  function open(at: Spot): Spot {
    for (let r = 0; r < 30; r += 0.4) for (let i = 0, n = Math.max(1, Math.round(r * 8)); i < n; i++) { const a = (i / n) * 6.283, x = at.x + Math.cos(a) * r, z = at.z + Math.sin(a) * r; if (solid.free(x, z, SLIM + 0.1)) return { x, z } }
    return at
  }
  function look(dx: number, dy: number) {
    if (busy || stare) return
    me.yaw += dx / lens.zoom; me.pitch = clamp(me.pitch + dy / lens.zoom, swim.on ? -1.45 : -1.25, swim.on ? 1.45 : 1.1)
  }
  function lock() {
    if (!canLock || locked()) return
    try { void Promise.resolve(canvas.requestPointerLock()).catch(() => { canLock = false }) } catch { canLock = false }
  }
  const free = () => { if (locked()) document.exitPointerLock(); held.clear() }
  function act(t = target) { if (lens.up) { hooks.shoot(); return } if (ride) { hooks.ring(ride); return } if (t && !busy && !stare) hooks.act(t) }

  const keydown = (e: KeyboardEvent) => {
    if (e.metaKey || e.ctrlKey || e.altKey || (e.target as HTMLElement).closest?.('input, dialog, webview')) return
    const k = MOVES[e.code]
    if (k) {
      if (k === 'jump') { if (busy) return; e.preventDefault(); if (!e.repeat) leap = !body.air || body.air < 0.15 } else goal = null
      if (k === 'on' && !e.repeat) { running = since - tapped < 0.32; tapped = since } // tap forward twice to run
      held.add(k)
      if (e.code.startsWith('Arrow')) e.preventDefault()
    }
    else if ((e.code === 'KeyE' || (e.code === 'Enter' && !(e.target as HTMLElement).closest?.('button'))) && !e.repeat) { if (ride && e.code === 'KeyE' && !lens.up) hooks.off(ride); else act() }
  }
  const keyup = (e: KeyboardEvent) => { const k = MOVES[e.code]; if (!k) return; held.delete(k); if (k === 'on') running = false }
  const drop = () => { held.clear(); running = false }

  /** One moment of swimming. You go where you look; Space takes you up and Shift takes you down. */
  function paddle(dt: number) {
    solid.at.low = true
    const turn = (held.has('turnLeft') ? 1 : 0) - (held.has('turnRight') ? 1 : 0)
    if (turn) look(turn * dt * 2.1, 0)
    goal = null; leap = false
    const under = swim.y < 0, f = (held.has('on') ? 1 : 0) - (held.has('back') ? 0.7 : 0), s = ((held.has('right') ? 1 : 0) - (held.has('left') ? 1 : 0)) * 0.8
    const steep = under || me.pitch < -0.42 ? me.pitch : 0, c = Math.cos(steep), sn = Math.sin(me.yaw), cs = Math.cos(me.yaw), l = Math.max(1, Math.hypot(f, s))
    swim.long = f > 0 ? swim.long + dt : 0
    const fast = SWIM + (GLIDE - SWIM) * smooth(1.2, 3.4, swim.long)
    let wx = ((-sn * f * c + cs * s) / l) * fast, wz = ((-cs * f * c - sn * s) / l) * fast, wy = ((Math.sin(steep) * f) / l) * fast + ((held.has('jump') ? 1 : 0) - (held.has('sneak') ? 1 : 0)) * 2.3
    if (swim.air <= 0) wy = 3.2 // out of breath: up you go
    if (busy || stare) wx = wz = wy = 0
    const k = 1 - Math.exp(-dt * 2.6)
    swim.vx += (wx - swim.vx) * k; swim.vz += (wz - swim.vz) * k; swim.vy += (wy - swim.vy) * k
    const was = { x: me.x, z: me.z }, wasY = swim.y
    // the pull of each stroke
    const pull = hooks.still() ? 1 : 1 + 0.16 * Math.sin(swim.arms * 6.283 - 1.2) * Math.min(1, l * Math.abs(f))
    me.x += swim.vx * dt * pull; me.z += swim.vz * dt * pull; swim.y += swim.vy * dt
    // at the surface you bob; you only go under when you mean to
    if (!under && wy >= -0.2) { swim.y += (FLOAT + (hooks.still() ? 0 : Math.sin(since * 1.7) * 0.035) - swim.y) * (1 - Math.exp(-dt * 6)); swim.vy = Math.max(swim.vy, 0) * 0.5 }
    if (swim.y > -0.3 && swim.y < 0.2 && Math.abs(swim.vy) > 0.05) swim.y += Math.sign(swim.vy) * dt * 2.4 // never half in and half out for long
    swim.y = Math.min(swim.y, FLOAT + 0.05)
    if (swim.y > -1.1) { const to = { x: me.x, z: me.z }; Object.assign(me, was); if (!solid.move(me, to.x - was.x, to.z - was.z, SLIM, 'sea') && !solid.move(me, to.x - was.x, 0, SLIM, 'sea')) solid.move(me, 0, to.z - was.z, SLIM, 'sea') }
    const p = { x: me.x, y: swim.y, z: me.z }; ease(p, 0.42)
    if (p.y !== swim.y || p.x !== me.x) { me.x = p.x; me.z = p.z; swim.y = Math.min(p.y, FLOAT) }
    const r = Math.hypot(me.x, me.z); if (r > 106) { me.x *= 106 / r; me.z *= 106 / r }
    const floor = bed(me.x, me.z)
    if (swim.y < floor + 0.5) { if (floor + 0.5 > FLOAT) { swim.y = FLOAT } else swim.y += (floor + 0.5 - swim.y) * (1 - Math.exp(-dt * 14)) }
    if ((wasY < 0) !== (swim.y < 0)) { hooks.wet(swim.y < 0 ? 'under' : 'up'); if (swim.y >= 0 && swim.air < 0.3) hooks.wet('gasp') }
    swim.air = clamp(swim.air + (swim.y < 0 ? -dt / BREATH : dt / 2.2))
    const go = Math.hypot(swim.vx, swim.vz, swim.vy), beat = swim.arms
    swim.push += (clamp(go / SWIM, 0, 1.4) - swim.push) * Math.min(1, dt * 5)
    swim.arms += dt * (0.16 + 0.62 * Math.min(1.2, swim.push))
    if (Math.floor(beat + 0.55) !== Math.floor(swim.arms + 0.55) && swim.push > 0.35) hooks.wet('stroke')
    pace.now = 0; pace.x = pace.z = 0; body.air = body.rise = body.dip = body.duck = body.lift = body.sway = 0
    if (floor > WADE + 0.12 && swim.y > -0.1) { swim.on = false; me.up = floor; body.lift = swim.y - floor - EYE; me.pitch = clamp(me.pitch, -1.25, 1.1); hooks.wet('out') }
    see()
  }
  /** One moment of riding. The mouse looks about; W and S set the pace and A and D steer. */
  function drive(dt: number) {
    const r = ride!, was = r.turn, side = (held.has('left') || held.has('turnLeft') ? 1 : 0) - (held.has('right') || held.has('turnRight') ? 1 : 0)
    goal = null; leap = false
    r.drive(dt, { on: (held.has('on') ? 1 : 0) - (held.has('back') ? 1 : 0), side, fast: running, look: me.yaw + Math.PI, still: hooks.still() })
    me.yaw += Math.atan2(Math.sin(r.turn - was), Math.cos(r.turn - was))
    me.x = r.seat.x; me.z = r.seat.z; me.up = r.seat.h - EYE
    pace.now = 0; Object.assign(body, { air: 0, rise: 0, duck: 0, dip: 0, lift: 0, sway: 0 })
    see()
  }
  /** One moment indoors. */
  function pad(dt: number) {
    const turn = (held.has('turnLeft') ? 1 : 0) - (held.has('turnRight') ? 1 : 0)
    if (turn) look(turn * dt * 2.1, 0)
    goal = null; leap = false
    const f = (held.has('on') ? 1 : 0) - (held.has('back') ? 1 : 0), s = (held.has('right') ? 1 : 0) - (held.has('left') ? 1 : 0), l = Math.max(1, Math.hypot(f, s)), fast = held.has('sneak') ? SNEAK : 1.9
    const sx = -Math.sin(me.yaw), sz = -Math.cos(me.yaw), k = 1 - Math.exp(-dt * 11), was = { ...den }, beat = Math.floor(pace.stride / Math.PI)
    pace.x += (((sx * f - sz * s) / l) * fast - pace.x) * k; pace.z += (((sz * f + sx * s) / l) * fast - pace.z) * k
    room!.move(den, pace.x * dt, pace.z * dt, SLIM)
    const went = Math.hypot(den.x - was.x, den.z - was.z)
    pace.stride += (went / STRIDE) * Math.PI * 2; if (Math.floor(pace.stride / Math.PI) !== beat) hooks.stepped()
    pace.now += (clamp(went / Math.max(dt, 0.001) / WALK, 0, 1) - pace.now) * Math.min(1, dt * 9)
    see()
  }
  function step(dt: number) {
    if (!on) return
    since += dt; back.t += ((back.on && !lens.up ? 1 : 0) - back.t) * (hooks.still() ? 1 : 1 - Math.exp(-dt * 7)); if (Math.abs(back.t - (back.on ? 1 : 0)) < 0.004 && !lens.up) back.t = back.on ? 1 : 0; settle(dt)
    lens.zoom += (lens.want - lens.zoom) * (1 - Math.exp(-dt * 11)); if (Math.abs(lens.zoom - lens.want) < 0.004) lens.zoom = lens.want
    if (ride) { drive(dt); return }
    if (room) { pad(dt); return }
    if (swim.on) { paddle(dt); return }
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
    const l = Math.hypot(wx, wz), fast = l ? ((held.has('sneak') ? SNEAK : running ? RUN : WALK) * (1 - 0.45 * smooth(-0.15, -0.8, me.up))) / Math.max(1, l) : 0, k = 1 - Math.exp(-dt * (body.air ? 3 : 11))
    pace.x += (wx * fast - pace.x) * k; pace.z += (wz * fast - pace.z) * k
    const wasX = me.x, wasZ = me.z
    for (let i = 0; i < 2; i++) {
      const dx = (pace.x * dt) / 2, dz = (pace.z * dt) / 2
      if (Math.hypot(dx, dz) < 1e-5) break
      if (!walk(dx, dz) && !walk(dx, 0)) walk(0, dz)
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
    { // your head leans into a turn, dips a little when you stop and lifts when you set off
      const sn = Math.sin(me.yaw), cs = Math.cos(me.yaw), ax = dt > 0 ? (pace.x - list.x) / dt : 0, az = dt > 0 ? (pace.z - list.z) / dt : 0, calm = hooks.still() || busy ? 0 : 1
      list.x = pace.x; list.z = pace.z; list.roll = calm * tips.to(clamp(-(ax * cs - az * sn), -9, 9) * FEEL.foot.lean * 0.5 - (pace.x * cs - pace.z * sn) * FEEL.foot.lean, dt); list.nod = calm * nods.to(clamp(-(ax * sn + az * cs), -12, 12) * FEEL.foot.dive, dt)
    }
    pace.now += (clamp(went / Math.max(dt, 0.001) / WALK, 0, 1.4) - pace.now) * Math.min(1, dt * 9)
    const feet = footing(me.x, me.z), drop = me.up - feet
    if (drop > 0.5 && !busy && !stare) { me.up = feet; body.air += drop; body.lift += drop } // off the end of a pier
    else me.up += (feet - me.up) * (1 - Math.exp(-dt * 13))
    if (feet < WADE && me.up + body.air < -0.35 && !busy && !stare) { // out of your depth
      Object.assign(swim, { on: true, y: Math.max(0.1, me.up + EYE + body.lift), vx: pace.x, vz: pace.z, vy: 0, air: 1, long: 0, push: 0.5 }); running = leap = false
      if (body.air > 0) hooks.wet('under'); hooks.wet('in')
    }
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
    if (busy || lens.up || ride) { target = null; hooks.aim(null, 0, 0); return }
    const w = canvas.clientWidth || 1, h = canvas.clientHeight || 1, aim = locked() || !pointer ? { x: w / 2, y: h / 2 } : pointer, tall = Math.tan((LENS * Math.PI) / 360)
    dir.set(((aim.x / w) * 2 - 1) * tall * (w / h), (1 - (aim.y / h) * 2) * tall, -1).normalize().applyQuaternion(turned)
    if (back.t > 0.01) dir.multiplyScalar(back.far + 2).add(P).sub(eye).normalize() // from your own eyes to what the middle of the view is on
    target = (room ?? hooks).seek(back.t > 0.01 ? eye : P, dir)
    if (!target) { hooks.aim(null, 0, 0); return }
    to.copy(target.at).sub(P).applyQuaternion(q.copy(turned).invert())
    hooks.aim(target, ((to.x / -to.z / tall / (w / h) + 1) / 2) * w, ((1 - to.y / -to.z / tall) / 2) * h)
  }
  /** How far behind you the camera would like to be, over your head and to the side. */
  const wish = () => (ride?.kind === 'boat' ? [6.2, 1.5, 0] : ride ? [3.3, 0.55, 0] : busy ? [1.25, 0.12, 0.62] : room ? [2.1, 0.22, 0.2] : swim.on ? [2.9, 0.42, 0] : [2.9, 0.14, 0.42])
  let reach = 0
  const settle = (dt: number) => { reach += (wish()[0] - reach) * (1 - Math.exp(-dt * 6)) }
  /** Moves the camera from your eyes to a spot behind your back, as far as there is room for it. */
  function behind(at: Vector3, turn: Quaternion, floor: (x: number, z: number) => number) {
    eye.copy(at)
    back.near = false
    if (back.t < 0.01) { back.far = 0; return }
    const [, over, right] = wish(), up = side.set(0, 0, 0).copy(N), t = back.t
    dir.set(0, 0, 1).applyQuaternion(turn); E.set(1, 0, 0).applyQuaternion(turn)
    const ok = (p: Vector3) => {
      if (room) return room.airy(p.x, p.y, p.z)
      const [x, z] = fromWorld(p), h = Math.hypot(p.x, p.y + R, p.z) - R
      if (swim.on) return swim.y < 0 ? h < -0.22 && h > bed(x, z) + 0.25 : h > 0.24 && h > bed(x, z) + 0.25
      const low = Math.max(0.12, floor(x, z))
      return h > low + 0.2 && hooks.airy(x, z, h - low)
    }
    // first up and to the side, then back, stopping before anything solid
    const rise = over * t, off = right * t
    let k = 1; for (; k > 0; k -= 0.25) if (ok(spot.copy(eye).addScaledVector(up, rise * k).addScaledVector(E, off * k))) break
    at.copy(eye).addScaledVector(up, rise * Math.max(0, k)).addScaledVector(E, off * Math.max(0, k))
    const want = reach * t
    let far = 0
    for (let d = 0.12; d <= want + 0.001; d += 0.12) { if (!ok(spot.copy(at).addScaledVector(dir, d))) break; far = d }
    if (want - far < 0.13) far = want
    back.far = far
    at.addScaledVector(dir, far)
    back.near = far < 0.55
  }
  /** Where your eyes are and which way they point, or where the camera behind you is. */
  function pose(at: Vector3, turn: Quaternion) { gaze(at, turn); behind(at, turn, (x, z) => Math.max(floorAt(x, z), me.up > 0.5 ? boards(x, z) ?? -9 : -9)) }
  function gaze(at: Vector3, turn: Quaternion) {
    if (room) {
      const calm = hooks.still() ? 0 : Math.min(1, pace.now), c = Math.cos(me.pitch)
      at.set(den.x, EYE + 0.03 + Math.cos(pace.stride * 2) * 0.012 * calm, den.z)
      turn.setFromRotationMatrix(m.lookAt(at, to.set(at.x - Math.sin(me.yaw) * c, at.y + Math.sin(me.pitch), at.z - Math.cos(me.yaw) * c), N.set(0, 1, 0)))
      return
    }
    dirAt(me.x, me.z, N)
    q.setFromUnitVectors(to.set(0, 1, 0), N)
    E.set(1, 0, 0).applyQuaternion(q); S.set(0, 0, 1).applyQuaternion(q)
    const calm = hooks.still() ? 0 : Math.min(1, pace.now), c = Math.cos(me.pitch), sn = Math.sin(me.yaw), cs = Math.cos(me.yaw)
    if (swim.on) toWorld(me.x, me.z, swim.y, at); else toWorld(me.x, me.z, me.up + EYE + toes + body.lift - body.duck * CROUCH + Math.cos(pace.stride * 2) * 0.02 * calm, at)
    at.addScaledVector(E, cs * Math.sin(pace.stride) * 0.012 * calm).addScaledVector(S, -sn * Math.sin(pace.stride) * 0.012 * calm)
    dir.copy(E).multiplyScalar(-sn * c).addScaledVector(S, -cs * c).addScaledVector(N, Math.sin(me.pitch))
    turn.setFromRotationMatrix(m.lookAt(at, to.copy(at).add(dir), N))
    if (!ride && !swim.on && (list.roll || list.nod)) turn.multiply(q.setFromAxisAngle(to.set(0, 0, 1), list.roll)).multiply(q.setFromAxisAngle(to.set(1, 0, 0), list.nod))
    if (ride) turn.multiply(q.setFromAxisAngle(to.set(0, 0, 1), ride.seat.lean)); else if (swim.on && !hooks.still()) turn.multiply(q.setFromAxisAngle(to.set(0, 0, 1), clamp((swim.vx * cs - swim.vz * sn) * -0.022, -0.09, 0.09) + Math.sin(swim.arms * 6.283) * 0.006 * swim.push)) // you lean into it
  }

  return {
    /** How much you startle animals. */
    get noise() { return ride ? 1.2 : swim.on ? 0.7 : body.duck > 0.5 ? 0.4 : pace.now < 0.12 ? 0.6 : running ? 1.35 : 1 },
    me, pace, body, step, lens, swim,
    /** Whether your eyes are under the surface. */
    get under() { return on && swim.on && swim.y < 0 },
    room: (x: number, z: number, r: number) => solid.free(x, z, r) && Math.hypot(x - me.x, z - me.z) > r + 0.3,
    /** What you are riding. Getting on sits you down facing ahead; getting off puts you on the ground at `at`, or in the water. */
    get ride() { return ride },
    mount(r: Ride) { ride = r; goal = null; running = false; swim.on = false; me.yaw = r.turn + Math.PI; me.pitch = -0.12; me.x = r.seat.x; me.z = r.seat.z },
    dismount(at: Spot & { up?: number; swim?: boolean }) {
      ride = null; me.x = at.x; me.z = at.z; pace.x = pace.z = pace.now = 0; running = false
      if (at.swim) { Object.assign(swim, { on: true, y: FLOAT, vx: 0, vy: -0.4, vz: 0, air: 1, long: 0, push: 0.3 }); hooks.wet('in') }
      else { me.up = at.up ?? footing(at.x, at.z); Object.assign(swim, { on: false }) }
    },
    /** Out of the water and onto something. */
    climb(at: Spot & { up: number }) { swim.on = false; me.x = at.x; me.z = at.z; body.lift = swim.y - at.up - EYE; me.up = at.up; hooks.wet('out') },
    /** Goes into a room, or back out of it. */
    get den() { return room ? den : null },
    settle(r: Den | null, at: Spot, yaw: number) { room = r; pace.x = pace.z = pace.now = 0; me.yaw = yaw; me.pitch = -0.05; if (r) Object.assign(den, { x: at.x, z: at.z }); else { me.x = at.x; me.z = at.z; me.up = floorAt(at.x, at.z) } },
    solid,
    /** Seeing yourself from behind. */
    get outside() { return back.on }, set outside(v: boolean) { back.on = v },
    /** Whether there is somebody to see: the camera is far enough away. */
    get seen() { return on && back.t > 0.3 && !back.near && !lens.up },
    get stance() { return { speed: pace, boost: running } },
    /** Raises the camera to your eye, or puts it away. */
    raise(up: boolean) { if (up && (!on || busy || stare || room)) return; lens.up = up; lens.want = 1; goal = null },
    zoom(by: number) { if (lens.up) lens.want = clamp(lens.want * by, 1, ZOOM) },
    pose, act, free, lock,
    get on() { return on },
    /** Whether you point with the middle of the view, not with a free mouse. */
    get centred() { return locked() || !pointer },
    enter(at: Spot, yaw: number) {
      Object.assign(me, open(at), { yaw, pitch: -0.08 }); me.up = floorAt(me.x, me.z); Object.assign(swim, { on: false, y: 0, air: 1, push: 0 })
      Object.assign(lens, { up: false, zoom: 1, want: 1 })
      ride = null; room = null; back.t = back.on ? 1 : 0; reach = 2.9
      on = true; busy = goal = pointer = stare = null; toes = 0; pace.x = pace.z = pace.now = 0; held.clear(); since = 0; tapped = -9; running = leap = false; Object.assign(body, { air: 0, rise: 0, duck: 0, dip: 0, lift: 0, sway: 0 })
      addEventListener('keydown', keydown); addEventListener('keyup', keyup); addEventListener('blur', drop)
      lock()
    },
    leave() {
      lens.up = false; on = false; swim.on = false; ride = null; room = null; busy = goal = target = stare = null; free(); fingers.clear()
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
      if (target || ride) act()
      else if (e.pointerType === 'mouse' && canLock) lock()
      else if (!swim.on && !ride && !room) { const g = hooks.ground(e.clientX, e.clientY); if (g) goal = { ...g, left: Math.min(14, 1.5 + Math.hypot(g.x - me.x, g.z - me.z) / WALK) } }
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
