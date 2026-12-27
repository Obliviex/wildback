// The website. The page scrolls over the real 3D bay from the app, and scrolling heals it.
import '@fontsource-variable/fredoka'
import '@fontsource-variable/nunito'
import { $, h } from '../src/dom.ts'
import { makeSound } from '../src/music.ts'
import { RETURNS } from '../src/world/creatures.ts'
import { CITIES, JUNK, PIECES, WORLD } from '../src/world/layout.ts'
import { createWorld, type World } from '../src/world/world.ts'

const reduced = matchMedia('(prefers-reduced-motion: reduce)'), still = () => reduced.matches
const sound = makeSound(), mine = new Set<number>()
let world: World | undefined, playing = false, healed = 0

$('#cities').textContent = String(CITIES)
$('#pieces').textContent = WORLD.toLocaleString('en')
$('#hours').textContent = String(Math.round(WORLD / 60))
const animals = RETURNS.map((r) => ({ at: r.at, el: h('li', {}, r.name) }))
$('#animals').append(...animals.map((a) => a.el))

const tally = () => { $('#tally').textContent = mine.size ? `You’ve cleared ${mine.size}. In the app that takes ${mine.size === 1 ? 'a minute' : `${mine.size} minutes`} of focus.` : '' }
try {
  world = createWorld($<HTMLCanvasElement>('#world'), {
    popped(_j, n) { sound.pop(n) },
    returned() { sound.home() },
    touched(what) { if (what === 'junk') sound.clank(); else if (what !== 'ground' && what !== 'ball') sound.hello(what === 'person' || what === 'deer') },
    placed() { clearOne() },
  }, still, true)
  world.load([])
  world.lift = 0
} catch { document.body.classList.add('flat') } // no 3D here, so a picture stands in

function clearOne() {
  const id = world?.clearOne()
  if (id === null || id === undefined) return
  mine.add(id); tally()
}
$('#clear').addEventListener('click', () => { sound.wake(); clearOne() })
addEventListener('pointerdown', () => { if (playing) sound.wake() })
sound.set({ volume: 0, sounds: true, mood: 'idle' })
$('#music').addEventListener('click', (e) => {
  playing = !playing
  sound.wake(); sound.set({ volume: playing ? 0.6 : 0, heal: healed / PIECES })
  const b = e.currentTarget as HTMLButtonElement
  b.setAttribute('aria-pressed', String(playing)); b.textContent = playing ? 'Stop the music' : 'Play the music'
})
document.addEventListener('visibilitychange', () => { if (playing) sound.set({ volume: document.hidden ? 0 : 0.6 }) })

// ---- Scrolling flies the camera from stop to stop ----
type View = { x: number; z: number; yaw: number; pitch: number; dist: number }
const STOPS: View[] = [
  { x: 2, z: 0, yaw: 0.32, pitch: 0.15, dist: 56 },
  { x: 4, z: 3, yaw: 0.5, pitch: 0.18, dist: 27 },
  { x: -8, z: 0, yaw: 0.1, pitch: 0.17, dist: 40 },
  { x: -17, z: 9, yaw: 0.45, pitch: 0.12, dist: 17 },
  { x: 26, z: 4, yaw: -0.35, pitch: 0.14, dist: 20 },
  { x: 0, z: 22, yaw: 0.2, pitch: 0.16, dist: 46 },
  { x: 0, z: 0, yaw: 0.6, pitch: 0.75, dist: 2250 },
  { x: 2, z: 0, yaw: 0.25, pitch: 0.15, dist: 62 },
]
const parts = [...document.querySelectorAll<HTMLElement>('main > section')]
let queued = false, last = -1
function place() {
  queued = false
  const mid = scrollY + innerHeight / 2, centres = parts.map((s) => s.offsetTop + s.offsetHeight / 2)
  let i = 0
  while (i < parts.length - 2 && mid > centres[i + 1]) i++
  const raw = Math.min(1, Math.max(0, (mid - centres[i]) / (centres[i + 1] - centres[i]))), t = still() ? Math.round(raw) : raw * raw * (3 - 2 * raw), a = STOPS[i], b = STOPS[i + 1], m = (k: keyof View) => a[k] + (b[k] - a[k]) * t
  // on wide screens the bay slides aside to make room for the card
  const wide = innerWidth > 900 ? 1 : 0, lean = (n: number) => (parts[n].classList.contains('left') ? -1 : parts[n].classList.contains('right') ? 1 : 0) * wide
  const dist = Math.exp(Math.log(a.dist) + (Math.log(b.dist) - Math.log(a.dist)) * t), yaw = m('yaw'), slide = (lean(i) * (1 - t) + lean(i + 1) * t) * Math.min(dist, 60) * 0.2
  if (world) world.aside = ((parts[i].classList.contains('space') ? 1 - t : 0) + (parts[i + 1].classList.contains('space') ? t : 0)) * wide * 0.2
  world?.fly({ x: m('x') + Math.cos(yaw) * slide, z: m('z') - Math.sin(yaw) * slide, yaw, pitch: m('pitch'), dist }, 3.2)
  const from = Number(parts[i].dataset.heal), n = Math.round(from + (Number(parts[i + 1].dataset.heal) - from) * t)
  if (n === last) return
  last = healed = n
  world?.grow(n, mine)
  if (playing) sound.set({ heal: n / PIECES })
  for (const o of animals) o.el.classList.toggle('here', n >= o.at)
}
const ask = () => { if (!queued) { queued = true; requestAnimationFrame(place) } }
addEventListener('scroll', ask, { passive: true })
addEventListener('resize', ask)
place()
if (import.meta.env.DEV) Object.assign(window, { world, mine, JUNK })

// ---- The little floating window ----
const box = $('#float')
let hold: { x: number; y: number } | null = null, at = { x: 0, y: 0 }
box.addEventListener('pointerdown', (e) => { hold = { x: e.clientX - at.x, y: e.clientY - at.y }; box.setPointerCapture(e.pointerId); box.classList.add('held') })
box.addEventListener('pointermove', (e) => { if (hold) { at = { x: e.clientX - hold.x, y: e.clientY - hold.y }; box.style.translate = `${at.x}px ${at.y}px` } })
const drop = () => { hold = null; box.classList.remove('held') }
box.addEventListener('pointerup', drop); box.addEventListener('pointercancel', drop)
