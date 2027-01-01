// The camera's side of the picture: the scene is drawn with its full range of light, and then finished like a film still.
// Dark corners, beams of light in the haze, a soft glow around what is bright, a little blur when you turn, and the colours.
import { Camera, DepthTexture, HalfFloatType, LinearFilter, Matrix4, Mesh, PlaneGeometry, RGBAFormat, Scene, ShaderMaterial, UnsignedByteType, UnsignedInt248Type, DepthStencilFormat, Vector2, Vector3, Vector4, WebGLRenderTarget, type DirectionalLight, type PerspectiveCamera, type WebGLRenderer } from 'three'
import { R } from './globe.ts'
import { SKY_GLSL, uniforms } from './heal.ts'

const FULL = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }'
const DEPTH = /* glsl */ `
uniform sampler2D tDepth; uniform mat4 uBack; uniform vec3 uEye;
vec3 worldAt(vec2 uv, float d){ vec4 p = uBack * vec4(vec3(uv, d) * 2. - 1., 1.); return p.xyz / p.w; }
float ign(vec2 p){ return fract(52.9829189 * fract(dot(p, vec2(.06711056, .00583715)))); }`

/** How much of the finish to do: 0 only the colours, 1 dark corners and glow, 2 everything. */
export type Tier = 0 | 1 | 2
export type Shot = { camera: PerspectiveCamera; sun: DirectionalLight; wide: DirectionalLight; /** How far out in space. */ space: number; inside: boolean; under: boolean; /** Seconds since the last picture; 0 for a still one. */ dt: number; /** Whatever the camera follows stays sharp: where it is and how big. */ keep: Vector3 | null; size: number; /** Something has cut to another place, so nothing should smear. */ cut: boolean }

export function makeLook(renderer: WebGLRenderer, samples: number) {
  const main = new WebGLRenderTarget(4, 4, { type: HalfFloatType, format: RGBAFormat, samples, depthTexture: new DepthTexture(4, 4, UnsignedInt248Type, undefined, undefined, undefined, undefined, undefined, undefined, DepthStencilFormat), stencilBuffer: true })
  const soft = (type: typeof HalfFloatType | typeof UnsignedByteType) => new WebGLRenderTarget(4, 4, { type, depthBuffer: false, minFilter: LinearFilter, magFilter: LinearFilter })
  const air = soft(UnsignedByteType), air2 = soft(UnsignedByteType), glow = [0, 1, 2, 3].map(() => soft(HalfFloatType))
  const scene = new Scene(), camera = new Camera(), quad = new Mesh(new PlaneGeometry(2, 2)); quad.frustumCulled = false; scene.add(quad)
  const back = new Matrix4(), before = new Matrix4(), now = new Matrix4(), px = { value: new Vector2(1, 1) }, eye = { value: new Vector3() }, depth = { value: main.depthTexture }
  let fresh = true
  const mat = (fragmentShader: string, u: Record<string, { value: unknown }>, blend = false) => new ShaderMaterial({ vertexShader: FULL, fragmentShader, uniforms: u, depthTest: false, depthWrite: false, transparent: blend })

  // ---- Dark corners, and light in the air. Both are worked out at half size and smoothed.
  const airy = mat(/* glsl */ `varying vec2 vUv; ${DEPTH}
    uniform vec2 uPx; uniform vec3 uSun; uniform mat4 uNearM, uWideM; uniform sampler2DShadow tNear, tWide; uniform float uBeams, uReach, uScale;
    vec3 spot(vec2 uv){ return worldAt(uv, texture2D(tDepth, uv).r); }
    void main(){
      float d = texture2D(tDepth, vUv).r; vec3 p = worldAt(vUv, d); float far = distance(p, uEye), noise = ign(gl_FragCoord.xy), dark = 0., beam = 0.;
      if (d > .05 && d < .99999 && far < uReach) {
        // the way the surface faces, from whichever neighbours lie on the same surface
        vec2 st = uPx * mix(1., 2.5, smoothstep(4., 25., far)); vec3 r = spot(vUv + vec2(st.x, 0.)) - p, l = p - spot(vUv - vec2(st.x, 0.)), u = spot(vUv + vec2(0., st.y)) - p, b = p - spot(vUv - vec2(0., st.y));
        vec3 n = normalize(cross(dot(r, r) < dot(l, l) ? r : l, dot(u, u) < dot(b, b) ? u : b));
        float size = mix(.16, .6, smoothstep(.8, 6., far)) + .9 * smoothstep(8., 50., far), ring = clamp(size * uScale / far, 3., 56.);
        for (int i = 0; i < 9; i++) {
          float k = (float(i) + noise) / 9., a = float(i) * 2.399963 + noise * 6.28318; vec2 o = vec2(cos(a), sin(a)) * ring * sqrt(k) * uPx;
          float od = texture2D(tDepth, vUv + o).r; if (od < .05) continue; // your own hands shade nothing
          vec3 v = worldAt(vUv + o, od) - p; float vv = dot(v, v), vn = dot(v, n) - .02 - far * .0045;
          dark += max(vn, 0.) / (vv + .03 * size) * size * smoothstep(size * size * 3.2, size * size * .5, vv);
        }
        dark = clamp(dark * .30, 0., 1.) * smoothstep(uReach, uReach * .45, far);
      }
      if (uBeams > 0.) { // walk along the line of sight and ask the shadow maps, step by step, whether the sun gets there
        vec3 to = p - uEye; float len = min(far, 50.); to /= far; float got = 0., all = 0.;
        for (int i = 0; i < 16; i++) {
          float s = (float(i) + noise) / 16.; s *= s * .6 + .4; float t = s * len; vec3 w = uEye + to * t; vec3 c = (uNearM * vec4(w, 1.)).xyz; float lit = 1.; vec2 in_ = abs(c.xy - .5);
          if (max(in_.x, in_.y) < .495) lit = texture(tNear, vec3(c.xy, c.z - .0008)); else { c = (uWideM * vec4(w, 1.)).xyz; in_ = abs(c.xy - .5); if (max(in_.x, in_.y) < .495) lit = texture(tWide, vec3(c.xy, c.z - .002)); }
          float high = length(w + vec3(0., ${R.toFixed(1)}, 0.)) - ${R.toFixed(1)}, mist = exp(-max(high - 2., 0.) * .15) * (.4 + 1.2 * s); got += lit * mist; all += mist;
        }
        float g = max(dot(to, uSun), 0.); beam = got / 16. * (1. - exp(-len * .035)) * (.03 + .97 * pow(g, 4.)) * uBeams;
      }
      gl_FragColor = vec4(1. - dark, clamp(beam, 0., 1.), 0., 1.); }`,
  { tDepth: depth, uBack: { value: back }, uEye: eye, uPx: px, uSun: uniforms.uSunDir, uNearM: { value: new Matrix4() }, uWideM: { value: new Matrix4() }, tNear: { value: null }, tWide: { value: null }, uBeams: { value: 1 }, uReach: { value: 90 }, uScale: { value: 300 } })
  const wipe = mat(/* glsl */ `varying vec2 vUv; ${DEPTH} uniform sampler2D tAir; uniform vec2 uWay;
    float away(vec2 uv){ return distance(worldAt(uv, texture2D(tDepth, uv).r), uEye); }
    void main(){ float d = away(vUv), w = .28; vec2 c = texture2D(tAir, vUv).rg * w;
      for (int i = -3; i < 4; i++) { if (i == 0) continue; vec2 uv = vUv + uWay * float(i); float k = exp(-abs(away(uv) - d) / (d * .035 + .04)) * (.27 - abs(float(i)) * .05); c += texture2D(tAir, uv).rg * k; w += k; }
      gl_FragColor = vec4(c / w, 0., 1.); }`, { tDepth: depth, uBack: { value: back }, uEye: eye, tAir: { value: null }, uWay: { value: new Vector2() } })

  // ---- The glow around bright things: smaller and smaller copies, added up again on the way back
  const shrink = mat(/* glsl */ `varying vec2 vUv; uniform sampler2D tIn; uniform vec2 uPx; uniform float uFirst;
    vec3 get(vec2 o){ vec3 c = min(texture2D(tIn, vUv + o * uPx).rgb, vec3(9.)); if (uFirst > .5) { float l = max(c.r, max(c.g, c.b)); c *= smoothstep(.82, 1.5, l) * (1. / (1. + l * .12)); } return c; }
    void main(){ gl_FragColor = vec4((get(vec2(0.)) * 2. + get(vec2(1., 1.)) + get(vec2(-1., 1.)) + get(vec2(1., -1.)) + get(vec2(-1., -1.))) / 6., 1.); }`, { tIn: { value: null }, uPx: { value: new Vector2() }, uFirst: { value: 0 } })
  const grow = mat(/* glsl */ `varying vec2 vUv; uniform sampler2D tIn, tOwn; uniform vec2 uPx;
    vec3 get(float x, float y){ return texture2D(tIn, vUv + vec2(x, y) * uPx).rgb; }
    void main(){ vec3 c = (get(0., 0.) * 4. + (get(1., 0.) + get(-1., 0.) + get(0., 1.) + get(0., -1.)) * 2. + get(1., 1.) + get(-1., 1.) + get(1., -1.) + get(-1., -1.)) / 16.; gl_FragColor = vec4(texture2D(tOwn, vUv).rgb + c, 1.); }`, { tIn: { value: null }, tOwn: { value: null }, uPx: { value: new Vector2() } })
  const wide = [0, 1, 2].map(() => soft(HalfFloatType))

  // ---- The print
  const print = mat(/* glsl */ `varying vec2 vUv; ${DEPTH} ${SKY_GLSL}
    uniform sampler2D tMain, tAir, tGlow; uniform mat4 uWas; uniform vec4 uKeep; uniform vec3 uBeamC; uniform vec2 uPx; uniform float uSmear, uDark, uGlowK, uTime, uWarm, uRich;
    vec3 film(vec3 x){ // straight through the middle, a soft shoulder for everything bright
      vec3 s = .62 + .40 * (1. - exp(-(x - .62) / .46)); return mix(x, s, step(.62, x)); }
    void main(){
      float d = texture2D(tDepth, vUv).r; vec3 c = texture2D(tMain, vUv).rgb;
      if (uSmear > 0. && d > .05) { // every spot knows where it was a moment ago
        vec3 w = worldAt(vUv, d); float own = distance(w, uKeep.xyz);
        if (own > uKeep.w) {
          vec4 q = uWas * vec4(w, 1.); vec2 v = (vUv - (q.xy / q.w * .5 + .5)) * uSmear; float l = length(v / uPx);
          if (q.w > 0. && l > 1.2) { v *= min(1., 18. / l); float n = ign(gl_FragCoord.xy) - .5, k = 1.;
            for (int i = 0; i < 6; i++) { vec2 uv = vUv + v * ((float(i) + .5 + n) / 6. - .5); float od = texture2D(tDepth, uv).r; if (od < .05) continue; if (uKeep.w > 0. && distance(worldAt(uv, od), uKeep.xyz) < uKeep.w) continue; c += texture2D(tMain, uv).rgb; k++; }
            c /= k; } } }
      vec2 a = texture2D(tAir, vUv).rg; float ao = d < .05 ? 1. : mix(1., a.r, uDark);
      c *= mix(vec3(.30, .30, .42), vec3(1.), ao); // shade is never black, it leans blue
      c += uBeamC * a.g;
      c += texture2D(tGlow, vUv).rgb * uGlowK;
      c = film(c * 1.02);
      float l = dot(c, vec3(.2126, .7152, .0722)); // deeper shade, cool in the shadows and warm in the light
      c *= mix(.86, 1.045, smoothstep(.0, .30, l)); c = max(mix(vec3(l), c, 1.10), 0.);
      c *= mix(vec3(1.), mix(mix(vec3(.95, .99, 1.07), vec3(1.035, 1.005, .955), smoothstep(.04, .55, l)), mix(mix(vec3(.92, .99, 1.10), vec3(.86, .96, 1.18), uGold), mix(vec3(1.03, 1.01, .97), vec3(1.07, 1., .90), uGold * (1. - uNight)), smoothstep(.02, .55, l)), uRich), uWarm);
      { vec3 g = sqrt(clamp(c, 0., 1.)), s = g * g * (3. - 2. * g); c = mix(c, mix(g, s, .42) * mix(g, s, .42), uRich * step(c.r + c.g + c.b, 3.)); } // the dark darker, the bright brighter
      vec2 e = vUv - .5; c *= 1. - dot(e, e) * .34;
      c += (fract(sin(dot(gl_FragCoord.xy + fract(uTime) * 97., vec2(12.9898, 78.233))) * 43758.5453) - .5) * .016 * (.25 + sqrt(max(l, 0.)));
      gl_FragColor = vec4(c, 1.);
      #include <colorspace_fragment>
    }`, { tMain: { value: main.texture }, tDepth: depth, uBack: { value: back }, uEye: eye, tAir: { value: air.texture }, tGlow: { value: wide[0].texture }, uWas: { value: before }, uKeep: { value: new Vector4() }, uBeamC: { value: new Vector3() }, uPx: { value: new Vector2(1, 1) }, uSmear: { value: 0 }, uDark: { value: 1 }, uGlowK: { value: 0.3 }, uTime: uniforms.uTime, uClear: uniforms.uClear, uDusk: uniforms.uDusk, uGold: uniforms.uGold, uNight: uniforms.uNight, uWarm: { value: 1 }, uRich: uniforms.uRich })

  const pass = (m: ShaderMaterial, to: WebGLRenderTarget | null) => { quad.material = m; renderer.setRenderTarget(to); renderer.render(scene, camera) }
  const white = new Vector2()
  let W = 0, H = 0
  return {
    main, air, tier: 2 as Tier,
    size() {
      renderer.getDrawingBufferSize(white)
      if (white.x === W && white.y === H) return
      W = white.x; H = white.y; main.setSize(W, H); uniforms.uPx.value.set(W, H); uniforms.uHazePx.value.set(W, H)
      const h = [Math.max(1, W >> 1), Math.max(1, H >> 1)] as const; air.setSize(...h); air2.setSize(...h); px.value.set(1 / h[0], 1 / h[1])
      glow.forEach((g, i) => { const s = [Math.max(1, W >> (i + 2)), Math.max(1, H >> (i + 2))] as const; g.setSize(...s); if (wide[i]) wide[i].setSize(...s) })
      fresh = true
    },
    finish(s: Shot) {
      const { camera: c } = s, tier = this.tier, clear = renderer.autoClear, shadows = renderer.shadowMap.needsUpdate
      renderer.autoClear = false; renderer.shadowMap.needsUpdate = false
      now.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse); back.copy(now).invert(); eye.value.setFromMatrixPosition(c.matrixWorld)
      if (tier > 0 && s.space < 0.5) {
        const u = airy.uniforms, beams = tier > 1 && !s.inside && !s.under && !!s.sun.shadow.map && !!s.wide.shadow.map
        u.uBeams.value = beams ? 1 : 0
        u.tNear.value = s.sun.shadow.map?.depthTexture ?? null; u.tWide.value = s.wide.shadow.map?.depthTexture ?? null; u.uNearM.value.copy(s.sun.shadow.matrix); u.uWideM.value.copy(s.wide.shadow.matrix)
        u.uReach.value = s.under ? 24 : 110; u.uScale.value = (H / 2) * c.projectionMatrix.elements[5] * 0.5
        pass(airy, air)
        wipe.uniforms.tAir.value = air.texture; wipe.uniforms.uWay.value.set(px.value.x, 0); pass(wipe, air2)
        wipe.uniforms.tAir.value = air2.texture; wipe.uniforms.uWay.value.set(0, px.value.y); pass(wipe, air)
      }
      if (tier > 0) {
        shrink.uniforms.uFirst.value = 1; shrink.uniforms.tIn.value = main.texture; shrink.uniforms.uPx.value.set(1.3 / W, 1.3 / H); pass(shrink, glow[0]); shrink.uniforms.uFirst.value = 0
        for (let i = 1; i < 4; i++) { const g = glow[i - 1]; shrink.uniforms.tIn.value = g.texture; shrink.uniforms.uPx.value.set(1 / g.width, 1 / g.height); pass(shrink, glow[i]) }
        for (let i = 2; i >= 0; i--) { const from = i === 2 ? glow[3] : wide[i + 1]; grow.uniforms.tIn.value = from.texture; grow.uniforms.tOwn.value = glow[i].texture; grow.uniforms.uPx.value.set(1 / from.width, 1 / from.height); pass(grow, wide[i]) }
      }
      const p = print.uniforms
      p.uDark.value = tier > 0 && s.space < 0.5 ? (1 - s.space * 2) * (s.under ? 0.6 : s.inside ? 0.7 : 1) : 0; p.uGlowK.value = tier > 0 ? 0.26 : 0
      p.uBeamC.value.set(s.sun.color.r, s.sun.color.g, s.sun.color.b).multiplyScalar(tier > 1 && !s.inside && !s.under && s.space < 0.5 ? 1.3 : 0)
      p.uSmear.value = tier > 1 && s.dt > 0 && !s.cut && !fresh && s.space < 0.5 ? Math.min(0.4, 0.006 / s.dt) : 0
      p.uWarm.value = s.under ? 0.25 : 1
      if (s.keep) p.uKeep.value.set(s.keep.x, s.keep.y, s.keep.z, s.size); else p.uKeep.value.set(0, -9999, 0, 0)
      p.uPx.value.set(1 / W, 1 / H)
      pass(print, null)
      before.copy(now); fresh = false
      renderer.autoClear = clear; renderer.shadowMap.needsUpdate = shadows
    },
    dispose() { for (const t of [main, air, air2, ...glow, ...wide]) t.dispose(); main.depthTexture?.dispose(); for (const m of [airy, wipe, shrink, grow, print]) m.dispose(); quad.geometry.dispose() },
  }
}
