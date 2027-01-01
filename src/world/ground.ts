// The ground, the sky, and the rest of the still-choked planet.
import { AdditiveBlending, BackSide, BufferAttribute, BufferGeometry, Color, Group, IcosahedronGeometry, Mesh, ShaderMaterial, Vector3 } from 'three'
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js'
import { bed, brook, clamp, fromWorld, height, noise, PATCH, R, shore, smooth, toWorld, lane } from './globe.ts'
import { DUSK_GLSL, material, QUICK, SKY_GLSL, uniforms } from './heal.ts'
import { PLAZA, roadDistance } from './layout.ts'
import { plan } from './plan.ts'

const col = (h: string) => new Color(h)
const SAND = new Color(), WET = new Color(), GRASS = [new Color(), new Color(), new Color()], LUSH = [new Color(), new Color()], PATH = new Color(), PLAZA_C = col('#e6b98f'), ROCK = new Color(), CLAY = new Color(), BED = col('#c9b984')
/** Mixes the paints for this city's land. */
export function mixPaints() {
  const l = plan.land
  SAND.set(l.sand); WET.set(l.wet); PATH.set(l.path); ROCK.set(l.rock); CLAY.set(l.clay)
  l.grass.forEach((c, i) => GRASS[i].set(c)); l.lush.forEach((c, i) => LUSH[i].set(c))
}

const c2 = new Color()
/** `road` can be handed in when it is already known, which saves most of the work. */
export function groundColor(x: number, z: number, h: number, out = new Color(), road?: number) {
  const d = shore(x, z), n = noise(x * 0.11 + 40 + plan.shift, 1, z * 0.11 + 40), fine = noise(x * 0.5, 7, z * 0.5)
  out.copy(GRASS[0]).lerp(GRASS[1], smooth(0.4, 0.75, n)).lerp(GRASS[2], smooth(0.6, 0.95, fine) * 0.5)
  // gold on the open slopes, olive green where there is water and shade
  const damp = Math.max(smooth(9, 4, brook(x, z) + (fine - 0.5) * 3), smooth(0.64, 0.7, noise(x * 0.075 + 9 + plan.shift, 5, z * 0.075 + 3)) * 0.8)
  out.lerp(c2.copy(LUSH[0]).lerp(LUSH[1], smooth(0.35, 0.7, fine)), damp)
  if (Math.hypot(x, z) < 126) {
    out.lerp(SAND, smooth(plan.beach + 1, plan.beach - 1, d + (n - 0.5) * Math.min(3, plan.beach * 0.5)))
    out.lerp(WET, smooth(1.6, -0.5, d))
    if (plan.islet && d < 0) out.lerp(ROCK, smooth(-0.4, 0.5, h))
    road ??= roadDistance(x, z)
    if (road < 3) out.lerp(PATH, smooth(1.75, 1.25, road + (fine - 0.5) * 0.5))
    const p = Math.hypot(x - PLAZA.x, z - PLAZA.z)
    if (p < 8) out.lerp(PLAZA_C, smooth(PLAZA.r + 0.3, PLAZA.r - 0.3, p))
    out.lerp(BED, smooth(2.6, 1.8, brook(x, z)) * smooth(-2, 4, d))
  } else out.lerp(SAND, smooth(1.6, 0.4, h))
  if (h > 2.2) { // orange clay shows where the land is steep
    const steep = Math.hypot(height(x + 1.5, z) - h, height(x, z + 1.5) - h) / 1.5
    out.lerp(CLAY, smooth(0.6, 0.8, steep + (fine - 0.5) * 0.25))
  }
  return out.lerp(ROCK, smooth(19, 27, h) * 0.7)
}

/** A flat square grid wrapped onto the planet, trimmed to a circle. */
export function sheet(cells: number, h: (x: number, z: number) => number, each: (x: number, z: number, i: number) => void) {
  const n = cells + 1, pos = new Float32Array(n * n * 3), idx: number[] = [], v = new Vector3()
  const at = (i: number) => (i / cells) * 2 * PATCH - PATCH
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const x = at(i), z = at(j), k = j * n + i
    toWorld(x, z, h(x, z), v).toArray(pos, k * 3)
    each(x, z, k)
    if (i < cells && j < cells && Math.hypot(at(i + 0.5), at(j + 0.5)) < PATCH - 1) idx.push(k, k + n, k + 1, k + 1, k + n, k + n + 1)
  }
  const g = new BufferGeometry().setAttribute('position', new BufferAttribute(pos, 3))
  g.setIndex(idx)
  g.computeVertexNormals()
  return g
}

/** How green and how stony the sea floor is at a spot. */
export function floorOf(x: number, z: number, b = bed(x, z)): [number, number] {
  const steep = Math.hypot(bed(x + 0.8, z) - b, bed(x, z + 0.8) - b) / 0.8, out = -shore(x, z)
  return [smooth(2.6, 6, lane(x, z)) * smooth(7, plan.sea ? 15 : 11, out) * (0.25 + 0.75 * smooth(0.3, 0.55, noise(x * 0.07 + 60 + plan.shift, 2, z * 0.07))), smooth(0.75, 1.2, steep)]
}
export function makeGround() {
  const group = new Group(), cells = 240, colors = new Float32Array((cells + 1) ** 2 * 3), c = new Color()
  const g = sheet(cells, bed, (x, z, k) => {
    const b = bed(x, z)
    if (b < -1) { c.setRGB(...floorOf(x, z, b), 0); c.toArray(colors, k * 3) } else groundColor(x, z, height(x, z), c).toArray(colors, k * 3)
  })
  g.setAttribute('color', new BufferAttribute(colors, 3))
  const near = new Mesh(g, material({ ground: true }))
  near.receiveShadow = true
  group.add(near)

  // the other side of the world, coarser, tucked just under the edge of the detailed ground
  const far = ball(60), p = far.attributes.position, fc = new Float32Array(p.count * 3), v = new Vector3()
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i)
    const [x, z] = fromWorld(v), h = height(x, z), r = Math.hypot(x, z)
    toWorld(x, z, r < REACH - 26 ? -26 : h, v)
    p.setXYZ(i, v.x, v.y, v.z)
    groundColor(x, z, h, c).toArray(fc, i * 3)
  }
  far.setAttribute('color', new BufferAttribute(fc, 3))
  far.computeVertexNormals()
  group.add(new Mesh(far, material({ far: true })), new Mesh(hills(), material({ far: true })))
  group.children.forEach((m, i) => { m.renderOrder = i + 1 }) // after what stands on it, which hides a good part of it
  return group
}
/** The countryside around town, coarser with every step outwards, so there is land all the way to the horizon. */
const REACH = 560
function hills() {
  const round = 190, rows = 46, pos: number[] = [], cs: number[] = [], idx: number[] = [], v = new Vector3(), c = new Color()
  for (let j = 0; j <= rows; j++) for (let i = 0; i < round; i++) {
    const r = (PATCH - 5) * (REACH / (PATCH - 5)) ** (j / rows), a = (i / round) * 6.28319, x = Math.cos(a) * r, z = Math.sin(a) * r, h = height(x, z), k = j * round + i, on = j * round + ((i + 1) % round)
    toWorld(x, z, j ? h : h - 0.6, v); pos.push(v.x, v.y, v.z)
    groundColor(x, z, h, c); cs.push(c.r, c.g, c.b)
    if (j < rows) idx.push(k, on, k + round, on, on + round, k + round)
  }
  const g = new BufferGeometry().setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)).setAttribute('color', new BufferAttribute(new Float32Array(cs), 3))
  g.setIndex(idx); g.computeVertexNormals()
  return g
}
export function ball(detail: number) {
  const g = new IcosahedronGeometry(R, detail)
  g.deleteAttribute('uv'); g.deleteAttribute('normal')
  const m = mergeVertices(g, 1e-3)
  m.translate(0, -R, 0)
  return m
}

/** The other cities, still grey, spread evenly over the rest of the world's land. */
export function makeSky() {
  const u = { uSun: uniforms.uSunDir, uSpace: { value: 0 }, uClear: uniforms.uClear, uDusk: uniforms.uDusk, uGold: uniforms.uGold, uNight: uniforms.uNight }
  const sky = new Mesh(new IcosahedronGeometry(1, 4), new ShaderMaterial({
    uniforms: { ...uniforms, uSpace: u.uSpace }, side: BackSide, depthWrite: false,
    vertexShader: 'varying vec3 vD; void main(){ vD = position; vec4 p = projectionMatrix * mat4(mat3(viewMatrix)) * vec4(position, 1.); gl_Position = p.xyww; }',
    fragmentShader: `${QUICK} ${SKY_GLSL} ${DUSK_GLSL} varying vec3 vD; uniform vec3 uSunDir; uniform float uSpace, uRed, uMoon;
      float h3(vec3 p){ return fract(sin(dot(p, vec3(127.1,311.7,74.7))) * 43758.5); }
      float heap(vec2 p){ return soft(p) * .5 + soft(p * 2.1 + 7.) * .27 + soft(p * 4.3 + 3.) * .15 + soft(p * 9.1) * .08; }
      void main(){ vec3 d = normalize(vD); float e = dot(d, normalize(cameraPosition + vec3(0., ${R.toFixed(1)}, 0.))), s = max(dot(d, uSunDir), 0.);
        float eve = smoothstep(.45, .95, uClear) * (1. - uSpace) * uEve, dull = 1. - eve; vec3 c = airColor(e, dot(d, uSunDir));
        float up_ = max(length(cameraPosition + vec3(0., ${R.toFixed(1)}, 0.)) - ${R.toFixed(1)}, 0.), dip = min(sqrt(2. * up_ / ${R.toFixed(1)}), 1.) * .92, rise = (e + dip) / (1. + dip); // the higher you are, the lower the horizon sinks
        if (eve > 0.) c = mix(c, skyMap(d, max(rise, 0.), 0.), eve * (1. - .85 * uDusk));
        if (uSpace < .98 && e > 0. && dull > .01) { vec3 clean_ = c;
          vec3 warm = mix(vec3(1.16,1.02,.82), vec3(1.1,.48,.34), uDusk), shade = mix(c, mix(vec3(.60,.74,.84), vec3(.30,.20,.38), uDusk), .6); float drift = uTime * .0035;
          // high up: thin wisps of ice, combed by the wind
          vec2 p = d.xz / (e + .16) * 1.25 + vec2(drift * 1.6, 0.); vec2 w = vec2(soft(p * .8), soft(p * .8 + 9.)) - .5; vec2 h = vec2(p.x * .9 + p.y * .5, p.y * 1.9 - p.x * .8) + w * 1.5;
          float wisp = heap(h * vec2(.7, 1.7)) * .7 + soft(h * vec2(2.3, 13.) + w * 3.) * .3, many = smoothstep(.40, .68, soft(p * .42 + 21.) * .7 + soft(p * 1.1) * .3); wisp = smoothstep(.44, .84, wisp) * many * smoothstep(.05, .30, e);
          c = mix(c, mix(vec3(.93,.97,1.0) * mix(1., .55, uDusk), warm, .25 + .75 * pow(s, 2.5)) * (1. + pow(s, 9.) * .6), wisp * .62 * uClear);
          // far off: a bank of cloud along the horizon, bright where the sun gets at it
          float a = atan(d.z, d.x), top = .035 + .17 * pow(soft(vec2(a * 1.6 + 4. + drift, 2.)) * .65 + soft(vec2(a * 4.3 + drift, 8.)) * .35, 2.) * 1.5; vec2 q = vec2(a * 9. + drift * 6., e * 26.);
          float puff = heap(q), lit = heap(q + vec2(0., .55)) , body = smoothstep(.0, .035, top - e + (puff - .5) * .10) * smoothstep(-.005, .03, e);
          vec3 cloud = mix(shade, mix(vec3(.97,.985,1.) * mix(1., .6, uDusk), warm, .3 + .5 * pow(s, 2.)), smoothstep(-.10, .13, puff - lit + (e / max(top, .01) - .55) * .22)); c = mix(c, mix(cloud, airColor(0., s), .42), body * .72 * mix(.35, 1., uClear)); c = mix(clean_, c, dull); }
        float ranges = smoothstep(95., 45., up_); if (ranges > 0. && rise < .22) { float e = rise; // mountains far away, each row paler than the one before it
          vec2 ring = d.xz / max(length(d.xz), 1e-4), tw = vec2(-ring.y, ring.x); vec3 air_ = mix(c, airColor(.0, dot(d, uSunDir)), .55);
          for (int i = 0; i < 3; i++) { float fi = float(i); vec2 q = ring * (2.3 + fi * 1.5) + fi * 17.3; float r1 = soft(q * 1.1), r2 = 1. - abs(soft(q * 3.1 + 5.) * 2. - 1.), r3 = 1. - abs(soft(q * 7.3 + 9.) * 2. - 1.), r4 = soft(q * 19.) * .6 + soft(q * 43.) * .4;
            float much = smoothstep(.25, .80, r1), top = mix(.150, .012, fi * .5) * much * (.55 + .45 * r2) + (r3 * .018 + r4 * .009) * (.35 + .65 * much) - .060 - fi * .014, on = smoothstep(.0014, -.0014, e - top); if (on <= 0.) continue;
            float down = top - e, az = atan(d.x, d.z), side = sign(dot(tw, uSunDir.xz)); vec2 m_ = vec2(az * (15. + fi * 6.) + soft(vec2(az * 9., e * 30.)) * 1.2, e * (34. + fi * 12.) + fi * 7.), o_ = vec2(.30 * side, -.22);
            #define RIDGE(p) ((1. - abs(soft(p) * 2. - 1.)) * .55 + (1. - abs(soft((p) * 2.3 + 4.) * 2. - 1.)) * .29 + soft((p) * 5.9) * .16)
            float rib = .5 + (RIDGE(m_) - RIDGE(m_ + o_)) * 1.25, face = clamp(.44 + (rib - .5) * 1.5, 0., 1.);
            vec3 rock = mix(vec3(.17,.20,.32), vec3(.62,.44,.40), face); rock = mix(rock, mix(vec3(.45,.50,.68), vec3(1.0,.80,.66), face), smoothstep(.035, .085, e + (rib - .5) * .05) * .7);
            rock = mix(mix(vec3(.30,.38,.50), vec3(.66,.72,.78), face), rock, uGold); rock = nightly(rock); rock = mix(vec3(dot(rock, vec3(.3,.5,.2))) * vec3(.9,.75,.55), rock, smoothstep(.4, .9, uClear));
            c = mix(c, mix(rock, air_, clamp(.72 - fi * .15 + smoothstep(.0, .11, down) * .28, 0., 1.)), on * ranges); } }
        vec3 disc = uMoon > .5 ? vec3(.80,.88,1.) * (pow(s, 900.) * .16 + smoothstep(.99955, .99966, s) * (.95 + .5 * (soft(d.xz * 190.) - .5))) * uNight : mix(vec3(1.,.86,.62), vec3(1.,.52,.24), uRed) * (pow(s, 700.) * 1.1 + smoothstep(.99962, .99982, s) * 9.) * (1. - uNight);
        c += disc * mix(.25, 1., uClear) * (1. - .55 * uDusk) * smoothstep(.04, .07, e);
        vec3 g = floor(d * 130.); float st = step(.9965, h3(g)) * smoothstep(.55, .1, length(fract(d * 130.) - .5));
        vec3 sp = mix(vec3(.004,.008,.024), vec3(.014,.012,.05), d.y * .5 + .5) + st * vec3(.8,.85,1.) * 1.3;
        c += st * smoothstep(.12, .5, e) * max(uDusk, uNight * mix(.15, 1., uClear)) * (.7 + .3 * sin(uTime * 1.7 + g.x + g.y * 3.)) * vec3(.75,.8,1.);
        gl_FragColor = vec4(mix(c, sp, uSpace), 1.);
        #include <colorspace_fragment>
      }`,
  }))
  sky.renderOrder = 9 // last of the solid things, so none of it is painted where something stands in front
  sky.frustumCulled = false
  // the thin glowing shell of air you see from space
  const air = new Mesh(new IcosahedronGeometry(R * 1.09, 24), new ShaderMaterial({
    uniforms: u, side: BackSide, transparent: true, depthWrite: false, blending: AdditiveBlending,
    vertexShader: 'varying vec3 vN, vP; void main(){ vN = normalize(position); vP = (modelMatrix * vec4(position,1.)).xyz; gl_Position = projectionMatrix * viewMatrix * vec4(vP,1.); }',
    fragmentShader: `varying vec3 vN, vP; uniform float uSpace, uClear; uniform vec3 uSun;
      void main(){ float f = clamp(dot(normalize(vP - cameraPosition), vN), 0., 1.); float g = pow(smoothstep(0., .46, f), 2.4);
        gl_FragColor = vec4(mix(vec3(.75,.42,.18), vec3(.35,.7,1.), uClear * .8 + .1) * g * (.35 + .8 * smoothstep(-.4, .7, dot(vN, uSun))), uSpace); }`,
  }))
  air.position.y = -R
  return { sky, air, u }
}
export const clearness = (progress: number) => smooth(0.02, 0.75, clamp(progress))
