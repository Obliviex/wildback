// Fine drops of water, thousands at a time. Each one is thrown once and then falls by itself on the graphics chip,
// drawn out along the way it flies, with a little mist hanging where the water was thrown hardest.
import { BufferAttribute, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, ShaderMaterial, type Vector3 } from 'three'
import { R, toWorld } from './globe.ts'
import { HAZE_GLSL, uniforms } from './heal.ts'

const MANY = 3600
export function makeSpray() {
  const g = new InstancedBufferGeometry(), from = new InstancedBufferAttribute(new Float32Array(MANY * 4), 4), way = new InstancedBufferAttribute(new Float32Array(MANY * 4), 4)
  g.setAttribute('position', new BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3])
  g.setAttribute('aFrom', from); g.setAttribute('aWay', way); g.instanceCount = MANY
  for (let i = 0; i < MANY; i++) from.setW(i, -99)
  const clock = { value: 0 }
  const mesh = new Mesh(g, new ShaderMaterial({
    uniforms: { ...uniforms, uNow: clock }, transparent: true, depthWrite: false,
    vertexShader: /* glsl */ `attribute vec4 aFrom, aWay; uniform float uNow; varying vec2 vP; varying float vA, vFar, vMist;
      void main(){
        float t = uNow - aFrom.w, mist = step(aWay.w, 0.), size = abs(aWay.w), life = mist > .5 ? 1.5 : 1.6; vP = position.xy; vMist = mist; vA = 0.; vFar = 1.; gl_Position = vec4(0., 0., 2., 1.);
        if (t < 0. || t > life) return;
        vec3 up = normalize(aFrom.xyz + vec3(0., ${R.toFixed(1)}, 0.)), v0 = aWay.xyz; float drag = mist > .5 ? 2.4 : .55, e = (1. - exp(-drag * t)) / drag;
        vec3 p = aFrom.xyz + v0 * e - up * (mist > .5 ? .25 * t * t : 4.4 * t * t), v = v0 * exp(-drag * t) - up * (mist > .5 ? .5 * t : 8.8 * t);
        if (length(p + vec3(0., ${R.toFixed(1)}, 0.)) < ${R.toFixed(1)} - .04) return; // back in the sea
        vec4 c = viewMatrix * vec4(p, 1.); vec3 vv = mat3(viewMatrix) * v; vFar = length(c.xyz); vec2 along = length(vv.xy) > 1e-3 ? normalize(vv.xy) : vec2(0., 1.);
        float wide = mist > .5 ? size * (1. + t * 2.6) : max(size, vFar * .00075), lng = mist > .5 ? wide : wide + length(vv.xy) * .011;
        c.xy += along * position.y * lng + vec2(along.y, -along.x) * position.x * wide; gl_Position = projectionMatrix * c;
        vA = mist > .5 ? smoothstep(0., .15, t) * smoothstep(life, .3, t) * .085 : smoothstep(life, .9, t) * min(1., size / (vFar * .00075)) * smoothstep(.25, .9, vFar); }`,
    fragmentShader: /* glsl */ `${HAZE_GLSL} uniform float uDusk, uUnder; varying vec2 vP; varying float vA, vFar, vMist;
      void main(){ float d = length(vP), a = vMist > .5 ? pow(max(1. - d, 0.), 1.6) : smoothstep(1., .45, d); a *= vA; if (a < .004 || uUnder > .5) discard;
        vec3 c = mix(mix(vec3(.74,.88,.95), vec3(1.35,1.32,1.24), smoothstep(.5, -.6, vP.x + vP.y * .4)), vec3(.96,.99,1.), vMist) * mix(vec3(1.), vec3(.95,.62,.58), uDusk); gl_FragColor = vec4(hazed(c, vFar), a); }`,
  }))
  mesh.frustumCulled = false; mesh.renderOrder = 4; mesh.visible = false
  let next = 0, low = MANY, high = -1, until = 0
  const a = { x: 0, y: 0, z: 0 } as Vector3, here = toWorld(0, 0, 0)
  const drop = (x: number, z: number, h: number, vx: number, vy: number, vz: number, size: number) => {
    toWorld(x, z, h, here); const k = 1 / R; a.x = vx + here.x * k * vy; a.z = vz + here.z * k * vy; a.y = vy - (here.x * vx + here.z * vz) * k // level with the curve of the sea
    from.setXYZW(next, here.x, here.y, here.z, clock.value); way.setXYZW(next, a.x, a.y, a.z, size)
    low = Math.min(low, next); high = Math.max(high, next); next = (next + 1) % MANY; until = clock.value + 1.7
  }
  let quiet = false
  const some = () => Math.random() - 0.5
  return {
    mesh,
    /** Something falls in or comes out: a crown of drops around a few that fly straight up. */
    splash(x: number, z: number, big: number) {
      if (quiet) return
      const k = Math.sqrt(big)
      for (let i = 0, n = Math.round(70 + 90 * Math.min(2, big)); i < n; i++) {
        const t = Math.random() * 6.283, mid = i % 5 === 0, out = mid ? 0.25 : 0.75 + Math.random() * 0.85, r = mid ? 0.08 : 0.24 + Math.random() * 0.1
        drop(x + Math.cos(t) * r * big, z + Math.sin(t) * r * big, 0.02, Math.cos(t) * out * k * 1.15, (mid ? 2.2 + Math.random() * 1.5 : 1.2 + Math.random() * 1.7) * k, Math.sin(t) * out * k * 1.15, (0.005 + Math.random() ** 3 * 0.017) * (0.8 + k * 0.4))
      }
      for (let i = 0; i < 6; i++) { const t = Math.random() * 6.283; drop(x + Math.cos(t) * 0.25 * big, z + Math.sin(t) * 0.25 * big, 0.15, Math.cos(t) * 0.5 * k, 0.9 * k, Math.sin(t) * 0.5 * k, -0.26 * k) }
    },
    /** A handful thrown one way. */
    jet(x: number, z: number, h: number, dx: number, dz: number, up: number, n: number, loose: number) {
      if (quiet) return
      for (let i = 0; i < n; i++) { const f = 0.45 + Math.random() * 0.75; drop(x + some() * 0.1, z + some() * 0.1, h, dx * f + some() * loose, up * (0.35 + Math.random() * 0.85), dz * f + some() * loose, 0.007 + Math.random() ** 3 * 0.024) }
      if (Math.random() < 0.35) drop(x, z, h + 0.1, dx * 0.5, up * 0.4, dz * 0.5, -0.2 - Math.random() * 0.14)
    },
    step(dt: number, _eye: Vector3, still: boolean) {
      quiet = still; clock.value += dt; mesh.visible = clock.value < until
      if (high < 0) return
      for (const t of [from, way]) { t.clearUpdateRanges(); t.addUpdateRange(low * 4, (high - low + 1) * 4); t.needsUpdate = true }
      low = MANY; high = -1
    },
  }
}
