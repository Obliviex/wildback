// How movement feels. Every important number is here, so it can be tuned in one place.
export const FEEL = {
  bike: {
    spring: 70, // how hard the bike pulls itself back upright: more is stiffer
    damping: 10, // how fast the wobble dies down: less swings on for longer
    lean: 0.24, // how far it leans into a bend at full speed
    dive: 0.011, // how much the front dips when you brake and lifts when you set off
  },
  boat: { spring: 7, damping: 2.6, lean: 0.17, dive: 0.05 }, // heavy and slow: it swings through and settles
  foot: { spring: 60, damping: 11, lean: 0.006, dive: 0.0035 }, // your own view, on foot: only just enough to feel
  grip: 0.62, // how well barrels, crates and balls hold on to the ground
  bounce: 0.18, // how much of a fall they give back
}
/** A weight on a spring: it follows what it is asked for, a little late, and swings past it a little. */
export function springy(k: { spring: number; damping: number }) {
  let x = 0, v = 0
  return { get x() { return x }, to(want: number, dt: number) { for (let left = Math.min(dt, 0.1); left > 1e-5; left -= 1 / 120) { const h = Math.min(left, 1 / 120); v += ((want - x) * k.spring - v * k.damping) * h; x += v * h } return x }, rest() { x = v = 0 } }
}
