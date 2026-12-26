// The ground, the sea, the stream, the sky, and the rest of the still-choked planet.
import { AdditiveBlending, BackSide, BufferAttribute, BufferGeometry, Color, Group, IcosahedronGeometry, InstancedMesh, Matrix4, Mesh, ShaderMaterial, Vector3 } from 'three'
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js'
import { PATCH, R, clamp, coast, fromWorld, height, noise, smooth, stand, streamX, toWorld } from './globe.ts'
import { GLSL, HAZE_GLSL, material, setWide, thin, uniforms } from './heal.ts'
import { CITIES, PLAZA, roadDistance } from './layout.ts'
import { plan, raw } from './plan.ts'
import { Shape } from './shape.ts'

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
  const d = coast(x) - z, n = noise(x * 0.11 + 40 + plan.shift, 1, z * 0.11 + 40), fine = noise(x * 0.5, 7, z * 0.5)
  out.copy(GRASS[0]).lerp(GRASS[1], smooth(0.4, 0.75, n)).lerp(GRASS[2], smooth(0.6, 0.95, fine) * 0.5)
  // gold on the open slopes, olive green where there is water and shade
  const damp = Math.max(smooth(9, 4, Math.abs(x - streamX(z)) + (fine - 0.5) * 3), smooth(0.64, 0.7, noise(x * 0.075 + 9 + plan.shift, 5, z * 0.075 + 3)) * 0.8)
  out.lerp(c2.copy(LUSH[0]).lerp(LUSH[1], smooth(0.35, 0.7, fine)), damp)
  if (Math.hypot(x, z) < 126) {
    out.lerp(SAND, smooth(10.5, 8.5, d + (n - 0.5) * 3))
    out.lerp(WET, smooth(1.6, -0.5, d))
    if (plan.islet && d < 0) out.lerp(ROCK, smooth(-0.4, 0.5, h))
    road ??= roadDistance(x, z)
    if (road < 3) out.lerp(PATH, smooth(1.75, 1.25, road + (fine - 0.5) * 0.5))
    const p = Math.hypot(x - PLAZA.x, z - PLAZA.z)
    if (p < 8) out.lerp(PLAZA_C, smooth(PLAZA.r + 0.3, PLAZA.r - 0.3, p))
    out.lerp(BED, smooth(2.6, 1.8, Math.abs(x - streamX(z))) * smooth(-2, 4, d))
  } else out.lerp(SAND, smooth(1.6, 0.4, h))
  if (h > 2.2) { // orange clay shows where the land is steep
    const steep = Math.hypot(height(x + 1.5, z) - h, height(x, z + 1.5) - h) / 1.5
    out.lerp(CLAY, smooth(0.6, 0.8, steep + (fine - 0.5) * 0.25))
  }
  return out.lerp(ROCK, smooth(19, 27, h) * 0.7)
}

/** A flat square grid wrapped onto the planet, trimmed to a circle. */
function sheet(cells: number, h: (x: number, z: number) => number, each: (x: number, z: number, i: number) => void) {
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

export function makeGround() {
  const group = new Group(), cells = 240, colors = new Float32Array((cells + 1) ** 2 * 3), c = new Color()
  const g = sheet(cells, height, (x, z, k) => groundColor(x, z, height(x, z), c).toArray(colors, k * 3))
  g.setAttribute('color', new BufferAttribute(colors, 3))
  const near = new Mesh(g, material({ ground: true }))
  near.receiveShadow = true
  group.add(near)

  // the other side of the world, coarser, tucked just under the edge of the detailed ground
  const far = ball(60), p = far.attributes.position, fc = new Float32Array(p.count * 3), v = new Vector3()
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i)
    const [x, z] = fromWorld(v), h = height(x, z), r = Math.hypot(x, z)
    toWorld(x, z, r < REACH - 26 ? -16 : h, v)
    p.setXYZ(i, v.x, v.y, v.z)
    groundColor(x, z, h, c).toArray(fc, i * 3)
  }
  far.setAttribute('color', new BufferAttribute(fc, 3))
  far.computeVertexNormals()
  group.add(new Mesh(far, material({ far: true })), new Mesh(hills(), material({ far: true })))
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
function ball(detail: number) {
  const g = new IcosahedronGeometry(R, detail)
  g.deleteAttribute('uv'); g.deleteAttribute('normal')
  const m = mergeVertices(g, 1e-3)
  m.translate(0, -R, 0)
  return m
}

export function makeWater() {
  const mat = new ShaderMaterial({
    uniforms: { ...uniforms, uSun: { value: new Vector3() } },
    vertexShader: `attribute float aDepth; varying float vDepth; varying vec3 vAt; varying vec3 vView; varying float vFar;
      void main(){ vDepth = aDepth; vAt = position; vec4 mv = modelViewMatrix * vec4(position,1.); vFar = length(mv.xyz); vView = cameraPosition - position; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `${GLSL}\n${HAZE_GLSL}
      varying float vDepth; varying vec3 vAt; varying vec3 vView; varying float vFar; uniform vec3 uSun;
      float h2(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5); }
      float n2(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y); }
      // rounded cells that drift and breathe; x is the distance to the nearest edge
      float cells(vec2 p){ vec2 i = floor(p), f = fract(p); float a = 9., b = 9.;
        for (int y = -1; y < 2; y++) for (int x = -1; x < 2; x++) { vec2 o = vec2(float(x), float(y)); float k = h2(i + o); vec2 w = o + .5 + .38 * sin(uTime * .35 + 6.28 * vec2(k, fract(k * 17.3))) - f; float d = dot(w, w); if (d < a) { b = a; a = d; } else if (d < b) b = d; }
        return sqrt(b) - sqrt(a); }
      void main(){
        vec2 q = townXZ(vAt); float hl = smoothstep(.05, .7, length(q) > 146. ? wideOf(vAt) : healOf(q)), t = uTime, near = smoothstep(210., 70., vFar);
        vec3 up = normalize(vAt + vec3(0., ${R.toFixed(1)}, 0.)), v = normalize(vView);
        float w = n2(q * vec2(.32, .6) + vec2(t * .2, t * .12)) * .6 + n2(q * vec2(.9, 1.7) - vec2(t * .16, -t * .24)) * .4;
        float dep = vDepth + (w - .5) * .45;
        // grey-teal over the sand, then aqua, then a deep clear blue
        vec3 clean = mix(vec3(.36,.52,.47), vec3(.15,.41,.43), smoothstep(.05, 1.5, dep));
        clean = mix(clean, vec3(.055,.235,.40), smoothstep(1.3, 4.6, dep));
        clean *= 1. + (smoothstep(.55, .6, w) * .07 - smoothstep(.42, .37, w) * .08) * near;
        // the bay is mirrored in it, wobbling with the ripples
        vec3 n = normalize(up + vec3(n2(q * vec2(.8, 2.2) + t * .3) - .5, 0., n2(q * vec2(.7, 2.6) - t * .25 + 9.) - .5) * .16);
        vec3 rd = reflect(-v, n); float rise = max(dot(rd, up), .04); vec2 rh = normalize((rd - up * dot(rd, up)).xz + 1e-5) * sqrt(max(0., 1. - rise * rise));
        float fres = pow(1. - clamp(dot(v, up), 0., 1.), 3.);
        vec3 mirror = mix(uHaze, vec3(.30,.62,.80), smoothstep(.05, .5, rise));
        if (near > 0.) for (int i = 1; i < 12; i++) { float s = float(i * i) * .34; vec2 p = (q + rh * s) / ${(PATCH * 2).toFixed(1)} + .5; vec4 tall = texture2D(uTall, p); float grown = tall.g > tall.r ? texture2D(uHeal, p).r : 1.; if (texture2D(uLay, p).r + tall.a * 32. * grown > rise * s + .1) { mirror = mix(mirror, mix(texture2D(uPaint, p).rgb, tall.rgb, step(.02, tall.a)) * .62, near); break; } }
        clean = mix(clean, mirror, clamp(fres * .8 + .08, 0., .7));
        vec3 dirty = mix(vec3(.25,.21,.13), vec3(.085,.085,.08), smoothstep(.2, 3., dep));
        float oil = smoothstep(.5, .62, n2(q * vec2(.09, .2) + w * .5 + t * .02)) * (1. - hl);
        dirty = mix(dirty, .075 + vec3(.05,.035,.06) * cos(6.28 * (w * 1.5 + vec3(0.,.33,.67))), oil * .75);
        vec3 c = mix(dirty, clean, hl);
        // foam: a solid white sheet at the sand that breaks into rounded holes, then loops, then crumbs
        float swell = vDepth + sin(t * .5 + q.x * .07) * .22 + (n2(q * .16 + t * .04) - .5) * 1.5;
        float thick = smoothstep(1.75, .02, swell);
        if (thick > 0. || w > .62) {
          float e = cells(q * vec2(.42, .72) + (w - .5) * .5), wide = thick * thick * 1.05 + .012;
          float loops = smoothstep(wide + .025, wide, e) * step(.02, thick);
          float crumbs = smoothstep(.05, .03, e) * smoothstep(.64, .7, n2(q * .21 + t * .05)) * smoothstep(5.5, 2., vDepth);
          c = mix(c, mix(vec3(.42,.37,.27), vec3(.93,.96,.96), hl), max(loops, crumbs) * mix(.55, 1., hl) * mix(.35, 1., near));
        }
        // glitter under the sun
        vec3 hv = normalize(v + uSun); float spark = pow(max(dot(n, hv), 0.), 90.) * smoothstep(.62, .7, n2(q * vec2(2., 5.) + t * .9));
        c += vec3(1.,.97,.88) * spark * hl * 1.6 * near;
        c *= .3 + .75 * smoothstep(-.25, .5, dot(up, uSun));
        gl_FragColor = vec4(hazed(c, vFar), 1.);
        #include <colorspace_fragment>
      }`,
  })
  const depth = new Float32Array(151 * 151), group = new Group()
  const near = sheet(150, () => 0, (x, z, k) => { depth[k] = Math.max(0, -height(x, z)) })
  near.setAttribute('aDepth', new BufferAttribute(depth, 1))
  const far = ball(48), p = far.attributes.position, fd = new Float32Array(p.count), v = new Vector3()
  for (let i = 0; i < p.count; i++) {
    const [x, z] = fromWorld(v.fromBufferAttribute(p, i))
    fd[i] = Math.max(0, -height(x, z))
    if (Math.hypot(x, z) < PATCH - 5) { toWorld(x, z, -9, v); p.setXYZ(i, v.x, v.y, v.z) }
  }
  far.setAttribute('aDepth', new BufferAttribute(fd, 1))
  group.add(new Mesh(near, mat), new Mesh(far, mat))

  // the stream: a ribbon that follows its bed down from the hills
  const sp: number[] = [], si: number[] = [], sv: number[] = []
  let row = 0
  for (let z = -106; z < coast(streamX(20)) + 1.5; z += 1, row++) {
    const x = streamX(z), h = Math.max(0.03, height(x, z) + 0.42)
    for (const s of [-2.7, 2.7]) { toWorld(x + s, z, h, v); sp.push(v.x, v.y, v.z); sv.push(s < 0 ? 0 : 1, z) }
    if (row) { const k = row * 2; si.push(k - 2, k, k - 1, k - 1, k, k + 1) }
  }
  const sg = new BufferGeometry().setAttribute('position', new BufferAttribute(new Float32Array(sp), 3)).setAttribute('uv', new BufferAttribute(new Float32Array(sv), 2))
  sg.setIndex(si)
  const flow = { value: 0 }
  const stream = new Mesh(sg, new ShaderMaterial({
    uniforms: { ...uniforms, uFlow: flow },
    vertexShader: 'varying vec2 vUv2; varying float vFar; varying vec3 vAt, vView; void main(){ vUv2 = uv; vAt = position; vView = cameraPosition - position; vec4 mv = modelViewMatrix * vec4(position,1.); vFar = length(mv.xyz); gl_Position = projectionMatrix * mv; }',
    fragmentShader: `${GLSL}\n${HAZE_GLSL} varying vec2 vUv2; varying float vFar; varying vec3 vAt, vView; uniform float uFlow;
      void main(){ vec2 q = townXZ(vAt); float e = abs(vUv2.x - .5) * 2., t = uTime; vec3 up = normalize(vAt + vec3(0., ${R.toFixed(1)}, 0.)), v = normalize(vView);
      float rip = soft(vec2(q.x * 1.6, q.y * .9 - t * .8)), streak = soft(vec2(q.x * 3.4, q.y * .7 - t * 1.1));
      // green and glassy, with the reeds standing on their heads in it
      vec3 rd = reflect(-v, normalize(up + vec3(rip - .5, 0., streak - .5) * .14)); float rise = max(dot(rd, up), .05); vec2 rh = normalize((rd - up * dot(rd, up)).xz + 1e-5);
      vec3 mirror = mix(uHaze, vec3(.36,.64,.76), smoothstep(.05, .5, rise));
      float reed = smoothstep(.35, 1., e + (soft(vec2(q.x * 5. + q.y * 5., 3.)) - .5) * .9);
      for (int i = 1; i < 7; i++) { float s = float(i * i) * .5; vec2 p = (q + rh * s) / ${(PATCH * 2).toFixed(1)} + .5; vec4 tall = texture2D(uTall, p); if (tall.a * 32. * texture2D(uHeal, p).r > rise * s + .6) { mirror = tall.rgb * .6; break; } }
      mirror = mix(mirror, vec3(.13,.19,.08), reed * .85);
      vec3 clean = mix(vec3(.14,.25,.17), mirror, .62);
      float weed = smoothstep(.54, .6, soft(q * vec2(.7, .35)) * .7 + e * .3); clean = mix(clean, vec3(.16,.21,.07) * (1. + smoothstep(.5, .56, soft(q * 4.)) * .35), weed * .8);
      clean = mix(clean, vec3(.80,.88,.86), smoothstep(.79, .82, streak) * (1. - weed) * .7);
      float s = sin(vUv2.y * 1.6 - t * 2.2 + sin(vUv2.x * 9.) * 1.3) * .5 + .5;
      vec3 dirty = mix(vec3(.2,.19,.08), vec3(.36,.36,.1), smoothstep(.7, 1., s));
      gl_FragColor = vec4(hazed(mix(dirty, clean, uFlow), vFar), 1.);
      #include <colorspace_fragment>
      }`,
  }))
  group.add(stream)
  return { group, flow, sun: mat.uniforms.uSun.value as Vector3 }
}

/** The other cities, still grey, spread evenly over the rest of the world's land. */
export function makeFarCities() {
  const K = R / 340, flat = new Shape(), tower = new Shape(), rand = raw(99)
  flat.box('#a8a096', [0, 2, 0], [3.4, 6, 3.4]).box('#8f887f', [3.2, 1.2, 0.6], [2.6, 4.4, 2.8]).box('#b5aca0', [0.4, 1, 3.4], [3.8, 3.8, 2.4]).tube('#7b6f66', [-3, 3, -1.6], 0.7, 9, 0.5, 7)
  tower.box('#9d978f', [0, 3.4, 0], [2.6, 8.8, 2.6])
  for (let i = 0; i < 5; i++) tower.box('#6f6b68', [0, 0.9 + i * 1.45, 0], [2.7, 0.5, 2.7])
  tower.box('#8a837b', [0.5, 8, 0.4], [1, 0.8, 1])
  const spots: { x: number; z: number; d: Vector3; big: number }[] = [], here = new Vector3(0, 1, 0), goal = CITIES - 1
  for (let gap = 0.26; spots.length < goal && gap > 0.08; gap *= 0.94) for (let i = 0; i < 1400 && spots.length < goal; i++) {
    const r = Math.acos(rand() * 2 - 1) * R, a = rand() * 6.283, x = Math.cos(a) * r, z = Math.sin(a) * r
    if (r < 178 * K || height(x, z) < 1.1) continue
    const d = toWorld(x, z, 0, new Vector3()); d.y += R; d.normalize()
    if (d.angleTo(here) < 0.5 || spots.some((o) => o.d.angleTo(d) < gap)) continue
    spots.push({ x, z, d, big: 0.7 + rand() * 0.9 })
  }
  // the nearest to Marisol Bay heal first, so the green spreads out from there
  spots.sort((a, b) => a.d.angleTo(here) - b.d.angleTo(here))
  const woods: Matrix4[] = [], owner: number[] = []
  const lists: Matrix4[][] = [[], []], side = new Vector3(), other = new Vector3(), at = new Vector3()
  for (const [k, o] of spots.entries()) {
    side.set(o.d.z, 0, -o.d.x); if (side.lengthSq() < 1e-4) side.set(1, 0, 0); side.normalize(); other.crossVectors(o.d, side)
    for (let i = 0, n = Math.round(30 * o.big) + 12; i < n; i++) {
      const q = Math.sqrt(rand()), a = rand() * 6.283, reach = (20 * o.big + 6) * K
      at.copy(o.d).multiplyScalar(R).addScaledVector(side, Math.cos(a) * q * reach).addScaledVector(other, Math.sin(a) * q * reach).normalize().multiplyScalar(R)
      at.y -= R
      const [x, z] = fromWorld(at), h = height(x, z)
      if (h < 0.9) continue
      const tall = 0.6 + (1 - q) ** 1.5 * 3.4 * o.big * (0.5 + rand())
      lists[tall > 1.25 ? 1 : 0].push(stand(x, z, h - 0.5, rand() * 6.3, (0.75 + rand() * 0.5) * K, tall * K, (0.75 + rand() * 0.5) * K))
    }
    // the trees that move in once this city has healed
    for (let i = 0; i < 34; i++) {
      const q = Math.sqrt(rand()), a = rand() * 6.283, reach = (20 * o.big + 14) * K
      at.copy(o.d).multiplyScalar(R).addScaledVector(side, Math.cos(a) * q * reach).addScaledVector(other, Math.sin(a) * q * reach).normalize().multiplyScalar(R)
      at.y -= R
      const [x, z] = fromWorld(at), h = height(x, z)
      if (h < 0.9) continue
      woods.push(stand(x, z, h - 0.3, rand() * 6.3, (0.9 + rand() * 0.9) * K)); owner.push(k)
    }
  }
  let healedCities = 0
  const group = new Group(), tree = new Shape().tube('#8a7a68', [0, 0.8, 0], 0.3, 2.6, 0.2, 5).ball('#5f7a45', [0, 3.2, 0], [2.3, 1.7, 2.3]).ball('#86994f', [1.1, 4.1, 0.5], [1.5, 1.2, 1.5])
  const trees = new InstancedMesh(tree.build(), material(), woods.length)
  woods.forEach((t, i) => trees.setMatrixAt(i, t))
  trees.frustumCulled = false
  thin(trees, woods, (_h, i) => owner[i] < healedCities)
  group.add(trees);
  [flat, tower].forEach((s, k) => {
    const m = new InstancedMesh(s.build(), material(), lists[k].length)
    lists[k].forEach((t, i) => m.setMatrixAt(i, t))
    m.frustumCulled = false
    thin(m, lists[k], () => true)
    group.add(m)
  })
  return { group, count: spots.length + 1, heal(n: number) { healedCities = n; setWide(spots.slice(0, n).map((o) => o.d)) } }
}

export function makeSky() {
  const u = {
    uUp: { value: new Vector3(0, 1, 0) }, uSun: { value: new Vector3() }, uSpace: { value: 0 }, uClear: { value: 0 },
  }
  const sky = new Mesh(new IcosahedronGeometry(1, 4), new ShaderMaterial({
    uniforms: u, side: BackSide, depthWrite: false, depthTest: false,
    vertexShader: 'varying vec3 vD; void main(){ vD = position; vec4 p = projectionMatrix * mat4(mat3(viewMatrix)) * vec4(position, 1.); gl_Position = p.xyww; }',
    fragmentShader: `varying vec3 vD; uniform vec3 uUp, uSun; uniform float uSpace, uClear;
      float h3(vec3 p){ return fract(sin(dot(p, vec3(127.1,311.7,74.7))) * 43758.5); }
      void main(){ vec3 d = normalize(vD); float e = dot(d, uUp);
        vec3 lo = mix(vec3(.44,.30,.19), vec3(.66,.89,.91), uClear), mid = mix(vec3(.36,.27,.20), vec3(.30,.68,.86), uClear), hi = mix(vec3(.19,.15,.13), vec3(.11,.45,.78), uClear);
        float mid1 = 1. - abs(uClear * 2. - 1.); lo = mix(lo, vec3(.88,.66,.38), mid1 * .75); mid = mix(mid, vec3(.55,.62,.62), mid1 * .7);
        vec3 c = mix(lo, mid, smoothstep(-.12, .15, e)); c = mix(c, hi, smoothstep(.2, .95, e));
        float s = max(dot(d, uSun), 0.); c += vec3(1.,.8,.5) * (pow(s, 7.) * .16 + pow(s, 420.) * mix(.35, 1.4, uClear));
        vec3 g = floor(d * 130.); float st = step(.9965, h3(g)) * smoothstep(.55, .1, length(fract(d * 130.) - .5));
        vec3 sp = mix(vec3(.004,.008,.024), vec3(.014,.012,.05), d.y * .5 + .5) + st * vec3(.8,.85,1.);
        gl_FragColor = vec4(mix(c, sp, uSpace), 1.);
        #include <colorspace_fragment>
      }`,
  }))
  sky.renderOrder = -10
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
