// Puddles in the streets. The same sum of waves is worked out here and in the ground's shader, so a foot knows when it lands in one.
import { Vector4 } from 'three'

/** How likely a puddle is here, large shapes and small ones together. Over `POOL` there is water, if the ground is level and it is wet outside. */
export const poolAt = (x: number, z: number) => 0.5 + 0.16 * Math.sin(x * 0.47 + 1.9 * Math.sin(z * 0.31 + 2)) + 0.16 * Math.sin(z * 0.53 + 1.7 * Math.sin(x * 0.37)) + 0.07 * Math.sin(x * 1.9 + 1.3 * Math.sin(z * 2.3)) + 0.07 * Math.sin(z * 2.1 + 1.3 * Math.sin(x * 1.7 + 1))
export const POOL = 0.69
const RINGS = 8
/** Rings that spread from every step into the water: where, when and how strong. The oldest makes room for the newest. */
export const DRIPS = Array.from({ length: RINGS }, () => new Vector4(0, 0, -99, 0))
let next = 0
export function drip(x: number, z: number, time: number, strong = 1) { DRIPS[next].set(x, z, time, strong); next = (next + 1) % RINGS }
export const PUDDLE_GLSL = `uniform float uWet, uMirrorAt, uPuddleOn; uniform vec4 uDrip[${RINGS}]; uniform sampler2D uPuddle; uniform vec2 uPx;
float poolAt(vec2 q){ return .5 + .16 * sin(q.x * .47 + 1.9 * sin(q.y * .31 + 2.)) + .16 * sin(q.y * .53 + 1.7 * sin(q.x * .37)) + .07 * sin(q.x * 1.9 + 1.3 * sin(q.y * 2.3)) + .07 * sin(q.y * 2.1 + 1.3 * sin(q.x * 1.7 + 1.)); }`
/** In the ground's shader, after everything else is painted: `gq` is the spot, `ly` its height and paving, `pt.a` its grass. */
export const PUDDLE = (span: string) => `
      if (uWet > .01 && uUnder < .5 && length(vViewPosition) < 70. && ly.r > .9) {
        float h1 = texture2D(uLay, (gq + vec2(.7, 0.)) / ${span} + .5).r, h2 = texture2D(uLay, (gq - vec2(.7, 0.)) / ${span} + .5).r, h3 = texture2D(uLay, (gq + vec2(0., .7)) / ${span} + .5).r, h4 = texture2D(uLay, (gq - vec2(0., .7)) / ${span} + .5).r;
        float flat_ = smoothstep(.16, .05, length(vec2(h1 - h2, h3 - h4))), dip = clamp((h1 + h2 + h3 + h4) * .25 - ly.r, -.05, .05) * 2., open_ = (1. - smoothstep(.15, .5, pt.a)) * max(smoothstep(.1, .5, max(ly.g, ly.b)), .55);
        float k = poolAt(gq) + dip + (soft(gq * 4.) - .5) * .035 + (soft(gq * 13.) - .5) * .012 - (1. - uWet) * .20 - (1. - open_) * .22 - (1. - flat_) * .3, far_ = smoothstep(70., 48., length(vViewPosition)) * smoothstep(.5, .9, healOf(gq));
        float pool = smoothstep(${POOL.toFixed(2)}, ${(POOL + 0.012).toFixed(3)}, k) * far_, edge = smoothstep(${(POOL - 0.07).toFixed(2)}, ${POOL.toFixed(2)}, k) * far_;
        diffuseColor.rgb *= 1. - .38 * edge; gRough = mix(gRough, .30, edge * .8); gSpec = max(gSpec, edge * .5 * (1. - pool));
        if (pool > 0.) { vec2 push = vec2(0.); for (int i = 0; i < ${RINGS}; i++) { vec4 o = uDrip[i]; float age = uTime - o.z; if (age < 2.2) { vec2 e = gq - o.xy; float l = length(e), front = age * .85; push += e / max(l, .04) * sin((l - front) * 24.) * smoothstep(.26, .0, abs(l - front)) * exp(-age * 1.7) * o.w; } }
          vec3 up = seaUp(), v = normalize(cameraPosition - vAt), n = normalize(up + vec3(push.x, 0., push.y) * .16 + vec3(soft(gq * 5. + uTime * .5) - .5, 0., soft(gq * 5. + 9. - uTime * .4) - .5) * .012), rd = reflect(-v, n); float rise = max(dot(rd, up), .03);
          vec3 m = skyAt(rd, rise, dot(rd, uSunDir) * .98, 1.);
          if (uPuddleOn > .5) { vec2 uv = gl_FragCoord.xy / uPx; uv.x = 1. - uv.x; vec2 bend = (mat3(viewMatrix) * (n - up)).xy; vec4 w = texture2D(uPuddle, uv + vec2(-bend.x, bend.y) * .35); m = mix(m, w.rgb + m * (1. - w.a), smoothstep(1.1, .5, abs(ly.r - uMirrorAt))); }
          else { vec2 rh = normalize(rd.xz + 1e-5) * sqrt(1. - rise * rise); for (int i = 1; i < 9; i++) { float s = float(i * i) * .4; vec2 p = (gq + rh * s) / ${span} + .5; vec4 tall = texture2D(uTall, p); if (tall.a * 32. > rise * s + .5) { m = tall.rgb * .5 * mix(vec3(1.), vec3(.12, .16, .3), uNight); break; } } }
          float f = mix(.24, .92, pow(1. - clamp(dot(v, n), 0., 1.), 2.2)) * pool; gPool = vec4(m, f); diffuseColor.rgb *= 1. - .35 * pool; gRough = mix(gRough, .07, pool); gSpec *= 1. - pool; }
      }`
