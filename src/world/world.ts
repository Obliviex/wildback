// Puts the planet together, moves the camera, and turns minutes of focus into a cleaner bay.
import { makeTowns } from './towns.ts'
import { hourOf, lightAt, type Time } from './day.ts'
import { makeEvening } from './evening.ts'
import { makeLamps } from './lamps.ts'
import type { Feel } from '../talk.ts'
import { Color, ConeGeometry, DirectionalLight, Group, HemisphereLight, type InstancedMesh, DoubleSide, Mesh, type Object3D, MeshBasicMaterial, Matrix3, Matrix4, PCFShadowMap, RingGeometry, PerspectiveCamera, Quaternion, Raycaster, Scene, Vector2, Vector3, WebGLRenderer } from 'three'
import { makeBins } from './bins.ts'
import { makeTown } from './buildings.ts'
import { BABIES, livesHere, makeCreatures, RETURNS, type Species } from './creatures.ts'
import { UNDER } from '../wildlife.ts'
import { LEAF, makeClouds, PUFF_HIDES, makeEffects, PARTY } from './effects.ts'
import { brook, bed, clamp, coast, dirAt, fromWorld, height, mix, R, smooth, stand, toWorld, shore } from './globe.ts'
import { clearness, makeGround, mixPaints, makeSky } from './ground.ts'
import { clearLand, healAt, healed, lookFrom, material, setReach, standBehind, setGift, setHealed, showEverything, stepHeal, uniforms, untouched } from './heal.ts'
import { BINS, blocked, roadDistance, FACTORY, floorAt, OBSTACLES, GIFT, JUNK, PIERS, PLAZA, ROADS, nextPiece, PIECES, type Junk } from './layout.ts'
import { makeJunk, models } from './junk.ts'
import { makeLawn, paintGround, paintTall } from './lawn.ts'
import { plan } from './plan.ts'
import { frameOf, makeFraming, makePeek } from './framing.ts'
import { makeScreen, makeSight } from './sight.ts'
import { makeReef, SUNK } from './reef.ts'
import { makeStreets } from './street.ts'
import { makePlants, TREES } from './plants.ts'
import { makeWater } from './water.ts'
import { makeGarden, MOST, refuse, type Plant, type Planted } from './garden.ts'
import { makeHand } from './hand.ts'
import { makeJoy } from './joy.ts'
import { detailAll, detail, forget, plainer, sortByDistance, sparser } from './detail.ts'
import { makeParty } from './party.ts'
import { makeRides, type Ride } from './rides.ts'
import { makeAvatar } from './avatar.ts'
import { makeHome, pickHome, type Thing } from './home.ts'
import { makeLook, type Tier } from './look.ts'
import { drip, poolAt, POOL } from './puddles.ts'
import { makeMotes, type Stuff } from './motes.ts'
import { makeLoose } from './loose.ts'
import { makeTraffic } from './traffic.ts'
import { makeMirror } from './mirror.ts'
import { makeSpray } from './spray.ts'
import { makeShells, SHELLS } from './shells.ts'
import { BOARDS, LADDER } from './pier.ts'
import { newMaps, setCleared } from './walk.ts'
import { LENS, makeShift, makeVisitor, type Target } from './visitor.ts'

export type Someone = ReturnType<typeof makeCreatures>['people']['everyone'][number]
/** What you can do with seeds: plant something, or feed the animals. */
export type Tool = Plant | 'treat'
/** A spot you could put it, or why you can't. */
export type Sown = { what: Tool; x: number; z: number; why: string }
export type Mode = 'idle' | 'focus' | 'paused' | 'break'
type Events = {
  popped(j: Junk, count: number): void
  returned(name: string): void
  /** The young of an animal are born. */
  born?(name: string): void
  /** A festival rocket bursts, this far away. You walk into the festival. */
  banged?(far: number): void; joined?(): void
  /** On foot: you say hello to a young one. */
  cuddled?(): void
  touched(what: Species | 'person' | 'junk' | 'ground' | 'ball', hard?: number): void
  placed(place: { x: number; z: number }): void
  /** On foot: what is within reach and where it is on screen, or null for nothing. */
  aim?(t: Target | null, x: number, y: number): void
  /** On foot: you stopped somebody for a word. */
  met?(w: Someone): void
  /** On foot: you picked up a bit of litter, and it landed in the sack. */
  picked?(id: number, name: string): void
  /** On foot: the sack is too full for another bit, or was just emptied into a trash can. */
  full?(): void; emptied?(): void
  /** On foot: a trash can opens, something lands in it, or it falls shut. */
  can?(what: 'open' | 'drop' | 'shut'): void
  stepped?(): void; jumped?(): void
  /** On foot: something to do with water. `woke` is a patch of sea floor that got its colours back. */
  wet?(what: 'in' | 'out' | 'under' | 'up' | 'stroke' | 'gasp' | 'breathe' | 'woke' | 'vent' | 'seabed' | 'seal'): void
  /** Time slows down for a moment, from 0 to 1. */
  slow?(k: number): void
  /** Something was knocked over or rolled into a wall. */
  knock?(hard: number, kind: 'barrel' | 'crate' | 'ball'): void
  /** On foot: you get on or off something to ride, ring its bell, bump into something, or sail up to the lighthouse. */
  rode?(what: Ride['kind'], how: 'on' | 'off' | 'bell' | 'bump' | 'light', hard?: number): void
  /** On foot: you pick a shell up off the beach. */
  shell?(id: number, kind: number): void
  /** On foot: something to do with your own house: go in, look in the mailbox, or change something in the room. */
  house?(what: Thing | 'in' | 'mail', i: number): void
  /** Something was held out over a spot on the ground, and let go. */
  sowed?(what: Tool, at: { x: number; z: number }): void
  /** The camera is up and the shutter was pressed. */
  shoot?(): void
}

/** `page` is for the website: the world sits behind a scrolling page, so it leaves scrolling and zooming alone. */
/** Where the evening sun stands: ahead of you and off to one side as you look at the city from home, so it glitters on the water and lights the edges of things. */
function sunSide() {
  const look = { bay: 0.32, lake: 0.32, river: 0.62, island: 0.32, valley: 0.16, hill: 0.4, woods: 0.5, oasis: 0.42 }[plan.kind] * plan.side
  return look + SUN_SIDE * (plan.side > 0 ? 1 : -1)
}
const SUN_SIDE = 1.25
export function createWorld(canvas: HTMLCanvasElement, on: Events, still: () => boolean, page = false) {
  const renderer = new WebGLRenderer({ canvas, antialias: false, powerPreference: 'low-power' })
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = PCFShadowMap
  renderer.shadowMap.autoUpdate = false
  const small = matchMedia('(pointer: coarse)').matches // phones get fewer, cheaper effects
  const scene = new Scene(), camera = new PerspectiveCamera(44, 1, 1, 6000), look_ = makeLook(renderer, small ? 2 : 4), mirror = makeMirror(renderer)
  renderer.info.autoReset = false
  // the sun stands low, a little to one side of where you look from home; seen from space it is higher, or half the planet would be dark
  const highSun = new Vector3(-0.42, 0.66, 0.66).normalize(), side = sunSide(), round = plan.side > 0 ? 1 : -1
  // the website always shows late afternoon
  let timeOfDay: Time = page ? 'sunset' : 'day', hour = hourOf(timeOfDay, Date.now()), light = lightAt(hour, side, round), sunDir = light.dir.clone(); uniforms.uSunDir.value.copy(sunDir)
  const eve = makeEvening(renderer, plan.city, small); eve.now(light.sky)
  const castAt = sunDir.clone()
  const sun = new DirectionalLight('#fff', 3), sky = new HemisphereLight('#f4f5f2', '#d8d0ca', 1)
  sun.castShadow = true
  sun.shadow.mapSize.set(2048, 2048)
  sun.shadow.bias = -0.0006
  sun.shadow.normalBias = 0.06
  // a second map of shadows, coarser but wide enough for the whole town; its light is never used
  const far = new DirectionalLight('#000', 1)
  far.castShadow = true; far.shadow.mapSize.set(small ? 1024 : 2048, small ? 1024 : 2048); far.shadow.bias = -0.0012; far.shadow.normalBias = 0.22; far.shadow.radius = 1.6; far.shadow.autoUpdate = false
  Object.assign(far.shadow.camera, { left: -112, right: 112, top: 96, bottom: -96, near: 20, far: 420 }); far.position.copy(sunDir).multiplyScalar(200).add({ x: 0, y: 0, z: -8 }); far.target.position.set(0, 0, -8)
  scene.add(sun, sun.target, far, far.target, sky)

  const T0 = performance.now(), took = (n: string) => { if (import.meta.env.DEV) (globalThis as { took?: string[] }).took = [...((globalThis as { took?: string[] }).took ?? []), `${n} ${Math.round(performance.now() - T0)}`] }
  clearLand(); forget(); newMaps(); mixPaints()
  const lawn = makeLawn()
  const town = makeTown(); took('town')
  const streets = makeStreets(); took('streets')
  const plants = makePlants(); took('plants')
  paintGround(); took('paint')
  const junk = makeJunk(), reef = makeReef(junk.loose.kinds); took('reef')
  const water = makeWater([town.group, streets.group], town.derrick), air = makeSky(), life = makeCreatures(), fx = makeEffects(), clouds = makeClouds(), cities = makeTowns()
  took('rest'); paintTall(); took('tall')
  const spray = makeSpray(), lamps = makeLamps()
  life.onSplash((x, z, big) => spray.splash(x, z, big))
  const joy = makeJoy(), garden = makeGarden(plants.userData.garden)
  const sight = makeSight([town.group]), cover = makeScreen(sight.roof, sight.landAt); standBehind(cover); took('sight')
  water.sun.copy(sunDir)
  scene.add(reef.group, air.sky, makeGround(), water.group, cities.group, town.group, streets.group, plants, lawn, junk.group, junk.all, junk.litter, life.group, clouds.group, fx.group, joy.group, air.air, garden.group, spray.mesh, lamps.group)
  /** What can't be seen from under water, so it isn't drawn then. */
  const dry = [lamps.group, plants, streets.group, clouds.group, cities.group, junk.litter, garden.group, air.air, water.group, life.people.group]
  for (const g of [junk.group, junk.all, junk.litter, life.group]) detailAll(g)
  for (const m of [...plants.children] as InstancedMesh[]) if (m.userData.blades) detail(m, sparser(m.geometry, 3, 1.75), m.userData.blades, true); else if (m.userData.crown) detail(m, plainer(m.geometry, 0.14), 9)
  took('detail')

  const giftPiece = new Mesh(models[0].build(), material({ clean: true }))
  giftPiece.castShadow = true
  giftPiece.visible = false
  scene.add(giftPiece)
  let frames = 0, film = false, giftTime = -1

  let cleared = new Set<number>(), work = { x: 6, z: 4 }, current: Junk | undefined, minute = 0, mode: Mode = 'idle'
  setCleared(cleared)
  let clear = 0, slow = 1, time = 0, compare: number | null = null, lastTouch = -99, clock = 0
  const STEP = PIECES / 6
  const reached = [0, 0, 0, 0, 0, 0] // each sixth of the job, easing from 0 to 1
  const outward = [...JUNK].sort((a, b) => Math.hypot(a.x - GIFT.x, a.z - GIFT.z) - Math.hypot(b.x - GIFT.x, b.z - GIFT.z))
  const popping: { j: Junk; t: number; done: boolean }[] = []
  const chimneys = town.stacks.map((_, i) => { const x = FACTORY.x - 4.5 + i * 4.5, z = FACTORY.z - 6 + (i % 2); return { x, z, h: height(x, z) } })
  const afloat = new Matrix4(), unit = new Vector3()

  // ---- Camera ----
  const HOME = { x: 2, z: plan.city ? coast(2) - 17.3 : 0, yaw: 0.32 * plan.side, pitch: 0.125, dist: 47 }
  if (plan.kind !== 'bay') Object.assign(HOME, { // where each kind of place looks its best from
    lake: { x: plan.pool.x, z: coast(plan.pool.x) - 15, dist: 62, pitch: 0.17 }, river: { x: PLAZA.x - 6, z: coast(PLAZA.x) + 6, yaw: 0.62 * plan.side, dist: 58, pitch: 0.2 }, island: { x: PLAZA.x, z: coast(PLAZA.x) - 24, dist: 76, pitch: 0.16 },
    valley: { x: PLAZA.x - plan.side * 10, z: PLAZA.z - 8, yaw: 0.16 * plan.side, dist: 58, pitch: 0.24 }, hill: { x: plan.crest.x, z: plan.crest.z + 16, yaw: 0.4 * plan.side, dist: 70, pitch: 0.13 }, woods: { x: PLAZA.x, z: PLAZA.z, yaw: 0.5 * plan.side, dist: 48, pitch: 0.34 }, oasis: { x: plan.pool.x, z: plan.pool.z - plan.pool.b - 4, yaw: 0.42 * plan.side, dist: 54, pitch: 0.2 }, bay: {},
  }[plan.kind])
  const SPACE = { x: 0, z: 0, yaw: 0.7, pitch: 1.12, dist: 2150 }
  const cam = { ...SPACE }, goal = { ...SPACE }, spin = { yaw: 0, pitch: 0 }
  const ease = { rise: 0, reach: 1 } // how far the camera has moved aside to see past the buildings
  let pace = 1.6, roam = 0
  const T = new Vector3(), N = new Vector3(), E = new Vector3(), S = new Vector3(), off = new Vector3(), look = new Vector3(), centre = new Vector3(0, -R, 0), q = new Quaternion()
  const go = (to: Partial<typeof HOME>, speed = 1.6) => {
    if (visit.on) return // on foot, you decide where to look
    Object.assign(goal, to)
    while (goal.yaw - cam.yaw > Math.PI) goal.yaw -= Math.PI * 2
    while (goal.yaw - cam.yaw < -Math.PI) goal.yaw += Math.PI * 2
    pace = speed
    if (still()) Object.assign(cam, goal)
  }
  let wide = 44
  function placeCamera() {
    dirAt(cam.x, cam.z, N)
    toWorld(cam.x, cam.z, Math.max(0, height(cam.x, cam.z)) + 1.1, T)
    q.setFromUnitVectors(look.set(0, 1, 0), N)
    E.set(1, 0, 0).applyQuaternion(q); S.set(0, 0, 1).applyQuaternion(q)
    const pitch = Math.min(1.5, cam.pitch + ease.rise), c = Math.cos(pitch)
    let dist = cam.dist * ease.reach
    off.copy(E).multiplyScalar(Math.sin(cam.yaw) * c).addScaledVector(S, Math.cos(cam.yaw) * c).addScaledVector(N, Math.sin(pitch))
    camera.position.copy(T).addScaledVector(off, dist)
    // whatever happens, never inside a wall: come closer until there is air around the camera
    if (dist < 160 && !film) for (let i = 0; i < 40; i++) {
      const [x, z] = fromWorld(camera.position), up = look.copy(camera.position).sub(centre).length() - R - Math.max(0, height(x, z))
      if (!sight.solid(x, z, up, 0.45)) break
      if (dist < 3) { camera.position.addScaledVector(N, 0.7); continue }
      dist *= 0.93; camera.position.copy(T).addScaledVector(off, dist)
    }
    const [cx, cz] = fromWorld(camera.position), low = Math.max(0, height(cx, cz)) + 1.5, alt = look.copy(camera.position).sub(centre).length() - R
    if (alt < low) camera.position.addScaledVector(look.normalize(), low - alt)
    const far = smooth(190, 1240, cam.dist)
    look.copy(T).lerp(centre, far)
    camera.up.copy(N)
    camera.lookAt(look)
    camera.near = clamp(cam.dist * 0.03, 0.3, 40); camera.fov = wide
    if (visit.on) { visit.pose(camera.position, camera.quaternion); camera.fov = visit.lens.zoom === 1 ? LENS : (Math.atan(Math.tan((LENS * Math.PI) / 360) / visit.lens.zoom) * 360) / Math.PI; camera.near = 0.06; if (drama >= 0) { const k = (1 - tempo()) / 0.7; camera.fov *= 1 - 0.24 * k; if (!visit.ride || visit.ride.kind === 'bike') camera.position.addScaledVector(off.copy(camera.position).sub(centre).normalize(), -0.22 * k) } } // closer, and a little lower
    if (shift.moving) { camera.near = 0.06; shift.blend() }
    // leave room for the panel along the bottom
    const w = canvas.clientWidth || 1, h = canvas.clientHeight || 1
    const onFoot = visit.on && !shift.moving
    camera.setViewOffset(w, h, onFoot ? 0 : -w * aside, onFoot ? 0 : h * lift, w, h)
    camera.updateProjectionMatrix()
    cities.from(camera.position.distanceTo(centre) - R)
    lookFrom(camera, cam.dist); streets.near(camera.position)
    { const p = camera.projectionMatrix.elements; camera.updateMatrixWorld(); uniforms.uWay.value.set(1 / p[0], 0, p[8] / p[0], 0, 1 / p[5], p[9] / p[5], 0, 0, -1).premultiply(turnOnly.setFromMatrix4(camera.matrixWorld)) }
    const space = smooth(230, 1240, camera.position.distanceTo(centre) - R)
    air.u.uSpace.value = space
    return space
  }
  const turnOnly = new Matrix3()
  let lift = 0.08, liftGoal = 0.08, aside = 0, asideGoal = 0

  // ---- What the world looks like at a given amount of healing ----
  const goldHaze = new Color('#ecd3a0'), dirtyHaze = new Color('#8d6c4e'), cleanHaze = new Color('#a3a6bd'), sunHaze = new Color('#f0bd8c'), evening = new Color('#a9655f'), ember = new Color('#ff9455'), violet = new Color('#9d95cc'), plum = new Color('#8a6a78'), dirtySun = new Color('#ffcf94'), cleanSun = new Color('#ffbd7c'), noonSun = new Color('#fff3dc'), redSun = new Color('#ff7f45'), moonSun = new Color('#9fbcff'), noonHaze = new Color('#bcd6e2'), nightHaze = new Color('#141d36'), sunTone = new Color(), hazeTone = new Color(), nightTop = new Color(0.20, 0.32, 0.78), noonShade = new Color(0.30, 0.50, 0.78), blue = new Color('#5b8fc4'), above = new Color(), glowing = new Color(), duskTop = new Color(0.24, 0.13, 0.27), duskLow = new Color(0.92, 0.42, 0.24)
  const count = () => cleared.size
  function paint(c: number, m: number[], space: number) {
    const plain = timeOfDay === 'plain', gold = plain ? 0 : light.gold, night = light.night * (1 - space)
    uniforms.uGold.value = gold; uniforms.uNight.value = night; uniforms.uEve.value = plain ? 0 : 1; uniforms.uSkyLit.value = plain || inside || uniforms.uUnder.value ? 0 : smooth(0.45, 0.95, c) * (1 - night) * (1 - space); uniforms.uRed.value = light.red; uniforms.uMoon.value = light.moon ? 1 : 0; uniforms.uLamp.value = light.lamps * (1 - space); uniforms.uWet.value = plain ? 0 : light.wet * smooth(0.5, 0.9, c) * (1 - space)
    sunTone.copy(noonSun).lerp(cleanSun, gold).lerp(redSun, light.red * 0.75); hazeTone.copy(noonHaze).lerp(cleanHaze, gold)
    uniforms.uHaze.value.copy(dirtyHaze).lerp(goldHaze, clamp(c * 2)).lerp(hazeTone, clamp(c * 2 - 1)).lerp(blue, space * 0.5)
    uniforms.uHazeAmount.value = mix(mix(0.0074, 0.0040, c) / (1 + Math.max(0, cam.dist - 55) / 75), 0.00005, Math.sqrt(space)) // it thins out as you rise above it
    sun.color.copy(dirtySun).lerp(sunTone, c)
    sun.intensity = mix(mix(2, mix(3.0, 4.1, gold), c) * (plain ? 0.85 : light.bright), 3.5, space)
    sky.intensity = mix(0.95, mix(mix(1.0, 0.80, gold), 1.02, space), c)
    if (uniforms.uUnder.value) { sky.intensity = 1.62; sky.color.set('#d6fbff'); sky.groundColor.set('#7fb9b0'); sun.intensity = 3.1; sun.color.set('#fff6d8') } else { sky.color.set('#f4f5f2'); sky.groundColor.set('#d8d0ca') }
    uniforms.uClear.value = c
    uniforms.uRich.value = plain ? 0 : smooth(0.4, 1, c) * (1 - space) * mix(0.72, 1, gold)
    uniforms.uHazeSun.value.copy(uniforms.uHaze.value).lerp(sunHaze, smooth(0.3, 1, c) * (1 - space) * gold)
    sunDir.copy(plain ? highSun : light.dir).lerp(highSun, smooth(0.02, 0.5, space)).normalize(); uniforms.uSunDir.value.copy(sunDir)
    const k = fest.dusk * (uniforms.uUnder.value ? 0.4 : 1) * (1 - night * 0.85)
    uniforms.uDusk.value = smooth(0, 1, k)
    if (!uniforms.uUnder.value) { // the sky lights the shade: its own colour from above, and what the horizon gives back from below
      const e = smooth(0, 1, k), tint = (top: Color, to: Color, much: number) => { const l = top.r * 0.3 + top.g * 0.55 + top.b * 0.15; to.lerp(glowing.copy(top).multiplyScalar(0.92 / Math.max(l, 0.05)), much) }
      noonShade.setRGB(mix(0.34, 0.38, gold), mix(0.50, 0.42, gold), mix(0.72, 0.72, gold)).lerp(nightTop, night)
      tint(above.setRGB(0.30, 0.23, 0.18).lerp(noonShade, c).lerp(duskTop, e), sky.color, mix(0.17, 0.5, c)); tint(above.setRGB(mix(0.44, 0.70, c), mix(0.30, 0.80, c), mix(0.19, 0.74, c)).lerp(duskLow, e), sky.groundColor, 0.14)
    }
    if (night) { // the night is blue and never so dark that you can't see where you are going
      uniforms.uHaze.value.lerp(nightHaze, night * mix(0.7, 1, c)); uniforms.uHazeSun.value.lerp(nightHaze, night)
      if (light.moon && !uniforms.uUnder.value) { sun.color.lerp(moonSun, mix(0.5, 1, c)); sun.intensity = mix(1.05 * light.bright, sun.intensity, space) }
      sky.intensity *= 1 - night * 0.52; if (uniforms.uUnder.value) sun.intensity *= 1 - night * 0.55
    }
    if (k) { uniforms.uHaze.value.lerp(evening, k * 0.8 * (1 - space)); sun.color.lerp(ember, k * 0.75); sun.intensity *= 1 - k * 0.5; sky.color.lerp(violet, k); sky.groundColor.lerp(plum, k); sky.intensity *= 1 - k * 0.12 }
    water.flow.value = m[0]
    const wind = m[2], back = (v: number) => (v <= 0 ? 0.0001 : 1 + 2.5 * (v - 1) ** 3 + 1.5 * (v - 1) ** 2)
    town.stacks.forEach((s) => s.scale.set(1, Math.max(0.0001, 1 - smooth(0, 0.5, wind)), 1))
    town.turbines.forEach((t, i) => t.mast.scale.setScalar(t.size * back(clamp(wind * 1.6 - 0.4 - i * 0.06))))
    town.derrick.scale.setScalar(Math.max(0.0001, 1 - m[4]))
    clouds.step(time, c, chimneys, 1 - smooth(0, 0.4, wind), camera.position)
  }

  function pop(j: Junk) {
    if (still()) {
      junk.pose(j.id, 0, 0, 0)
      setHealed(cleared)
      on.popped(j, count())
    } else popping.push({ j, t: 0, done: false })
  }
  const at = new Vector3()
  function step(dt: number) {
    clock += dt
    slow += ((mode === 'paused' ? 0.12 : 1) - slow) * Math.min(1, dt * 4)
    const d = dt * slow
    time += d
    uniforms.uTime.value = time
    uniforms.uWind.value = still() ? 0.25 : 1
    clear += (clearness(count() / PIECES) - clear) * Math.min(1, dt * 0.8)
    for (let i = 0; i < 6; i++) reached[i] = clamp(reached[i] + (count() >= (i + 1) * STEP ? dt : -dt) * (still() ? 99 : 0.45))
    stepHeal(dt * (still() ? 20 : 1))

    // the piece being worked on eases off the ground over its minute
    if (current && !popping.some((p) => p.j === current)) {
      const f = mode === 'focus' || mode === 'paused' ? minute : 0
      junk.pose(current.id, f ? smooth(0, 1, f) * 1.5 + (still() ? 0 : Math.sin(time * 1.6) * 0.07 * f) : 0, still() ? 0 : f * 1.4)
    }
    for (const p of popping) {
      p.t += dt
      const t = p.t, j = p.j
      // down it comes with a thump, a cloud covers it, and the cloud opens on clean ground
      if (t < 0.12) { const k = t / 0.12; junk.pose(j.id, 1.5 - k * k * 1.4, 1.4, 1 + k * 0.1, 1 - k * k * 0.25) }
      else if (t < 0.12 + PUFF_HIDES) junk.pose(j.id, 0.1, 1.4, 1.1, 0.75)
      else junk.pose(j.id, 0, 0, 0)
      if (t > 0.12 && !p.done) {
        p.done = true
        setHealed(cleared)
        if (!still()) {
          fx.puff(j.x, j.z, j.kind === 3 ? 3.4 : 2.1, 0.55)
          fx.burst(toWorld(j.x, j.z, j.h + 1, at), 9, 4, LEAF, 0.34)
          joy.heart(toWorld(j.x, j.z, j.h + 2, at), 0.95)
        }
        on.popped(j, count())
      }
    }
    while (popping[0]?.t > 1) popping.shift()
    if (giftTime >= 0) { // the film's one piece: a slow rise, a breath, and away
      giftTime += dt
      const t = giftTime, h = height(GIFT.x, GIFT.z), size = t < 2.2 ? 1 : Math.max(0.001, 1 - ((t - 2.2) / 0.6) ** 2)
      giftPiece.visible = t < 2.8
      stand(GIFT.x, GIFT.z, h + smooth(0, 2.2, t) * 1.7 + Math.max(0, t - 2.2) * 6, t * 0.5 + Math.max(0, t - 2.2) * 8, size).decompose(giftPiece.position, giftPiece.quaternion, giftPiece.scale)
      if (t > 2.3 && t - dt <= 2.3) {
        setGift(true); setHealed(cleared)
        if (!still()) { fx.burst(toWorld(GIFT.x, GIFT.z, h + 2, at), 60, 8, LEAF, 0.4); fx.ring(GIFT.x, GIFT.z, 13, 2) }
      }
      if (t > 3) giftTime = -1
    }

    if (uniforms.uPulseSize.value > 0) { uniforms.uPulse.value.z += dt * 34; if (uniforms.uPulse.value.z > 150) uniforms.uPulseSize.value = 0 }
    town.turbines.forEach((t, i) => { t.rotor.rotation.z -= d * (1.1 + i * 0.13) * (still() ? 0.15 : 1) })
    town.wheels.forEach((w) => { w.m.rotation.z -= d * w.speed * (still() ? 0.2 : 1) * smooth(0.1, 0.6, clear) })
    traffic?.step(still() ? dt * 0.4 : dt, time, camera.position)
    town.boats.forEach((b, i) => { stand(b.x, b.z, Math.sin(time * 1.1 + i * 2) * 0.14 - 0.05, b.turn, 1, 1, 1, afloat).decompose(b.m.position, b.m.quaternion, unit); b.m.rotateZ(Math.sin(time * 0.9 + i) * 0.06); b.m.rotateX(Math.sin(time * 0.7 + i * 3) * 0.04); if (b.fine) b.fine.visible = camera.position.distanceToSquared(b.m.position) < (50 * uniforms.uReach.value) ** 2 })
    hour = hourOf(timeOfDay, Date.now()); light = lightAt(hour, side, round)
    lamps.step(light.lamps, time, still()); wade(); barge(Math.min(dt, 0.05)); drift(dt)
    life.step(still() ? d * 0.4 : d, count(), uniforms.uPointer.value.y > -900 ? { x: uniforms.uPointer.value.x, z: uniforms.uPointer.value.z } : null, camera, visit.on ? { x: visit.me.x, z: visit.me.z, noise: visit.noise, deep: visit.swim.on ? visit.swim.y : undefined } : null)
    joy.step(dt, camera.position); garden.step(dt)
    fest.step(dt, time, still(), camera.position, (far) => on.banged?.(far))
    if (fest.on && visit.on && !inside && !joined && Math.hypot(visit.me.x - PLAZA.x, visit.me.z - PLAZA.z) < 8.5) { joined = true; on.joined?.() }
    spray.step(dt, camera.position, still())
    { const b = rides.all.find((r) => r.kind === 'boat'); if (b) water.boat.set(b.x, b.z, b.turn, clamp(b.speed / 5)) }
    if (visit.on && visit.swim.on) water.you.set(visit.me.x, visit.me.z, clamp(Math.hypot(visit.swim.vx, visit.swim.vz) / 2.4) * 0.75 + 0.25, visit.swim.y > -1 ? 1 : 0); else water.you.w = 0
    fx.step(dt, (hard) => on.touched('ball', hard))

    shift.step(dt)
    uniforms.uLens.value += ((visit.on ? 0.85 : 1) - uniforms.uLens.value) * Math.min(1, dt * 3)
    rides.step(dt, visit.on ? visit.ride : null, visit.on && !visit.seen && !visit.lens.up, camera.position.lengthSq() ? { x: cam.x, z: cam.z } : HOME, still())
    if (visit.ride?.kind === 'boat' && !lit && rides.light < 15) { lit = true; on.rode?.('boat', 'light') }
    hand.group.visible = visit.on && !shift.moving && !visit.lens.up && !visit.seen && !visit.ride && !inside
    if (visit.on) self(dt); else avatar.group.visible = false
    if (visit.on) {
      visit.step(dt); point(clock)
      hand.step(dt, { pace: visit.pace.now, stride: visit.pace.stride, aim: reachable?.kind === 'bit' ? 1 : 0, swim: visit.swim.on, under: visit.under, arms: visit.swim.arms, push: visit.swim.push }); pour(dt); dive(dt)
      // the view from above waits right behind you, for when you step out again
      Object.assign(cam, { x: visit.me.x, z: visit.me.z, yaw: visit.me.yaw, pitch: 0.24, dist: 15 }); Object.assign(goal, cam)
      spin.yaw = spin.pitch = roam = 0; lastTouch = clock
    }
    if (!dragging && !film) { goal.yaw += spin.yaw; goal.pitch += spin.pitch; cam.yaw += spin.yaw; cam.pitch += spin.pitch }
    const drag = Math.exp(-dt * 4)
    spin.yaw *= drag; spin.pitch *= drag
    roam += ((clock - lastTouch > 12 && !still() ? 1 : 0) - roam) * Math.min(1, dt * 0.5)
    if (compare === null && !film) goal.yaw += dt * roam * (cam.dist > 900 ? 0.06 : Math.cos(clock * 0.06) * (mode === 'focus' ? 0.012 : 0.02)) * slow // a slow drift, never round behind the hills
    goal.pitch = clamp(goal.pitch, 0.07, 1.5); goal.dist = clamp(goal.dist, 6, 2350)
    const k = 1 - Math.exp(-dt * pace)
    for (const key of ['x', 'z', 'yaw', 'pitch'] as const) cam[key] += (goal[key] - cam[key]) * k
    cam.dist *= (goal.dist / cam.dist) ** k
    // rise over a roof, or step in front of it, when a building comes between; settle back gently afterwards
    const way = film || visit.on || cam.dist > 160 ? { rise: 0, reach: 1 } : sight.open(cam.x, cam.z, cam.yaw, cam.pitch, cam.dist)
    ease.rise += (way.rise - ease.rise) * (1 - Math.exp(-dt * (way.rise > ease.rise ? 7 : 1.6)))
    ease.reach += (way.reach - ease.reach) * (1 - Math.exp(-dt * (way.reach < ease.reach ? 7 : 1.6)))
    if (still()) Object.assign(ease, way)
    lift += (liftGoal - lift) * Math.min(1, dt * 2.5); aside += (asideGoal - aside) * Math.min(1, dt * 2.5)
  }

  const shade = new Vector3()
  let sharp = 1.6, shaded = 0
  let fancy = true, tier: Tier = small ? 1 : 2, shadedFar = 0
  const lastEye = new Vector3(), anchor = new Vector3()
  const draw = () => { if (inside) { renderer.render(house.scene, camera); return } sortByDistance(camera, visit.on ? visit.lens.zoom : 1); renderer.render(scene, camera) }
  /** Turns what was drawn into the finished picture. `dt` is 0 for a still one. */
  const develop = (space: number, dt: number) => {
    const r = visit.on && visit.seen ? visit.ride : null, moved = lastEye.distanceTo(camera.position); lastEye.copy(camera.position)
    const keep = visit.on && visit.seen && !inside ? (r ? toWorld(r.x, r.z, r.kind === 'boat' ? 1.6 : height(r.x, r.z) + 0.8, anchor) : toWorld(visit.me.x, visit.me.z, visit.swim.on ? visit.swim.y : visit.me.up + 0.9, anchor)) : null
    look_.finish({ camera, sun, wide: far, space, inside, under: reef.group.visible && !inside, dt: still() || film || visit.lens.up ? 0 : dt, keep, size: r?.kind === 'boat' ? 3.6 : 1.35, cut: moved > 3 + cam.dist * 0.15 })
  }
  function render(dt = 0) {
    renderer.info.reset()
    const space = placeCamera(), reachOut = visit.on ? Math.min(50, (visit.lens.zoom - 1) * 9) : 0, ahead = visit.on ? 20 + reachOut : Math.min(22, cam.dist * 0.42), way = visit.on ? -1 : 1
    uniforms.uLawn.value.set(cam.x + Math.sin(cam.yaw) * ahead * way, cam.z + Math.cos(cam.yaw) * ahead * way, 32, smooth(92, 60, cam.dist))
    const under = shift.moving ? Math.hypot(camera.position.x, camera.position.y + R, camera.position.z) < R : visit.under // on the way up you are still in it for a moment
    if (reef.group.visible !== under) { reef.show(under); for (const g of dry) g.visible = !under }
    lawn.visible = cam.dist < 92 && compare === null && !under
    // on foot the shadows are drawn finer, over the stretch you are looking at
    const size = visit.on ? 26 : clamp(cam.dist * 1.15, 20, 88)
    if (visit.on) toWorld(cam.x - Math.sin(cam.yaw) * (17 + reachOut), cam.z - Math.cos(cam.yaw) * (17 + reachOut), under ? bed(cam.x, cam.z) : height(cam.x, cam.z), shade); else shade.copy(T)
    sun.target.position.copy(shade)
    sun.position.copy(shade).addScaledVector(sunDir, 150)
    const sc = sun.shadow.camera
    if (Math.abs(sc.right - size) > 0.5) { sc.left = sc.bottom = -size; sc.right = sc.top = size; sc.near = 20; sc.far = 300; sc.updateProjectionMatrix() }
    const now = performance.now()
    if (timeOfDay !== 'plain' && !inside) eve.step(light.sky, dt)
    if (castAt.angleTo(sunDir) > 0.012) { castAt.copy(sunDir); far.position.copy(sunDir).multiplyScalar(200).add({ x: 0, y: 0, z: -8 }); water.sun.copy(sunDir); shadedFar = 0 }
    renderer.shadowMap.needsUpdate = film || now - shaded > (sharp > 1.1 ? 42 : 90)
    if (renderer.shadowMap.needsUpdate) { shaded = now; if (now - shadedFar > (tier > 1 ? 420 : 1500) || !far.shadow.map) { shadedFar = now; far.shadow.needsUpdate = true } }
    look_.tier = tier; uniforms.uFine.value = tier > 0 ? 1 : 0; look_.size()
    if (compare === null) {
      paint(clear, reached, space)
      const due = renderer.shadowMap.needsUpdate, seas = tier > 1 && !inside && !under && space < 0.02 && mirror.worth()
      uniforms.uMirrorOn.value = seas ? 1 : 0
      // puddles only show the street upside down when you stand in it; from above they show the sky
      const ground = visit.on ? height(visit.me.x, visit.me.z) : 0, pools = tier > 0 && !inside && !under && visit.on && !visit.swim.on && visit.ride?.kind !== 'boat' && uniforms.uWet.value > 0.05 && ground > 0.9 && poolsAhead()
      uniforms.uPuddleOn.value = 0
      if (pools) { renderer.shadowMap.needsUpdate = false; mirror.draw(scene, camera, look_.main.width, look_.main.height, ground + 0.02); renderer.shadowMap.needsUpdate = due; uniforms.uMirrorAt.value = ground; uniforms.uPuddleOn.value = 1 }
      if (seas) { renderer.shadowMap.needsUpdate = false; mirror.draw(scene, camera, look_.main.width, look_.main.height); renderer.shadowMap.needsUpdate = due }
      renderer.setRenderTarget(look_.main); draw(); renderer.setRenderTarget(null); develop(space, dt); return
    }
    uniforms.uMirrorOn.value = 0
    // two halves of the same view: how it was, and how it is
    const w = canvas.clientWidth, x = Math.round(w * compare), none = [0, 0, 0, 0, 0, 0]
    const before = (yes: boolean) => {
      uniforms.uHeal.value = yes ? untouched : healed
      junk.all.visible = yes; junk.group.visible = !yes
      life.flocks.forEach((f) => { f.mesh.visible = !yes })
      paint(yes ? 0 : clear, yes ? none : reached, space)
    }
    const { main } = look_, cut = Math.round(main.width * x / w)
    main.scissorTest = true; renderer.shadowMap.autoUpdate = far.shadow.autoUpdate = true
    if (x > 0) { before(true); main.scissor.set(0, 0, cut, main.height); renderer.setRenderTarget(main); draw() }
    before(false)
    if (x < w) { main.scissor.set(cut, 0, main.width - cut, main.height); renderer.setRenderTarget(main); draw() }
    main.scissorTest = false; main.scissor.set(0, 0, main.width, main.height); renderer.setRenderTarget(null)
    renderer.shadowMap.autoUpdate = far.shadow.autoUpdate = false
    develop(space, 0)
  }

  // when the Mac is busy the picture softens a little instead of stuttering, and sharpens again later
  let slowness = 0, judged = 0
  // An even rhythm matters more than the last bit of sharpness: as soon as one picture in fifteen comes late, the picture gets a little softer.
  let raised = -99, patience = 20
  function judge(gap: number, wanted: number) {
    slowness += (clamp(gap / wanted, 0, 4) - slowness) * 0.03
    if (clock - judged < 1.5) return
    // first a softer picture, then fewer effects, then softer still
    const most: Tier = !fancy ? 0 : small ? 1 : 2
    if (slowness > 1.07 && (sharp > 0.9 || tier > 0)) {
      if (clock - raised < 15) patience = Math.min(600, patience * 3) // that was too much, so don't try it again for a while
      if (tier > 0 && sharp <= (tier > 1 ? 1.25 : 1.05)) tier = (tier - 1) as Tier; else sharp = Math.max(0.9, sharp - (slowness > 1.6 ? 0.35 : slowness > 1.25 ? 0.2 : 0.1))
      judged = clock; slowness = 1; resize()
    } else if (slowness < 1.02 && clock - judged > patience && (sharp < 1.6 || tier < most)) {
      if (tier < most && sharp >= 1.2) tier = (tier + 1) as Tier; else sharp = Math.min(1.6, sharp + 0.1)
      judged = raised = clock; slowness = 1; resize()
    }
  }
  function resize() {
    const w = canvas.clientWidth, h = canvas.clientHeight
    if (!w || !h) return
    renderer.setPixelRatio(Math.min(devicePixelRatio, sharp))
    renderer.setSize(w, h, false)
    camera.aspect = w / h
    wide = w < h ? 58 : 44
  }
  const watch = new ResizeObserver(() => { resize(); if (!document.hidden) render() })
  watch.observe(canvas)
  resize()

  /** How long each of the last pictures took, to find the slowest one in a hundred. */
  const gaps = new Float32Array(600); let gapAt = 0
  /** Gets everything that isn't on screen yet ready in the background, so the first step ashore or the first puff of dust doesn't stutter. */
  let ready = false
  function prepare() {
    const was = renderer.getRenderTarget()
    renderer.setRenderTarget(look_.main); void renderer.compileAsync(scene, camera).catch(() => {}); renderer.setRenderTarget(was)
  }
  let slowed = 1, last = 0, due = 0, speed = 60, pace60 = 60
  let gone = false
  const gl = renderer.getContext() as WebGL2RenderingContext, post = new MessageChannel()
  let sent: WebGLSync | null = null, pumping = false
  function frame(t: number) {
    const dt = Math.min(0.06, (t - last) / 1000 || 0.016), gap = t - last
    if (last && gap < 400) { judge(gap, speed === 30 ? 34 : 17); pace60 += (gap - pace60) * 0.06; gaps[gapAt++ % 600] = gap }
    last = t
    if (drama >= 0) { drama += dt; if (drama > 2.4) drama = -1 } const beat = tempo(); if (beat !== slowed) { slowed = beat; on.slow?.((1 - beat) / 0.7) }
    if (!ready && clock > 1.2) { ready = true; prepare() }
    step(dt * beat); render(gap > 50 ? 0 : Math.max(0.004, gap / 1000)); frames++
  }
  /** `speed` is how many pictures a second to aim for; 0 draws as many as the Mac can manage. */
  function loop(t: number) {
    if (gone) return
    requestAnimationFrame(loop) // the browser stops calling this while the window is hidden
    if (speed === 0 || speed > 60) { if (!pumping) { pumping = true; post.port2.postMessage(0) } return }
    if (t < due) return
    due = t + 1000 / speed - 6
    frame(t)
  }
  // faster than 60 doesn't wait for the screen, only for the graphics chip to finish the picture before
  post.port1.onmessage = () => {
    if (gone || document.hidden || (speed > 0 && speed <= 60)) { pumping = false; return }
    const t = performance.now(), again = () => { if (speed === 0) post.port2.postMessage(0); else setTimeout(() => post.port2.postMessage(0), 1) }
    if (sent) {
      const s = gl.getSyncParameter(sent, gl.SYNC_STATUS)
      if (s !== gl.SIGNALED && t - last < 250) { setTimeout(() => post.port2.postMessage(0), 0); return }
      gl.deleteSync(sent); sent = null
    }
    if (speed === 0 || t >= due) { due = Math.max(due + 1000 / speed, t - 4); if (speed === 0) due = 0; frame(t); sent = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); gl.flush() }
    again()
  }
  requestAnimationFrame(loop)

  // ---- Playing with it ----
  const ray = new Raycaster(), mouse = new Vector2(), hit = new Vector3()
  function ground(cx: number, cy: number): { x: number; z: number } | null {
    const b = canvas.getBoundingClientRect()
    mouse.set(((cx - b.left) / b.width) * 2 - 1, 1 - ((cy - b.top) / b.height) * 2)
    ray.setFromCamera(mouse, camera)
    const o = ray.ray.origin, d = ray.ray.direction
    let at = 0
    for (let i = 0; i < 90; i++) { // walk along the ray until it dips below the land
      hit.copy(o).addScaledVector(d, at)
      const [x, z] = fromWorld(hit), gap = off.copy(hit).sub(centre).length() - R - Math.max(0, height(x, z))
      if (gap < 0.12) return { x, z }
      at += Math.max(0.08, gap * 0.62)
      if (at > 2300) return null
    }
    return null
  }
  const screen = new Vector3()
  const away = (cx: number, cy: number) => (p: Vector3) => {
    screen.copy(p).project(camera)
    return screen.z > 1 ? 999 : Math.hypot(((screen.x + 1) / 2) * canvas.clientWidth - cx, ((1 - screen.y) / 2) * canvas.clientHeight - cy)
  }
  // ---- On foot ----
  const KINDS = ['Old tires', 'Oil drums', 'Trash bags', 'Wrecked car', 'Boxes and crates', 'Heap of bottles', 'Broken fridge', 'Dead TVs', 'Paint cans', 'Shopping cart']
  const hand = makeHand(), shift = makeShift(camera), aimed = new Vector3(), toThing = new Vector3()
  // arrows over the trash cans, shown while the sack is full
  const signs = new Group(), pointer = new ConeGeometry(0.17, 0.34, 4), gold = new MeshBasicMaterial({ color: '#ffc21f' })
  for (const _ of BINS) signs.add(new Mesh(pointer, gold))
  signs.visible = false; scene.add(signs)
  const cans = makeBins((what) => { on.can?.(what); if (what === 'shut') visit.peer(null) }), spout = new Vector3()
  const WOKEN = ['#fff7a8', '#aef3ff', '#ffd2c4'].map((c) => new Color(c))
  let load: number[] = [], fallen = 0
  /** The last things that went into the sack, wherever they came from. */
  let lately: number[] = []
  const takeUp = (id: number) => (id >= SUNK ? reef.take(id) : junk.loose.take(id))
  let breath = 0
  const eyes = new Vector3()
  /** Your own bubbles, and the reef around you. */
  const dive = (dt: number) => {
    reef.healed = count() / PIECES
    if (!reef.group.visible) return
    camera.getWorldPosition(eyes); reef.step(dt, eyes, visit.me, renderer.domElement.height / 2)
    breath += dt
    if (breath > 3.6) { breath = 0; on.wet?.('breathe'); bubble(9, 0.05) }
    // fresh air from the cracks in the sand
    const { me, swim } = visit, spring = reef.vents.find((v) => Math.hypot(v.x - me.x, v.z - me.z) < 1.5 && swim.y > v.y)
    if (spring) { swim.air = Math.min(1, swim.air + dt * 0.4); on.wet?.('vent') }
    if (swim.y < -7.5 && swim.y < bed(me.x, me.z) + 1.5) on.wet?.('seabed')
    if (life.flocks.some((f) => f.kind === 'seal' && f.list.some((b) => b.feed > 0.85))) on.wet?.('seal')
  }
  const bubble = (n: number, big: number) => { const { x, z, yaw } = visit.me; for (let i = 0; i < n; i++) { const side = (Math.random() - 0.5) * 0.5, far = 0.45 + Math.random() * 0.35; reef.drift.blow(x - Math.sin(yaw) * far + Math.cos(yaw) * side, visit.swim.y - 0.3 - Math.random() * 0.25, z - Math.cos(yaw) * far - Math.sin(yaw) * side, big * (0.15 + Math.random() ** 2 * 0.6)) } }
  scene.add(cans.group)
  /** Drops what was picked up last into the open can, a piece at a time. */
  const pour = (dt: number) => {
    if (!cans.busy) return
    for (const want = Math.ceil(hand.poured * load.length); fallen < want; fallen++) cans.drop(takeUp(load[fallen]), visit.seen ? toWorld(visit.me.x + Math.sin(avatar.turn) * 0.35, visit.me.z + Math.cos(avatar.turn) * 0.35, visit.me.up + 0.95, spout) : hand.mouth(spout))
    cans.step(dt)
  }
  const point = (t: number) => {
    signs.visible = visit.on && !visit.lens.up && hand.full >= 0.999 && !hand.tipping
    if (signs.visible) BINS.forEach((b, i) => { const m = signs.children[i]; stand(b.x, b.z, height(b.x, b.z) + 1.75 + (still() ? 0 : Math.sin(t * 3.2 + i) * 0.09), still() ? 0 : t * 1.4).decompose(m.position, m.quaternion, m.scale); m.rotateX(Math.PI) })
  }
  const wave = () => { hand.wave(); avatar.wave() }
  let reachable: Target | null = null, tool: Tool | null = null
  // a ring on the ground shows where it would go
  const ring = new Mesh(new RingGeometry(0.82, 1, 40).rotateX(-Math.PI / 2), new MeshBasicMaterial({ color: '#ffd24a', transparent: true, opacity: 0.92, side: DoubleSide, depthWrite: false }))
  ring.visible = false; ring.renderOrder = 5; scene.add(ring)
  /** Where you are pointing on the ground, a few steps away at most. */
  const aimAt = (eye: Vector3, dir: Vector3): Target => {
    const { x: mx, z: mz } = visit.me
    let x = mx, z = mz
    for (let t = 0.6; t < 5; t += 0.08) { const p = toThing.copy(eye).addScaledVector(dir, t); [x, z] = fromWorld(p); if (p.sub(centre).length() - R < Math.max(0, height(x, z)) + 0.04) break }
    const why = tool === 'treat' ? (Math.hypot(x - mx, z - mz) < 0.7 ? 'A bit further away' : visit.room(x, z, 0.1) ? '' : 'No room here') : garden.list.length >= MOST ? 'This city is full of your plants' : Math.hypot(x - mx, z - mz) < 0.75 ? 'A bit further away' : refuse(tool!, { x, z }, visit.room, garden.list)
    const r = { treat: 0.45, flower: 0.3, bush: 0.6, tree: 0.95 }[tool!]
    stand(x, z, height(x, z) + 0.06, 0, r, 1, r).decompose(ring.position, ring.quaternion, ring.scale)
    ;(ring.material as MeshBasicMaterial).color.set(why ? '#ff6a4d' : '#ffd24a')
    return { kind: 'spot', id: 0, name: tool!, at: toWorld(x, z, height(x, z) + 0.25, aimed), thing: { what: tool!, x, z, why } satisfies Sown }
  }
  // drawn in the nearest slice of depth, so your arm never pokes into a wall
  hand.group.traverse((o) => { if (!(o instanceof Mesh)) return; o.onBeforeRender = () => renderer.getContext().depthRange(0, 0.05); o.onAfterRender = () => renderer.getContext().depthRange(0, 1) })
  scene.add(camera); camera.add(hand.group); hand.group.visible = false
  /** Bits on their way from the ground to your hand, while you look at yourself from outside. */
  const taken: { m: Object3D; t: number; from: Vector3; size: number; done: () => void }[] = [], avatar = makeAvatar()
  scene.add(avatar.group)
  const self = (dt: number) => {
    const v = visit, r = v.ride, w = Math.max(0, v.pace.now), s = v.swim
    if (visit.den) avatar.step(dt, { x: visit.den.x, z: visit.den.z, up: 0, look: v.me.yaw + Math.PI, vx: v.pace.x * (w > 0.06 ? 1 : 0), vz: v.pace.z * (w > 0.06 ? 1 : 0), air: 0, duck: 0, still: still(), flat: true })
    else if (r) avatar.step(dt, { ...r.rider, up: r.rider.h, look: r.turn, vx: 0, vz: 0, air: 0, duck: 0, still: still(), ride: { kind: r.kind, turn: r.turn, tilt: r.rider.tilt, pedal: r.pedal } })
    else if (s.on) avatar.step(dt, { x: v.me.x, z: v.me.z, up: 0, look: v.me.yaw + Math.PI, vx: s.vx, vz: s.vz, air: 0, duck: 0, still: still(), swim: { y: s.y, push: clamp(Math.hypot(s.vx, s.vy, s.vz) / 2.4), arms: s.arms, rise: Math.atan2(s.vy, Math.hypot(s.vx, s.vz) + 0.3) } })
    else avatar.step(dt, { x: v.me.x, z: v.me.z, up: v.me.up, look: v.me.yaw + Math.PI, vx: v.pace.x * (w > 0.06 ? 1 : 0), vz: v.pace.z * (w > 0.06 ? 1 : 0), air: v.body.air, duck: v.body.duck, still: still() })
    avatar.group.visible = v.seen && !shift.moving
    shells.near(v.me)
    if (!warm && house.mine && Math.hypot(house.mine.x - v.me.x, house.mine.z - v.me.z) < 16) { warm = true; void renderer.compileAsync(house.scene, camera) } // so the door opens without a wait
    for (let i = taken.length - 1; i >= 0; i--) {
      const p = taken[i], k = (p.t += dt) / 0.55, e = smooth(0.25, 1, k), a = avatar.turn
      toWorld(v.me.x + Math.sin(a) * 0.2, v.me.z + Math.cos(a) * 0.2, (s.on ? s.y - 0.3 : v.me.up + 0.62), spout)
      p.m.position.copy(p.from).lerp(spout, e); p.m.scale.setScalar(p.size * (1 - 0.75 * smooth(0.6, 1, k)))
      if (k >= 1) { taken.splice(i, 1); p.done() }
    }
  }
 /** The festival in the square. People and animals walk round whatever stands there. */
  const fest = makeParty(() => true), fair = fest.stalls.map((o) => ({ at: { x: o.x, z: o.z, shown: 0 }, long: Math.max(o.half, o.wide) }))
  let joined = false
  life.people.animals.push(...fair); scene.add(fest.group)
  let traffic: ReturnType<typeof makeTraffic> | null = null
  const visit = makeVisitor(canvas, {
    still, ground, others: life.people.everyone,
    beasts: (at) => { const l = life.bodies(at); for (const o of traffic?.movers ?? []) if (o.kind === 'bike' && o.shown && Math.abs(o.x - at.x) < 2 && Math.abs(o.z - at.z) < 2) l.push({ x: o.x, z: o.z, turn: o.turn, wide: 0.14, half: 0.5, tall: 1.3 }); for (const r of rides.all) if (!r.ridden && r.kind === 'bike' && Math.abs(r.x - at.x) < 2 && Math.abs(r.z - at.z) < 2) l.push({ x: r.x, z: r.z, turn: r.turn, wide: r.wide, half: r.half, tall: 0.75 }); if (house.mail && Math.abs(house.mail.x - at.x) < 2 && Math.abs(house.mail.z - at.z) < 2) l.push({ ...house.mail, turn: 0, wide: 0.12, half: 0.01, tall: 1.2 }); if (fest.on) l.push(...fest.stalls.filter((o) => Math.abs(o.x - at.x) < 3 && Math.abs(o.z - at.z) < 3)); return l },
    airy: (x, z, up) => !sight.solid(x, z, up, 0.12),
    ring(r) { on.rode?.(r.kind, 'bell'); life.people.everyone.forEach((w) => { if (w.shown && Math.hypot(w.x - r.x, w.z - r.z) < 6 && w.state !== 'sit') w.wave = Math.max(w.wave, 1) }) },
    off: getOff, stepped: () => { on.stepped?.(); if (visit.body.dip === 1 || visit.pace.now > 1.15) scuff(visit.me.x, visit.me.z, visit.body.dip === 1 ? 0.55 : 0.16, visit.pace.x, visit.pace.z) }, jumped: () => { on.jumped?.(); scuff(visit.me.x, visit.me.z, 0.2, 0, 0) },
    wet(what) {
      on.wet?.(what)
      if (still()) return
      if (what === 'in' || what === 'up') spray.splash(visit.me.x - Math.sin(visit.me.yaw) * 0.9, visit.me.z - Math.cos(visit.me.yaw) * 0.9, what === 'in' ? 0.7 : 0.5)
      if (what === 'under') { breath = 0; bubble(46, 0.075) }
      if (what === 'stroke' && visit.under) bubble(3, 0.03)
    }, shoot: () => on.shoot?.(),
    aim(t, x, y) { reachable = t; ring.visible = t?.kind === 'spot'; on.aim?.(t, x, y) },
    seek(eye, dir) {
      if (cans.busy) return null
      if (tool && !visit.swim.on) return aimAt(eye, dir)
      let best: Target | null = null, least = 1
      const { x: mx, z: mz } = visit.me
      const consider = (kind: Target['kind'], id: number, name: string, x: number, z: number, h: number, reach: number, loose: number, thing: unknown) => {
        if (Math.abs(x - mx) > reach || Math.abs(z - mz) > reach) return
        const d = toWorld(x, z, h, toThing).sub(eye).length()
        if (d > reach + 0.6) return
        const off = Math.acos(clamp(toThing.dot(dir) / d, -1, 1)), score = off / (loose + 0.1 / Math.max(0.5, d)) + (d / reach) * 0.18
        if (off < loose + 0.1 / Math.max(0.5, d) && score < least) { least = score; toWorld(x, z, h, aimed); best = { kind, id, name, at: aimed, thing } }
      }
      if (hand.full > 0 && !hand.tipping) BINS.forEach((b, i) => consider('bin', i, '', b.x, b.z, height(b.x, b.z) + 0.75, 3, 0.34, b))
      // from the water you can reach over the side anywhere along the boat, also when you come up from under it
      const ours = rides.all.findIndex((r) => r.kind === 'boat')
      if (visit.swim.on && ours >= 0) {
        const r = rides.all[ours], s = Math.sin(r.turn), c = Math.cos(r.turn), along = clamp((mx - r.x) * s + (mz - r.z) * c, -1.7, 1.7), x = r.x + s * along, z = r.z + c * along, d = Math.hypot(x - mx, z - mz)
        if (d < 2.3 && visit.swim.y > -2.2 && (-Math.sin(visit.me.yaw) * (x - mx) - Math.cos(visit.me.yaw) * (z - mz)) / Math.max(d, 0.01) > (visit.swim.y < -0.3 ? -0.3 : 0.25)) return { kind: 'ride', id: ours, name: r.name, at: toWorld(x, z, 0.5, aimed), thing: r }
      }
      rides.all.forEach((r, i) => consider('ride', i, r.name, r.x, r.z, (r.kind === 'boat' ? 0.55 : floorAt(r.x, r.z) + 0.6), r.kind === 'boat' ? 4.4 : 2.4, r.kind === 'boat' ? 0.36 : 0.3, r))
      for (const o of shells.all) if (!o.gone) consider('shell', o.id, SHELLS[o.kind], o.x, o.z, height(o.x, o.z) + 0.05, 2.3, 0.26, o)
      if (house.mine) consider('door', 0, '', house.mine.x, house.mine.z, floorAt(house.step!.x, house.step!.z) + 1.1, 2.5, 0.34, house)
      if (house.mail) consider('mail', 0, '', house.mail.x, house.mail.z, house.mail.h, 2.2, 0.24, house)
      if (visit.swim.on) PIERS.forEach((p, i) => consider('climb', i, '', p.x + LADDER.x, p.z + LADDER.z, 0.6, 3, 0.5, p))
      if (best && hand.full >= 0.999) return best // with a full sack, a trash can comes before anything else
      life.people.everyone.forEach((w, i) => { if (w.shown) consider('person', i, '', w.x, w.z, floorAt(w.x, w.z) + w.size * (w.sit ? 1.1 : 1.45), 3.1, 0.24, w) })
      for (const f of life.flocks) f.list.forEach((b, i) => { if (b.shown > 0.5) consider('animal', i, f.kind, b.x, b.z, UNDER.has(f.kind) ? b.high : Math.max(0, height(b.x, b.z)) + f.size * 0.5, 3.4, 0.16, b) })
      if (visit.swim.on) for (const b of reef.near(mx, visit.swim.y, mz, 3.4)) consider('bit', b.id, b.name, b.x, b.z, b.y + b.size * 0.5, 3.1, 0.3, b)
      for (const b of junk.loose.near(mx - Math.sin(visit.me.yaw) * 0.9, mz - Math.cos(visit.me.yaw) * 0.9, 1.7)) consider('bit', b.id, b.name, b.x, b.z, b.h + b.size * 0.3, 2.3, 0.26, b)
      for (const j of JUNK) if (!cleared.has(j.id)) consider('junk', j.id, KINDS[j.kind], j.x, j.z, j.h + 0.5, 3.6, 0.3, j)
      return best
    },
    act(t) {
      if (t.kind === 'spot') { const s = t.thing as Sown; if (!s.why) on.sowed?.(s.what, { x: s.x, z: s.z }) }
      else if (t.kind === 'person') { life.people.hail(t.thing as Someone, visit.me); wave(); visit.face(t.thing as Someone); on.met?.(t.thing as Someone) }
      else if (t.kind === 'animal') { const b = t.thing as Someone; b.hop = 1; on.touched(t.name as Species); if ((t.thing as { mum?: object }).mum) on.cuddled?.(); if (!still()) fx.burst(t.at.clone(), 7, 2.2, [PARTY[1], PARTY[0]], 0.12) }
      else if (t.kind === 'junk') { choose(t.thing as Junk); on.placed(work); on.touched('junk') }
      else if (t.kind === 'door') on.house?.('in', 0)
      else if (t.kind === 'mail') on.house?.('mail', 0)
      else if (t.kind === 'home') on.house?.(t.name as Thing, t.id)
      else if (t.kind === 'shell') {
        const o = t.thing as { id: number; kind: number }, piece = shells.take(o.id), got = () => { piece.removeFromParent(); piece.geometry.dispose(); on.shell?.(o.id, o.kind) }
        if (still()) { got(); return }
        scene.add(piece); if (visit.seen) avatar.reach(); taken.push({ m: piece, t: 0, from: piece.position.clone(), size: piece.scale.x, done: got })
      }
      else if (t.kind === 'ride') getOn(t.thing as Ride)
      else if (t.kind === 'climb') { const p = t.thing as { x: number; z: number }; visit.climb({ x: p.x + LADDER.x, z: p.z + 14.75, up: BOARDS }) }
      else if (t.kind === 'bin') {
        if (hand.tipping || cans.busy) return
        if (still()) { on.can?.('shut'); on.emptied?.(); return }
        const top = cans.open(t.id, camera.position), [x, z] = fromWorld(top)
        load = lately.length ? lately.slice(-16).reverse() : junk.loose.last(16); lately = []; fallen = 0
        visit.peer({ x, z, h: height(x, z) + 0.8 })
        hand.tip(() => on.emptied?.())
      }
      else if (hand.tipping) return
      else if (hand.full >= 0.999) on.full?.()
      else {
        const bit = t.thing as { id: number; name: string; x: number; z: number; h: number; size: number }, piece = takeUp(bit.id)
        lately.push(bit.id); if (lately.length > 25) lately.shift()
        if (bit.id >= SUNK) { on.wet?.('woke'); if (!still()) fx.burst(toWorld(bit.x, bit.z, bed(bit.x, bit.z) + 0.5, new Vector3()), 16, 1.6, WOKEN, 0.05) }
        else stand(bit.x, bit.z, bit.h + bit.size * 0.3, 0).decompose(piece.position, piece.quaternion, piece.scale)
        scene.add(piece)
        const got = () => { piece.removeFromParent(); (piece as Mesh).geometry?.dispose(); on.picked?.(bit.id, bit.name) }
        if (visit.seen) { avatar.reach(); taken.push({ m: piece, t: 0, from: piece.position.clone(), size: piece.scale.x, done: got }) }
        else hand.grab(piece, () => { piece.removeFromParent(); (piece as Mesh).geometry?.dispose(); on.picked?.(bit.id, bit.name) })
      }
    },
  })
  // ---- things to ride
  const rides = makeRides({
    solid: visit.solid, boats: town.boats,
    someone: (x, z, room) => life.people.everyone.some((w) => w.shown > 0.3 && Math.abs(w.x - x) < room && Math.hypot(w.x - x, w.z - z) < room) || (traffic?.movers ?? []).some((o) => o.kind === 'bike' && o.shown > 0 && Math.hypot(o.x - x, o.z - z) < room + 0.35) || life.bodies({ x, z }).some((b) => { const s = Math.sin(b.turn), c = Math.cos(b.turn), t = clamp((x - b.x) * s + (z - b.z) * c, -b.half, b.half); return Math.hypot(x - b.x - s * t, z - b.z - c * t) < b.wide + room * 0.6 }),
    bump(r, hard) { on.rode?.(r.kind, 'bump', hard) },
    splash: (x, z, big) => spray.splash(x, z, big), spray: spray.jet,
  })
  scene.add(rides.group)
  for (const r of rides.all) if (r.kind === 'bike') { life.people.animals.push({ at: { get x() { return r.x }, get z() { return r.z }, get shown() { return r.ridden ? 0 : 1 } }, long: 0.5 }); OBSTACLES.push({ get x() { return r.x }, get z() { return r.z }, r: 0.6 }) }
  let lit = false, inside = false, warm = false
  const shells = makeShells(), house = makeHome(pickHome(town.doors, (x, z, r) => visit.solid.free(x, z, r)))
  scene.add(shells.group, house.group); dry.push(shells.group, house.group)
  function getOn(r: Ride) { if (cans.busy || visit.ride) return; if (visit.swim.on) { spray.splash(visit.me.x, visit.me.z, 0.8); on.wet?.('out') } tool = null; ring.visible = false; hand.settle(); visit.mount(r); on.rode?.(r.kind, 'on') }
  function getOff(r: Ride) { const to = r.leave(); r.speed = 0; visit.dismount(to); on.rode?.(r.kind, 'off') }
  // cyclists and sailing boats, and everyone they have to look out for
  const mates: { x: number; z: number }[] = [], going = traffic = makeTraffic({ solid: visit.solid, boats: town.boats, near(x, z, reach) {
    mates.length = 0
    const add = (o: { x: number; z: number }) => { if (Math.abs(o.x - x) < reach && Math.abs(o.z - z) < reach) mates.push(o) }
    for (const p of life.people.everyone) add(p)
    for (const b of life.bodies({ x, z })) add(b)
    for (const r of rides.all) add(r)
    if (visit.on) add(visit.me)
    return mates
  } })
  let clunk = 0
  // ---- What flies up: it depends on what is underfoot, and on how hard it is hit ----
  const motes = makeMotes(), bright = new Vector3(), underfoot = (x: number, z: number): Stuff | null => { const d = shore(x, z), road = Math.min(roadDistance(x, z), Math.hypot(x - PLAZA.x, z - PLAZA.z) - PLAZA.r + 1.5); return brook(x, z) < 2.2 || d < 0.4 ? null : road < 1.5 ? (uniforms.uWet.value > 0.4 ? null : 'dust') : d < 9 ? 'sand' : 'grass' }
  function scuff(x: number, z: number, hard: number, dx: number, dz: number) { if (still() || inside || visit.swim.on) return; const what = underfoot(x, z); if (what) motes.kick(what, x, z, floorAt(x, z), hard, -dx * 0.25, -dz * 0.25) }
  let rolled = 0
  const glade = () => { for (let i = 0; i < 4; i++) { const a = Math.random() * 6.283, r = 3 + Math.sqrt(Math.random()) * 20, x = visit.me.x + Math.cos(a) * r, z = visit.me.z + Math.sin(a) * r, d = shore(x, z); if (d > 0.5 && roadDistance(x, z) > 2.2 && !blocked(x, z, 0.2) && healAt(x, z) > 0.7) return { x, z, h: height(x, z) } } return null }
  function drift(dt: number) {
    const r = visit.on && visit.ride?.kind === 'bike' ? visit.ride : null
    if (r && Math.abs(r.speed) > 3.5 && (rolled += Math.abs(r.speed) * dt) > 0.8) { rolled = 0; scuff(r.x - Math.sin(r.turn) * 0.45, r.z - Math.cos(r.turn) * 0.45, clamp(Math.abs(r.speed) / 30), Math.sin(r.turn) * 3, Math.cos(r.turn) * 3) }
    const l = sun.intensity * 0.22, s = sky.intensity * 0.28; bright.set(sun.color.r * l + sky.color.r * s, sun.color.g * l + sky.color.g * s, sun.color.b * l + sky.color.b * s)
    motes.step(dt, light.night, bright, visit.on && !inside && !still() && clear > 0.6 ? glade : null, camera.position)
  }
  scene.add(motes.group); dry.push(motes.group)
  // ---- The rare moment: a whale or a dolphin leaps close by, and time slows down so you can see it ----
  let drama = -1, calmUntil = 20, moments = true
  const leaper = new Vector3()
  /** From 1, as fast as always, down to three tenths. */
  const tempo = () => drama < 0 ? 1 : 1 - 0.7 * smooth(0, 0.35, drama) * smooth(2.3, 1.4, drama)
  life.onLeap((kind, x, z) => {
    if (!moments || still() || !visit.on || inside || visit.under || visit.lens.up || clock < calmUntil || mode === 'focus' && !visit.on) return
    toWorld(x, z, 1.5, leaper); const far = leaper.distanceTo(camera.position); if (far > (kind === 'whale' ? 48 : 20)) return
    camera.getWorldDirection(ahead); if (leaper.sub(camera.position).normalize().dot(ahead) < 0.8) return // only if you are looking
    drama = 0; calmUntil = clock + 75
  })
  const loose = makeLoose({ clear: (at, room) => visit.solid.clear(at, room), people(x, z, reach) { mates.length = 0; for (const p of life.people.everyone) if (Math.abs(p.x - x) < reach && Math.abs(p.z - z) < reach) mates.push(p); for (const o of going.movers) if (o.kind === 'bike' && o.shown && Math.abs(o.x - x) < reach && Math.abs(o.z - z) < reach) mates.push(o); return mates }, knock(hard, kind, x, z) { if (!still() && kind !== 'ball') { motes.kick('wood', x, z, floorAt(x, z) + 0.3, hard * 0.7); scuff(x, z, hard * 0.5, 0, 0) } if (clock < clunk) return; clunk = clock + 0.14; on.knock?.(hard, kind) } })
  for (const b of loose.bodies) life.people.animals.push({ at: b, long: 0.24 })
  scene.add(loose.group); dry.push(loose.group)
  /** You run into things that give way. Heavy ones slow you down, but never stop you. */
  function barge(dt: number) {
    if (visit.on && !inside && !visit.swim.on && visit.ride?.kind !== 'boat') {
      const r = visit.ride, me = visit.me, v = r ? { x: Math.sin(r.turn) * r.speed, z: Math.cos(r.turn) * r.speed } : visit.pace, up = floorAt(me.x, me.z) + (r ? 0 : visit.body.air)
      for (const k of r ? [0.5, -0.1] : [0]) { const at = r ? { x: r.x + Math.sin(r.turn) * k, z: r.z + Math.cos(r.turn) * k } : me, drag = loose.push(at.x, at.z, up, v.x, v.z, r ? 0.24 : 0.26, r ? 75 : 45); if (drag) { const keep = Math.exp(-dt * 9 * drag); if (r) r.speed *= Math.exp(-dt * 3 * drag); else { visit.pace.x *= keep; visit.pace.z *= keep } } }
    }
    loose.step(dt, camera.position)
  }
  for (const o of going.movers) if (o.kind === 'bike') life.people.animals.push({ at: o, long: 0.5 })
  scene.add(going.group); dry.push(going.group)
  // every step that lands in a puddle sends out a ring, and yours throw up a few drops
  const pools = new Map<number, boolean>()
  /** Whether there is a puddle in front of you, so the street is only drawn upside down when something will show it. */
  function poolsAhead() {
    const { x, z } = visit.me
    for (let a = -1; a <= 1; a += 0.25) for (const r of [0.6, 1.4, 2.4, 3.6, 5, 7, 9.5, 13]) {
      const t = camYaw() + a, i = Math.round((x - Math.sin(t) * r) * 1.25), k = Math.round((z - Math.cos(t) * r) * 1.25), id = i * 4096 + k; let is = pools.get(id)
      if (is === undefined) { const px = i / 1.25, pz = k / 1.25; pools.set(id, is = poolAt(px, pz) > POOL - 0.03 && (roadDistance(px, pz) < 2.2 || Math.hypot(px - PLAZA.x, pz - PLAZA.z) < PLAZA.r + 1)) }
      if (is) return true
    }
    return false
  }
  const ahead = new Vector3(), camYaw = () => { camera.getWorldDirection(ahead); return Math.atan2(-ahead.x, -ahead.z) }
  const trod = new Map<object, { x: number; z: number }>()
  function wade() {
    if (!visit.on || uniforms.uWet.value < 0.3 || inside || still()) return
    const wheel = visit.ride?.kind === 'bike'
    const tread = (who: { x: number; z: number }, mine: boolean) => {
      const was = trod.get(who); if (!was) { trod.set(who, { x: who.x, z: who.z }); return }
      const gone = Math.hypot(who.x - was.x, who.z - was.z); if (gone < (mine && wheel ? 0.35 : 0.7)) return
      if (gone < 3 && poolAt(who.x, who.z) > POOL && height(who.x, who.z) > 0.9 && !(mine && visit.body.air > 0.05)) { drip(who.x, who.z, uniforms.uTime.value, mine ? 1 : 0.7); if (mine) for (let i = 0; i < 3; i++) { const a = Math.random() * 6.283; spray.jet(who.x, who.z, height(who.x, who.z) + 0.03, Math.cos(a) * 0.7, Math.sin(a) * 0.7, wheel ? 1.6 : 1.1, wheel ? 4 : 3, 0.5) } }
      was.x = who.x; was.z = who.z
    }
    tread(visit.me, true)
    for (const p of life.people.everyone) if (Math.abs(p.x - visit.me.x) < 12 && Math.abs(p.z - visit.me.z) < 12) tread(p, false)
  }
  const peek = makePeek(scene, renderer), framing = makeFraming(life.flocks, peek)
  mirror.show(scene, [lawn, giftPiece], [sun, far, sky])
  let dragging = false, moved = 0
  const fingers = new Map<number, { x: number; y: number }>()
  const touch = () => { lastTouch = clock }
  const zoom = (f: number) => { touch(); pace = 7; goal.dist = clamp(goal.dist * f, 6, 2350); if (goal.dist > 640) { goal.x *= 0.8; goal.z *= 0.8 } }
  const pan = (dx: number, dy: number) => {
    const k = cam.dist * 0.0013, s = Math.sin(goal.yaw), c = Math.cos(goal.yaw)
    goal.x -= (dx * c + dy * s) * k; goal.z -= (-dx * s + dy * c) * k
    const r = Math.hypot(goal.x, goal.z)
    if (r > 92) { goal.x *= 92 / r; goal.z *= 92 / r }
    pace = 9; touch()
  }
  canvas.addEventListener('pointerdown', (e) => { if (visit.on) { visit.down(e); return } canvas.setPointerCapture(e.pointerId); fingers.set(e.pointerId, { x: e.clientX, y: e.clientY }); dragging = true; if (fingers.size === 1) moved = 0; spin.yaw = spin.pitch = 0; touch() })
  canvas.addEventListener('pointermove', (e) => {
    if (visit.on) { uniforms.uPointer.value.y = -999; visit.over(e); return }
    const was = fingers.get(e.pointerId)
    if (!was) {
      const g = cam.dist < 200 ? ground(e.clientX, e.clientY) : null
      if (g) uniforms.uPointer.value.set(g.x, 0, g.z); else uniforms.uPointer.value.y = -999
      return
    }
    const dx = e.clientX - was.x, dy = e.clientY - was.y
    if (fingers.size === 2) {
      const other = [...fingers].find(([id]) => id !== e.pointerId)![1], a = Math.hypot(was.x - other.x, was.y - other.y), b = Math.hypot(e.clientX - other.x, e.clientY - other.y)
      if (b > 5) zoom(a / b)
      pan(dx / 2, dy / 2); moved += 9
    } else if (e.shiftKey || e.buttons === 2) { pan(dx, dy); moved += Math.abs(dx) + Math.abs(dy) }
    else {
      moved += Math.abs(dx) + Math.abs(dy)
      if (moved > 4) { pace = 14; spin.yaw = -dx * 0.0032; spin.pitch = dy * 0.0026; goal.yaw += -dx * 0.0052; goal.pitch = clamp(goal.pitch + dy * 0.004, 0.07, 1.5); touch() }
    }
    was.x = e.clientX; was.y = e.clientY
  })
  const lifted = (e: PointerEvent) => {
    if (visit.on) { visit.up(e); return }
    if (!fingers.delete(e.pointerId)) return
    dragging = fingers.size > 0
    if (still()) spin.yaw = spin.pitch = 0
    if (e.type === 'pointerup' && moved < 5 && !dragging) tap(e.clientX, e.clientY)
  }
  canvas.addEventListener('pointerup', lifted); canvas.addEventListener('pointercancel', lifted)
  canvas.addEventListener('pointerleave', () => { uniforms.uPointer.value.y = -999 })
  canvas.addEventListener('contextmenu', (e) => e.preventDefault())
  if (!page) canvas.addEventListener('wheel', (e) => { e.preventDefault(); if (visit.on) visit.zoom(Math.exp(-clamp(e.deltaY, -60, 60) * (e.ctrlKey ? 0.012 : 0.004))); else zoom(Math.exp(clamp(e.deltaY, -60, 60) * (e.ctrlKey ? 0.012 : 0.0032))) }, { passive: false })

  function tap(cx: number, cy: number) {
    if (cam.dist > 600 && page) return
    if (cam.dist > 600) { go({ ...HOME, yaw: goal.yaw }, 1.5); return }
    const b = canvas.getBoundingClientRect(), far = away(cx - b.left, cy - b.top), friend = life.pick(far), g = ground(cx, cy)
    if (friend) {
      friend.being.hop = 1
      on.touched(friend.kind)
      if (!still()) fx.burst(toWorld(friend.being.x, friend.being.z, Math.max(0, height(friend.being.x, friend.being.z)) + friend.tall + 0.3, at), 9, 3.4, [PARTY[1], PARTY[0]], 0.3)
      return
    }
    if (!g) return
    if (mode === 'break' && !still()) { fx.throwBall(camera.position.clone().addScaledVector(ray.ray.direction, 6), toWorld(g.x, g.z, Math.max(0, height(g.x, g.z)), new Vector3())); return }
    const near = JUNK.filter((j) => !cleared.has(j.id)).map((j) => ({ j, d: Math.min(far(toWorld(j.x, j.z, j.h + 0.7, at)) / 12, Math.hypot(j.x - g.x, j.z - g.z)) })).sort((a, c) => a.d - c.d)[0]
    if (near && near.d < 12) {
      choose(near.j)
      on.placed(work)
      on.touched('junk')
    } else on.touched('ground')
    if (!still()) { uniforms.uPulse.value.set(g.x, g.z, 0); uniforms.uPulseSize.value = 0.5; fx.ring(g.x, g.z, 5, 0.8) }
    if (!page) go({ x: clamp(g.x, -84, 84), z: clamp(g.z, -84, 48), dist: Math.min(goal.dist, 40) }, 2.4)
  }
  function choose(j: Junk) {
    if (current && current !== j) junk.pose(current.id)
    work = { x: j.x, z: j.z }
    current = j
  }
  /** Finds a spot down among the trees with a clear view of a piece of junk. */
  function viewOf(j: { x: number; z: number }) {
    let best = { yaw: 0.35, dist: 18, pitch: 0.24 }, least = Infinity
    const base = Math.max(0, height(j.x, j.z)) + 1.1, close = <T extends { x: number; z: number }>(l: T[]) => l.filter((o) => Math.hypot(o.x - j.x, o.z - j.z) < 46), posts = close(OBSTACLES), trees = close(TREES).filter((o) => healAt(o.x, o.z) > 0.2)
    for (const dist of [13, 17, 22, 9]) for (const pitch of [0.13, 0.22, 0.34, 0.5, 0.75, 1.05]) for (let yaw = -2.8; yaw < 3.4; yaw += 0.22) {
      let bad = Math.abs(yaw - 0.35) * 0.22 + (shore(j.x + Math.sin(yaw) * dist, j.z + Math.cos(yaw) * dist) < 2 ? 1.6 : 0) + pitch * 2.2 + Math.abs(dist - 16) * 0.03 + sight.blocked(j.x, j.z, yaw, pitch, dist, true) * 4
      if (bad >= least) continue
      for (const side of [-0.17, 0.17, -0.32, 0.32]) bad += Math.min(6, sight.blocked(j.x, j.z, yaw + side, pitch, dist, true)) * 0.35 // nor a wall filling half the picture
      if (bad >= least) continue
      for (let t = 0.12; t <= 1; t += 0.08) {
        const f = t * dist * Math.cos(pitch), x = j.x + Math.sin(yaw) * f, z = j.z + Math.cos(yaw) * f, y = base + t * dist * Math.sin(pitch), h = Math.max(0, height(x, z)), up = y - h
        if (up < 1.2) bad += 3
        for (const o of posts) if (up < 4.8 && Math.abs(o.x - x) < 1.1 && Math.abs(o.z - z) < 1.1) bad += t > 0.55 ? 3 : 0.4
        for (const o of trees) { const far = Math.max(Math.abs(o.x - x), Math.abs(o.z - z)); if (up > 2.6 && up < 8.6 ? far < 3 : up < 2.7 && far < 0.8) bad += t > 0.8 ? 2 : 1 }
      }
      if (bad < least) { least = bad; best = { yaw, dist, pitch } }
    }
    return { x: j.x * 0.98, z: j.z * 0.98, ...best }
  }
  const follow = () => { if (current && mode === 'focus' && clock - lastTouch > 10 && cam.dist < 200) go(viewOf(current), 0.55) }

  return {
    /** Pictures a second to aim for: 30, 60, 120, or 0 for no limit. */
    set speed(v: number) { speed = v; due = 0 },
    /** Film-like light: shine, reflections, beams and glow. Off, it is plainer and quicker. */
    set fancy(v: boolean) { if (fancy === v) return; fancy = v; tier = !v ? 0 : small ? 1 : 2; judged = clock },
    /** Pictures a second right now. */
    /** How many pictures a second in the slowest hundredth of the last ten seconds. */
    get slowest() { const n = Math.min(gapAt, 600), all = Array.from(gaps.subarray(0, n)).sort((a, b) => b - a).slice(0, Math.max(1, Math.round(n / 100))); return n < 60 ? 0 : 1000 / (all.reduce((a, b) => a + b, 0) / all.length) },
    set reach(k: number) { setReach(k) },
    get rate() { return 1000 / Math.max(0.5, pace60) },
    /** Walking around yourself, at eye height. */
    walk: {
      get on() { return visit.on },
      enter() {
        if (visit.on || film) return
        canvas.focus({ preventScroll: true }) // so that Space jumps instead of pressing the last button
        const far = cam.dist > 300, at = far ? { x: HOME.x, z: HOME.z } : { x: clamp(goal.x, -84, 84), z: clamp(goal.z, -84, plan.kind === 'bay' ? 48 : 84) }
        // start on the nearest street, facing the closest thing to clean, or down the street
        let best = Infinity, start = at, to: { x: number; z: number } | null = null
        for (const road of ROADS) for (let i = 1; i < road.length; i++) for (let t = 0; t <= 1; t += 0.1) { const x = mix(road[i - 1].x, road[i].x, t), z = mix(road[i - 1].z, road[i].z, t), d = Math.hypot(x - at.x, z - at.z); if (d < best) { best = d; start = { x, z }; to = t < 0.5 ? road[i] : road[i - 1] } }
        const near = JUNK.filter((j) => !cleared.has(j.id) && Math.hypot(j.x - start.x, j.z - start.z) > 2).sort((a, b) => Math.hypot(a.x - start.x, a.z - start.z) - Math.hypot(b.x - start.x, b.z - start.z))[0]
        if (near && Math.hypot(near.x - start.x, near.z - start.z) < 14) to = near
        shift.from(still() || far)
        visit.enter(start, to ? Math.atan2(start.x - to.x, start.z - to.z) : cam.yaw)
      },
      leave() { if (!visit.on) return; if (inside) this.house.go(false); tool = null; ring.visible = false; if (cans.busy) { hand.settle(); cans.shut() } signs.visible = false; shift.from(still()); visit.leave() },
      act: visit.act,
      /** Your house, and what you found on the beach. */
      house: {
        get in() { return inside }, get place() { return house.mine }, dress: house.dress, hang: house.hang, set post(v: boolean) { house.post = v },
        /** Goes in or out through the front door. */
        go(way: boolean) {
          if (way === inside || !house.mine || visit.ride || visit.swim.on) return
          if (way) { // a picture of the city for the windows
            const c = new PerspectiveCamera(58, 2.4, 0.5, 3000), t = house.mine, eye = toWorld(t.x + Math.sin(t.turn) * 1.6, t.z + Math.cos(t.turn) * 1.6, height(t.x, t.z) + 3.4, new Vector3())
            c.position.copy(eye); c.up.copy(eye).sub(centre).normalize(); c.lookAt(toWorld(t.x + Math.sin(t.turn) * 30, t.z + Math.cos(t.turn) * 30, 2.5, new Vector3())); c.updateMatrixWorld()
            const hidden = [avatar.group, ring, signs].map((o) => { const v = o.visible; o.visible = false; return () => { o.visible = v } }), handy = hand.group.visible; hand.group.visible = false
            uniforms.uMirrorOn.value = 0; renderer.setRenderTarget(house.view); renderer.clear(); renderer.render(scene, c); renderer.setRenderTarget(null); hidden.forEach((f) => f()); hand.group.visible = handy
            tool = null; ring.visible = false
            house.scene.add(camera, avatar.group); visit.settle(house.den, house.start, 0)
          } else { scene.add(camera, avatar.group); visit.settle(null, house.step!, house.mine.turn + Math.PI) }
          inside = way; shaded = 0
        },
      },
      shells: { wash: shells.wash },
      /** What you are riding, and getting off it. */
      get ride() { return visit.ride?.kind ?? null }, off() { if (visit.ride) getOff(visit.ride) },
      /** Seeing yourself from behind. */
      get outside() { return visit.outside }, set outside(v: boolean) { visit.outside = v },
      get centred() { return visit.centred },
      /** Lets the mouse go, so buttons can be used. */
      free: visit.free,
      /** Somebody talks for this long. */
      say(w: Someone, seconds: number, feel?: Feel) { life.people.speak(w, seconds, feel) },
      bye(w: Someone) { if (!still()) joy.heart(toWorld(w.x, w.z, floorAt(w.x, w.z) + w.size * 2, new Vector3()), 0.3, 0.4); life.people.bye(w); wave(); visit.face(null) },
      set sack(v: number) { hand.full = v },
      /** What you hold out over the ground, ready to let go of. */
      get tool() { return tool },
      set tool(v: Tool | null) { tool = v; if (!v) ring.visible = false },
      plant(p: Planted) { garden.add(p); wave(); if (!still()) fx.burst(toWorld(p.x, p.z, height(p.x, p.z) + 0.3, new Vector3()), 14, 2.4, LEAF, 0.12) },
      /** Throws down some seeds. Says how many animals are coming for them. */
      feed(at: { x: number; z: number }) { const n = life.invite(at, 75); if (n) { garden.scatter(visit.me, at, 75); wave() } return n },
      /** How far a spot is, and how much to turn right to face it. */
      way(b: { x: number; z: number }) { const { x, z, yaw } = visit.me, dx = b.x - x, dz = b.z - z, s = Math.sin(yaw), c = Math.cos(yaw); return { far: Math.hypot(dx, dz), turn: Math.atan2(dx * c - dz * s, -dx * s - dz * c) } },
      /** Somebody in this city, by their number. */
      person: (id: number) => life.people.everyone.find((w) => w.id === id),
      /** The nearest trash can: how far, and how much to turn right to face it. */
      get bin() {
        const { x, z, yaw } = visit.me, b = BINS.reduce<(typeof BINS)[number] | null>((a, o) => (!a || Math.hypot(o.x - x, o.z - z) < Math.hypot(a.x - x, a.z - z) ? o : a), null)
        if (!b) return null
        const dx = b.x - x, dz = b.z - z, s = Math.sin(yaw), c = Math.cos(yaw)
        return { far: Math.hypot(dx, dz), turn: Math.atan2(dx * c - dz * s, -dx * s - dz * c) }
      },
      /** The camera in your hands. */
      lens: {
        get up() { return visit.lens.up },
        get zoom() { return visit.lens.zoom },
        raise(up: boolean) { if (!up || !(hand.tipping || cans.busy || shift.moving)) visit.raise(up); if (!visit.lens.up) peek.stop() },
        turn: visit.zoom,
        /** The animal in the frame, if there is one. */
        subject: () => (visit.lens.up ? framing(camera, canvas.clientWidth, canvas.clientHeight, clock) : null),
        /** Draws what is in the frame once more, extra sharp, on a picture of its own. */
        snap() {
          const w = canvas.clientWidth, h = canvas.clientHeight, f = frameOf(w, h), ratio = renderer.getPixelRatio(), fine = clamp(1500 / f.w, ratio, 2.5)
          renderer.setPixelRatio(fine); renderer.setSize(w, h, false); shaded = 0; render()
          const photo = document.createElement('canvas'), k = canvas.width / w
          photo.width = Math.min(1500, Math.round(f.w * k)); photo.height = Math.round(photo.width / 1.5)
          photo.getContext('2d')!.drawImage(canvas, f.x * k, f.y * k, f.w * k, f.h * k, 0, 0, photo.width, photo.height)
          renderer.setPixelRatio(ratio); renderer.setSize(w, h, false); render()
          return photo
        },
      },
      /** In the water: whether you swim, whether your head is under, and how much breath is left. */
      get swim() { return { on: visit.swim.on, under: visit.under, air: visit.swim.air, left: reef.left } },
      me: visit.me, debug: visit, reach: () => reachable,
    },
    litter: { total: junk.loose.total, set taken(ids: number[]) { junk.loose.setTaken(ids); reef.setTaken(ids); setHealed(cleared, true) } },
    /** Hands the camera to the opening film, one frame at a time; null hands it back. */
    film(k: Partial<typeof HOME> | null) {
      film = !!k
      if (!k) return
      Object.assign(goal, k); Object.assign(cam, goal)
      lift = liftGoal = 0; spin.yaw = spin.pitch = roam = 0
    },
    /** The film's piece of junk: put it in place, or let it go. */
    gift(what: 'place' | 'clear' | 'keep' | 'none') {
      if (what === 'clear') { giftTime = 0; return }
      giftTime = -1
      giftPiece.visible = what === 'place'
      setGift(what === 'keep')
      if (what === 'place') stand(GIFT.x, GIFT.z, height(GIFT.x, GIFT.z)).decompose(giftPiece.position, giftPiece.quaternion, giftPiece.scale)
    },
    /** Shows a saved bay straight away. */
    load(ids: number[], from?: { x: number; z: number }) {
      for (const j of JUNK) junk.pose(j.id, 0, 0, ids.includes(j.id) ? 0 : 1)
      cleared = new Set(ids); setCleared(cleared)
      popping.length = 0
      if (from) work = from
      setHealed(cleared, true)
      clear = clearness(count() / PIECES)
      for (let i = 0; i < 6; i++) reached[i] = count() >= (i + 1) * STEP ? 1 : 0
      life.flocks.forEach((f) => f.list.forEach((b) => { b.shown = count() >= f.at ? 1 : 0 }))
      current = nextPiece(cleared, work)
    },
    garden: { set: garden.set, get list() { return garden.list }, set focused(v: number) { garden.focused = v } },
    fly: go,
    /** Starts or ends the festival in the square. */
    festival(yes: boolean) {
      if (fest.on === yes) return
      for (const o of fair) o.at.shown = yes ? 1 : 0
      joined = false
      fest.on = yes; life.people.party(yes)
      if (yes && !visit.on && !film && mode !== 'focus') { const v = viewOf(PLAZA); go({ ...v, x: PLAZA.x, z: PLAZA.z, dist: v.dist * 1.15 }, 1.4) }
    },
    /** Takes you to the edge of the square, on foot. */
    toSquare() {
      if (!visit.on || inside || visit.ride) return
      for (let k = 0; k < 60; k++) { const a = Math.PI / 2 + (k % 2 ? 1 : -1) * k * 0.11, r = 7.6 + (k % 3) * 0.5, x = PLAZA.x + Math.cos(a) * r, z = PLAZA.z + Math.sin(a) * r; if (blocked(x, z, 0.5) || life.people.everyone.some((w) => Math.hypot(w.x - x, w.z - z) < 1) || OBSTACLES.some((o) => Math.hypot(o.x - x, o.z - z) < o.r + 0.5)) continue; visit.settle(null, { x, z }, Math.atan2(x - PLAZA.x, z - PLAZA.z)); return }
    },
    /** The city from its best side, for a postcard. Nothing while you walk about or while the film runs. */
    portrait() {
      if (visit.on || film || shift.moving || compare !== null) return null
      const was = { ...cam }, eased = { ...ease }, w = canvas.clientWidth, h = canvas.clientHeight, ratio = renderer.getPixelRatio(), moved = [lift, aside], away = getComputedStyle(canvas).display === 'none'
      if (!w || !h || away) return null
      Object.assign(cam, HOME, { dist: 43 }); Object.assign(ease, { rise: 0.02, reach: 1 }); lift = -0.05; aside = 0
      renderer.setPixelRatio(clamp(1500 / Math.min(w, h * 1.5), ratio, 2.5)); renderer.setSize(w, h, false); shaded = 0; render()
      const out = document.createElement('canvas'), k = canvas.width / w, wide = Math.min(w, h * 1.5), tall = wide / 1.5; out.width = 1500; out.height = 1000
      out.getContext('2d')!.drawImage(canvas, ((w - wide) / 2) * k, ((h - tall) / 2) * k, wide * k, tall * k, 0, 0, 1500, 1000)
      Object.assign(cam, was); Object.assign(ease, eased); [lift, aside] = moved
      renderer.setPixelRatio(ratio); renderer.setSize(w, h, false); render()
      return out
    },
    /** Sets how much of the bay is healed, working outwards from the middle of the beach. Pieces in `kept` stay cleared. */
    grow(n: number, kept: ReadonlySet<number>) {
      let changed = false
      outward.forEach((j, i) => {
        const want = i < n || kept.has(j.id)
        if (cleared.has(j.id) === want) return
        changed = true
        if (want) cleared.add(j.id); else cleared.delete(j.id)
        if (!popping.some((p) => p.j === j)) junk.pose(j.id, 0, 0, want ? 0 : 1)
      })
      if (!changed) return
      setHealed(cleared)
      if (!current || cleared.has(current.id)) current = nextPiece(cleared, work)
    },
    /** Clears the piece being worked on and moves to the next. */
    clearOne(): number | null {
      if (!current) return null
      const j = current
      cleared.add(j.id)
      pop(j)
      const back = RETURNS.find((r) => r.at === count() && livesHere(r.kind))
      if (back) on.returned(back.name)
      const young = Object.entries(BABIES).find(([k, r]) => r.at === count() && livesHere(k as Species))?.[1]
      if (young) on.born?.(young.name)
      work = { x: j.x, z: j.z }
      current = nextPiece(cleared, work)
      if (count() % 25 === 0 && !still()) { fx.ring(j.x, j.z, 40, 2.6); uniforms.uPulse.value.set(j.x, j.z, 0); uniforms.uPulseSize.value = 0.45 }
      setTimeout(follow, 1600)
      return j.id
    },
    set minute(v: number) { minute = v },
    setMode(m: Mode) { mode = m; if (m !== 'break') fx.clearBalls() },
    set lift(v: number) { liftGoal = v },
    /** Moves the view sideways, as a share of the width, to make room for something beside it. */
    set aside(v: number) { asideGoal = v },
    /** How many other cities on the planet have already healed. */
    /** What the light does: goes round all day, follows the clock, or stays at one time. */
    set time(t: Time) { if (t === timeOfDay) return; timeOfDay = t; hour = hourOf(t, Date.now()); light = lightAt(hour, side, round); eve.now(light.sky) },
    get time() { return timeOfDay }, get hour() { return hour },
    /** Whether time slows down for a leaping whale. */
    set moments(v: boolean) { moments = v; if (!v) drama = -1 },
    /** Draws the lines that cyclists and boats follow. */
    set paths(v: boolean) { going.lines.visible = v }, get paths() { return going.lines.visible },
    set healedCities(n: number) { cities.heal(n) },
    set compare(v: number | null) {
      if ((v === null) !== (compare === null)) showEverything(v !== null)
      compare = v
      if (v === null) { uniforms.uHeal.value = healed; junk.all.visible = false; junk.group.visible = true; life.flocks.forEach((f) => { f.mesh.visible = true }) }
    },
    enter(fromSpace = true) { if (fromSpace) Object.assign(cam, SPACE); go(HOME, 1.25) },
    begin() {
      const c = current ?? work
      if (visit.on) return
      go(viewOf(c), 1.9)
      lastTouch = clock - 9
      if (!still()) { uniforms.uPulse.value.set(c.x, c.z, 0); uniforms.uPulseSize.value = 1; fx.ring(c.x, c.z, 60, 1.8) }
    },
    home() { go(HOME, 1.8) },
    space() { go({ ...SPACE, yaw: goal.yaw }, 1.5) },
    celebrate(big: boolean) {
      if (!visit.on) go({ x: work.x * 0.5, z: clamp(work.z * 0.4, -20, 8), dist: 56, pitch: 0.26, yaw: HOME.yaw + (cam.yaw > HOME.yaw ? -0.35 : 0.45) }, 1.4)
      if (still()) return
      life.startle()
      const c = { x: work.x, z: work.z }
      const n = big ? 9 : 5
      for (let i = 0; i < n; i++) setTimeout(() => {
        const a = i * 2.4, r = i ? 9 + i * 3 : 0, x = clamp(c.x + Math.cos(a) * r, -50, 50), z = clamp(c.z + Math.sin(a) * r, -45, 26)
        fx.burst(toWorld(x, z, Math.max(0, height(x, z)) + 3, new Vector3()), 70, 19, PARTY, 0.75)
        fx.ring(x, z, 26, 1.7)
        uniforms.uPulse.value.set(x, z, 0); uniforms.uPulseSize.value = 1
      }, i * 420)
    },
    key(k: string) {
      if (visit.on) return false
      if (k === 'ArrowLeft') goal.yaw -= 0.22; else if (k === 'ArrowRight') goal.yaw += 0.22
      else if (k === 'ArrowUp') goal.pitch += 0.1; else if (k === 'ArrowDown') goal.pitch -= 0.1
      else if (k === '+' || k === '=') { zoom(0.82); return true } else if (k === '-') { zoom(1.22); return true } else return false
      pace = 6; touch()
      return true
    },
    /** Takes this world down so the next city can be built. The canvas cannot be used again. */
    destroy() {
      gone = true
      if (visit.on) visit.leave()
      house.dispose(); going.dispose(); eve.dispose(); look_.dispose(); mirror.dispose()
      watch.disconnect()
      scene.traverse((o) => { const m = o as Mesh; m.geometry?.dispose(); if (m.material) for (const k of [m.material].flat()) k.dispose(); m.customDepthMaterial?.dispose() })
      renderer.dispose(); renderer.forceContextLoss()
    },
    get count() { return count() },
    cities: cities.count,
    get place() { return work },
    debug: { cover, town: town.group, boats: town.boats, screen(on: boolean) { standBehind(on ? cover : null) }, traffic: going, motes, slow() { drama = 0 }, knocked: loose, fest, piers: PIERS, plaza: PLAZA, home: HOME, scene, loose: junk.loose, reef, rides, avatar, house, shells, people: life.people.everyone, flocks: life.flocks, draw: () => { frames++; render() }, cam, goal, go, renderer, mirror, look: look_, get tier() { return tier }, set tier(v: Tier) { tier = v; judged = clock + 999 }, get sharp() { return sharp }, pin(v: number) { sharp = v || sharp; judged = v ? clock + 999 : clock; resize() }, get frames() { return frames } },
  }
}
export type World = ReturnType<typeof createWorld>
