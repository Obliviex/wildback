// The evening sky, worked out once for each city: air that scatters the light of a low sun, heaps of cloud lit from the side, and streaks of ice high above.
// It is the backdrop, and the blurrier copies of it are what the water mirrors.
import { ClampToEdgeWrapping, Data3DTexture, DataTexture, HalfFloatType, LinearFilter, LinearMipmapLinearFilter, Mesh, OrthographicCamera, PlaneGeometry, RedFormat, RepeatWrapping, Scene, ShaderMaterial, Vector2, Vector3, WebGLRenderTarget, type WebGLRenderer } from 'three'
import { rng, smooth } from './globe.ts'
import { uniforms } from './heal.ts'

const BAKE = /* glsl */ `
precision highp float; precision highp sampler3D; varying vec2 vUv; uniform vec3 uSun; uniform float uLow, uExpose; uniform vec2 uWhere; uniform sampler2D uNoise; uniform sampler3D uVol;
const float RE = 6360e3, RA = 6420e3; const vec3 BR = vec3(5.8e-6, 13.5e-6, 33.1e-6), OZ = vec3(.65e-6, 1.88e-6, .085e-6) * 1.5; const float BM = 9e-6;
vec2 ballAt(vec3 o, vec3 d, float r){ float b = dot(o, d), c = dot(o, o) - r * r, q = b * b - c; if (q < 0.) return vec2(1e9, -1e9); q = sqrt(q); return vec2(-b - q, -b + q); }
vec3 through(vec3 p, vec3 l){ float t = ballAt(p, l, RA).y / 8.; vec2 o = vec2(0.); float z = 0.; for (int i = 0; i < 8; i++) { float h = max(0., length(p + l * t * (float(i) + .5)) - RE); o += exp(-h / vec2(8000., 1200.)) * t; z += max(0., 1. - abs(h - 25000.) / 15000.) * t; } return exp(-(BR * o.x + BM * 1.1 * o.y + OZ * z)); }
float hg(float m, float g){ return (1. - g * g) / (12.566 * pow(1. + g * g - 2. * g * m, 1.5)); }
vec3 airAt(vec3 d, vec3 l, float m){
  vec3 o = vec3(0., RE + 300., 0.); float t = ballAt(o, d, RA).y, last = 0., oz = 0.; vec3 sr = vec3(0.), sm = vec3(0.); vec2 od = vec2(0.);
  for (int i = 0; i < 32; i++) { float u = (float(i) + 1.) / 32., x = t * u * u, dt = x - last; vec3 p = o + d * (last + dt * .5); last = x; float h = max(0., length(p) - RE); vec2 k = exp(-h / vec2(8000., 1200.)) * dt; od += k; oz += max(0., 1. - abs(h - 25000.) / 15000.) * dt; vec3 T = through(p, l) * exp(-(BR * od.x + BM * 1.1 * od.y + OZ * oz)); sr += T * k.x; sm += T * k.y; }
  return 22. * (sr * BR * .0597 * (1. + m * m) * 1.35 + sm * BM * (hg(m, .76) * .85 + hg(m, .2) * .4)); }
float heap(vec3 p, float h){ // flat underneath, billowing on top
  vec2 q = p.xz + uWhere; float c = textureLod(uNoise, q * .000033 + .12, 0.).r * .64 + textureLod(uNoise, q * .00011 + .4, 0.).r * .36, t = smoothstep(.49, .70, c); if (t <= 0.) return 0.;
  float n = textureLod(uVol, p / 2600., 0.).r * .6 + textureLod(uVol, p.zxy / 870., 0.).r * .28 + textureLod(uVol, p / 290., 0.).r * .12;
  return clamp((t * smoothstep(0., .1, h) * (1. - smoothstep(.25 + .3 * t, .35 + .75 * t, h)) - (1. - n) * (.72 + .25 * h)) * 4.5, 0., 1.); }
void main(){
  float az = (vUv.x - .5) * 6.283185, el = vUv.y * vUv.y * 1.570796; vec3 d = vec3(sin(az) * cos(el), sin(el), -cos(az) * cos(el)); float m = dot(d, uSun);
  vec3 low = normalize(vec3(uSun.x, uLow, uSun.z)), c = airAt(normalize(vec3(d.x, max(d.y, .004), d.z)), low, m), sun = through(vec3(0., RE + 2500., 0.), low) * 22.;
  vec3 zen = airAt(vec3(0., 1., 0.), low, uSun.y) * 1.3 + vec3(.05, .06, .09), o = vec3(0., RE, 0.);
  { float t = ballAt(o, d, RE + 7500.).y; vec3 p = d * t; vec2 q = mat2(.83, .55, -.55, .83) * (p.xz + uWhere * 3.); q += 1700. * (textureLod(uNoise, q * .00002, 0.).rg - .5); float a = textureLod(uNoise, q * vec2(.000013, .00006), 0.).r, b = textureLod(uNoise, q * vec2(.00005, .00026), 0.).r, w = smoothstep(.47, .8, a * .68 + b * .4) * .62 * exp(-t * 7e-6);
    c = mix(c, sun * (.035 + .8 * hg(m, .6) + .1 * hg(m, .0)) + zen * .9, w); }
  { float h0 = 1700., H = 1250., t0 = ballAt(o, d, RE + h0).y, t1 = ballAt(o, d, RE + h0 + H).y, st = min(t1 - t0, 9000.) / 64., T = 1.; vec3 L = vec3(0.);
    for (int i = 0; i < 64; i++) { if (T < .02) break; vec3 p = d * (t0 + (float(i) + .5) * st); float h = (length(p + o) - RE - h0) / H; if (h > 1.) break; float r = heap(p, h); if (r < .003) continue;
      float s = 0.; for (int j = 1; j <= 5; j++) { float f = float(j * j) * 52.; s += heap(p + uSun * f + vec3(0., 14. * float(j), 0.), clamp(h + f * (uSun.y * .6 + .05) / H, 0., 1.)) * float(2 * j - 1); }
      float thick = r * .0085 * st, beer = exp(-s * .36) * .82 + .18 * exp(-s * .07); vec3 e = sun * beer * (.62 * hg(m, .68) + .1 * hg(m, .0) * 5. + .05) * (1. - .45 * exp(-r * 5.)) + zen * (.42 + .6 * h) + vec3(.16, .085, .05) * (1. - h);
      float a = exp(-thick); L += T * (1. - a) * e; T *= a; }
    float far = exp(-max(0., t0 - 6000.) * 3.2e-5); c = mix(c, c * T + L, far * smoothstep(.0, .035, d.y)); }
  // the film: from any amount of light to what fits in a picture, with a little left over so the brightest edges glow
  c = min(c, 60.) * uExpose; vec3 f = (c * (2.51 * c + .03)) / (c * (2.43 * c + .59) + .14); f = mix(vec3(dot(f, vec3(.21, .72, .07))), f, 1.12);
  f *= mix(vec3(1.), vec3(1.06, .90, 1.16), smoothstep(.34, .02, el) * .9 * smoothstep(.55, .25, uLow)); // the lowest air turns to rose rather than yellow
  // what you see is in the colours; how much brighter it really was goes along with it, so that it can also light the town
  f = max(f, 0.) * 1.04 + max(c - 3., 0.) * .03; gl_FragColor = vec4(f, clamp(dot(c, vec3(.21, .72, .07)) / max(dot(f, vec3(.21, .72, .07)), .002), .2, 16.));
}`

/** The light the whole sky throws on a surface, for every way a surface can face. Kept as how much warmer, cooler, brighter or dimmer it is than all the other ways round, so the town stays as bright as it was. */
const GATHER = /* glsl */ `
precision highp float; varying vec2 vUv; uniform sampler2D uSky, uSkyNext, uAll; uniform float uSkyMix; uniform bool uEven;
vec4 pic(vec2 at, float lod){ return mix(textureLod(uSky, at, lod), textureLod(uSkyNext, at, lod), uSkyMix); }
vec3 real(vec2 at, float lod){ vec4 c = pic(at, lod); return c.rgb * c.a; }
void main(){
  if (uEven) { vec3 all = vec3(0.); for (int i = 0; i < 32; i++) all += texture2D(uAll, vec2((float(i) + .5) / 32., vUv.y)).rgb; gl_FragColor = vec4(clamp(texture2D(uAll, vUv).rgb / max(all / 32., 1e-4), .5, 2.), 1.); return; }
  float az = (vUv.x - .5) * 6.283185, el = (vUv.y - .5) * 3.14159; vec3 n = vec3(sin(az) * cos(el), sin(el), -cos(az) * cos(el)), t = normalize(abs(n.y) > .99 ? vec3(1., 0., 0.) : cross(n, vec3(0., 1., 0.))), b = cross(n, t), sum = vec3(0.), back = real(vec2(.5), 12.) * vec3(.34, .30, .24);
  for (int i = 0; i < 96; i++) { float u = (float(i) + .5) / 96., r = sqrt(u), a = float(i) * 2.399963; vec3 d = t * r * cos(a) + b * r * sin(a) + n * sqrt(1. - u); sum += d.y > 0. ? real(vec2(atan(d.x, -d.z) / 6.283185 + .5, sqrt(asin(min(d.y, 1.)) / 1.570796)), 5.) : back; }
  gl_FragColor = vec4(sum / 96., 1.);
}`

/** Repeating lumps in three directions, like the inside of a cauliflower. */
function billows(n: number) {
  const r = rng(77), oct = ([[4, 0.6], [8, 0.27], [16, 0.13]] as const).map(([c, w]) => ({ c, w, p: Float32Array.from({ length: c * c * c * 3 }, r) })), out = new Uint8Array(n * n * n)
  let k = 0
  for (let z = 0; z < n; z++) for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    let v = 0
    for (const { c, w, p } of oct) {
      const fx = (x / n) * c, fy = (y / n) * c, fz = (z / n) * c, ix = fx | 0, iy = fy | 0, iz = fz | 0
      let m = 9
      for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) for (let d = -1; d < 2; d++) { const q = ((((iz + a + c) % c) * c + ((iy + b + c) % c)) * c + ((ix + d + c) % c)) * 3, dx = ix + d + p[q] - fx, dy = iy + b + p[q + 1] - fy, dz = iz + a + p[q + 2] - fz, e = dx * dx + dy * dy + dz * dz; if (e < m) m = e }
      v += w * Math.max(0, 1 - Math.sqrt(m))
    }
    out[k++] = Math.min(255, v * 290)
  }
  const t = new Data3DTexture(out, n, n, n)
  t.format = RedFormat; t.minFilter = t.magFilter = LinearFilter; t.wrapS = t.wrapT = t.wrapR = RepeatWrapping; t.unpackAlignment = 1; t.needsUpdate = true
  return t
}
/** Soft repeating patches, two kinds in one picture. */
function patches(n: number) {
  const px = new Uint8Array(n * n * 4), r = rng(41), layers = [4, 8, 16, 32, 64].map((c) => ({ c, a: Float32Array.from({ length: c * c }, r), b: Float32Array.from({ length: c * c }, r) }))
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    let a = 0, b = 0, w = 0.5
    for (const l of layers) {
      const u = (x / n) * l.c, v = (y / n) * l.c, i = u | 0, j = v | 0, s = (u - i) ** 2 * (3 - 2 * (u - i)), t = (v - j) ** 2 * (3 - 2 * (v - j)), i1 = (i + 1) % l.c, j1 = ((j + 1) % l.c) * l.c, j0 = j * l.c
      const at = (f: Float32Array) => (f[j0 + i] * (1 - s) + f[j0 + i1] * s) * (1 - t) + (f[j1 + i] * (1 - s) + f[j1 + i1] * s) * t
      a += at(l.a) * w; b += at(l.b) * w; w *= 0.5
    }
    px.set([Math.min(255, a * 263), Math.min(255, b * 263), 0, 255], (y * n + x) * 4)
  }
  const t = new DataTexture(px, n, n)
  t.minFilter = t.magFilter = LinearFilter; t.wrapS = t.wrapT = RepeatWrapping; t.needsUpdate = true
  return t
}

/** Paints the sky over one city, a narrow strip at a time so that nothing stutters. `where` picks which clouds drift over it. */
export function makeEvening(renderer: WebGLRenderer, where: number, small: boolean) {
  const W = small ? 1536 : 4096, H = W / 4, target = () => { const rt = new WebGLRenderTarget(W, H, { type: HalfFloatType, depthBuffer: false, generateMipmaps: false, minFilter: LinearMipmapLinearFilter, magFilter: LinearFilter }); rt.texture.wrapS = RepeatWrapping; rt.texture.wrapT = ClampToEdgeWrapping; rt.scissorTest = true; return rt }
  let front = target(), back = target(), row = -1, ready = false, mixed = 0
  const vol = billows(small ? 32 : 48), noise = patches(256), r = rng(where + 5), sunNow = new Vector3(), sunNext = new Vector3()
  const m = new ShaderMaterial({ vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }', fragmentShader: BAKE, depthTest: false, depthWrite: false, uniforms: { uSun: { value: new Vector3() }, uLow: { value: 0.1 }, uExpose: { value: 0.6 }, uWhere: { value: new Vector2(r() * 60000, r() * 60000) }, uNoise: { value: noise }, uVol: { value: vol } } })
  const quad = new Mesh<PlaneGeometry, ShaderMaterial>(new PlaneGeometry(2, 2), m), scene = new Scene(), eye = new OrthographicCamera(); quad.frustumCulled = false; scene.add(quad)
  const strip = (rt: WebGLRenderTarget, from: number, rows: number, last: boolean) => {
    const was = renderer.getRenderTarget(), shadows = renderer.shadowMap.needsUpdate, clear = renderer.autoClear
    renderer.shadowMap.needsUpdate = false; renderer.autoClear = false; rt.scissor.set(0, from, W, rows); rt.texture.generateMipmaps = last
    renderer.setRenderTarget(rt); renderer.render(scene, eye); renderer.setRenderTarget(was); renderer.shadowMap.needsUpdate = shadows; renderer.autoClear = clear
  }
  const aim = (sun: Vector3) => { // the light stays golden for longer than it really would
    const up = Math.asin(sun.y), low = up < 0.42 ? 0.012 + up * 0.222 : 0.105 + 0.8 * smooth(0.42, 1.06, up); m.uniforms.uLow.value = low; m.uniforms.uExpose.value = 0.6 - 0.2 * smooth(0.15, 0.7, low); m.uniforms.uSun.value.set(sun.x, Math.max(sun.y, 0.06), sun.z).normalize()
  }
  // the light of it all, gathered from the whole picture
  const small_ = () => { const rt = new WebGLRenderTarget(32, 16, { type: HalfFloatType, depthBuffer: false, minFilter: LinearFilter, magFilter: LinearFilter }); rt.texture.wrapS = RepeatWrapping; return rt }
  const all = small_(), even = small_(), g = new ShaderMaterial({ vertexShader: m.vertexShader, fragmentShader: GATHER, depthTest: false, depthWrite: false, uniforms: { uSky: uniforms.uSky, uSkyNext: uniforms.uSkyNext, uSkyMix: uniforms.uSkyMix, uAll: { value: null }, uEven: { value: false } } })
  const gather = () => {
    const was = renderer.getRenderTarget(), shadows = renderer.shadowMap.needsUpdate; renderer.shadowMap.needsUpdate = false; quad.material = g
    g.uniforms.uEven.value = false; g.uniforms.uAll.value = null; renderer.setRenderTarget(all); renderer.render(scene, eye)
    g.uniforms.uEven.value = true; g.uniforms.uAll.value = all.texture; renderer.setRenderTarget(even); renderer.render(scene, eye)
    quad.material = m; renderer.setRenderTarget(was); renderer.shadowMap.needsUpdate = shadows; uniforms.uSkyLight.value = even.texture
  }
  let paused = 0
  const show = () => { uniforms.uSky.value = front.texture; uniforms.uSkyNext.value = back.texture; uniforms.uSkyMix.value = mixed }
  return {
    /** All of it at once, for the first picture and for when the time jumps. */
    now(sun: Vector3) { aim(sun); strip(front, 0, H, true); sunNow.copy(sun); row = -1; ready = false; mixed = 0; show(); gather() },
    /** A little further along. When a whole new sky is ready it slowly takes the place of the old one. */
    step(sun: Vector3, dt: number) {
      if (ready) { mixed = Math.min(1, mixed + dt / 3.5); if (mixed >= 1) { [front, back] = [back, front]; sunNow.copy(sunNext); ready = false; mixed = 0; paused = 0 } show(); if (!(paused++ % 6)) gather(); return }
      if (row < 0) { if (sunNow.angleTo(sun) < 0.03) return; if (sunNow.angleTo(sun) > 0.5) { this.now(sun); return } row = 0; sunNext.copy(sun); aim(sun) }
      const rows = small ? 6 : 8; strip(back, row, Math.min(rows, H - row), row + rows >= H); row += rows
      if (row >= H) { row = -1; ready = true }
    },
    dispose() { all.dispose(); even.dispose(); g.dispose(); front.dispose(); back.dispose(); m.dispose(); vol.dispose(); noise.dispose(); quad.geometry.dispose() },
  }
}
