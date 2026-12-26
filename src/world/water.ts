// The sea and the stream. Waves roll in as sheets of foam with round holes, and anything standing in the water wears a ring of it.
import { Box3, BufferAttribute, BufferGeometry, DataTexture, Group, LinearFilter, Mesh, RedFormat, ShaderMaterial, UnsignedByteType, Vector3, type Object3D } from 'three'
import { PATCH, R, coast, fromWorld, height, streamX, toWorld } from './globe.ts'
import { ball, sheet } from './ground.ts'
import { GLSL, HAZE_GLSL, uniforms } from './heal.ts'

const SIDE = (PATCH * 2).toFixed(1), UP = `normalize(vAt + vec3(0., ${R.toFixed(1)}, 0.))`
/** How far foam gathers around a post or a rock. */
const RING = 2.6

/** Finds everything that breaks the surface, and maps how close each spot of sea is to it. */
function edges(town: Object3D[], skip: Object3D) {
  const N = 512, px = new Uint8Array(N * N), k = N / (2 * PATCH), reach = Math.ceil(RING * k), at = [new Vector3(), new Vector3(), new Vector3()], hits = new Set<number>(), box = new Box3()
  for (const part of town) part.updateMatrixWorld(true), part.traverse((o) => {
    const m = o as Mesh
    if (!m.isMesh || o === skip || (m as unknown as { isInstancedMesh?: boolean }).isInstancedMesh) return
    // most of town is far from the sea, so whole neighbourhoods are passed over at once
    if (!m.geometry.boundingBox) m.geometry.computeBoundingBox()
    box.copy(m.geometry.boundingBox!).applyMatrix4(m.matrixWorld)
    let sea = false
    for (let x = box.min.x; !sea; x = Math.min(x + 4, box.max.x)) { sea = coast(x) - box.max.z < 1; if (x >= box.max.x) break }
    if (!sea) return
    const p = m.geometry.attributes.position, idx = m.geometry.index, n = idx ? idx.count : p.count
    for (let i = 0; i < n; i += 3) {
      let low = 1e9, high = -1e9
      for (let j = 0; j < 3; j++) {
        const v = at[j].fromBufferAttribute(p, idx ? idx.getX(i + j) : i + j).applyMatrix4(m.matrixWorld), h = v.y + (v.x * v.x + v.z * v.z) / (2 * R)
        low = Math.min(low, h); high = Math.max(high, h)
      }
      if (low > 0.15 || high < -0.15) continue
      // walk over the triangle in steps finer than the map
      const steps = Math.min(24, Math.ceil(Math.max(at[0].distanceTo(at[1]), at[0].distanceTo(at[2]), at[1].distanceTo(at[2])) * k * 1.2))
      for (let a = 0; a <= steps; a++) for (let b = 0; b <= steps - a; b++) {
        const s = a / steps, t = b / steps, w = 1 - s - t, x = at[0].x * w + at[1].x * s + at[2].x * t, y = at[0].y * w + at[1].y * s + at[2].y * t, z = at[0].z * w + at[1].z * s + at[2].z * t
        if (Math.abs(y + (x * x + z * z) / (2 * R)) > 0.3 || coast(x) - z > 1) continue
        const u = Math.floor((x + PATCH) * k), v = Math.floor((z + PATCH) * k)
        if (u >= 0 && v >= 0 && u < N && v < N) hits.add(v * N + u)
      }
    }
  })
  for (const h of hits) {
    const u = h % N, v = (h - u) / N
    for (let j = -reach; j <= reach; j++) for (let i = -reach; i <= reach; i++) {
      const a = u + i, b = v + j, near = 255 * (1 - Math.hypot(i, j) / k / RING)
      if (a >= 0 && b >= 0 && a < N && b < N && near > px[b * N + a]) px[b * N + a] = near
    }
  }
  const t = new DataTexture(px, N, N, RedFormat, UnsignedByteType)
  t.magFilter = t.minFilter = LinearFilter; t.unpackAlignment = 1; t.needsUpdate = true
  return t
}

// Each wave is one turn of `roll`, 0 at its front and growing behind it. Used to lift the water and to lay the foam.
const ROLL = /* glsl */ `
float roll(vec2 q, float out_){ return out_ / 8.5 + uTime * .075 + (soft(q * .045) - .5) * 1.5; }
float lap(vec2 q, float out_){ return (sin(uTime * .47 + (soft(q * .045) - .5) * 9.) * .075 + sin(uTime * .29 + q.x * .05) * .04) * uWind * smoothstep(26., 4., out_); }`

export function makeWater(town: Object3D[], skip: Object3D) {
  const mat = new ShaderMaterial({
    uniforms: { ...uniforms, uSun: { value: new Vector3() }, uEdge: { value: edges(town, skip) } },
    vertexShader: `${GLSL}\n${ROLL}
      attribute float aDepth; varying float vDepth; varying vec3 vAt; varying vec3 vView; varying float vFar;
      void main(){ vAt = position; vec2 q = townXZ(position); float lift = length(q) < ${(PATCH - 12).toFixed(1)} ? lap(q, max(aDepth, 0.) / .24) : 0.;
        vec3 p = position + ${UP} * lift; vDepth = aDepth + lift; vec4 mv = modelViewMatrix * vec4(p,1.); vFar = length(mv.xyz); vView = cameraPosition - p; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `${GLSL}\n${HAZE_GLSL}\n${ROLL}
      varying float vDepth; varying vec3 vAt; varying vec3 vView; varying float vFar; uniform vec3 uSun; uniform sampler2D uEdge;
      vec2 spot(vec2 i){ float k = speck(i); return .5 + .33 * sin(uTime * .3 + 6.28 * vec2(k, fract(k * 17.3))); }
      // round cells that drift and breathe: x is the distance to the nearest middle, y to the edge between two
      vec2 cells(vec2 p){ vec2 i = floor(p), f = fract(p); float a = 9., b = 9.;
        for (int y = -1; y < 2; y++) for (int x = -1; x < 2; x++) { vec2 o = vec2(float(x), float(y)), w = o + spot(i + o) - f; float d = dot(w, w); if (d < a) { b = a; a = d; } else if (d < b) b = d; }
        return vec2(sqrt(a), sqrt(b) - sqrt(a)); }
      void main(){
        vec2 q = townXZ(vAt); float home = step(length(q), 146.), hl = smoothstep(.05, .7, home < .5 ? wideOf(vAt) : healOf(q)), t = uTime, near = smoothstep(230., 80., vFar);
        vec3 up = ${UP}, v = normalize(vView);
        float w = soft(q * vec2(.32, .6) + vec2(t * .2, t * .12)) * .6 + soft(q * vec2(.9, 1.7) - vec2(t * .16, -t * .24)) * .4;
        float dep = max(vDepth, 0.), out_ = dep / .24, wob = dep + (w - .5) * .4;
        // you see the sand through the first steps of it, then green, teal and a deep clear blue
        vec3 sand = home > .5 ? texture2D(uPaint, q / ${SIDE} + .5).rgb : vec3(.62,.5,.32);
        vec3 clean = mix(sand * vec3(.62,.86,.76), vec3(.235,.50,.46), smoothstep(.0, 1.1, wob));
        clean = mix(clean, vec3(.10,.36,.45), smoothstep(.9, 2.7, wob));
        clean = mix(clean, vec3(.05,.225,.41), smoothstep(2.4, 5.4, wob));
        // broad flat patches of lighter and darker water
        clean *= 1. + (smoothstep(.56, .6, w) * .06 - smoothstep(.42, .38, w) * .07) * near;
        // the town is mirrored in it, wobbling with the ripples
        vec3 n = normalize(up + vec3(soft(q * vec2(.8, 2.2) + t * .3) - .5, 0., soft(q * vec2(.7, 2.6) - t * .25 + 9.) - .5) * .13);
        vec3 rd = reflect(-v, n); float rise = max(dot(rd, up), .04); vec2 rh = normalize((rd - up * dot(rd, up)).xz + 1e-5) * sqrt(max(0., 1. - rise * rise));
        float fres = pow(1. - clamp(dot(v, up), 0., 1.), 3.);
        vec3 mirror = mix(uHaze, vec3(.30,.62,.80), smoothstep(.05, .5, rise));
        if (near > 0.) for (int i = 1; i < 12; i++) { float s = float(i * i) * .34; vec2 p = (q + rh * s) / ${SIDE} + .5; vec4 tall = texture2D(uTall, p); float grown = tall.g > tall.r ? texture2D(uHeal, p).r : 1.; if (texture2D(uLay, p).r + tall.a * 32. * grown > rise * s + .1) { mirror = mix(mirror, mix(texture2D(uPaint, p).rgb, tall.rgb, step(.02, tall.a)) * .62, near); break; } }
        clean = mix(clean, mirror, clamp(fres * .8 + .05, 0., .66) * smoothstep(.0, .9, dep + .25));
        vec3 dirty = mix(vec3(.25,.21,.13), vec3(.085,.085,.08), smoothstep(.2, 3., wob));
        float oil = smoothstep(.5, .62, soft(q * vec2(.09, .2) + w * .5 + t * .02)) * (1. - hl);
        dirty = mix(dirty, .075 + vec3(.05,.035,.06) * cos(6.28 * (w * 1.5 + vec3(0.,.33,.67))), oil * .75);
        vec3 c = mix(dirty, clean, hl);

        // how much foam lies here, 0 none to 1 solid: along the sand, behind each wave, and around whatever stands in the water
        float wave = roll(q, out_), behind = fract(wave), strong = .55 + .45 * sin(floor(wave) * 2.4 + q.x * .06);
        float set_ = smoothstep(.0, .035, behind) * smoothstep(.72, .08, behind) * smoothstep(17., 6., out_) * strong;
        float beach = smoothstep(1.02, .05, dep + (soft(q * .19 + t * .03) - .5) * .8);
        float ring = home > .5 ? texture2D(uEdge, q / ${SIDE} + .5).r : 0.;
        float thick = max(max(beach, set_ * .95), smoothstep(.12, 1., ring + (w - .5) * .35) * .9);
        // and now and then a loose scrap of it further out
        thick = max(thick, smoothstep(.76, .84, soft(q * vec2(.12, .34) + vec2(t * .03, 0.))) * smoothstep(.55, .8, soft(q * vec2(.6, 1.3) - t * .05)) * .36 * home);
        // sunlight wavers over the shallow sand
        if (near > 0. && dep < 1.7 && hl > 0.) { vec2 g = cells(q * .85 + w * .7 + 40.); c += vec3(.038,.042,.028) * smoothstep(.2, .02, g.y) * smoothstep(1.7, .5, dep) * near * hl; }
        if (thick > .16) {
          vec2 e = cells(q * vec2(.5, .7) + (vec2(w, soft(q * .7 + 7.)) - .5) * .7);
          float soften = .012 + vFar * .0009, hole = mix(.86, .05, smoothstep(.16, .92, thick)), web = smoothstep(.16, .75, thick) * .24;
          float lace = max(smoothstep(hole - soften, hole + soften, e.x), smoothstep(web + soften, web - soften, e.y));
          // from far off the holes blur into an even white
          lace = mix(smoothstep(.16, 1., thick) * .8, lace, near);
          vec3 white = mix(vec3(.42,.37,.27), vec3(.92,.95,.95) - smoothstep(.55, .3, w) * .05, hl);
          c = mix(c, white, lace * mix(.55, 1., hl));
        }
        // the water stands a little darker just ahead of each wave
        c *= 1. - smoothstep(.9, 1., behind) * smoothstep(12., 4., out_) * smoothstep(.0, .5, dep) * .13 * strong * (1. - smoothstep(.2, .6, thick));
        // glitter under the sun
        vec3 hv = normalize(v + uSun); float spark = pow(max(dot(n, hv), 0.), 90.) * smoothstep(.62, .7, soft(q * vec2(2., 5.) + t * .9));
        c += vec3(1.,.97,.88) * spark * hl * 1.6 * near;
        c *= .3 + .75 * smoothstep(-.25, .5, dot(up, uSun));
        gl_FragColor = vec4(hazed(c, vFar), 1.);
        #include <colorspace_fragment>
      }`,
  })
  const cells = 200, depth = new Float32Array((cells + 1) ** 2), group = new Group()
  // the bed's real height, also just above the waterline, so the sea can creep up the sand and slide back
  const near = sheet(cells, () => 0, (x, z, k) => { depth[k] = Math.max(-1, -height(x, z)) })
  near.setAttribute('aDepth', new BufferAttribute(depth, 1))
  const far = ball(48), p = far.attributes.position, fd = new Float32Array(p.count), v = new Vector3()
  for (let i = 0; i < p.count; i++) {
    const [x, z] = fromWorld(v.fromBufferAttribute(p, i))
    fd[i] = Math.max(0, -height(x, z))
    if (Math.hypot(x, z) < PATCH - 5) { toWorld(x, z, -9, v); p.setXYZ(i, v.x, v.y, v.z) }
  }
  far.setAttribute('aDepth', new BufferAttribute(fd, 1))
  group.add(new Mesh(near, mat), new Mesh(far, mat))
  const stream = makeStream()
  group.add(stream.mesh)
  return { group, flow: stream.flow, sun: mat.uniforms.uSun.value as Vector3 }
}

/** A ribbon that follows its bed down from the hills. */
function makeStream() {
  const pos: number[] = [], idx: number[] = [], uv: number[] = [], v = new Vector3(), ACROSS = [-2.7, 0, 2.7], end = coast(streamX(20)) + 1.5
  let row = 0
  for (let z = -106; z < end; z += 1, row++) {
    const x = streamX(z), h = Math.max(0.03, height(x, z) + 0.42)
    for (const s of ACROSS) { toWorld(x + s, z, h, v); pos.push(v.x, v.y, v.z); uv.push(s / 5.4 + 0.5, end - z) }
    if (row) for (let i = 0; i < 2; i++) { const k = row * 3 + i; idx.push(k - 3, k, k - 2, k - 2, k, k + 1) }
  }
  const g = new BufferGeometry().setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)).setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2))
  g.setIndex(idx)
  const flow = { value: 0 }
  const mesh = new Mesh(g, new ShaderMaterial({
    uniforms: { ...uniforms, uFlow: flow },
    vertexShader: 'varying vec2 vUv2; varying float vFar; varying vec3 vAt, vView; void main(){ vUv2 = uv; vAt = position; vView = cameraPosition - position; vec4 mv = modelViewMatrix * vec4(position,1.); vFar = length(mv.xyz); gl_Position = projectionMatrix * mv; }',
    fragmentShader: `${GLSL}\n${HAZE_GLSL} varying vec2 vUv2; varying float vFar; varying vec3 vAt, vView; uniform float uFlow;
      void main(){ vec2 q = townXZ(vAt); float side = (vUv2.x - .5) * 5.4, e = abs(side) / 2.7, t = uTime; vec3 up = ${UP}, v = normalize(vView);
      // along the stream and across it, bent a little so nothing runs dead straight
      vec2 r = vec2(side + (soft(q * .7) - .5) * .9, vUv2.y); float fast = 1.15 - e * .55;
      float slow = soft(vec2(r.x * .9, r.y * .32 + t * .32 * fast)), quick = soft(vec2(r.x * 2.6, r.y * .5 + t * .75 * fast) + 20.);
      float bank = e + (soft(vec2(q.y * .9, side > 0. ? 3. : 8.)) - .5) * .5;
      // green and glassy, with the reeds and houses standing on their heads in it
      vec3 rd = reflect(-v, normalize(up + vec3(slow - .5, 0., quick - .5) * .07)); float rise = max(dot(rd, up), .05); vec2 rh = normalize((rd - up * dot(rd, up)).xz + 1e-5);
      vec3 mirror = mix(uHaze, vec3(.36,.64,.76), smoothstep(.05, .5, rise));
      for (int i = 1; i < 7; i++) { float s = float(i * i) * .5; vec2 p = (q + rh * s) / ${SIDE} + .5; vec4 tall = texture2D(uTall, p); if (tall.a * 32. * texture2D(uHeal, p).r > rise * s + .6) { mirror = tall.rgb * .6; break; } }
      float fres = pow(1. - clamp(dot(v, up), 0., 1.), 2.);
      vec3 clean = mix(vec3(.15,.33,.27), vec3(.27,.43,.29), smoothstep(.35, .95, bank));
      clean *= 1. - smoothstep(.55, .6, slow) * .13;
      clean = mix(clean, mirror, .1 + fres * .34);
      // reeds darken the edges, broken into blades
      float reed = smoothstep(.02, -.02, soft(vec2(q.x * 3.2 + q.y * 2.6, 3.)) * .5 + .52 - (bank - .3)); clean = mix(clean, vec3(.09,.16,.075), reed * .72);
      // flat flecks of sky carried along, and a thin white line where it meets the bank
      float fleck = smoothstep(.735, .755, quick) * smoothstep(.95, .6, bank); clean = mix(clean, vec3(.74,.87,.87), fleck * .85);
      float rim = smoothstep(.055, .035, abs(e - .8 - (soft(vec2(vUv2.y * .8 + t * .35, side > 0. ? 1. : 5.)) - .5) * .16)) * smoothstep(.42, .5, soft(vec2(vUv2.y * .55 + t * .3, side)));
      clean = mix(clean, vec3(.86,.92,.90), rim * .8);
      // it breaks up into foam where it runs into the sea
      float mouth = smoothstep(9., 1., vUv2.y); clean = mix(clean, vec3(.235,.50,.46), mouth * .7);
      clean = mix(clean, vec3(.92,.95,.95), smoothstep(.02, -.02, .78 - quick * .5 - mouth * .42) * mouth);
      float s = sin(vUv2.y * 1.6 + t * 2.2 + sin(vUv2.x * 9.) * 1.3) * .5 + .5;
      vec3 dirty = mix(vec3(.2,.19,.08), vec3(.36,.36,.1), smoothstep(.7, 1., s));
      gl_FragColor = vec4(hazed(mix(dirty, clean, uFlow), vFar), 1.);
      #include <colorspace_fragment>
      }`,
  }))
  return { mesh, flow }
}
