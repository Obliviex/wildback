// The people of the bay. Knees and elbows bend, feet keep pace with the ground, and friends stop to talk.
import { Color, Group, InstancedBufferAttribute, InstancedMesh, Matrix4, Quaternion, Vector3 } from 'three'
import { BENCHES } from './buildings.ts'
import { clamp, coast, height, mix, rng, stand, toWorld } from './globe.ts'
import { healAt, inView, material, shadowMaterial } from './heal.ts'
import { PLAZA, ROADS, type Spot } from './layout.ts'
import { Shape } from './shape.ts'

const SHIRTS = ['#e2574c', '#f3b63f', '#3f8fa8', '#f0855d', '#7b6bb0', '#5d8a5a'], SKIN = ['#e3a67c', '#b9744c', '#8a5539', '#f0bf98', '#6b4230'], HAIR = ['#33262a', '#6d4230', '#c98d45', '#d9d2cb'], LOWER = ['#3f5f9a', '#c9a878', '#5b4a5c', '#e8dcc4']
// which part of the body a vertex belongs to; the shader moves each part around its joints
const TORSO = 0, THIGH = 1, SHIN = 2, UPPER = 3, FORE = 4, HEAD = 5, MOUTH = 6

function person(i: number) {
  const s = new Shape(), shirt = SHIRTS[i % 6], skin = SKIN[(i * 3) % 5], hair = HAIR[(i * 7) % 4], lower = LOWER[(i * 5) % 4], nose = '#' + new Color(skin).multiplyScalar(0.84).getHexString(), skirt = i % 4 === 2
  const part = (id: number, side = 0) => { s.limb = [id, side, 0, 0] }
  const long = i % 3 === 1, shoe = ['#4a5f8f', '#a5523f', '#5b4a44', '#f6ecd8'][i % 4]
  for (const side of [-1, 1]) {
    const x = side * 0.12
    part(THIGH, side)
    s.ball(lower, [x, 0.76, 0], [0.13, 0.12, 0.13]).tube(lower, [x, long ? 0.6 : 0.63, 0], long ? 0.1 : 0.135, long ? 0.34 : 0.27, 0.122, 10).ball(long ? lower : skin, [x, 0.44, 0], [0.092, 0.1, 0.092])
    if (!long) s.tube(skin, [x, 0.5, 0], 0.086, 0.16, 0.094, 9)
    part(SHIN, side)
    s.tube(long ? lower : skin, [x, 0.3, 0], long ? 0.095 : 0.07, 0.3, 0.092, 9)
    if (!long) s.tube('#fbf6ec', [x, 0.19, 0], 0.078, 0.15, 0.086, 9)
    s.orb(shoe, [x, 0.075, 0.055], [0.1, 0.085, 0.175]).box('#efe6d8', [x, 0.018, 0.055], [0.16, 0.03, 0.3])
    part(UPPER, side); s.ball(shirt, [side * 0.235, 1.3, 0], [0.105, 0.11, 0.11]).tube(shirt, [side * 0.268, 1.2, 0], 0.112, 0.19, 0.092, 10).tube(skin, [side * 0.272, 1.08, 0], 0.056, 0.15, 0.062, 8).ball(skin, [side * 0.272, 1.015, 0], [0.058, 0.058, 0.058])
    part(FORE, side); s.tube(skin, [side * 0.272, 0.9, 0], 0.05, 0.22, 0.058, 8).ball(skin, [side * 0.272, 0.765, 0.01], [0.072, 0.09, 0.08]).ball(skin, [side * 0.205, 0.79, 0.045], [0.032, 0.055, 0.032])
  }
  part(TORSO)
  s.tube(shirt, [0, 1.09, 0], 0.215, 0.5, 0.185, 14).ball(shirt, [0, 1.32, 0], [0.2, 0.11, 0.155]).ball(lower, [0, 0.83, 0], [0.215, 0.12, 0.19])
  if (skirt) s.tube(shirt, [0, 0.72, 0], 0.31, 0.36, 0.2, 14)
  if (i % 3 === 0) s.ball('#5a6f4a', [0, 1.13, -0.23], [0.17, 0.22, 0.13]).box('#5a6f4a', [0.12, 1.2, 0.165], [0.05, 0.34, 0.03]).box('#5a6f4a', [-0.12, 1.2, 0.165], [0.05, 0.34, 0.03])
  part(HEAD)
  s.base.makeScale(1.17, 1.17, 1.17).setPosition(0, -0.17 * 1.44, 0) // big heads carry the expression
  s.tube(skin, [0, 1.43, 0], 0.07, 0.14, 0.07, 8).orb(skin, [0, 1.7, 0.005], [0.255, 0.25, 0.24]).cone(nose, [0, 1.69, 0.262], 0.05, 0.12, 4, [0.35, 0.785, 0])
  for (const x of [-1, 1]) s.ball(skin, [x * 0.25, 1.68, 0], [0.045, 0.06, 0.04]).ball('#2a2026', [x * 0.095, 1.73, 0.222], [0.024, 0.034, 0.018]).box(hair === '#d9d2cb' ? '#a59b94' : hair, [x * 0.097, 1.795, 0.222], [0.07, 0.016, 0.02], [0, x * 0.35, -x * 0.12])
  const top = i % 6
  s.orb(hair, [0, 1.78, -0.045], [0.268, 0.222, 0.25])
  if (top === 1 || top === 4) s.ball(hair, [0, 1.6, -0.17], [0.22, 0.28, 0.12])
  if (top === 2) s.ball(hair, [0, 1.72, -0.31], [0.1, 0.1, 0.1]).ball(hair, [0, 1.55, -0.36], [0.08, 0.17, 0.08])
  if (top === 0) s.orb('#cf3a35', [0, 1.85, -0.02], [0.28, 0.185, 0.27]).orb('#fff6e6', [0, 1.885, 0.1], [0.2, 0.15, 0.175]).ball('#cf3a35', [0, 2.035, 0], [0.035, 0.025, 0.035]).box('#d8433b', [0, 1.83, 0.31], [0.32, 0.035, 0.24], [0.14, 0, 0])
  if (top === 3) s.tube('#ecc98a', [0, 1.87, -0.01], 0.45, 0.035, 0.45, 18, [-0.06, 0, 0]).tube('#ecc98a', [0, 1.96, -0.01], 0.255, 0.18, 0.2, 14).tube('#c25a48', [0, 1.9, -0.01], 0.262, 0.05, 0.255, 14)
  if (top === 5) s.tube('#a08a5a', [0, 1.86, 0], 0.37, 0.1, 0.26, 16).tube('#a08a5a', [0, 1.95, 0], 0.255, 0.14, 0.19, 14)
  for (const x of [-1, 1]) s.box('#74382f', [x * 0.05, 1.606, 0.226], [0.045, 0.013, 0.02], [0, x * 0.2, x * 0.55])
  part(MOUTH); s.ball('#7a2f33', [0, 1.6, 0.222], [0.042, 0.034, 0.022])
  s.base.identity()
  s.limb = [0, 0, 0, 0]
  return s
}

type Who = {
  x: number; z: number; turn: number; face: number; road: Spot[]; leg: number; dir: number; tx: number; tz: number; speed: number; size: number; seed: number
  phase: number; walk: number; talk: number; sit: number; wave: number; hop: number; shown: number
  state: 'walk' | 'rest' | 'talk' | 'sit'; left: number; friends: Who[]; voice: number; shy: number; skip: boolean
}

export function makePeople() {
  const group = new Group(), rand = rng(88), KINDS = 12, EACH = 7, k = { limbs: 'person' } as const, everyone: Who[] = []
  const meshes = Array.from({ length: KINDS }, (_, i) => {
    const mesh = new InstancedMesh(person(i).build(), material(k), EACH), step = new InstancedBufferAttribute(new Float32Array(EACH * 4), 4), mood = new InstancedBufferAttribute(new Float32Array(EACH * 2), 2)
    mesh.geometry.setAttribute('aStep', step); mesh.geometry.setAttribute('aMood', mood)
    mesh.castShadow = mesh.receiveShadow = true
    mesh.customDepthMaterial = shadowMaterial(k)
    mesh.frustumCulled = false
    group.add(mesh)
    return { mesh, step, mood }
  })
  for (let n = 0; n < KINDS * EACH; n++) {
    const road = ROADS[Math.floor(rand() * ROADS.length)], leg = Math.floor(rand() * (road.length - 1)), t = rand(), kid = n % 7 === 3
    const w: Who = {
      x: mix(road[leg].x, road[leg + 1].x, t), z: mix(road[leg].z, road[leg + 1].z, t), turn: 0, face: 0, road, leg, dir: 1, tx: 0, tz: 0, speed: kid ? 1.5 : 0.95 + rand() * 0.4, size: kid ? 0.72 : 0.95 + rand() * 0.14, seed: rand(),
      phase: rand() * 6, walk: 0, talk: 0, sit: 0, wave: 0, hop: 0, shown: 1, state: 'walk', left: 0, friends: [], voice: 0, shy: rand() * 20, skip: kid,
    }
    everyone.push(w)
    aim(w)
  }
  // some are already sitting, and some are already deep in conversation
  BENCHES.slice(0, 9).forEach((b, i) => {
    const w = everyone[i * 5 + 1], side = i % 2 ? 0.4 : -0.4
    Object.assign(w, { x: b.x + Math.cos(b.turn) * side + Math.sin(b.turn) * 0.02, z: b.z - Math.sin(b.turn) * side + Math.cos(b.turn) * 0.02, turn: b.turn, face: b.turn, state: 'sit', sit: 1 })
  })
  for (const [i, at] of ([[2, 3], [9.5, -13.5], [-12, 4.5], [24, 6], [13, -8]] as const).entries()) {
    const set = everyone.filter((w) => w.state === 'walk').slice(i, i + (i % 2 ? 3 : 2)), z = Math.min(at[1], coast(at[0]) - 11)
    set.forEach((w, n) => { const a = (n / set.length) * 6.283 + i; w.x = at[0] + Math.cos(a) * 0.72; w.z = z + Math.sin(a) * 0.72 })
    chat(set, 25 + rand() * 40)
  }
  function aim(w: Who) {
    const to = w.road[w.dir > 0 ? w.leg + 1 : w.leg], a = (w.seed - 0.5) * 2.2
    w.tx = to.x + a; w.tz = to.z + a
    if (Math.hypot(to.x - PLAZA.x, to.z - PLAZA.z) < 1) { w.tx = PLAZA.x + Math.cos(w.seed * 44) * 3.7; w.tz = PLAZA.z + Math.sin(w.seed * 44) * 3.7 }
  }
  function chat(set: Who[], time: number) {
    const cx = set.reduce((s, w) => s + w.x, 0) / set.length, cz = set.reduce((s, w) => s + w.z, 0) / set.length
    set.forEach((w, i) => { w.state = 'talk'; w.left = time; w.friends = set; w.face = Math.atan2(cx - w.x, cz - w.z); w.voice = i === 0 ? 2 + Math.random() * 2 : 0 })
  }

  // the little "…" that floats over whoever is speaking
  const b = new Shape().ball('#ffffff', [0, 0, 0], [0.46, 0.27, 0.06]).cone('#ffffff', [0, -0.28, 0], 0.1, 0.2, 3, [Math.PI, 0, 0])
  for (const x of [-0.18, 0, 0.18]) b.ball('#4c5a70', [x, 0, 0.055], [0.05, 0.05, 0.03])
  const bubbles = new InstancedMesh(b.build(), material({ clean: true }), 14)
  bubbles.frustumCulled = false
  group.add(bubbles)

  const m = new Matrix4(), p = new Vector3(), q = new Quaternion() , one = new Vector3()
  const turnTo = (w: Who, to: number, rate: number) => { const d = to - w.turn; w.turn += Math.atan2(Math.sin(d), Math.cos(d)) * Math.min(1, rate) }
  function step(dt: number, eye: { position: Vector3; quaternion: Quaternion }) {
    let said = 0
    const used = new Array(KINDS).fill(0)
    everyone.forEach((w, n) => {
      let go = 0
      w.hop = Math.max(0, w.hop - dt * 1.7)
      if (w.hop > 0.9) { w.wave = 2.4; w.hop = 0.89 }
      w.wave = Math.max(0, w.wave - dt)
      const heal = healAt(w.x, w.z)
      if (w.wave > 0) { // they stop, turn to you and wave
        const [ex, ez] = [eye.position.x, eye.position.z]
        if (w.state !== 'sit') turnTo(w, Math.atan2(ex - w.x, ez - w.z), dt * 6)
      } else if (w.state === 'walk') {
        const dx = w.tx - w.x, dz = w.tz - w.z, d = Math.hypot(dx, dz)
        if (d < 0.3) {
          w.leg += w.dir
          if (w.leg < 0 || w.leg > w.road.length - 2) { w.dir = -w.dir; w.leg = clamp(w.leg, 0, w.road.length - 2) }
          aim(w)
          if (Math.random() < 0.3) { w.state = 'rest'; w.left = 1.5 + Math.random() * 4 }
        } else {
          turnTo(w, Math.atan2(dx, dz), dt * 4.5)
          const speed = w.speed * mix(1.25, 1, heal) * w.walk // sets off gently, rather than sliding away
          w.x += Math.sin(w.turn) * speed * dt; w.z += Math.cos(w.turn) * speed * dt
          w.phase += (speed * dt * 4.3) / w.size
          const px = w.x - PLAZA.x, pz = w.z - PLAZA.z, pd = Math.hypot(px, pz)
          if (pd < 2.9) { w.x = PLAZA.x + (px / pd) * 2.9; w.z = PLAZA.z + (pz / pd) * 2.9; const side = dx * pz - dz * px > 0 ? 1 : -1; w.x += (pz / pd) * side * dt * 1.2; w.z -= (px / pd) * side * dt * 1.2 }
          go = 1
        }
        w.shy -= dt
        if (w.shy < 0) { // meeting someone they know
          w.shy = 1 + Math.random()
          // lookalikes don't stroll side by side: one of them turns back
          if (everyone.some((o, k) => k < n && k % KINDS === n % KINDS && Math.hypot(o.x - w.x, o.z - w.z) < 5)) { w.dir = -w.dir; aim(w); w.shy = 9 }
          const o = everyone.find((o) => o !== w && o.state === 'walk' && o.shy < 6 && Math.hypot(o.x - w.x, o.z - w.z) < 1.7)
          if (o && Math.random() < 0.55) chat([w, o], 8 + Math.random() * 12)
        }
      } else if (w.state === 'talk') {
        w.left -= dt
        turnTo(w, w.face, dt * 5)
        for (const o of w.friends) if (o !== w) { // not nose to nose, and not shouting distance
          const dx = w.x - o.x, dz = w.z - o.z, d = Math.hypot(dx, dz) || 1, want = 1.2 * (w.size + o.size) * 0.5
          if (Math.abs(d - want) > 0.05) { const s = clamp(want - d, -0.5, 0.5) * dt; w.x += (dx / d) * s; w.z += (dz / d) * s }
        }
        if (w.voice > 0) { w.voice -= dt; if (w.voice <= 0) { const others = w.friends.filter((o) => o !== w && o.state === 'talk'); if (others.length) others[Math.floor(Math.random() * others.length)].voice = 1.6 + Math.random() * 2.8 } }
        if (w.left <= 0) { w.state = 'walk'; w.shy = 15 + Math.random() * 25; w.voice = 0; if (Math.random() < 0.5) w.wave = 1.1; w.friends = [] }
      } else if (w.state === 'rest') { w.left -= dt; if (w.left <= 0) w.state = 'walk' }
      const want = go ? 1 : w.state === 'walk' && w.wave <= 0 ? 0.35 : 0
      w.walk += (want - w.walk) * Math.min(1, dt * 5)
      w.talk += ((w.state === 'talk' && w.voice > 0 ? 1 : 0) - w.talk) * Math.min(1, dt * 7)
      const { mesh, step, mood } = meshes[n % KINDS], bounce = w.skip ? Math.abs(Math.sin(w.phase)) * 0.16 * w.walk : 0, y = Math.max(0, height(w.x, w.z)) + 0.02 + bounce
      if (!inView(toWorld(w.x, w.z, y, p), 2)) return
      const i = used[n % KINDS]++
      mesh.setMatrixAt(i, stand(w.x, w.z, y, w.turn, w.size, w.size, w.size, m))
      step.setXYZW(i, w.phase, w.walk, w.talk, w.seed)
      mood.setXY(i, w.sit, clamp(w.wave * 3))
      if (w.talk > 0.3 && said < 14 && toWorld(w.x, w.z, y + 2.55 * w.size, p).distanceTo(eye.position) < 95) bubbles.setMatrixAt(said++, m.compose(p, q.copy(eye.quaternion), one.setScalar(clamp(w.talk * 1.2 - 0.2) * 0.95)))
    })
    bubbles.count = said
    bubbles.visible = said > 0
    bubbles.instanceMatrix.needsUpdate = true
    for (const [k, o] of meshes.entries()) { o.mesh.count = used[k]; o.mesh.instanceMatrix.needsUpdate = true; o.step.needsUpdate = true; o.mood.needsUpdate = true }
  }
  return { group, step, everyone, meshes: meshes.map((o) => o.mesh), kinds: KINDS }
}
