// What you can ride: bicycles that stand about the city, and a little sailing boat moored at the pier.
import { FEEL, springy } from './feel.ts'
import { plan } from './plan.ts'
import { BufferAttribute, BufferGeometry, DataTexture, DoubleSide, Euler, Group, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, LinearFilter, PlaneGeometry, Quaternion, TorusGeometry, Vector3 } from 'three'
import { bed, brook, clamp, height, mix, rng, shore, smooth, stand } from './globe.ts'
import { fist, forearm, WRIST } from './hand.ts'
import { material } from './heal.ts'
import { floorAt, LIGHTHOUSE, PIERS, PLAZA, ROADS, roadDistance, type Spot } from './layout.ts'
import { BOARDS, HEAD, landing, touches } from './pier.ts'
import { ease } from './reef.ts'
import { Shape, type V3 } from './shape.ts'
import type { obstacles } from './walk.ts'

/** What you do while riding. `side` is 1 for left, `look` the way you look. */
export type Keys = { on: number; side: number; fast: boolean; look: number; still: boolean }
export type Ride = {
  kind: 'bike' | 'boat'; name: string; group: Group; x: number; z: number; turn: number; speed: number
  /** Where your eyes are while you ride, how high over the sea, and how far you lean. */
  seat: { x: number; z: number; h: number; lean: number }
  /** Where the rider sits, for the view from outside. */
  rider: { x: number; z: number; h: number; tilt: number }
  drive(dt: number, k: Keys): void
  /** How far round the pedals are. */
  pedal: number
  /** Somebody sits on it, or has got off. */
  ridden: boolean
  /** Where you end up when you get off. */
  leave(): Spot & { up?: number; swim?: boolean }
  /** For bumping into: half its length and half its width. */
  half: number; wide: number
}
type World = {
  solid: ReturnType<typeof obstacles>
  /** Whether a person or an animal stands this close to a spot. */
  someone(x: number, z: number, room: number): boolean
  /** Boats that are not yours. */
  boats: Spot[]
  bump(r: Ride, hard: number): void
  splash(x: number, z: number, big: number): void
  /** Water thrown up along a hull: from where, which way, and how hard. */
  spray?(x: number, z: number, h: number, dx: number, dz: number, up: number, n: number, loose: number): void
}
const UP = new Vector3(0, 1, 0), wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a))
const from = new Vector3(), to = new Vector3(), q = new Quaternion(), e = new Euler(), m = new Matrix4()
/** A round bar from one point to another. */
function rod(s: Shape, color: string, a: V3, b: V3, r: number, top = r, sides = 8) {
  from.set(...a); to.set(...b).sub(from)
  const long = to.length()
  e.setFromQuaternion(q.setFromUnitVectors(UP, to.divideScalar(long)))
  return s.tube(color, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2], r, long, top, sides, [e.x, e.y, e.z])
}
/** A bent bar through several points, with a ball at every bend. */
function bar(s: Shape, color: string, line: V3[], r: number) { line.forEach((p, i) => { if (i) rod(s, color, line[i - 1], p, r); if (i && i < line.length - 1) s.ball(color, p, [r, r, r]) }); return s }
/** Part of a hoop standing in line with the bike. */
const hoop = (r: number, t: number, sides: number, steps: number, start = 0, arc = 6.2832) => new TorusGeometry(r, t, sides, steps, arc).rotateZ(start).rotateY(-Math.PI / 2)

// ---- Bicycles ----
export const TYRE = '#2b2a2c', CHROME = '#b9bdba', LEATHER = '#8a5530', CANE = '#c99b5f', WHEEL = 0.27
export function wheel() {
  const s = new Shape(true)
  s.add(hoop(0.252, 0.018, 7, 30), TYRE).add(hoop(0.252, 0.0135, 4, 30).scale(1.5, 0.98, 0.98), '#e9dfc8').add(hoop(0.23, 0.009, 5, 30), CHROME)
  s.tube(CHROME, [0, 0, 0], 0.02, 0.07, 0.02, 9, [0, 0, Math.PI / 2])
  for (const k of [-1, 1]) s.tube(CHROME, [k * 0.022, 0, 0], 0.03, 0.006, 0.03, 10, [0, 0, Math.PI / 2])
  for (let i = 0; i < 20; i++) { const a = (i / 20) * 6.2832, b = a + (i % 4 < 2 ? 0.5 : -0.5), k = i % 2 ? 0.022 : -0.022; rod(s, '#cfd2cf', [k, Math.sin(b) * 0.028, Math.cos(b) * 0.028], [k * 0.15, Math.sin(a) * 0.228, Math.cos(a) * 0.228], 0.0018, 0.0018, 3) }
  return s.build()
}
export const HEADSET: V3 = [0, 0.66, 0.27]
export function frame(color: string) {
  const s = new Shape(true), B: V3 = [0, 0.245, -0.06], S: V3 = [0, 0.6, -0.19], R: V3 = [0, WHEEL, -0.4], H = HEADSET
  rod(s, color, [0, 0.56, 0.3], [0, 0.73, 0.245], 0.021) // head tube
  rod(s, color, [0, 0.6, 0.288], B, 0.0165); bar(s, color, [[0, 0.68, 0.262], [0, 0.44, 0.06], [0, 0.4, -0.115]], 0.0135) // the low, step-through bars
  rod(s, color, B, S, 0.0165); rod(s, CHROME, S, [0, 0.7, -0.225], 0.012)
  for (const k of [-1, 1]) { rod(s, color, [k * 0.022, B[1], B[2]], [k * 0.045, R[1], R[2]], 0.0095); rod(s, color, [k * 0.014, S[1] - 0.02, S[2]], [k * 0.045, R[1], R[2]], 0.0085) }
  s.tube(color, B, 0.027, 0.09, 0.027, 10, [0, 0, Math.PI / 2])
  // the saddle: broad at the back, two coil springs under it
  s.ball(LEATHER, [0, 0.735, -0.27], [0.092, 0.03, 0.075]).ball(LEATHER, [0, 0.732, -0.2], [0.05, 0.027, 0.105]).ball(LEATHER, [0, 0.728, -0.125], [0.024, 0.02, 0.045])
  for (const k of [-1, 1]) for (let i = 0; i < 4; i++) s.add(new TorusGeometry(0.015, 0.003, 4, 9).rotateX(Math.PI / 2), CHROME, [k * 0.05, 0.672 + i * 0.012, -0.29])
  bar(s, CHROME, [[-0.05, 0.668, -0.29], [0, 0.69, -0.2], [0.05, 0.668, -0.29]], 0.004)
  // mudguard, rack and light at the back
  s.add(hoop(0.292, 0.012, 5, 18, 0.35, 2.75).scale(2.4, 1, 1), color, [0, WHEEL, -0.4])
  for (const k of [-1, 1]) { rod(s, CHROME, [k * 0.055, R[1], R[2]], [k * 0.07, 0.6, -0.55], 0.005); rod(s, CHROME, [k * 0.07, 0.6, -0.22], [k * 0.07, 0.6, -0.66], 0.006) }
  for (let i = 0; i < 5; i++) rod(s, CHROME, [-0.07, 0.6, -0.27 - i * 0.09], [0.07, 0.6, -0.27 - i * 0.09], 0.004, 0.004, 5)
  s.ball('#c2362b', [0, 0.53, -0.69], [0.022, 0.028, 0.014])
  // chain, its guard, and the stand
  s.box(color, [0.052, 0.262, -0.2], [0.008, 0.055, 0.3], [-0.07, 0, 0]).tube(color, [0.052, 0.247, -0.06], 0.062, 0.008, 0.062, 16, [0, 0, Math.PI / 2])
  rod(s, '#4a4643', [0.046, 0.215, -0.08], [0.046, 0.245, -0.39], 0.0035, 0.0035, 4)
  // a tartan blanket rolled up on the rack
  s.tube('#a5523f', [0, 0.65, -0.47], 0.05, 0.22, 0.05, 12, [0, 0, Math.PI / 2]); for (const k of [-0.07, 0, 0.07]) s.tube('#e2c98f', [k, 0.65, -0.47], 0.0512, 0.012, 0.0512, 12, [0, 0, Math.PI / 2]); for (const k of [-0.085, 0.085]) s.tube(LEATHER, [k, 0.65, -0.47], 0.053, 0.014, 0.053, 12, [0, 0, Math.PI / 2])
  void H
  return s.build()
}
const GRIPS: V3[] = [[-0.245, 0.27, -0.2], [0.245, 0.27, -0.2]]
/** Everything that turns with the handlebars, measured from the top of the frame. */
export function front(color: string) {
  const s = new Shape(true), hub: V3 = [0, WHEEL - 0.66, 0.12]
  for (const k of [-1, 1]) { bar(s, color, [[k * 0.02, -0.08, 0.03], [k * 0.043, -0.14, 0.045], [k * 0.043, hub[1], hub[2]]], 0.011); rod(s, CHROME, [k * 0.055, hub[1], hub[2]], [k * 0.13, 0.055, 0.14], 0.0045, 0.0045, 5) }
  s.tube(color, [0, -0.085, 0.03], 0.024, 0.03, 0.024, 9)
  s.add(hoop(0.292, 0.012, 5, 16, 0.55, 2.5).scale(2.4, 1, 1), color, hub)
  rod(s, CHROME, [0, 0, 0], [0, 0.26, -0.035], 0.0125)
  for (const k of [-1, 1]) {
    bar(s, CHROME, [[0, 0.26, -0.035], [k * 0.09, 0.275, -0.02], [k * 0.19, 0.285, -0.055], [k * 0.235, 0.28, -0.12], [k * 0.245, 0.27, -0.26]], 0.0105)
    rod(s, LEATHER, [k * 0.243, 0.274, -0.155], [k * 0.246, 0.268, -0.27], 0.0165, 0.0165, 10); s.ball('#5d3a22', [k * 0.246, 0.268, -0.27], [0.018, 0.018, 0.008])
    bar(s, CHROME, [[k * 0.215, 0.27, -0.085], [k * 0.262, 0.245, -0.13], [k * 0.272, 0.236, -0.21]], 0.0045) // brakes and their cables
    bar(s, TYRE, [[k * 0.215, 0.268, -0.085], [k * 0.15, 0.31, 0.03], [k * 0.06, 0.22, 0.06], [k * 0.012, 0.02, 0.05]], 0.003)
  }
  // the bell
  s.ball(CHROME, [0.12, 0.312, -0.028], [0.027, 0.018, 0.027]).ball('#8f938f', [0.12, 0.329, -0.028], [0.006, 0.005, 0.006]).box('#5d615e', [0.146, 0.303, -0.045], [0.026, 0.004, 0.008], [0, 0.5, 0])
  // a wicker basket, woven round thin canes
  const bz = 0.17, by = 0.055, bh = 0.19
  const edge = (t: number, y: number): V3 => { const a = t * 6.2832, f = 0.86 + 0.14 * (y / bh), c = Math.cos(a), n = Math.sin(a), p = 0.5; return [Math.sign(c) * Math.abs(c) ** p * 0.165 * f, by + y, bz + Math.sign(n) * Math.abs(n) ** p * 0.115 * f] }
  const N = 30
  for (let y = 0; y <= 10; y++) for (let i = 0; i < N; i++) { const o = ((i + y) % 2 ? 1 : -1) * 0.0035, a = edge(i / N, (y / 10) * bh), b = edge((i + 1) / N, (y / 10) * bh); a[0] += Math.sign(a[0]) * o; b[0] -= Math.sign(b[0]) * o; rod(s, y === 10 ? '#a87840' : (i + y) % 3 ? CANE : '#b98a4c', a, b, y === 10 ? 0.0095 : 0.0062, undefined, 4) }
  for (let i = 0; i < N; i += 2) rod(s, '#a87840', edge(i / N, 0), edge(i / N, bh), 0.0045, 0.0045, 4)
  s.box('#a87840', [0, by, bz], [0.27, 0.008, 0.18])
  s.ball('#d8a24a', [-0.06, by + 0.05, bz], [0.045, 0.045, 0.045]).ball('#c96f3a', [0.03, by + 0.045, bz + 0.03], [0.04, 0.04, 0.04]).ball('#7d8c46', [0.05, by + 0.04, bz - 0.04], [0.036, 0.034, 0.036]).box('#efe6d2', [-0.01, by + 0.03, bz - 0.02], [0.2, 0.05, 0.12], [0, 0.2, 0])
  // the lamp under it
  s.ball(CHROME, [0, 0.0, 0.15], [0.034, 0.034, 0.042]).tube('#fff3c4', [0, 0.0, 0.186], 0.03, 0.008, 0.03, 12, [Math.PI / 2, 0, 0])
  return s.build()
}
export function cranks() {
  const s = new Shape(true)
  s.tube(CHROME, [0.056, 0, 0], 0.05, 0.005, 0.05, 18, [0, 0, Math.PI / 2])
  for (const k of [-1, 1]) { rod(s, CHROME, [k * 0.06, 0, 0], [k * 0.066, 0.105 * k, 0], 0.0075); s.box('#33302e', [k * 0.105, 0.105 * k, 0], [0.07, 0.016, 0.055]).box('#d98a2b', [k * 0.105, 0.105 * k, 0.028], [0.03, 0.01, 0.003]) }
  return s.build()
}
const COLORS = ['#c04f3a', '#3b7f88', '#d9a13d', '#6d8f4e', '#7c5a86', '#e4dac2', '#b06a72', '#3f5f8a']

/** Lays a forearm from a wrist towards an elbow. */
const aim = new Vector3()
const lay = (a: Mesh, wrist: Vector3, elbow: V3) => { a.position.copy(wrist); aim.set(...elbow).sub(wrist).normalize(); a.rotation.set(-Math.asin(aim.y), Math.atan2(aim.x, aim.z), 0, 'YXZ') }

function bikes(w: World, many: number): Ride[] {
  const rand = rng(913), wheels = wheel(), pedals = cranks(), paint = material({ skin: true, clean: true, coat: true }), skin = material({ clean: true, own: 'hand' }), hand = fist(), arm = forearm(), at: (Spot & { turn: number })[] = []
  const fits = (x: number, z: number) => w.solid.free(x, z, 0.62) && !w.someone(x, z, 0.9) && brook(x, z) > 4 && shore(x, z) > 9 && at.every((o) => Math.hypot(o.x - x, o.z - z) > 15)
  // one close to the square, the others spread over the streets
  for (let i = 0; i < 6000 && at.length < many; i++) {
    const road = ROADS[Math.floor(rand() * ROADS.length)], k = Math.floor(rand() * (road.length - 1)), a = road[k], b = road[k + 1], t = rand(), l = Math.hypot(b.x - a.x, b.z - a.z) || 1, dx = (b.x - a.x) / l, dz = (b.z - a.z) / l, side = (rand() < 0.5 ? 1 : -1) * (1.55 + rand() * 0.5)
    const x = mix(a.x, b.x, t) - dz * side, z = mix(a.z, b.z, t) + dx * side
    if (roadDistance(x, z) < 1.35 || (!at.length && i < 3000 && Math.hypot(x - PLAZA.x, z - PLAZA.z) > 15) || !fits(x, z)) continue
    at.push({ x, z, turn: Math.atan2(dx, dz) + (rand() < 0.5 ? Math.PI : 0) + (rand() - 0.5) * 0.3 })
  }
  return at.map((p, n): Ride => {
    const color = COLORS[n % COLORS.length], group = new Group(), body = new Group(), fork = new Group(), put = (g: BufferGeometry, into: Group, p2: V3 = [0, 0, 0], mat = paint) => { const o = new Mesh(g, mat); o.position.set(...p2); o.castShadow = o.receiveShadow = true; into.add(o); return o }
    group.add(body); fork.position.set(...HEADSET); body.add(fork)
    put(frame(color), body); put(front(color), fork)
    const back = put(wheels, body, [0, WHEEL, -0.4]), ahead = put(wheels, fork, [0, WHEEL - 0.66, 0.12]), crank = put(pedals, body, [0, 0.245, -0.06]), stay = put(rod(new Shape(true), CHROME, [-0.04, 0.24, -0.16], [-0.15, 0.012, -0.24], 0.008).build(), body)
    // your own hands, when you look down
    const arms = new Group(); arms.visible = false; body.add(arms)
    const hands = GRIPS.map((g, i) => { const k = i ? 1 : -1, hold = new Group(), h = new Mesh(hand, skin), l = new Mesh(arm, skin); h.scale.x = k; hold.add(h); hold.rotation.set(-0.12, Math.PI, k * Math.PI / 2, 'YXZ'); hold.scale.setScalar(0.94); fork.add(hold); hold.position.set(...g); arms.add(l); hold.visible = false; return { hold, l, k } })
    const leans = springy(FEEL.bike), dips = springy(FEEL.bike), lags = springy({ spring: 130, damping: 15 }); let steer = 0, roll = 0, dive = 0, last = 0, h = height(p.x, p.z), pitch = 0, beat = 0, knock = 0
    const ground = (x: number, z: number) => floorAt(x, z)
    const nose = (x: number, z: number, turn: number, reach: number) => ({ x: x + Math.sin(turn) * reach, z: z + Math.cos(turn) * reach })
    const clear = (x: number, z: number, turn: number) => { const a = nose(x, z, turn, 0.42), b = nose(x, z, turn, -0.4); return w.solid.free(a.x, a.z, 0.16) && w.solid.free(b.x, b.z, 0.14) }
    const ride: Ride = {
      kind: 'bike', name: 'bike', group, x: p.x, z: p.z, turn: p.turn, speed: 0, half: 0.52, wide: 0.12, ridden: false, get pedal() { return crank.rotation.x },
      seat: { x: 0, z: 0, h: 0, lean: 0 }, rider: { x: 0, z: 0, h: 0, tilt: 0 },
      drive(dt, k) {
        const want = k.on > 0 ? (k.fast ? 10.2 : 7.4) : k.on < 0 ? -1.3 : 0, v = ride.speed
        ride.speed += clamp(want - v, -dt * (k.on < 0 && v > 0 ? 11 : 2.2), dt * (v < 0 ? 9 : mix(4.6, 1.6, clamp(v / 9))))
        const off = wrap(k.look - ride.turn), ask = k.side || (k.on > 0 && Math.abs(off) > 0.05 ? clamp(off * 1.5, -1, 1) : 0)
        steer += (ask - steer) * (1 - Math.exp(-dt * 7))
        const pace = Math.abs(ride.speed), rate = steer * (2.1 - 1.1 * clamp(pace / 10)) * Math.max(k.side && k.on ? 0.3 : 0, clamp(pace / 1.6)) * (ride.speed < -0.05 ? -1 : 1), was = { x: ride.x, z: ride.z }
        const turn = ride.turn + rate * dt
        if (clear(ride.x, ride.z, turn) || !clear(ride.x, ride.z, ride.turn)) ride.turn = turn
        knock -= dt
        for (let i = 0; i < 2 && pace > 0.01; i++) {
          const by = (ride.speed * dt) / 2, dx = Math.sin(ride.turn) * by, dz = Math.cos(ride.turn) * by, a = nose(ride.x + dx, ride.z + dz, ride.turn, 0.45 * Math.sign(by))
          const person = w.someone(a.x, a.z, 0.5), spot = { x: ride.x, z: ride.z }
          if (person || !w.solid.move(spot, dx, dz, 0.2) || (!clear(spot.x, spot.z, ride.turn) && clear(ride.x, ride.z, ride.turn))) {
            // round the end of a wall if it can, and if not it stops
            const slip = [0.09, -0.09].find((d) => !person && clear(ride.x, ride.z, ride.turn + d) && w.solid.free(ride.x + Math.sin(ride.turn + d * 5) * by * 4, ride.z + Math.cos(ride.turn + d * 5) * by * 4, 0.24))
            if (slip) { ride.turn += slip; ride.speed *= 0.93; break }
            if (knock <= 0 && Math.abs(ride.speed) > 1) { w.bump(ride, clamp(Math.abs(ride.speed) / 8)); knock = 0.6 }
            ride.speed = person ? 0 : ride.speed * -0.12
            break
          }
          ride.x = spot.x; ride.z = spot.z
        }
        const went = Math.hypot(ride.x - was.x, ride.z - was.z) * Math.sign(ride.speed)
        back.rotation.x += went / WHEEL; ahead.rotation.x += went / WHEEL
        if (k.on > 0) crank.rotation.x += went / WHEEL / 2.1
        beat += Math.abs(went) * 1.5
        roll = k.still ? 0 : leans.to(-steer * clamp(pace / 9) * FEEL.bike.lean, dt); dive = k.still ? 0 : dips.to(dt > 0 ? clamp((ride.speed - last) / dt, -11, 6) * FEEL.bike.dive : 0, dt); last = ride.speed
        place(dt)
      },
      leave() {
        for (const r of [0.7, 0.95, 1.3]) for (const a of [1.57, -1.57, 2.4, -2.4, 3.14, 0]) { const x = ride.x + Math.sin(ride.turn + a) * r, z = ride.z + Math.cos(ride.turn + a) * r; if (w.solid.free(x, z, 0.26) && !w.someone(x, z, 0.45)) return { x, z } }
        return { x: ride.x, z: ride.z }
      },
    }
    /** Puts it on the ground, wheels on the slope. */
    function place(dt: number) {
      const s = Math.sin(ride.turn), c = Math.cos(ride.turn), a = ground(ride.x + s * 0.39, ride.z + c * 0.39), b = ground(ride.x - s * 0.4, ride.z - c * 0.4), soft = dt ? 1 - Math.exp(-dt * 14) : 1
      h += ((a + b) / 2 - h) * soft; pitch += (Math.atan2(a - b, 0.79) - pitch) * soft
      stand(ride.x, ride.z, h, ride.turn, 1, 1, 1, m).decompose(group.position, group.quaternion, group.scale)
      const sunk = ride.ridden && dt ? clamp((lags.to(h, dt) - h) * 0.5, -0.05, 0.05) : 0; if (!ride.ridden) { dive = 0; lags.rest() }
      body.rotation.set(-pitch - dive, 0, ride.ridden ? roll : 0.14, 'YXZ'); fork.rotation.y = ride.ridden ? steer * 0.42 / (1 + Math.abs(ride.speed) * 0.18) : -0.3
      const back2 = 0.3, bump = Math.sin(beat * 2.1) * 0.004 * clamp(Math.abs(ride.speed) / 5)
      Object.assign(ride.seat, { x: ride.x - s * back2, z: ride.z - c * back2, h: h - back2 * pitch * 0.5 + 1.24 + bump + sunk * 0.6, lean: -roll * 0.55 })
      Object.assign(ride.rider, { x: ride.x - s * 0.2, z: ride.z - c * 0.2, h: h + 0.12, tilt: roll })
      stay.rotation.set(0, 0, 0); stay.visible = !ride.ridden
      const shown = ride.ridden && arms.visible
      for (const { hold, l, k } of hands) {
        hold.visible = shown
        if (!shown) continue
        fork.updateMatrix(); hold.updateMatrix()
        to.set(k * WRIST[0], WRIST[1], WRIST[2]).applyMatrix4(hold.matrix).applyMatrix4(fork.matrix); lay(l, to, [k * 0.3, 0.72, -0.42])
      }
    }
    Object.assign(group.userData, { arms, place })
    place(0)
    return ride
  })
}

// ---- The boat ----
const SIZE = 0.86
/** A planked hull with a floor to stand on, ribs, two seats and a painted top plank. */
function hull(color: string) {
  const b = new Shape(true), n = 16, rim: V3[][] = [], outside: V3[] = [], band: V3[] = [], inside: V3[] = [], floor: V3[] = []
  for (let i = 0; i <= n; i++) {
    const t = i / n, z = -2.1 + t * 4.5, w = 0.98 * Math.sqrt(Math.max(0, 1 - Math.max(0, (t - 0.32) / 0.68) ** 2.2)) * (0.78 + Math.min(t, 0.32) * 0.69), y = 0.66 + 0.7 * (t - 0.4) ** 2
    rim.push([[w, y, z], [w * 0.97, y - 0.17, z], [w * 0.9, y * 0.45, z - t * 0.06], [w * 0.64, -0.02, z - t * 0.14], [0, -0.35, z - t * 0.32], [Math.max(0, w - 0.07), y, z], [Math.max(0, w * 0.88 - 0.05), 0.3, z - t * 0.08], [Math.max(0, w * 0.7 - 0.05), 0.08, z - t * 0.1]])
  }
  const flip = (p: V3): V3 => [-p[0], p[1], p[2]], quad = (o: V3[], a: V3, c: V3, d: V3, f: V3) => o.push(a, d, c, a, f, d)
  for (let i = 0; i < n; i++) {
    const p = rim[i], r = rim[i + 1]
    for (let k = 0; k < 4; k++) { const o = k ? outside : band; quad(o, p[k], p[k + 1], r[k + 1], r[k]); quad(o, flip(p[k + 1]), flip(p[k]), flip(r[k]), flip(r[k + 1])) }
    for (const [x, y] of [[5, 6], [6, 7]]) { quad(inside, p[y], p[x], r[x], r[y]); quad(inside, flip(p[x]), flip(p[y]), flip(r[y]), flip(r[x])) }
    quad(floor, flip(p[7]), p[7], r[7], flip(r[7]))
  }
  const s0 = rim[0]
  for (let k = 0; k < 4; k++) quad(outside, flip(s0[k]), flip(s0[k + 1]), s0[k + 1], s0[k])
  quad(inside, s0[5], s0[7], flip(s0[7]), flip(s0[5]))
  const mesh = (v: V3[]) => { const g = new BufferGeometry().setAttribute('position', new BufferAttribute(new Float32Array(v.flat()), 3)); g.computeVertexNormals(); return g }
  b.as('wood').add(mesh(outside), '#f6efe0').add(mesh(inside), '#c08e5c').add(mesh(floor), '#b07c4c').as('plain').add(mesh(band), color)
  // the rail along the top, ribs up the sides and loose boards on the floor
  for (const k of [-1, 1]) for (let i = 0; i < n; i++) { const p = rim[i][0], r = rim[i + 1][0]; b.as('wood'); if (p[0] > 0.05) rod(b, '#8f6038', [k * (p[0] - 0.03), p[1] + 0.012, p[2]], [k * (r[0] - 0.03), r[1] + 0.012, r[2]], 0.042, 0.042, 6); if (i % 2 === 1 && p[0] > 0.3) bar(b, '#9a6c40', [[k * (rim[i][5][0] - 0.01), rim[i][5][1] - 0.02, p[2]], [k * (rim[i][6][0] - 0.01), 0.3, rim[i][6][2]], [k * (rim[i][7][0] - 0.02), 0.1, rim[i][7][2]]], 0.022) }
  for (let k = -3; k <= 3; k++) b.as('wood').box(k % 2 ? '#c49360' : '#b98652', [k * 0.17, 0.105, -0.35], [0.155, 0.03, 3.1 - Math.abs(k) * 0.35])
  b.as('wood').box('#8f6038', [0, 0.72, -2.1], [1.52, 0.06, 0.08])
  for (const [z, w] of [[-1.42, 1.56], [0.85, 1.62]]) { b.box('#c9965e', [0, 0.5, z], [w, 0.05, 0.36]); for (const k of [-0.09, 0.09]) b.box('#a97745', [0, 0.527, z + k * 1.2], [w, 0.006, 0.012]) }
  // the keel, the stem at the bow and an iron ring
  bar(b, '#7d5230', [[0, -0.36, -2.0], [0, -0.4, 0], [0, -0.4, 1.4], [0, 0.02, 2.2], [0, 0.98, 2.44]], 0.04); b.as('plain').ring('#5a5250', [0, 0.72, 2.45], 0.05, 0.012)
  // mast, its foot, and what keeps it up
  b.as('wood').tube('#a97745', [0, 1.95, 0.85], 0.06, 3.7, 0.042, 10).tube('#8f6038', [0, 0.16, 0.85], 0.1, 0.12, 0.09, 10).as('plain').ball('#e8c25a', [0, 3.83, 0.85], [0.06, 0.06, 0.06])
  for (const k of [-1, 1]) { rod(b, '#e8dcc4', [k * 0.9, 0.68, 0.45], [0, 3.55, 0.85], 0.009, 0.009, 4); b.box('#6b4a30', [k * 0.9, 0.7, 0.45], [0.04, 0.1, 0.05]) }
  rod(b, '#e8dcc4', [0, 0.98, 2.36], [0, 3.6, 0.88], 0.009, 0.009, 4)
  // things people leave in a boat: a coil of rope, a crate of oranges, a bucket, an oar along each side
  for (let i = 0; i < 5; i++) b.add(new TorusGeometry(0.16 - i * 0.006, 0.02, 5, 18).rotateX(Math.PI / 2), i % 2 ? '#d8c69c' : '#cbb788', [-0.28, 0.14 + i * 0.03, 1.55])
  for (const k of [-1, 1]) b.as('wood').box('#cfa56c', [0.42, 0.24, 0.36 + k * 0.15], [0.44, 0.24, 0.02]).box('#cfa56c', [0.42 + k * 0.21, 0.24, 0.36], [0.02, 0.24, 0.3])
  for (let i = 0; i < 13; i++) b.as('plain').ball(i % 3 ? '#e08a2f' : '#e8a23f', [0.29 + (i % 4) * 0.087, 0.31 + (i > 11 ? 0.05 : 0), 0.27 + Math.floor((i % 12) / 4) * 0.088], [0.047, 0.047, 0.047])
  b.tube('#5b7f96', [-0.5, 0.24, 0.3], 0.085, 0.22, 0.115, 14).ring('#c9c4b8', [-0.5, 0.36, 0.3], 0.112, 0.008, [Math.PI / 2, 0, 0], 4, 16)
  for (const k of [-1, 1]) { rod(b.as('wood'), '#d2a06a', [k * 0.66, 0.6, -0.95], [k * 0.52, 0.62, 1.5], 0.024, 0.02); b.box('#d2a06a', [k * 0.505, 0.62, 1.72], [0.14, 0.022, 0.46], [0, k * -0.06, 0]) }
  // a lifebelt on the back board and a lantern beside it
  b.as('plain').add(new TorusGeometry(0.19, 0.055, 8, 22), '#fffaf0', [-0.36, 0.42, -2.0]); for (let i = 0; i < 4; i++) b.box('#d2503f', [-0.36 + Math.cos(i * 1.571 + 0.78) * 0.19, 0.42 + Math.sin(i * 1.571 + 0.78) * 0.19, -2.0], [0.125, 0.09, 0.125], [0, 0, i * 1.571 + 0.78])
  rod(b, '#5a5250', [0.6, 0.72, -2.08], [0.6, 1.02, -2.08], 0.012); b.box('#5a5250', [0.6, 1.06, -2.08], [0.13, 0.02, 0.13]).box('#ffe9a8', [0.6, 1.15, -2.08], [0.085, 0.15, 0.085]).cone('#5a5250', [0.6, 1.27, -2.08], 0.09, 0.08, 4, [0, 0.785, 0]); for (const x of [-0.05, 0.05]) for (const z of [-0.05, 0.05]) b.box('#5a5250', [0.6 + x, 1.15, -2.08 + z], [0.01, 0.16, 0.01])
  return b.build().scale(SIZE, SIZE, SIZE)
}
/** One great three-cornered sail under a slanting yard, high enough to look out beneath it. */
function lateen() {
  const N = 16, low = new Vector3(0, 1.62, 1.75), high = new Vector3(0, 4.75, -1.35), clew = new Vector3(0, 1.86, -1.75), p: number[] = [], col: number[] = [], idx: number[] = [], a = new Vector3(), b = new Vector3()
  for (let i = 0; i <= N; i++) for (let j = 0; j <= N; j++) { // from the yard down to the back corner
    const u = i / N, v = j / N
    a.lerpVectors(low, high, v); b.lerpVectors(low, clew, v); a.lerp(b, u)
    const belly = Math.sin(Math.PI * Math.min(1, u * 1.05)) * Math.sin(Math.PI * clamp(v * 0.92 + 0.06)) * 0.42
    a.x += belly; a.y -= Math.sin(v * Math.PI) * u * u * 0.1; p.push(a.x, a.y, a.z)
    const stripe = Math.floor(v * 8) % 4 === 2, seam = Math.abs((v * 8) % 1 - 0.5) > 0.46, c = stripe ? [0.62, 0.16, 0.1] : [0.86, 0.79, 0.64], k = seam ? 0.86 : 1 - (((i * 7 + j * 13) % 5) * 0.012)
    col.push(c[0] * k, c[1] * k, c[2] * k)
    if (i < N && j < N) { const o = i * (N + 1) + j; idx.push(o, o + 1, o + N + 2, o, o + N + 2, o + N + 1) }
  }
  const g = new BufferGeometry().setAttribute('position', new BufferAttribute(new Float32Array(p), 3)).setAttribute('color', new BufferAttribute(new Float32Array(col), 3))
  g.setIndex(idx); g.computeVertexNormals(); g.translate(0, 0, -0.85); g.scale(SIZE, SIZE, SIZE)
  const s = new Shape(true).as('wood')
  rod(s, '#a97745', [0, 1.45, 2.0], [0, 3.2, 0.19], 0.036, 0.048, 9); rod(s, '#a97745', [0, 3.2, 0.19], [0, 4.98, -1.6], 0.048, 0.024, 9)
  s.as('plain'); for (let i = 1; i < 14; i++) { const t = i / 14; s.add(new TorusGeometry(0.055, 0.007, 4, 10).rotateX(0.8), '#efe4cc', [0, mix(1.62, 4.75, t), mix(1.75, -1.35, t)]) }
  rod(s, '#e8dcc4', [0, 1.86, -1.75], [0.45, 0.75, -1.85], 0.008, 0.008, 4)
  s.box('#d2503f', [0.12, 5.08, -1.75], [0.26, 0.13, 0.006], [0, 0.3, 0])
  const yard = s.build(); yard.translate(0, 0, -0.85); yard.scale(SIZE, SIZE, SIZE)
  return { cloth: g, yard }
}
/** Foam: a patch of bubbles with holes in it that thins out towards the edge. */
function lace() {
  const n = 96, d = new Uint8Array(n * n * 4), r = rng(77), dots = Array.from({ length: 46 }, () => { const a = r() * 6.283, q = Math.sqrt(r()) * 0.86; return [Math.cos(a) * q, Math.sin(a) * q] })
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const x = (i / (n - 1)) * 2 - 1, y = (j / (n - 1)) * 2 - 1
    let a = 9, b = 9
    for (const [px, py] of dots) { const q = Math.hypot(px - x, py - y); if (q < a) { b = a; a = q } else if (q < b) b = q }
    const v = smooth(0.13, 0.02, b - a) * smooth(1, 0.45, Math.hypot(x, y)) * 255 // the walls between the bubbles
    d.set([v, v, v, 255], (j * n + i) * 4)
  }
  const t = new DataTexture(d, n, n); t.magFilter = t.minFilter = LinearFilter; t.needsUpdate = true
  return t
}
function boat(w: World): Ride | null {
  const pier = PIERS[0]
  if (!pier || !plan.sail) return null
  const paint = material({ skin: true, clean: true, coat: true }), group = new Group(), rock = new Group(), swing = new Group(), helm = new Group(), sail = lateen()
  const put = (g: BufferGeometry, into: Group, mat = paint) => { const o = new Mesh(g, mat); o.castShadow = o.receiveShadow = true; into.add(o); return o }
  group.add(rock); rock.add(swing, helm); swing.position.z = 0.85 * SIZE; helm.position.set(0, 0, -2.14 * SIZE)
  put(hull('#2f8f8b'), rock); put(sail.yard, swing); put(sail.cloth, swing, material({ clean: true }, { side: DoubleSide }))
  const rudder = new Shape(true).as('wood').box('#8f6038', [0, 0.25, -0.12], [0.05, 1.15, 0.26]); rod(rudder, '#a97745', [0, 0.84, -0.1], [0, 0.93, 0.62], 0.024, 0.018)
  put(rudder.build().scale(SIZE, SIZE, SIZE), helm)
  // foam: flecks that spread behind the boat and melt away
  const N = 90, foam = new InstancedMesh(new PlaneGeometry(2.6, 2.6).rotateX(-Math.PI / 2), new MeshBasicMaterial({ color: '#f6fcfa', alphaMap: lace(), transparent: true, opacity: 0.8, depthWrite: false }), N), flecks = Array.from({ length: N }, () => ({ x: 0, z: 0, vx: 0, vz: 0, r: 0, age: 9, life: 1 }))
  foam.frustumCulled = false; foam.visible = false; foam.renderOrder = 3
  const heels = springy(FEEL.boat), rears = springy(FEEL.boat); let before = 0, next = 0, owed = 0, mist = 0, steer = 0, time = 0, tilt = 0, full = 0, knock = 0
  const side = w.solid.free(pier.x + 4.1, pier.z + 9.6, 1, 'sea') ? 1 : -1
  /** Whether the whole boat has water under it and nothing in its way. */
  const fits = (x: number, z: number, turn: number) => {
    const s = Math.sin(turn), c = Math.cos(turn)
    for (const [k, r] of [[1.75, 0.35], [0.9, 0.72], [-0.2, 0.84], [-1.3, 0.75]]) {
      const px = x + s * k, pz = z + c * k
      if (Math.hypot(px, pz) > 107 || bed(px, pz) > -0.55 || touches(px, pz, r + 0.12) || !w.solid.free(px, pz, r, 'sea') || w.boats.some((o) => Math.hypot(o.x - px, o.z - pz) < r + 1.25)) return false
      const p = { x: px, y: -0.25, z: pz }; ease(p, r * 0.7)
      if (Math.hypot(p.x - px, p.z - pz) > 0.02) return false
    }
    return true
  }
  const start = [[4.15, 9.4], [-4.15, 9.4], [4.4, 7.4], [-4.4, 7.4], [0, 18], [4.15, 12.4], [-4.15, 12.4]].map(([a, b]) => ({ x: pier.x + a * side, z: pier.z + b, turn: b === 18 ? Math.PI / 2 : 0 })).find((o) => fits(o.x, o.z, o.turn)) ?? { x: pier.x, z: pier.z + 19, turn: Math.PI / 2 }
  const ride: Ride = {
    kind: 'boat', name: 'sailboat', group, ...start, speed: 0, half: 1.25, wide: 0.72, ridden: false, pedal: 0, seat: { x: 0, z: 0, h: 0, lean: 0 }, rider: { x: 0, z: 0, h: 0, tilt: 0 },
    drive(dt, k) {
      const want = k.on > 0 ? (k.fast ? 7 : 5.2) : k.on < 0 ? -1.3 : 0
      ride.speed += clamp(want - ride.speed, -dt * (k.on < 0 ? 3.2 : 0.7), dt * 1.7)
      steer += (k.side - steer) * (1 - Math.exp(-dt * 3))
      const pace = clamp(Math.abs(ride.speed) / 4), turn = ride.turn + steer * (0.3 + 0.62 * pace) * dt * (ride.speed < -0.2 ? -1 : 1), dx = Math.sin(ride.turn) * ride.speed * dt, dz = Math.cos(ride.turn) * ride.speed * dt, stuck = !fits(ride.x, ride.z, ride.turn)
      knock -= dt
      if (stuck || fits(ride.x, ride.z, turn)) ride.turn = turn
      if (stuck || fits(ride.x + dx, ride.z + dz, ride.turn)) { ride.x += dx; ride.z += dz; const r = Math.hypot(ride.x, ride.z); if (r > 106) { ride.x *= 106 / r; ride.z *= 106 / r } }
      else { if (knock <= 0 && Math.abs(ride.speed) > 0.8) { w.bump(ride, clamp(Math.abs(ride.speed) / 6)); knock = 0.8 } ride.speed *= -0.28 }
      helm.rotation.y = steer * 0.5
      if (!k.still) { // the bow throws up water, and foam runs down both sides
        owed += Math.max(0, ride.speed - 0.8) * dt * 9
        for (; owed > 1; owed--) {
          const s = Math.random() < 0.5 ? 1 : -1, bow = Math.random() < 0.55, k2 = bow ? 0.7 - Math.random() : -2.45, out = bow ? 1.12 : Math.random() * 0.5, sn = Math.sin(ride.turn), cs = Math.cos(ride.turn)
          Object.assign(flecks[next = (next + 1) % N], { x: ride.x + sn * k2 + cs * out * s, z: ride.z + cs * k2 - sn * out * s, vx: cs * s * (bow ? 0.75 : 0.25), vz: -sn * s * (bow ? 0.75 : 0.25), r: 0.07 + Math.random() * 0.15, age: 0, life: 1.3 + Math.random() * 1.6 })
        }
        const p = clamp(ride.speed / 5.2), sn = Math.sin(ride.turn), cs = Math.cos(ride.turn)
        mist += dt * p * p * 900
        for (; mist > 6; mist -= 6) { // sheets of drops off both cheeks of the bow, a little along the hull, and some off the stern
          const s = Math.random() < 0.5 ? 1 : -1, t = Math.random(), at = t < 0.68 ? 1.62 - Math.random() * 0.45 : t < 0.86 ? 0.9 - Math.random() * 1.6 : -2, out = at > 1 ? 0.2 + (1.62 - at) * 0.75 : at > -1.5 ? 0.78 : Math.random() * 0.5, push = at > 1 ? 1.25 : 0.55
          w.spray?.(ride.x + sn * at + cs * out * s, ride.z + cs * at - sn * out * s, 0.04, (cs * s * push + sn * (at > 0 ? 0.55 : 0.15)) * (0.7 + p), (-sn * s * push + cs * (at > 0 ? 0.55 : 0.15)) * (0.7 + p), (at > 1 ? 2.3 : 1.1) * (0.5 + p * 0.8), 6, 0.7)
        }
      }
    },
    leave() {
      const deck = landing(ride.x, ride.z)
      if (deck && deck.far < 2.7) return { x: deck.x, z: deck.z, up: BOARDS }
      for (let r = 1.2; r < 5.2; r += 0.35) for (let a = 0; a < 6.2; a += 0.35) { const x = ride.x + Math.sin(ride.turn + a) * r, z = ride.z + Math.cos(ride.turn + a) * r; if (bed(x, z) > 0.03 && !touches(x, z, 0.3) && w.solid.free(x, z, 0.3, 'sea')) return { x, z, up: floorAt(x, z) } }
      for (const a of [1.57, -1.57, 3.14, 0]) for (const r of [1.35, 2.4]) { const x = ride.x + Math.sin(ride.turn + a) * r, z = ride.z + Math.cos(ride.turn + a) * r; if (bed(x, z) < -1 && w.solid.free(x, z, 0.3, 'sea') && !touches(x, z, 0.3)) return { x, z, swim: true } }
      return { x: ride.x + Math.cos(ride.turn) * 1.35, z: ride.z - Math.sin(ride.turn) * 1.35, swim: true }
    },
  }
  /** It never lies quite still. */
  const float = (dt: number, still: boolean) => {
    time += dt
    if (!ride.ridden) { ride.speed *= Math.exp(-dt * 1.5); steer *= Math.exp(-dt * 2); helm.rotation.y = steer * 0.5 }
    const pace = clamp(ride.speed / 5), go = still ? 0.15 : 1, soft = 1 - Math.exp(-dt * 2.4), push = dt > 0 ? clamp((ride.speed - before) / dt, -3, 2) : 0; before = ride.speed
    tilt = still ? tilt * (1 - soft) : heels.to(steer * pace * FEEL.boat.lean - 0.05 * pace, dt); const rear = still ? 0 : rears.to(push * FEEL.boat.dive * 0.5, dt); full += ((ride.ridden ? 0.35 + 0.65 * pace : 0.12) - full) * soft
    const lift = Math.sin(time * 1.15) * 0.035 * go - 0.02, roll = tilt + Math.sin(time * 0.9) * 0.028 * go, pitch = Math.sin(time * 1.15 + 1) * 0.018 * go - pace * 0.03 - rear
    stand(ride.x, ride.z, lift, ride.turn, 1, 1, 1, m).decompose(group.position, group.quaternion, group.scale)
    rock.rotation.set(pitch, 0, roll, 'YXZ')
    swing.rotation.y = 0.2 * full + steer * 0.24 + Math.sin(time * 1.7) * 0.02 * go; swing.children[1].scale.x = 0.25 + full + Math.sin(time * 5.1) * 0.03 * go
    const s = Math.sin(ride.turn), c = Math.cos(ride.turn), at = -1.3, over = -0.26
    Object.assign(ride.seat, { x: ride.x + s * at + c * over, z: ride.z + c * at - s * over, h: lift + 1.2 - at * -pitch, lean: roll * 0.5 })
    Object.assign(ride.rider, { x: ride.x + s * -1.22, z: ride.z + c * -1.22, h: lift + 0.03, tilt: roll })
    let n = 0
    for (const o of flecks) {
      if (o.age >= o.life) continue
      o.age += dt; o.x += o.vx * dt; o.z += o.vz * dt; o.vx *= Math.exp(-dt * 0.9); o.vz *= Math.exp(-dt * 0.9)
      const t = o.age / o.life, r = o.r * (0.5 + t * 1.9) * smooth(1, 0.55, t)
      if (r > 0.004) foam.setMatrixAt(n++, stand(o.x, o.z, 0.075, o.r * 90, r * 1.7, 1, r * 1.7, m))
    }
    foam.count = n; foam.visible = n > 0; if (n) foam.instanceMatrix.needsUpdate = true
  }
  float(0, true)
  Object.assign(group.userData, { float, foam })
  return ride
}

export function makeRides(w: World) {
  const group = new Group(), sea = boat(w), all: Ride[] = bikes(w, 9)
  if (sea) { all.push(sea); group.add(sea.group.userData.foam) }
  for (const r of all) group.add(r.group)
  return {
    group, all, boat: sea,
    /** How close to the lighthouse the boat is. */
    get light() { return sea ? Math.hypot(sea.x - LIGHTHOUSE.x, sea.z - LIGHTHOUSE.z) : 99 },
    /** `mine` is the one you are on; `arms` whether you see it through your own eyes. */
    step(dt: number, mine: Ride | null, arms: boolean, eye: Spot, still: boolean) {
      sea?.group.userData.float(dt, still)
      for (const r of all) {
        const changed = r.ridden !== (r === mine)
        r.ridden = r === mine
        if (r.kind !== 'bike') continue
        r.group.visible = r.ridden || Math.hypot(r.x - eye.x, r.z - eye.z) < 70
        r.group.userData.arms.visible = r.ridden && arms
        if (changed || r.ridden) { if (!r.ridden) r.speed = 0; r.group.userData.place(r.ridden ? dt : 0) }
      }
    },
  }
}
export const MOORING = HEAD
