// One small picture of the town says how healed each spot is. The ground, walls, water, plants and people all read it,
// so clearing a piece of junk only has to paint a soft dot and the rest grows from there.
import { Color, DataTexture, Frustum, InstancedMesh, LinearFilter, Matrix4, MeshDepthMaterial, MeshLambertMaterial, Quaternion, RedFormat, RepeatWrapping, Sphere, UnsignedByteType, Vector3, Vector4, type Material, type PerspectiveCamera, type MeshLambertMaterialParameters, type Texture } from 'three'
import { PATCH, R, clamp, fromWorld, smooth } from './globe.ts'
import { BEAST } from './beast.ts'
import { GIFT, JUNK, PIECES } from './layout.ts'

const N = 176
const map = () => {
  const t = new DataTexture(new Uint8Array(N * N), N, N, RedFormat, UnsignedByteType)
  t.magFilter = t.minFilter = LinearFilter
  t.unpackAlignment = 1
  t.needsUpdate = true
  return t
}
export const uniforms = {
  uHeal: { value: map() as Texture },
  uTime: { value: 0 },
  uWind: { value: 1 },
  /** How far from the eye plants keep clear, as a share of the usual. Smaller when you are on foot. */
  uLens: { value: 1 },
  uPointer: { value: new Vector3(0, -999, 0) },
  uPulse: { value: new Vector3(0, 0, 999) }, // x, z, distance travelled
  uPulseSize: { value: 0 },
  uHaze: { value: new Color() },
  uHazeAmount: { value: 0.01 },
  uPaint: { value: null as Texture | null }, // ground colours, and how grassy each spot is
  uLay: { value: null as Texture | null }, // ground height
  uWide: { value: null as Texture | null }, // which parts of the rest of the planet have healed
  uTall: { value: null as Texture | null }, // what stands there, and how tall, for reflections
  uLawn: { value: new Vector4(0, 0, 30, 1) }, // middle x, z, reach, how tall
}
export const healed = uniforms.uHeal.value as DataTexture
export const untouched = map()

const target = new Float32Array(N * N), now = new Float32Array(N * N)
let moving = false, gift = false
export const setGift = (on: boolean) => { gift = on }
const at = (i: number) => ((i + 0.5) / N) * 2 * PATCH - PATCH

/** The deep water has little rubbish to collect, so it clears in two big steps near the end. */
const SEA = [{ x: 20, z: 54, r: 38, at: 165 }, { x: -34, z: 58, r: 44, at: 180 }, { x: 74, z: 62, r: 40, at: 190 }]

const WU = 512, WV = 256, wide = new DataTexture(new Uint8Array(WU * WV), WU, WV, RedFormat, UnsignedByteType)
wide.magFilter = wide.minFilter = LinearFilter; wide.wrapS = RepeatWrapping; wide.needsUpdate = true
uniforms.uWide.value = wide
/** Turns the rest of the planet green around these directions. */
export function setWide(dirs: Vector3[]) {
  const px = wide.image.data as Uint8Array, d = new Vector3()
  for (let v = 0; v < WV; v++) for (let u = 0; u < WU; u++) {
    const a = ((u + 0.5) / WU - 0.5) * Math.PI * 2, p = ((v + 0.5) / WV) * Math.PI
    d.set(Math.cos(a) * Math.sin(p), Math.cos(p), Math.sin(a) * Math.sin(p))
    let best = -1
    for (const o of dirs) best = Math.max(best, o.dot(d))
    px[v * WU + u] = smooth(0.2, 0.12, Math.acos(Math.min(1, best))) * 255
  }
  wide.needsUpdate = true
  thinAll()
}
export function setHealed(cleared: ReadonlySet<number>, instantly = false) {
  target.fill(0)
  let n = 0
  const paint = (j: { x: number; z: number }, r: number, much: number) => {
    for (let v = 0; v < N; v++) {
      const dz = at(v) - j.z
      if (Math.abs(dz) > r) continue
      for (let u = 0; u < N; u++) {
        const d = Math.hypot(at(u) - j.x, dz)
        if (d < r) { const k = v * N + u; target[k] = 1 - (1 - target[k]) * (1 - much * smooth(r, r * 0.2, d)) }
      }
    }
  }
  for (const id of cleared) {
    n++
    // every fifth piece lets a bigger patch grow
    if (JUNK[id]) paint(JUNK[id], n % 5 === 0 ? 17 : 13, 0.8)
  }
  if (gift) paint(GIFT, 9, 1)
  for (const s of SEA) if (n >= s.at) paint(s, s.r, 1)
  if (n >= PIECES) for (let k = 0; k < N * N; k++) target[k] = Math.max(target[k], smooth(136, 108, Math.hypot(at(k % N), at(Math.floor(k / N)))))
  moving = true
  thinAll()
  if (instantly) { now.set(target); write() }
}
function write() {
  const data = healed.image.data as Uint8Array
  for (let k = 0; k < now.length; k++) data[k] = now[k] * 255
  healed.needsUpdate = true
}
export function stepHeal(dt: number) {
  if (!moving) return
  const f = 1 - Math.exp(-dt * 1.1)
  moving = false
  for (let k = 0; k < now.length; k++) {
    const d = target[k] - now[k]
    if (Math.abs(d) > 0.004) { now[k] += d * f; moving = true } else now[k] = target[k]
  }
  write()
}
/** Plants that have not sprouted and litter that has gone are left out entirely, which saves most of the work.
    The list is only rebuilt when a piece is cleared. */
type Thin = { mesh: InstancedMesh; all: Matrix4[]; at: Vector3[]; keep: (heal: number, i: number) => boolean; colors: Float32Array | null; starts: Float32Array | null; cells: number[]; alive: number[]; reach: number; from: number; sharp: boolean }
const thins: Thin[] = []
const cell = (x: number, z: number) => clamp(Math.floor(((z + PATCH) / (2 * PATCH)) * N), 0, N - 1) * N + clamp(Math.floor(((x + PATCH) / (2 * PATCH)) * N), 0, N - 1)
/** `reach` is how far away most of them are still drawn. With `from` or `sharp` it is exact: nothing nearer than `from`, nothing beyond `reach`. */
export function thin(mesh: InstancedMesh, all: Matrix4[], keep: Thin['keep'], reach = Infinity, from = 0, sharp = from > 0) {
  const at = all.map((m) => new Vector3().setFromMatrixPosition(m))
  thins.push({ mesh, all, at, keep, reach, from, sharp, alive: all.map((_, i) => i), cells: at.map((p) => cell(...fromWorld(p))), colors: mesh.instanceColor ? (mesh.instanceColor.array as Float32Array).slice() : null, starts: (mesh.geometry.attributes.aStart?.array as Float32Array | undefined)?.slice() ?? null })
}
let everything = false
/** While comparing before and after, both halves need their own things, so nothing is left out. */
export function showEverything(on: boolean) { everything = on; thinAll() }
function thinAll() {
  for (const t of thins) {
    const plant = !!t.starts
    t.alive.length = 0
    t.cells.forEach((k, i) => {
      // keep anything alive now or about to be, so nothing vanishes mid-change
      const best = Math.max(target[k], target[Math.min(k + 1, N * N - 1)], target[Math.max(k - 1, 0)], target[Math.min(k + N, N * N - 1)], target[Math.max(k - N, 0)], now[k]), least = Math.min(target[k], target[Math.min(k + 1, N * N - 1)], target[Math.max(k - 1, 0)], now[k])
      if (everything || t.keep(plant ? best : least, i)) t.alive.push(i)
    })
  }
  stale = true
}
/** Forgets the city that stood here, so another can be built. */
export function clearLand() {
  thins.length = 0; everything = false
  target.fill(0); now.fill(0); write(); moving = false
  for (const u of [uniforms.uPaint, uniforms.uLay, uniforms.uTall]) { u.value?.dispose(); u.value = null }
  uniforms.uHeal.value = healed
  for (const t of [healed, untouched, wide]) { t.dispose(); t.needsUpdate = true }
}
const frustum = new Frustum(), both = new Matrix4(), ball = new Sphere(), seenFrom = new Vector3(0, 1e9, 0), seenTurn = new Quaternion(), eye = new Vector3()
let stale = true, room = 12, seenLens = 0
/** Whether something is on screen, or close enough to it that its shadow might be. */
export const inView = (p: Vector3, r = 0) => { ball.center.copy(p); ball.radius = room + r; return frustum.intersectsSphere(ball) }
/** Called each frame. The lists are only rebuilt once the camera has moved a little. */
export function lookFrom(camera: PerspectiveCamera, dist: number) {
  camera.updateMatrixWorld()
  const lens = camera.projectionMatrix.elements[0] + camera.projectionMatrix.elements[8] * 3 + camera.projectionMatrix.elements[9]
  if (!stale && lens === seenLens && seenFrom.distanceTo(camera.position) < 1.5 + dist * 0.02 && Math.abs(seenTurn.dot(camera.quaternion)) > 0.9996) return
  stale = false; seenLens = lens
  seenFrom.copy(camera.position); seenTurn.copy(camera.quaternion); eye.copy(camera.position)
  room = 11 + dist * 0.09
  frustum.setFromProjectionMatrix(both.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse))
  for (const t of thins) {
    let n = 0
    const to = t.mesh.instanceMatrix.array as Float32Array, far = t.reach * t.reach, close = t.from * t.from
    for (const i of t.alive) {
      const p = t.at[i]
      // the far side of the planet is hidden behind the near side
      const beyond = (p.x * (eye.x - p.x) + (p.y + R) * (eye.y - p.y) + p.z * (eye.z - p.z)) / R
      if (beyond < -45 || !inView(p)) continue
      const d = eye.distanceToSquared(p)
      if (d < close || (d >= far && (t.sharp || i % 4))) continue
      to.set(t.all[i].elements, n * 16)
      if (t.colors) t.mesh.instanceColor!.array.set(t.colors.subarray(i * 3, i * 3 + 3), n * 3)
      if (t.starts) t.mesh.geometry.attributes.aStart.array[n] = t.starts[i]
      n++
    }
    t.mesh.count = n
    t.mesh.visible = n > 0
    if (!n) continue
    t.mesh.instanceMatrix.clearUpdateRanges(); t.mesh.instanceMatrix.addUpdateRange(0, n * 16); t.mesh.instanceMatrix.needsUpdate = true
    if (t.colors) t.mesh.instanceColor!.needsUpdate = true
    if (t.starts) t.mesh.geometry.attributes.aStart.needsUpdate = true
  }
}
export function healAt(x: number, z: number) {
  const u = clamp(Math.floor(((x + PATCH) / (2 * PATCH)) * N), 0, N - 1), v = clamp(Math.floor(((z + PATCH) / (2 * PATCH)) * N), 0, N - 1)
  return now[v * N + u]
}

export const GLSL = /* glsl */ `
uniform sampler2D uHeal, uPaint, uLay, uTall, uWide; uniform vec4 uLawn; uniform float uTime, uWind, uLens, uPulseSize; uniform vec3 uPointer, uPulse;
vec2 townXZ(vec3 p){ p.y += ${R.toFixed(1)}; float r = max(length(p.xz), 1e-4); return p.xz / r * atan(r, p.y) * ${R.toFixed(1)}; }
float healOf(vec2 q){ return texture2D(uHeal, clamp(q / ${(PATCH * 2).toFixed(1)} + .5, 0., 1.)).r; }
float wideOf(vec3 p){ p = normalize(p + vec3(0., ${R.toFixed(1)}, 0.)); return texture2D(uWide, vec2(atan(p.z, p.x) / 6.28318 + .5, acos(clamp(p.y, -1., 1.)) / 3.14159)).r; }
float speck(vec2 p){ return fract(sin(dot(p, vec2(12.99,78.23))) * 43758.5); }
float soft(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(speck(i),speck(i+vec2(1,0)),f.x),mix(speck(i+vec2(0,1)),speck(i+vec2(1,1)),f.x),f.y); }
float pulseAt(vec2 q){ float d = distance(q, uPulse.xy) - uPulse.z; return exp(-d * d * .035) * uPulseSize; }`
export const HAZE_GLSL = /* glsl */ `
uniform vec3 uHaze; uniform float uHazeAmount;
// Soft, sun-faded light: colours calm down a little, deep shade takes on the colour of the sky, and far things sink into the haze layer by layer.
vec3 hazed(vec3 c, float d){
  float l = dot(c, vec3(.2126, .7152, .0722)); c = mix(vec3(l), c, .84); c += uHaze * vec3(.022, .024, .042) * (1. - smoothstep(0., .22, l));
  return mix(c, uHaze, (1. - exp(-pow(d * uHazeAmount, 1.35))) * .93); }`

type Kind = {
  /** plant: grows as the ground under it heals. litter: shrinks as it heals. */
  grows?: 'plant' | 'litter'
  sway?: number
  /** Legs, wings and tails swing around their own joint. */
  limbs?: 'beast' | 'person'
  leaves?: boolean
  /** Loose leaves that draw back into the plant as they near this distance, where they stop being drawn. */
  fine?: number
  bark?: boolean
  /** Adds loose brush dabs to the ground. */
  ground?: boolean
  /** The far side of the planet, which turns green where cities have healed. */
  far?: boolean
  /** The carpet of grass that follows the camera. */
  lawn?: boolean
  /** Roof tiles, plaster, stone, planks, glass and shutters, painted by the shader. */
  skin?: boolean
  /** Always shown at its real colours. */
  clean?: boolean
}

/** Moves one body part around its joints. Turning is always about the left-right axis, so limbs swing forward and back. */
const BODY = /* glsl */ `attribute vec4 aLimb, aStep; attribute vec2 aMood;
vec3 swing(vec3 p, float y, float z, float a){ float c = cos(a), s = sin(a); vec2 q = p.yz - vec2(y, z); return vec3(p.x, y + q.x * c + q.y * s, z - q.x * s + q.y * c); }
vec3 spin(vec3 p, float a){ float c = cos(a), s = sin(a); return vec3(p.x * c + p.z * s, p.y, p.z * c - p.x * s); }
vec3 pose(vec3 p){
  float part = aLimb.x, side = aLimb.y, walk = aStep.y, talk = aStep.z, seed = aStep.w * 30., sit = aMood.x, wave = aMood.y, t = uTime;
  float ph = aStep.x + (side > 0. ? 0. : 3.14159), still = 1. - walk;
  if (part == 1. || part == 2.) {
    float hip = sin(ph) * .5 * walk, knee = (.1 + .95 * pow(max(0., cos(ph + .25)), 1.4)) * walk;
    hip = mix(hip + knee * .22, 1.5, sit); knee = mix(knee, 1.45 + sin(t * 1.1 + seed + side) * .08, sit);
    if (part == 2.) { p = swing(p, .065, 0., (sin(ph + .5) * .35 * step(p.y, .16)) * walk); p = swing(p, .44, 0., -knee); }
    p = swing(p, .78, 0., hip);
  } else {
    float twist = sin(aStep.x) * .13 * walk;
    if (part == 3. || part == 4.) {
      float mine = talk * smoothstep(-.3, .5, sin(t * 1.15 + seed + side * 1.4));
      float sh = -sin(ph) * .48 * walk + .04 * sin(t * 1.4 + seed) * still, el = .16 + walk * (.4 + .22 * -sin(ph)) + still * .06;
      sh += mine * (.5 + .22 * sin(t * 4.3 + seed)); el += mine * (1.15 + .42 * sin(t * 5.7 + seed * 2.));
      sh = mix(sh, .55, sit * (1. - mine)); el = mix(el, .85, sit * (1. - mine));
      if (side > 0.) { sh = mix(sh, 2.65, wave); el = mix(el, .35, wave); }
      if (part == 4.) { p = swing(p, 1.015, 0., el); p.x += wave * step(0., side) * sin(t * 10.) * .1; }
      p = swing(p, 1.3, 0., sh);
      p.x += side * (.02 + mine * .05);
    }
    if (part >= 5.) {
      if (part == 6.) p.y = 1.627 + (p.y - 1.627) * (.35 + talk * (.35 + abs(sin(t * 9. + seed) * sin(t * 5.3 + seed * 3.)) * 1.9));
      float look = sin(t * .43 + seed) * sin(t * .19 + seed * 2.) * .75 * still * (1. - talk * .8) * (1. - wave);
      p = swing(p, 1.42, 0., -.05 * walk + sin(t * 3.4 + seed) * .07 * talk + max(0., sin(t * 1.7 + seed)) * .05 * still);
      p = spin(p, look - twist * .8);
    } else if (part == 0.) p.xz *= 1. + sin(t * 1.9 + seed) * .012;
    p = spin(p, twist * smoothstep(.75, 1.25, p.y));
    p = swing(p, .8, 0., -.055 * walk + .03 * talk * sin(t * 2.1 + seed));
    p.x += sin(aStep.x) * .022 * walk;
  }
  p.y -= abs(sin(aStep.x)) * .05 * walk + sit * .24;
  return p;
}
`

/** Every surface is worked out from real lengths, and melts into its plain colour far away so that it never shimmers. */
const SKIN = /* glsl */ `
      { int id = int(vSurf.z + .5); vec2 p = vSurf.xy; float fw = max(fwidth(p.x), fwidth(p.y)); vec3 base = diffuseColor.rgb;
      vec3 V = normalize(vViewPosition);
      if (id == 1) { // clay tiles, laid by hand
        float det = smoothstep(.15, .03, fw); p.x += (soft(p * 1.9) - .5) * .05; p.y += (soft(p * vec2(.8, .5)) - .5) * .12;
        vec2 c = p / vec2(.21, .36); float cl = floor(c.x), fx = fract(c.x) - .5, bar = sqrt(max(0., 1. - fx * fx * 3.7)), y = c.y + bar * .17 + speck(vec2(cl, 3.)) * .16, rw = floor(y), fy = fract(y), tone = speck(vec2(cl, rw) + .5);
        vec3 t = base * mix(.80, 1.17, tone); t = mix(t, base * vec3(1.16, 1.03, .84), step(.8, speck(vec2(rw, cl) + 7.5))); t = mix(t, base * vec3(.60, .62, .60), step(.92, tone));
        t *= mix(.50, 1.06, bar) * (1. - .42 * smoothstep(.84, .98, fy)) * (1. + .12 * smoothstep(.12, .0, fy)) * (1. - fx * .3);
        float moss = smoothstep(.56, .7, soft(p * .8 + 11.)) * smoothstep(.3, .7, soft(p * 6.)); t = mix(t, vec3(.30, .28, .12), moss * .5);
        diffuseColor.rgb = mix(base * (.86 + .16 * soft(p * vec2(.9, 1.6))), t, det); }
      else if (id == 2) { // limewash over brick, stained by rain and damp at the foot
        float det = smoothstep(.4, .05, fw), a = soft(p * .7), b = soft(p * vec2(3.1, 2.3)), g = soft(p * vec2(11., 8.));
        float foot = smoothstep(1.25, .1, p.y + (b - .5) * 1.1), run = soft(vec2(p.x * 3.6, p.y * .3));
        vec3 w = base * (1. + (a - .5) * .17 + (b - .5) * .10 + (g - .5) * .07 * det) * (1. - smoothstep(.55, .82, run) * .13);
        w = mix(w, w * vec3(.77, .73, .66), foot * .8);
        float hole = soft(p * .55 + 31.) * .74 + b * .26, bare = smoothstep(.735, .742, hole), lip = smoothstep(.71, .735, hole) * (1. - bare);
        vec2 q = p / vec2(.30, .105); q.x += .5 * mod(floor(q.y), 2.); vec2 f = fract(q); float joint = min(min(f.x, 1. - f.x) * 2.6, min(f.y, 1. - f.y)), bt = speck(floor(q));
        vec3 br = mix(vec3(.42, .19, .11), vec3(.56, .30, .19), bt) * mix(.62, 1., smoothstep(.04, .14, joint));
        diffuseColor.rgb = mix(w * (1. + lip * .10), mix(vec3(.47, .27, .18), br, det), bare); }
      else if (id == 3 || id == 7) { // rough stone blocks, or bricks
        vec2 sz = id == 3 ? vec2(.74, .37) : vec2(.30, .11); float det = smoothstep(sz.y * .75, sz.y * .12, fw);
        p += (vec2(soft(p * 3.1), soft(p * 3.1 + 9.)) - .5) * sz.y * .42; vec2 q = p / sz; float rw = floor(q.y); q.x = q.x * (.8 + .4 * speck(vec2(rw, 1.))) + speck(vec2(rw, 5.)) * 7.;
        vec2 f = fract(q); float e = min(min(f.x, 1. - f.x) * sz.x, min(f.y, 1. - f.y) * sz.y) / sz.y, tone = speck(floor(q) + 2.5);
        vec3 t = base * mix(.80, 1.14, tone); t = mix(t, base * vec3(.92, .80, .70), step(.78, speck(floor(q) + 8.5))); t *= 1. + (soft(p * 9.) - .5) * .16;
        t *= mix(.52, 1., smoothstep(.02, .13, e)) * (1. + .08 * smoothstep(.2, .1, e) * smoothstep(.1, .14, e));
        diffuseColor.rgb = mix(base * (.88 + .14 * soft(p * 1.3)), t, det); }
      else if (id == 4) { // boards
        float det = smoothstep(.16, .02, fw); float b = p.y / .21, rw = floor(b), f = fract(b), grain = soft(vec2(p.x * 1.3 + rw * 5., p.y * 34.)), tone = speck(vec2(rw, floor(p.x / 2.3 + speck(vec2(rw, 2.)))));
        diffuseColor.rgb = mix(base * .93, base * mix(.82, 1.12, tone) * (1. + (grain - .5) * .3) * mix(.5, 1., smoothstep(0., .1, min(f, 1. - f))), det); }
      else if (id == 5) { // the sky and the street, mirrored in the glass
        vec3 n = normalize(vNormal), r = reflect(-V, n), upv = normalize((viewMatrix * vec4(normalize(vAt + vec3(0., PLANET, 0.)), 0.)).xyz); float rise = dot(r, upv), fr = pow(1. - max(dot(n, V), 0.), 3.);
        vec3 wr = (vec4(r, 0.) * viewMatrix).xyz; float puff = smoothstep(.5, .62, soft(wr.xz * 3.5 + wr.y * 5.) * .7 + soft(wr.xz * 9.) * .3);
        vec3 sky = mix(vec3(.62, .80, .82), vec3(.22, .50, .66), smoothstep(.0, .55, rise)); sky = mix(sky, vec3(.86, .90, .88), puff * .5 * step(0., rise));
        vec3 land = mix(vec3(.30, .30, .17), vec3(.20, .23, .15), soft(wr.xz * 14.));
        diffuseColor.rgb = mix(base * vec3(.40, .46, .50), mix(land, sky, smoothstep(-.03, .05, rise + (soft(wr.xz * 11.) - .5) * .12)), .42 + .5 * fr); }
      else if (id == 6) { // shutters
        float det = smoothstep(.05, .012, fw), f = fract(p.y / .088); diffuseColor.rgb = base * mix(.9, mix(.62, 1.12, f) * (1. + (speck(vec2(floor(p.y / .088), 4.)) - .5) * .1), det); }
      else diffuseColor.rgb = base * (1. + (soft(p * 2.3) - .5) * .09);
      // everything settles into the ground with a soft shadow
      vec2 aq = townXZ(vAt); float off = length(vAt + vec3(0., PLANET, 0.)) - PLANET - texture2D(uLay, aq / SPAN + .5).r; diffuseColor.rgb *= mix(vec3(.70, .68, .70), vec3(1.), smoothstep(-.05, .75, off)); }`
  .replaceAll('PLANET', R.toFixed(1)).replaceAll('SPAN', (PATCH * 2).toFixed(1))

function patch(m: Material, k: Kind) {
  m.customProgramCacheKey = () => JSON.stringify(k)
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, uniforms)
    const attrs = (k.skin ? 'attribute vec3 aSurf; varying vec3 vSurf;\n' : '') + (k.lawn ? 'attribute vec4 aSeed;\n' : '') + (k.grows === 'plant' ? 'attribute float aStart;\n' : '') + (k.limbs ? (k.limbs === 'person' ? BODY : BEAST) : '')
    let body = '#include <begin_vertex>\n#ifdef USE_INSTANCING\nvec2 rootXZ = townXZ((modelMatrix * instanceMatrix * vec4(0.,0.,0.,1.)).xyz);\n#else\nvec2 rootXZ = townXZ((modelMatrix * vec4(position,1.)).xyz);\n#endif\n'
    if (k.skin) body += 'vSurf = aSurf;\n'
    if (k.limbs === 'beast') body += 'transformed = beast(transformed);\n'
    if (k.limbs === 'person') body += 'transformed = pose(transformed);\n'
    if (k.grows === 'plant') body += `float g = clamp((healOf(rootXZ) - aStart) / .22, 0., 1.); float gb = g - 1.; g = g <= 0. ? 0. : 1. + 2.9 * gb * gb * gb + 1.9 * gb * gb;
      ${m instanceof MeshDepthMaterial ? '' : 'g *= smoothstep(1.4 * uLens, 3. * uLens, distance(cameraPosition, (modelMatrix * instanceMatrix * vec4(0., 0., 0., 1.)).xyz)); // nothing grows right in front of the lens'}
      float pu = pulseAt(rootXZ); transformed *= max(g, 0.); transformed.y *= 1. + pu * .45; transformed.xz *= 1. - pu * .14;\n`
    if (k.grows === 'litter') body += 'transformed *= 1. - smoothstep(.12, .55, healOf(rootXZ));\n'
    if (k.sway) body += `float near = smoothstep(7., 0., distance(rootXZ, uPointer.xz)); float sw = pow(max(transformed.y, 0.), 1.25) * ${k.sway.toFixed(3)} * uWind;
      transformed.x += sin(uTime * 1.25 + rootXZ.x * .17 + rootXZ.y * .11) * sw + sin(uTime * 9. + rootXZ.x) * sw * near * 1.6; transformed.z += cos(uTime * .95 + rootXZ.y * .19) * sw * .7;\n`
    if (k.fine) body += `float fr = smoothstep(${(k.fine * 0.7).toFixed(1)}, ${k.fine.toFixed(1)}, distance(cameraPosition, (modelMatrix * instanceMatrix * vec4(0., 0., 0., 1.)).xyz)); transformed -= normal * fr * .3;\n`
    if (k.leaves) body += 'transformed += normal * sin(uTime * 2.1 + position.x * 3. + position.z * 2.) * .03 * uWind;\n'
    if (k.lawn) {
      // each tuft belongs to a tile that repeats, so the same few thousand always surround the view
      s.vertexShader = s.vertexShader.replace('#include <beginnormal_vertex>', `vec2 sd = aSeed.xy * uLawn.z, lq = uLawn.xy + mod(sd - uLawn.xy + uLawn.z, 2. * uLawn.z) - uLawn.z;
        float lr = max(length(lq), 1e-3), la = lr / ${R.toFixed(1)}; vec3 lup = vec3(lq.x / lr * sin(la), cos(la), lq.y / lr * sin(la)); vec3 objectNormal = lup;`)
      body = `vec2 luv = lq / ${(PATCH * 2).toFixed(1)} + .5; vec4 lp = texture2D(uPaint, luv); float lg = clamp((healOf(lq) - aSeed.w * .4) / .25, 0., 1.);
        float ls = lg * smoothstep(.5, .85, lp.a) * smoothstep(1., .7, length(lq - uLawn.xy) / uLawn.z) * uLawn.w * (.7 + aSeed.w * .75) * (1. + pulseAt(lq) * .5);
        float lt = aSeed.z * 6.283; vec3 lv = position * vec3(1.25, 1., 1.25) * ls; lv.xz = vec2(lv.x * cos(lt) - lv.z * sin(lt), lv.x * sin(lt) + lv.z * cos(lt));
        float lnear = smoothstep(4., 0., distance(lq, uPointer.xz)), lsw = lv.y * (.22 * uWind + lnear * .6);
        lv.x += (sin(uTime * 1.3 + lq.x * .2 + lq.y * .13) + sin(uTime * 8. + lq.x) * lnear) * lsw; lv.z += cos(uTime * .95 + lq.y * .21) * lsw * .6;
        lq += lv.xz; lr = max(length(lq), 1e-3); la = lr / ${R.toFixed(1)};
        vec3 transformed = vec3(lq.x / lr * sin(la), cos(la), lq.y / lr * sin(la)) * (${R.toFixed(1)} + texture2D(uLay, luv).r - .04 + lv.y); transformed.y -= ${R.toFixed(1)};
        vColor.rgb = lp.rgb * (1. + color.r * vec3(.2, .24, .3) + (aSeed.w - .5) * .1);\n`
    }
    s.vertexShader = s.vertexShader.replace('void main() {', `${GLSL}\n${attrs}varying vec3 vAt;\nvoid main() {`)
      .replace('#include <begin_vertex>', body)
      .replace('#include <project_vertex>', '#include <project_vertex>\nvec4 atW = vec4(transformed, 1.);\n#ifdef USE_INSTANCING\natW = instanceMatrix * atW;\n#endif\nvAt = (modelMatrix * atW).xyz;')
    if (m instanceof MeshDepthMaterial) return
    s.fragmentShader = s.fragmentShader.replace('void main() {', `${GLSL}\n${HAZE_GLSL}\nvarying vec3 vAt;\nvoid main() {`)
      .replace('#include <tonemapping_fragment>', 'gl_FragColor.rgb = hazed(gl_FragColor.rgb, length(vViewPosition));\n#include <tonemapping_fragment>')
    if (k.skin) s.fragmentShader = s.fragmentShader.replace('void main() {', 'varying vec3 vSurf;\nvoid main() {')
    // light falls in two clear tones, and shade leans cool, like gouache
    s.fragmentShader = s.fragmentShader.replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
      #if NUM_DIR_LIGHTS > 0
        vec3 fullSun = directionalLights[0].color * BRDF_Lambert(diffuseColor.rgb);
        float lit = dot(reflectedLight.directDiffuse, vec3(1.)) / max(dot(fullSun, vec3(1.)), 1e-4), sunny = smoothstep(.19, .26, lit);
        reflectedLight.directDiffuse = fullSun * sunny * (.88 + .12 * lit);
        reflectedLight.indirectDiffuse *= mix(vec3(.8, 1.05, 1.3), vec3(1.), sunny);
      #endif`)
    // added first so that it ends up last: grime goes over everything else
    if (!k.clean) s.fragmentShader = s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
      vec2 atXZ = townXZ(vAt); float hl = smoothstep(.05, .7, length(atXZ) > 146. ? wideOf(vAt) : healOf(atXZ));
      ${k.far ? 'if (length(atXZ) > 146.) diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(.13, .22, .05), vec3(.27, .33, .09), smoothstep(.35, .65, soft(atXZ * .12))), hl * .78);' : ''}
      if (hl < .995) { float lum = dot(diffuseColor.rgb, vec3(.3, .55, .15));
      float stain = length(atXZ) > 146. ? .6 : soft(atXZ * .34 + vAt.y * .12) * .75 + soft(atXZ * 1.3) * .25;
      vec3 grim = mix(diffuseColor.rgb, vec3(lum) * vec3(1.04, .9, .74), .74) * mix(.42, .68, stain);
      diffuseColor.rgb = mix(grim, diffuseColor.rgb, hl); }`)
    if (k.skin) s.fragmentShader = s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>\n${SKIN}`)
    if (k.bark) s.fragmentShader = s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>\n
      if (length(vViewPosition) < 80.) { vec2 bp = vec2((vAt.x + vAt.z) * 2.6, vAt.y * 1.15), bi = floor(bp), bf = fract(bp); float d1 = 9., d2 = 9., tone = 0.;
        for (int j = -1; j < 2; j++) for (int i = -1; i < 2; i++) { vec2 o = vec2(float(i), float(j)), w = o + vec2(speck(bi + o), speck(bi + o + 7.3)) - bf; float d = dot(w, w); if (d < d1) { d2 = d1; d1 = d; tone = speck(bi + o + 3.1); } else if (d < d2) d2 = d; }
        diffuseColor.rgb *= mix(.86, 1.09, tone) * mix(.68, 1., smoothstep(.02, .11, sqrt(d2) - sqrt(d1))) * (.95 + .1 * soft(bp * vec2(9., 2.))); }`)
    if (k.ground) s.fragmentShader = s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
      vec2 gq = townXZ(vAt);
      // the colours are looked up a little out of place, so they meet in loose brush strokes
      vec2 wob = (vec2(soft(gq * .8), soft(gq * .8 + 17.)) - .5) * 1.7 + (vec2(soft(gq * 3.4 + 5.), soft(gq * 3.4 + 31.)) - .5) * 1.1;
      vec4 pt = texture2D(uPaint, (gq + wob) / ${(PATCH * 2).toFixed(1)} + .5); diffuseColor.rgb = pt.rgb;
      float dabs = smoothstep(110., 35., length(vViewPosition)); if (dabs > 0.) {
      vec2 pc = floor(gq * 2.3), pf = fract(gq * 2.3) - .5; float pr = speck(pc), patchy = smoothstep(.5, .62, soft(gq * .35 + 9.));
      float fleck = step(.45, pr) * smoothstep(.26, .2, length((pf - (vec2(speck(pc + 3.), speck(pc + 5.)) - .5) * .5) * vec2(1., 1.7)) + (1. - pr) * .1) * patchy * (1. - pt.a);
      diffuseColor.rgb *= 1. + fleck * vec3(.16, .2, .26) * dabs;
      float dab = soft(gq * vec2(2.6, 1.9)) * .6 + soft(gq * 5.3) * .4, broad = soft(gq * .23);
      diffuseColor.rgb *= 1. + (smoothstep(.56, .6, dab) * .07 - smoothstep(.4, .36, dab) * .07 + smoothstep(.54, .58, broad) * .05) * dabs; }
      vec4 ly = texture2D(uLay, (gq + (vec2(soft(gq * 5.), soft(gq * 5. + 13.)) - .5) * .16) / ${(PATCH * 2).toFixed(1)} + .5); float gw = max(fwidth(gq.x), fwidth(gq.y));
      float bare = (1. - smoothstep(.1, .5, pt.a)) * (1. - max(ly.g, ly.b)), close = smoothstep(.12, .02, gw), fine = smoothstep(.014, .004, gw);
      if (close > 0. && bare > .02) { // sand and trodden earth: grit, pebbles with a little shadow, and soft ripples
        vec2 c = floor(gq * 5.2), f = fract(gq * 5.2) - .5, o = vec2(speck(c + 1.), speck(c + 2.)) - .5; float k = speck(c + 6.), r = .10 + .22 * speck(c + 4.), dd = length((f - o * .5) * vec2(1., 1.35));
        float on = step(.80, k) * smoothstep(.42, .62, soft(gq * .5 + 3.));
        diffuseColor.rgb *= 1. - .30 * on * smoothstep(r + .10, r, length((f - o * .5 + vec2(.05, .09)) * vec2(1., 1.35))) * bare * close;
        diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * mix(vec3(.80, .76, .74), vec3(1.22, 1.2, 1.16), speck(c + 9.)), on * smoothstep(r, r - .06, dd) * bare * close);
        float rip = sin(gq.y * 7. + soft(gq * .9) * 9. + soft(gq * .22) * 14.); diffuseColor.rgb *= 1. + (rip * .022 + (soft(gq * 19.) - .5) * .09) * bare * close;
        if (fine > 0.) { // at your feet: single grains, small chips of stone and bits of straw
          vec2 gc = floor(gq * 74.); float g1 = speck(gc), g2 = soft(gq * 47.); diffuseColor.rgb *= 1. + ((g2 - .5) * .22 + (g1 - .5) * .10) * bare * fine;
          vec2 tc = floor(gq * 9.), tf = fract(gq * 9.) - .5; float ta = speck(tc + 2.) * 6.283, tk = speck(tc + 8.); vec2 tr = vec2(cos(ta) * tf.x + sin(ta) * tf.y, cos(ta) * tf.y - sin(ta) * tf.x);
          float straw = step(.86, tk) * smoothstep(.36, .34, abs(tr.x)) * smoothstep(.045, .03, abs(tr.y + sin(tr.x * 4. + tk * 30.) * .05)), chip = step(tk, .16) * smoothstep(.13, .11, length(tr * vec2(1., 1.5 + tk * 4.)));
          diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.38, 1.28, .98), straw * bare * fine); diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * mix(vec3(.62), vec3(1.3), smoothstep(-.08, .08, tr.y + tk - .08)), chip * bare * fine); } }
      float stones = smoothstep(.16, .03, gw);
      if (ly.g > .02) { // cobbles, each a little different, with moss and grit between them
        vec2 q = gq / vec2(.30, .23); q += (vec2(soft(gq * 1.6), soft(gq * 1.6 + 7.)) - .5) * .9; float rw = floor(q.y); q.x += .5 * mod(rw, 2.) + speck(vec2(rw, 2.)) * .4; vec2 c = floor(q), f = fract(q) - .5;
        float e = length(max(abs(f) - .26, 0.)) , t = speck(c); vec3 cb = mix(diffuseColor.rgb, vec3(.46, .37, .30), .55) * mix(.80, 1.16, t); cb = mix(cb, cb * vec3(1.06, .90, .80), step(.72, speck(c + 4.)));
        cb *= 1. - .10 * smoothstep(-.1, .3, f.y) + .10 * smoothstep(.2, -.4, f.y); vec3 gap = mix(vec3(.20, .15, .11), vec3(.20, .22, .09), smoothstep(.45, .6, soft(gq * .7)));
        if (fine > 0.) { float w = soft(gq * 34.) - .5; e += w * .05 * fine; cb *= 1. + (w * .22 + (soft(gq * 11. + t * 9.) - .5) * .2 + (speck(floor(gq * 70.)) - .5) * .07) * fine; gap *= 1. + (soft(gq * 60.) - .5) * .7 * fine; cb *= 1. + (.16 * smoothstep(-.18, -.32, f.y) - .2 * smoothstep(.16, .34, f.y)) * fine; }
        cb = mix(cb, gap, smoothstep(.13, mix(.20, .155, fine), e) * mix(.85, 1., fine));
        vec3 plain = mix(diffuseColor.rgb, vec3(.42, .34, .27), .5) * (.94 + .12 * soft(gq * 1.4)); diffuseColor.rgb = mix(diffuseColor.rgb, mix(plain, cb, stones), smoothstep(.35, .65, ly.g + (soft(gq * 3.) - .5) * .35)); }
      if (ly.b > .02) { // big worn slabs along the front and in the square
        vec2 q = gq / vec2(.92, .62); float rw = floor(q.y); q.x += .5 * mod(rw, 2.); vec2 c = floor(q), f = fract(q); float e = min(min(f.x, 1. - f.x) * .92, min(f.y, 1. - f.y) * .62), t = speck(c);
        vec3 sl = mix(vec3(.72, .55, .40), vec3(.80, .66, .50), t); sl = mix(sl, vec3(.66, .43, .32), step(.80, speck(c + 3.)) * .75); sl *= 1. + (soft(gq * 6.) - .5) * .12 + (soft(gq * 1.1) - .5) * .12;
        float worn = soft(gq * 1.3 + t * 5.);
        if (fine > 0.) { // chipped edges, hairline cracks, pits and grain, with moss and grit in the joints
          float ed = e + (soft(gq * 13.) - .5) * .022 * fine, lit = min(f.x * .92, f.y * .62), dim = min((1. - f.x) * .92, (1. - f.y) * .62), crack = abs(soft(gq * 2.7 + t * 23.) - .5 + (soft(gq * 17.) - .5) * .06);
          sl *= 1. + fine * ((soft(gq * 41.) - .5) * .15 + (soft(gq * 14. + t * 7.) - .5) * .12 + (speck(floor(gq * 82.)) - .5) * .06);
          sl *= 1. - fine * .24 * step(.84, speck(floor(gq * 21.) + 4.)) * smoothstep(.34, .2, length(fract(gq * 21.) - .5)) * step(.45, worn);
          sl *= 1. - fine * .42 * step(.62, speck(c + 8.)) * smoothstep(.011, .003, crack);
          sl *= 1. + fine * (.13 * smoothstep(.036, .016, lit) - .17 * smoothstep(.04, .014, dim));
          vec3 seam = mix(vec3(.30, .22, .16), vec3(.25, .27, .10), smoothstep(.5, .62, soft(gq * .9 + 4.))) * (.75 + .5 * soft(gq * 52.));
          sl = mix(mix(sl * mix(.58, 1., smoothstep(.008, .035, e)), sl, fine), seam, fine * smoothstep(.017, .011, ed));
        } else sl *= mix(.58, 1., smoothstep(.008, .035, e)); sl *= 1. - .14 * smoothstep(.62, .7, soft(gq * 2.1 + t * 9.));
        vec3 plain = vec3(.74, .58, .43) * (.93 + .14 * soft(gq * 1.1)); diffuseColor.rgb = mix(diffuseColor.rgb, mix(plain, sl, stones), smoothstep(.4, .6, ly.b)); }
      diffuseColor.rgb *= mix(vec3(1.), vec3(.60, .60, .66), smoothstep(0., 1., ly.a) * .75);`)
    // leaves are lit as one soft round canopy, not as hundreds of flat cards
    if (k.grows === 'plant' || k.lawn) s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', 'vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;')
  }
}
export function material(k: Kind = {}, p: MeshLambertMaterialParameters = {}) {
  const m = new MeshLambertMaterial({ vertexColors: true, ...p })
  patch(m, k)
  return m
}
export function shadowMaterial(k: Kind, map?: Texture) {
  const m = new MeshDepthMaterial(map ? { map, alphaTest: 0.4 } : {})
  patch(m, k)
  return m
}
