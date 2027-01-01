// People on bicycles and boats under sail. Each follows a smooth closed line of its own, slows down for bends, keeps its distance and goes round whatever is in the way.
import { plan } from './plan.ts'
import { BufferAttribute, BufferGeometry, Group, InstancedBufferAttribute, InstancedMesh, DoubleSide, Matrix4, Mesh, MeshBasicMaterial, Quaternion, Vector3, type Object3D } from 'three'
import { personShadow, personSkin } from './body.ts'
import { bed, clamp, dirAt, mix, rng, shore, stand, toWorld } from './globe.ts'
import { healAt, inView, material } from './heal.ts'
import { BRIDGES, floorAt, PIERS, RIG, ROADS, type Spot } from './layout.ts'
import { person } from './people.ts'
import { cranks, frame, front, HEADSET, wheel, WHEEL } from './rides.ts'

/** How the traffic behaves, all in one place. Distances are in metres, speeds in metres a second. */
const RULES = {
  bike: { fast: 3.1, slow: 1.1, /** How hard it may lean on a bend: more is faster corners. */ grip: 1.5, push: 0.9, brake: 3.2, gap: 1.3, see: 4.5, aside: 0.75 },
  boat: { fast: 1.5, slow: 0.5, grip: 0.16, push: 0.16, brake: 0.5, gap: 3.6, see: 9, aside: 1.8 },
}
const STEP = 0.5
export type Track = { x: Float32Array; z: Float32Array; pace: Float32Array; n: number }

/** The shortest way over open ground. Going over your own tracks costs extra, so there and back again becomes a round trip. */
function find(a: Spot, b: Spot, cell: number, open: (i: number, j: number) => number, used: Set<number>): Spot[] | null {
  const key = (i: number, j: number) => (i + 400) * 1024 + j + 400, ai = Math.round(a.x / cell), aj = Math.round(a.z / cell), bi = Math.round(b.x / cell), bj = Math.round(b.z / cell)
  const cost = new Map([[key(ai, aj), 0]]), from = new Map<number, number>(), heap: [number, number, number][] = [[0, ai, aj]], done = new Set<number>()
  const put = (e: [number, number, number]) => { let k = heap.push(e) - 1; while (k) { const p = (k - 1) >> 1; if (heap[p][0] <= heap[k][0]) break; [heap[p], heap[k]] = [heap[k], heap[p]]; k = p } }
  const take = () => { const top = heap[0], last = heap.pop()!; if (heap.length) { heap[0] = last; for (let k = 0; ;) { let c = k * 2 + 1; if (c >= heap.length) break; if (c + 1 < heap.length && heap[c + 1][0] < heap[c][0]) c++; if (heap[k][0] <= heap[c][0]) break; [heap[c], heap[k]] = [heap[k], heap[c]]; k = c } } return top }
  while (heap.length) {
    const [, i, j] = take(), me = key(i, j)
    if (done.has(me)) continue
    done.add(me)
    if (i === bi && j === bj) { const out: Spot[] = []; for (let k: number | undefined = me; k !== undefined; k = from.get(k)) { used.add(k); out.push({ x: (Math.floor(k / 1024) - 400) * cell, z: ((k % 1024) - 400) * cell }) } return out.reverse() }
    if (done.size > 24000) return null
    for (let di = -1; di < 2; di++) for (let dj = -1; dj < 2; dj++) {
      if (!di && !dj) continue
      const k = key(i + di, j + dj), price = done.has(k) ? 0 : open(i + di, j + dj)
      if (!price) continue
      let tread = 1; for (let u = -1; u < 2; u++) for (let v = -1; v < 2; v++) if (used.has(key(i + di + u, j + dj + v))) tread = 5
      const c = cost.get(me)! + Math.hypot(di, dj) * price * tread
      if (c < (cost.get(k) ?? 1e9)) { cost.set(k, c); from.set(k, me); put([c + Math.hypot(i + di - bi, j + dj - bj), i + di, j + dj]) }
    }
  }
  return null
}
/** Draws a closed line through rough points as one smooth curve, without letting it leave open ground. */
function smoothed(pts: Spot[], free: (x: number, z: number) => boolean, rounds: number, rule: { fast: number; slow: number; grip: number; push: number; brake: number }, tight: number): Track | null {
  const even = (p: Spot[]) => { // the same distance between all points
    const out: Spot[] = []; let left = 0
    for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length], l = Math.hypot(b.x - a.x, b.z - a.z); for (; left < l; left += STEP) out.push({ x: mix(a.x, b.x, left / l), z: mix(a.z, b.z, left / l) }); left -= l }
    return out
  }
  let p = even(pts)
  if (p.length < 50) return null
  for (let r = 0; r < rounds; r++) {
    if (r % 30 === 29) p = even(p)
    const n = p.length, wide = r < rounds / 2 ? 4 : 2
    p = p.map((o, i) => { const a = p[(i + n - wide) % n], b = p[(i + wide) % n], x = mix(o.x, (a.x + b.x) / 2, 0.5), z = mix(o.z, (a.z + b.z) / 2, 0.5); return free(x, z) ? { x, z } : o })
  }
  p = even(p)
  if (p.length < 50) return null
  const n = p.length, t: Track = { x: new Float32Array(n), z: new Float32Array(n), pace: new Float32Array(n), n }
  for (let i = 0; i < n; i++) {
    const a = p[(i + n - 2) % n], o = p[i], b = p[(i + 2) % n], u = Math.atan2(o.x - a.x, o.z - a.z), v = Math.atan2(b.x - o.x, b.z - o.z), bend = Math.abs(Math.atan2(Math.sin(v - u), Math.cos(v - u))) / (STEP * 2)
    if (bend > 1 / tight || !free(o.x, o.z)) return null
    t.x[i] = o.x; t.z[i] = o.z; t.pace[i] = clamp(Math.sqrt(rule.grip / Math.max(bend, 1e-3)), rule.slow, rule.fast)
  }
  // brake before the bend, and only pick up speed after it
  for (let i = 2 * n; i--;) { const k = i % n, next = t.pace[(k + 1) % n]; t.pace[k] = Math.min(t.pace[k], Math.sqrt(next * next + rule.brake * 0.35 * STEP)) }
  for (let i = 0; i < 2 * n; i++) { const k = i % n, last = t.pace[(k + n - 1) % n]; t.pace[k] = Math.min(t.pace[k], Math.sqrt(last * last + 2 * rule.push * STEP)) }
  return t
}
export const along = (t: Track, s: number, out: { x: number; z: number; turn: number; pace: number }, aside = 0) => {
  const f = (((s / STEP) % t.n) + t.n) % t.n, i = Math.floor(f) % t.n, j = (i + 1) % t.n, k = f - Math.floor(f), h = (i + t.n - 1) % t.n, l = (j + 1) % t.n
  const dx = mix(t.x[j] - t.x[h], t.x[l] - t.x[i], k), dz = mix(t.z[j] - t.z[h], t.z[l] - t.z[i], k), d = Math.hypot(dx, dz) || 1
  out.x = mix(t.x[i], t.x[j], k) + (dz / d) * aside; out.z = mix(t.z[i], t.z[j], k) - (dx / d) * aside; out.turn = Math.atan2(dx, dz); out.pace = mix(t.pace[i], t.pace[j], k)
  return out
}

export type Mover = { kind: 'bike' | 'boat'; x: number; z: number; turn: number; speed: number; shown: number; s: number; aside: number; want: number; wait: number; roll: number; track: Track }
type Here = { solid: { free(x: number, z: number, r: number, where?: 'sea'): boolean }; /** People, animals and you, near this spot. */ near(x: number, z: number, reach: number): Spot[]; boats: { m: Object3D; x: number; z: number; turn: number; tied?: boolean }[]; /** Whether people cycle here yet. */ out?(x: number, z: number): boolean }

/** Finds the cyclists' lines: up a street on the right-hand side, round at the end, and back down on the other side. Separate from the drawing, so it can be tried out without a screen. */
export function bikeTracks(solid: Here['solid'], many: number) {
  const free = (x: number, z: number) => Math.hypot(x, z) < 96 && shore(x, z) > 1.5 && solid.free(x, z, 0.28) && !BRIDGES.some((b) => b.some((q) => Math.hypot(q.x - x, q.z - z) < 2.6)), found: Track[] = []
  for (const road of ROADS) {
    const mid: Spot[] = []; for (let i = 1; i < road.length; i++) { const a = road[i - 1], b = road[i], n = Math.max(1, Math.round(Math.hypot(b.x - a.x, b.z - a.z) / 0.6)); for (let k = 0; k < n; k++) mid.push({ x: mix(a.x, b.x, k / n), z: mix(a.z, b.z, k / n) }) }
    for (let r = 0; r < 12; r++) for (let i = 1; i < mid.length - 1; i++) { mid[i].x = (mid[i - 1].x + mid[i + 1].x + mid[i].x * 2) / 4; mid[i].z = (mid[i - 1].z + mid[i + 1].z + mid[i].z * 2) / 4 }
    // both sides have to be open; the longest stretch without a gap is the one that is ridden
    const lanes = mid.map((o, i) => { const a = mid[Math.max(0, i - 2)], b = mid[Math.min(mid.length - 1, i + 2)], dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz) || 1, side = (k: number) => { for (const w of [0.7, 0.9, 0.55, 1.1, 1.3]) { const p = { x: o.x - (dz / d) * w * k, z: o.z + (dx / d) * w * k }; if (free(p.x, p.z)) return p } return null }, l = side(1), r = side(-1); return l && r ? [l, r] as const : null })
    let from = 0, best = [0, 0]; for (let i = 0; i <= lanes.length; i++) if (!lanes[i]) { if (i - from > best[1] - best[0]) best = [from, i]; from = i + 1 }
    // a turning circle needs room in the middle as well
    let [a, b] = best; while (b - a > 40 && !free(mid[a].x, mid[a].z)) a++; while (b - a > 40 && !free(mid[b - 1].x, mid[b - 1].z)) b--
    if (b - a < 40) continue
    const run = lanes.slice(a, b) as (readonly [Spot, Spot])[], got = smoothed([...run.slice(1).map((o) => o[0]), ...run.slice(1).map((o) => o[1]).reverse()], free, 40, RULES.bike, 0.4)
    if (got) found.push(got)
  }
  // the longest ones, and none that shares a stretch of street with another
  const out: Track[] = []
  for (const t of found.sort((a, b) => b.n - a.n)) { if (out.length >= many) break; let share = 0; for (let i = 0; i < t.n; i += 3) if (out.some((o) => { for (let k = 0; k < o.n; k += 3) if (Math.hypot(o.x[k] - t.x[i], o.z[k] - t.z[i]) < 1) return true; return false })) share++; if (share < 12) out.push(t) }
  return out
}
export function boatTrack(from: Spot, i: number, taken: Track[] = []) {
  const CELL = 2.5, keep = (x: number, z: number, room: number) => Math.hypot(x, z) < (plan.sea ? 104 : 98) && shore(x, z) < -3.2 - room && bed(x, z) < -0.7 && !PIERS.some((p) => Math.abs(p.x - x) < 5.5 + room && Math.abs(p.z + 5 - z) < 14 + room) && !(plan.sea && Math.hypot(x - RIG.x, z - RIG.z) < 9 + room) && !BRIDGES.some((b) => b.some((q) => Math.hypot(q.x - x, q.z - z) < 5))
  const seen = new Map<number, number>(), open = (a: number, b: number) => { const k = (a + 400) * 1024 + b + 400; let c = seen.get(k); if (c === undefined) { c = keep(a * CELL, b * CELL, 0.8) ? 1 : 0; seen.set(k, c) } return c }, r = rng(i * 77 + 5)
  for (let t = 0; t < 18; t++) {
    const reach = 11 + r() * 24 * (1 - t / 60), turn = r() * 6.283, at = [0, 2.1, 4.2].map((a) => ({ x: from.x + Math.cos(turn) * reach + Math.cos(a + turn + Math.PI) * reach, z: from.z + Math.sin(turn) * reach + Math.sin(a + turn + Math.PI) * reach }))
    if (!at.every((p) => open(Math.round(p.x / CELL), Math.round(p.z / CELL)))) continue
    const used = new Set<number>(), legs = at.map((p, k) => find(p, at[(k + 1) % 3], CELL, open, used))
    if (!legs.every(Boolean)) continue
    const got = smoothed(legs.flatMap((l) => l!.slice(1)), (x, z) => keep(x, z, 0), 120, RULES.boat, 3.2)
    // no two boats ever sail the same water
    if (got && !taken.some((o) => { for (let a = 0; a < got.n; a += 4) for (let b = 0; b < o.n; b += 4) if (Math.hypot(got.x[a] - o.x[b], got.z[a] - o.z[b]) < 5) return true; return false })) return got
  }
  return null
}

const SHIRT = ['#c04f3a', '#3b7f88', '#d9a13d', '#6d8f4e', '#7c5a86']
export function makeTraffic(w: Here) {
  const group = new Group(), lines = new Group(), movers: Mover[] = [], tracks = bikeTracks(w.solid, 3), r = rng(plan.city + 900); lines.visible = false
  const show = (t: Track, color: string, wide: number, h: (x: number, z: number) => number) => {
    const p: number[] = [], v = new Vector3(), at = { x: 0, z: 0, turn: 0, pace: 0 }, edge = (i: number, k: number) => { along(t, i * STEP, at, k * wide); toWorld(at.x, at.z, h(at.x, at.z) + 0.2, v); p.push(v.x, v.y, v.z) }
    for (let i = 0; i < t.n; i++) { edge(i, -1); edge(i, 1); edge(i + 1, -1); edge(i + 1, -1); edge(i, 1); edge(i + 1, 1) }
    const o = new Mesh(new BufferGeometry().setAttribute('position', new BufferAttribute(new Float32Array(p), 3)), new MeshBasicMaterial({ color, depthTest: false, transparent: true, opacity: 0.85, fog: false, side: DoubleSide })); o.renderOrder = 50; o.frustumCulled = false; lines.add(o)
  }
  tracks.forEach((t) => show(t, '#ff3d8b', 0.14, floorAt))
  const count = tracks.length ? Math.min(5, tracks.length * 2) : 0, paint = count ? material({ skin: true, clean: true, coat: true }) : null, skin = count ? personSkin() : null, shade = count ? personShadow() : null
  const riders = Array.from({ length: count }, (_, n) => {
    const track = tracks[n % tracks.length], body = new Mesh(frame(SHIRT[n]), paint!), fork = new Mesh(front(SHIRT[n]), paint!), you = new InstancedMesh(person([1, 4, 7, 9, 10][n]).build(), skin!, 1), [step, mood, way] = [0, 1, 2].map(() => new InstancedBufferAttribute(new Float32Array(4), 4)), hold = new Group()
    you.geometry.setAttribute('aStep', step); you.geometry.setAttribute('aMood', mood); you.geometry.setAttribute('aWay', way); you.customDepthMaterial = shade!; you.frustumCulled = false; way.setXYZW(0, 14, 1, 0, 0); way.needsUpdate = true
    for (const o of [body, fork, you]) o.castShadow = o.receiveShadow = true
    fork.position.set(...HEADSET); body.add(fork); hold.add(body, you); hold.visible = false; group.add(hold)
    const s = (n / count + r() * 0.1) * track.n * STEP * (n % 2 ? 1 : 0.5), o: Mover = { kind: 'bike', x: 0, z: 0, turn: 0, speed: 0, shown: 0, s, aside: 0, want: 0, wait: 0, roll: 0, track }
    along(track, s, o as never); o.speed = 0; movers.push(o)
    return { o, hold, body, fork, you, step, turns: r() * 6, h: floorAt(o.x, o.z), pitch: 0, pedal: r() * 6, seed: r() * 0.99, size: 0.7 + r() * 0.06, fast: 0.85 + r() * 0.3 }
  })
  const wheels = count ? new InstancedMesh(wheel(), paint!, count * 2) : null, feet = count ? new InstancedMesh(cranks(), paint!, count) : null
  for (const o of [wheels, feet]) if (o) { o.frustumCulled = false; o.castShadow = true; group.add(o) }
  const water: Track[] = []
  const sails = w.boats.map((b, i) => { if (b.tied) return null; const track = boatTrack(b, i, water); if (!track) return null; water.push(track); show(track, '#3df0ff', 0.3, () => 0); const o: Mover = { kind: 'boat', x: 0, z: 0, turn: 0, speed: 0, shown: 1, s: r() * track.n * STEP, aside: 0, want: 0, wait: 0, roll: 0, track }; along(track, o.s, o as never); o.speed = 0.6; movers.push(o); b.x = o.x; b.z = o.z; b.turn = o.turn; return { o, b } }).filter((o) => o !== null)
  group.add(lines)

  const ahead = { x: 0, z: 0, turn: 0, pace: 0 }, at = { x: 0, z: 0, turn: 0, pace: 0 }, others: Spot[] = []
  /** Whether the spot in `ahead` is open. The line itself always is, but not everything beside it. */
  const roomy = (o: Mover) => o.kind === 'bike' ? w.solid.free(ahead.x, ahead.z, 0.28) : shore(ahead.x, ahead.z) < -3 && bed(ahead.x, ahead.z) < -0.6
  /** How far it is clear in front, keeping this far to the side. */
  function clear(o: Mover, aside: number, see: number, wide: number) {
    for (let d = 0.6; d <= see; d += wide * 0.8) { along(o.track, o.s + d, ahead, aside); if (aside && !roomy(o)) return d; for (const p of others) if (Math.abs(p.x - ahead.x) < wide && Math.hypot(p.x - ahead.x, p.z - ahead.z) < wide) return d }
    return 99
  }
  function drive(o: Mover, dt: number, top: number) {
    const k = RULES[o.kind], bike = o.kind === 'bike', wide = bike ? 0.62 : 2.6
    others.length = 0; others.push(...w.near(o.x, o.z, k.see + 1))
    for (const m of movers) if (m !== o && m.shown > 0.1 && Math.abs(m.x - o.x) < k.see + 2 && Math.abs(m.z - o.z) < k.see + 2) others.push(m)
    along(o.track, o.s, at, o.aside)
    const room = clear(o, o.want, k.see, wide)
    if (room < k.see * 0.8) { // look for a way round, and only take it if there is space for it
      const side = [k.aside, -k.aside, k.aside * 0.5, -k.aside * 0.5, 0].find((a) => a !== o.want && clear(o, a, k.see, wide) > room + 1.2 && [0, 0.7, 1.4, 2.1, 2.8, 3.5, 4.2].every((d) => [0.5, 1].every((f) => { along(o.track, o.s + d, ahead, mix(o.aside, a, f)); return roomy(o) })))
      if (side !== undefined) o.want = side
    } else if (o.want && clear(o, 0, k.see, wide) > k.see) o.want = 0
    const go = Math.max(0, Math.min(at.pace * top, Math.sqrt(Math.max(0, clear(o, o.aside, k.see, wide) - k.gap) * k.brake)))
    o.speed += clamp(go - o.speed, -k.brake * dt, k.push * dt); if (o.speed < 0.02 && go < 0.05) o.speed = 0
    const aside = o.aside + clamp(o.want - o.aside, -dt, dt) * clamp(o.speed * 0.3, 0.12, 0.9); along(o.track, o.s, ahead, aside); if (roomy(o)) o.aside = aside
    const s = (o.s + o.speed * dt) % (o.track.n * STEP); along(o.track, s, ahead, o.aside); if (!o.aside || roomy(o)) o.s = s; else { o.want = 0; o.speed = 0.3 }
    const was = o.turn, x = o.x, z = o.z; along(o.track, o.s, at, o.aside); o.x = at.x; o.z = at.z
    const heading = Math.hypot(o.x - x, o.z - z) > 1e-4 ? Math.atan2(o.x - x, o.z - z) : was, by = Math.atan2(Math.sin(heading - was), Math.cos(heading - was)); o.turn = was + by * Math.min(1, dt * (bike ? 9 : 1.6))
    const rate = dt > 0 ? Math.atan2(Math.sin(o.turn - was), Math.cos(o.turn - was)) / dt : 0
    o.roll += (clamp(-rate * o.speed * 0.1, -0.24, 0.24) - o.roll) * Math.min(1, dt * 4)
  }
  const m = new Matrix4(), q = new Quaternion(), tilt = new Quaternion(), p = new Vector3(), up = new Vector3(), one = new Vector3(), X = new Vector3(1, 0, 0), Y = new Vector3(0, 1, 0), Z = new Vector3(0, 0, 1)
  return {
    group, movers, lines,
    step(dt: number, time: number, eye: Vector3) {
      riders.forEach((a, n) => {
        const { o, hold } = a, near = inView(toWorld(o.x, o.z, 1, p), 2), far = p.distanceTo(eye)
        // they come out as the city heals, and never turn up or vanish while you are looking
        if (((w.out?.(o.x, o.z) ?? healAt(o.x, o.z) > 0.55) ? 1 : 0) !== o.shown && (!near || far > 120)) o.shown = 1 - o.shown
        hold.visible = o.shown > 0 && near && far < 170
        m.makeScale(0, 0, 0); wheels!.setMatrixAt(n * 2, m); wheels!.setMatrixAt(n * 2 + 1, m); feet!.setMatrixAt(n, m)
        if (!o.shown) return
        const s0 = o.s; drive(o, dt, a.fast)
        const went = ((o.s - s0 + o.track.n * STEP) % (o.track.n * STEP)); a.turns += went / WHEEL; if (o.speed > 0.4) a.pedal += went / WHEEL / 2.1
        const s = Math.sin(o.turn), c = Math.cos(o.turn), f = floorAt(o.x + s * 0.39, o.z + c * 0.39), b = floorAt(o.x - s * 0.4, o.z - c * 0.4), soft = dt ? 1 - Math.exp(-dt * 14) : 1
        a.h += ((f + b) / 2 - a.h) * soft; a.pitch += (Math.atan2(f - b, 0.79) - a.pitch) * soft
        if (!hold.visible) return
        stand(o.x, o.z, a.h, o.turn, 1, 1, 1, m); m.decompose(a.body.position, a.body.quaternion, a.body.scale)
        a.body.quaternion.multiply(tilt.setFromAxisAngle(Z, o.roll)).multiply(tilt.setFromAxisAngle(X, -a.pitch)); a.fork.rotation.y = clamp(-o.roll * 1.4, -0.4, 0.4); a.body.updateMatrix()
        for (const [k, px, py, pz, by] of [[n * 2, 0, WHEEL, -0.4, a.turns], [n * 2 + 1, 0, WHEEL, HEADSET[2] + 0.12, a.turns], [n, 0, 0.245, -0.06, a.pedal]] as const) { const to = pz === -0.06 ? feet! : wheels!; to.setMatrixAt(k, m.compose(p.set(px, py, pz), q.setFromAxisAngle(X, by), one.setScalar(1)).premultiply(a.body.matrix)) }
        dirAt(o.x, o.z, up); q.setFromUnitVectors(Y, up).multiply(tilt.setFromAxisAngle(Y, o.turn)).multiply(tilt.setFromAxisAngle(Z, o.roll)).multiply(tilt.setFromAxisAngle(X, 0.13 - a.pitch * 0.5))
        a.you.setMatrixAt(0, m.compose(toWorld(o.x - s * 0.2, o.z - c * 0.2, a.h + 0.12, p), q, one.setScalar(a.size))); a.you.instanceMatrix.needsUpdate = true
        a.step.setXYZW(0, a.pedal, 0, 0, a.seed); a.step.needsUpdate = true
      })
      if (wheels && feet) wheels.instanceMatrix.needsUpdate = feet.instanceMatrix.needsUpdate = true
      for (const { o, b } of sails) { drive(o, dt, 0.9 + Math.sin(time * 0.13 + o.track.n) * 0.15); b.x = o.x; b.z = o.z; b.turn = o.turn }
    },
    dispose() { for (const l of lines.children) (l as Mesh).geometry.dispose() },
  }
}
