// How living things are shaped and how they move. Bodies are smooth skins stretched over a few rings, and the graphics card bends them.
// Feet are placed first and the legs follow, so a foot that is on the ground stays where it was put.
import { BufferAttribute, BufferGeometry, CatmullRomCurve3, Color, MeshDepthMaterial, Vector3, type Material } from 'three'
import { material, shadowMaterial } from './heal.ts'
import type { Shape } from './shape.ts'

/** One ring of a skin: where it is, half its width, and half its depth (or height, for a body lying along z). */
export type Ring = [x: number, y: number, z: number, wide: number, deep: number]
type Limb = [number, number, number, number]
type Paint = string | ((along: number, up: number, side: number) => string)
type Bend = Limb | ((p: Vector3, along: number) => Limb)
const c = new Color()

const tame = (a: number, b: number) => (a * b <= 0 ? 0 : Math.sign(a) * Math.min(Math.abs(a + b) / 2, 3 * Math.abs(a), 3 * Math.abs(b)))
/** Stretches a smooth skin over the rings. `up` in the paint runs from -1 (belly) to 1 (back). */
export function skin(s: Shape, rings: Ring[], paint: Paint, bend: Bend, sides = 8, steps = 2) {
  const path = new CatmullRomCurve3(rings.map(([x, y, z]) => new Vector3(x, y, z)), false, 'centripetal'), last = rings.length - 1, rows = last * steps
  const pos: number[] = [], idx: number[] = [], info: [number, number, number][] = [], X = new Vector3(1, 0, 0), B = new Vector3(), T = new Vector3(), p = new Vector3()
  const size = (k: number, t: number) => { // eases from ring to ring, without overshooting
    const i = Math.min(last - 1, Math.floor(t * last)), f = t * last - i, a = rings[i][k], b = rings[i + 1][k]
    const m0 = i ? tame(a - rings[i - 1][k], b - a) : b - a, m1 = i + 2 <= last ? tame(b - a, rings[i + 2][k] - b) : b - a, f2 = f * f, f3 = f2 * f
    return Math.max(0.001, (2 * f3 - 3 * f2 + 1) * a + (f3 - 2 * f2 + f) * m0 + (3 * f2 - 2 * f3) * b + (f3 - f2) * m1)
  }
  for (let j = 0; j <= rows; j++) {
    const t = j / rows
    path.getPoint(t, p); path.getTangent(t, T)
    B.crossVectors(T, X).normalize()
    const w = size(3, t), d = size(4, t)
    for (let i = 0; i < sides; i++) {
      const a = (i / sides) * Math.PI * 2, cs = Math.cos(a), sn = Math.sin(a)
      pos.push(p.x + cs * w + B.x * sn * d, p.y + B.y * sn * d, p.z + B.z * sn * d)
      info.push([t, sn, cs])
      if (j) { const n = (j - 1) * sides + i, m = (j - 1) * sides + ((i + 1) % sides); idx.push(n, m, n + sides, m, m + sides, n + sides) }
    }
  }
  for (const [row, flip] of [[0, true], [rows, false]] as const) { // close both ends
    const k = pos.length / 3
    path.getPoint(row / rows, p); pos.push(p.x, p.y, p.z); info.push([row / rows, 0, 0])
    for (let i = 0; i < sides; i++) { const n = row * sides + i, m = row * sides + ((i + 1) % sides); flip ? idx.push(k, m, n) : idx.push(k, n, m) }
  }
  return join(s, pos, idx, (a, b, d) => (typeof paint === 'string' ? paint : paint(...([0, 1, 2].map((k) => (Math.min(info[a][k], info[b][k], info[d][k]) + Math.max(info[a][k], info[b][k], info[d][k])) / 2) as [number, number, number]))), (i) => (typeof bend === 'function' ? bend(p.fromArray(pos, i * 3), info[i][0]) : bend))
}
function join(s: Shape, pos: number[], idx: number[], paint: (a: number, b: number, d: number) => string, bend: (i: number) => Limb) {
  const n = pos.length / 3, g = new BufferGeometry(), col = new Float32Array(idx.length * 3), limb = new Float32Array(n * 4)
  for (let i = 0; i < n; i++) limb.set(bend(i), i * 4)
  for (let i = 0; i < idx.length; i += 3) { c.set(paint(idx[i], idx[i + 1], idx[i + 2])); for (let k = 0; k < 3; k++) c.toArray(col, (i + k) * 3) } // one colour to a facet, so stripes have clean edges
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.setIndex(idx); g.computeVertexNormals()
  g.setAttribute('aLimb', new BufferAttribute(limb, 4))
  const flat = g.toNonIndexed()
  flat.setAttribute('color', new BufferAttribute(col, 3))
  s.parts.push(flat)
  return s
}

/** How far a body travels in one full cycle, for a foot that reaches `reach` ahead and behind. */
/** Part of each cycle a foot spends on the ground, walking and skipping: under a half, there is a moment when both are off it. */
const DUTY = 0.62, SKIP = 0.3
export const strideOf = (reach: number, skipping = 0) => (reach * 2) / (DUTY + (SKIP - DUTY) * skipping)

const COMMON = /* glsl */ `
float gSkip, gDuty, gRide = 0., gSwim = 0.; // how much of a skip this step is, and whether this body rides a bike or swims
vec3 swing(vec3 p, float y, float z, float a){ float c = cos(a), s = sin(a); vec2 q = p.yz - vec2(y, z); return vec3(p.x, y + q.x * c + q.y * s, z - q.x * s + q.y * c); }
vec3 spin(vec3 p, float z, float a){ float c = cos(a), s = sin(a), q = p.z - z; return vec3(p.x * c + q * s, p.y, z + q * c - p.x * s); }
// where a foot is: x ahead (-1 to 1), y how high (0 to 1), z how far through its lift
vec3 foot(float turns){
  float k = fract(turns), d = gDuty;
  if (k < d) return vec3(1. - 2. * k / d, 0., 0.);
  float f = (k - d) / (1. - d), e = f * f * (3. - 2. * f);
  return vec3(-1. + 2. * e, sin(f * 3.14159), f);
}
`
/** Which part a point belongs to: x is the part, y the side of the body. */
export const TORSO = 0, LEG = 1, SKIRT = 2, ARM = 3, HEAD = 5, MOUTH = 6, EYE = 7
export const REACH = 0.33
const PERSON = /* glsl */ `attribute vec4 aLimb, aStep; attribute vec4 aMood, aWay;
${COMMON}
const float HIP = .9, KNEE = .49, ANKLE = .085;
vec3 leg(vec3 p, float side, float turns, float walk, float sit, float drop, float idle){
  vec3 f = foot(turns + (side > 0. ? 0. : .5));
  float k = fract(turns + (side > 0. ? 0. : .5));
  // heel first, then flat, then up onto the toes
  float pitch = (.34 * (1. - smoothstep(0., .1, k)) - .72 * smoothstep(gDuty * .65, gDuty, k) * (1. - smoothstep(gDuty + .02, gDuty + .18, k)) + .34 * smoothstep(.84, 1., k)) * walk;
  float az = f.x * ${REACH.toFixed(2)} * walk, ay = ANKLE + (f.y * (.1 + .16 * gSkip) + max(0., -sin(pitch)) * .15) * walk + drop;
  az += max(0., -pitch) * .05;
  float l1 = HIP - KNEE, l2 = KNEE - ANKLE, down = HIP - ay, d = clamp(length(vec2(down, az)), .2, l1 + l2 - .002);
  float a1 = atan(az, down) + acos(clamp((l1 * l1 + d * d - l2 * l2) / (2. * l1 * d), -1., 1.)), a2 = -(3.14159 - acos(clamp((l1 * l1 + l2 * l2 - d * d) / (2. * l1 * l2), -1., 1.)));
  if (gRide > 0.) { // feet go round with the pedals
    float c = turns * 6.28318; vec2 e = vec2(HIP - (ANKLE + .165 + side * .144 * cos(c)), .2 + side * .144 * sin(c)); float far = clamp(length(e), .2, l1 + l2 - .002);
    a1 = atan(e.y, e.x) + acos(clamp((l1 * l1 + far * far - l2 * l2) / (2. * l1 * far), -1., 1.)); a2 = -(3.14159 - acos(clamp((l1 * l1 + l2 * l2 - far * far) / (2. * l1 * l2), -1., 1.))); pitch = -.12;
  }
  if (gSwim > 0.) { float c = uTime * 7. + side * 1.5708; a1 = .06 + .3 * sin(c); a2 = -.3 - .24 * sin(c - 1.1); pitch = -.95; } // legs kick from the hip and the feet are stretched out
  a1 = mix(a1, 1.48, sit); a2 = mix(a2, -1.42 + sin(uTime * 1.1 + idle + side) * .06, sit); pitch *= 1. - sit;
  p = swing(p, ANKLE, 0., (pitch - a1 - a2) * smoothstep(.15, .08, p.y));
  p = swing(p, KNEE, 0., a2 * smoothstep(KNEE + .075, KNEE - .075, p.y));
  return swing(p, HIP, 0., a1 * smoothstep(HIP + .07, HIP - .1, p.y));
}
// how each arm is held in a gesture: how far forward it is raised, the elbow, how far out to the side, how far across the body, and the forearm folding in
void held(int act, float side, float t, inout vec4 arm, inout float fold, inout float on){
  bool r = side > 0.; fold = 0.; arm = vec4(0.); on = 1.;
  if (act == 1) { if (r) arm = vec4(.62, 2.12 + .04 * sin(t * 1.7), .02, .62); else { arm = vec4(.12, 1.5, .0, 1.05); } } // chin in hand, the other arm across
  else if (act == 2) { arm = vec4(-.12, .1, .74, 0.); fold = 1.52; } // hands on hips
  else if (act == 3) { arm = vec4(.12, 1.42 + .06 * sin(t * 6.), .2, -.62); } // palms up, no idea
  else if (act == 4) { if (r) arm = vec4(-.06, 1.86, .06, 1.02); else on = 0.; } // hand on heart
  else if (act == 5) { if (r) arm = vec4(1.34 + .05 * sin(t * 4.), .14, .12, -.42); else on = 0.; } // over there
  else if (act == 6) { arm = vec4(2.82, .42 + .1 * sin(t * 1.4), .14, .12); } // a good stretch
  else if (act == 7) { if (r) arm = vec4(1.92, 2.06 + .10 * sin(t * 13.), .1, .5); else on = 0.; } // scratching the head
  else if (act == 8) { if (!r) arm = vec4(.46, 1.42, .06, .72); else on = 0.; } // what time is it?
  else if (act == 9) { if (r) arm = vec4(-.02, 1.5 + .05 * sin(t * 15.), .1, .82); else arm = vec4(.1, .5, .16, 0.); } // holding their sides
  else if (act == 10) { arm = r ? vec4(.26, 1.46, .02, 1.12) : vec4(.14, 1.6, .02, 1.12); } // arms crossed
  else if (act == 11) { float c = .5 + .5 * sin(t * 15.); arm = vec4(.62, 1.12, .06, .22 + .30 * c); } // clapping
  else if (act == 12) { arm = vec4(.5, .3, .05, .1); }
  else if (act == 13) { float c = fract(t / 6.28318), out1 = smoothstep(.12, .5, c), in1 = smoothstep(.5, .72, c), on1 = smoothstep(.72, 1., c); arm = vec4(mix(mix(2.95, 1.75, out1), 2.95, on1), .06 + 1.9 * in1 * (1. - on1), .06 + 1.05 * out1 * (1. - in1), .25 * in1 * (1. - on1)); } // arms reach ahead, sweep wide, fold in and shoot forward
  else if (act == 14) arm = vec4(.42, .86, .24, 0.); // hands on the handlebars
  else if (act == 16) arm = vec4(1.12 + .05 * sin(t * 4.), .46, .16, .05); // holding both your hands
  else on = 0.;
}
vec3 pose(vec3 p){
  int act = int(aWay.x + .5); float doing = smoothstep(0., 1., aWay.y), manner = fract(aStep.w * 7.31), manner2 = fract(aStep.w * 13.7); // everyone carries themselves a little differently
  float part = aLimb.x, side = aLimb.y, walk = min(aStep.y, 1.), talk = aStep.z, seed = fract(aStep.w) * 30., kid = step(1., aStep.w), sit = aMood.x, wave = aMood.y, t = uTime;
  gRide = act == 14 ? 1. : 0.; gSwim = act == 13 ? 1. : 0.; float runs = act == 15 ? doing : 0.;
  gSkip = max(aStep.y - 1., 0.); gDuty = mix(${DUTY.toFixed(2)}, ${SKIP.toFixed(2)}, gSkip);
  float turns = aStep.x / 6.28318, air = -cos((aStep.x - ${(SKIP * Math.PI).toFixed(3)}) * 2.) * gSkip, // 1 at the top of each leap
     still = 1. - walk, stand = still * (1. - sit) * (1. - gRide) * (1. - gSwim), beat = aStep.x - ${(0.31 * Math.PI * 2).toFixed(3)};
  float drop = walk * (.024 - .021 * cos(beat * 2.)) * (1. - gSkip) + .015 * gSkip - .07 * air, hips = -cos(aStep.x) * .1 * walk;
  if (part == ${LEG}.) p = leg(p, side, turns, walk, sit, drop, seed);
  else if (part == ${SKIRT}.) { // cloth hangs between the two thighs
    float w = smoothstep(.95, .62, p.y), r = smoothstep(-.16, .16, p.x);
    vec3 a = leg(vec3(p.x, max(p.y, KNEE + .08), p.z), 1., turns, walk, sit, drop, seed), b = leg(vec3(p.x, max(p.y, KNEE + .08), p.z), -1., turns, walk, sit, drop, seed);
    p = mix(p, mix(b, a, r), w * .8);
    p.xz *= 1. + .2 * gSkip * w; // and billows in a skip
    p.z += sin(t * 2.2 + seed + p.x * 5.) * .008 * w;
  } else {
    if (part == ${ARM}.) {
      vec3 f = foot(turns + (side > 0. ? .5 : 0.) + .02);
      float mine = talk * smoothstep(-.35, .45, sin(t * .95 + seed + side * 1.5)), sway = -cos(aStep.x + (side > 0. ? 0. : 3.14159));
      sway += .16 * sin(2. * aStep.x + side) * walk; // the forearm lags behind
      float sh = sway * mix(.28, .5, manner) * walk - .02 + .03 * sin(t * 1.3 + seed) * still, el = .17 + walk * (mix(.08, .42, manner2) + .2 * max(sway, -.4));
      mine *= 1. - doing * .85;
      // a gesture is struck quickly, then held, with a small beat on top
      float g = t * .85 + seed + side * .37, n = floor(g), to = smoothstep(0., .3, fract(g)); to += sin(to * 3.14159) * .12;
      vec2 was = fract(sin(vec2(n - 1., n + 40.) * 12.9898 + seed) * 43758.5), now = fract(sin(vec2(n, n + 41.) * 12.9898 + seed) * 43758.5), at = mix(was, now, to);
      sh += mine * (.2 + .6 * at.x + .05 * sin(t * 5.3 + seed)); el += mine * (.75 + .95 * at.y + .08 * sin(t * 5.3 + seed + .6));
      if (runs > 0.) { sh = mix(sh, .1 + sway * .85, runs * walk); el = mix(el, 1.5 + .25 * sway, runs * walk); sh = mix(sh, .55, runs * still); el = mix(el, .8, runs * still); } // elbows bent, driving with the legs
      sh = mix(sh, .36, sit * (1. - mine)); el = mix(el, .52, sit * (1. - mine)); // hands on knees
      if (side > 0.) { sh = mix(sh, 2.7, wave); el = mix(el, .45, wave); }
      vec4 arm; float fold, on; held(act, side, act == 13 ? aStep.x : t + seed, arm, fold, on); on *= doing * (1. - walk) * (1. - wave * step(0., side)); sh = mix(sh, arm.x, on); el = mix(el, arm.y, on);
      float across = arm.w * on + mine * (at.y - .35) * .5, wide = arm.z * on + mine * at.x * .12 + mix(.02, .09, manner) * walk; // hands open and close as they speak
      p = swing(p, .87, 0., (.12 + mine * .5 * sin(t * 3.1 + seed)) * smoothstep(.9, .84, p.y)); // the wrist is never quite straight
      float lower = smoothstep(1.17, 1.07, p.y);
      p = swing(p, 1.12, 0., el * lower);
      if (fold * on > 0.) { float a = -side * fold * on * lower, c = cos(a), s = sin(a); vec2 e = vec2(side * .2, 1.12), q = p.xy - e; p.xy = e + vec2(q.x * c - q.y * s, q.x * s + q.y * c); }
      p.x += (wave * step(0., side) * sin(t * 9.) * .16 - side * mine * .1) * lower;
      p = swing(p, 1.4, 0., sh * smoothstep(1.45, 1.3, p.y));
      float top = smoothstep(1.45, 1.3, p.y); top = max(top, step(.5, sh) * smoothstep(1.2, 1.32, p.y)); top = max(top, lower);
      { float a = -side * across * max(top, lower), c = cos(a), s = sin(a); vec2 e = vec2(side * .172, 0.), q = p.xz - e; p.xz = e + vec2(q.x * c + q.y * s, q.y * c - q.x * s); }
      { float a = side * wide * max(top, lower), c = cos(a), s = sin(a); vec2 e = vec2(side * .165, 1.4), q = p.xy - e; p.xy = e + vec2(q.x * c - q.y * s, q.x * s + q.y * c); }
      if (act == 3) p.y += .035 * on * (.7 + .3 * sin(t * 6. + seed));
      if (gSkip > 0. && act != 15) { // arms out like wings, highest at the top of the leap
        float a = side * gSkip * (.85 + .3 * air) * smoothstep(1.47, 1.33, p.y), c = cos(a), s = sin(a); vec2 q = p.xy - vec2(side * .165, 1.4);
        p.xy = vec2(side * .165, 1.4) + vec2(q.x * c - q.y * s, q.x * s + q.y * c);
      }
      p.x += side * mine * .04;
    }
    if (part >= ${HEAD}.) {
      if (part == ${MOUTH}.) p.y = 1.5285 + (p.y - 1.5285) * (.3 + talk * (.4 + abs(sin(t * 8.3 + seed) * sin(t * 5.1 + seed * 3.)) * 1.9));
      if (part == ${EYE}.) p.y = 1.6095 + (p.y - 1.6095) * mix(1., .12, step(.965, fract(t * .27 + seed)));
      p = vec3(0., 1.47, 0.) + (p - vec3(0., 1.47, 0.)) * (1. + .22 * kid); // children have bigger heads for their size
      float look = sin(t * .43 + seed) * sin(t * .19 + seed * 2.) * .7 * still * (1. - talk * .75) * (1. - wave);
      look = mix(look, aMood.z + sin(t * .7 + seed) * .05, aMood.w); // eyes on whoever they are talking to
      float a = doing * still, laugh = act == 9 ? a : 0.; // heads go along with it
      p = swing(p, 1.44, 0., aWay.w * .13 * max(0., sin(t * 3.4 + seed)) * smoothstep(.1, .7, sin(t * .8 + seed * 2.)) + (act == 1 ? -.10 : act == 8 ? -.34 : act == 6 ? .30 : act == 4 ? -.08 : 0.) * -a - laugh * (.2 + .07 * sin(t * 15.)) - .02 * walk + .16 * gSkip * step(float(act), 14.) - .75 * gSwim + sin(t * 2.7 + seed) * sin(t * 1.1 + seed) * .09 * talk + (.12 * sin(t * .31 + seed * 3.)) * still * (1. - talk));
      p.x += (p.y - 1.44) * (sin(t * .9 + seed) * .07 * (talk + still * .4) + (act == 1 || act == 3 || act == 7 ? .20 * a : 0.) + aWay.w * .10 * sin(t * .5 + seed));
      p = spin(p, 0., look + hips * .3);
    } else if (part == 0.) p.xz *= 1. + sin(t * 1.7 + seed) * .012 * smoothstep(1., 1.25, p.y);
    p = spin(p, 0., mix(hips, -hips * 1.25, smoothstep(.88, 1.3, p.y))); // shoulders turn against the hips
    { float a = doing * still; if (act == 6) p = swing(p, 1., 0., -.13 * a * smoothstep(.95, 1.3, p.y)); else if (act == 9) p = swing(p, .95, 0., (.10 + .035 * sin(t * 15. + seed)) * a); else if (act == 12) p = swing(p, .95, 0., .3 * a); }
    p = swing(p, .9, 0., -mix(.0, .07, manner2) * walk - .045 * walk + .03 * talk * sin(t * 1.3 + seed) - .05 * sit);
  }
  float over = smoothstep(.1, .9, p.y);
  p.x += (p.y - .9) * (cos(aStep.x) * -.035 * walk * step(.9, p.y)) - p.y * aWay.z; // the hips dip and the shoulders answer, and a bend is leaned into
  p.x += (cos(beat) * .022 * walk + sin(t * .37 + seed) * .03 * stand) * over; // weight goes over the foot that is down
  p.y -= drop + sit * .345;
  return p;
}
`


function bends<M extends Material>(m: M, glsl: string, name: string) {
  const old = m.onBeforeCompile, key = m.customProgramCacheKey
  m.customProgramCacheKey = () => key.call(m) + name
  m.onBeforeCompile = (s, r) => {
    old.call(m, s, r)
    s.vertexShader = s.vertexShader.replace('void main() {', `${glsl}\nvoid main() {`).replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed = pose(transformed);')
    // light has to follow the bend too
    if (!(m instanceof MeshDepthMaterial)) s.vertexShader = s.vertexShader.replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\n{ vec3 bent = pose(position + normal * .012) - pose(position); if (dot(bent, bent) > 1e-9) objectNormal = normalize(bent); }')
  }
  return m
}
export const personSkin = () => bends(material({ own: 'cloth' }), PERSON, 'person4'), personShadow = () => bends(shadowMaterial({}), PERSON, 'person4')
