// The opening film. It is played by the real world, not a video, so it always matches the bay you are about to heal.
import { $, h } from './dom.ts'
import type { Sound } from './music.ts'
import { coast } from './world/globe.ts'
import { FACTORY, GIFT, RIG } from './world/layout.ts'
import type { World } from './world/world.ts'

type Key = { x: number; z: number; yaw: number; pitch: number; dist: number }
type Shot = { time: number; from: Key; to: Key; line: string; cue?: 'boom' | 'hush' | 'clear'; cut?: boolean }
export const SHOTS: Shot[] = [
  { time: 6.5, from: { x: 0, z: 0, yaw: -1.5, pitch: 0.35, dist: 1420 }, to: { x: 0, z: 0, yaw: -0.5, pitch: 0.7, dist: 1210 }, line: 'This planet used to be wild.', cut: true },
  { time: 6, from: { x: 0, z: 0, yaw: -0.5, pitch: 0.7, dist: 1210 }, to: { x: 4, z: 4, yaw: 0.35, pitch: 0.3, dist: 120 }, line: 'Then we burned it, built over it, and threw things away.' },
  { time: 5, from: { x: RIG.x, z: RIG.z - 4, yaw: 0.9, pitch: 0.12, dist: 46 }, to: { x: RIG.x, z: RIG.z - 6, yaw: 0.35, pitch: 0.17, dist: 36 }, line: 'The sea turned black.', cue: 'boom', cut: true },
  { time: 5, from: { x: 6, z: coast(6) - 11, yaw: 1.25, pitch: 0.17, dist: 26 }, to: { x: -8, z: coast(-8) - 12, yaw: 1.1, pitch: 0.2, dist: 27 }, line: 'Junk filled the streets.', cue: 'boom', cut: true },
  { time: 5, from: { x: FACTORY.x, z: FACTORY.z, yaw: 0.95, pitch: 0.1, dist: 40 }, to: { x: FACTORY.x, z: FACTORY.z - 3, yaw: 0.5, pitch: 0.16, dist: 54 }, line: 'And the animals went quiet.', cue: 'boom', cut: true },
  { time: 5, from: { ...GIFT, yaw: 0.05, pitch: 0.22, dist: 21 }, to: { ...GIFT, yaw: 0.3, pitch: 0.27, dist: 14 }, line: 'But it isn’t too late.', cue: 'hush', cut: true },
  { time: 6.5, from: { ...GIFT, yaw: 0.3, pitch: 0.27, dist: 14 }, to: { ...GIFT, yaw: 0.6, pitch: 0.32, dist: 19 }, line: 'Every minute you focus clears one piece away.', cue: 'clear' },
  { time: 6, from: { ...GIFT, yaw: 0.6, pitch: 0.32, dist: 19 }, to: { x: 2, z: 2, yaw: 0.45, pitch: 0.27, dist: 112 }, line: 'The rest is up to you.' },
]
const ease = (t: number) => t * t * (3 - 2 * t)
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms))

/** Plays the film, and resolves once it ends or is skipped. */
export async function playFilm(world: World, sound: Sound, still: () => boolean) {
  const box = $('#film'), line = h('p', { class: 'line', 'aria-live': 'polite' }), dark = h('div', { class: 'dark' })
  let over = false
  const skip = () => { over = true }
  const button = h('button', { class: 'skip', onclick: skip }, 'Skip')
  const keys = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.preventDefault(); skip() } }
  box.replaceChildren(dark, h('div', { class: 'bar top' }), h('div', { class: 'bar low' }), line, button)
  box.hidden = false
  document.body.classList.add('filming')
  addEventListener('keydown', keys)
  button.focus({ preventScroll: true })
  sound.set({ mood: 'film', heal: 0 }); sound.drone(true)
  world.load([]); world.gift('place')
  world.film(SHOTS[0].from)

  for (const [n, s] of SHOTS.entries()) {
    if (over) break
    if (s.cut) { dark.classList.add('on'); if (n) await wait(320) }
    world.film(still() ? { ...s.to } : s.from)
    if (s.cue === 'boom') sound.boom()
    if (s.cue === 'hush') sound.drone(false)
    if (s.cue === 'clear') { world.gift('clear'); setTimeout(() => { if (!over) { sound.home(); sound.start(); sound.set({ mood: 'idle', heal: 0.3 }) } }, 2300) }
    line.classList.remove('on')
    await wait(60)
    dark.classList.remove('on')
    line.textContent = s.line
    line.classList.add('on')
    // time is added up frame by frame, so a hidden window simply holds the film
    await new Promise<void>((done) => {
      let t = 0, last = 0
      const frame = (now: number) => {
        t += last ? Math.min(0.1, (now - last) / 1000) : 0; last = now
        const k = ease(Math.min(1, t / s.time)), z = Math.log(s.from.dist) + (Math.log(s.to.dist) - Math.log(s.from.dist)) * k
        if (!still()) world.film({ x: s.from.x + (s.to.x - s.from.x) * k, z: s.from.z + (s.to.z - s.from.z) * k, yaw: s.from.yaw + (s.to.yaw - s.from.yaw) * k, pitch: s.from.pitch + (s.to.pitch - s.from.pitch) * k, dist: Math.exp(z) })
        if (t > s.time - 0.5) line.classList.remove('on')
        if (over || t >= s.time) done(); else requestAnimationFrame(frame)
      }
      requestAnimationFrame(frame)
    })
  }
  removeEventListener('keydown', keys)
  sound.drone(false)
  world.film(null)
  document.body.classList.remove('filming')
  box.classList.add('leaving')
  setTimeout(() => { box.hidden = true; box.classList.remove('leaving'); box.replaceChildren() }, 700)
}
