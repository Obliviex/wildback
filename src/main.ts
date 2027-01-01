import '@fontsource-variable/fredoka'
import '@fontsource-variable/nunito'
import './style.css'
import { BookOpen, Check, ChevronsLeftRight, Globe, Layers, Minus, Music, Pause, Play, PartyPopper, Plus, ScrollText, Settings, SkipForward, Square, Trash2, X } from 'lucide'
import { $, duration, h, plural, svg } from './dom.ts'
import { playFilm, SHOTS } from './film.ts'
import { CHAPTERS, QUESTS, REWARD, crossOff, isDone, type Deed } from './quests.ts'
import { makePhotos } from './photos.ts'
import { makeSound } from './music.ts'
import { SONGS } from './songs.ts'
import { LITTER, dayKey, focusedInAll, lastWeek, load, save, streak, travel, type Pad } from './store.ts'
import { makeStroll } from './stroll.ts'
import { makeUpdates } from './update.ts'
import { clock, finished, idle, MINUTE, pause, remaining, resume, settle, start } from './timer.ts'
import * as layout from './world/layout.ts'
import { streamX } from './world/globe.ts'
import { launch, startWindows, toUrl, tuckAll } from './windows.ts'
import { CITIES, PIECES, WORLD, buildCity, cityName } from './world/layout.ts'
import { livesHere, RETURNS } from './world/creatures.ts'
import { makeHouse } from './house.ts'
import { makePost } from './postcard.ts'
import { DAY_MINUTES, TIMES, type Time } from './world/day.ts'
import { createWorld, type Mode } from './world/world.ts'

const query = new URLSearchParams(import.meta.env.DEV ? location.search : '')
const speed = Number(query.get('speed') ?? 1), born = Date.now()
const now = () => (speed === 1 ? Date.now() : born + (Date.now() - born) * speed)

const data = load()
if (query.has('minutes')) { data.bay = { ms: Number(query.get('minutes')) * MINUTE, cleared: [] }; data.seen = true }
const reduced = matchMedia('(prefers-reduced-motion: reduce)')
const still = () => data.calm ?? reduced.matches
const applyCalm = () => document.documentElement.classList.toggle('calm', still())
applyCalm()
document.documentElement.classList.toggle('desktop', !!window.desktop)
reduced.addEventListener('change', applyCalm)

const sound = makeSound()
const here = () => cityName(data.planet.healed), whole = () => data.bay.cleared.length >= PIECES, more = () => whole() && data.planet.healed < CITIES - 1
/** Notes down something you have done, for the scroll. */
const did = (what: Deed) => { if (!data.deeds[what]) { data.deeds[what] = true; save(data) } }
crossOff(data) // whatever was done before the scroll existed
const heal = () => data.bay.cleared.length / PIECES
if (query.has('healed')) data.planet.healed = Number(query.get('healed'))
buildCity(data.planet.healed)
const makeWorld = () => createWorld($<HTMLCanvasElement>('#world'), {
  popped(_piece, count) {
    sound.pop(count)
    refreshTop()
    if (count % 25 === 0) sound.grow()
  },
  returned(name) { data.came.push({ name, at: Date.now() }); if (data.came.length > 200) data.came.shift(); save(data); sound.home(); toast(`${name} ${name.startsWith('A ') ? 'has' : 'have'} come home`, 'home') },
  born(name) { data.came.push({ name, at: Date.now() }); save(data); sound.home(); toast(`${name} are here! They stay close to their mothers`, 'home') }, cuddled: () => did('baby'),
  touched(what, hard) {
    if (what === 'ball') did('ball')
    else if (what !== 'person' && what !== 'junk' && what !== 'ground') did('hello')
    if (what === 'ball') sound.bounce(hard ?? 0.5)
    else if (what === 'junk') sound.clank()
    else if (what === 'ground') sound.click()
    else sound.hello(what === 'person' || what === 'deer' || what === 'whale')
  },
  aim: (t, x, y) => stroll.aim(t, x, y),
  met: (w) => stroll.talk(w),
  picked: (id, name) => stroll.picked(id, name),
  full: () => stroll.full(), emptied: () => stroll.emptied(), can: (what) => sound.can(what),
  sowed: (what, at) => stroll.sowed(what, at),
  shoot: () => void photos.shoot(),
  stepped: () => sound.step(), jumped: () => { sound.jump(); did('jump') },
  wet(what) {
    sound.wet(what)
    if (what === 'in') did('swim'); else if (what === 'under') did('dive'); else if (what === 'vent' || what === 'seabed' || what === 'seal') did(what)
  },
  shell: (id, kind) => house.shell(id, kind), house: (what, i) => void house.use(what, i),
  banged: (far) => sound.bang(far), joined: () => { did('party'); world.celebrate(false) },
  slow: (k) => sound.slow(k),
  knock(hard, kind) { sound.ride(kind === 'ball' ? 'boat' : 'bike', 'bump', hard * (kind === 'ball' ? 0.35 : 0.7)) },
  rode(what, how, hard) { sound.ride(what, how, hard); if (how === 'on') did(what); if (how === 'light') { did('light'); toast('You sailed out to the lighthouse') } stroll.hints() },
  placed(place) { did('choose'); data.bay.at = place; save(data); if (data.timer.phase !== 'break') toast('Cleaning here next', 'spot') },
}, still)
let world = makeWorld()
/** Full speed while you are here. When you are busy in another app, half of that leaves the Mac's power to your work. */
const setSpeed = () => { world.fancy = data.fancy; world.time = data.time; world.moments = data.moments; world.reach = { near: 0.6, usual: 1, far: 1.6 }[data.reach]; world.speed = document.hasFocus() || data.speed === 30 ? data.speed : 30 }
setSpeed()
addEventListener('focus', setSpeed); addEventListener('blur', () => setTimeout(setSpeed))
const photos = makePhotos({ world: () => world, data, sound, still, city: here, cleared: () => data.bay.cleared.length, save: () => save(data), toast: (words) => toast(words), panel: (title, ...body) => panel(title, ...body) })
const house = makeHouse({ world: () => world, data, sound, still, photos, save: () => save(data), toast: (words) => toast(words), did: (what) => did(what), pay: (n) => stroll.earn(n), radio: () => { world.walk.free(); openSound() }, mail: () => { world.walk.free(); void post.open() } })
const post = makePost({ data, sound, still, city: here, portrait: () => world.portrait(), save: () => save(data), toast: (words) => toast(words), got: () => { did('card'); world.walk.house.post = false }, panel: (title, ...body) => panel(title, ...body) })
const stroll = makeStroll({
  world: () => world, data, sound, still, photos, house: () => house,
  place: () => ({ city: here(), next: data.planet.healed < CITIES - 1 ? cityName(data.planet.healed + 1) : null, heal: heal(), cleared: data.bay.cleared.length, left: PIECES - data.bay.cleared.length, litter: data.litter.ids.length, mode: data.timer.phase === 'idle' ? 'idle' : data.timer.running ? data.timer.phase : 'paused', home: stroll.home(data.bay.cleared.length) }),
  changed: () => { shown = ''; draw() }, save: () => save(data), toast: (words) => toast(words), did,
})
/** Swaps the city on screen for another one. Everything else, floating windows included, stays as it is. */
function raise(city: number) {
  if (stroll.on) stroll.leave()
  const old = $<HTMLCanvasElement>('#world'), fresh = old.cloneNode() as HTMLCanvasElement
  world.destroy()
  fresh.setAttribute('aria-label', old.getAttribute('aria-label')!.replace(/^[^,]+/, cityName(city)))
  old.replaceWith(fresh)
  buildCity(city)
  world = makeWorld(); feasting = false; sound.party(false); house.fresh(); world.walk.house.post = data.unread
  world.healedCities = city; setSpeed()
}

// ---- Small messages ----
function toast(text: string, kind: 'home' | 'spot' | 'note' | 'quest' = 'note') {
  const t = h('div', { class: `toast ${kind}` }, kind === 'home' ? h('i', {}, 'New') : kind === 'quest' ? svg(ScrollText) : null, text)
  $('#toasts').replaceChildren(t)
  setTimeout(() => { t.classList.add('gone'); setTimeout(() => t.remove(), 400) }, kind === 'spot' ? 1700 : 4200)
}

// ---- The top of the screen ----
const fill = h('i'), counted = h('span', { class: 'counted' })
const sign = h('div', { class: 'sign' }, h('b', {}, here()), h('div', { class: 'meter', role: 'progressbar', 'aria-label': 'Bay healed', 'aria-valuemin': 0, 'aria-valuemax': PIECES }, fill), counted)
const round = (label: string, icon: typeof X, go: () => void, id?: string) => h('button', { class: 'round', id, 'aria-label': label, 'data-tip': label, 'data-new': !data.opened.includes(label), onclick: (e: Event) => { if (!data.opened.includes(label)) { data.opened.push(label); save(data); (e.currentTarget as HTMLElement).removeAttribute('data-new') } sound.click(); go() } }, svg(icon)) // a red ! sits on it until its first click
let inSpace = false
const planet = round('See the planet', Globe, () => { if (stroll.on) stroll.leave(); inSpace = !inSpace; if (inSpace) { world.space(); did('space') } else world.home() })
$('#top').append(sign, h('div', { class: 'tools' }, round('Walk around', stroll.icon, () => { inSpace = false; stroll.toggle() }, 'walk'), planet, round('Before and after', ChevronsLeftRight, compare), round('Launch pads', Layers, openPads), round('Journal', BookOpen, openJournal), round('Things to do', ScrollText, () => openScroll(), 'scroll'), round('Wildlife book', photos.icon, () => void photos.openBook(), 'book'), round('Music and sound', Music, openSound), round('Settings', Settings, openSettings)))
const updates = makeUpdates({ toast: (words) => toast(words), click: () => sound.click(), before: () => save(data) })
function refreshTop() {
  const n = data.bay.cleared.length
  fill.style.width = `${(n / PIECES) * 100}%`
  sign.querySelector('b')!.textContent = here()
  counted.textContent = n >= PIECES ? 'Fully healed' : `${n} of ${PIECES} cleared`
  sign.querySelector('.meter')!.setAttribute('aria-valuenow', String(n))
  sound.set({ heal: heal() })
}

// ---- The panel at the bottom ----
let summary: { pieces: number; ms: number; done: boolean; home: string[] } | null = null
let piecesAtStart = data.bay.cleared.length, shown = '', face: HTMLElement | null = null, ringEl: SVGCircleElement | null = null
const RING = 2 * Math.PI * 19

function stepper(label: string, value: number, low: number, high: number, set: (v: number) => void) {
  const box = h('input', { type: 'number', min: low, max: high, value, inputmode: 'numeric', 'aria-label': `${label}, in minutes` })
  const put = (v: number) => { const n = Math.min(high, Math.max(low, Math.round(v) || low)); box.value = String(n); set(n) }
  const by = (d: number) => { const v = Number(box.value) || low, s = d > 0 ? (v < 5 ? 1 : 5) : v <= 5 ? 1 : 5; put(v % s ? (d > 0 ? Math.ceil(v / s) : Math.floor(v / s)) * s : v + d * s); sound.click() }
  box.addEventListener('change', () => put(Number(box.value)))
  return h('div', { class: 'stepper' }, h('span', {}, label), h('div', {}, h('button', { type: 'button', 'aria-label': `Shorter ${label.toLowerCase()}`, onclick: () => by(-1) }, svg(Minus)), box, h('button', { type: 'button', 'aria-label': `Longer ${label.toLowerCase()}`, onclick: () => by(1) }, svg(Plus))), h('small', {}, 'min'))
}
function setup() {
  const task = h('input', { class: 'task', type: 'text', maxlength: 80, placeholder: 'What are you working on?', 'aria-label': 'What are you working on?', value: data.task, autocomplete: 'off' })
  task.addEventListener('input', () => { data.task = task.value; save(data) })
  return h('form', { class: 'card setup', 'data-tab': whole() ? `${here()} thanks you` : `${here()} needs you`, onsubmit: (e: Event) => { e.preventDefault(); (document.activeElement as HTMLElement)?.blur(); begin() } },
    task,
    h('div', { class: 'times' }, stepper('Focus', data.focus, 1, 180, (v) => { data.focus = v; save(data) }), stepper('Break', data.rest, 1, 60, (v) => { data.rest = v; save(data) }), h('button', { class: 'big', type: 'submit' }, svg(Play), 'Start')),
    more() ? h('button', { type: 'button', class: 'plain onward', onclick: onward }, `Go to ${cityName(data.planet.healed + 1)}`) : null)
}
function running() {
  const t = data.timer, rest = t.phase === 'break'
  const ns = 'http://www.w3.org/2000/svg', s = document.createElementNS(ns, 'svg'), back = document.createElementNS(ns, 'circle')
  ringEl = document.createElementNS(ns, 'circle')
  s.setAttribute('viewBox', '0 0 44 44'); s.setAttribute('aria-hidden', 'true')
  for (const c of [back, ringEl]) { c.setAttribute('cx', '22'); c.setAttribute('cy', '22'); c.setAttribute('r', '19'); s.append(c) }
  ringEl.setAttribute('stroke-dasharray', String(RING))
  face = h('strong', { class: 'clock', role: 'timer', 'aria-label': 'Time left' })
  const button = h('button', { class: 'round solid', 'aria-label': t.running ? 'Pause' : 'Resume', onclick: toggle }, svg(t.running ? Pause : Play))
  return h('div', { 'data-tab': !t.running ? 'Paused' : rest ? 'Break' : 'Focus', class: `card pill ${rest ? 'rest' : ''} ${t.running ? '' : 'held'}` }, s, h('div', { class: 'what' }, face, h('span', {}, rest ? 'Tap the beach to throw a ball' : t.task || 'Cleaning up the bay')), button,
    h('button', { class: 'round', 'aria-label': rest ? 'End break' : 'End session', 'data-tip': rest ? 'End break' : 'End and keep your progress', onclick: () => stop() }, svg(rest ? X : Square)))
}
function report() {
  const s = summary!
  const title = whole() && s.pieces ? `You healed ${here()}!` : s.done ? 'Look what you did!' : 'Every bit counts.'
  return h('div', { class: 'card report', 'data-tab': s.done ? 'All done' : 'Session ended' }, h('h2', { tabindex: -1 }, title),
    h('p', {}, h('b', {}, duration(s.ms)), ' of focus', s.pieces ? ', and ' : '.', s.pieces ? h('b', {}, `${plural(s.pieces, 'piece')} of junk`) : null, s.pieces ? ' gone for good.' : null),
    s.home.length ? h('p', { class: 'came' }, `Came home: ${s.home.join(', ')}`) : null,
    more() ? h('p', {}, `Stay as long as you like. ${cityName(data.planet.healed + 1)} is waiting when you’re ready.`) : null,
    h('div', { class: 'choices' }, more() ? h('button', { class: 'big', onclick: onward }, `Go to ${cityName(data.planet.healed + 1)}`) : null, h('button', { class: 'big teal', onclick: rest }, `Take a ${data.rest} min break`), h('button', { class: 'plain', onclick: () => { summary = null; draw() } }, 'Done')))
}
/** Flies up, crosses the planet and comes down over the next city. */
let flying = false
async function onward() {
  if (flying || data.timer.phase !== 'idle' || !more()) return
  flying = true
  sound.start()
  const veil = h('div', { class: 'veil', role: 'status' }, h('b', {}, cityName(data.planet.healed + 1))), wait = (ms: number) => new Promise((f) => setTimeout(f, still() ? 0 : ms))
  world.space()
  await wait(1500)
  document.body.append(veil)
  await wait(900)
  if (data.timer.phase === 'idle' && travel(data)) {
    summary = null; save(data)
    raise(data.planet.healed)
    settleIn(true)
  }
  await wait(900)
  veil.classList.add('gone')
  setTimeout(() => veil.remove(), still() ? 0 : 900)
  flying = false
}
function draw() {
  const t = data.timer, key = summary ? 'report' : t.phase === 'idle' ? 'setup' : `${t.phase}${t.running}`
  if (key === shown) return
  const refocus = $('#dock').contains(document.activeElement)
  shown = key; face = ringEl = null
  const el = summary ? report() : t.phase === 'idle' ? setup() : running()
  $('#dock').replaceChildren(el)
  document.body.dataset.phase = summary ? 'report' : t.phase === 'idle' ? 'idle' : t.running ? t.phase : 'paused'
  if (stroll.on) { stroll.hints(); if (summary) world.walk.free() }
  if (summary) el.querySelector<HTMLElement>('h2')!.focus({ preventScroll: true })
  else if (refocus && t.phase !== 'idle') el.querySelector<HTMLElement>('button')?.focus({ preventScroll: true })
  world.lift = summary ? 0.12 : t.phase === 'idle' ? (innerWidth < 640 ? 0.13 : 0.09) : 0.03
  const mode: Mode = t.phase === 'idle' ? 'idle' : t.running ? t.phase : 'paused'
  world.setMode(mode)
  sound.set({ mood: mode })
  window.desktop?.running(t.running)
  paintClock()
}
function paintClock() {
  const t = data.timer
  if (t.phase === 'idle') { document.title = 'Wildback'; return }
  const left = remaining(t, now()), text = clock(left)
  if (face && face.textContent !== text) face.textContent = text
  ringEl?.setAttribute('stroke-dashoffset', String(-RING * (1 - left / t.total)))
  document.title = `${text} ${t.phase === 'break' ? 'Break' : t.task || 'Focus'}`
}

// ---- The session itself ----
let cameHome: string[] = []
function begin() {
  sound.wake()
  piecesAtStart = data.bay.cleared.length; cameHome = []; summary = null; inSpace = false
  data.timer = start('focus', data.focus, now(), data.task.trim())
  save(data); draw(); world.begin(); sound.start()
  const pad = data.pads.find((p) => p.id === data.pad)
  if (pad && window.desktop) setTimeout(() => void launch(pad).then((bad) => { if (bad.length) toast(`Could not open ${bad.join(', ')}`) }), still() ? 0 : 900)
}
function toggle() {
  const t = data.timer
  if (t.phase === 'idle') return
  count()
  data.timer = data.timer.running ? pause(data.timer, now()) : resume(data.timer, now())
  if (data.timer.running) sound.resume(); else sound.pause()
  save(data); draw()
}
/** Turns the time that has passed since the last look into cleared junk and history. */
function count() {
  const { timer, earned } = settle(data.timer, now())
  data.timer = timer
  if (!earned) return
  data.bay.ms += earned
  const day = dayKey(Date.now())
  data.days[day] = (data.days[day] ?? 0) + earned
  world.garden.focused = focusedInAll(data.days)
  while (data.bay.cleared.length < Math.min(PIECES, Math.floor(data.bay.ms / MINUTE))) {
    const id = world.clearOne()
    if (id === null) break
    data.bay.cleared.push(id)
    data.bay.at = world.place
    const back = RETURNS.find((r) => r.at === data.bay.cleared.length && livesHere(r.kind))
    if (back) cameHome.push(back.name)
  }
  world.minute = (data.bay.ms % MINUTE) / MINUTE
}
function stop(done = false) {
  count()
  const t = data.timer
  if (t.phase === 'break') {
    data.timer = idle(); summary = null
    sound.grow(); world.home()
    if (done) notify('Break’s over', `${cityName(data.planet.healed)} is ready when you are.`)
  } else {
    const ms = t.credited, pieces = data.bay.cleared.length - piecesAtStart
    data.timer = idle()
    if (ms >= 1000) { data.sessions.unshift({ at: Date.now(), task: t.task, ms, done, pieces }); data.sessions.length = Math.min(data.sessions.length, 500) }
    summary = ms >= MINUTE ? { ms, pieces, done, home: cameHome } : null
    if (done) { sound.finish(); world.celebrate(data.bay.cleared.length >= PIECES && pieces > 0); tuckAll(true); notify('Focus finished', `${duration(ms)} done. Come and see ${cityName(data.planet.healed)}.`) } else { sound.pause(); world.home() }
  }
  save(data); draw()
}
function rest() {
  summary = null
  data.timer = start('break', data.rest, now())
  save(data); draw(); sound.rest(); tuckAll(true)
  world.home()
}
function notify(title: string, body: string) {
  if (window.desktop && (document.hidden || !document.hasFocus())) { const n = new Notification(title, { body, silent: true }); n.onclick = () => window.focus() }
}
let saved = 0
function tick() {
  if (data.timer.phase === 'idle' || filming) return
  count()
  if (finished(data.timer, now())) stop(true)
  else { paintClock(); if (Date.now() - saved > 5000) { saved = Date.now(); save(data) } }
}
setInterval(tick, 200)
window.desktop?.onTick(tick) // the Mac app keeps this coming even while the window is hidden
addEventListener('pagehide', () => { count(); data.timer = pause(data.timer, now()); save(data) })
document.addEventListener('visibilitychange', () => { sound.set({ away: document.hidden }); tick() })

// ---- Panels ----
function panel(title: string, ...body: (Node | null)[]) {
  const d = h('dialog', { class: 'panel', 'aria-label': title }, h('header', {}, h('h2', {}, title), h('button', { class: 'round', 'aria-label': 'Close', onclick: () => shut() }, svg(X))), h('div', { class: 'body' }, ...body.filter((b) => !!b) as Node[]))
  const shut = () => { d.classList.add('leaving'); setTimeout(() => { d.close(); d.remove() }, still() ? 0 : 170) }
  d.addEventListener('cancel', (e) => { e.preventDefault(); shut() })
  d.addEventListener('click', (e) => { if (e.target === d) shut() })
  if (stroll.on) world.walk.free()
  document.body.append(d)
  d.showModal()
  return { d, shut }
}
function toggleRow(label: string, note: string, on: boolean, set: (v: boolean) => void) {
  const box = h('input', { type: 'checkbox', role: 'switch', checked: on })
  box.addEventListener('change', () => { set(box.checked); save(data); sound.click() })
  return h('label', { class: 'row' }, h('span', {}, label, h('small', {}, note)), box)
}
let songChanged = () => {}
function openSound() {
  sound.wake()
  const range = h('input', { type: 'range', min: 0, max: 100, value: Math.round(data.music * 100), 'aria-label': 'Music volume' })
  range.addEventListener('input', () => { data.music = Number(range.value) / 100; sound.set({ volume: data.music }); save(data); mark() })
  const pick = (go: () => void) => { if (!data.music) { data.music = 0.6; range.value = '60'; sound.set({ volume: data.music }) } go(); save(data); mark() }
  const songs = SONGS.map((s) => h('button', { type: 'button', class: 'song', onclick: () => { did('song'); pick(() => sound.choose(s.id)) } }, h('i', { class: 'bars', 'aria-hidden': 'true' }, h('i'), h('i'), h('i')), h('span', {}, s.name, h('small', {}, s.feel))))
  const list = h('div', { class: 'songs', role: 'group', 'aria-label': 'Songs' }, ...songs)
  const mark = () => songs.forEach((b, i) => { const on = SONGS[i].id === sound.song.id; b.setAttribute('aria-pressed', String(on)); b.classList.toggle('silent', !data.music) })
  songChanged = () => { if (list.isConnected) mark() }
  mark(); setTimeout(() => { list.scrollTop = Math.max(0, songs[SONGS.indexOf(sound.song)].offsetTop - list.offsetTop - 80) })
  panel('Music and sound', h('label', { class: 'row' }, h('span', {}, 'Music', h('small', {}, `${SONGS.length} songs to pick from`)), range),
    list, h('button', { class: 'plain wide', type: 'button', onclick: () => { pick(() => sound.skip(1)); list.querySelector('[aria-pressed=true]')?.scrollIntoView({ block: 'nearest' }) } }, svg(SkipForward), 'Next song'),
    toggleRow('Repeat this song', 'Otherwise the next one follows', data.repeat, (v) => { data.repeat = sound.repeat = v }),
    toggleRow('Sounds', 'Waves, birds, pops and the finish', data.sounds, (v) => { data.sounds = v; sound.set({ sounds: v }) }))
}
/** How many pictures a second to draw, with what it reaches right now. */
function speedRow() {
  const now = h('small', { 'aria-live': 'off' }), notes: Record<number, string> = { 30: 'Cool and quiet, easy on the battery', 60: 'Smooth', 120: 'Extra smooth, if your screen can show it', 0: 'As fast as your Mac can go. Uses more battery' }
  const picks = [30, 60, 120, 0].map((v) => h('button', { type: 'button', role: 'radio', 'aria-checked': String(data.speed === v), onclick: () => { data.speed = v; setSpeed(); save(data); sound.click(); picks.forEach((b, i) => b.setAttribute('aria-checked', String([30, 60, 120, 0][i] === v))); tell() } }, v ? String(v) : 'Unlimited'))
  const tell = () => { now.textContent = `${notes[data.speed]}. Right now: ${Math.round(world.rate)} a second${world.slowest ? `, ${Math.round(world.slowest)} in the slowest moments` : ''}` }
  tell()
  const timer = setInterval(() => { if (now.isConnected) tell(); else clearInterval(timer) }, 500)
  setTimeout(tell)
  return h('div', { class: 'row tall' }, h('span', {}, 'Pictures per second', now), h('div', { class: 'picks', role: 'radiogroup', 'aria-label': 'Pictures per second' }, ...picks))
}
/** How far away small things are still drawn. */
function reachRow() {
  const words = { near: ['Near', 'Small things and fine leaves only close by. Easiest on your Mac'], usual: ['Normal', 'A good mix of detail and speed'], far: ['Far', 'Fine leaves and small things much further out'] } as const, all = ['near', 'usual', 'far'] as const
  const now = h('small', { 'aria-live': 'polite' }, words[data.reach][1]), picks = all.map((v) => h('button', { type: 'button', role: 'radio', 'aria-checked': String(data.reach === v), onclick: () => { data.reach = v; setSpeed(); save(data); sound.click(); now.textContent = words[v][1]; picks.forEach((b, i) => b.setAttribute('aria-checked', String(all[i] === v))) } }, words[v][0]))
  return h('div', { class: 'row tall' }, h('span', {}, 'How far you see detail', now), h('div', { class: 'picks', role: 'radiogroup', 'aria-label': 'How far you see detail' }, ...picks))
}
function timeRow() {
  const words: Record<Time, [string, string]> = { day: ['Full day', `Sunrise, noon, sunset and night, one day every ${DAY_MINUTES} minutes`], clock: ['My clock', 'The same time as where you are'], sunrise: ['Sunrise', 'Always early morning'], noon: ['Noon', 'Always bright midday'], sunset: ['Sunset', 'Always golden evening'], night: ['Night', 'Always moonlight and lit windows'], plain: ['Classic', 'The light from before there were days and nights'] }
  const now = h('small', { 'aria-live': 'polite' }, words[data.time][1]), picks = TIMES.map((t) => h('button', { type: 'button', role: 'radio', 'aria-checked': String(data.time === t), onclick: () => { data.time = t; setSpeed(); save(data); sound.click(); now.textContent = words[t][1]; picks.forEach((b, i) => b.setAttribute('aria-checked', String(TIMES[i] === t))) } }, words[t][0]))
  return h('div', { class: 'row tall' }, h('span', {}, 'Time of day', now), h('div', { class: 'picks many', role: 'radiogroup', 'aria-label': 'Time of day' }, ...picks))
}
function openSettings() {
  const { shut } = panel('Settings',
    toggleRow('Less motion', 'Swaps the big swoops and bursts for gentle changes', still(), (v) => { data.calm = v; applyCalm() }),
    timeRow(),
    speedRow(),
    reachRow(),
    toggleRow('Slow moments', 'Time slows down for a few seconds when a whale or dolphin leaps close to you', data.moments, (v) => { data.moments = v; setSpeed() }),
    toggleRow('Show paths', 'Draws the lines that cyclists and boats follow', world.paths, (v) => { world.paths = v }),
    toggleRow('Richer light', 'Reflections, sunbeams and shine. Turn it off if your Mac feels slow or warm', data.fancy, (v) => { data.fancy = v; setSpeed() }),
    updates.row(),
    h('div', { class: 'row' }, h('span', {}, 'Opening film', h('small', {}, data.timer.phase === 'idle' ? 'See how it all began' : 'You can watch it when your session ends')), h('button', { class: 'plain', disabled: data.timer.phase !== 'idle', onclick: () => { shut(); setTimeout(() => void film(), 200) } }, 'Watch again')),
    h('div', { class: 'keys' }, h('h3', {}, 'Keys'), ...[['Space', 'Start or pause'], ['F', 'Walk around'], ['W A S D', 'Walk, once you are down there. Tap W twice to run'], ['Space', 'Jump, on foot'], ['Shift', 'Sneak, on foot'], ['T', 'Start or pause, on foot'], ['X', 'See yourself from behind, or look through your own eyes'], ['E', 'Get on or off a bike or boat, or go through your door'], ['C', 'Camera, on foot. Scroll to zoom'], ['1 – 4', 'Use your seeds, on foot. Empty your bag in a trash can to get some'], ['Q', 'Things to do'], ['B', 'Wildlife book'], ['Arrows', 'Look around'], ['+  −', 'Zoom'], ['G', 'See the planet'], ['M', 'Music on or off'], ['Shift + drag', 'Move across the bay']].map(([k, v]) => h('p', {}, h('kbd', {}, k), v))))
}
function openJournal() {
  const week = lastWeek(data.days, Date.now()), most = Math.max(MINUTE * 30, ...week.map((d) => d.ms)), total = Object.values(data.days).reduce((a, b) => a + b, 0), run = streak(data.days, Date.now()), n = data.bay.cleared.length, all = data.planet.healed * PIECES + n
  const stat = (v: string, l: string, c: string) => h('div', { class: 'stat', style: `--c:${c}` }, h('b', {}, v), l)
  const mail = h('div'); void post.wall((c) => { shut(); setTimeout(() => void post.show(c), 220) }).then((w) => mail.replaceChildren(w))
  const { shut } = panel('Journal',
    h('div', { class: 'stats' }, stat(String(run), run === 1 ? 'day in a row' : 'days in a row', '#ff8f6b'), stat(duration(total), 'focused in all', '#ffc93c'), stat(String(n), 'junk cleared', '#8fce4e'), stat(String(data.planted), data.planted === 1 ? 'thing planted' : 'things planted', '#a78be0')),
    h('div', { class: 'week', role: 'img', 'aria-label': `Last 7 days: ${week.map((d) => `${new Date(d.t).toLocaleDateString('en', { weekday: 'long' })} ${duration(d.ms)}`).join(', ')}` }, ...week.map((d, i) => h('div', { class: i === 6 ? 'today' : '' }, h('span', {}, d.ms >= MINUTE ? duration(d.ms) : ''), h('i', { style: `height:${d.ms ? Math.max(5, (d.ms / most) * 84) : 3}px` }), new Date(d.t).toLocaleDateString('en', { weekday: 'short' })))),
    h('h3', {}, 'The whole planet'),
    h('div', { class: 'meter', role: 'img', 'aria-label': `${all} of ${WORLD} pieces cleared` }, h('i', { style: `width:${Math.max(all ? 1.5 : 0, (all / WORLD) * 100)}%` })),
    h('p', { class: 'whole' }, `${data.planet.healed + (whole() ? 1 : 0)} of ${CITIES} cities healed. ${all.toLocaleString('en')} of ${WORLD.toLocaleString('en')} pieces, one a minute, so about ${Math.ceil((WORLD - all) / 60)} hours to go.`),
    h('h3', {}, 'Who has come home'),
    h('div', { class: 'animals' }, ...RETURNS.filter((r) => livesHere(r.kind)).map((r) => h('span', { class: n >= r.at ? 'here' : '' }, n >= r.at ? svg(Check) : null, n >= r.at ? r.name : `At ${r.at} pieces`))),
    h('button', { type: 'button', class: 'plain wide', onclick: () => { shut(); setTimeout(() => void photos.openBook(), 200) } }, svg(photos.icon), 'Open your wildlife book'),
    h('h3', {}, 'Postcards'), mail,
    h('h3', {}, 'Sessions'),
    data.sessions.length ? h('ul', { class: 'sessions' }, ...data.sessions.slice(0, 40).map((s) => h('li', {}, h('span', {}, s.task || 'Focus', h('small', {}, new Date(s.at).toLocaleString('en', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }))), h('b', {}, s.ms < MINUTE ? 'Under 1m' : duration(s.ms))))) : h('p', { class: 'none' }, 'Your first session will show up here.'))
}
/** The scroll: everything there is to do, crossed off as you go. */
function openScroll() {
  const all = QUESTS.length, got = data.quests.length, next = QUESTS.find((q) => !data.quests.includes(q.id))
  const row = (q: (typeof QUESTS)[number]) => {
    const [n, of] = q.at(data), done = data.quests.includes(q.id) || isDone(q, data)
    return h('li', { class: `quest${done ? ' done' : ''}${q === next ? ' next' : ''}` }, h('span', { class: 'tick', 'aria-hidden': 'true' }, done ? svg(Check) : null),
      h('div', {}, h('b', {}, q.name, done ? h('span', { class: 'unseen' }, ' (done)') : null), h('small', {}, q.how), !done && of > 1 ? h('span', { class: 'steps' }, h('i', { class: 'thread' }, h('i', { style: `width:${(n / of) * 100}%` })), `${n} of ${of}`) : null))
  }
  const { d } = panel('Things to do',
    h('p', { class: 'lead' }, got >= all ? 'You have done it all. The planet is lucky to have you.' : h('span', {}, h('b', {}, `${got} of ${all} done.`), ` Each one gives you ${REWARD} seeds.`)),
    ...CHAPTERS.map((c) => h('section', { class: 'chapter' }, h('h3', {}, c.name, h('small', {}, `${c.quests.filter((q) => data.quests.includes(q.id)).length}/${c.quests.length}`)), h('ul', {}, ...c.quests.map(row)))))
  d.classList.add('parchment')
}
/** On the first quiet moment of a new week, last week's postcard is made. */
async function mailman() {
  if (filming || inSpace || document.hidden || document.querySelector('dialog[open]') || !$('#compare').hidden || data.timer.phase !== 'idle' || summary) return
  if (await post.check()) { world.walk.house.post = true; sound.home(); if (stroll.on) toast('A postcard is waiting in your mailbox', 'note'); else void post.open() }
}
setTimeout(() => { world.walk.house.post = data.unread; void mailman() }, 6000); setInterval(() => void mailman(), 20_000)
/** Every fifty pieces the town throws a festival. It waits until you have finished focusing, and it stops the clock while you work. */
const FESTIVAL = 10 * MINUTE
const fiesta = h('div', { id: 'fiesta', role: 'status', hidden: true }, svg(PartyPopper), 'There’s a festival in the square', h('button', { onclick: () => { sound.click(); inSpace = false; stroll.enter(); world.toSquare() } }, 'Go there'))
document.body.append(fiesta)
let feasting = false
function feast(on: boolean) {
  if (feasting === on) return
  feasting = on
  const go = () => { world.festival(on); sound.party(on) }
  if (!on || still() || document.hidden) go()
  else { const f = h('div', { class: 'fade', 'aria-hidden': 'true' }); document.body.append(f); void f.offsetWidth; f.classList.add('on'); setTimeout(() => { if (feasting) go(); f.classList.remove('on'); setTimeout(() => f.remove(), 320) }, 320) }
}
let lastLook = Date.now()
setInterval(() => {
  const gone = Math.min(2000, Date.now() - lastLook), free = data.timer.phase !== 'focus' && !filming
  lastLook = Date.now()
  if (free && !feasting && !data.party.left && !summary && !inSpace && !document.hidden && !world.walk.house.in && !document.querySelector('dialog[open]') && $('#compare').hidden) {
    const n = Math.floor(data.bay.cleared.length / 50) * 50, key = `${data.planet.healed}:${n}`
    if (n && data.party.key !== key) { data.party = { key, left: FESTIVAL }; save(data) }
  }
  if (feasting) { data.party.left = Math.max(0, data.party.left - gone); if (Math.random() < 0.1) save(data) }
  if (free && data.party.left && !inSpace && !world.walk.house.in) feast(true)
  else if (!free || !data.party.left) { if (feasting && !data.party.left) toast('The festival is over. See you at the next one'); feast(false) }
  fiesta.hidden = !feasting || inSpace || stroll.on
}, 1000)
/** Tells you about the quests you have just finished, one after the other. */
const news: string[] = []
let telling = 0
setInterval(() => {
  if (filming) return
  const done = crossOff(data)
  if (done.length) { news.push(...done.map((q) => q.name)); stroll.earn(done.length * REWARD); save(data) }
  if (news.length && Date.now() > telling && !document.querySelector('dialog[open]')) { telling = Date.now() + 3200; toast(`${news.shift()}: done! +${REWARD} seeds`, 'quest'); sound.quest(); $('#scroll').animate?.([{ transform: 'none' }, { transform: 'scale(1.25) rotate(-8deg)' }, { transform: 'none' }], still() ? 0 : 520) }
}, 600)
function openPads() {
  const list = h('div', { class: 'padlist' }), colors = ['#ffc93c', '#ff7e67', '#8fce4e', '#3fb8c4', '#a78be0', '#ff9fb5']
  const fresh = () => { save(data); if (data.timer.phase === 'idle' && !summary) { shown = ''; draw() } show() }
  const one = (p: Pad) => {
    const site = h('input', { type: 'text', placeholder: 'Add a website, like notion.so', 'aria-label': `Add a website to ${p.name}`, spellcheck: 'false' }), oops = h('small', { class: 'oops', role: 'alert' })
    const name = h('input', { class: 'padname', value: p.name, maxlength: 24, 'aria-label': 'Launch pad name' })
    name.addEventListener('change', () => { p.name = name.value.trim() || 'Untitled'; fresh() })
    const chip = (label: string, drop: () => void) => h('span', { class: 'chip' }, label, h('button', { 'aria-label': `Remove ${label}`, onclick: () => { drop(); fresh() } }, svg(X)))
    return h('section', { class: 'padcard', style: `--c:${p.color}` },
      h('div', { class: 'padhead' }, name, window.desktop ? h('button', { class: 'plain', onclick: () => { shut(); void launch(p).then((bad) => { if (bad.length) toast(`Could not open ${bad.join(', ')}`) }) } }, 'Open now') : null, h('button', { class: 'round small', 'aria-label': `Delete ${p.name}`, onclick: () => { data.pads = data.pads.filter((o) => o !== p); if (data.pad === p.id) data.pad = ''; fresh() } }, svg(Trash2))),
      h('div', { class: 'chips' }, ...p.sites.map((s) => chip(s.name, () => { p.sites = p.sites.filter((o) => o !== s) })), ...p.apps.map((a) => chip(`${a.name} (Mac app)`, () => { p.apps = p.apps.filter((o) => o !== a) }))),
      h('form', { onsubmit: (e: Event) => { e.preventDefault(); const url = toUrl(site.value); if (!url) { oops.textContent = 'That doesn’t look like a website address.'; return } p.sites.push({ name: new URL(url).hostname.replace(/^www\./, ''), url }); fresh() } }, site, h('button', { class: 'plain' }, 'Add')), oops,
      window.desktop ? h('label', { class: 'auto' }, 'Open when I press Start', h('input', { type: 'checkbox', role: 'switch', checked: data.pad === p.id, onchange: (e: Event) => { data.pad = (e.target as HTMLInputElement).checked ? p.id : ''; sound.click(); fresh() } })) : null)
  }
  const show = () => list.replaceChildren(...data.pads.map(one), h('button', { class: 'plain wide', onclick: () => { data.pads.push({ id: crypto.randomUUID(), name: 'New pad', color: colors[data.pads.length % 6], sites: [], apps: [] }); fresh(); const all = list.querySelectorAll<HTMLInputElement>('.padname'); all[all.length - 1].select() } }, svg(Plus), 'New launch pad'))
  const { shut } = panel('Launch pads', h('p', { class: 'lead' }, 'Open a pad’s websites over the city now, or have one pad open by itself each time you press Start.'), window.desktop ? null : h('p', { class: 'lead' }, 'Floating windows only work in the Mac app.'), list)
  show()
}
function compare() {
  const box = $('#compare')
  if (!box.hidden) return
  did('compare')
  if (stroll.on) stroll.leave()
  world.home(); inSpace = false
  const line = h('div', { class: 'split' }), range = h('input', { type: 'range', min: 0, max: 100, value: 50, 'aria-label': 'Slide between day one and now' })
  const move = () => { const v = Number(range.value) / 100; world.compare = v; line.style.left = `${v * 100}%` }
  const end = () => { box.hidden = true; box.replaceChildren(); world.compare = null; document.body.classList.remove('comparing'); removeEventListener('keydown', esc) }
  const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') end() }
  range.addEventListener('input', move); addEventListener('keydown', esc)
  box.replaceChildren(line, h('b', { class: 'then' }, 'Day one'), h('b', { class: 'today' }, 'Now'), range, h('button', { class: 'big', onclick: end }, 'Done'))
  box.hidden = false
  document.body.classList.add('comparing')
  move(); range.focus()
}

// ---- Keys ----
addEventListener('keydown', (e) => {
  const at = e.target as HTMLElement
  if (filming || e.metaKey || e.ctrlKey || e.altKey || at.closest?.('input, dialog, webview') || !$('#compare').hidden) return
  if (stroll.on ? e.key.toLowerCase() === 't' : e.key === ' ' && !at.closest?.('button')) { e.preventDefault(); if (e.repeat) return; if (data.timer.phase === 'idle') begin(); else toggle() }
  else if (e.key === 'g') planet.click()
  else if (e.key === 'f' && !e.repeat) $('#walk').click()
  else if (e.key === 'b' && !e.repeat) $('#book').click()
  else if (e.key === 'q' && !e.repeat) $('#scroll').click()
  else if (e.key === 'm') { data.music = data.music ? 0 : 0.6; sound.wake(); sound.set({ volume: data.music }); save(data); toast(data.music ? 'Music on' : 'Music off') }
  else if (world.key(e.key)) e.preventDefault()
})
// the menus fade back while you work, and return when you reach for them
let quiet = 0
const stir = () => { document.body.classList.remove('settled'); clearTimeout(quiet); quiet = window.setTimeout(() => { if (data.timer.phase === 'focus' && data.timer.running) document.body.classList.add('settled') }, 5000) }
for (const e of ['pointermove', 'pointerdown', 'keydown'] as const) addEventListener(e, stir)
for (const e of ['pointerdown', 'keydown'] as const) addEventListener(e, () => sound.wake(), { once: true })

// ---- Opening ----
let filming = false
async function film() {
  filming = true
  if (stroll.on) stroll.leave()
  sound.wake()
  if (data.planet.healed) raise(0) // the film is about Marisol Bay, wherever you are now
  await playFilm(world, sound, still)
  if (data.planet.healed) raise(data.planet.healed)
  filming = false
  data.seen = true
  save(data)
  settleIn(false)
}
function settleIn(fromSpace: boolean) {
  inSpace = false
  world.gift('keep')
  if (data.litter.city !== data.planet.healed || data.litter.v !== LITTER) data.litter = { city: data.planet.healed, ids: [], total: data.litter.total, v: LITTER }
  world.load(data.bay.cleared, data.bay.at)
  world.litter.taken = data.litter.ids
  world.garden.set(data.garden[data.planet.healed] ?? [], focusedInAll(data.days))
  if (data.errand && !data.errand.key.startsWith(`${here()}|`)) data.errand = null // they stayed behind in the city before
  world.minute = (data.bay.ms % MINUTE) / MINUTE
  shown = ''
  sound.set({ volume: data.music, sounds: data.sounds, heal: heal(), mood: 'idle' })
  world.enter(fromSpace)
  refreshTop(); draw()
}
if (query.has('minutes')) { world.load([]); while (data.bay.cleared.length < Math.min(PIECES, Number(query.get('minutes')))) data.bay.cleared.push(world.clearOne()!) }
startWindows()
if (data.planet.healed) world.healedCities = data.planet.healed
sound.set({ volume: data.music, sounds: data.sounds, heal: heal() })
sound.choose(data.song); sound.repeat = data.repeat
sound.onSong = (s) => { data.song = s.id; save(data); songChanged() }
if (window.desktop) sound.wake()
if (data.seen) settleIn(true)
else { refreshTop(); void film() }
if (import.meta.env.DEV) { Object.assign(window, { data, sound, SHOTS, raise, layout, stroll, streamX }); Object.defineProperty(window, 'world', { get: () => world }) }
