// What you plant yourself, on foot. It starts small and grows while you focus.
import { Color, Group, IcosahedronGeometry, InstancedBufferAttribute, InstancedMesh, Matrix4, Float32BufferAttribute } from 'three'
import { clamp, height, mix, smooth, stand } from './globe.ts'
import { material } from './heal.ts'
import { floorAt, roadDistance, type Spot } from './layout.ts'
import { TREES, type GardenParts } from './plants.ts'
import { standsNow } from './walk.ts'

export type Plant = 'flower' | 'bush' | 'tree'
/** `at` is how much you had focused in all when it went into the ground, in milliseconds, and `v` makes each one a little different. */
export type Planted = { kind: Plant; x: number; z: number; at: number; v: number }
/** Minutes of focus until it is fully grown, how much room it needs, and how far it keeps from the streets. */
export const GROWS: Record<Plant, { minutes: number; room: number; street: number; young: number }> = {
  flower: { minutes: 10, room: 0.3, street: 1.3, young: 0.6 }, bush: { minutes: 25, room: 0.8, street: 1.9, young: 0.45 }, tree: { minutes: 60, room: 1.7, street: 2.4, young: 0.3 },
}
/** How big it is now, as a share of its full size. */
export const grownTo = (p: Planted, focused: number) => mix(GROWS[p.kind].young, 1, smooth(0, 1, clamp((focused - p.at) / (GROWS[p.kind].minutes * 60_000))))
/** Why something can't go here, or nothing if it can. */
export function refuse(kind: Plant, at: Spot, free: (x: number, z: number, room: number) => boolean, others: readonly Planted[]): string {
  const g = GROWS[kind]
  if (floorAt(at.x, at.z) - Math.max(0, height(at.x, at.z)) > 0.05) return 'Not on the boards'
  if (roadDistance(at.x, at.z) < g.street) return 'Keep the street clear'
  if (!free(at.x, at.z, kind === 'flower' ? 0.1 : 0.35)) return 'No room here'
  if (others.some((o) => Math.hypot(o.x - at.x, o.z - at.z) < Math.max(g.room, kind === 'flower' ? 0 : GROWS[o.kind].room) * 0.95)) return 'Too close to another one'
  return ''
}
export const MOST = 240
const PETALS = ['#5666c4', '#f3ead6', '#d8607a', '#ead183', '#7a70c4', '#e88a5a'].map((c) => new Color(c))

export function makeGarden(parts: GardenParts) {
  const group = new Group(), m = new Matrix4(), all: (Planted & { pop: number })[] = []
  const beds = (Object.keys(parts) as Plant[]).flatMap((kind) => parts[kind].map((list, n) => ({ kind, n, of: parts[kind].length, meshes: list.map((p) => {
    const g = p.g.clone(), mesh = new InstancedMesh(g, p.mat, MOST)
    g.setAttribute('aStart', new InstancedBufferAttribute(new Float32Array(MOST).fill(-1), 1)) // planted by hand, so it doesn't wait for the ground to heal
    if (p.petals) for (let i = 0; i < MOST; i++) mesh.setColorAt(i, PETALS[0])
    if (p.shadow) { mesh.castShadow = true; mesh.customDepthMaterial = p.shadow }
    mesh.receiveShadow = true; mesh.frustumCulled = false; mesh.count = 0; mesh.visible = false
    group.add(mesh)
    return mesh
  }) })))
  let focused = 0, moving = false
  function lay() {
    for (const b of beds) {
      let n = 0
      for (const p of all) {
        if (p.kind !== b.kind || Math.floor(p.v * b.of) !== b.n) continue
        const u = clamp(p.pop), spring = u >= 1 ? 1 : 1 + 2.7 * (u - 1) ** 3 + 1.7 * (u - 1) ** 2, size = grownTo(p, focused) * Math.max(0.001, spring) * (p.kind === 'tree' ? 0.85 : p.kind === 'bush' ? 1.05 : 1.25) * (0.88 + ((p.v * 37) % 1) * 0.24)
        stand(p.x, p.z, height(p.x, p.z) - 0.02, p.v * 50, size, size, size, m)
        for (const mesh of b.meshes) { mesh.setMatrixAt(n, m); if (mesh.instanceColor) mesh.setColorAt(n, PETALS[Math.floor(p.v * 600) % PETALS.length]) }
        n++
      }
      for (const mesh of b.meshes) { mesh.count = n; mesh.visible = n > 0; mesh.instanceMatrix.needsUpdate = true; if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true }
    }
  }
  const root = (p: Planted) => { if (p.kind === 'flower') return; standsNow(p, p.kind === 'tree' ? 0.35 : 0.4); if (p.kind === 'tree') TREES.push({ x: p.x, z: p.z, r: 1.6 }) }

  // seeds thrown down for the animals
  const grain = new IcosahedronGeometry(1, 0)
  grain.setAttribute('color', new Float32BufferAttribute(Array.from({ length: grain.attributes.position.count }, () => [0.74, 0.5, 0.2]).flat(), 3))
  const GRAINS = 34, seeds = new InstancedMesh(grain, material({ clean: true }), GRAINS), fall = Array.from({ length: GRAINS }, () => ({ x: 0, z: 0, fx: 0, fz: 0, turn: 0 }))
  seeds.frustumCulled = false; seeds.visible = false; seeds.castShadow = true; group.add(seeds)
  let thrown = 99, last = 0
  return {
    group,
    get list(): readonly Planted[] { return all },
    /** Everything planted here before, and how much you have focused in all. */
    set(list: readonly Planted[], total: number) { all.length = 0; focused = total; for (const p of list) { all.push({ ...p, pop: 1 }); root(p) } lay() },
    add(p: Planted) { all.push({ ...p, pop: 0 }); root(p); moving = true },
    /** Time spent focusing makes everything a bit bigger. */
    set focused(v: number) { if (Math.abs(v - focused) < 15_000) return; focused = v; if (all.length) lay() },
    /** A handful of seeds, from `from` to the ground at `to`, that lies there for `seconds`. */
    scatter(from: Spot, to: Spot, seconds: number) {
      for (const g of fall) { const a = Math.random() * 6.283, r = Math.sqrt(Math.random()) * 0.42; Object.assign(g, { fx: from.x, fz: from.z, x: to.x + Math.cos(a) * r, z: to.z + Math.sin(a) * r, turn: a }) }
      thrown = 0; last = seconds; seeds.visible = true
    },
    step(dt: number) {
      if (moving) { moving = false; for (const p of all) if (p.pop < 1) { p.pop += dt * 2; moving = true } lay() }
      if (!seeds.visible) return
      thrown += dt
      const u = clamp(thrown / 0.45), left = clamp((last - thrown) / last)
      fall.forEach((g, i) => {
        const x = mix(g.fx, g.x, u), z = mix(g.fz, g.z, u), size = i / GRAINS < left ? 1 : 0.001 // they get eaten one by one
        seeds.setMatrixAt(i, stand(x, z, mix(1, 0, u * u) + floorAt(x, z) + 0.008, g.turn, 0.011 * size, 0.008 * size, 0.017 * size, m))
      })
      seeds.instanceMatrix.needsUpdate = true
      if (thrown > last) seeds.visible = false
    },
  }
}
