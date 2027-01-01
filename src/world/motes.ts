// Small things in the air: dust from your feet and wheels, sand, grass and chips of wood, and fireflies after dark. One pool is used over and over, and the graphics chip does the flying.
import { BufferAttribute, InstancedBufferAttribute, InstancedBufferGeometry, Group, Mesh, ShaderMaterial, Vector3 } from 'three'
import { R, toWorld } from './globe.ts'
import { HAZE_GLSL, uniforms } from './heal.ts'

/** What is thrown up, by what you are standing on or what was hit. */
export type Stuff = 'dust' | 'sand' | 'grass' | 'wood'
const LOOKS: Record<Stuff, { color: [number, number, number]; /** Of every ten bits, how many are soft puffs; the rest are small hard bits that fall. */ soft: number; size: number; up: number }> = {
  dust: { color: [0.62, 0.52, 0.4], soft: 9, size: 0.1, up: 0.5 }, sand: { color: [0.8, 0.66, 0.44], soft: 4, size: 0.075, up: 1 },
  grass: { color: [0.27, 0.36, 0.08], soft: 0, size: 0.03, up: 1.5 }, wood: { color: [0.55, 0.4, 0.25], soft: 4, size: 0.035, up: 1.7 },
}
const MANY = 700, FLIES = 170
export function makeMotes() {
  const g = new InstancedBufferGeometry(), attr = () => new InstancedBufferAttribute(new Float32Array(MANY * 4), 4), from = attr(), way = attr(), look = attr(), group = new Group(), lit = { value: new Vector3(1, 1, 1) }, clock = { value: 0 }
  const quad = new BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)
  g.setAttribute('position', quad); g.setIndex([0, 1, 2, 0, 2, 3]); g.setAttribute('aFrom', from); g.setAttribute('aWay', way); g.setAttribute('aLook', look); g.instanceCount = MANY
  for (let i = 0; i < MANY; i++) from.setW(i, -99)
  const mesh = new Mesh(g, new ShaderMaterial({
    uniforms: { ...uniforms, uNow: clock, uLight: lit }, transparent: true, depthWrite: false,
    // aWay.w is the size: below nothing for soft puffs, which grow, slow down and fade; above for hard bits, which tumble and fall
    vertexShader: /* glsl */ `attribute vec4 aFrom, aWay, aLook; uniform float uNow; varying vec2 vP; varying float vA, vFar, vSoft, vOver, vTurn; varying vec3 vTint;
      void main(){ float t = uNow - aFrom.w, soft = step(aWay.w, 0.), size = abs(aWay.w), life = aLook.w; vP = position.xy; vSoft = soft; vTint = aLook.rgb; vA = 0.; vFar = 1.; vOver = 1.; vTurn = 0.; gl_Position = vec4(0., 0., 2., 1.);
        if (t < 0. || t > life) return;
        float k = t / life, drag = soft > .5 ? 3.2 : .7, e = (1. - exp(-drag * t)) / drag; vec3 up = normalize(aFrom.xyz + vec3(0., ${R.toFixed(1)}, 0.)), p = aFrom.xyz + aWay.xyz * e + up * (soft > .5 ? .10 * t : -4.2 * t * t);
        float over = dot(p - aFrom.xyz, up); if (soft < .5 && over < -.04) { p -= up * (over + .04); } // bits lie where they land
        float wide = soft > .5 ? size * (1. + 3.4 * (1. - exp(-t * 2.6))) : size; vec4 c = viewMatrix * vec4(p, 1.); vFar = length(c.xyz); vOver = (over + .1) / wide;
        float a = soft > .5 ? t * .9 + aFrom.w * 9. : t * 9. * step(-.04, over) + aFrom.w * 7.; vec2 q = mat2(cos(a), sin(a), -sin(a), cos(a)) * position.xy; if (soft < .5) q.y *= .42; vTurn = soft > .5 ? a : 0.;
        c.xy += q * wide; gl_Position = projectionMatrix * c; vA = (soft > .5 ? smoothstep(0., .08, k) * pow(1. - k, 1.6) * .34 : smoothstep(1., .75, k)) * smoothstep(.25, .7, vFar); }`,
    // a puff fades out towards the ground, so it never shows a hard edge there
    fragmentShader: /* glsl */ `${HAZE_GLSL} uniform vec3 uLight; uniform float uUnder; varying vec2 vP; varying float vA, vFar, vSoft, vOver, vTurn; varying vec3 vTint;
      void main(){ float d = length(vP), low = vP.x * sin(vTurn) + vP.y * cos(vTurn); float a = vSoft > .5 ? pow(max(1. - d, 0.), 1.3) * smoothstep(-.15, .55, vOver + low) : step(d, 1.); a *= vA; if (a < .004 || uUnder > .5) discard;
        gl_FragColor = vec4(hazed(vTint * uLight * (vSoft > .5 ? .92 + .16 * low : .8 + .3 * vP.y), vFar), a); }`,
  }))
  mesh.frustumCulled = false; mesh.renderOrder = 5; mesh.visible = false; group.add(mesh)

  // ---- Fireflies: each wanders round a spot of its own and glows on and off ----
  const f = new InstancedBufferGeometry(), home = new InstancedBufferAttribute(new Float32Array(FLIES * 4), 4), dark = { value: 0 }
  f.setAttribute('position', quad); f.setIndex([0, 1, 2, 0, 2, 3]); f.setAttribute('aHome', home); f.instanceCount = FLIES
  const flies = new Mesh(f, new ShaderMaterial({
    uniforms: { uTime: uniforms.uTime, uDark: dark }, transparent: true, depthWrite: false,
    vertexShader: /* glsl */ `attribute vec4 aHome; uniform float uTime, uDark; varying vec2 vP; varying float vA;
      void main(){ float s = aHome.w * 60., t = uTime * .5; vec3 up = normalize(aHome.xyz + vec3(0., ${R.toFixed(1)}, 0.)), p = aHome.xyz + vec3(sin(t * .9 + s) + sin(t * 1.7 + s * 2.), 0., cos(t * .8 + s * 3.) + sin(t * 1.3 + s)) * .55 + up * (.35 + .3 * sin(t * 1.1 + s * 5.));
        vec4 c = viewMatrix * vec4(p, 1.); float far = length(c.xyz); vP = position.xy; c.xy += position.xy * max(.075, far * .009); gl_Position = projectionMatrix * c; float on = pow(max(0., sin(uTime * 1.3 + s * 7.)), 1.6); vA = on * uDark * smoothstep(27., 17., far) * smoothstep(.6, 1.4, far) * step(.001, aHome.w); }`,
    fragmentShader: /* glsl */ `varying vec2 vP; varying float vA; void main(){ float d = length(vP), a = (pow(max(1. - d, 0.), 2.4) + smoothstep(.24, .12, d) * 1.4) * vA; if (a < .004) discard; gl_FragColor = vec4(vec3(2.6, 2.3, .6), min(a, 1.)); }`,
  }))
  flies.frustumCulled = false; flies.renderOrder = 6; flies.visible = false; group.add(flies)

  let next = 0, until = 0, low = MANY, high = -1, lastFly = -1
  const at = new Vector3(), some = () => Math.random() - 0.5
  return {
    group,
    /** Throws something up. `hard` goes from a light step at 0 to a real knock at 1, and sets how much and how far. `dx, dz` is which way it mostly goes. */
    kick(what: Stuff, x: number, z: number, h: number, hard: number, dx = 0, dz = 0) {
      const k = LOOKS[what], n = Math.round(2 + hard * 13)
      for (let i = 0; i < n; i++) {
        const soft = i % 10 < k.soft, size = k.size * (0.6 + Math.random() * 0.8) * (soft ? 0.8 + hard * 0.8 : 0.45), push = 0.35 + hard * 1.1, shade = 0.85 + Math.random() * 0.3
        toWorld(x + some() * 0.16, z + some() * 0.16, h + 0.03, at); from.setXYZW(next, at.x, at.y, at.z, clock.value)
        way.setXYZW(next, (dx * 0.5 + some() * 1.6) * push, (soft ? 0.35 : 1) * k.up * (0.5 + Math.random()) * (0.5 + hard), (dz * 0.5 + some() * 1.6) * push, soft ? -size : size)
        look.setXYZW(next, k.color[0] * shade, k.color[1] * shade, k.color[2] * shade, soft ? 0.7 + Math.random() * 0.6 + hard * 0.4 : 1.1 + Math.random() * 0.8)
        low = Math.min(low, next); high = Math.max(high, next); next = (next + 1) % MANY
      }
      until = clock.value + 2.6
    },
    /** `near` finds a spot for a firefly around you: grass or the edge of the water. */
    step(dt: number, night: number, light: Vector3, near: (() => { x: number; z: number; h: number } | null) | null, eye: Vector3) {
      clock.value += dt; mesh.visible = clock.value < until; lit.value.copy(light)
      if (high >= low) { for (const a of [from, way, look]) { a.clearUpdateRanges(); a.addUpdateRange(low * 4, (high - low + 1) * 4); a.needsUpdate = true } low = MANY; high = -1 }
      dark.value = near ? night : 0; flies.visible = dark.value > 0.02
      if (flies.visible && near) for (let i = 0; i < 2; i++) { // one or two are looked after at a time; those left behind turn up again further on
        lastFly = (lastFly + 1) % FLIES; at.fromBufferAttribute(home as unknown as BufferAttribute, lastFly)
        if (home.getW(lastFly) && at.distanceTo(eye) < 27) continue
        const s = near(); if (!s) { home.setW(lastFly, 0); continue }
        toWorld(s.x, s.z, s.h + 0.5, at); home.setXYZW(lastFly, at.x, at.y, at.z, 0.05 + Math.random() * 0.95); home.needsUpdate = true
      }
    },
  }
}
