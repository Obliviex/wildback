// The sea and the stream. Waves roll in as sheets of foam with round holes, and anything standing in the water wears a ring of it.
import { plan } from './plan.ts'
import { Box3, BufferAttribute, BufferGeometry, DataTexture, Group, LinearFilter, Mesh, RedFormat, ShaderMaterial, UnsignedByteType, Vector3, Vector4, type Object3D } from 'three'
import { coast, fromWorld, height, PATCH, R, shore, streamX, toWorld, mouth } from './globe.ts'
import { ball, sheet } from './ground.ts'
import { DUSK_GLSL, HAZE_GLSL, QUICK as GLSL, SKY_GLSL, uniforms } from './heal.ts'

const SIDE = (PATCH * 2).toFixed(1), UP = `normalize(vAt + vec3(0., ${R.toFixed(1)}, 0.))`
/** How far foam gathers around a post or a rock. */
const RING = 2.6

/** Finds everything that breaks the surface, and maps how close each spot of sea is to it. */
function edges(town: Object3D[], skip: Object3D) {
  const N = 512, px = new Uint8Array(N * N), k = N / (2 * PATCH), reach = Math.ceil(RING * k), at = [new Vector3(), new Vector3(), new Vector3()], hits = new Set<number>(), box = new Box3()
  for (const part of town) part.updateMatrixWorld(true), part.traverse((o) => {
    const m = o as Mesh
    if (!m.isMesh || o === skip || o.userData.sails || (m as unknown as { isInstancedMesh?: boolean }).isInstancedMesh) return
    // most of town is far from the sea, so whole neighbourhoods are passed over at once
    if (!m.geometry.boundingBox) m.geometry.computeBoundingBox()
    box.copy(m.geometry.boundingBox!).applyMatrix4(m.matrixWorld)
    let sea = false
    if (plan.kind !== 'bay') { if (!plan.wet) return; for (let x = box.min.x; !sea; x = Math.min(x + 4, box.max.x)) { for (let z = box.min.z; !sea; z = Math.min(z + 4, box.max.z)) { sea = shore(x, z) < 2; if (z >= box.max.z) break } if (x >= box.max.x) break } }
    else for (let x = box.min.x; !sea; x = Math.min(x + 4, box.max.x)) { sea = coast(x) - box.max.z < 1; if (x >= box.max.x) break }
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
        if (Math.abs(y + (x * x + z * z) / (2 * R)) > 0.3 || shore(x, z) > 1) continue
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
uniform float uCalm;
float roll(vec2 q, float out_){ return out_ / 8.5 + uTime * .075 + (soft(q * .045) - .5) * 1.5; }
float lap(vec2 q, float out_){ return (sin(uTime * .47 + (soft(q * .045) - .5) * 9.) * .075 + sin(uTime * .29 + q.x * .05) * .04) * uWind * smoothstep(26., 4., out_) * (.25 + .75 * uCalm); }`

export function makeWater(town: Object3D[], skip: Object3D) {
  const mat = new ShaderMaterial({
    uniforms: { ...uniforms, uSun: { value: new Vector3() }, uEdge: { value: edges(town, skip) }, uBoat: { value: new Vector4(0, 999, 0, 0) }, uYou: { value: new Vector4() }, uCalm: { value: plan.sea ? 1 : 0 } },
    vertexShader: `${GLSL}\n${ROLL}
      attribute float aDepth; varying float vDepth; varying vec3 vAt; varying vec3 vView; varying float vFar;
      void main(){ vAt = position; vec2 q = townXZ(position); float lift = length(q) < ${(PATCH - 12).toFixed(1)} ? lap(q, max(aDepth, 0.) / .24) : 0.;
        vec3 p = position + ${UP} * lift; vDepth = aDepth + lift; vec4 mv = modelViewMatrix * vec4(p,1.); vFar = length(mv.xyz); vView = cameraPosition - p; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `${GLSL}\n${HAZE_GLSL}\n${SKY_GLSL}\n${DUSK_GLSL}\n${ROLL}
      uniform sampler2D uMirror; uniform float uMirrorOn, uFine; uniform vec2 uPx; uniform vec3 uSunDir; uniform vec4 uBoat, uYou;
      // the wake: two arms of short waves that spread out behind a hull, with rolling ones between them. xy bends the surface, z is froth
      vec3 wakeAt(vec2 q){
        vec3 r = vec3(0.); vec2 d = q - uBoat.xy; float s = sin(uBoat.z), c = cos(uBoat.z), back = -(d.x * s + d.y * c), side = d.x * c - d.y * s, k = uBoat.w;
        if (k > .04 && back > -2.2 && back < 26.) { float b = back + 1.9, arm = abs(side) - (.25 + b * .36), sg = side < 0. ? -1. : 1., fade = smoothstep(26., 5., back) * k, near_ = smoothstep(0., .7, b);
          float a1 = exp(-arm * arm * 3.2 / (1. + b * .10)) * near_, w1 = cos((arm * 2.6 - back * 1.5) * 1.7), w2 = cos(back * 2.3 - uTime * 1.2) * exp(-side * side / (.3 + b * b * .07)) * smoothstep(1.5, 5., b);
          vec2 out_ = vec2(c, -s) * sg, along = -vec2(s, c); r.xy = (out_ * .85 + along * .5) * w1 * a1 * fade * .55 + along * w2 * fade * .22; r.z = max(a1 * smoothstep(.1, .9, w1) * smoothstep(14., 1., b), exp(-side * side * 4. / (.35 + b * .18)) * smoothstep(3.2, 4.4, b) * smoothstep(17., 5., b)) * fade; }
        if (uYou.w > .5) { vec2 e = q - uYou.xy; float l = length(e); r.xy += e / max(l, .05) * cos(l * 7. - uTime * 5.5) * exp(-l * .9) * smoothstep(.15, .5, l) * .42 * uYou.z; }
        return r; }
      varying float vDepth; varying vec3 vAt; varying vec3 vView; varying float vFar; uniform vec3 uSun; uniform sampler2D uEdge;
      vec2 spot(vec2 i){ float k = speck(i); return .5 + .33 * sin(uTime * .3 + 6.28 * vec2(k, fract(k * 17.3))); }
      // round cells that drift and breathe: x is the distance to the nearest middle, y to the edge between two
      vec2 cells(vec2 p){ vec2 i = floor(p), f = fract(p); float a = 9., b = 9.;
        for (int y = -1; y < 2; y++) for (int x = -1; x < 2; x++) { vec2 o = vec2(float(x), float(y)), w = o + spot(i + o) - f; float d = dot(w, w); if (d < a) { b = a; a = d; } else if (d < b) b = d; }
        return vec2(sqrt(a), sqrt(b) - sqrt(a)); }
      void main(){
        vec2 q = townXZ(vAt); { vec2 bd = q - uBoat.xy; if (dot(bd, bd) < 5.) { float bs = sin(uBoat.z), bc = cos(uBoat.z), fore = (bd.x * bs + bd.y * bc) / 2., sidew = abs(bd.x * bc - bd.y * bs); if (fore > -.95 && sidew < .62 * (1. - max(fore, 0.) * max(fore, 0.)) * smoothstep(-1.9, -.5, fore)) discard; } } // no sea inside the boat
        float home = step(length(q), 146.), hl = smoothstep(.05, .7, home < .5 ? wideOf(vAt) : healOf(q)), t = uTime, near = smoothstep(230., 80., vFar);
        vec3 up = ${UP}, v = normalize(vView);
        float w = soft(q * vec2(.32, .6) + vec2(t * .2, t * .12)) * .6 + soft(q * vec2(.9, 1.7) - vec2(t * .16, -t * .24)) * .4;
        float dep = max(vDepth, 0.), out_ = dep / .24, wob = dep + (w - .5) * .4;
        float by = smoothstep(46., 14., vFar), rip = 0.; if (by > 0.) { vec2 rq = q + (vec2(soft(q * 1.1 + t * .1), soft(q * 1.1 - t * .12 + 8.)) - .5) * 1.4; rip = (abs(soft(rq * vec2(2.2, 5.6) + vec2(t * .5, t * .9)) - .5) + abs(soft(rq * vec2(5.3, 11.) - vec2(t * .7, -t * 1.1)) - .5) * .6) * by; } // the small quick ripples you only see up close
        // you see the sand through the first steps of it, then green, teal and a deep clear blue
        vec3 sand = home > .5 ? texture2D(uPaint, q / ${SIDE} + .5).rgb : vec3(.62,.5,.32);
        vec3 clean = mix(sand * vec3(.62,.86,.76), vec3(.085,.215,.190), smoothstep(.0, 1.1, wob));
        clean = mix(clean, vec3(.020,.100,.115), smoothstep(.9, 2.7, wob));
        clean = mix(clean, vec3(.010,.046,.068), smoothstep(2.4, 5.4, wob));
        // broad flat patches of lighter and darker water
        clean *= 1. + (smoothstep(.50, .66, w) * .08 - smoothstep(.48, .34, w) * .08) * near;
        // the town is mirrored in it, wobbling with the ripples
        vec3 n = normalize(up + vec3(soft(q * vec2(.8, 2.2) + t * .3) - .5, 0., soft(q * vec2(.7, 2.6) - t * .25 + 9.) - .5) * .13 + vec3(rip - .3 * by, 0., soft(q * vec2(3.1, 9.) + t * .8) * by - .5 * by) * .10);
        vec3 wk_ = wakeAt(q); n = normalize(n + vec3(wk_.x, 0., wk_.y) * .55);
        if (uFine > .5 && near > 0.) { // three sizes of ripple, each drifting its own way: slow swell, wind ripples, and a fine shiver close by
          vec2 g1 = vec2(soft(q * vec2(.34, .8) + t * .22), soft(q * vec2(.34, .8) + vec2(40., 3.) - t * .2)) - .5, g2 = vec2(soft(q * vec2(1.5, 3.4) + vec2(t * .5, -t * .7)), soft(q * vec2(1.5, 3.4) + vec2(11., 50.) + t * .6)) - .5; n += vec3(g1.x, 0., g1.y) * .11 * near + vec3(g2.x, 0., g2.y) * .13 * smoothstep(110., 20., vFar);
          if (by > 0.) { vec2 g3 = vec2(soft(q * vec2(6.5, 11.) - t * 1.6), soft(q * vec2(6.5, 11.) + vec2(31., 70.) + t * 1.9)) - .5; n += vec3(g3.x, 0., g3.y) * .12 * by; } n = normalize(n); }
        vec3 rd = reflect(-v, n); float rise = max(dot(rd, up), .04); vec2 rh = normalize((rd - up * dot(rd, up)).xz + 1e-5) * sqrt(max(0., 1. - rise * rise));
        float fres = pow(1. - clamp(dot(v, up), 0., 1.), 3.);
        vec3 mirror = skyAt(rd, max(rise, .05), dot(rd, uSunDir) * .97, 2.5 + 2. * smoothstep(40., 200., vFar));
        if (uMirrorOn > .5) { // the real world upside down, drawn out and broken up by the ripples
          vec2 uv = gl_FragCoord.xy / uPx; uv.x = 1. - uv.x; vec2 bend = (mat3(viewMatrix) * (n - up)).xy; bend = vec2(-bend.x, bend.y * 1.9) * (.05 + .55 / (1. + vFar * .10)) * smoothstep(0., .5, dep + .1);
          vec4 m = texture2D(uMirror, uv + bend) * .5 + texture2D(uMirror, uv + bend * 1.5 + vec2(0., .004)) * .25 + texture2D(uMirror, uv + bend * .55 - vec2(0., .004)) * .25; mirror = mirror * (1. - m.a) + m.rgb; }
        else if (near > 0.) for (int i = 1; i < 12; i++) { float s = float(i * i) * .34; vec2 p = (q + rh * s) / ${SIDE} + .5; vec4 tall = texture2D(uTall, p); float grown = tall.g > tall.r ? texture2D(uHeal, p).r : 1.; if (texture2D(uLay, p).r + tall.a * 32. * grown > rise * s + .1) { mirror = mix(mirror, mix(texture2D(uPaint, p).rgb, tall.rgb, step(.02, tall.a)) * .62, near); break; } }
        float facing = clamp(dot(v, normalize(mix(up, n, .6))), 0., 1.); fres = mix(fres, pow(1. - facing, 3.4), .6);
        clean = mix(clean, mirror, clamp(fres * .98 + .07, 0., .93) * smoothstep(.0, .9, dep + .25));
        float silt = soft(q * vec2(.16, .3) + vec2(t * .03, w * .8));
        vec3 dirty = mix(vec3(.165,.135,.08), vec3(.085,.082,.052), smoothstep(.1, 1.8, wob)); dirty = mix(dirty, vec3(.05,.052,.042), smoothstep(1.6, 5., wob));
        dirty = mix(dirty, dirty * vec3(1.35,1.3,1.1) + vec3(.012,.012,.0), smoothstep(.45, .7, silt) * .6);
        dirty = mix(dirty, mix(uHaze, mirror, .5) * .7, clamp(fres * .5 + .03, 0., .45));
        // a thin skin of oil in long slicks, seen best at a slant
        float film = soft(q * vec2(.1, .26) + vec2(w * .7 + t * .015, 3.)), skin = smoothstep(.56, .72, film);
        dirty = mix(dirty, dirty * .7 + (.5 + .5 * cos(6.28 * (film * 1.7 + w * .5)) - .3) * vec3(.05,.045,.036), skin * (.45 + fres * .5));
        vec3 c = mix(dirty, clean, hl);

        // how much foam lies here, 0 none to 1 solid: along the sand, behind each wave, and around whatever stands in the water
        float wave = roll(q, out_), behind = fract(wave), strong = (.55 + .45 * sin(floor(wave) * 2.4 + q.x * .06)) * uCalm;
        float set_ = smoothstep(.0, .035, behind) * smoothstep(.72, .08, behind) * smoothstep(17., 6., out_) * strong;
        // where a wave stands up thin and the sun is behind it, the light comes through green
        { float crest = smoothstep(.70, .97, behind) * smoothstep(16., 5., out_) * smoothstep(.1, .6, dep) * strong, into_ = pow(max(dot(-v, normalize(uSunDir + up * -.35)), 0.), 2.); c += vec3(.10,.42,.30) * (crest * (.18 + 1.1 * into_) + max(w - .58, 0.) * into_ * near * .8) * hl * (1. - uDusk * .7); }
        float beach = mix(.42, 1., uCalm) * smoothstep(mix(.5, 1.4, uCalm), .1, dep + (soft(q * .19 + t * .03) - .5) * .8);
        float ring = home > .5 ? texture2D(uEdge, q / ${SIDE} + .5).r : 0.;
        float thick = max(max(beach, set_ * .95), smoothstep(.12, 1., ring + (w - .5) * .35) * .9);
        thick *= mix(.52, .82, uCalm) + (1. - hl) * .3;
        thick = max(thick, wk_.z * (.35 + .75 * soft(q * 2.3 + t * .1)));
        // and now and then a loose scrap of it further out
        // filthy water carries less foam, and that lies in torn brown scraps
        thick *= mix(.42 + .5 * smoothstep(.35, .7, soft(q * .9 + t * .04)), 1., hl);
        thick = max(thick, smoothstep(.76, .84, soft(q * vec2(.12, .34) + vec2(t * .03, 0.))) * smoothstep(.55, .8, soft(q * vec2(.6, 1.3) - t * .05)) * (.30 + 1.1 * smoothstep(.35, .75, soft(q * 2.7 + t * .06))) * .34 * home);
        c *= 1. + (smoothstep(.10, .02, rip / max(by, .01)) * .22 - smoothstep(.36, .6, rip / max(by, .01)) * .13) * by * mix(.6, 1., hl);
        if (by > 0. && dep < 2.2 && hl > 0.) { // pebbles and waving weed on the bottom
          float seen = by * hl * smoothstep(2.2, .5, dep) * smoothstep(.0, .12, dep); vec2 bq = q + (rip - .3) * .12, bc = floor(bq * 4.2), bf = fract(bq * 4.2) - .5; float bk = speck(bc + 5.), bd = length((bf - (vec2(speck(bc), speck(bc + 9.)) - .5) * .4) * vec2(1., 1.3)); c = mix(c, c * mix(.62, 1.3, speck(bc + 3.)), step(.68, bk) * smoothstep(.12 + bk * .16, .06 + bk * .16, bd) * seen * .8);
          float grass = smoothstep(.58, .66, soft(bq * .55 + 13.)) * smoothstep(.42, .6, soft(vec2(bq.x * 9. + sin(t * .9 + bq.y * 1.7) * .9, bq.y * 2.1))); c = mix(c, vec3(.055, .15, .085), grass * seen * .6); }
        // sunlight wavers over the shallow sand
        if (near > 0. && dep < 1.7 && hl > 0.) { vec2 g = cells(q * .85 + w * .7 + 40.); c += vec3(.038,.042,.028) * smoothstep(.2, .02, g.y) * smoothstep(1.7, .5, dep) * near * hl; }
        if (thick > .16) {
          vec2 e = cells(q * vec2(.5, .7) + (vec2(w, soft(q * .7 + 7.)) - .5) * .7);
          float soften = .012 + vFar * .0009, hole = mix(.86, .05, smoothstep(.16, .92, thick)), web = mix(.07, .3, smoothstep(.2, .8, thick));
          float lace = max(smoothstep(hole - soften, hole + soften, e.x), smoothstep(web + soften, web - soften, e.y));
          // the net tears into short scraps before it is gone, it never thins to a thread
          lace *= smoothstep(-.02, .02, thick - .17 - .42 * soft(q * vec2(.55, .8) - t * .03) * soft(q * 1.7 + 21.) * 2.);
          // from far off the holes blur into an even white
          lace = mix(smoothstep(.16, 1., thick) * .8, lace, near);
          vec3 white = mix(mix(vec3(.20,.17,.10), vec3(.33,.30,.205), soft(q * 6.)), mix(vec3(.92,.95,.95), vec3(.90,.78,.72), smoothstep(.4, 1., uClear)) - smoothstep(.55, .3, w) * .05, hl);
          if (by > 0.) { // the froth itself: bubbles of every size, thin spots where the water shows, and a shaded edge
            vec2 fq = q + (vec2(soft(q * 1.9 + t * .06), soft(q * 1.9 + 15.)) - .5) * .9; float froth = soft(fq * vec2(1.7, 3.1) + vec2(t * .08, -t * .06)) * .5 + soft(fq * vec2(5.1, 7.7) - t * .05) * .3 + soft(fq * 19.) * .2, b1 = cells(fq * 5.2).x, b2 = cells(fq * 13. + 9.).x;
            white *= 1. - by * (.24 * smoothstep(.56, .34, froth) + .10 * (soft(q * 37.) - .5)); white = mix(white, mix(vec3(.95, .98, .98), vec3(1.02, .88, .78), smoothstep(.4, 1., uClear)) * mix(.45, 1., hl), by * .5 * smoothstep(.60, .70, froth));
            // round windows of water open where it is thin, large ones and small ones
            float thin_ = smoothstep(.60, .40, froth) * smoothstep(-.03, .05, dep); lace *= 1. - by * .78 * max(smoothstep(.30, .22, b1) * smoothstep(.2, .7, thin_), smoothstep(.34, .22, b2) * smoothstep(.45, 1., thin_) * .8); }
          c = mix(c, white, lace * mix(.35 + .5 * smoothstep(.3, .5, soft(q * 4. + 3.)), 1., hl));
        }
        // the water stands a little darker just ahead of each wave
        c *= 1. - smoothstep(.9, 1., behind) * smoothstep(12., 4., out_) * smoothstep(.0, .5, dep) * .13 * strong * (1. - smoothstep(.2, .6, thick));
        // with your chin in the water you look down through it, at light dancing below
        float low = smoothstep(1.1, .5, length(cameraPosition + vec3(0., 680., 0.)) - 680.) * hl * smoothstep(45., 3., vFar);
        if (low > .01) {
          float down = smoothstep(.015, .24, max(dot(v, up), 0.)); vec2 lq = q + (vec2(w, soft(q * .8 + 7.)) - .5) * .8, la = cells(lq * 3.1 + t * .09), lb = cells(lq * 1.7 - t * .07 + 9.);
          vec3 clear = mix(vec3(.10,.60,.60), vec3(.02,.36,.50), smoothstep(.2, 2.2, dep)); clear += vec3(.16,.26,.22) * (smoothstep(.13, .0, la.y) * .34 + smoothstep(.10, .0, lb.y) * .42) * smoothstep(14., 2., vFar) * (.35 + .65 * down); clear *= (.9 + .22 * soft(q * vec2(.7, 1.6) + t * .1)) * mix(vec3(1.), vec3(.12,.20,.36), uNight);
          c = mix(c, clear, low * mix(.45, .84, down) * (1. - smoothstep(.2, .6, thick)));
        }
        // glitter under the sun
        vec3 hv = normalize(v + uSun); float nh = max(dot(n, hv), 0.), spark = pow(nh, 130.) * smoothstep(.56, .68, soft(q * vec2(2., 5.) + t * .9)) * 1.1 + pow(nh, 420.) * smoothstep(.50, .72, soft(q * vec2(5.5, 13.) - t * 1.7)) * 2.;
        c += mix(mix(mix(vec3(1.,.96,.84), vec3(1.,.74,.44), uGold), vec3(.10,.13,.20), uNight), vec3(1.,.50,.26), uDusk) * (spark * 2.6 + pow(nh, 46.) * .20) * hl * 1.5 * near * (1. - .8 * low) * (1. - smoothstep(.3, .8, thick) * .8);
        c *= .3 + .75 * smoothstep(-.25, .5, dot(up, uSun));
        { // thin evening mist lies on the water further out, and drifts
          vec2 mq = townXZ(vAt) * vec2(.022, .05); float bank = smoothstep(.42, .78, soft(mq + uTime * .012) * .62 + soft(mq * 2.7 - uTime * .018) * .38);
          c = mix(c, mix(uHaze, uHazeSun, .5) * 1.04, bank * smoothstep(18., 95., vFar) * (1. - smoothstep(150., 320., length(cameraPosition + vec3(0., ${R.toFixed(1)}, 0.)) - ${R.toFixed(1)})) * uRich * hl * .42 * (1. - .6 * uDusk)); }
        c *= mix(vec3(1.), vec3(.55,.62,.82), uNight);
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
  return { boat: mat.uniforms.uBoat.value as Vector4, you: mat.uniforms.uYou.value as Vector4, group, flow: stream.flow, sun: mat.uniforms.uSun.value as Vector3 }
}

/** The stream: a level sheet laid over its bed. The bed itself decides where the water ends, so the edges are as uneven as the banks. */
function makeStream() {
  const pos: number[] = [], idx: number[] = [], uv: number[] = [], lie: number[] = [], v = new Vector3(), HALF = 4.4, WIDE = 8, end = plan.kind === 'bay' ? coast(streamX(20)) + 5 : mouth()
  const top = (z: number) => Math.max(0.03, height(streamX(z), z) + 0.42)
  let row = 0
  for (let z = plan.from; z < end; z += 1, row++) {
    const x = streamX(z), h = top(z), drop = Math.max(0, (top(z - 1.5) - top(z + 1.5)) / 3)
    for (let i = 0; i <= WIDE; i++) { const s = (i / WIDE - 0.5) * 2 * HALF; toWorld(x + s, z, h, v); pos.push(v.x, v.y, v.z); uv.push(s, end - z); lie.push(h, drop) }
    if (row) for (let i = 0; i < WIDE; i++) { const k = row * (WIDE + 1) + i, up = k - WIDE - 1; idx.push(up, k, up + 1, up + 1, k, k + 1) }
  }
  const g = new BufferGeometry().setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)).setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2)).setAttribute('aLie', new BufferAttribute(new Float32Array(lie), 2))
  g.setIndex(idx)
  const flow = { value: 0 }
  const mesh = new Mesh(g, new ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { ...uniforms, uFlow: flow },
    vertexShader: 'attribute vec2 aLie; varying vec2 vWay, vLie; varying float vFar; varying vec3 vAt, vView; void main(){ vWay = uv; vLie = aLie; vAt = position; vView = cameraPosition - position; vec4 mv = modelViewMatrix * vec4(position,1.); vFar = length(mv.xyz); gl_Position = projectionMatrix * mv; }',
    fragmentShader: `${GLSL}\n${HAZE_GLSL}\n${SKY_GLSL} uniform vec3 uSunDir; varying vec2 vWay, vLie; varying float vFar; varying vec3 vAt, vView; uniform float uFlow;
      // Carried along faster in the middle than by the banks. Two copies take turns starting over, so nothing smears however long it runs.
      float carried(vec2 p, vec2 size, float speed, float seed){
        float a = fract(uTime * .11 + seed), b = fract(a + .5), k = abs(a * 2. - 1.);
        return mix(soft(p * size + vec2(seed * 31., (a - .5) * speed * 9. * uWind * size.y)), soft(p * size + vec2(seed * 31. + 17., (b - .5) * speed * 9. * uWind * size.y)), k); }
      // Round stones lying at random: x is the shadow around the nearest one, y whether you are on it, z which one it is and w how the light falls on it.
      vec4 stones(vec2 p, float bare){
        vec2 i = floor(p), f = fract(p); vec4 r = vec4(0.); float best = 9.;
        for (int y = -1; y < 2; y++) for (int x = -1; x < 2; x++) {
          vec2 o = vec2(float(x), float(y)), c = i + o; float k = speck(c + 3.); if (k < bare) continue;
          vec2 d = f - o - .5 - (vec2(speck(c), speck(c + 9.)) - .5) * .5; float a = k * 37.7, id = fract(k * 91.7); d = mat2(cos(a), -sin(a), sin(a), cos(a)) * d;
          float size = .27 + .22 * id, far = length(d * vec2(1., 1.18 + .5 * fract(k * 53.))) * (1. + .10 * sin(atan(d.y, d.x) * 3. + k * 40.)) / size;
          r.x = max(r.x, smoothstep(1.4, .95, far));
          if (far < best) { best = far; vec2 w = mat2(cos(a), sin(a), -sin(a), cos(a)) * d; r.y = smoothstep(1.03, .95, far); r.z = id; r.w = .80 + .34 * smoothstep(1.1, .1, far) + dot(w, vec2(-.5, -.6)) / size * .30; }
        }
        return r; }
      vec3 pebble(float k){ return k < .22 ? vec3(.60,.57,.50) : k < .42 ? vec3(.36,.37,.37) : k < .58 ? vec3(.50,.36,.25) : k < .72 ? vec3(.24,.27,.30) : k < .86 ? vec3(.55,.46,.33) : vec3(.74,.72,.67); }
      void main(){
        vec2 q = townXZ(vAt); float side = vWay.x, along = vWay.y, t = uTime; vec3 up = ${UP}, v = normalize(vView);
        float rough = (soft(q * 1.3) - .5) * .22 + (soft(q * 3.7 + 5.) - .5) * .1, deep = vLie.x - texture2D(uLay, q / ${SIDE} + .5).r + rough * smoothstep(5., 10., along);
        float wet = smoothstep(.0, .13, deep) * smoothstep(4.3, 3.5, abs(side) + rough * 2.); if (wet < .01) discard;
        float hl = smoothstep(.05, .7, healOf(q)), near = smoothstep(120., 45., vFar), speed = mix(.25, 1., smoothstep(.0, .42, deep)) * (1. + vLie.y * 3.), shallow = smoothstep(.34, .04, deep);
        vec2 p = vec2(side + (soft(q * .6) - .5) * 1.1, along);
        float slow = carried(p, vec2(.8, .3), speed * .7, .13), quick = carried(p, vec2(2.4, .55), speed, .57), fine = carried(p, vec2(5.5, 1.5), speed, .81);

        // what stands on the banks, on its head and pulled into streaks
        float fres = pow(1. - clamp(dot(v, up), 0., 1.), 2.2);
        vec3 rd = reflect(-v, normalize(up + vec3(quick - .5, 0., fine - .5) * .05)); float rise = max(dot(rd, up), .05); vec2 rh = normalize((rd - up * dot(rd, up)).xz + 1e-5);
        vec3 sky = mix(uHaze, vec3(.27,.50,.55), smoothstep(.05, .5, rise) * hl), mirror = sky;
        for (int i = 1; i < 7; i++) { float s = float(i * i) * .5; vec2 m = (q + rh * s) / ${SIDE} + .5; vec4 tall = texture2D(uTall, m); float grown = tall.g > tall.r ? texture2D(uHeal, m).r : 1.; if (tall.a * 32. * grown > rise * s + .6) { mirror = mix(tall.rgb * .5, vec3(.12,.17,.11), .45); break; } }

        // ---- healed: clear blue water, running over a bed of pebbles you can count ----
        float dn = max(dot(v, up), .22), close = smoothstep(60., 18., vFar), rip = (quick - .5) * .6 + (fine - .5) * .4;
        vec2 low = q - (v - up * dot(v, up)).xz / dn * deep * .62 + vec2(rip, slow - .5) * (.05 + deep * .22); // where your eye meets the bottom, bent by the ripples
        vec3 bed = mix(vec3(.40,.35,.255), vec3(.50,.455,.35), soft(low * 1.3)) * (.9 + .2 * soft(low * 23.)); // coarse sand
        if (close > 0.) {
          vec4 small = stones(low * 5.2, .30), big = stones(low * 1.9 + 31., .52);
          bed = mix(bed, bed * .62, small.x * .8); bed = mix(bed, pebble(small.z) * small.w, small.y);
          bed = mix(bed, bed * .55, big.x * .85); bed = mix(bed, pebble(big.z) * big.w * (.92 + .16 * soft(low * 14.)), big.y);
          bed = mix(vec3(.37,.345,.29), bed, close);
        } else bed = vec3(.37,.345,.29);
        // light gathers in a bright wavering net on the bottom
        vec2 nq = low * 1.5 + vec2(slow, quick) * .7; float net = abs(soft(nq + t * .16 * uWind) - soft(nq * 1.13 - t * .13 * uWind + 7.)); bed *= 1. + smoothstep(.09, .0, net) * .42 * close * smoothstep(.03, .2, deep);
        // the deeper it is, the bluer
        float blue = smoothstep(.02, .5, deep); vec3 clean = bed * mix(vec3(.90,.97,.98), vec3(.17,.70,1.0), blue) + vec3(.0,.075,.185) * blue;
        clean = mix(clean, vec3(.045,.32,.52), blue * mix(.66, .2, close));
        // the sky and the banks lie on it, broken up by the ripples; you see them best at a slant
        vec3 above = airColor(rise, dot(rd, uSunDir)), shine = mix(above, mirror, .55 * step(.001, distance(mirror, sky)));
        clean = mix(clean, shine, clamp(.01 + fres * .55 + rip * .16, 0., .5) * smoothstep(.0, .12, deep));
        // small bright ripples drawn out along the current, and glints of sun
        float line = smoothstep(.045, .0, abs(quick * .65 + fine * .35 - .5)) * smoothstep(.45, .62, slow); clean = mix(clean, vec3(.72,.89,.95), line * .22 * near * smoothstep(.03, .15, deep));
        clean += vec3(1.,.98,.9) * smoothstep(.76, .80, fine * .55 + quick * .25 + soft(q * 7. + t * .4) * .2) * .45 * near;
        // a thin bright lip where it meets the bank, and white water where it drops
        clean = mix(clean, vec3(.80,.90,.91), smoothstep(.055, .02, deep) * smoothstep(.42, .6, fine * .6 + slow * .4) * .5);
        // the sea's froth pushes a little way up it
        float push_ = smoothstep(.34, .05, vLie.x + (soft(q * vec2(.7, .5) + t * .05) - .5) * .22); clean = mix(clean, vec3(.88,.94,.94), push_ * smoothstep(.62 - push_ * .5, .70 - push_ * .5, soft(q * 2.6 + vec2(slow, quick) * 1.5) * .6 + soft(q * 6.1 - t * .1) * .4) * .9);
        float fall = smoothstep(.2, .42, vLie.y); clean = mix(clean, vec3(.88,.94,.95), fall * smoothstep(.5, .6, quick * .6 + fine * .4) * .85);

        // ---- sewer: thick and dull, nothing to be seen of the bottom ----
        float mud = slow * .6 + quick * .4;
        vec3 dirty = mix(vec3(.066,.062,.036), vec3(.125,.108,.062), smoothstep(.3, .68, mud));
        dirty = mix(dirty, vec3(.105,.115,.05), smoothstep(.52, .74, soft(q * .22 + 11.)) * .6); // a sickly green in places
        dirty = mix(dirty, vec3(.15,.115,.07), shallow * .75); // stirred-up silt by the banks
        dirty = mix(dirty, mix(uHaze, mirror, .5) * .7, clamp(.04 + fres * .42, 0., .4) * (1. - shallow * .7));
        // a thin skin of oil, only seen at a slant, drawn out by the current
        float film = carried(p, vec2(.55, .22), speed * .6, .37), skin = smoothstep(.52, .66, film) * (1. - shallow);
        float sheen = .5 + .5 * cos(6.28 * (film * 1.6 + fine * .22)); dirty += (sheen - .42) * vec3(.07,.062,.048) * skin * (.35 + fres);
        // scum: it gathers in the still water along the banks, and drifts down the middle in torn rafts
        float froth = carried(p, vec2(3.2, 2.2), speed * .5, .69), raft = smoothstep(.64, .74, carried(p, vec2(.7, .28), speed * .6, .23));
        float scum = smoothstep(.44, .58, froth * .55 + shallow * .34 + raft * .24 + (soft(q * vec2(.5, .35)) - .5) * .5);
        float holes = smoothstep(.34, .42, soft(q * 7. + vec2(0., slow * 3.))); dirty = mix(dirty, mix(vec3(.21,.185,.115), vec3(.34,.31,.215), fine), scum * mix(.45, .85, holes) * (1. - uFlow * .5));
        // leaves, scraps and bits of plastic turning slowly as they pass
        vec2 o = vec2(side * 1.25, along * .8 + t * .16 * uWind), c = floor(o); float k = speck(c + 7.), w = k * 6.28 + t * .15 * (k - .5); vec2 l = fract(o) - .5 - (vec2(speck(c), speck(c + 3.)) - .5) * .5; l = mat2(cos(w), -sin(w), sin(w), cos(w)) * l;
        float bit = step(.80, k) * smoothstep(.02, -.01, max(abs(l.x) - .05 - speck(c + 5.) * .06, abs(l.y) - .035)) * near * (1. - shallow * .5); float hue = speck(c + 11.);
        dirty = mix(dirty, hue < .55 ? vec3(.055,.045,.028) : hue < .8 ? vec3(.42,.40,.34) : hue < .9 ? vec3(.34,.09,.06) : vec3(.09,.20,.24), bit);

        vec3 col = mix(dirty, clean, hl);
        // it runs out into the sea
        float mouth = smoothstep(9., 4., along + (slow - .5) * 4.);
        col = mix(col, mix(vec3(.15,.125,.075), vec3(.235,.50,.46), hl), mouth * .85);
        // the thinnest edge is only wet ground
        gl_FragColor = vec4(hazed(col, vFar), wet * mix(.97, mix(.6, .86, smoothstep(.05, .3, deep)), hl) * smoothstep(.2, 4.5, along + (slow - .5) * 2.));
        #include <colorspace_fragment>
      }`,
  }))
  return { mesh, flow }
}
