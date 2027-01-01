// The other cities, as you see them from high above: each one a small copy of its real streets, water, houses and woods, standing where it really lies.
import { BufferAttribute, BufferGeometry, Color, Group, InstancedMesh, Matrix4, Mesh, SRGBColorSpace, TextureLoader, Vector3 } from 'three'
import { R, mix, neighbours, smooth } from './globe.ts'
import { lookAgain, material, recolor, setWide, thin } from './heal.ts'
import { CITIES, planFor } from './plan.ts'
import { Shape } from './shape.ts'
import towns from './towns.json' with { type: 'json' }

/** How the pictures of the ground are laid out, and how much of a city each one shows, from the middle to the side. */
export const ACROSS = 12, DOWN = 10, TILE = 96
export const TYPES = ['house', 'tower', 'tree', 'palm', 'cypress', 'bloom', 'light', 'church', 'glasshouse', 'clock', 'wheel', 'castle', 'aqueduct', 'windmills', 'stones', 'turbine', 'hallway', 'boat'] as const
type Type = (typeof TYPES)[number]
const LEAFY = new Set<Type>(['tree', 'palm', 'cypress', 'bloom', 'boat'])

/** Everything is one unit wide and one tall, and gets its size from the list. */
function models(): Record<Exclude<Type, 'house'>, Shape> & { walls: Shape; roof: Shape } {
  const s = () => new Shape(), W = '#ffffff', dark = '#5b6f7c'
  const walls = s().box(W, [0, 0.3, 0], [1, 0.7, 1]).box(dark, [0, 0.42, 0], [1.02, 0.13, 0.62]).box(dark, [0, 0.42, 0], [0.62, 0.13, 1.02]).box(dark, [0, 0.16, 0], [0.5, 0.15, 1.02])
  const roof = s(); { // two slopes and two ends
    const p = (x: number, y: number, z: number) => [x * 0.58, 0.62 + y * 0.38, z * 0.58], a = p(-1, 0, -1), b = p(1, 0, -1), c = p(1, 0, 1), d = p(-1, 0, 1), e = p(-0.9, 1, 0), f = p(0.9, 1, 0), g = new BufferGeometry()
    g.setAttribute('position', new BufferAttribute(new Float32Array([...d, ...c, ...f, ...d, ...f, ...e, ...b, ...a, ...e, ...b, ...e, ...f, ...a, ...d, ...e, ...c, ...b, ...f]), 3)); g.computeVertexNormals(); roof.add(g, W)
  }
  const tower = s().box(W, [0, 0.45, 0], [0.9, 1, 0.9]); for (let i = 0; i < 5; i++) tower.box(dark, [0, 0.12 + i * 0.17, 0], [0.93, 0.07, 0.93]); tower.box('#7fa356', [0, 0.97, 0], [0.8, 0.05, 0.8]).box(W, [0.12, 1, 0.1], [0.35, 0.1, 0.35])
  const tree = s().tube('#7d6a58', [0, 0.15, 0], 0.07, 0.5, 0.05, 5).ball(W, [0, 0.55, 0], [0.5, 0.36, 0.5]).ball(W, [0.2, 0.78, 0.08], [0.32, 0.26, 0.32])
  const palm = s().tube('#a08a6c', [0, 0.45, 0], 0.05, 1, 0.035, 5); for (let i = 0; i < 6; i++) { const a = i * 1.047; palm.box(W, [Math.cos(a) * 0.3, 0.9, Math.sin(a) * 0.3], [0.62, 0.03, 0.14], [0, -a, -0.35]) }
  const light = s().tube(W, [0, 0.4, 0], 0.3, 0.85, 0.2, 10).tube('#c9493c', [0, 0.3, 0], 0.3, 0.16, 0.27, 10).tube('#c9493c', [0, 0.62, 0], 0.25, 0.14, 0.22, 10).tube('#ffe7a0', [0, 0.87, 0], 0.16, 0.12, 0.16, 8).cone('#8f3f2c', [0, 0.98, 0], 0.24, 0.13, 8)
  const church = s().box('#f2e6d0', [0.1, 0.2, 0], [0.9, 0.5, 0.5]).tube('#f7efdf', [-0.42, 0.4, 0], 0.17, 0.95, 0.15, 8).ball('#4f93a8', [0.15, 0.48, 0], [0.26, 0.24, 0.26]).cone('#b85a3a', [-0.42, 0.98, 0], 0.22, 0.26, 8)
  const glasshouse = s().box('#e9f4f0', [0, 0.1, 0], [1.3, 0.25, 0.8]).ball('#9fd6cf', [0, 0.2, 0], [0.5, 0.42, 0.42]).ball('#9fd6cf', [-0.45, 0.18, 0], [0.28, 0.26, 0.3]).ball('#9fd6cf', [0.45, 0.18, 0], [0.28, 0.26, 0.3])
  const clock = s().box('#e7cfa4', [0, 0.5, 0], [0.36, 1.1, 0.36]).box('#fffaf0', [0, 0.9, 0], [0.4, 0.2, 0.26]).box('#fffaf0', [0, 0.9, 0], [0.26, 0.2, 0.4]).cone('#8f3f2c', [0, 1.2, 0], 0.3, 0.34, 4, [0, 0.785, 0])
  const wheel = s(); for (let i = 0; i < 14; i++) { const a = i * 0.4488, x = Math.cos(a) * 0.62, y = Math.sin(a) * 0.5; wheel.box('#f4f1ea', [x, 0.66 + y, 0], [0.3, 0.035, 0.06], [0, 0, a + 1.571]); if (i % 2) wheel.box(['#d9584a', '#e9b44a', '#4b9ab0'][i % 3], [x * 1.08, 0.64 + y * 1.1, 0], [0.13, 0.11, 0.13]); else wheel.box('#e4ded2', [x / 2, 0.66 + y / 2, 0], [0.6, 0.02, 0.03], [0, 0, a]) } wheel.box('#d8d2c6', [0.16, 0.3, 0.07], [0.05, 0.75, 0.05], [0, 0, 0.3]).box('#d8d2c6', [-0.16, 0.3, 0.07], [0.05, 0.75, 0.05], [0, 0, -0.3])
  const castle = s().box('#d5bf9b', [0, 0.2, 0], [0.9, 0.5, 0.9]); for (const [x, z] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) castle.tube('#dcc7a4', [x * 0.45, 0.35, z * 0.45], 0.15, 0.85, 0.15, 8).cone('#a4553c', [x * 0.45, 0.86, z * 0.45], 0.19, 0.2, 8)
  const aqueduct = s().box('#d9c4a0', [0, 0.72, 0], [1.9, 0.12, 0.2]); for (let i = 0; i < 6; i++) aqueduct.box('#cdb690', [-0.86 + i * 0.344, 0.33, 0], [0.1, 0.75, 0.18])
  const windmills = s(); for (const [x, z] of [[-0.5, 0.1], [0.1, -0.3], [0.55, 0.3]]) { windmills.tube('#fbf6ea', [x, 0.25, z], 0.19, 0.6, 0.15, 8).cone('#b85a3a', [x, 0.64, z], 0.2, 0.2, 8); for (const a of [0.5, 2.07]) windmills.box('#e9dcc2', [x, 0.56, z + 0.2], [0.72, 0.07, 0.02], [0, 0, a]) }
  const stones = s(); for (let i = 0; i < 9; i++) { const a = i * 0.698; stones.box('#b3aba0', [Math.cos(a) * 0.55, 0.25, Math.sin(a) * 0.55], [0.16, 0.6, 0.1], [0, 1.571 - a, 0]) }
  const turbine = s().tube('#f6f6f2', [0, 0.42, 0], 0.1, 0.95, 0.06, 6); for (let i = 0; i < 3; i++) turbine.box('#ffffff', [Math.sin(i * 2.094) * 0.75, 0.88 + Math.cos(i * 2.094) * 0.19, 0.1], [0.14, 0.4, 0.05], [0, 0, -i * 2.094])
  const hallway = s().box('#d8cdbb', [0, 0.3, 0], [1, 0.8, 1]).box('#3f5f86', [0, 0.72, 0], [0.9, 0.06, 0.9]).box('#7fa356', [0.3, 0.76, 0.3], [0.3, 0.06, 0.3])
  const boat = s().box('#8a5a3a', [0, 0.05, 0], [0.34, 0.13, 1]).cone('#fff6e4', [0, 0.52, 0.02], 0.34, 0.85, 3)
  return { walls, roof, tower, tree, palm, cypress: s().cone(W, [0, 0.62, 0], 0.2, 1.35, 7), bloom: tree, light, church, glasshouse, clock, wheel, castle, aqueduct, windmills, stones, turbine, hallway, boat }
}

export function makeTowns() {
  const all = new Group(), group = new Group(), near = neighbours(), shapes = models(), rows: Record<string, { m: Matrix4; tone: Color; city: number }[]> = {}
  const rim = 30, rings = 9, pos: number[] = [], nor: number[] = [], uv: number[] = [], rgba: number[] = [], idx: number[] = [], foot = new Vector3(), up = new Vector3(), e = new Vector3(), s = new Vector3(), a = new Vector3(), b = new Vector3(), tone = new Color()
  for (const o of near) {
    const look = planFor(o.city), k = o.size, bytes = Uint8Array.from(atob((towns as string[])[o.city]), (c) => c.charCodeAt(0))
    e.fromArray(o.east); s.fromArray(o.south)
    const spot = (x: number, z: number, h: number) => { up.fromArray(o.up).multiplyScalar(R).addScaledVector(e, x * k).addScaledVector(s, z * k).normalize(); foot.copy(up).multiplyScalar(R + h); foot.y -= R }
    // the picture of its land, laid on the planet, fading out towards the edge
    const first = pos.length / 3, tu = o.city % ACROSS, tv = Math.floor(o.city / ACROSS)
    for (let j = 0; j <= rings; j++) for (let i = 0; i < rim; i++) {
      const r = (j / rings) * TILE * 0.985, t = (i / rim) * 6.283185, x = Math.cos(t) * r, z = Math.sin(t) * r
      spot(x, z, o.level + 0.55); pos.push(foot.x, foot.y, foot.z); nor.push(up.x, up.y, up.z); uv.push((tu + 0.5 + x / TILE / 2) / ACROSS, 1 - (tv + 0.5 + z / TILE / 2) / DOWN); rgba.push(1, 1, 1, smooth(1, 0.8, j / rings))
      if (j < rings) { const p = first + j * rim + i, q = first + j * rim + ((i + 1) % rim); idx.push(p, q, p + rim, q, q + rim, p + rim) }
    }
    for (let i = 0; i < bytes.length; i += 8) {
      const type = TYPES[bytes[i]], x = (bytes[i + 1] / 127.5 - 1) * TILE, z = (bytes[i + 2] / 127.5 - 1) * TILE, t = (bytes[i + 3] / 255) * 6.283185, w = (bytes[i + 4] / 10) * k, d = (bytes[i + 5] / 10) * k, h = (bytes[i + 6] / 5) * k, n = bytes[i + 7], v = 0.86 + ((i * 7) % 11) * 0.025
      spot(x, z, o.level + 0.5)
      b.copy(s).addScaledVector(up, -s.dot(up)).normalize(); a.crossVectors(up, b); const c = Math.cos(t), q = Math.sin(t)
      const m = new Matrix4().makeBasis(new Vector3().copy(a).multiplyScalar(c).addScaledVector(b, -q).multiplyScalar(w), up.clone().multiplyScalar(h), new Vector3().copy(a).multiplyScalar(q).addScaledVector(b, c).multiplyScalar(d)).setPosition(foot)
      const add = (name: string, color: string) => (rows[name] ??= []).push({ m, tone: tone.set(color).multiplyScalar(v).clone(), city: o.city })
      if (type === 'house') { add('walls', look.look.walls[n % look.look.walls.length]); add('roof', look.look.roofs[n % look.look.roofs.length]) }
      else if (type === 'tower') add(type, look.look.tower[n % 4])
      else if (type === 'bloom') add(type, look.grove.bloom[n & 1])
      else add(type, type === 'tree' ? ['#6f8f3c', '#8aa044', '#59803a', '#a0a84c'][n] : type === 'palm' ? '#8fa54a' : type === 'cypress' ? '#4f7340' : '#ffffff')
    }
  }
  const g = new BufferGeometry().setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)).setAttribute('normal', new BufferAttribute(new Float32Array(nor), 3)).setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2)).setAttribute('color', new BufferAttribute(new Float32Array(rgba), 4))
  g.setIndex(idx)
  if (typeof document !== 'undefined') {
    const map = new TextureLoader().load(new URL('./towns.jpg', import.meta.url).href); map.colorSpace = SRGBColorSpace; map.anisotropy = 8
    const land = new Mesh(g, material({ clean: true }, { map, transparent: true })); land.renderOrder = 6; group.add(land)
  }
  const parts: { mesh: InstancedMesh; list: { tone: Color; city: number }[] }[] = []
  let done = 0
  for (const [name, list] of Object.entries(rows)) {
    const mesh = new InstancedMesh(shapes[name as keyof typeof shapes].build(), material({ clean: true }), list.length)
    list.forEach((o, i) => { mesh.setMatrixAt(i, o.m); mesh.setColorAt(i, o.tone) })
    mesh.frustumCulled = false; group.add(mesh); parts.push({ mesh, list })
    thin(mesh, list.map((o) => o.m), LEAFY.has(name as Type) ? (_h, i) => list[i].city < done : () => true)
  }
  /** What smoke and dust do to every colour. */
  const grime = new Color(0.60, 0.50, 0.40), shade = new Color()
  all.add(group)
  return {
    group: all, count: CITIES,
    /** From the streets they lie below the horizon, so there is no need to draw them. */
    from(high: number) { if (group.visible !== high > 34) { group.visible = high > 34; lookAgain() } },
    /** The first `n` cities are green again. */
    heal(n: number) {
      done = n
      const c = g.attributes.color as BufferAttribute, each = (rings + 1) * rim
      near.forEach((o, i) => { const on = o.city < n; for (let q = i * each; q < (i + 1) * each; q++) c.setXYZ(q, on ? 1 : grime.r, on ? 1 : grime.g, on ? 1 : grime.b) })
      c.needsUpdate = true
      for (const p of parts) recolor(p.mesh, (i, out) => { const o = p.list[i]; shade.copy(o.tone); if (o.city >= n) { const l = mix(shade.g, 0.45, 0.45); shade.setRGB(mix(shade.r, l, 0.6), mix(shade.g, l, 0.6), mix(shade.b, l, 0.6)).multiply(grime) } shade.toArray(out, i * 3) })
      setWide(near.filter((o) => o.city < n).map((o) => new Vector3().fromArray(o.up)))
    },
  }
}
