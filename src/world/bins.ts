// Emptying your sack: the lid of a trash can swings up, what you picked up tumbles in, and the lid falls shut.
import { InstancedMesh, Matrix4, Mesh, Object3D, Quaternion, Vector3, Box3, Group } from 'three'
import { clamp, smooth } from './globe.ts'
import { material } from './heal.ts'
import { BINS } from './layout.ts'
import { Shape } from './shape.ts'

/** Seconds: the lid is up, the lid starts to fall, the lid is shut. */
const UP = 0.5, DOWN = 1.95, SHUT = 2.2
type Sound = 'open' | 'drop' | 'shut'
type Piece = { m: Object3D; t: number; from: Vector3; to: Vector3; turn: Vector3; size: number; down: boolean }

export function makeBins(heard: (what: Sound) => void) {
  const group = new Group(), lids = new InstancedMesh(new Shape(true).as('plain').box('#4a4f47', [0, 0.035, 0.26], [0.46, 0.05, 0.52]).box('#3b3f39', [0, 0.03, 0.525], [0.3, 0.035, 0.03]).box('#5a6057', [0, 0.065, 0.26], [0.36, 0.02, 0.4]).build(), material({ skin: true }), Math.max(1, BINS.length * 2))
  lids.castShadow = lids.receiveShadow = true; lids.frustumCulled = false; group.add(lids)
  const m = new Matrix4(), n = new Matrix4(), v = new Vector3(), q = new Quaternion(), box = new Box3()
  /** Sets one lid. `side` says which edge it hinges on: 1 for the back, -1 for the front. */
  const lid = (i: number, can: number, open: number, side: number) => {
    m.copy(BINS[i].base).multiply(n.makeTranslation(can ? 0.3 : -0.3, 0.8, -0.25 * side))
    if (side < 0) m.multiply(n.makeRotationY(Math.PI))
    lids.setMatrixAt(i * 2 + can, m.multiply(n.makeRotationX(-open))); lids.instanceMatrix.needsUpdate = true
  }
  BINS.forEach((_, i) => { lid(i, 0, 0, 1); lid(i, 1, 0, 1) })
  let now: { i: number; can: number; side: number; t: number; said: number } | null = null, pieces: Piece[] = []
  const clear = () => { for (const p of pieces) { p.m.removeFromParent(); (p.m as Mesh).geometry?.dispose() } pieces = [] }

  return {
    group,
    get busy() { return !!now },
    /** Starts to open the can nearest to `eye`, on the side away from it. Returns where its opening is. */
    open(i: number, eye: Vector3) {
      if (now) this.shut()
      v.copy(eye).applyMatrix4(m.copy(BINS[i].base).invert())
      now = { i, can: v.x > 0 ? 1 : 0, side: v.z >= 0 ? 1 : -1, t: 0, said: 0 }
      return new Vector3(now.can ? 0.3 : -0.3, 0.8, 0).applyMatrix4(BINS[i].base)
    },
    /** Lets one thing fall from `at` into the open can. */
    drop(thing: Object3D, at: Vector3) {
      if (!now) return
      const wide = Math.max(...box.setFromObject(thing).getSize(v).toArray(), 0.01), base = BINS[now.i].base, k = pieces.length, r = (s: number) => (Math.random() - 0.5) * s
      group.add(thing)
      pieces.push({ m: thing, t: 0, from: at.clone().applyMatrix4(m.copy(base).invert()), to: new Vector3((now.can ? 0.3 : -0.3) + r(0.2), 0.44 + k * 0.016, r(0.22)), turn: new Vector3(r(14), r(10), r(14)), size: thing.scale.x * clamp(0.17 / wide, 0.2, 1.6), down: false })
    },
    step(dt: number) {
      if (!now) return
      now.t += dt
      const { t, i, can, side } = now, up = t < DOWN ? smooth(0.1, UP, t) + Math.sin(clamp((t - UP) / 0.35) * Math.PI) * 0.07 : 1 - clamp((t - DOWN) / (SHUT - DOWN)) ** 2
      lid(i, can, up * 1.95, side)
      if (!now.said && t > 0.1) { now.said = 1; heard('open') }
      for (const p of pieces) {
        p.t += dt
        const u = clamp(p.t / 0.52), over = smooth(0, 0.62, u), fall = p.to.y - p.from.y - 0.16
        v.set(p.from.x + (p.to.x - p.from.x) * over, p.from.y + 0.16 * u + fall * u * u, p.from.z + (p.to.z - p.from.z) * over)
        p.m.position.copy(v.applyMatrix4(BINS[i].base))
        if (u < 1) p.m.quaternion.multiply(q.setFromAxisAngle(v.copy(p.turn).normalize(), p.turn.length() * dt))
        else if (!p.down) { p.down = true; heard('drop') }
        p.m.scale.setScalar(p.size)
      }
      if (t >= SHUT) { heard('shut'); this.shut() }
    },
    /** Shuts it at once and clears everything away. */
    shut() { if (now) { lid(now.i, now.can, 0, 1); now = null } clear() },
  }
}
