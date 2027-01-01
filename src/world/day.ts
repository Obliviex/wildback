// The time of day: where the sun and moon stand, and how much of each kind of light there is.
import { Vector3 } from 'three'
import { clamp, mix, smooth } from './globe.ts'

/** What can be picked in the settings. `day` goes round by itself, `clock` follows the real time, and `plain` is the light from before there were evenings. */
export const TIMES = ['day', 'clock', 'sunrise', 'noon', 'sunset', 'night', 'plain'] as const
export type Time = (typeof TIMES)[number]
/** How many real minutes one whole day in the world takes. */
export const DAY_MINUTES = 24
const FIXED: Partial<Record<Time, number>> = { sunrise: 6.9, noon: 12, sunset: 16.4, night: 22.6, plain: 12 }
/** The hour in the world, from 0 to 24. Nights go by three times as fast as days. */
export function hourOf(time: Time, now: number) {
  const fixed = FIXED[time]
  if (fixed !== undefined) return fixed
  if (time === 'clock') { const d = new Date(now); return d.getHours() + d.getMinutes() / 60 + d.getSeconds() / 3600 }
  const f = (now / 60_000 / DAY_MINUTES) % 1, lit = 0.8 // 14 hours of light and dusk in the first four fifths, 10 of night in the rest
  return (5 + (f < lit ? (f / lit) * 14 : 14 + ((f - lit) / (1 - lit)) * 10)) % 24
}
/** `set` is the side the sun goes down on, as an angle, and `way` which way round it gets there. */
export function lightAt(hour: number, set: number, way: number) {
  const t = (hour - 6) / 12, up = Math.asin(Math.sin(clamp(t, -0.04, 1.04) * Math.PI) * 0.87), a = set + way * (1 - clamp(t)) * 3.3
  const night = Math.max(smooth(17.95, 19.1, hour), smooth(6.05, 4.9, hour)), moonT = ((hour + 6) % 24) / 12, moonUp = 0.35 + Math.sin(clamp(moonT) * Math.PI) * 0.45, ma = set - way * (0.5 + clamp(moonT) * 1.1)
  const dir = (az: number, el: number) => new Vector3(-Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el)), moon = hour > 18.45 || hour < 5.55
  return {
    /** Where the light comes from, never quite flat so the shadows stay on the ground. */
    dir: moon ? dir(ma, moonUp) : dir(a, Math.max(up, 0.085)),
    /** Where the sun is for painting the sky. In the night it waits just under the edge of the world. */
    sky: dir(hour < 5 ? set + way * 3.3 : a, Math.max(up, 0.01)),
    moon, night,
    /** 1 when the sun is low and everything turns gold, 0 in the middle of the day. */
    gold: smooth(0.82, 0.48, up),
    /** The light of the sun or moon itself: out for a moment when they change places. */
    bright: moon ? smooth(18.45, 19.3, hour) + smooth(5.55, 4.7, hour) : smooth(-0.01, 0.16, up),
    /** Lamps and windows. */
    lamps: Math.max(smooth(16.9, 18.3, hour), smooth(6.9, 5.7, hour)),
    /** Puddles gather through the night, from dew and the street cleaners, and dry up in the morning sun. */
    wet: Math.max(smooth(20, 21.5, hour), smooth(11.4, 8, hour)),
    /** How red the sun is. */
    red: smooth(0.34, 0.04, up) * (1 - night), mixed: mix(0, 1, night),
  }
}
