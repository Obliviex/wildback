// The happy moment when something is put right: round white puffs hide the change, scatter and shrink, and a heart pops up.
import { ExtrudeGeometry, Group, InstancedMesh, Matrix4, Quaternion, Shape as Outline, Vector3 } from 'three'
import { R, clamp } from './globe.ts'
import { material } from './heal.ts'
import { Shape } from './shape.ts'

type Puff = { p: Vector3; way: Vector3; size: number; far: number; wait: number; t: number; hold: number; fade: number }
type Heart = { p: Vector3; size: number; wait: number; t: number }
const PUFFS = 200, HEARTS = 14, HIDE = new Matrix4().makeScale(0, 0, 0), CENTRE = new Vector3(0, -R, 0), STAY = 1.35
/** Shoots a little past the end, then settles. */
const pop = (t: number, past = 1.9) => { t = clamp(t) - 1; return 1 + (past + 1) * t * t * t + past * t * t }
const ease = (t: number) => { t = clamp(t); return t * t * (3 - 2 * t) }

function heartShape() {
  const o = new Outline()
  o.moveTo(0, -0.46).bezierCurveTo(-0.2, -0.26, -0.56, -0.04, -0.56, 0.22).bezierCurveTo(-0.56, 0.44, -0.4, 0.54, -0.27, 0.54).bezierCurveTo(-0.14, 0.54, -0.04, 0.46, 0, 0.34)
    .bezierCurveTo(0.04, 0.46, 0.14, 0.54, 0.27, 0.54).bezierCurveTo(0.4, 0.54, 0.56, 0.44, 0.56, 0.22).bezierCurveTo(0.56, -0.04, 0.2, -0.26, 0, -0.46)
  return new Shape().add(new ExtrudeGeometry(o, { depth: 0.1, curveSegments: 6, bevelEnabled: true, bevelThickness: 0.07, bevelSize: 0.05, bevelSegments: 2 }).translate(0, 0, -0.05), '#fffaf0').build()
}

export function makeJoy() {
  const group = new Group(), puffs: (Puff | null)[] = Array(PUFFS).fill(null), hearts: (Heart | null)[] = Array(HEARTS).fill(null)
  // the small lift in the glow keeps the shaded side of the white bright, as on a cloud
  const cloud = new InstancedMesh(new Shape().ball('#fbf7ec', [0, 0, 0], [0.4, 0.4, 0.4]).build().scale(2.5, 2.5, 2.5), material({ clean: true }, { emissive: '#5d6468' }), PUFFS)
  const love = new InstancedMesh(heartShape(), material({ clean: true }, { emissive: '#8b8780' }), HEARTS)
  for (const m of [cloud, love]) { m.frustumCulled = false; m.visible = false; for (let i = 0; i < m.count; i++) m.setMatrixAt(i, HIDE); group.add(m) }
  let nextPuff = 0, nextHeart = 0, live = 0
  const up = new Vector3(), side = new Vector3(), fwd = new Vector3(), at = new Vector3(), q = new Quaternion(), m = new Matrix4(), s = new Vector3(), still = new Quaternion()
  const frame = (p: Vector3) => { up.copy(p).sub(CENTRE).normalize(); side.set(1, 0, 0).addScaledVector(up, -up.x).normalize(); fwd.crossVectors(side, up) }
  const puff = (o: Puff) => { puffs[nextPuff] = o; nextPuff = (nextPuff + 1) % PUFFS; live = 1 }

  const joy = {
    group,
    /** True while anything is still on its way, so the picture has to keep being drawn. */
    get busy() { return live > 0 },
    /** Something has been cleaned or mended at `p`, a point in the world. `size` is about half its width in units. */
    cleaned(p: Vector3, size = 1, heart = true) {
      frame(p)
      const start = Math.random() * 6
      for (let i = 0; i < 10; i++) {
        const a = start + i * 2.4, lift = i < 3 ? 0.95 : 0.1 + Math.random() * 0.5
        const way = new Vector3().addScaledVector(side, Math.cos(a)).addScaledVector(fwd, Math.sin(a)).multiplyScalar(i < 3 ? 0.4 : 1).addScaledVector(up, lift)
        puff({ p: p.clone(), way, size: size * (0.3 + ((i * 7) % 5) * 0.07), far: size * (0.95 + Math.random() * 0.5), wait: Math.random() * 0.05, t: 0, hold: 0.16 + Math.random() * 0.1, fade: 0.38 + ((i * 3) % 5) * 0.07 })
      }
      if (heart) joy.heart(at.copy(p).addScaledVector(up, size * 0.9 + 0.5), 0.95, Math.min(1.1, 0.45 + size * 0.3))
    },
    /** A white heart that pops up over `p` after `wait` seconds. */
    heart(p: Vector3, wait = 0, size = 0.6) { hearts[nextHeart] = { p: p.clone(), size, wait, t: 0 }; nextHeart = (nextHeart + 1) % HEARTS; live = 1 },
    /** A little dust at the feet of someone who runs or lands. */
    dust(p: Vector3, size = 0.16) {
      frame(p)
      for (let i = 0; i < 3; i++) { const a = Math.random() * 6.283; puff({ p: p.clone(), way: new Vector3().addScaledVector(side, Math.cos(a)).addScaledVector(fwd, Math.sin(a)).addScaledVector(up, 0.5), size: size * (0.6 + Math.random() * 0.5), far: size * 2.4, wait: i * 0.02, t: 0, hold: 0.04, fade: 0.32 }) }
    },
    /** `eye` is where the camera is; hearts turn to face it. */
    step(dt: number, eye: Vector3) {
      if (!live) { cloud.visible = love.visible = false; return }
      live = 0
      let some = 0
      puffs.forEach((o, i) => {
        if (!o) return
        o.t += dt
        const t = o.t - o.wait, end = o.hold + o.fade
        if (t >= end) { puffs[i] = null; cloud.setMatrixAt(i, HIDE); return }
        live++; some++
        // pops up as one cloud, waits a moment, then flies apart while it shrinks
        const out = 0.45 + 0.55 * (1 - (1 - clamp((t - o.hold * 0.6) / end)) ** 3), big = pop(t / 0.13) * (1 - ease((t - o.hold) / o.fade))
        cloud.setMatrixAt(i, m.compose(at.copy(o.p).addScaledVector(o.way, o.far * out), still, s.setScalar(Math.max(1e-4, o.size * big))))
      })
      cloud.visible = some > 0
      some = 0
      hearts.forEach((o, i) => {
        if (!o) return
        o.t += dt
        const t = o.t - o.wait
        if (t >= STAY) { hearts[i] = null; love.setMatrixAt(i, HIDE); return }
        live++; some++
        if (t <= 0) { love.setMatrixAt(i, HIDE); return }
        up.copy(o.p).sub(CENTRE).normalize(); fwd.copy(eye).sub(o.p); fwd.addScaledVector(up, -fwd.dot(up))
        if (fwd.lengthSq() < 1e-6) fwd.set(0, 0, 1); fwd.normalize(); side.crossVectors(up, fwd)
        const size = o.size * pop(t / 0.26, 2.6) * (1 - ease((t - STAY + 0.24) / 0.24)), beat = 1 + Math.sin(clamp((t - 0.42) / 0.3) * Math.PI) * 0.12
        q.setFromRotationMatrix(m.makeBasis(side, up, fwd)).multiply(tilt.setFromAxisAngle(Z, Math.sin(t * 7) * 0.13 * Math.exp(-t * 1.6)))
        love.setMatrixAt(i, m.compose(at.copy(o.p).addScaledVector(up, (1 - (1 - clamp(t / STAY)) ** 2) * o.size * 0.7), q, s.set(size * (2 - beat), size * beat, size)))
      })
      love.visible = some > 0
      cloud.instanceMatrix.needsUpdate = love.instanceMatrix.needsUpdate = true
    },
  }
  return joy
}
const tilt = new Quaternion(), Z = new Vector3(0, 0, 1)
