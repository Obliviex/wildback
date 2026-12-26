// 200 pieces of rubbish, one for each minute, and the litter and heaps that fade with them.
import { Color, Group, InstancedMesh, Matrix4 } from 'three'
import { coast, height, rng, stand } from './globe.ts'
import { material, shadowMaterial, thin } from './heal.ts'
import { blocked, JUNK, PLAZA } from './layout.ts'
import { Shape } from './shape.ts'

const S = () => new Shape()
export const models = [
  S().ring('#3a3a40', [0, 0.32, 0], 0.72, 0.3, [Math.PI / 2, 0, 0]).ring('#46464d', [0.35, 0.85, 0.2], 0.66, 0.27, [Math.PI / 2.4, 0.2, 0]).tube('#8f9399', [0, 0.3, 0], 0.4, 0.2, 0.4, 10),
  S().tube('#d9693b', [0, 0.95, 0], 0.68, 1.9, 0.68, 14).tube('#a94c2b', [0, 0.65, 0], 0.72, 0.1, 0.72, 14).tube('#a94c2b', [0, 1.3, 0], 0.72, 0.1, 0.72, 14).tube('#8c3f26', [0, 1.92, 0], 0.6, 0.05, 0.6, 14).tube('#3f7f93', [1.25, 0.62, 0.3], 0.62, 1.7, 0.62, 14, [Math.PI / 2, 0, 0.6]),
  S().ball('#3d4148', [0, 0.6, 0], [0.85, 0.75, 0.8]).cone('#3d4148', [0, 1.4, 0], 0.22, 0.5, 7).ball('#5b616b', [1, 0.45, 0.4], [0.65, 0.55, 0.6]).cone('#5b616b', [1, 1.05, 0.4], 0.18, 0.4, 7).ball('#e8e2d3', [-0.5, 0.4, 0.85], [0.55, 0.48, 0.5]).cone('#e8e2d3', [-0.5, 0.9, 0.85], 0.15, 0.35, 7),
  S().box('#c4553f', [0, 0.85, 0], [1.75, 0.65, 3.7]).box('#b14a37', [0, 1.4, -0.2], [1.5, 0.65, 1.8]).box('#53616a', [0, 1.42, 0.72], [1.3, 0.5, 0.08], [-0.25, 0, 0]).box('#53616a', [0.76, 1.42, -0.2], [0.05, 0.42, 1.4]).box('#53616a', [-0.76, 1.42, -0.2], [0.05, 0.42, 1.4]).box('#8b8f93', [0, 0.65, 1.9], [1.8, 0.2, 0.16], [0, 0, 0.14]).tube('#33343a', [0.85, 0.45, 1.15], 0.42, 0.28, 0.42, 12, [0, 0, Math.PI / 2]).tube('#33343a', [-0.85, 0.45, -1.2], 0.42, 0.28, 0.42, 12, [0, 0, Math.PI / 2]).tube('#33343a', [-0.85, 0.45, 1.15], 0.42, 0.28, 0.42, 12, [0, 0, Math.PI / 2]).ball('#ffe9a3', [0.6, 0.9, 1.85], [0.16, 0.16, 0.08]),
  S().box('#c08a52', [0, 0.6, 0], [1.3, 1.2, 1.2]).box('#8f6237', [0, 0.6, 0.62], [1.35, 0.16, 0.06], [0, 0, 0.7]).box('#8f6237', [0, 1.12, 0.62], [1.36, 0.16, 0.06]).box('#8f6237', [0, 0.1, 0.62], [1.36, 0.16, 0.06]).box('#d8a268', [0.9, 0.3, 0.8], [0.8, 0.6, 0.7], [0, 0.5, 0]),
  S().tube('#4fae8f', [0, 0.45, 0], 0.42, 1.5, 0.42, 14, [0, 0, 1.45]).tube('#4fae8f', [-1.02, 0.56, 0], 0.4, 0.55, 0.15, 14, [0, 0, 1.45]).tube('#e8544a', [-1.38, 0.6, 0], 0.18, 0.2, 0.18, 12, [0, 0, 1.45]).tube('#fff3dd', [0.05, 0.45, 0], 0.435, 0.6, 0.435, 14, [0, 0, 1.45]),
  S().box('#e4e6e2', [0, 1.05, 0], [1.25, 2.2, 1.1], [0, 0, 0.1]).box('#b9bdb8', [0.02, 1.5, 0.57], [1.2, 0.05, 0.04], [0, 0, 0.1]).box('#8b8f93', [-0.5, 1.2, 0.62], [0.08, 0.5, 0.08], [0, 0, 0.1]).box('#d3d6d1', [1.05, 0.35, 0.5], [0.9, 0.7, 0.8], [0, 0.6, 0]),
  S().box('#4c4a50', [0, 0.65, 0], [1.6, 1.2, 0.9]).box('#7fa3a8', [-0.12, 0.68, 0.46], [1.1, 0.88, 0.04]).box('#33343a', [-0.05, 0.75, 0.49], [0.5, 0.07, 0.02], [0, 0, 0.8]).box('#33343a', [-0.2, 0.6, 0.49], [0.4, 0.06, 0.02], [0, 0, -0.5]).tube('#8b8f93', [0.3, 1.6, 0], 0.025, 0.9, 0.025, 5, [0, 0, -0.5]).tube('#8b8f93', [-0.2, 1.6, 0], 0.025, 0.9, 0.025, 5, [0, 0, 0.4]),
  S().tube('#e2483d', [0, 0.42, 0], 0.4, 1.2, 0.4, 14, [Math.PI / 2, 0, 0.3]).tube('#d5d8d6', [0.18, 0.42, 0.6], 0.36, 0.06, 0.36, 14, [Math.PI / 2, 0, 0.3]).tube('#3b7dbd', [1, 0.6, -0.2], 0.4, 1.2, 0.4, 14).tube('#d5d8d6', [1, 1.22, -0.2], 0.36, 0.05, 0.36, 14),
  (() => {
    const s = S().box('#d9693b', [0, 1.22, -0.85], [0.95, 0.1, 0.1])
    for (let i = 0; i < 6; i++) { s.box('#a6abad', [-0.45 + i * 0.18, 0.75, 0.1], [0.04, 0.05, 1.6]); for (const k of [-0.7, 0.9]) s.box('#a6abad', [-0.45 + i * 0.18, 1, k], [0.04, 0.55, 0.04]) }
    for (let i = 0; i < 8; i++) for (const x of [-0.48, 0.48]) s.box('#a6abad', [x, 1, -0.7 + i * 0.23], [0.04, 0.55, 0.04])
    for (const x of [-0.48, 0.48]) s.box('#a6abad', [x, 1.28, 0.1], [0.06, 0.06, 1.7])
    for (const x of [-0.4, 0.4]) for (const z of [-0.6, 0.7]) s.tube('#33343a', [x, 0.14, z], 0.14, 0.1, 0.14, 8, [0, 0, 1.57]).box('#8b8f93', [x, 0.45, z], [0.05, 0.6, 0.05])
    return s.ball('#3d4148', [0, 1.1, 0.1], [0.42, 0.42, 0.6])
  })(),
]

const HIDDEN = new Matrix4().makeScale(0, 0, 0)
export function makeJunk() {
  const group = new Group(), all = new Group(), litter = new Group(), mat = material({ clean: true })
  const slot: number[] = [], count = models.map(() => 0)
  for (const j of JUNK) slot[j.id] = count[j.kind]++
  const make = (into: Group) => models.map((s, k) => {
    const m = new InstancedMesh(s.build(), mat, count[k])
    m.castShadow = m.receiveShadow = true
    m.frustumCulled = false
    into.add(m)
    return m
  })
  const live = make(group), before = make(all)
  const rest = JUNK.map((j) => stand(j.x, j.z, j.h - 0.05, j.turn, j.size).multiply(new Matrix4().makeRotationZ(j.tilt * 0.6)))
  JUNK.forEach((j) => { live[j.kind].setMatrixAt(slot[j.id], rest[j.id]); before[j.kind].setMatrixAt(slot[j.id], rest[j.id]) })
  all.visible = false

  const r = rng(77), scraps = [S().box('#e8e2d3', [0, 0.1, 0], [0.5, 0.05, 0.4], [0.2, 0, 0.2]), S().tube('#e2483d', [0, 0.12, 0], 0.12, 0.4, 0.12, 8, [1.57, 0, 0]), S().tube('#5fb7c9', [0, 0.12, 0], 0.13, 0.55, 0.06, 8, [1.57, 0, 0.4]), S().box('#c08a52', [0, 0.18, 0], [0.45, 0.32, 0.4], [0.1, 0.3, 0.1]), S().ball('#494d55', [0, 0.2, 0], [0.34, 0.28, 0.32])]
  const spots = scraps.map(() => [] as Matrix4[])
  for (let i = 0; i < 9000 && spots.flat().length < 2300; i++) {
    const q = 94 * Math.sqrt(r()), a = r() * 6.283, x = q * Math.cos(a), z = q * Math.sin(a), d = coast(x) - z
    if (d < -14 || blocked(x, z, 0)) continue
    spots[i % 5].push(stand(x, z, Math.max(0, height(x, z)), r() * 6.3, 0.8 + r() * 0.8))
  }
  const lm = material({ grows: 'litter', clean: true }), ls = shadowMaterial({ grows: 'litter' })
  const put = (s: Shape, list: Matrix4[], shadow: boolean) => {
    const m = new InstancedMesh(s.build(), lm, list.length)
    list.forEach((t, i) => m.setMatrixAt(i, t))
    m.frustumCulled = false
    m.receiveShadow = true
    if (shadow) { m.castShadow = true; m.customDepthMaterial = ls }
    litter.add(m)
    thin(m, list, (h) => h < 0.56)
  }
  scraps.forEach((s, i) => put(s, spots[i], false))
  // big heaps of rubbish
  const heap = S(), hues = ['#6d6257', '#7b6d5d', '#5a5550', '#8a5b45', '#50646b', '#8f8271', '#b9ad97', '#a24a3a', '#3d4148'], hr = rng(3)
  heap.ball('#6b5d4e', [0, 0.1, 0], [2.7, 1.6, 2.5])
  for (let i = 0; i < 48; i++) {
    const a = hr() * 6.283, q = hr(), y = 1.7 * (1 - q * q) + 0.1, c = new Color(hues[Math.floor(hr() * hues.length)]).getHex(), at: [number, number, number] = [Math.cos(a) * q * 2.7, y, Math.sin(a) * q * 2.5], s = 0.3 + hr() * 0.5, t: [number, number, number] = [hr() * 3, hr() * 3, hr() * 3]
    if (i % 3) heap.box(c, at, [s * 1.5, s, s * 1.2], t)
    else if (i % 2) heap.ball(c, at, [Math.min(s, 0.44), s * 0.8 > 0.44 ? 0.44 : s * 0.8, Math.min(s, 0.44)])
    else heap.ring(c, at, s, s * 0.4, t, 5, 9)
  }
  const heaps: Matrix4[] = []
  for (let i = 0; i < 4000 && heaps.length < 52; i++) {
    const q = 86 * Math.sqrt(r()), a = r() * 6.283, x = q * Math.cos(a), z = q * Math.sin(a)
    if (coast(x) - z < 5 || blocked(x, z, 2) || Math.hypot(x - PLAZA.x, z - PLAZA.z) < 5) continue
    heaps.push(stand(x, z, height(x, z) - 0.1, r() * 6, 0.7 + r() * 0.8))
  }
  put(heap, heaps, true)

  const m = new Matrix4(), n = new Matrix4()
  return {
    group, all, litter,
    /** Draws one piece lifted by `up`, turned by `spin` and scaled by `size`; 0 hides it. */
    pose(id: number, up = 0, spin = 0, size = 1, squash = 1) {
      const j = JUNK[id], mesh = live[j.kind]
      if (size <= 0) mesh.setMatrixAt(slot[id], HIDDEN)
      else if (!up && !spin && size === 1 && squash === 1) mesh.setMatrixAt(slot[id], rest[id])
      else mesh.setMatrixAt(slot[id], stand(j.x, j.z, j.h + up, j.turn + spin, j.size * size, j.size * size * squash, j.size * size, m).multiply(n.makeRotationZ(j.tilt * 0.6)))
      mesh.instanceMatrix.needsUpdate = true
    },
  }
}
