// Street lamps after dark: a halo round every one, and a warm pool of light on the ground below.
import { AdditiveBlending, BufferAttribute, BufferGeometry, CanvasTexture, Group, Mesh, MeshBasicMaterial, Points, PointsMaterial, SRGBColorSpace, Vector3 } from 'three'
import { height, toWorld } from './globe.ts'

/** Where the street lamps stand, and how high the light is. Filled in when the streets are laid out. */
export const LAMPS: { x: number; z: number; h: number }[] = []
const soft = () => { const c = document.createElement('canvas'), g = c.getContext('2d')!; c.width = c.height = 64; const r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, '#fff'); r.addColorStop(0.2, '#ffffff77'); r.addColorStop(0.55, '#ffffff18'); r.addColorStop(1, '#fff0'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace; return t }
export function makeLamps() {
  const group = new Group(), P: number[] = [], C: number[] = [], H: number[] = [], v = new Vector3(), REACH = 5.2, RINGS = 5, WEDGES = 14
  for (const o of LAMPS) {
    toWorld(o.x, o.z, height(o.x, o.z) + o.h, v); H.push(v.x, v.y, v.z)
    const spot = (a: number, b: number) => { const r = (a / RINGS) * REACH, w = (b / WEDGES) * 6.28319, x = o.x + Math.cos(w) * r, z = o.z + Math.sin(w) * r, s = (1 - a / RINGS) ** 1.7; toWorld(x, z, Math.max(0.03, height(x, z)) + 0.06, v); P.push(v.x, v.y, v.z); C.push(s, s * 0.56, s * 0.2) }
    for (let i = 0; i < RINGS; i++) for (let k = 0; k < WEDGES; k++) { spot(i, k); spot(i, k + 1); spot(i + 1, k); if (i) { spot(i, k + 1); spot(i + 1, k + 1); spot(i + 1, k) } else { spot(i + 1, k); spot(i, k + 1); spot(i + 1, k + 1) } }
  }
  const floor = new BufferGeometry().setAttribute('position', new BufferAttribute(new Float32Array(P), 3)).setAttribute('color', new BufferAttribute(new Float32Array(C), 3))
  const pool = new MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, blending: AdditiveBlending, fog: false, opacity: 0, polygonOffset: true, polygonOffsetFactor: -2 }), warm = new Mesh(floor, pool); warm.frustumCulled = false; warm.renderOrder = 4
  const halo = new PointsMaterial({ size: 1.7, color: '#ffbf6e', map: typeof document === 'undefined' ? null : soft(), transparent: true, depthWrite: false, blending: AdditiveBlending, fog: false, opacity: 0 }), dots = new Points(new BufferGeometry().setAttribute('position', new BufferAttribute(new Float32Array(H), 3)), halo); dots.frustumCulled = false; dots.renderOrder = 6
  const inner = new Group(); inner.add(warm, dots); group.add(inner); inner.visible = false
  return { group, step(on: number, time: number, still: boolean) { inner.visible = on > 0.01 && LAMPS.length > 0; const f = still ? 1 : 1 + Math.sin(time * 2.1) * 0.015; pool.opacity = on * 0.34 * f; halo.opacity = on * 0.85 * f } }
}
