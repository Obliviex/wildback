// Works out which animal the camera is pointed at, and whether anything stands in the way.
import { Group, IcosahedronGeometry, Matrix4, Mesh, MeshBasicMaterial, Vector3, type Object3D, type PerspectiveCamera, type WebGLRenderer } from 'three'
import { doing, PAGES, type Look, type Moment } from '../wildlife.ts'
import type { makeCreatures, Species } from './creatures.ts'
import { fromWorld } from './globe.ts'

/** The part of the screen that ends up in the photo, in screen pixels. */
export type Frame = { x: number; y: number; w: number; h: number }
/** An animal in the frame. `x`, `y` and `half` say where it is on the screen and how big. */
export type Subject = Look & { kind: Species; x: number; y: number; half: number; far: number; moments: Moment[] }
/** The biggest 3:2 frame that leaves room for the words around it. */
export function frameOf(w: number, h: number): Frame {
  const fh = Math.min(h * 0.74, (w * 0.88) / 1.5), fw = fh * 1.5
  return { x: (w - fw) / 2, y: (h - fh) / 2, w: fw, h: fh }
}
/** How high out of the water a swimmer has to be before you can see it. */
const SEEN: Partial<Record<Species, number>> = { dolphin: -0.1, whale: -0.7 }

/** How much of an animal's reach is really body: legs, tails and folded wings leave the rest empty. */
const BODY = 0.58
type Spotted = { s: Subject; b: object; spot: Vector3; radius: number; swims: boolean; score: number }

/** Asks the graphics chip whether anything hides an animal: tiny unseen dots are drawn just in front of it, and the chip tells whether any of a dot was left uncovered. */
export function makePeek(scene: Object3D, renderer: WebGLRenderer) {
  const gl = renderer.getContext() as WebGL2RenderingContext, MANY = 4, POINTS = [[0, 0], [0, 0.42], [0, -0.3], [-0.42, 0], [0.42, 0]]
  const shape = new IcosahedronGeometry(1, 0), glass = new MeshBasicMaterial({ colorWrite: false, depthWrite: false, transparent: true, fog: false }), group = new Group()
  const known = new Map<object, { ok: boolean; until: number }>(), right = new Vector3(), up = new Vector3()
  const dots = Array.from({ length: MANY * POINTS.length }, () => {
    const m = new Mesh(shape, glass), dot = { m, q: gl.createQuery()!, asked: false, ask: false }
    m.renderOrder = 9999; m.frustumCulled = false; m.visible = false
    m.onBeforeRender = () => { if (dot.ask) gl.beginQuery(gl.ANY_SAMPLES_PASSED, dot.q) }
    m.onAfterRender = () => { if (dot.ask) { gl.endQuery(gl.ANY_SAMPLES_PASSED); dot.ask = false; dot.asked = true; m.visible = false } }
    group.add(m)
    return dot
  })
  scene.add(group)
  let round: Spotted[] = []
  return {
    /** True once it is known to be in plain sight. */
    sees: (b: object, now: number) => { const k = known.get(b); return !!k && k.ok && k.until > now },
    ask(list: Spotted[], camera: PerspectiveCamera, now: number) {
      if (dots.some((d) => d.ask)) return
      if (round.length) {
        const used = dots.slice(0, round.length * POINTS.length)
        if (used.some((d) => d.asked && !gl.getQueryParameter(d.q, gl.QUERY_RESULT_AVAILABLE))) return
        round.forEach(({ b, swims }, i) => { const n = used.slice(i * POINTS.length, (i + 1) * POINTS.length).filter((d) => d.asked && gl.getQueryParameter(d.q, gl.QUERY_RESULT)).length; known.set(b, { ok: n >= (swims ? 1 : 3), /* the sea always hides part of a swimmer */ until: now + 0.35 }) })
      }
      if (known.size > 60) known.clear()
      for (const d of dots) { d.asked = false; d.m.visible = false }
      round = list.slice(0, MANY)
      right.setFromMatrixColumn(camera.matrixWorld, 0); up.setFromMatrixColumn(camera.matrixWorld, 1)
      list.slice(0, MANY).forEach((o, i) => POINTS.forEach(([x, y], k) => {
        const d = dots[i * POINTS.length + k], r = o.radius * BODY
        d.m.position.copy(o.spot).addScaledVector(right, x * r).addScaledVector(up, y * r)
        const far = d.m.position.distanceTo(camera.position), near = Math.max(0.2, far - o.radius)
        d.m.position.lerp(camera.position, 1 - near / far); d.m.scale.setScalar(r * 0.12)
        d.ask = d.m.visible = true
      }))
    },
    stop() { round = []; known.clear(); for (const d of dots) { d.ask = d.asked = false; d.m.visible = false } },
  }
}

export function makeFraming(flocks: ReturnType<typeof makeCreatures>['flocks'], peek: Pick<ReturnType<typeof makePeek>, 'sees' | 'ask'>) {
  const m = new Matrix4(), at = new Vector3(), on = new Vector3(), ahead = new Vector3(), to = new Vector3()
  /** The animal this picture is of: the biggest one near the middle that you can see. */
  return function look(camera: PerspectiveCamera, w: number, h: number, now: number): Subject | null {
    const f = frameOf(w, h), eye = camera.position, tall = Math.tan((camera.fov * Math.PI) / 360), found: Spotted[] = []
    for (const k of flocks) {
      const g = k.mesh.geometry
      if (!g.boundingSphere) g.computeBoundingSphere()
      for (const b of k.list) {
        if (b.shown < 0.8 || b.slot < 0 || b.high < (SEEN[k.kind] ?? -99)) continue
        k.mesh.getMatrixAt(b.slot, m)
        if (!m.elements[5] && !m.elements[4]) continue // too close to the lens to be drawn
        const size = Math.hypot(m.elements[0], m.elements[1], m.elements[2])
        at.copy(g.boundingSphere!.center).applyMatrix4(m)
        const far = at.distanceTo(eye)
        if (far > 110) continue
        on.copy(at).project(camera)
        if (on.z > 1) continue
        const x = ((on.x + 1) / 2) * w, y = ((1 - on.y) / 2) * h, radius = g.boundingSphere!.radius * size, half = (radius * (k.kind === 'gull' ? (b.path ? 0.75 : 0.32) : BODY) * h) / (2 * tall * far)
        if (x < f.x || x > f.x + f.w || y < f.y || y > f.y + f.h) continue
        ahead.setFromMatrixColumn(m, 2).normalize(); to.copy(eye).sub(at).normalize()
        const face = ahead.dot(to), share = (half * 2) / f.h
        if (share < 0.045) continue
        const [ex, ez] = fromWorld(eye), gaze = Math.atan2(ex - b.x, ez - b.z) - b.turn - b.look, off = Math.hypot(x - w / 2, y - h / 2) / f.h
        const room = half * 0.85, tallRoom = k.kind in SEEN ? half * 0.3 : room /* only the back of a swimmer shows */, whole = x - room > f.x && x + room < f.x + f.w && y - tallRoom > f.y && y + tallRoom < f.y + f.h
        found.push({ b, spot: at.clone(), radius, swims: k.kind in SEEN, score: Math.min(share, 0.5) * Math.exp(-((off * 3) ** 2)), s: { kind: k.kind, x, y, half, far, share, face, whole, moments: doing(k.kind, b, Math.abs(Math.atan2(Math.sin(gaze), Math.cos(gaze))), far) } })
      }
    }
    found.sort((a, b) => b.score - a.score)
    peek.ask(found, camera, now)
    const clear = (o: Spotted) => peek.sees(o.b, now)
    const best = found.find(clear)
    if (!best) return null
    if (PAGES[best.s.kind].moments.group && found.some((o) => o !== best && o.s.kind === best.s.kind && o.s.share > 0.07 && clear(o))) best.s.moments.push('group')
    return best.s
  }
}
