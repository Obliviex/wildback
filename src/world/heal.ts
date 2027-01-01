// One small picture of the town says how healed each spot is. The ground, walls, water, plants and people all read it,
// so clearing a piece of junk only has to paint a soft dot and the rest grows from there.
import type { Screen } from './sight.ts'
import { DRIPS, PUDDLE, PUDDLE_GLSL } from './puddles.ts'
import { Color, DataTexture, Frustum, InstancedMesh, LinearFilter, Matrix3, Matrix4, MeshDepthMaterial, MeshLambertMaterial, Quaternion, RedFormat, RepeatWrapping, ShaderChunk, Sphere, UnsignedByteType, Vector2, Vector3, Vector4, type Material, type PerspectiveCamera, type MeshLambertMaterialParameters, type Texture } from 'three'
import { clamp, fromWorld, PATCH, R, smooth } from './globe.ts'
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
/** 256 by 256 cells of chance, each holding its own number and those of the next cells across, down and both. */
function grain() {
  const S = 256, one = Array.from({ length: S * S }, (_, i) => { const v = Math.sin((i % S) * 12.99 + Math.floor(i / S) * 78.23) * 43758.5; return Math.floor((v - Math.floor(v)) * 255.99) }), px = new Uint8Array(S * S * 4), at = (x: number, y: number) => one[(y % S) * S + (x % S)]
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) px.set([at(x, y), at(x + 1, y), at(x, y + 1), at(x + 1, y + 1)], (y * S + x) * 4)
  const t = new DataTexture(px, S, S)
  t.needsUpdate = true
  return t
}
export const uniforms = {
  uHeal: { value: map() as Texture },
  uTime: { value: 0 },
  /** 1 while your eyes are under water. */
  uUnder: { value: 0 },
  /** How alive the sea is as a whole, and where it has been woken up by hand. */
  uPure: { value: 1 }, uWake: { value: map() as Texture },
  uSunDir: { value: new Vector3(-0.42, 0.66, 0.66).normalize() },
  /** How clear the sky is, and how far into the evening. */
  uClear: { value: 0 }, uDusk: { value: 0 },
  /** 1 while the world is drawn upside down for its reflection; the finished reflection, and how much of it to use. */
  uFlip: { value: 0 }, uMirror: { value: null as Texture | null }, uMirrorOn: { value: 0 },
  /** Shine, bumps and light through leaves: 1 for all of it, 0 to save work. */
  uFine: { value: 1 },
  /** How big the picture is, in dots. */
  uPx: { value: new Vector2(1, 1) }, uHazePx: { value: new Vector2(1, 1) },
  uWind: { value: 1 },
  /** How far from the eye plants keep clear, as a share of the usual. Smaller when you are on foot. */
  uLens: { value: 1 },
  uPointer: { value: new Vector3(0, -999, 0) },
  uPulse: { value: new Vector3(0, 0, 999) }, // x, z, distance travelled
  uPulseSize: { value: 0 },
  uHaze: { value: new Color() },
  uHazeAmount: { value: 0.01 },
  /** The haze on the side of the sun, how deep the colours are, and how to get from a dot on the screen to the way it looks. */
  uHazeSun: { value: new Color() }, uRich: { value: 0 }, uReach: { value: 1 }, uWay: { value: new Matrix3() },
  /** The evening sky, all the way round. */
  uSky: { value: null as Texture | null }, uSkyNext: { value: null as Texture | null }, uSkyMix: { value: 0 },
  /** How the sky lights each side of things, and how much that counts. */
  uSkyLight: { value: null as Texture | null }, uSkyLit: { value: 0 },
  /** The time of day: how low and golden the sun is, how far into the night, how much the painted sky counts, how red the sun is, and how brightly lamps and windows burn. */
  uGold: { value: 1 }, uNight: { value: 0 }, uEve: { value: 1 }, uRed: { value: 0 }, uLamp: { value: 0 }, uWet: { value: 0 }, uDrip: { value: DRIPS }, uMirrorAt: { value: 0 }, uPuddleOn: { value: 0 }, uPuddle: { value: null as Texture | null }, uFlipAt: { value: 0 }, uMoon: { value: 0 },
  uPaint: { value: null as Texture | null }, // ground colours, and how grassy each spot is
  uLay: { value: null as Texture | null }, // ground height
  uWide: { value: null as Texture | null }, // which parts of the rest of the planet have healed
  uTall: { value: null as Texture | null }, // what stands there, and how tall, for reflections
  uGrain: { value: grain() }, // chance, worked out ahead of time
  uLawn: { value: new Vector4(0, 0, 30, 1) }, // middle x, z, reach, how tall
}
/** The same sun, under the name the haze knows it by. */
Object.assign(uniforms, { uHazeTo: uniforms.uSunDir, uNightSea: uniforms.uNight })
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
  if (instantly) { now.set(target); write() }
  thinAll()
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
type Thin = { mesh: InstancedMesh; all: Matrix4[]; at: Vector3[]; keep: (heal: number, i: number) => boolean; colors: Float32Array | null; starts: Float32Array | null; cells: number[]; alive: number[]; reach: number; from: number; sharp: boolean; /** Where each stands on the map, how high it reaches, and how wide it is. */ spot: Float32Array }
const thins: Thin[] = []
const cell = (x: number, z: number) => clamp(Math.floor(((z + PATCH) / (2 * PATCH)) * N), 0, N - 1) * N + clamp(Math.floor(((x + PATCH) / (2 * PATCH)) * N), 0, N - 1)
/** `reach` is how far away most of them are still drawn. With `from` or `sharp` it is exact: nothing nearer than `from`, nothing beyond `reach`. */
export function thin(mesh: InstancedMesh, all: Matrix4[], keep: Thin['keep'], reach = Infinity, from = 0, sharp = from > 0) {
  const at = all.map((m) => new Vector3().setFromMatrixPosition(m))
  if (!mesh.geometry.boundingSphere) mesh.geometry.computeBoundingSphere()
  const b = mesh.geometry.boundingSphere!, spot = new Float32Array(all.length * 4)
  all.forEach((m, i) => { const [x, z] = fromWorld(at[i]), big = m.getMaxScaleOnAxis(), h = Math.hypot(at[i].x, at[i].y + R, at[i].z) - R; spot.set([x, z, h + (Math.max(0, b.center.y) + b.radius) * big, (Math.hypot(b.center.x, b.center.z) + b.radius) * big], i * 4) })
  thins.push({ spot, mesh, all, at, keep, reach, from, sharp, alive: all.map((_, i) => i), cells: at.map((p) => cell(...fromWorld(p))), colors: mesh.instanceColor ? (mesh.instanceColor.array as Float32Array).slice() : null, starts: (mesh.geometry.attributes.aStart?.array as Float32Array | undefined)?.slice() ?? null })
}
/** Gives every one of them a new colour, also those that are not being drawn just now. */
export function recolor(mesh: InstancedMesh, paint: (i: number, out: Float32Array) => void) {
  const t = thins.find((o) => o.mesh === mesh); if (!t?.colors) return
  for (let i = 0; i < t.all.length; i++) paint(i, t.colors)
  stale = true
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
/** Something that was hidden is shown again, so the lists need rebuilding. */
export const lookAgain = () => { stale = true }
let stale = true, room = 12, seenLens = 0
/** Whether something is on screen, or close enough to it that its shadow might be. */
export const inView = (p: Vector3, r = 0) => { ball.center.copy(p); ball.radius = room + r; return frustum.intersectsSphere(ball) }
/** What stands in the way, when there is a town around you. */
let screen: Screen | null = null
export const standBehind = (s: Screen | null) => { screen = s; stale = true }
/** Whether something at `x, z` is completely behind a building. */
export const behind = (x: number, z: number, top: number, r: number) => screen?.hides(x, z, top, r) ?? false
/** How far small things and fine leaves are drawn: 1 is the usual. */
export function setReach(k: number) { if (uniforms.uReach.value !== k) { uniforms.uReach.value = k; stale = true } }
/** Called each frame. The lists are only rebuilt once the camera has moved a little. */
export function lookFrom(camera: PerspectiveCamera, dist: number) {
  camera.updateMatrixWorld()
  const lens = camera.projectionMatrix.elements[0] + camera.projectionMatrix.elements[8] * 3 + camera.projectionMatrix.elements[9]
  if (!stale && lens === seenLens && seenFrom.distanceTo(camera.position) < (screen?.on ? screen.slack : 1.5 + dist * 0.02) && Math.abs(seenTurn.dot(camera.quaternion)) > 0.9996) return
  if (screen && (stale || seenFrom.distanceToSquared(camera.position) > 0)) screen.from(camera.position)
  stale = false; seenLens = lens
  const k = uniforms.uReach.value
  seenFrom.copy(camera.position); seenTurn.copy(camera.quaternion); eye.copy(camera.position)
  room = 11 + dist * 0.09
  frustum.setFromProjectionMatrix(both.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse))
  for (const t of thins) {
    if (t.mesh.parent?.visible === false) continue
    let n = 0
    const to = t.mesh.instanceMatrix.array as Float32Array, far = (t.reach * k) ** 2, close = (t.from * k) ** 2, s = t.spot, covered = !!screen?.on
    for (const i of t.alive) {
      const p = t.at[i]
      // the far side of the planet is hidden behind the near side
      const beyond = (p.x * (eye.x - p.x) + (p.y + R) * (eye.y - p.y) + p.z * (eye.z - p.z)) / R
      if (beyond < -45 || !inView(p)) continue
      const d = eye.distanceToSquared(p)
      if (d < close || (d >= far && (t.sharp || i % 4))) continue
      if (covered && screen!.hides(s[i * 4], s[i * 4 + 1], s[i * 4 + 2], s[i * 4 + 3])) continue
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
uniform sampler2D uHeal, uPaint, uLay, uTall, uWide; uniform vec4 uLawn; uniform float uTime, uReach, uWind, uLens, uPulseSize; uniform vec3 uPointer, uPulse;
vec2 townXZ(vec3 p){ p.y += ${R.toFixed(1)}; float r = max(length(p.xz), 1e-4); return p.xz / r * atan(r, p.y) * ${R.toFixed(1)}; }
float healOf(vec2 q){ return texture2D(uHeal, clamp(q / ${(PATCH * 2).toFixed(1)} + .5, 0., 1.)).r; }
float wideOf(vec3 p){ p = normalize(p + vec3(0., ${R.toFixed(1)}, 0.)); return texture2D(uWide, vec2(atan(p.z, p.x) / 6.28318 + .5, acos(clamp(p.y, -1., 1.)) / 3.14159)).r; }
float speck(vec2 p){ return fract(sin(dot(p, vec2(12.99,78.23))) * 43758.5); }
float soft(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(speck(i),speck(i+vec2(1,0)),f.x),mix(speck(i+vec2(0,1)),speck(i+vec2(1,1)),f.x),f.y); }
float pulseAt(vec2 q){ float d = distance(q, uPulse.xy) - uPulse.z; return exp(-d * d * .035) * uPulseSize; }`
/** The same soft noise with its four corners read from a table in one go. Nearly every surface is painted with it, many times over. */
export const QUICK = GLSL.replace(/float soft\(vec2 p\)\{.*\}\n/, 'uniform sampler2D uGrain; float soft(vec2 p){ vec2 i = floor(p), f = p - i; f = f * f * (3. - 2. * f); vec4 v = texelFetch(uGrain, ivec2(i) & 255, 0); return mix(mix(v.x, v.y, f.x), mix(v.z, v.w, f.x), f.y); }\n')
export const HAZE_GLSL = /* glsl */ `
uniform vec3 uHaze, uHazeSun; uniform float uHazeAmount, uRich; uniform mat3 uWay; uniform vec2 uHazePx; uniform vec3 uHazeTo;
// Soft, sun-faded light: colours calm down a little, deep shade takes on the colour of the sky, and far things sink into the haze layer by layer.
vec3 hazed(vec3 c, float d){
  float l = dot(c, vec3(.2126, .7152, .0722)); c = mix(vec3(l), c, mix(.84, 1.04, uRich)); c += uHaze * vec3(.022, .024, .042) * (1. - smoothstep(0., .22, l)) * (1. - .7 * uRich);
  vec3 way = uWay * vec3(gl_FragCoord.xy / uHazePx * 2. - 1., 1.); float into = max(dot(way, uHazeTo) / length(way), 0.);
  return mix(c, mix(uHaze, uHazeSun, into * into * into), (1. - exp(-pow(d * uHazeAmount, 1.35))) * .93); }`

/** The colour of the sky in any direction. The sky itself, the sea and everything that shines all use it, so they always agree. */
export const SKY_GLSL = /* glsl */ `
uniform float uClear, uDusk, uGold, uNight;
vec3 airColor(float e, float s){
  vec3 lo = mix(vec3(.44,.30,.19), mix(vec3(.70,.84,.90), mix(vec3(.50,.47,.56), vec3(.98,.66,.38), smoothstep(-.3, .95, s)), uGold), uClear), mid = mix(vec3(.36,.27,.20), mix(vec3(.30,.58,.82), mix(vec3(.27,.36,.58), vec3(.62,.52,.52), smoothstep(.1, 1., s)), uGold), uClear), hi = mix(vec3(.19,.15,.13), mix(vec3(.085,.34,.70), vec3(.10,.20,.46), uGold), uClear);
  float half_ = 1. - abs(uClear * 2. - 1.); lo = mix(lo, vec3(.88,.66,.38), half_ * .75); mid = mix(mid, vec3(.55,.62,.62), half_ * .7);
  lo = mix(lo, vec3(.92,.42,.24), uDusk); mid = mix(mid, vec3(.36,.17,.33), uDusk); hi = mix(hi, vec3(.035,.045,.16), uDusk);
  vec3 c = mix(lo, mid, smoothstep(-.10, .17, e)); c = mix(c, hi, smoothstep(.17, .9, e));
  s = max(s, 0.); c +=  vec3(1.,.76,.44) * (pow(s, 5.) * .15 + pow(s, 40.) * .22) * mix(.6, 1., uClear) * (1. - uNight) ; return mix(c, c * vec3(.055,.080,.165) + vec3(.004,.007,.020), uNight); }
vec3 nightly(vec3 c){ return mix(c, c * vec3(.050,.075,.155) + vec3(.004,.007,.020), uNight); }
`
/** The evening sky as it was painted: `e` up from the horizon, `d` the way you look, and `lod` how blurred. Before the air is clean it is brown and plain. */
export const DUSK_GLSL = /* glsl */ `
uniform sampler2D uSky, uSkyNext; uniform float uSkyMix, uEve;
vec3 skyMap(vec3 d, float e, float lod){ vec2 at = vec2(atan(d.x, -d.z) / 6.283185 + .5, sqrt(asin(clamp(e, 0., 1.)) / 1.570796)); vec3 c = textureLod(uSky, at, lod).rgb; if (uSkyMix > 0.) c = mix(c, textureLod(uSkyNext, at, lod).rgb, uSkyMix); return nightly(c); }
/** The same, with the brightness the sky really has: a bright edge of cloud stays bright when only a little of it is mirrored. */
vec3 skyReal(vec3 d, float e, float s, float lod){ float k = smoothstep(.45, .95, uClear) * (1. - .85 * uDusk) * uEve; vec3 c = airColor(e, s); if (k <= 0.) return c; vec2 at = vec2(atan(d.x, -d.z) / 6.283185 + .5, sqrt(asin(clamp(e, 0., 1.)) / 1.570796)); vec4 a = textureLod(uSky, at, lod); if (uSkyMix > 0.) a = mix(a, textureLod(uSkyNext, at, lod), uSkyMix); return mix(c, nightly(a.rgb * mix(1., clamp(a.a, 1., 4.), .6)), k); }
vec3 skyAt(vec3 d, float e, float s, float lod){ float k = smoothstep(.45, .95, uClear) * (1. - .85 * uDusk) * uEve; vec3 c = airColor(e, s); return k > 0. ? mix(c, skyMap(d, e, lod), k) : c; }
`

/** Light under water. Far things melt into a glowing blue, brighter towards the sun; sunlight dances on whatever faces up. */
export const DEEP_VIEW = /* glsl */ `
uniform float uUnder, uPure, uNightSea; uniform vec3 uSunDir; uniform sampler2D uWake;
vec3 seaUp(){ return normalize(cameraPosition + vec3(0., ${R.toFixed(1)}, 0.)); }
float wakeOf(vec2 q){ return max(uPure, texture2D(uWake, clamp(q / ${(PATCH * 2).toFixed(1)} + .5, 0., 1.)).r); }
vec3 seaGlow(vec3 d){
  float u = dot(d, seaUp()), s = max(dot(d, uSunDir), 0.);
  vec3 c = mix(vec3(.020,.420,.780), vec3(.008,.165,.440), smoothstep(.02, -.75, u)); c = mix(c, vec3(.070,.620,.920), smoothstep(-.10, .5, u) * .75);
  c += vec3(.22,.42,.30) * pow(s, 4.) * .6; vec2 flat_ = normalize(d.xz + 1e-4); c = mix(c, c * vec3(.8,1.10,.92), .3 + .3 * sin(flat_.x * 1.7 + 1.));
  return mix(vec3(.075,.150,.130) * (.75 + .5 * smoothstep(-.6, .6, u)), c, .42 + .58 * uPure) * mix(vec3(1.), vec3(.16,.24,.40), uNightSea); }
`
export const DEEP_GLSL = DEEP_VIEW + SKY_GLSL + /* glsl */ `
float caustic(vec2 q, float t){ vec2 w = vec2(soft(q * .7 + t * .13), soft(q * .7 - t * .11 + 9.)) * 1.5; float a = abs(soft(q * .95 + w + t * .16) - .5), b = abs(soft(q * 1.35 - w - t * .19 + 31.) - .5); return smoothstep(.10, .0, a) * .75 + smoothstep(.08, .0, b) * .6; }
vec3 sunk(vec3 c, vec3 at){
  vec3 to = at - cameraPosition; float d = length(to), deep = max(0., ${R.toFixed(1)} - length(at + vec3(0., ${R.toFixed(1)}, 0.)));
  if (d < 45.) { vec3 n = normalize(cross(dFdx(at), dFdy(at))); if (dot(n, to) > 0.) n = -n; float up = smoothstep(.15, .85, dot(n, seaUp()));
    c *= 1. + up * smoothstep(45., 12., d) * (caustic(townXZ(at), uTime) * mix(1.15, .55, smoothstep(2., 11., deep)) - .16); }
  c *= mix(vec3(1.22,1.2,1.14), vec3(.98,1.06,1.14), smoothstep(0., 11., deep)); // red goes first
  c = max(mix(vec3(dot(c, vec3(.25,.6,.15))), c, 1.22), 0.);
  c = mix(c, c * vec3(.42,.98,1.12), 1. - exp(-d * .03));
  return mix(c, seaGlow(to / max(d, 1e-3)), 1. - exp(-pow(d / mix(17., 33., uPure), 1.45))); }`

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
  /** Thrown away: rusty, scratched and stained. */
  worn?: boolean
  /** Painted finely on the thing itself. */
  own?: keyof typeof OWN
  /** Bare rock. */
  rock?: boolean
  /** Things that belong on the sea floor: stone with a green lid, weed and coral that are pale until the sea wakes, and what gives light of its own. */
  reef?: 'stone' | 'weed' | 'glow'
  /** How far the swell carries the tips of it. */
  swell?: number
  /** Billows, bright on top and blue underneath. */
  cloud?: boolean
  /** Painted and varnished: a clear, shiny coat over the colour. For the bicycles and the boat. */
  coat?: boolean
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

/** Close-up detail that surfaces share. Every part of it is skipped once it would be too small to see. */
const CLOSE = /* glsl */ `
// rock: tilted layers, cracks with a lit lip, pits and grain, lichen on top and moss at the foot
vec3 rocky(vec3 b, vec3 at, float off){
  vec3 gn = abs(normalize(cross(dFdx(at), dFdy(at)))); vec2 p = gn.y > max(gn.x, gn.z) ? at.xz : gn.x > gn.z ? at.zy : at.xy; float fw = length(fwidth(at)), det = smoothstep(.12, .025, fw), fine = smoothstep(.016, .005, fw);
  float lay = at.y * 2.6 + soft(at.xz * .6) * 2.2 + soft(p * 1.7) * .4, band = soft(vec2(lay * 2.4, 3.)); b *= .84 + .3 * band;
  float blot = soft(p * 2.1 + 20.) * .62 + soft(p * 7.3) * .38; b *= 1. + (blot - .5) * .24;
  if (det > 0.) {
    float cr = abs(soft(p * 1.25 + 7.) * .7 + soft(p * 4.1 + band) * .3 - .5), seam = abs(fract(lay * .8) - .5);
    b *= 1. - det * (.5 * smoothstep(.02, .004, cr) + .26 * smoothstep(.05, .01, seam) * step(.45, soft(p * .9 + 3.))); b *= 1. + .16 * det * smoothstep(.02, .034, cr) * smoothstep(.06, .036, cr);
    b *= 1. + det * ((soft(p * 9.) - .5) * .2 + (soft(p * 23.) - .5) * .16);
    float lich = smoothstep(.56, .62, soft(p * 3.1 + 40.) * .6 + soft(p * 11.) * .4) * (.25 + .75 * gn.y); b = mix(b, mix(vec3(.58, .57, .42), vec3(.62, .42, .13), step(.62, soft(p * .8 + 60.))) * (.8 + .4 * soft(p * 26.)), lich * .62 * det);
    if (fine > 0.) { vec2 c = floor(p * 26.), f = fract(p * 26.) - .5; b *= 1. - fine * .34 * step(.8, speck(c)) * smoothstep(.36, .16, length(f)); b *= 1. + fine * ((speck(floor(p * 110.)) - .5) * .16 + (soft(p * 58.) - .5) * .18); }
  }
  return mix(b, mix(vec3(.17, .19, .08), vec3(.27, .28, .10), blot), smoothstep(.32, .02, off + (blot - .5) * .5) * .55); }
// things thrown away: rust with a dark rim, runs of dirt, scratches, chips and dust
vec3 worn(vec3 b, vec2 p, bool metal){
  float fw = max(fwidth(p.x), fwidth(p.y)), det = smoothstep(.06, .012, fw), fine = smoothstep(.012, .003, fw), l = dot(b, vec3(.3, .55, .15)), n = soft(p * 2.3 + 40.) * .58 + soft(p * 8.1) * .42;
  b *= 1. + (soft(p * vec2(5.2, .9) + 9.) - .5) * .34 + (n - .5) * .22;
  metal = metal && l > .10; if (metal) { float r = smoothstep(.61, .67, n); b = mix(b, mix(vec3(.13, .065, .035), vec3(.30, .145, .06), soft(p * 15.)) * (.8 + .5 * soft(p * 41.)), r * .8); b *= 1. - .28 * smoothstep(.56, .61, n) * (1. - r); b = mix(b, vec3(.22, .115, .06), .32 * smoothstep(.6, .8, soft(vec2(p.x * 7., p.y * .8))) * smoothstep(.48, .62, n)); }
  if (det > 0.) {
    vec2 c = floor(p * 5.), f = fract(p * 5.) - .5; float a = speck(c + 2.) * 6.283, k = speck(c + 8.); vec2 q = vec2(cos(a) * f.x + sin(a) * f.y, cos(a) * f.y - sin(a) * f.x);
    b *= 1. + det * (step(.5, k) * smoothstep(.42, .3, abs(q.x)) * smoothstep(.03, .008, abs(q.y + q.x * q.x * (k - .7))) * (k > .75 ? .55 : -.4)); // scratches, some bright and some dark
    b *= 1. + det * ((soft(p * 17.) - .5) * .2 + (soft(p * 39.) - .5) * .16);
    b *= 1. - det * .4 * step(.86, speck(floor(p * 13.) + 5.)) * smoothstep(.4, .2, length(fract(p * 13.) - .5));
    if (fine > 0.) b *= 1. + fine * ((speck(floor(p * 120.)) - .5) * .16 + (soft(p * vec2(90., 24.)) - .5) * .16);
  }
  return b; }`

/** How rough a surface is and how much it shines; each kind of surface fills these in. */
const SHINE = 'uniform float uFlip, uFine, uFlipAt; vec4 gPool = vec4(0.), gCoat = vec4(0.); float gRough = .9, gSpec = 0.; uniform float uLamp; vec3 gShine = vec3(0.), gLamp = vec3(0.);'
const ONE_SUN = ShaderChunk.lights_fragment_begin.replace('for ( int i = 0; i < NUM_DIR_LIGHTS; i ++ )', 'for ( int i = 0; i < 1; i ++ )')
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
        float cf = smoothstep(.022, .006, fw); if (cf > 0.) { t *= 1. + cf * ((soft(p * 24.) - .5) * .26 + (soft(p * 61.) - .5) * .2); t = mix(t, vec3(.60, .58, .42), cf * .5 * smoothstep(.66, .72, soft(p * 9. + 30.) * .7 + soft(p * 31.) * .3)); t *= 1. - cf * .4 * step(.9, speck(vec2(rw, cl) + 21.)) * smoothstep(.02, .006, abs(fx + (soft(p * 13.) - .5) * .4)); } // baked grain, lichen and a cracked tile here and there
        diffuseColor.rgb = mix(base * (.86 + .16 * soft(p * vec2(.9, 1.6))), t, det); }
      else if (id == 2) { // limewash over brick, stained by rain and damp at the foot
        float det = smoothstep(.4, .05, fw), a = soft(p * .7), b = soft(p * vec2(3.1, 2.3)), g = soft(p * vec2(11., 8.));
        float foot = smoothstep(1.25, .1, p.y + (b - .5) * 1.1), run = soft(vec2(p.x * 3.6, p.y * .3));
        vec3 w = base * (1. + (a - .5) * .17 + (b - .5) * .10 + (g - .5) * .07 * det) * (1. - smoothstep(.55, .82, run) * .13);
        w = mix(w, w * vec3(.77, .73, .66), foot * .8);
        w *= 1. - .16 * smoothstep(.14, .03, fw) * smoothstep(.56, .70, soft(vec2(p.x * 5.2, p.y * .42)) * .75 + soft(vec2(p.x * 17., p.y * 1.3)) * .25); // where rain has run down
        float cd = smoothstep(.035, .01, fw); if (cd > 0.) { // brush strokes, layers of old paint, hairline cracks and small chips
          w *= 1. + cd * ((soft(p * vec2(6., 31.) + b * 4.) - .5) * .13 + (soft(p * vec2(37., 9.)) - .5) * .09 + (soft(p * 52.) - .5) * .1);
          float old = smoothstep(.60, .615, soft(p * 1.7 + 70.) * .7 + g * .3); w = mix(w, w * vec3(.93, .97, 1.03) * .95, old * cd);
          float ck = abs(soft(p * 1.9 + 50.) * .72 + soft(p * 7.) * .28 - .5); w *= 1. - cd * .34 * smoothstep(.008, .002, ck) * smoothstep(.45, .6, a);
          vec2 pc = floor(p * 8.), pf = fract(p * 8.) - .5; float pk = speck(pc + 3.); w = mix(w, vec3(.62, .55, .45) * (.8 + .4 * g), cd * .7 * step(.93, pk) * smoothstep(.30, .24, length(pf * vec2(1., 1.4)) + (soft(p * 40.) - .5) * .2)); }
        float hole = soft(p * .55 + 31.) * .74 + b * .26, bare = smoothstep(.79, .797, hole), lip = smoothstep(.765, .79, hole) * (1. - bare);
        vec2 q = p / vec2(.30, .105); q.x += .5 * mod(floor(q.y), 2.); vec2 f = fract(q); float joint = min(min(f.x, 1. - f.x) * 2.6, min(f.y, 1. - f.y)), bt = speck(floor(q));
        vec3 br = mix(vec3(.42, .19, .11), vec3(.56, .30, .19), bt) * mix(.62, 1., smoothstep(.04, .14, joint)) * (1. + (soft(p * 33.) - .5) * .34 * det);
        diffuseColor.rgb = mix(w * (1. + lip * .10), mix(vec3(.47, .27, .18), br, det), bare); }
      else if (id == 3 || id == 7) { // rough stone blocks, or bricks
        vec2 sz = id == 3 ? vec2(.74, .37) : vec2(.30, .11); float det = smoothstep(sz.y * .75, sz.y * .12, fw);
        p += (vec2(soft(p * 3.1), soft(p * 3.1 + 9.)) - .5) * sz.y * .42; vec2 q = p / sz; float rw = floor(q.y); q.x = q.x * (.8 + .4 * speck(vec2(rw, 1.))) + speck(vec2(rw, 5.)) * 7.;
        vec2 f = fract(q); float e = min(min(f.x, 1. - f.x) * sz.x, min(f.y, 1. - f.y) * sz.y) / sz.y, tone = speck(floor(q) + 2.5);
        vec3 t = base * mix(.80, 1.14, tone); t = mix(t, base * vec3(.92, .80, .70), step(.78, speck(floor(q) + 8.5))); t *= 1. + (soft(p * 9.) - .5) * .16;
        t *= mix(.52, 1., smoothstep(.02, .13, e)) * (1. + .08 * smoothstep(.2, .1, e) * smoothstep(.1, .14, e));
        float cf = smoothstep(.02, .006, fw); if (cf > 0.) { t *= 1. + cf * ((soft(p * 21.) - .5) * .3 + (soft(p * 55.) - .5) * .22); t *= 1. - cf * .38 * step(.8, speck(floor(p * 19.))) * smoothstep(.4, .18, length(fract(p * 19.) - .5)); t = mix(t, mix(vec3(.24, .27, .10), vec3(.56, .55, .40), step(.5, tone)), cf * .5 * smoothstep(.60, .68, soft(p * 5. + 12.) * .65 + soft(p * 19.) * .35)); }
        diffuseColor.rgb = mix(base * (.88 + .14 * soft(p * 1.3)), t, det); }
      else if (id == 4) { // boards
        float det = smoothstep(.16, .02, fw); float b = p.y / .21, rw = floor(b), f = fract(b), grain = soft(vec2(p.x * 1.3 + rw * 5., p.y * 34.)), tone = speck(vec2(rw, floor(p.x / 2.3 + speck(vec2(rw, 2.)))));
        diffuseColor.rgb = mix(base * .93, base * mix(.82, 1.12, tone) * (1. + (grain - .5) * .3) * mix(.5, 1., smoothstep(0., .1, min(f, 1. - f))), det);
        float cf = smoothstep(.014, .004, fw); if (cf > 0.) { vec2 kc = vec2(floor(p.x / .9), rw), kp = vec2(fract(p.x / .9) - .2 - .6 * speck(kc), f - .5) * vec2(4.3, 1.); float kn = step(.72, speck(kc + 9.)), kr = length(kp); // knots, open grain and nail heads
          diffuseColor.rgb *= 1. + cf * ((soft(vec2(p.x * 5. + rw * 9., p.y * 130. + kn * kr * 6.)) - .5) * .42 - kn * .5 * smoothstep(.2, .1, kr) + kn * .16 * sin(kr * 48.) * smoothstep(.55, .2, kr));
          vec2 nl = vec2(abs(fract(p.x / 1.15) - .5) * 1.15 - .5, (abs(f - .5) - .25) * .21); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.12, .09, .08), cf * .8 * smoothstep(.014, .009, length(nl))); } }
      else if (id == 5) { // the sky and the street, mirrored in the glass
        vec3 n = normalize(vNormal), r = reflect(-V, n), upv = normalize((viewMatrix * vec4(normalize(vAt + vec3(0., PLANET, 0.)), 0.)).xyz); float rise = dot(r, upv), fr = pow(1. - max(dot(n, V), 0.), 3.);
        vec3 wr = (vec4(r, 0.) * viewMatrix).xyz; vec3 sky = skyReal(wr, max(rise, .02), dot(wr, uSunDir) * .9, 1.5) * 1.22;
        vec3 land = mix(vec3(.30, .30, .17), vec3(.20, .23, .15), soft(wr.xz * 14.));
        diffuseColor.rgb = mix(base * vec3(.40, .46, .50), mix(land, sky, smoothstep(-.03, .05, rise + (soft(wr.xz * 11.) - .5) * .12)), .42 + .5 * fr);
        if (uLamp > 0.) { float home = smoothstep(.50, .56, soft(vec2(vAt.x + vAt.z * .7, vAt.y * .8 + vAt.z * .5) * .55 + 4.)), room = .75 + .35 * soft(p * 3.); gLamp = vec3(1.0, .56, .20) * home * room * uLamp * .95 * mix(.35, 1., smoothstep(.1, .6, uClear)); } }
      else if (id == 6) { // shutters
        float det = smoothstep(.05, .012, fw), f = fract(p.y / .088); diffuseColor.rgb = base * mix(.9, mix(.62, 1.12, f) * (1. + (speck(vec2(floor(p.y / .088), 4.)) - .5) * .1), det);
        float cf = smoothstep(.014, .004, fw); if (cf > 0.) { diffuseColor.rgb *= 1. + cf * (soft(p * vec2(9., 70.)) - .5) * .2; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.52, .44, .35), cf * .75 * smoothstep(.70, .73, soft(p * 7. + 4.) * .6 + soft(p * 27.) * .4)); } } // paint flaking off old wood
      else if (id == 8) diffuseColor.rgb = rocky(base, vAt, length(vAt + vec3(0., PLANET, 0.)) - PLANET - texture2D(uLay, townXZ(vAt) / SPAN + .5).r);
      else { diffuseColor.rgb = base * (1. + (soft(p * 2.3) - .5) * .09); float cf = smoothstep(.02, .005, fw); if (cf > 0.) { diffuseColor.rgb *= 1. + cf * ((soft(p * 19.) - .5) * .2 + (soft(p * vec2(14., 57.)) - .5) * .15 + (soft(p * 88.) - .5) * .12); float nick = abs(soft(p * vec2(9., 41.) + 3.) - .5); diffuseColor.rgb *= 1. + cf * .22 * smoothstep(.02, .005, nick) * step(.55, soft(p * 6. + 12.)); diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(.68, .62, .56), cf * .6 * smoothstep(.62, .72, soft(p * vec2(8., 2.2) + 40.))); } }
      if (id == 1) { gRough = .5; gSpec = .45; } else if (id == 3) { gRough = .62; gSpec = .35; } else if (id == 7) { gRough = .8; gSpec = .2; } else if (id == 4) { gRough = .46; gSpec = .5; } else if (id == 5) { gRough = .1; gSpec = .9; } else if (id == 6) { gRough = .42; gSpec = .6; } else if (id == 0) { gRough = .36; gSpec = .75; } else if (id == 8) { gRough = .6; gSpec = .3; } // plaster stays dull
      WORN
      // everything settles into the ground with a soft shadow
      vec2 aq = townXZ(vAt); float off = length(vAt + vec3(0., PLANET, 0.)) - PLANET - texture2D(uLay, aq / SPAN + .5).r; diffuseColor.rgb *= mix(vec3(.70, .68, .70), vec3(1.), smoothstep(-.05, .75, off)); }`
  .replaceAll('PLANET', R.toFixed(1)).replaceAll('SPAN', (PATCH * 2).toFixed(1))

/** Finer things on whatever moves about, painted on the thing itself so that it moves along. */
const OWN = {
  cloth: /* glsl */ `
      { vec3 o = vOwn; float fw = length(fwidth(o)), det = smoothstep(.034, .009, fw), fine = smoothstep(.0032, .0010, fw); if (det > 0.) { // clothes fold and show their weave; skin is mottled; hair falls in strands
        vec3 b = diffuseColor.rgb; float rb = b.r / max(b.b, .004), flesh = smoothstep(1.7, 2.4, rb) * smoothstep(1.15, 1.35, b.r / max(b.g, .004)) * smoothstep(9., 6., rb), head = smoothstep(1.46, 1.52, o.y), dark = head * (1. - flesh); vec2 p = vec2(o.x + o.z * .83, o.y);
        float fold = soft(vec2(p.x * 13. + soft(p * 5.) * 3., p.y * 4.6)) * .6 + soft(vec2(p.x * 29., p.y * 11.)) * .4; b *= 1. + det * (1. - head) * (1. - flesh) * (smoothstep(.38, .62, fold) - .5) * .30;
        b *= 1. + det * flesh * ((soft(p * 21.) - .5) * .12 + (soft(p * 60.) - .5) * .08); b *= 1. + det * dark * (soft(vec2((o.x + o.z) * 74., o.y * 9.)) - .5) * .5;
        if (fine > 0.) { vec2 w = p * 170., wi = floor(w), wf = abs(fract(w) - .5); b *= 1. + fine * (1. - flesh) * (1. - head) * ((mod(wi.x + wi.y, 2.) > .5 ? .045 : -.045) - .13 * smoothstep(.36, .5, max(wf.x, wf.y)) + (speck(wi) - .5) * .1); b *= 1. + fine * flesh * (speck(floor(p * 210.)) - .5) * .07; }
        diffuseColor.rgb = b; } }`,
  fur: /* glsl */ `
      { vec3 o = vOwn; float fw = length(fwidth(o)), s1 = smoothstep(.030, .008, fw), s2 = smoothstep(.010, .0028, fw); if (s1 > 0.) { // short strands that lie along the body, in clumps
        vec2 p = vec2(o.y * 1.1 + o.x * .9, o.z - o.y * .35); p.x += (soft(p * 6.) - .5) * .09; float clump = soft(vec2(p.x * 34., p.y * 9.)), hair = soft(vec2(p.x * 120., p.y * 21.));
        diffuseColor.rgb *= 1. + s1 * ((clump - .5) * .42 + (soft(o.xz * 5. + o.y * 4.) - .5) * .16) + s2 * (hair - .5) * .46; } }`,
  hand: /* glsl */ `
      { vec3 o = vOwn; vec2 p = vec2(o.x + o.y * .7, o.z - o.y * .5); vec3 b = diffuseColor.rgb; float rb = b.r / max(b.b, .004), flesh = smoothstep(1.7, 2.4, rb) * smoothstep(1.15, 1.35, b.r / max(b.g, .004));
        float pore = soft(p * 420.), crease = abs(soft(p * vec2(85., 190.)) - .5); b *= 1. + flesh * ((soft(p * 46.) - .5) * .16 + (pore - .5) * .13 - .13 * smoothstep(.05, .01, crease)); // skin: blotches, pores and fine creases
        float nick = abs(soft(p * vec2(60., 330.) + 7.) - .5); b *= 1. + (1. - flesh) * ((soft(p * 70. + 5.) - .5) * .24 + (pore - .5) * .14 + .3 * smoothstep(.02, .004, nick) * step(.5, soft(p * 38.))); diffuseColor.rgb = b; }`,
  sack: /* glsl */ `
      { vec3 o = vOwn; vec2 p = vec2(atan(o.x, o.z) * .16, o.y); vec2 w = p * 210. + (vec2(soft(p * 40.), soft(p * 40. + 9.)) - .5) * .9, wi = floor(w), wf = abs(fract(w) - .5); // coarse sackcloth, stained near the bottom
        diffuseColor.rgb *= 1. + (mod(wi.x + wi.y, 2.) > .5 ? .09 : -.09) + (speck(wi) - .5) * .16 - .3 * smoothstep(.34, .5, max(wf.x, wf.y)); diffuseColor.rgb *= 1. + (soft(p * 24.) - .5) * .34; diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(.66, .58, .48), smoothstep(.5, .66, soft(p * 15. + 3.) - o.y * .5) * .7); }`,
  leaf: /* glsl */ `
      { vec3 o = vOwn; float fw = length(fwidth(o)), s1 = smoothstep(.06, .015, fw), s2 = smoothstep(.014, .004, fw); if (s1 > 0.) { // veins, spots and a leaf that has begun to dry
        vec2 p = vec2(o.x + o.z * .8, o.y); float spot = soft(p * 11.); diffuseColor.rgb *= 1. + s1 * (spot - .5) * .36 + s2 * ((soft(vec2(p.x * 90., p.y * 17.)) - .5) * .4 - .3 * step(.9, speck(floor(p * 60.)))); diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.55, 1.2, .7), s1 * .5 * smoothstep(.64, .74, soft(o.xz * 5. + o.y * 6.))); } }`,
}

/** The shady middle of a tree reads as leaves too: overlapping sprigs, lit at their tips, with dark gaps between them. */
const LEAFAGE = /* glsl */ `
      { float fw = length(fwidth(vAt)), det = smoothstep(.16, .04, fw); if (det > 0.) { vec3 gn = abs(normalize(vNormal)); vec2 p = vec2(vAt.x + vAt.z * .7, vAt.y * 1.25 - vAt.z * .5) * 5.2, i = floor(p), f = fract(p); float d1 = 9., tone = 0.;
        for (int y = -1; y < 2; y++) for (int x = -1; x < 2; x++) { vec2 o = vec2(float(x), float(y)), w = o + .2 + .6 * vec2(speck(i + o), speck(i + o + 7.3)) - f; float a = speck(i + o + 2.) * 6.283; w = vec2(cos(a) * w.x + sin(a) * w.y, cos(a) * w.y - sin(a) * w.x) * vec2(.8, 1.7); float d = dot(w, w); if (d < d1) { d1 = d; tone = speck(i + o + 3.1); } }
        d1 = sqrt(d1); diffuseColor.rgb *= mix(1., mix(.72, 1.24, tone) * mix(1.12, .62, smoothstep(.2, .72, d1)), det); } }`

function patch(m: Material, k: Kind) {
  m.customProgramCacheKey = () => JSON.stringify(k)
  m.userData.alive = !!k.limbs || k.own === 'fur'
  m.userData.flips = true // it can be drawn upside down, for the sea's mirror
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, uniforms)
    const attrs = (k.skin ? 'attribute vec3 aSurf; varying vec3 vSurf;\n' : '') + (k.lawn ? 'attribute vec4 aSeed;\n' : '') + (k.grows === 'plant' ? 'attribute float aStart;\n' : '') + (k.limbs ? (k.limbs === 'person' ? BODY : BEAST) : '')
    let body = '#include <begin_vertex>\n#ifdef USE_INSTANCING\nvec2 rootXZ = townXZ((modelMatrix * instanceMatrix * vec4(0.,0.,0.,1.)).xyz);\n#else\nvec2 rootXZ = townXZ((modelMatrix * vec4(position,1.)).xyz);\n#endif\n'
    if (k.skin) body += 'vSurf = aSurf;\n'
    if (k.own) body += 'vOwn = position;\n'
    if (k.limbs === 'beast') body += 'transformed = beast(transformed);\n'
    if (k.limbs === 'person') body += 'transformed = pose(transformed);\n'
    if (k.grows === 'plant') body += `float g = clamp((healOf(rootXZ) - aStart) / .22, 0., 1.); float gb = g - 1.; g = g <= 0. ? 0. : 1. + 2.9 * gb * gb * gb + 1.9 * gb * gb;
      ${m instanceof MeshDepthMaterial ? '' : 'g *= smoothstep(1.4 * uLens, 3. * uLens, distance(cameraPosition, (modelMatrix * instanceMatrix * vec4(0., 0., 0., 1.)).xyz)); // nothing grows right in front of the lens'}
      float pu = pulseAt(rootXZ); transformed *= max(g, 0.); transformed.y *= 1. + pu * .45; transformed.xz *= 1. - pu * .14;\n`
    if (k.grows === 'litter') body += 'transformed *= 1. - smoothstep(.12, .55, healOf(rootXZ));\n'
    if (k.sway) body += `float near = smoothstep(7., 0., distance(rootXZ, uPointer.xz)); float sw = pow(max(transformed.y, 0.), 1.25) * ${k.sway.toFixed(3)} * uWind;
      transformed.x += sin(uTime * 1.25 + rootXZ.x * .17 + rootXZ.y * .11) * sw + sin(uTime * 9. + rootXZ.x) * sw * near * 1.6; transformed.z += cos(uTime * .95 + rootXZ.y * .19) * sw * .7;\n`
    if (k.swell) body += `{ float sy = max(transformed.y, 0.), sm = ${k.swell.toFixed(3)} * pow(sy, 1.2); transformed.x += (sin(uTime * .9 + rootXZ.x * .21 + rootXZ.y * .16 - sy * .7) + .35 * sin(uTime * 2.1 + rootXZ.y - sy * 1.6)) * sm; transformed.z += cos(uTime * .7 + rootXZ.x * .13 - sy * .6) * sm * .8; }\n`
    if (k.fine) body += `float fr = smoothstep(${(k.fine * 0.7).toFixed(1)} * uReach, ${k.fine.toFixed(1)} * uReach, distance(cameraPosition, (modelMatrix * instanceMatrix * vec4(0., 0., 0., 1.)).xyz)); transformed -= normal * fr * .3;\n`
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
    s.vertexShader = s.vertexShader.replace('void main() {', `${QUICK}\n${attrs}uniform float uFlip, uFlipAt; varying vec3 vAt;${k.own ? ' varying vec3 vOwn;' : ''}\nvoid main() {`)
      .replace('#include <begin_vertex>', body)
      .replace('#include <project_vertex>', `#include <project_vertex>\nvec4 atW = vec4(transformed, 1.);\n#ifdef USE_INSTANCING\natW = instanceMatrix * atW;\n#endif\nvAt = (modelMatrix * atW).xyz;
      if (uFlip > .5) { vec3 fc = vAt + vec3(0., ${R.toFixed(1)}, 0.); float fl = length(fc); gl_Position = projectionMatrix * viewMatrix * vec4(fc * ((${(2 * R).toFixed(1)} + 2. * uFlipAt) / fl - 1.) - vec3(0., ${R.toFixed(1)}, 0.), 1.); gl_Position.x = -gl_Position.x; }`)
    if (m instanceof MeshDepthMaterial) return
    s.fragmentShader = s.fragmentShader.replace('void main() {', `${QUICK}\n${HAZE_GLSL}\n${DEEP_GLSL}\n${k.skin || k.rock ? CLOSE : ''}\n${SHINE}\nuniform sampler2D uSkyLight; uniform float uSkyLit;\n${k.ground || k.coat || k.skin ? DUSK_GLSL : ''}${k.ground ? PUDDLE_GLSL : ''}\nvarying vec3 vAt;\nvoid main() {\nif (uFlip > .5) { float hp = length(vAt + vec3(0., ${R.toFixed(1)}, 0.)) - ${R.toFixed(1)}, he = length(cameraPosition + vec3(0., ${R.toFixed(1)}, 0.)) - ${R.toFixed(1)}; if (hp < uFlipAt || distance(vAt, cameraPosition) > (sqrt(max(he, 0.)) + sqrt(hp)) * ${Math.sqrt(2 * R).toFixed(1)} * .8) discard; } // nothing from under the sea or from behind the horizon`)
      .replace('#include <tonemapping_fragment>', `${k.reef === 'glow' ? 'gl_FragColor.rgb = max(gl_FragColor.rgb, diffuseColor.rgb * (.35 + .5 * wakeOf(townXZ(vAt))));' : ''} gl_FragColor.rgb = uUnder > .5 ? sunk(gl_FragColor.rgb, vAt) : hazed(gl_FragColor.rgb, length(vViewPosition));\n#include <tonemapping_fragment>`)
    if (k.skin) s.fragmentShader = s.fragmentShader.replace('void main() {', 'varying vec3 vSurf;\nvoid main() {')
    // light falls in two clear tones, and shade leans cool, like gouache
    // only the first sun gives light; the second one is there for its wide shadow map, which takes over where the sharp one ends
    s.fragmentShader = s.fragmentShader.replace('#include <lights_fragment_begin>', ONE_SUN).replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
      #if NUM_DIR_LIGHTS > 0
        vec3 fullSun = directionalLights[0].color * BRDF_Lambert(diffuseColor.rgb), sunL = directionalLights[0].direction;
        float lit = dot(reflectedLight.directDiffuse, vec3(1.)) / max(dot(fullSun, vec3(1.)), 1e-4);
        #if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 1
          if (receiveShadow) { vec2 nearC = abs(vDirectionalShadowCoord[0].xy - .5) * 2.; float edge = smoothstep(.86, .98, max(nearC.x, nearC.y));
            if (edge > 0. && lit > .01) { DirectionalLightShadow wideS = directionalLightShadows[1]; lit *= mix(1., getShadow(directionalShadowMap[1], wideS.shadowMapSize, wideS.shadowIntensity, wideS.shadowBias, wideS.shadowRadius, vDirectionalShadowCoord[1]), edge); } }
        #endif
        float sunny = smoothstep(.19, .26, lit);
        reflectedLight.directDiffuse = fullSun * sunny * (.88 + .12 * lit);
        reflectedLight.indirectDiffuse *= mix(vec3(.8, 1.05, 1.3), vec3(1.), sunny);
        if (uSkyLit > 0.) { vec3 wn = (vec4(normalize(normal), 0.) * viewMatrix).xyz; reflectedLight.indirectDiffuse *= mix(vec3(1.), textureLod(uSkyLight, vec2(atan(wn.x, -wn.z) / 6.283185 + .5, asin(clamp(wn.y, -1., 1.)) / 3.14159 + .5), 0.).rgb, uSkyLit); }
        if (uFine > .5 && uFlip < .5) { float vd = length(vViewPosition); vec3 VV = vViewPosition / max(vd, 1e-4);
          ${k.grows === 'plant' || k.lawn ? (k.bark ? '' : `
          { // leaves and blades let the sun through: they glow when they stand between you and it
            float through = pow(max(dot(-VV, sunL), 0.), mix(3., 1.7, uRich)) * (1. + .5 * uRich) * ${k.leaves && !k.fine ? '.55' : '1.'}; reflectedLight.directDiffuse += fullSun * vec3(1.15, 1.25, .42) * through * (.22 + .78 * sunny) * 1.15; reflectedLight.indirectDiffuse *= 1. + .10 * sunny; }`) : `
          float fw3 = length(fwidth(vAt)), seenB = smoothstep(.16, .02, fw3) * smoothstep(.0006, .0045, fw3); vec3 nn = normalize(normal);
          ${k.limbs || k.cloud || k.reef || k.own === 'hand' || k.own === 'fur' ? '' : `
          if (seenB > 0.) { // the painted detail is also height: dark is low, so its slopes catch the sun or turn away from it
            float hh = log(max(dot(diffuseColor.rgb, vec3(.3, .55, .15)), .02)) * .011; vec3 sx = dFdx(vViewPosition), sy = dFdy(vViewPosition), r1 = cross(sy, nn), r2 = cross(nn, sx); float det_ = dot(sx, r1); det_ = abs(det_) < 1e-9 ? 1e-9 : det_;
            vec3 slope = (dFdx(hh) * r1 + dFdy(hh) * r2) / det_; float steep = length(slope); slope *= min(1., .55 / max(steep, 1e-4)) * seenB;
            float relief = dot(slope, sunL); reflectedLight.directDiffuse *= 1. + clamp(relief * ${k.ground ? '.9' : '.75'}, -.42, .34); reflectedLight.indirectDiffuse *= 1. + clamp(dot(slope, mat3(viewMatrix) * seaUp()) * .5, -.25, .2); nn = normalize(nn + slope * .35); }`}
          ${k.coat ? `
          { // two layers: fine flakes and hair-thin scratches in the paint, and a smooth clear coat on top with the world lying in it
            vec3 n0 = normalize(normal), H0 = normalize(VV + sunL), rc = (vec4(reflect(-VV, n0), 0.) * viewMatrix).xyz; float lum = dot(diffuseColor.rgb, vec3(.3, .55, .15)), coat = smoothstep(.025, .07, lum), nv0 = max(dot(n0, VV), .0), up0 = dot(rc, seaUp()), close_ = smoothstep(.012, .002, fw3);
            float fl = speck(floor(vSurf.xy * 420.) + 3.), glint = pow(max(dot(n0, H0), 0.), 14.) * step(.86, fl) * close_; gShine += diffuseColor.rgb * directionalLights[0].color * sunny * glint * .9 * coat;
            float hair = smoothstep(.012, .0, abs(soft(vSurf.xy * vec2(9., 31.)) - .5)) * close_ * .10; diffuseColor.rgb *= 1. + hair;
            vec3 world_ = up0 > 0. ? skyReal(rc, max(up0, .04), dot(rc, uSunDir) * .97, 3.) : mix(vec3(.16, .14, .11), vec3(.05, .06, .06), smoothstep(0., -.6, up0)) * (1. - .85 * uNight);
            float F0 = .045 + .80 * pow(1. - nv0, 4.6); gCoat = vec4(mix(mix(vec3(.16, .14, .11) * (1. - .85 * uNight), world_, smoothstep(-.06, .08, up0)), world_, step(.08, abs(up0))), F0 * coat * .85);
            gShine += directionalLights[0].color * sunny * coat * min(pow(max(dot(n0, H0), 0.), 420.) * 1.6, 1.6); gSpec = 0.; }` : ''}
          if (gSpec > .01) { // Cook-Torrance: a tight highlight on what is smooth, a broad faint one on what is rough, and the sky lying in it
            vec3 H = normalize(VV + sunL); float a = gRough * gRough, a2 = a * a, nl = max(dot(nn, sunL), 0.), nv = max(dot(nn, VV), .06), nh = max(dot(nn, H), 0.), q = nh * nh * (a2 - 1.) + 1., kk = (gRough + 1.) * (gRough + 1.) * .125;
            float D = a2 / (3.1416 * q * q), G = .25 / ((nl * (1. - kk) + kk) * (nv * (1. - kk) + kk)), F = .04 + .96 * pow(1. - max(dot(VV, H), 0.), 5.);
            gShine += directionalLights[0].color * min(D * G * F * nl, 2.2) * sunny * gSpec * .85;
            vec3 rw = (vec4(reflect(-VV, nn), 0.) * viewMatrix).xyz; float up_ = dot(rw, seaUp()), Fr = .04 + max(1. - gRough - .04, 0.) * pow(1. - nv, 5.);
            gShine += ${k.ground || k.coat || k.skin ? 'skyReal(rw, max(up_, .03), dot(rw, uSunDir) * (1. - gRough), 2. + gRough * 7.)' : 'airColor(up_, dot(rw, uSunDir) * (1. - gRough))'} * Fr * gSpec * smoothstep(-.25, .2, up_) * 1.1; }`}
        }
      #endif`).replace('#include <opaque_fragment>', 'outgoingLight += gShine + gLamp; outgoingLight = mix(outgoingLight, gPool.rgb, gPool.a); outgoingLight = mix(outgoingLight, gCoat.rgb, gCoat.a);\n#include <opaque_fragment>')
    // added first so that it ends up last: grime goes over everything else
    if (!k.clean) s.fragmentShader = s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
      vec2 atXZ = townXZ(vAt); float hl = smoothstep(.05, .7, length(atXZ) > 146. ? wideOf(vAt) : healOf(atXZ)); if (uUnder > .5) hl = max(hl, wakeOf(atXZ) * .75 + .25);
      ${k.far ? 'if (length(atXZ) > 146.) diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(.13, .22, .05), vec3(.27, .33, .09), smoothstep(.35, .65, soft(atXZ * .12))), hl * .78);       {         float crest = 0., amp = .55; vec2 rp = atXZ * .021 + (vec2(soft(atXZ * .03), soft(atXZ * .03 + 7.)) - .5) * .8; for (int i = 0; i < 4; i++) { float f = 1. - abs(soft(rp) * 2. - 1.); crest += f * f * amp; amp *= .5; rp = mat2(1.6, 1.2, -1.2, 1.6) * rp; }         float away = smoothstep(118., 170., length(atXZ)); diffuseColor.rgb *= mix(1., .62 + .62 * crest, away); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.47, .41, .34) * (.7 + .5 * soft(atXZ * .7)), away * smoothstep(.72, .92, crest) * .6); }' : ''}
      if (hl < .995) { float lum = dot(diffuseColor.rgb, vec3(.3, .55, .15));
      float stain = length(atXZ) > 146. ? .6 : soft(atXZ * .34 + vAt.y * .12) * .75 + soft(atXZ * 1.3) * .25;
      vec3 grim = mix(diffuseColor.rgb, vec3(lum) * vec3(1.04, .9, .74), .74) * mix(.42, .68, stain);
      diffuseColor.rgb = mix(grim, diffuseColor.rgb, hl); }`)
    if (k.own === 'hand') s.fragmentShader = s.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\ngRough = .5; gSpec = .4;')
    if (k.skin) s.fragmentShader = s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>\n${SKIN.replace('WORN', k.worn ? 'if (id != 5) { diffuseColor.rgb = worn(diffuseColor.rgb, p, id == 0); gSpec *= .6; gRough = max(gRough, .5); }' : '')}`)
    if (k.own) s.fragmentShader = s.fragmentShader.replace('void main() {', 'varying vec3 vOwn;\nvoid main() {').replace('#include <color_fragment>', `#include <color_fragment>\n${OWN[k.own]}`)
    if (k.rock) s.fragmentShader = s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>\ndiffuseColor.rgb = rocky(diffuseColor.rgb, vAt, length(vAt + vec3(0., ${R.toFixed(1)}, 0.)) - ${R.toFixed(1)} - texture2D(uLay, townXZ(vAt) / ${(PATCH * 2).toFixed(1)} + .5).r);
{ float rh = length(vAt + vec3(0., ${R.toFixed(1)}, 0.)) - ${R.toFixed(1)}, soak = smoothstep(.62, .18, rh + (soft(vAt.xz * 1.7) - .5) * .3); diffuseColor.rgb *= 1. - .38 * soak; gRough = mix(.68, .24, soak); gSpec = mix(.28, 1.2, soak); }`) // wet where the waves reach it
    if (k.leaves && !k.fine) s.fragmentShader = s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>\n${LEAFAGE}`)
    if (k.bark) s.fragmentShader = s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>\n
      if (length(vViewPosition) < 80.) { vec2 bp = vec2((vAt.x + vAt.z) * 2.6, vAt.y * 1.15), bi = floor(bp), bf = fract(bp); float d1 = 9., d2 = 9., tone = 0.;
        for (int j = -1; j < 2; j++) for (int i = -1; i < 2; i++) { vec2 o = vec2(float(i), float(j)), w = o + vec2(speck(bi + o), speck(bi + o + 7.3)) - bf; float d = dot(w, w); if (d < d1) { d2 = d1; d1 = d; tone = speck(bi + o + 3.1); } else if (d < d2) d2 = d; }
        diffuseColor.rgb *= mix(.86, 1.09, tone) * mix(.68, 1., smoothstep(.02, .11, sqrt(d2) - sqrt(d1))) * (.95 + .1 * soft(bp * vec2(9., 2.)));
        float bw = length(fwidth(vAt)), bf2 = smoothstep(.022, .006, bw); if (bf2 > 0.) { float ridge = soft(bp * vec2(7., 1.7) + tone * 9.), split = abs(soft(bp * vec2(3.6, .8) + 5.) - .5); // deep splits, flakes and grain, with moss creeping up from the roots
          diffuseColor.rgb *= 1. + bf2 * ((ridge - .5) * .42 + (soft(bp * vec2(31., 11.)) - .5) * .26 - .42 * smoothstep(.05, .012, split)); }
        float up = length(vAt + vec3(0., ${R.toFixed(1)}, 0.)) - ${R.toFixed(1)} - texture2D(uLay, townXZ(vAt) / ${(PATCH * 2).toFixed(1)} + .5).r, ms = soft(vAt.xz * 5. + vAt.y * 3.) * .6 + soft(vec2(vAt.x + vAt.z, vAt.y) * 17.) * .4; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.20, .24, .08) * (.7 + .7 * ms), smoothstep(.5, .62, ms + .28 - up * .3) * .7); }`)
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
      float bare = (1. - smoothstep(.1, .5, pt.a)) * (1. - max(ly.g, ly.b)), close = smoothstep(.12, .02, gw), fine = smoothstep(.024, .007, gw);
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
      if (close > 0. && bare > .02 && ly.r < 1.4) { // what the sea leaves behind: a dark wet edge, a line of weed, and shells
        float tide = ly.r + (soft(gq * .7) - .5) * .22, line = smoothstep(.10, .0, abs(tide - .42)) + .6 * smoothstep(.06, .0, abs(tide - .72)), strand = abs(soft(gq * vec2(7., 15.) + soft(gq * 3.) * 3.) - .5), weed = smoothstep(.07, .02, strand) * smoothstep(.50, .62, soft(gq * 1.3 + 7.) * .6 + soft(gq * 9.) * .4) * line; diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(.10, .085, .035), vec3(.17, .15, .05), soft(gq * 31.)), clamp(weed, 0., 1.) * .8 * bare * close);
        vec2 sc = floor(gq * 3.4), sf = (fract(gq * 3.4) - .5 - (vec2(speck(sc + 31.), speck(sc + 37.)) - .5) * .5) / 3.4; float sk = speck(sc + 41.), sa = speck(sc + 43.) * 6.283, sr = .022 + .02 * speck(sc + 47.); sf = vec2(cos(sa) * sf.x + sin(sa) * sf.y, cos(sa) * sf.y - sin(sa) * sf.x);
        float fan = atan(sf.x, sf.y + sr * .8), shell = step(.80, sk) * smoothstep(sr, sr * .86, length(sf * vec2(1., 1.15))) * smoothstep(1.3, .6, ly.r); vec3 pearl = mix(vec3(.86, .74, .64), sk > .92 ? vec3(.80, .52, .44) : vec3(.93, .89, .82), .7) * (.86 + .16 * cos(fan * 15.)) * (1. - .2 * smoothstep(.4, 1., length(sf) / sr));
        diffuseColor.rgb *= 1. - .28 * step(.80, sk) * smoothstep(sr * 1.5, sr, length(sf + vec2(.006, .01))) * bare * close * smoothstep(1.3, .6, ly.r); diffuseColor.rgb = mix(diffuseColor.rgb, pearl, shell * bare * close); }
      float turf = pt.a * (1. - max(ly.g, ly.b)); if (close > 0. && turf > .1) { // under the grass: matted stalks, clover, fallen bits and dark gaps
        vec2 mc = floor(gq * 11.), mf = fract(gq * 11.) - .5; float ma = speck(mc) * 6.283, mk = speck(mc + 4.); vec2 mr = vec2(cos(ma) * mf.x + sin(ma) * mf.y, cos(ma) * mf.y - sin(ma) * mf.x); float stalk = smoothstep(.07, .03, abs(mr.y + mr.x * mr.x * (mk - .5))) * smoothstep(.5, .4, abs(mr.x));
        diffuseColor.rgb *= 1. + turf * close * ((soft(gq * 7.) - .5) * .34 + stalk * mix(-.22, .42, mk)); float clover = smoothstep(.60, .68, soft(gq * .9 + 50.)); vec2 cq = gq * 12. + (vec2(soft(gq * 5.), soft(gq * 5. + 19.)) - .5) * 2.6, cc = floor(cq), cf = fract(cq) - .5; cf = (cf - (vec2(speck(cc + 12.), speck(cc + 15.)) - .5) * .35) * (1. + speck(cc + 17.) * .9); float ca = atan(cf.x, cf.y) + speck(cc + 9.) * 6.283, cl = smoothstep(.02, -.02, length(cf) - .30 - .13 * abs(cos(ca * 1.5)));
        diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(.09, .15, .035), vec3(.17, .25, .07), speck(cc + 2.)) * (1. + .5 * smoothstep(.05, .0, abs(length(cf) - .22))), clover * cl * turf * fine * .75 * step(.3, speck(cc + 21.)) * smoothstep(.3, .7, healOf(gq))); }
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
      float mid = smoothstep(.34, .07, gw), foul = mid > 0. ? 1. - smoothstep(.12, .55, healOf(gq) + (soft(gq * 1.3) - .5) * .16) : 0.; if (foul > .01) { // land nobody has looked after: dried mud, spilt oil, rubble and scraps, until it heals
        float paved = max(ly.g, ly.b), soil = foul * (1. - smoothstep(.2, .6, paved)), dry = smoothstep(.75, 1.3, ly.r), big = soft(gq * .42 + 80.), grime = soft(gq * 1.15 + 61.) * .62 + soft(gq * 4.3 + 3.) * .38; vec3 g = diffuseColor.rgb;
        g *= 1. + foul * mid * ((big - .5) * .42 + (grime - .5) * .5); g = mix(g, g * vec3(.70, .64, .60), foul * mid * smoothstep(.54, .62, grime) * .7);
        float od = soft(gq * .62 + 140.) * .7 + soft(gq * 2.6 + 9.) * .3, oil = smoothstep(.645, .67, od), rim = smoothstep(.615, .645, od) * (1. - oil); g = mix(g, g * .34 + vec3(.012, .013, .02) * (1. + 2. * soft(gq * 3.)), oil * foul * mid * .85); g *= 1. - rim * foul * mid * .26; // spilt oil soaking in
        if (close > 0.) {
          float mud = soil * dry * smoothstep(.43, .55, soft(gq * .36 + 24.)) * (1. - oil); if (mud > 0.) { // mud that dried, cracked into plates and curled up at the edges
            vec2 q = gq * 3.1 + (vec2(soft(gq * 2.3), soft(gq * 2.3 + 11.)) - .5) * 1.1, i = floor(q), f = fract(q), way = vec2(0.); float d1 = 9., d2 = 9., tone = 0.;
            for (int y = -1; y < 2; y++) for (int x = -1; x < 2; x++) { vec2 o = vec2(float(x), float(y)), w = o + .1 + .8 * vec2(speck(i + o + 51.), speck(i + o + 57.)) - f; float d = dot(w, w); if (d < d1) { d2 = d1; d1 = d; way = w; tone = speck(i + o + 3.3); } else if (d < d2) d2 = d; }
            float gap = sqrt(d2) - sqrt(d1) + (soft(gq * 23.) - .5) * .07, deep = smoothstep(.085, .03, gap), edge = smoothstep(.24, .09, gap) * (1. - deep); g *= 1. + mud * close * ((tone - .5) * .26 + edge * (.12 + .5 * dot(normalize(way + 1e-4), vec2(-.5, -.86)) * .5)); g = mix(g, g * .32, deep * mud * close); }
          for (int n = 0; n < 2; n++) { // rubble in two sizes: lit on one side, with a shadow on the other
            float z = n > 0 ? 9.5 : 3.6, few = n > 0 ? .62 : .72; vec2 c = floor(gq * z), f = fract(gq * z) - .5 - (vec2(speck(c + 71.), speck(c + 73.)) - .5) * .42; float k = speck(c + 77.), a = speck(c + 79.) * 6.283, r = .13 + .17 * speck(c + 83.); vec2 s = vec2(cos(a) * f.x + sin(a) * f.y, (cos(a) * f.y - sin(a) * f.x) * (1.2 + .5 * k)); float edge = max(length(s), max(abs(s.x) * 1.05, abs(s.y + s.x * .4) * 1.12)), here = step(few, k) * (n > 0 ? fine : close) * foul * mix(1., .5, paved) * smoothstep(.36, .5, soft(gq * .8 + 31.));
            g *= 1. - .5 * here * smoothstep(r * 1.45, r * .8, length(f - vec2(.05, .08))); vec3 rock = mix(vec3(.36, .31, .27), vec3(.60, .53, .45), speck(c + 89.)); if (speck(c + 97.) > .8) rock = vec3(.46, .22, .14); g = mix(g, rock * (.78 + .6 * smoothstep(.12, -.14, f.y + f.x * .6)) * (.86 + .28 * soft(gq * 60.)), here * smoothstep(r, r * .84, edge)); }
          { vec2 c = floor(gq * 2.7), f = (fract(gq * 2.7) - .5 - (vec2(speck(c + 101.), speck(c + 103.)) - .5) * .5) / 2.7; float k = speck(c + 107.), a = speck(c + 109.) * 6.283, kind = speck(c + 113.); vec2 s = vec2(cos(a) * f.x + sin(a) * f.y, cos(a) * f.y - sin(a) * f.x), h = kind < .4 ? vec2(.05, .034) : kind < .7 ? vec2(.026, .007) : vec2(.032, .026); s += (soft(gq * 26.) - .5) * .016; if (kind >= .7) s.x += s.y * .8; // trodden paper, cigarette ends and bits of plastic
            float in_ = smoothstep(.004, -.002, max(abs(s.x) - h.x, abs(s.y) - h.y)), here = step(.66, k) * close * foul; vec3 bit = kind < .4 ? vec3(.66, .62, .54) * (.8 + .34 * smoothstep(.45, .55, soft(s * 60. + k * 40.))) : kind < .7 ? (s.x > .008 ? vec3(.62, .37, .16) : vec3(.72, .69, .62)) : mix(vec3(.20, .36, .40), vec3(.56, .20, .16), step(.5, speck(c + 127.)));
            g *= 1. - .34 * here * smoothstep(.012, -.004, max(abs(s.x - .004) - h.x, abs(s.y - .006) - h.y)); g = mix(g, bit, in_ * here * .9); }
          g *= 1. + foul * fine * ((soft(gq * 31.) - .5) * .34 + (speck(floor(gq * 95.)) - .5) * .2);
        }
        diffuseColor.rgb = g; }
      { float gloss = max(ly.g * .55, ly.b * .7); gRough = .52; gSpec = gloss * (.55 + .45 * smoothstep(.4, .65, soft(gq * .7 + 90.)));
        float damp = smoothstep(.46, .10, ly.r + (soft(gq * .55) - .5) * .2) * bare * step(-.6, ly.r); diffuseColor.rgb *= 1. - .22 * damp; gRough = mix(gRough, .20, damp); gSpec = max(gSpec, damp * 1.3); } // sand the waves have just left shines
      ${k.ground ? PUDDLE((PATCH * 2).toFixed(1)) : ''}
      diffuseColor.rgb *= mix(vec3(1.), vec3(.60, .60, .66), smoothstep(0., 1., ly.a) * .75);
      float alt = length(vAt + vec3(0., ${R.toFixed(1)}, 0.)) - ${R.toFixed(1)}; if (uUnder > .5 && alt < -.5) { // the sea floor: pale sand paths between soft green hills
        float md = smoothstep(.40, .56, vColor.r + (soft(gq * 1.2) - .5) * .42 + (soft(gq * 4.6) - .5) * .26), wk = wakeOf(gq), cl = smoothstep(.10, .02, gw);
        vec3 sa = mix(vec3(.47,.58,.47), vec3(.74,.76,.57), soft(gq * .33 + 3.) * .6 + soft(gq * 1.1) * .4); float rp = sin(gq.y * 5.2 + gq.x * 1.3 + soft(gq * .7) * 8.); sa *= 1. + (rp * .045 + (soft(gq * 17.) - .5) * .10) * cl;
        { vec2 c = floor(gq * 3.1), f = fract(gq * 3.1) - .5 - (vec2(speck(c + 3.), speck(c + 5.)) - .5) * .4; float k = speck(c + 8.), r = .07 + .16 * speck(c + 2.), e = length(f * vec2(1., 1.35)), on = step(.78, k) * cl; sa *= 1. - .3 * on * smoothstep(r * 1.6, r, length((f + vec2(.04, .07)) * vec2(1., 1.35))); sa = mix(sa, mix(vec3(.26,.34,.36), vec3(.78,.78,.68), speck(c + 11.)), on * smoothstep(r, r * .75, e)); }
        vec3 gr = mix(vec3(.030,.160,.105), vec3(.185,.400,.060), smoothstep(-10., -4.6, alt + (soft(gq * .5) - .5) * 4.)); gr *= .82 + .36 * soft(gq * vec2(8., 3.)) + .22 * (soft(gq * 2.) - .5);
        vec3 fl = mix(sa, gr, md); fl = mix(fl, vec3(.13,.19,.22) * (.7 + .6 * soft(gq * 2.4)), vColor.g * (1. - md * .6)); float lm = dot(fl, vec3(.3,.55,.15));
        fl = mix(mix(vec3(lm), vec3(.25,.26,.20), .45) * (.75 + .35 * soft(gq * .8)), fl, .28 + .72 * smoothstep(.05, .75, wk));
        diffuseColor.rgb = mix(diffuseColor.rgb, fl, smoothstep(-.5, -1.3, alt)); }`)
    if (k.reef) s.fragmentShader = s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
      { vec2 rq = townXZ(vAt); float wk = wakeOf(rq), fw = length(fwidth(vAt)), det = smoothstep(.09, .015, fw); vec3 b = diffuseColor.rgb;
      ${k.reef === 'stone' ? `vec3 gn = normalize(cross(dFdx(vAt), dFdy(vAt))); if (dot(gn, vAt - cameraPosition) > 0.) gn = -gn; float up = dot(gn, seaUp()); vec2 p = abs(up) > .7 ? vAt.xz : vec2(vAt.x + vAt.z, vAt.y);
        float lay = soft(vec2((vAt.x + vAt.z) * .16, vAt.y * 1.5 + soft(p * .5) * 1.6)), big = soft(p * .42 + 3.) * .65 + soft(p * 1.5) * .35; b *= .74 + .34 * lay + .3 * big;
        b = mix(b, b * vec3(.72,.95,1.12), smoothstep(.2, -.5, up)); float cr = abs(soft(p * .9 + 7.) * .7 + soft(p * 3.3) * .3 - .5); b *= 1. - det * .15 * smoothstep(.014, .002, cr); b *= 1. + det * ((soft(p * 7.) - .5) * .22 + (soft(p * 19.) - .5) * .15);
        float lid = smoothstep(.42, .70, up + (soft(vAt.xz * 1.1) - .5) * .55 + (soft(vAt.xz * 4.3) - .5) * .22); vec3 moss = mix(vec3(.05,.20,.09), vec3(.24,.44,.07), smoothstep(.35, .75, soft(vAt.xz * .5 + 5.) * .6 + soft(vAt.xz * vec2(7., 3.)) * .4)); b = mix(b, moss, lid * (.25 + .75 * wk));`
      : `b *= 1. + det * ((soft(vAt.xz * 9. + vAt.y * 6.) - .5) * .3 + (soft(vec2(vAt.x + vAt.z, vAt.y) * 31.) - .5) * .2);`}
      float lum = dot(b, vec3(.3, .55, .15)); diffuseColor.rgb = mix(mix(vec3(lum), vec3(.34,.36,.31), .4), b, .3 + .7 * smoothstep(.05, .75, wk)); }`)
    if (k.cloud) s.fragmentShader = s.fragmentShader.replace('#include <lights_fragment_end>', '').replace('#include <opaque_fragment>', `
      { vec3 cu = normalize(vAt + vec3(0., ${R.toFixed(1)}, 0.)), cn = normalize((vec4(normalize(vNormal), 0.) * viewMatrix).xyz); float high = dot(cn, cu), sun = 0.;
      #if NUM_DIR_LIGHTS > 0
        sun = dot(normalize(vNormal), directionalLights[0].direction);
      #endif
        float bil = soft(vAt.xz * .55 + vAt.y * .8) * .5 + soft(vec2(vAt.x - vAt.y, vAt.z + vAt.y) * 1.5) * .3 + soft(vec2(vAt.x + vAt.y, vAt.z) * 4.1) * .2; // knobs within knobs
        float tone = smoothstep(-.75, .8, high * .55 + sun * .55 + (bil - .5) * 1.5); vec3 low = diffuseColor.rgb * vec3(.60, .72, .84), mid = diffuseColor.rgb * vec3(.86, .92, .97);
        outgoingLight = mix(mix(low, mid, smoothstep(.0, .42, tone)), diffuseColor.rgb * vec3(1.03, 1.01, .97), smoothstep(.45, .72, tone)); outgoingLight *= .97 + .06 * smoothstep(.55, .6, bil); outgoingLight *= mix(vec3(1.), mix(vec3(.46,.33,.56), vec3(1.10,.66,.50), smoothstep(.15, .8, tone)), uDusk); }
      #include <opaque_fragment>`)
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
