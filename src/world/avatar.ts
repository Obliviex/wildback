// You, seen from outside: a person with a backpack who walks, runs, jumps, swims, rides and bends down for things as you do.
import { Group, InstancedBufferAttribute, InstancedMesh, Matrix4, Quaternion, Vector3 } from 'three'
import { personShadow, personSkin, REACH, strideOf } from './body.ts'
import { clamp, dirAt, smooth, toWorld } from './globe.ts'
import { person } from './people.ts'

const SIZE = 0.74, X = new Vector3(1, 0, 0), Y = new Vector3(0, 1, 0), Z = new Vector3(0, 0, 1)
/** The number of each way of holding yourself, as the drawing code knows them. */
const REACHING = 12, SWIMMING = 13, RIDING = 14, RUNNING = 15, WAVING = 0
export type Stance = {
  x: number; z: number; /** How high your feet are. */ up: number
  /** The way you face when you stand still, and how fast you go. */
  look: number; vx: number; vz: number
  air: number; duck: number; still: boolean
  /** Swimming: how high your eyes are, how hard you pull, where your arms are and how steeply you go. */
  swim?: { y: number; push: number; arms: number; rise: number }
  /** Riding: how you sit. */
  ride?: { kind: 'bike' | 'boat'; turn: number; tilt: number; pedal: number }
  /** Indoors the ground is flat. */
  flat?: boolean
}
export function makeAvatar() {
  const mesh = new InstancedMesh(person(12).build(), personSkin(), 1), group = new Group(), [step, mood, way] = [0, 1, 2].map(() => new InstancedBufferAttribute(new Float32Array(4), 4))
  mesh.geometry.setAttribute('aStep', step); mesh.geometry.setAttribute('aMood', mood); mesh.geometry.setAttribute('aWay', way)
  mesh.castShadow = mesh.receiveShadow = true; mesh.customDepthMaterial = personShadow(); mesh.frustumCulled = false
  group.add(mesh); group.visible = false
  const m = new Matrix4(), q = new Quaternion(), p = new Quaternion(), at = new Vector3(), n = new Vector3(), big = new Vector3()
  let turn = 0, phase = 0, walk = 0, run = 0, reach = 9, hail = 9, flat = 0, lean = 0, steep = 0
  return {
    group,
    /** Bends down for something, or waves. */
    reach() { reach = 0 }, wave() { hail = 0 },
    get turn() { return turn },
    step(dt: number, s: Stance) {
      const fast = Math.hypot(s.vx, s.vz), soft = (k: number) => 1 - Math.exp(-dt * k), want = s.ride ? s.ride.turn : fast > 0.35 ? Math.atan2(s.vx, s.vz) : reach < 0.7 || s.swim ? s.look : turn
      const by = Math.atan2(Math.sin(want - turn), Math.cos(want - turn)), swing = by * (s.ride ? 1 : soft(11))
      turn += swing
      lean += (clamp((-swing / Math.max(dt, 0.004)) * 0.02 * Math.min(1, fast / 3), -0.12, 0.12) - lean) * soft(8)
      const go = s.swim || s.ride || s.air > 0.05 ? 0 : fast
      walk += (clamp(go / 0.9) - walk) * soft(12); run += (smooth(1.35, 2.5, go) - run) * soft(8)
      phase += ((go * dt) / (strideOf(REACH, run) * SIZE)) * Math.PI * 2
      reach += dt; hail += dt
      const bend = smooth(0, 0.18, reach) * smooth(0.62, 0.36, reach), wave = smooth(0, 0.25, hail) * smooth(1.7, 1.3, hail)
      flat += ((s.swim ? 0.3 + 1.1 * clamp(s.swim.push) : 0) - flat) * soft(5); steep += ((s.swim?.rise ?? 0) - steep) * soft(5)
      if (s.flat) { at.set(s.x, s.up + s.air, s.z); q.identity() }
      else { dirAt(s.x, s.z, n); q.setFromUnitVectors(Y, n); toWorld(s.x, s.z, s.swim ? s.swim.y - (s.swim.y > -0.1 ? 0.24 : 0.1) : s.up + s.air, at) }
      q.multiply(p.setFromAxisAngle(Y, turn))
      if (s.swim) { q.multiply(p.setFromAxisAngle(X, clamp(flat - steep * clamp(s.swim.push), -0.6, 2.6))); at.addScaledVector(n.copy(Y).applyQuaternion(q), -1.58 * SIZE) }
      else if (s.ride) q.multiply(p.setFromAxisAngle(Z, s.ride.tilt)).multiply(p.setFromAxisAngle(X, s.ride.kind === 'bike' ? 0.13 : 0))
      else q.multiply(p.setFromAxisAngle(X, run * 0.13))
      mesh.setMatrixAt(0, m.compose(at, q, big.setScalar(SIZE))); mesh.instanceMatrix.needsUpdate = true
      const act = s.swim ? SWIMMING : s.ride?.kind === 'bike' ? RIDING : bend > 0 ? REACHING : run > 0.02 || s.air > 0.05 ? RUNNING : WAVING
      const pedal = s.ride?.kind === 'bike' ? s.ride.pedal : s.swim ? s.swim.arms * Math.PI * 2 : phase
      step.setXYZW(0, pedal, s.swim || s.ride ? 0 : walk + run, 0, 0.31)
      way.setXYZW(0, act, act === REACHING ? bend : act === RUNNING ? Math.max(run, s.air > 0.05 ? 1 : 0) : 1, lean, 0)
      mood.setXYZW(0, s.ride?.kind === 'boat' ? 1 : s.duck * 0.28, wave, 0, 0)
      step.needsUpdate = way.needsUpdate = mood.needsUpdate = true
    },
  }
}
