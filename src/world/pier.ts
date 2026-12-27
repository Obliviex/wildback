// The piers, as somewhere to stand: a ramp up from the sand, a walk between two ropes, and a wide end you can jump off.
import { height, mix } from './globe.ts'
import { PIERS, type Spot } from './layout.ts'

/** How high the boards are, how long the ramp is, and where on a pier each stretch starts and ends. */
export const BOARDS = 1.04, RAMP = 3.4, HALF = 1.3, WIDE = 3, FOOT = -5.5, HEAD = 11.1, END = 15.25
/** Where a swimmer can climb up, beside the ladder. */
export const LADDER = { x: 2.2, z: 15.12 }
/** What stands on the wide end: the boathouse and its crates. */
const KEEP = [[0, 13.4, 1.34, 1.04], [-2.25, 14, 0.36, 0.32], [2.3, 12.5, 0.33, 0.3]]

/** The pier at a spot, and where on it that is. */
function on(x: number, z: number, room = 0) {
  for (const p of PIERS) {
    const a = x - p.x, b = z - p.z
    if (b > FOOT - RAMP && b < END + room && Math.abs(a) < (b > HEAD - room ? WIDE : HALF) + room) return { p, a, b }
  }
  return null
}
/** How high the boards are here, or nothing where there are none. */
export function boards(x: number, z: number): number | undefined {
  const o = on(x, z)
  if (!o) return undefined
  if (o.b >= FOOT) return BOARDS
  const low = height(o.p.x, o.p.z + FOOT - RAMP) + 0.03
  return Math.max(height(x, z) + 0.03, mix(low, BOARDS, (o.b - FOOT + RAMP) / RAMP))
}
/** Whether something this wide would touch the pier or its ramp. */
export const touches = (x: number, z: number, room: number) => !!on(x, z, room)
/** Whether you can take a step from one spot on the boards to another: not through the ropes, nor into the boathouse. */
export function mayStep(from: Spot, to: Spot, slim: number) {
  const o = on(to.x, to.z), was = on(from.x, from.z)
  if (o && KEEP.some(([x, z, w, d]) => Math.abs(o.a - x) < w + slim && Math.abs(o.b - z) < d + slim)) return false
  if (o) return o.b < FOOT || o.b > HEAD ? true : Math.abs(o.a) < HALF - 0.14 || (!!was && Math.abs(o.a) < Math.abs(was.a))
  if (!was) return true
  if (was.b >= HEAD - 0.3) return Math.abs(was.a) > HALF || was.b > HEAD // off the wide end, into the water
  return FOOT - was.b > RAMP * 0.45 // off the low half of the ramp, onto the sand
}
/** The closest spot on the wide end of any pier. */
export function landing(x: number, z: number) {
  let best: (Spot & { far: number }) | null = null
  for (const p of PIERS) for (const [a, b] of [[Math.min(2.6, Math.max(-2.6, x - p.x)), 11.7], [2.65, Math.min(14.8, Math.max(13.1, z - p.z))], [-2.65, 12.6], [Math.min(2.6, Math.max(-1.3, x - p.x)), 14.86]]) { const far = Math.hypot(p.x + a - x, p.z + b - z); if (!best || far < best.far) best = { x: p.x + a, z: p.z + b, far } }
  return best
}
