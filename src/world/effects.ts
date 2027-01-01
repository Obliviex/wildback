// Short-lived things: petals and sparkles, shockwaves, chimney smoke, clouds and beach balls.
import { AdditiveBlending, BufferAttribute, BufferGeometry, Color, DoubleSide, Group, IcosahedronGeometry, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, Quaternion, RingGeometry, Shape as Outline, ShapeGeometry, Vector3 } from 'three'
import { fromWorld, height, R, rng, smooth, stand, toWorld } from './globe.ts'
import { inView, material } from './heal.ts'
import { Shape } from './shape.ts'

const HIDE = new Matrix4().makeScale(0, 0, 0), centre = new Vector3(0, -R, 0)
type Bit = { p: Vector3; v: Vector3; life: number; max: number; size: number; spin: number; axis: Vector3 }
export const PARTY = ['#ffd23f', '#ff6f7d', '#6fcf5f', '#3fc1c9', '#ff9a4d', '#ffffff', '#b98cf0'].map((c) => new Color(c))
export const LEAF = ['#8a9c4e', '#a9b562', '#d3b96a', '#e9e2cf', '#d9a0a4', '#6f8448'].map((c) => new Color(c))

/** A small folded leaf that comes to a point at both ends, darker along its middle. */
function leaf() {
  const mid = [[-0.5, 0, 0], [-0.12, 0.05, 0], [0.22, 0.04, 0], [0.5, -0.06, 0]], side = (k: number) => [[-0.5, 0, 0], [-0.16, 0.15, 0.2 * k], [0.2, 0.13, 0.15 * k], [0.5, -0.06, 0]], at: number[] = [], tone: number[] = []
  for (const k of [-1, 1]) { const e = side(k); for (let i = 0; i < 3; i++) for (const [p, v] of [[mid[i], 0.72], [mid[i + 1], 0.72], [e[i + 1], 1], [mid[i], 0.72], [e[i + 1], 1], [e[i], 1]] as [number[], number][]) { at.push(...p); tone.push(v, v, v) } }
  const g = new BufferGeometry().setAttribute('position', new BufferAttribute(new Float32Array(at), 3)).setAttribute('color', new BufferAttribute(new Float32Array(tone), 3))
  g.computeVertexNormals()
  return g
}

/** One round ball of a cloud: nearly all white, with a soft cool shade painted underneath. */
function cloudBall() {
  const g = new IcosahedronGeometry(1, 3), p = g.attributes.position, c = new Float32Array(p.count * 3)
  for (let i = 0; i < p.count; i++) { const k = smooth(-0.95, 0.75, p.getY(i)); c.set([0.5 + k * 0.5, 0.59 + k * 0.41, 0.68 + k * 0.32], i * 3) }
  return g.scale(1, 0.92, 1).setAttribute('color', new BufferAttribute(c, 3))
}
function heart() {
  const o = new Outline().moveTo(0, -0.5)
  o.bezierCurveTo(-0.14, -0.34, -0.55, -0.08, -0.55, 0.2).bezierCurveTo(-0.55, 0.52, -0.14, 0.56, 0, 0.27).bezierCurveTo(0.14, 0.56, 0.55, 0.52, 0.55, 0.2).bezierCurveTo(0.55, -0.08, 0.14, -0.34, 0, -0.5)
  return new ShapeGeometry(o, 10)
}
/** Rises past 1 and settles back, as anything that pops into place does. */
const pop = (t: number) => { const k = Math.min(1, Math.max(0, t)) - 1; return 1 + 2.7 * k * k * k + 1.7 * k * k }
/** From the first white frame to the last ball gone. Whatever changes underneath should do so between `PUFF_HIDES` and `PUFF_OPENS`. */
export const PUFF = 0.95, PUFF_HIDES = 0.09, PUFF_OPENS = 0.3

export function makeEffects() {
  const group = new Group(), N = 700
  const bits: (Bit | null)[] = Array(N).fill(null)
  const mesh = new InstancedMesh(leaf(), material({ clean: true }, { side: DoubleSide }), N)
  mesh.frustumCulled = false
  for (let i = 0; i < N; i++) { mesh.setMatrixAt(i, HIDE); mesh.setColorAt(i, PARTY[0]) }
  group.add(mesh)
  let next = 0, alive = 0
  const up = new Vector3(), v = new Vector3(), q = new Quaternion(), m = new Matrix4(), s = new Vector3()

  const rings = Array.from({ length: 4 }, () => {
    const r = new Mesh(new RingGeometry(0.955, 1, 72).rotateX(-Math.PI / 2), new MeshBasicMaterial({ color: '#fff6c9', transparent: true, opacity: 0, side: DoubleSide, depthWrite: false, blending: AdditiveBlending }))
    r.visible = false
    group.add(r)
    return { r, t: 9, size: 1, time: 1 }
  })

  // a puff is a dozen balls packed tight, which then drift apart and shrink away one after another
  const PER = 15, puffs: { at: Matrix4; size: number; t: number; balls: { x: number; y: number; z: number; r: number; from: number; to: number }[] }[] = []
  const cloud = new InstancedMesh(cloudBall(), new MeshBasicMaterial({ vertexColors: true }), PER * 8)
  cloud.frustumCulled = false; cloud.count = 0; cloud.visible = false
  group.add(cloud)
  const hearts = Array.from({ length: 6 }, () => {
    const h = new Mesh(heart(), new MeshBasicMaterial({ color: '#ffffff', side: DoubleSide }))
    h.visible = false
    h.onBeforeRender = (_r, _s, camera) => { h.quaternion.copy(camera.quaternion); h.updateMatrixWorld() } // always faces you
    group.add(h)
    return { h, t: 9, from: new Vector3(), up: new Vector3(), size: 1 }
  })

  const balls: { p: Vector3; v: Vector3; turn: number }[] = []
  const bs = new Shape(), ball = new InstancedMesh((() => {
    bs.ball('#ffffff', [0, 0, 0], [0.7, 0.7, 0.7])
    const g = bs.build(), p = g.attributes.position, c = g.attributes.color, hues = ['#ff5a5f', '#ffffff', '#ffd23f', '#ffffff', '#2fb5c4', '#ffffff'].map((h) => new Color(h))
    for (let i = 0; i < p.count; i += 3) { // one colour for each whole face, in six slices
      const x = p.getX(i) + p.getX(i + 1) + p.getX(i + 2), z = p.getZ(i) + p.getZ(i + 1) + p.getZ(i + 2), h = hues[Math.floor(((Math.atan2(z, x) + Math.PI) / 6.284) * 6)]
      for (let k = 0; k < 3; k++) c.setXYZ(i + k, h.r, h.g, h.b)
    }
    return g
  })(), material({ clean: true }), 14)
  ball.frustumCulled = false
  ball.castShadow = true
  group.add(ball)

  return {
    group,
    burst(at: Vector3, n: number, speed: number, colors: Color[], size = 0.4) {
      up.copy(at).sub(centre).normalize()
      for (let i = 0; i < n; i++) {
        const v = new Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize().multiplyScalar(speed * (0.3 + Math.random() * 0.7)).addScaledVector(up, speed * (0.5 + Math.random() * 0.7))
        const max = 1 + Math.random() * 1.6
        bits[next] = { p: at.clone(), v, life: 0, max, size: size * (0.45 + Math.random() * 0.75), spin: Math.random() * 9, axis: new Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize() }
        mesh.setColorAt(next, colors[Math.floor(Math.random() * colors.length)])
        next = (next + 1) % N
      }
      mesh.instanceColor!.needsUpdate = true
      alive = 1; mesh.visible = true
    },
    ring(x: number, z: number, size: number, time: number) {
      const o = rings.reduce((a, b) => (a.t / a.time > b.t / b.time ? a : b))
      o.t = 0; o.size = size; o.time = time
      stand(x, z, Math.max(0, height(x, z)) + 0.5).decompose(o.r.position, o.r.quaternion, o.r.scale)
    },
    /** A cloud that covers something at once and opens to show it changed. `size` is about the width of the thing, `lift` how far its middle is off the ground. */
    puff(x: number, z: number, size: number, lift = size * 0.3) {
      if (puffs.length >= 8) puffs.shift()
      const list = Array.from({ length: PER }, (_, i) => {
        // three big ones make the body; the rest are smaller the further out they sit
        const a = i * 2.4 + Math.random() * 0.7, big = i < 3, q = big ? 0.17 : 0.3 + (i / PER) * 0.24, from = PUFF_OPENS + Math.random() * 0.22
        return { x: Math.cos(a) * q, y: big ? 0.06 + i * 0.1 : Math.random() * (0.44 - q * 0.55) - 0.1, z: Math.sin(a) * q, r: big ? 0.36 - i * 0.03 : 0.27 - (i / PER) * 0.14 + Math.random() * 0.06, from, to: Math.min(PUFF, from + 0.26 + Math.random() * 0.2) }
      })
      puffs.push({ at: stand(x, z, Math.max(0, height(x, z)) + lift, Math.random() * 6.3), size, t: 0, balls: list })
    },
    /** A white heart that pops up over someone who is glad, and shrinks away. */
    heart(at: Vector3, size = 0.55) {
      const o = hearts.reduce((a, b) => (a.t > b.t ? a : b))
      o.t = 0; o.size = size; o.from.copy(at); o.up.copy(at).sub(centre).normalize()
    },
    throwBall(from: Vector3, to: Vector3) {
      if (balls.length >= 14) balls.shift()
      const t = 0.9, v = to.clone().sub(from).multiplyScalar(1 / t).addScaledVector(up.copy(to).sub(centre).normalize(), 0.5 * 16 * t)
      balls.push({ p: from.clone(), v, turn: 0 })
    },
    clearBalls() { balls.length = 0 },
    get busy() { return alive > 0 || puffs.length > 0 || hearts.some((o) => o.h.visible) || balls.length > 0 || rings.some((o) => o.t < o.time) },
    step(dt: number, bounced: (hard: number) => void) {
      mesh.visible = alive > 0; ball.visible = balls.length > 0
      alive = 0
      for (let i = 0; i < N; i++) {
        const b = bits[i]
        if (!b) continue
        b.life += dt
        if (b.life > b.max) { bits[i] = null; mesh.setMatrixAt(i, HIDE); continue }
        alive++
        up.copy(b.p).sub(centre).normalize()
        b.v.multiplyScalar(Math.exp(-dt * 1.5)).addScaledVector(up, -dt * 5)
        b.p.addScaledVector(b.v, dt)
        q.setFromAxisAngle(b.axis, b.spin + b.life * 6)
        const f = b.life / b.max
        mesh.setMatrixAt(i, m.compose(b.p, q, s.setScalar(b.size * Math.min(1, f * 9) * (1 - f * f))))
      }
      mesh.instanceMatrix.needsUpdate = true
      while (puffs[0]?.t > PUFF) puffs.shift()
      let k = 0
      for (const o of puffs) {
        o.t += dt
        const swell = pop(o.t / PUFF_HIDES / 1.6) * (1 + 0.1 * smooth(0, PUFF_OPENS, o.t)), apart = 1 - (1 - smooth(PUFF_OPENS * 0.8, PUFF + 0.25, o.t)) ** 2
        for (const b of o.balls) {
          const left = 1 - smooth(b.from, b.to, o.t)
          if (left <= 0) continue
          const out = o.size * swell * (1 + apart * 0.85), w = o.size * swell * b.r * left
          v.set(b.x * out, b.y * out + apart * o.size * 0.12, b.z * out).applyMatrix4(o.at)
          cloud.setMatrixAt(k++, m.compose(v, q.setFromRotationMatrix(o.at), s.setScalar(w)))
        }
      }
      cloud.count = k; cloud.visible = k > 0
      if (k) cloud.instanceMatrix.needsUpdate = true
      for (const o of hearts) {
        o.t += dt
        o.h.visible = o.t < 1.5
        if (!o.h.visible) continue
        o.h.position.copy(o.from).addScaledVector(o.up, 0.22 * (1 - Math.exp(-o.t * 5)))
        o.h.scale.setScalar(Math.max(0.001, o.size * pop(o.t / 0.24) * (1 - smooth(1.28, 1.5, o.t))))
      }
      for (const o of rings) {
        o.t += dt
        const f = Math.min(1, o.t / o.time)
        o.r.visible = f < 1
        o.r.scale.setScalar(0.1 + o.size * (1 - (1 - f) ** 3));
        (o.r.material as MeshBasicMaterial).opacity = (1 - f) ** 1.5 * 0.4
      }
      for (let i = 0; i < 14; i++) {
        const b = balls[i]
        if (!b) { ball.setMatrixAt(i, HIDE); continue }
        up.copy(b.p).sub(centre)
        const alt = up.length() - R
        up.normalize()
        b.v.addScaledVector(up, -16 * dt)
        b.p.addScaledVector(b.v, dt)
        const [x, z] = fromWorld(b.p), floor = Math.max(0, height(x, z)) + 0.7, fall = b.v.dot(up)
        if (alt < floor && fall < 0) {
          b.v.addScaledVector(up, -fall * 1.72).multiplyScalar(0.9)
          b.p.addScaledVector(up, floor - alt)
          if (fall < -2) bounced(Math.min(1, -fall / 14))
        }
        b.turn += b.v.length() * dt * 0.9
        ball.setMatrixAt(i, m.compose(b.p, q.setFromAxisAngle(s.set(0.5, 0.3, 0.8).normalize(), b.turn), s.setScalar(1)))
      }
      ball.instanceMatrix.needsUpdate = true
    },
  }
}

export function makeClouds() {
  const r = rng(31), puffy = (seed: number, c: string) => { const s = new Shape(), k = rng(seed); const heaps: [number, number, number, number][] = []
    // a level row at the bottom, and a heap on its middle
    const lay = (x: number, y: number, z: number, w: number) => { heaps.push([x, y, z, w]); s.ball(c, [x, y, z], [w, w * 0.72, w * 0.85]) }
    for (let i = 0; i < 7; i++) lay((i - 3) * 1.75 + (k() - 0.5) * 0.6, k() * 0.3, (k() - 0.5) * 2.2, 1.5 + k() * 0.5 + 0.7 * Math.sin((i / 6) * 3.14))
    for (let i = 0; i < 4; i++) lay((i - 1.5) * 1.5 + (k() - 0.3) * 1.2, 1.5 + Math.sin((i / 3) * 3.14) * 1.5 + k() * 0.4, (k() - 0.5) * 1.4, 1.5 + k() * 0.6)
    // knobs crowd over the top and spill out at the ends
    for (let i = 0; i < 30; i++) { const o = heaps[i % 11], a = k() * 6.283, e = 0.15 + k() * 1.1, q = 0.5 + k() * 0.6; s.knob(c, [o[0] + Math.cos(a) * Math.cos(e) * o[3] * 0.9, o[1] + Math.sin(e) * 1.45, o[2] + Math.sin(a) * Math.cos(e) * 1.6], [q * 1.15, q * 0.9, q]) }
    return s.build() }
  const group = new Group(), mk = (g: ReturnType<typeof puffy>, n: number, glow = '#000') => { const m = new InstancedMesh(g, material({ clean: true, cloud: true }, { emissive: glow }), n); m.frustumCulled = false; group.add(m); return m }
  const white = mk(puffy(1, '#ffffff'), 46, '#c2d6de'), smog = mk(puffy(2, '#a08a72'), 130), smoke = mk(new Shape().ball('#6b6057', [0, 0, 0], [1, 1, 1]).build(), 48)
  const spots = Array.from({ length: 130 }, (_, i) => ({ a: r() * 6.283, r: i < 46 ? 25 + r() * 145 : Math.acos(r() * 2 - 1) * R, h: r(), s: 0.7 + r() * 0.9, v: 0.4 + r() * 0.6 }))
  const m = new Matrix4(), near = new Vector3()
  return {
    group,
    step(time: number, clear: number, chimneys: { x: number; z: number; h: number }[], working: number, eye: Vector3) {
      const at = (i: number, h: number, size: number) => { const o = spots[i], a = o.a + (time * 0.55 * o.v) / Math.max(30, o.r), x = Math.cos(a) * o.r, z = Math.sin(a) * o.r; toWorld(x, z, h, near); size *= smooth(70, 135, near.distanceTo(eye)); return stand(x, z, h, a, size, size * 0.74, size, m) }
      let n = 0, k = 0
      for (let i = 0; i < 46; i++) { const s = spots[i].s * clear * (spots[i].r > 32 ? 1.75 : 0) * smooth(500, 1100, Math.hypot(eye.x, eye.y + R, eye.z) - R); // only from space; down here the sky has its own clouds
        if (s) { at(i, 40 + spots[i].h * 16, s); if (inView(near, 22)) white.setMatrixAt(n++, m) } }
      // smog over the bay thins away; the rest of the world keeps its own
      for (let i = 0; i < 130; i++) { const s = spots[i].s * (spots[i].r < 340 ? Math.max(0, 1 - clear * 1.25) * (i % 2 && spots[i].r > 42 ? 1.15 : 0) : 3.4); if (s) { at(i, 23 + spots[i].h * 9, s); if (inView(near, 40)) smog.setMatrixAt(k++, m) } }
      white.count = n; smog.count = k
      for (let i = 0; i < 48; i++) {
        const c = chimneys[i % 3], f = (time * 0.13 + i / 48 + (i % 3) * 0.1) % 1, g = Math.sin(f * Math.PI) * (0.9 + f * 3.4) * working
        smoke.setMatrixAt(i, stand(c.x + f * 15 + Math.sin(i * 7) * f * 2.5, c.z + Math.cos(i * 5) * f * 3 - f * 4, c.h + 13.5 + f * 14, i, g, g, g, m))
      }
      white.visible = clear > 0.02 && n > 0; smog.visible = k > 0; smoke.visible = working > 0
      for (const x of [white, smog, smoke]) x.instanceMatrix.needsUpdate = true
    },
  }
}
