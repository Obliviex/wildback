// People, animals, birds and sea life. Animals come home in groups as the bay heals.
import { CatmullRomCurve3, TubeGeometry, BufferAttribute, BufferGeometry, DoubleSide, Group, InstancedBufferAttribute, InstancedMesh, Matrix4, Vector3, type Quaternion } from 'three'
import { clamp, coast, height, R, rng, stand, streamX, toWorld } from './globe.ts'
import { plan } from './plan.ts'
import { inView, material, shadowMaterial, uniforms } from './heal.ts'
import { blocked, LIGHTHOUSE, nearPier, PLAZA, type Spot } from './layout.ts'
import { Shape } from './shape.ts'
import { makePeople } from './people.ts'
import { TREES } from './plants.ts'

export type Species = 'rabbit' | 'cat' | 'gull' | 'songbird' | 'fox' | 'deer' | 'turtle' | 'dolphin' | 'flamingo' | 'whale' | 'squirrel' | 'duck' | 'heron'
/** How many pieces have to be cleared before each animal comes home. */
export const RETURNS: { kind: Species; at: number; name: string }[] = [
  { kind: 'gull', at: 12, name: 'Seagulls' }, { kind: 'rabbit', at: 30, name: 'Rabbits' }, { kind: 'songbird', at: 50, name: 'Songbirds' }, { kind: 'cat', at: 65, name: 'Cats' },
  { kind: 'squirrel', at: 80, name: 'Red squirrels' }, { kind: 'fox', at: 100, name: 'Foxes' }, { kind: 'deer', at: 120, name: 'Deer' }, { kind: 'turtle', at: 135, name: 'Sea turtles' },
  { kind: 'duck', at: 145, name: 'Ducks' }, { kind: 'heron', at: 155, name: 'Herons' }, { kind: 'dolphin', at: 165, name: 'Dolphins' }, { kind: 'flamingo', at: 180, name: 'Flamingos' }, { kind: 'whale', at: 200, name: 'A whale' },
]

const leg = (s: Shape, color: string, x: number, y: number, z: number, r: number, h: number, phase: number, amp = 0.6, foot = color) => {
  s.limb = [y, z, phase, amp]
  s.tube(color, [x, y - h / 2, z], r * 0.75, h, r, 7).ball(foot, [x, y - h, z + r * 0.4], [r * 0.95, r * 0.6, r * 1.3])
  s.limb = [0, 0, 0, 0]
}
const legs = (s: Shape, color: string, x: number, y: number, z0: number, z1: number, r: number, h: number, foot?: string, amp?: number) => {
  leg(s, color, x, y, z0, r, h, 0, amp, foot); leg(s, color, -x, y, z0, r, h, Math.PI, amp, foot); leg(s, color, x, y, z1, r, h, Math.PI, amp, foot); leg(s, color, -x, y, z1, r, h, 0, amp, foot)
}
const eyes = (s: Shape, x: number, y: number, z: number, r: number) => s.ball('#2a2430', [x, y, z], [r, r * 1.15, r]).ball('#2a2430', [-x, y, z], [r, r * 1.15, r]).ball('#ffffff', [x * 1.08, y + r * 0.4, z + r * 0.7], [r * 0.32, r * 0.32, r * 0.32]).ball('#ffffff', [-x * 0.92, y + r * 0.4, z + r * 0.7], [r * 0.32, r * 0.32, r * 0.32])
function wing(s: Shape, color: string, tip: string, span: number, chord: number) {
  for (const k of [-1, 1]) {
    const p = [0.08, 0, chord, span * 0.55, 0.05, chord * 0.7, span * 0.5, 0.03, -chord * 0.7, 0.08, 0, chord, span * 0.5, 0.03, -chord * 0.7, 0.08, 0, -chord * 0.7]
    const q = [span * 0.55, 0.05, chord * 0.7, span, 0, -chord * 0.35, span * 0.5, 0.03, -chord * 0.7]
    s.limb = [0, 0, 0, 1]
    for (const [pts, c] of [[p, color], [q, tip]] as const) {
      const g = new BufferGeometry().setAttribute('position', new BufferAttribute(new Float32Array(pts.map((v, i) => (i % 3 ? v : v * k))), 3))
      g.setAttribute('normal', new BufferAttribute(new Float32Array(pts.map((_, i) => (i % 3 === 1 ? 1 : 0))), 3))
      s.add(g, c)
    }
    s.limb = [0, 0, 0, 0]
  }
}

const models: Record<Species, () => Shape> = {
  rabbit() {
    const s = new Shape(), a = '#c99a6b', b = '#f8ead6'
    s.ball(a, [0, 0.42, -0.08], [0.3, 0.32, 0.44]).ball(b, [0, 0.33, 0.08], [0.24, 0.22, 0.3]).ball(a, [0, 0.78, 0.36], [0.23, 0.22, 0.25]).ball(b, [0, 0.71, 0.53], [0.13, 0.1, 0.1]).ball('#e88a8f', [0, 0.76, 0.62], [0.04, 0.03, 0.03]).ball('#ffffff', [0, 0.44, -0.53], [0.14, 0.14, 0.13])
    for (const x of [-0.1, 0.1]) s.ball(a, [x, 1.17, 0.27], [0.075, 0.3, 0.06], [-0.18, 0, -x * 1.6]).ball('#f3b3ab', [x, 1.17, 0.315], [0.04, 0.22, 0.03], [-0.18, 0, -x * 1.6])
    eyes(s, 0.17, 0.83, 0.5, 0.05); legs(s, a, 0.16, 0.24, 0.24, -0.26, 0.09, 0.19, b)
    return s
  },
  cat() {
    const s = new Shape(), a = '#f0a04b', b = '#fff3e0', d = '#cf7a2c'
    s.ball(a, [0, 0.62, 0], [0.26, 0.27, 0.56]).ball(b, [0, 0.53, 0.2], [0.2, 0.2, 0.3]).ball(a, [0, 0.98, 0.56], [0.27, 0.24, 0.24]).ball(b, [0, 0.9, 0.74], [0.13, 0.09, 0.09]).ball('#e88a8f', [0, 0.95, 0.82], [0.035, 0.025, 0.02])
    for (const z of [-0.3, -0.08, 0.14]) s.ball(d, [0, 0.72, z], [0.25, 0.2, 0.05])
    for (const x of [-0.16, 0.16]) s.cone(a, [x, 1.22, 0.52], 0.1, 0.2, 5)
    s.tube(a, [0, 0.95, -0.66], 0.07, 0.75, 0.06, 8, [-0.3, 0, 0]).ball(d, [0, 1.32, -0.77], [0.08, 0.12, 0.08])
    eyes(s, 0.13, 1.02, 0.74, 0.045); legs(s, a, 0.15, 0.48, 0.34, -0.34, 0.085, 0.42, b)
    return s
  },
  fox() {
    const s = new Shape(), a = '#e8743a', b = '#fff3e6', k = '#4a3434'
    s.ball(a, [0, 0.78, 0], [0.3, 0.31, 0.68]).ball(b, [0, 0.72, 0.42], [0.23, 0.27, 0.3]).ball(a, [0, 1.16, 0.72], [0.29, 0.25, 0.27]).add(coneF(), b, [0, 1.08, 1.02], [0.15, 0.13, 0.42]).ball(k, [0, 1.09, 1.24], [0.05, 0.045, 0.045])
    for (const x of [-0.18, 0.18]) s.cone(a, [x, 1.46, 0.66], 0.12, 0.32, 5).cone(k, [x, 1.56, 0.65], 0.07, 0.14, 5)
    s.ball(a, [0, 0.8, -0.95], [0.19, 0.2, 0.52], [0.35, 0, 0]).ball(b, [0, 0.98, -1.4], [0.14, 0.15, 0.2])
    eyes(s, 0.15, 1.22, 0.93, 0.045); legs(s, a, 0.17, 0.62, 0.42, -0.42, 0.09, 0.55, k)
    return s
  },
  deer() {
    const s = new Shape(), a = '#b9774a', b = '#f3dfc4', k = '#5b4033'
    s.ball(a, [0, 1.5, 0], [0.4, 0.42, 0.86]).ball(b, [0, 1.34, 0.05], [0.33, 0.32, 0.68]).tube(a, [0, 2, 0.8], 0.24, 1, 0.16, 10, [0.45, 0, 0]).ball(a, [0, 2.52, 1.08], [0.21, 0.21, 0.27]).ball(b, [0, 2.44, 1.34], [0.13, 0.12, 0.17]).ball(k, [0, 2.49, 1.49], [0.06, 0.05, 0.04]).ball(b, [0, 1.62, -0.85], [0.14, 0.2, 0.1])
    for (const [x, z] of [[0.3, -0.35], [0.33, 0], [0.28, -0.6], [0.26, 0.25]]) for (const k2 of [-1, 1]) s.ball(b, [x * k2, 1.74, z], [0.07, 0.07, 0.07])
    for (const x of [-1, 1]) s.ball(a, [x * 0.28, 2.66, 1], [0.17, 0.07, 0.07], [0, 0, x * 0.45]).tube(k, [x * 0.2, 2.98, 0.95], 0.035, 0.62, 0.022, 6, [-0.25, 0, -x * 0.4]).tube(k, [x * 0.38, 3.12, 1.02], 0.025, 0.36, 0.015, 6, [0.6, 0, -x * 0.7])
    eyes(s, 0.17, 2.57, 1.24, 0.045); legs(s, a, 0.2, 1.25, 0.55, -0.55, 0.095, 1.18, k, 0.42)
    return s
  },
  turtle() {
    const s = new Shape(), a = '#7fb56a', b = '#3f8a63'
    s.ball(b, [0, 0.3, 0], [0.62, 0.36, 0.74]).ball('#e8dca0', [0, 0.18, 0], [0.56, 0.14, 0.68]).ball(a, [0, 0.36, 0.92], [0.2, 0.19, 0.25])
    for (const [x, z] of [[0, 0.05], [0.28, 0.32], [-0.28, 0.32], [0.3, -0.28], [-0.3, -0.28], [0, -0.45]]) s.ball('#5fae76', [x, 0.56 - Math.hypot(x, z) * 0.28, z], [0.17, 0.09, 0.17])
    eyes(s, 0.12, 0.43, 1.05, 0.035)
    for (const [x, z, p] of [[0.6, 0.45, 0], [-0.6, 0.45, 3.14], [0.5, -0.5, 3.14], [-0.5, -0.5, 0]]) { s.limb = [0.2, z, p, 0.5]; s.ball(a, [x, 0.14, z], [0.36, 0.07, 0.17], [0, x > 0 ? 0.5 : -0.5, 0]) }
    s.limb = [0, 0, 0, 0]
    return s
  },
  flamingo() {
    const s = new Shape(), a = '#ff8fa3', b = '#ffb6c1'
    s.ball(a, [0, 1.55, 0], [0.3, 0.33, 0.52]).ball(b, [0.22, 1.6, -0.08], [0.12, 0.24, 0.42]).ball(b, [-0.22, 1.6, -0.08], [0.12, 0.24, 0.42]).cone(a, [0, 1.58, -0.52], 0.14, 0.4, 9, [-1.8, 0, 0])
    const neck = Array.from({ length: 9 }, (_, i) => { const t = i / 8; return new Vector3(0, 1.62 + t * 1.26, 0.38 + t * 0.12 + Math.sin(t * 4.6) * 0.17 * (1 - t * 0.3)) })
    s.add(new TubeGeometry(new CatmullRomCurve3(neck), 18, 0.092, 8), a, [0, 0, 0])
    s.ball(a, [0, 2.9, 0.58], [0.14, 0.14, 0.18]).ball('#fff3e6', [0, 2.86, 0.77], [0.07, 0.07, 0.13]).ball('#33303a', [0, 2.77, 0.89], [0.055, 0.1, 0.06])
    eyes(s, 0.1, 2.95, 0.66, 0.028); leg(s, '#f27a8c', 0.1, 1.3, 0, 0.04, 1.25, 0, 0.4); leg(s, '#f27a8c', -0.1, 1.3, 0, 0.04, 1.25, Math.PI, 0.4)
    return s
  },
  squirrel() {
    const s = new Shape(), a = '#cf5638', b = '#f3e2cf'
    s.ball(a, [0, 0.27, 0], [0.13, 0.15, 0.25]).ball(b, [0, 0.21, 0.1], [0.1, 0.1, 0.16]).ball(a, [0, 0.42, 0.26], [0.12, 0.115, 0.15]).ball('#33262a', [0, 0.4, 0.41], [0.026, 0.024, 0.024])
    for (const x of [-0.07, 0.07]) s.cone(a, [x, 0.57, 0.23], 0.035, 0.13, 5)
    for (let i = 0; i < 7; i++) { const t = i / 6; s.ball(a, [0, 0.27 + Math.sin(t * 2.3) * 0.36, -0.24 - t * 0.42 + t * t * 0.12], [0.07 + Math.sin(t * 3) * 0.06, 0.12, 0.13]) }
    eyes(s, 0.09, 0.45, 0.34, 0.024); legs(s, a, 0.08, 0.16, 0.13, -0.13, 0.045, 0.13, a)
    return s
  },
  duck() {
    const s = new Shape()
    s.ball('#8a4a3a', [0, 0.12, -0.02], [0.27, 0.2, 0.46]).ball('#f3ece6', [0, 0.08, -0.05], [0.29, 0.13, 0.3]).ball('#33292c', [0, 0.17, 0.3], [0.19, 0.2, 0.2]).cone('#33292c', [0, 0.2, -0.5], 0.13, 0.32, 7, [-1.35, 0, 0]).tube('#33292c', [0, 0.36, 0.34], 0.1, 0.3, 0.085, 9).ball('#e58a35', [0, 0.58, 0.37], [0.17, 0.17, 0.19]).cone('#e0503f', [0, 0.54, 0.62], 0.055, 0.24, 6, [1.57, 0, 0])
    return eyes(s, 0.13, 0.61, 0.47, 0.028)
  },
  heron() {
    const s = new Shape(), a = '#98a7bd', b = '#eef0f2'
    s.ball(a, [0, 1.35, -0.05], [0.22, 0.26, 0.5]).ball('#56627c', [0, 1.36, -0.32], [0.2, 0.17, 0.42], [0.25, 0, 0]).ball(b, [0, 1.3, 0.22], [0.16, 0.2, 0.24])
    const neck = Array.from({ length: 8 }, (_, i) => { const t = i / 7; return new Vector3(0, 1.4 + t * 0.95, 0.33 + Math.sin(t * 5) * 0.13) })
    s.add(new TubeGeometry(new CatmullRomCurve3(neck), 16, 0.07, 8), b, [0, 0, 0])
    s.ball(b, [0, 2.38, 0.22], [0.1, 0.1, 0.17]).ball('#2f3547', [0, 2.45, 0.12], [0.075, 0.045, 0.2]).cone('#eaa93f', [0, 2.36, 0.58], 0.05, 0.5, 6, [1.57, 0, 0])
    eyes(s, 0.075, 2.41, 0.3, 0.02); leg(s, '#d9a24a', 0.09, 1.15, 0, 0.032, 1.1, 0, 0.35); leg(s, '#d9a24a', -0.09, 1.15, 0, 0.032, 1.1, Math.PI, 0.35)
    return s
  },
  gull() {
    const s = new Shape()
    s.ball('#ffffff', [0, 0, 0], [0.2, 0.19, 0.5]).ball('#ffffff', [0, 0.1, 0.46], [0.15, 0.15, 0.17]).cone('#f7a93b', [0, 0.07, 0.7], 0.05, 0.2, 6, [1.57, 0, 0]).box('#dfe6ea', [0, 0.02, -0.55], [0.26, 0.03, 0.3])
    eyes(s, 0.1, 0.14, 0.54, 0.025); wing(s, '#cfd9df', '#4a5058', 1.35, 0.24)
    return s
  },
  songbird() {
    const s = new Shape()
    s.ball('#3f9bd6', [0, 0, 0], [0.16, 0.17, 0.27]).ball('#ffb04d', [0, -0.05, 0.08], [0.13, 0.13, 0.2]).ball('#3f9bd6', [0, 0.14, 0.22], [0.13, 0.12, 0.13]).cone('#4a4048', [0, 0.13, 0.38], 0.035, 0.11, 5, [1.57, 0, 0]).box('#2f7cb0', [0, 0.02, -0.34], [0.11, 0.03, 0.28])
    eyes(s, 0.09, 0.17, 0.29, 0.022); wing(s, '#2f7cb0', '#255f8a', 0.55, 0.14)
    return s
  },
  dolphin() {
    const s = new Shape(), a = '#5f93b5', b = '#e6f1f4'
    s.ball(a, [0, 0, 0], [0.42, 0.45, 1.35]).ball(b, [0, -0.13, 0.15], [0.35, 0.36, 1.05]).ball(a, [0, 0.03, 1.2], [0.28, 0.28, 0.35]).ball(a, [0, -0.04, 1.58], [0.12, 0.09, 0.3]).cone(a, [0, 0.55, -0.15], 0.18, 0.55, 5, [-0.5, 0, 0]).ball(a, [0, 0.02, -1.35], [0.15, 0.17, 0.45]).ball(a, [0, 0.04, -1.8], [0.55, 0.06, 0.2]).ball(a, [0.42, -0.2, 0.5], [0.3, 0.05, 0.14], [0, 0.5, -0.5]).ball(a, [-0.42, -0.2, 0.5], [0.3, 0.05, 0.14], [0, -0.5, 0.5])
    return eyes(s, 0.25, 0.08, 1.3, 0.04)
  },
  whale() {
    const s = new Shape(), a = '#3f6d92', b = '#e3ecee'
    s.ball(a, [0, 0, 0], [1.9, 1.7, 4.4]).ball(b, [0, -0.5, 0.6], [1.7, 1.4, 3.6]).ball(a, [0, 0.1, -4.2], [0.6, 0.55, 1.6]).ball(a, [1.1, 0.25, -5.7], [1.35, 0.14, 0.6], [0, -0.45, 0]).ball(a, [-1.1, 0.25, -5.7], [1.35, 0.14, 0.6], [0, 0.45, 0]).ball(a, [2.1, -0.7, 1.4], [1.3, 0.16, 0.55], [0, 0.6, -0.4]).ball(a, [-2.1, -0.7, 1.4], [1.3, 0.16, 0.55], [0, -0.6, 0.4])
    for (let i = -3; i <= 3; i++) s.ball('#c5d3d8', [i * 0.36, -1.45 + Math.abs(i) * 0.12, 1.5], [0.05, 0.4, 2])
    return eyes(s, 1.55, 0, 2.6, 0.13)
  },
}
const coneF = () => { const s = new Shape().cone('#fff', [0, 0, 0], 1, 1, 8, [Math.PI / 2, 0, 0]); return s.parts[0] }

type Being = { x: number; z: number; tx: number; tz: number; turn: number; wait: number; step: number; hop: number; home: Spot; speed: number; seed: number; shown: number; moving: number; slot: number }
type Flock = { kind: Species; mesh: InstancedMesh; step: InstancedBufferAttribute; list: Being[]; size: number; at: number }
const LAND: Partial<Record<Species, { n: number; size: number; speed: number }>> = {
  rabbit: { n: 18, size: 0.82, speed: 2.4 }, cat: { n: 9, size: 1, speed: 1.2 }, fox: { n: 8, size: 1.15, speed: 1.9 }, deer: { n: 11, size: 1.1, speed: 1.3 }, turtle: { n: 10, size: 1, speed: 0.3 }, flamingo: { n: 9, size: 1, speed: 0.5 },
  squirrel: { n: 20, size: 1.25, speed: 2.6 }, duck: { n: 10, size: 1.1, speed: 0.45 }, heron: { n: 5, size: 1, speed: 0.4 },
}

export function makeCreatures() {
  const group = new Group(), flocks: Flock[] = [], rand = rng(61)
  const make = (kind: Species, s: Shape, n: number, size: number, at: number, being: (i: number) => Partial<Being> & Spot) => {
    const wings = kind === 'gull' || kind === 'songbird', k = { limbs: wings ? 'wings' : 'legs', clean: true } as const
    const mesh = new InstancedMesh(s.build(), material(k, wings ? { side: DoubleSide } : {}), n), step = new InstancedBufferAttribute(new Float32Array(n * 2), 2)
    mesh.geometry.setAttribute('aStep', step)
    mesh.castShadow = true
    mesh.customDepthMaterial = shadowMaterial(k)
    mesh.frustumCulled = false
    group.add(mesh)
    const list = Array.from({ length: n }, (_, i): Being => {
      const b = being(i)
      return { tx: b.x, tz: b.z, turn: rand() * 6.28, wait: rand() * 4, step: rand() * 6, hop: 0, home: { x: b.x, z: b.z }, speed: 1, seed: rand(), shown: 0, moving: 0, slot: -1, ...b }
    })
    flocks.push({ kind, mesh, step, list, size, at })
  }
  const ok = (x: number, z: number, room = 0.4) => Math.hypot(x - PLAZA.x, z - PLAZA.z) > 3 && !blocked(x, z, room) && Math.abs(x - streamX(z)) > 2.8 && !TREES.some((t) => Math.hypot(t.x - x, t.z - z) < 0.7)
  const find = (test: (x: number, z: number, d: number) => boolean): Spot => {
    for (let i = 0; i < 4000; i++) { const x = (rand() - 0.5) * 150, z = (rand() - 0.5) * 150; if (Math.hypot(x, z) < 86 && test(x, z, coast(x) - z) && ok(x, z)) return { x, z } }
    return { x: 0, z: 0 }
  }
  const wants: Partial<Record<Species, (x: number, z: number, d: number) => boolean>> = {
    squirrel: (_x, _z, d) => d > 11 && d < 60, duck: (x, _z, d) => d < -1.2 && d > -7 && Math.abs(x + 12 * plan.side) < 30 && !nearPier(x, 3), heron: (x, _z, d) => d > -1.4 && d < 1 && Math.abs(x + 14 * plan.side) < 34 && !nearPier(x, 3),
    rabbit: (_x, _z, d) => d > 12 && d < 45, cat: (_x, _z, d) => d > 10 && d < 40, fox: (_x, _z, d) => d > 34 && d < 84, deer: (_x, _z, d) => d > 40 && d < 92, turtle: (_x, _z, d) => d > 1.5 && d < 8, flamingo: (x, _z, d) => d > -1.6 && d < 0.6 && Math.abs(x - streamX(20)) < 13 && !nearPier(x, 3),
  }
  for (const r of RETURNS) {
    const land = LAND[r.kind]
    if (land) make(r.kind, models[r.kind](), land.n, land.size, r.at, () => ({ ...find(wants[r.kind]!), speed: land.speed }))
    else make(r.kind, models[r.kind](), { gull: 16, songbird: 22, dolphin: 4, whale: 1 }[r.kind as 'gull']!, r.kind === 'gull' ? 1.25 : 1, r.at, () => ({ x: 0, z: 0 }))
  }
  const people = makePeople()
  group.add(people.group)

  const m = new Matrix4(), pitch = new Matrix4(), HIDE = new Matrix4().makeScale(0, 0, 0)
  const point = new Vector3()
  function step(dt: number, cleared: number, scare: Spot | null, eye: { position: Vector3; quaternion: Quaternion }) {
    people.step(dt, eye)
    const time = uniforms.uTime.value
    for (const f of flocks) {
      const here = cleared >= f.at
      let n = 0
      f.list.forEach((b, i) => {
        b.shown = clamp(b.shown + (here ? dt * (0.7 + b.seed) : -dt * 3))
        b.slot = -1
        if (b.shown <= 0) return
        let beat = 0, much = 0
        const s0 = b.shown - 1, pop = 1 + 2.7 * s0 * s0 * s0 + 1.7 * s0 * s0, size = f.size * (0.9 + b.seed * 0.22) * pop
        b.hop = Math.max(0, b.hop - dt * 1.7)
        const jump = Math.abs(Math.sin((1 - b.hop) * Math.PI * 2)) * b.hop * 1.6
        if (f.kind === 'gull' || f.kind === 'songbird') {
          const gull = f.kind === 'gull', flockN = i % (gull ? 4 : 3), cx = gull ? [LIGHTHOUSE.x - 6, -5, 20, -34][flockN] : [8, -28, 28][flockN], cz = gull ? [16, 26, 40, 20][flockN] : [-16, -28, -30][flockN]
          const a = time * (gull ? 0.2 : 0.42) * (flockN % 2 ? 1 : -1) + i * (gull ? 0.62 : 0.3), r = (gull ? 13 : 8) + b.seed * 5 + Math.sin(time * 0.3 + i) * 2, way = flockN % 2 ? 1 : -1
          b.x = cx + Math.cos(a) * r; b.z = cz + Math.sin(a) * r
          const h = Math.max(0, height(b.x, b.z)) + (gull ? 11 : 9) + b.seed * 6 + Math.sin(time * 0.5 + i * 1.3) * 1.4 + b.hop * 5
          stand(b.x, b.z, h, Math.atan2(-Math.sin(a) * way, Math.cos(a) * way), size, size, size, m).multiply(pitch.makeRotationZ(way * 0.28))
          if (point.setFromMatrixPosition(m).distanceTo(eye.position) < 15) m.copy(HIDE) // never right in front of the camera
          const glide = gull ? 0.35 + 0.65 * Math.max(0, Math.sin(time * 0.7 + i * 2)) : 1
          b.step += dt * (gull ? 7 : 17) * (1 + b.hop)
          beat = b.step; much = glide
        } else if (f.kind === 'dolphin' || f.kind === 'whale') {
          const big = f.kind === 'whale', a = time * (big ? 0.055 : 0.17) + (big ? 1 : i * 0.13 + (i % 2) * 0.05), cx = big ? -24 : 4, cz = (big ? 56 : 41) + plan.out, rx = big ? 20 : 27, rz = big ? 9 : 7
          b.x = cx + Math.cos(a) * rx; b.z = cz + Math.sin(a) * rz
          const wave = time * (big ? 0.4 : 1.35) + i * 0.8, up = big ? -0.5 + Math.sin(wave) * 1.3 : -0.75 + Math.sin(wave) * 1.35
          stand(b.x, b.z, up + b.hop * 2, Math.atan2(-Math.sin(a) * rx, Math.cos(a) * rz), size, size, size, m).multiply(pitch.makeRotationX(-Math.cos(wave) * (big ? 0.12 : 0.62)))
        } else {
          if (scare && f.kind !== 'cat' && Math.hypot(scare.x - b.x, scare.z - b.z) < 3.2 && b.wait > 0.2) b.wait = 0.05
          let dx = b.tx - b.x, dz = b.tz - b.z
          const d = Math.hypot(dx, dz)
          let go = 0
          if (b.wait > 0) {
            b.wait -= dt
            if (b.wait <= 0) {
              for (let k = 0; k < 8; k++) {
                const a = Math.random() * 6.283, r = 1.5 + Math.random() * 5, x = b.home.x + Math.cos(a) * r, z = b.home.z + Math.sin(a) * r
                const mid = ok((x + b.x) / 2, (z + b.z) / 2)
                if (ok(x, z) && mid && wants[f.kind as Species]!(x, z, coast(x) - z)) { b.tx = x; b.tz = z; break }
              }
            }
          } else if (d < 0.15) b.wait = 1.5 + Math.random() * 7
          else {
            const sp = b.speed * Math.min(1, d + 0.3)
            dx /= d; dz /= d
            b.x += dx * sp * dt; b.z += dz * sp * dt; go = 1
            let da = Math.atan2(dx, dz) - b.turn
            da = Math.atan2(Math.sin(da), Math.cos(da))
            b.turn += da * Math.min(1, dt * 7)
            b.step += (sp * dt * 5.2) / Math.max(0.5, size)
          }
          b.moving += (go - b.moving) * Math.min(1, dt * 8)
          const hop = f.kind === 'rabbit' || f.kind === 'squirrel' ? Math.abs(Math.sin(b.step * 0.6)) * (f.kind === 'rabbit' ? 0.42 : 0.2) * b.moving : Math.abs(Math.sin(b.step)) * 0.05 * b.moving
          const squash = 1 + Math.sin(time * 2.2 + i * 2) * 0.012 + jump * 0.12
          stand(b.x, b.z, Math.max(f.kind === 'flamingo' || f.kind === 'heron' ? -0.5 : 0, height(b.x, b.z)) + 0.02 + (hop + jump) * size, b.turn, size / Math.sqrt(squash), size * squash, size / Math.sqrt(squash), m)
          beat = b.step; much = b.moving
        }
        if (!inView(point.setFromMatrixPosition(m), f.size)) return
        b.slot = n; f.step.setXY(n, beat, much); f.mesh.setMatrixAt(n++, m)
      })
      f.mesh.count = n
      f.mesh.instanceMatrix.needsUpdate = true
      f.step.needsUpdate = true
    }
  }
  return {
    group, step, flocks, people,
    /** The animal or person nearest a point on screen, measured by `project`. */
    pick(project: (p: Vector3) => number) {
      let best: { kind: Species | 'person'; being: { x: number; z: number; hop: number } } | null = null, near = 30
      for (const f of flocks) f.list.forEach((b) => {
        if (b.shown < 0.5 || b.slot < 0) return
        f.mesh.getMatrixAt(b.slot, m)
        const d = project(point.setFromMatrixPosition(m).addScaledVector(toUp(point), f.size * 0.8))
        if (d < near) { near = d; best = { kind: f.kind, being: b } }
      })
      for (const w of people.everyone) {
        const d = project(toWorld(w.x, w.z, Math.max(0, height(w.x, w.z)) + 1.1, point))
        if (d < near) { near = d; best = { kind: 'person', being: w } }
      }
      return best as { kind: Species | 'person'; being: { x: number; z: number; hop: number } } | null
    },
    startle() { for (const f of flocks) for (const b of f.list) if (b.shown > 0.5) b.hop = 0.6 + Math.random() * 0.4; for (const w of people.everyone) if (Math.random() < 0.7) w.hop = 1 },
  }
}
const up = new Vector3(), centre = new Vector3(0, -R, 0)
const toUp = (p: Vector3) => up.copy(p).sub(centre).normalize()
