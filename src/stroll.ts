// The screen while you walk around: what is within reach, the sack, and talking to people.
import { Footprints, Trash2, X } from 'lucide'
import { $, h, plural, svg } from './dom.ts'
import type { Sound } from './music.ts'
import type { Data } from './store.ts'
import { chat, who, type Line, type Place } from './talk.ts'
import { RETURNS } from './world/creatures.ts'
import type { Someone, World } from './world/world.ts'
import type { Target } from './world/visitor.ts'

type Needs = { world(): World; data: Data; sound: Sound; still(): boolean; place(): Place; changed(): void; save(): void }
const FULL = 40
export function makeStroll(o: Needs) {
  const box = $('#stroll'), touch = matchMedia('(pointer: coarse)')
  const reach = h('div', { class: 'reach', hidden: true }, h('i'), h('span')), dot = h('i', { class: 'dot', 'aria-hidden': 'true' }), sack = h('b'), hint = h('span', { class: 'hint' })
  const bar = h('div', { class: 'card strollbar' }, h('span', { class: 'sack' }, svg(Trash2), sack), hint, h('button', { class: 'round', 'aria-label': 'Stop walking', 'data-tip': 'Stop walking', onclick: () => { o.sound.click(); leave() } }, svg(X)))
  const met = new Map<string, number>()
  let talking: Someone | null = null, shown = '', half = 60

  function count() {
    const n = o.data.litter.ids.length
    sack.textContent = String(n); sack.setAttribute('aria-label', `${plural(n, 'piece')} of litter picked up here`)
    if (o.world().walk.on) o.world().walk.sack = n ? 0.12 + 0.88 * ((n % FULL) / FULL) : 0
  }
  function hints() {
    const idle = o.data.timer.phase === 'idle'
    hint.replaceChildren(...(touch.matches ? ['Tap where you want to go. Drag to look around.'] : [h('kbd', {}, 'W A S D'), ' walk ', h('kbd', {}, 'Space'), ' jump ', h('kbd', {}, 'Shift'), ' sneak ', h('kbd', {}, 'Click'), ' pick up or talk ', ...(idle ? [h('kbd', {}, 'T'), ' focus '] : []), h('kbd', {}, 'Esc'), ' stop']))
  }
  function enter() {
    const w = o.world()
    if (w.walk.on) return
    box.replaceChildren(dot, reach, bar); box.hidden = false
    document.body.classList.add('walking')
    w.walk.enter(); count(); hints()
    addEventListener('keydown', keys, true)
    o.sound.grow()
  }
  function leave() {
    if (talking) end()
    o.world().walk.leave()
    box.hidden = true; box.replaceChildren(); shown = ''
    document.body.classList.remove('walking')
    removeEventListener('keydown', keys, true)
    o.changed()
  }
  const keys = (e: KeyboardEvent) => {
    if (document.querySelector('dialog[open]') || (e.target as HTMLElement).closest?.('input, webview')) return
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); if (talking) end(); else leave() }
    else if (talking && /^[1-9]$/.test(e.key)) { e.stopPropagation(); box.querySelectorAll<HTMLButtonElement>('.speech .replies button')[Number(e.key) - 1]?.click() }
    else if (talking && e.key === ' ' && !(e.target as HTMLElement).closest?.('button')) { e.preventDefault(); e.stopPropagation() }
  }

  /** Points out what you could reach for. Called every frame. */
  function aim(t: Target | null, x: number, y: number) {
    if (!o.world().walk.on || !box.isConnected) return
    dot.hidden = !o.world().walk.centred
    if (!t || talking) { if (shown) { shown = ''; reach.hidden = true; dot.classList.remove('on') } return }
    const key = `${t.kind}${t.id}${o.data.timer.phase}${o.data.timer.running}`
    if (key !== shown) {
      shown = key
      const w = t.thing as Someone, running = o.data.timer.phase === 'focus'
      reach.querySelector('span')!.replaceChildren(...(
        t.kind === 'person' ? ['Talk to ', h('b', {}, who(w.seed, w.skip).name)]
        : t.kind === 'animal' ? ['Say hello to the ', h('b', {}, t.name === 'songbird' ? 'bird' : t.name)]
        : t.kind === 'bit' ? ['Pick up the ', h('b', {}, t.name)]
        : [h('b', {}, t.name), running ? ' · clean this next' : ' · takes a minute of focus']))
      reach.hidden = false; reach.dataset.kind = t.kind; half = reach.querySelector('span')!.offsetWidth / 2 + 14; dot.classList.add('on')
    }
    const over = Math.min(innerWidth - half, Math.max(half, x)) - x // keep the whole label on screen
    reach.style.setProperty('--over', `${over.toFixed(1)}px`)
    reach.style.transform = `translate(${x.toFixed(1)}px, ${Math.min(innerHeight - 90, Math.max(120, y)).toFixed(1)}px)`
  }

  function talk(w: Someone) {
    if (talking) return
    talking = w
    const id = `${o.data.planet.healed}:${w.seed}`, times = met.get(id) ?? 0
    met.set(id, times + 1)
    say(chat(w.seed, w.skip, o.place(), times))
  }
  function say(line: Line) {
    const w = talking!, me = who(w.seed, w.skip), text = h('p', { 'aria-live': 'polite' }), replies = h('div', { class: 'replies' })
    const choices = line.replies.length ? line.replies : [{ say: 'Goodbye', then: null }]
    choices.forEach((r, i) => replies.append(h('button', { class: 'plain', onclick: () => { o.sound.click(); if (r.then) say(r.then); else { end(); o.world().walk.debug.lock() } } }, h('kbd', {}, String(i + 1)), r.say)))
    box.querySelector('.speech')?.remove()
    box.append(h('section', { class: 'card speech', role: 'dialog', 'aria-label': `Talking to ${me.name}` }, h('header', {}, h('b', {}, me.name), h('span', {}, me.job)), text, replies))
    const words = line.text.split(' ')
    o.world().walk.say(w, words.length * 0.24 + 0.4); o.sound.speak(w.seed, w.skip, Math.round(words.length * 1.4))
    // the words arrive as they are spoken
    if (o.still()) text.textContent = line.text
    else { text.setAttribute('aria-label', line.text); text.append(...words.map((v, i) => h('span', { style: `animation-delay:${i * 60}ms`, 'aria-hidden': 'true' }, v + ' '))) }
    replies.querySelector('button')!.focus({ preventScroll: true })
  }
  function end() {
    const w = talking
    if (!w) return
    talking = null
    box.querySelector('.speech')?.remove()
    o.world().walk.bye(w)
    $('#world').focus({ preventScroll: true })
  }
  return {
    icon: Footprints, enter, leave, aim, talk, hints,
    get on() { return o.world().walk.on },
    toggle() { if (o.world().walk.on) leave(); else enter() },
    picked(id: number, _name: string) {
      const l = o.data.litter
      if (!l.ids.includes(id)) { l.ids.push(id); l.total++ }
      o.sound.pick(); o.save(); count()
      sack.parentElement!.animate?.([{ transform: 'scale(1.25)' }, { transform: 'none' }], o.still() ? 0 : 320)
    },
    /** The animals that have come back so far. */
    home: (cleared: number) => RETURNS.filter((r) => cleared >= r.at).map((r) => r.name),
  }
}
