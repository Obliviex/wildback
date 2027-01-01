// The screen while you walk around: what is within reach, the sack, and talking to people.
import { Wind, ArrowUp, Camera, Flower2, Footprints, PawPrint, PersonStanding, Shrub, Sprout, Trash2, TreeDeciduous, X } from 'lucide'
import { $, h, plural, svg } from './dom.ts'
import type { Sound } from './music.ts'
import type { House } from './house.ts'
import type { Photos } from './photos.ts'
import { focusedInAll, PER_SEED, trade, type Data } from './store.ts'
import { FAVOURS } from './scenes.ts'
import type { Deed } from './quests.ts'
import { SUNK } from './world/reef.ts'
import { chat, feelOf, who, type Line, type Place } from './talk.ts'
import { BABIES, livesHere, RETURNS, type Species } from './world/creatures.ts'
import type { Someone, Sown, Tool, World } from './world/world.ts'
import type { Target } from './world/visitor.ts'

type Needs = { world(): World; data: Data; sound: Sound; still(): boolean; photos: Photos; house(): House; place(): Place; changed(): void; save(): void; toast(words: string): void; did(what: Deed): void }
/** How many pieces fit in the bag. */
export const FULL = 25
/** What seeds are good for, on the keys 1 to 4. */
const USES: { what: Tool; cost: number; name: string; icon: typeof X; tell: string }[] = [
  { what: 'treat', cost: 1, name: 'Animal snack', icon: PawPrint, tell: 'Drop a snack for the animals here' }, { what: 'flower', cost: 1, name: 'Flowers', icon: Flower2, tell: 'Plant flowers here' },
  { what: 'bush', cost: 3, name: 'Bush', icon: Shrub, tell: 'Plant a bush here' }, { what: 'tree', cost: 5, name: 'Tree', icon: TreeDeciduous, tell: 'Plant a tree here' },
]
export function makeStroll(o: Needs) {
  const box = $('#stroll'), touch = matchMedia('(pointer: coarse)')
  const reach = h('div', { class: 'reach', hidden: true }, h('i'), h('span')), dot = h('i', { class: 'dot', 'aria-hidden': 'true' }), sack = h('b'), hint = h('span', { class: 'hint' })
  const mirror = h('button', { class: 'round', 'aria-label': 'See yourself from behind', 'data-tip': 'See yourself (X)', onclick: () => { o.sound.click(); turnRound(); o.world().walk.debug.lock(); $('#world').focus({ preventScroll: true }) } }, svg(PersonStanding)), off = h('button', { class: 'plain getoff', hidden: true, onclick: () => { o.world().walk.off(); o.world().walk.debug.lock(); $('#world').focus({ preventScroll: true }) } }, 'Get off')
  const bar = h('div', { class: 'card strollbar' }, h('span', { class: 'sack' }, svg(Trash2), sack), hint, off, mirror, h('button', { class: 'round snapper', 'aria-label': 'Camera', 'data-tip': 'Camera (C)', onclick: () => { o.sound.click(); lift() } }, svg(Camera)), h('button', { class: 'round', 'aria-label': 'Stop walking', 'data-tip': 'Stop walking', onclick: () => { o.sound.click(); leave() } }, svg(X)))
  const arrow = h('i', { class: 'way', 'aria-hidden': 'true' }, svg(ArrowUp)), far = h('span', { class: 'far' })
  const warn = h('div', { class: 'card fullbag', hidden: true }, svg(Trash2), h('div', { role: 'status' }), h('span', { class: 'to' }, arrow, far))
  const breath = h('i'), air = h('div', { class: 'card air', hidden: true, role: 'meter', 'aria-label': 'Air left', 'aria-valuemin': 0, 'aria-valuemax': 100 }, svg(Wind), h('span', { class: 'gauge' }, breath), h('b', {}, 'Hold Space to go up for air'))
  let inside = false, wasIn = false, riding: 'bike' | 'boat' | null = null
  /** Through your own eyes, or from behind your back. */
  function turnRound(now = !o.data.outside) { o.data.outside = now; o.world().walk.outside = now; mirror.setAttribute('aria-pressed', String(now)); o.save(); if (now) o.did('self') }
  const met = new Map<string, number>()
  // ---- seeds, and what to do with them
  const purse = h('b'), tools = USES.map((u, i) => h('button', { class: 'use', onclick: () => hold(u.what) }, h('kbd', {}, String(i + 1)), svg(u.icon), h('span', {}, u.name), h('small', {}, plural(u.cost, 'seed'))))
  const tray = h('div', { class: 'card tray', role: 'group', 'aria-label': 'Seeds' }, h('div', { class: 'purse' }, svg(Sprout), purse), ...tools)
  const pay = (n: number) => { o.data.seeds += n; o.save(); seeds(); if (n > 0) purse.parentElement!.animate?.([{ transform: 'scale(1.35)' }, { transform: 'none' }], o.still() ? 0 : 420) }
  function seeds() {
    const n = o.data.seeds, on = o.world().walk.tool
    purse.textContent = String(n); purse.parentElement!.setAttribute('aria-label', plural(n, 'seed'))
    USES.forEach((u, i) => { tools[i].classList.toggle('poor', n < u.cost); tools[i].setAttribute('aria-pressed', String(on === u.what)) })
  }
  /** Takes something in your hand, ready to put down; the same again puts it back. */
  function hold(what: Tool | null) {
    const w = o.world().walk, u = USES.find((u) => u.what === what)
    if (talking || o.photos.up || riding || inside) return
    if (u && w.tool !== what && o.data.seeds < u.cost) { o.sound.clank(); o.toast(`You need ${plural(u.cost - o.data.seeds, 'more seed', 'more seeds')}. Every ${PER_SEED} bits of trash you put in a trash can make one.`); return }
    w.tool = w.tool === what ? null : what
    o.sound.click(); seeds(); w.debug.lock(); $('#world').focus({ preventScroll: true })
  }
  // ---- a favour you are doing for somebody
  const taskText = h('span'), taskWay = h('span', { class: 'to' }, h('i', { class: 'way', 'aria-hidden': 'true' }, svg(ArrowUp)), h('span', { class: 'far' })), task = h('div', { class: 'card errand', hidden: true }, taskText, taskWay)
  const tally = (what: 'litter' | 'photo' | 'plant') => (what === 'litter' ? o.data.litter.total : what === 'plant' ? o.data.planted : Object.values(o.data.book).reduce((n, e) => n + (e?.count ?? 0), 0))
  const errand = () => { const e = o.data.errand; return e ? { key: e.key, i: e.i, left: Math.max(0, FAVOURS[e.i].n - tally(FAVOURS[e.i].what) + e.from) } : null }
  let owed = ''
  function chores() {
    const e = errand(), d = o.data.errand, key = e ? `${e.key}${e.left}` : ''
    if (key === owed) return
    const was = owed; owed = key; task.hidden = !e
    if (!e || !d) return
    const f = FAVOURS[e.i], did = f.n - e.left
    taskText.replaceChildren(h('b', {}, `For ${d.name}`), e.left ? `${did} of ${f.n} ${{ litter: 'bits of trash', photo: f.n > 1 ? 'animal photos' : 'animal photo', plant: f.n > 1 ? 'things planted' : 'thing planted' }[f.what]}` : 'Done! Go and tell them')
    taskWay.hidden = !!e.left; task.classList.toggle('ready', !e.left)
    if (!e.left && was && was !== key) o.sound.grow()
  }
  let talking: Someone | null = null, shown = '', half = 60

  function count() {
    const n = Math.min(FULL, o.data.litter.bag ?? 0), full = n >= FULL
    sack.textContent = `${n}/${FULL}`; sack.setAttribute('aria-label', `${n} of ${FULL} pieces in your bag`)
    if (o.world().walk.on) o.world().walk.sack = n ? 0.12 + 0.88 * (n / FULL) : 0
    if (full === warn.hidden) {
      warn.hidden = !full; bar.classList.toggle('brim', full)
      warn.querySelector('[role=status]')!.replaceChildren(...(full ? [h('b', {}, 'Your bag is full'), 'Empty your trash in a trash can'] : []))
    }
  }
  /** Raises the camera, or puts it away. */
  function lift(up = !o.photos.up) {
    if (talking || inside) return
    o.world().walk.tool = null; seeds()
    o.photos.raise(up); hints()
    if (o.photos.up) o.world().walk.debug.lock()
    $('#world').focus({ preventScroll: true })
  }
  function hints() {
    if (o.photos.up) { hint.replaceChildren(...(touch.matches ? ['Tap to take a photo.'] : [h('kbd', {}, 'Click'), ' take a photo ', h('kbd', {}, 'Scroll'), ' zoom ', h('kbd', {}, 'Shift'), ' sneak ', h('kbd', {}, 'C'), ' put away'])); return }
    if (wasIn) { hint.replaceChildren(...(touch.matches ? ['Tap things to pick them up.'] : [h('kbd', {}, 'W'), ' swim where you look ', h('kbd', {}, 'Shift'), ' down ', h('kbd', {}, 'Space'), ' up ', h('kbd', {}, 'Click'), ' pick up'])); return }
    if (riding) { hint.replaceChildren(...(touch.matches ? ['Drag to look around.'] : riding === 'bike' ? [h('kbd', {}, 'W'), ' pedal, look to steer ', h('kbd', {}, 'S'), ' brake ', h('kbd', {}, 'Click'), ' bell ', h('kbd', {}, 'E'), ' get off'] : [h('kbd', {}, 'W'), ' sail ', h('kbd', {}, 'A D'), ' steer ', h('kbd', {}, 'S'), ' slow down ', h('kbd', {}, 'Click'), ' bell ', h('kbd', {}, 'E'), ' get off'])); return }
    if (inside) { hint.replaceChildren(...(touch.matches ? ['Tap things to change them.'] : [h('kbd', {}, 'W A S D'), ' walk ', h('kbd', {}, 'Click'), ' change things ', h('kbd', {}, 'X'), ' see yourself'])); return }
    const idle = o.data.timer.phase === 'idle'
    hint.replaceChildren(...(touch.matches ? ['Tap where you want to go. Drag to look around.'] : [h('kbd', {}, 'W A S D'), ' walk ', h('kbd', {}, 'Space'), ' jump ', h('kbd', {}, 'Shift'), ' sneak ', h('kbd', {}, 'Click'), ' pick up, talk ', h('kbd', {}, 'X'), ' see yourself ', ...(idle ? [h('kbd', {}, 'T'), ' focus '] : [])]))
  }
  function enter() {
    const w = o.world()
    if (w.walk.on) return
    box.replaceChildren(dot, reach, ...o.photos.parts, air, bar, warn, task, tray); box.hidden = false
    document.body.classList.add('walking')
    w.walk.outside = o.data.outside; mirror.setAttribute('aria-pressed', String(o.data.outside)); riding = null; off.hidden = true
    w.walk.enter(); o.house().beach(); inside = false; count(); hints(); seeds(); owed = '-'; chores()
    addEventListener('keydown', keys, true)
    o.sound.grow(); o.did('walk')
  }
  function leave() {
    o.sound.deep = false; if (wasIn) water(false)
    if (talking) end()
    o.photos.raise(false)
    o.world().walk.leave()
    box.hidden = true; box.replaceChildren(); shown = ''
    document.body.classList.remove('walking', 'riding', 'indoors')
    removeEventListener('keydown', keys, true)
    o.changed()
  }
  const keys = (e: KeyboardEvent) => {
    if (document.querySelector('dialog[open]') || (e.target as HTMLElement).closest?.('input, webview')) return
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); if (talking) end(); else if (o.photos.up) lift(false); else if (o.world().walk.tool) hold(null); else if (o.world().walk.ride) o.world().walk.off(); else if (inside) o.house().go(false); else leave() }
    else if (e.metaKey || e.ctrlKey || e.altKey) return
    else if (e.key.toLowerCase() === 'x' && !o.photos.up) { e.preventDefault(); e.stopPropagation(); if (!e.repeat) { o.sound.click(); turnRound() } }
    else if (e.key.toLowerCase() === 'c' && !talking) { e.preventDefault(); e.stopPropagation(); if (!e.repeat) { o.sound.click(); lift() } }
    else if (!talking && !o.photos.up && !e.repeat && /^[1-4]$/.test(e.key)) { e.preventDefault(); e.stopPropagation(); hold(USES[Number(e.key) - 1].what) }
    else if (o.photos.up && /^[-+=_]$/.test(e.key)) { e.preventDefault(); e.stopPropagation(); o.photos.zoom(/[-_]/.test(e.key) ? 0.8 : 1.25) }
    else if (talking && /^[1-9]$/.test(e.key)) { e.stopPropagation(); box.querySelectorAll<HTMLButtonElement>('.speech .replies button')[Number(e.key) - 1]?.click() }
    else if (talking && e.key === ' ' && !(e.target as HTMLElement).closest?.('button')) { e.preventDefault(); e.stopPropagation() }
  }

  /** In the water there are other keys, and nothing to plant. */
  function water(now: boolean) { wasIn = now; document.body.classList.toggle('swimming', now); air.hidden = true; hints() }
  const indoors = (t: Target): (Node | string)[] => {
    const d = o.data.home, b = (s: string) => h('b', {}, s)
    if (t.name === 'frame') return [d.frames[t.id] ? 'Change this ' : 'Hang a ', b('photo')]
    if (t.name === 'pot') return d.pots[t.id] ? ['Try a different ', b('plant')] : ['Plant something', ' · 1 seed']
    return { out: ['Go ', b('outside')], wall: ['Paint the ', b('walls')], rug: ['Change the ', b('rug')], bed: ['Change the ', b('blanket')], lamp: [d.lamp ? 'Turn off the ' : 'Turn on the ', b('lamp')], radio: ['Pick a song on the ', b('radio')], shelf: ['Your ', b('shells')] }[t.name] ?? []
  }
  /** Points out what you could reach for. Called every frame. */
  function aim(t: Target | null, x: number, y: number) {
    if (!o.world().walk.on || !box.isConnected) return
    o.photos.look(); chores()
    const sea = o.world().walk.swim, on = o.world().walk.ride
    if (o.world().walk.house.in !== inside) { inside = !inside; shown = ''; reach.hidden = true; dot.classList.remove('on'); hints() }
    if (on !== riding) { riding = on; off.hidden = !on; document.body.classList.toggle('riding', !!on); hints() }
    if (sea.on !== wasIn) { if (sea.on) { o.world().walk.tool = null; seeds() } water(sea.on) }
    o.sound.deep = sea.under
    if (sea.on) {
      const gone = sea.air > 0.995 && !sea.under, left = Math.round(sea.air * 100)
      if (air.hidden !== gone) air.hidden = gone
      if (breath.dataset.left !== String(left)) { breath.dataset.left = String(left); breath.style.width = `${left}%`; air.setAttribute('aria-valuenow', String(left)); air.classList.toggle('low', sea.under && left < 20) }
    }
    if (!taskWay.hidden && !task.hidden) { const w = o.data.errand && o.world().walk.person(o.data.errand.id); if (w) { const b = o.world().walk.way(w); (taskWay.firstElementChild as HTMLElement).style.transform = `rotate(${b.turn.toFixed(2)}rad)`; const s = b.far < 3 ? 'Right here' : `${Math.round(b.far)} m away`; if (taskWay.lastChild!.textContent !== s) taskWay.lastChild!.textContent = s } }
    dot.hidden = !o.world().walk.centred || o.photos.up; reach.classList.toggle('mid', !dot.hidden)
    if (!warn.hidden) {
      const b = o.world().walk.bin
      if (b) { arrow.style.transform = `rotate(${b.turn.toFixed(2)}rad)`; const s = b.far < 3 ? 'Right here' : `${Math.round(b.far)} m away`; if (far.textContent !== s) far.textContent = s }
    }
    if (!t || talking) { if (shown) { shown = ''; reach.hidden = true; dot.classList.remove('on') } return }
    const sown = t.kind === 'spot' ? t.thing as Sown : null, key = `${t.kind}${sea.on}${t.kind === 'animal' ? t.name + !!(t.thing as { mum?: object }).mum : ''}${t.id}${o.data.timer.phase}${o.data.timer.running}${sown ? sown.what + sown.why : ''}${t.kind === 'home' ? `${t.name}${o.data.home.lamp}${!!o.data.home.pots[t.id]}${!!o.data.home.frames[t.id]}` : ''}`
    if (key !== shown) {
      shown = key
      const w = t.thing as Someone, running = o.data.timer.phase === 'focus'
      reach.querySelector('span')!.replaceChildren(...(
        sown ? (sown.why ? [sown.why] : [h('b', {}, USES.find((u) => u.what === sown.what)!.tell)])
        : t.kind === 'person' ? ['Talk to ', h('b', {}, who(w.id, w.skip, o.place().city).name)]
        : t.kind === 'animal' ? ['Say hello to the ', h('b', {}, (t.thing as { mum?: object }).mum ? BABIES[t.name as Species]!.one : t.name === 'songbird' ? 'bird' : t.name)]
        : t.kind === 'bit' ? ['Pick up the ', h('b', {}, t.name)]
        : t.kind === 'ride' ? [t.name === 'bike' ? 'Ride the ' : sea.on ? 'Climb into the ' : 'Sail the ', h('b', {}, t.name)]
        : t.kind === 'shell' ? ['Pick up the ', h('b', {}, t.name)]
        : t.kind === 'door' ? ['Go into ', h('b', {}, 'your house')]
        : t.kind === 'mail' ? [h('b', {}, 'Open your mailbox')]
        : t.kind === 'home' ? indoors(t)
        : t.kind === 'climb' ? [h('b', {}, 'Climb up'), ' onto the pier']
        : t.kind === 'bin' ? [h('b', {}, 'Empty your trash'), ' here']
        : [h('b', {}, t.name), running ? ' · clean this next' : ' · takes a minute of focus']))
      reach.hidden = false; reach.dataset.kind = t.kind; half = reach.querySelector('span')!.offsetWidth / 2 + 14; dot.classList.add('on')
    }
    const over = Math.min(innerWidth - half, Math.max(half, x)) - x // keep the whole label on screen
    reach.style.setProperty('--over', `${over.toFixed(1)}px`)
    reach.style.transform = `translate(${x.toFixed(1)}px, ${Math.min(innerHeight - 90, Math.max(120, y)).toFixed(1)}px)`
  }

  function talk(w: Someone) {
    if (talking) return
    o.did('talk'); talking = w; o.world().walk.tool = null; seeds()
    const id = `${o.data.planet.healed}:${w.id}`, times = met.get(id) ?? 0
    met.set(id, times + 1)
    say(chat(w.id, w.skip, { ...o.place(), errand: errand(), helped: o.data.helped }, times))
  }
  function say(line: Line) {
    if (line.paid) { o.data.helped.push(line.paid); o.data.errand = null }
    if (line.gift) { pay(line.gift); o.sound.grow() }
    if (line.took) { const f = FAVOURS[line.took.i]; o.data.errand = { ...line.took, id: talking!.id, from: tally(f.what), name: who(talking!.id, talking!.skip, o.place().city).name } }
    if (line.paid || line.took) { o.save(); chores() }
    const w = talking!, me = who(w.id, w.skip, o.place().city), text = h('p', { 'aria-live': 'polite' }), replies = h('div', { class: `replies${line.replies.length > 3 ? ' many' : ''}` })
    const choices = line.replies.length ? line.replies : [{ say: 'Goodbye', then: null }]
    choices.forEach((r, i) => replies.append(h('button', { class: 'plain', onclick: () => { o.sound.click(); if (r.then) say(r.then()); else { end(); o.world().walk.debug.lock() } } }, h('kbd', {}, String(i + 1)), r.say)))
    box.querySelector('.speech')?.remove()
    box.append(h('section', { class: 'card speech', role: 'dialog', 'aria-label': `Talking to ${me.name}` }, h('header', {}, h('b', {}, me.name), h('span', {}, me.job), line.gift ? h('em', { class: 'gift' }, svg(Sprout), `+${plural(line.gift, 'seed')}`) : null), text, replies))
    const words = line.text.split(' ')
    o.world().walk.say(w, words.length * 0.24 + 0.4, feelOf(line.text)); o.sound.speak(w.seed, w.skip, Math.round(words.length * 1.4))
    // the words arrive as they are spoken
    if (o.still()) text.textContent = line.text
    else { text.setAttribute('aria-label', line.text); text.append(...words.map((v, i) => h('span', { style: `animation-delay:${Math.min(i * 60, 1500)}ms`, 'aria-hidden': 'true' }, v + ' '))) }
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
    /** Seeds you get for something. */
    earn: (n: number) => pay(n),
    icon: Footprints, enter, leave, aim, talk, hints,
    get on() { return o.world().walk.on },
    toggle() { if (o.world().walk.on) leave(); else enter() },
    picked(id: number, _name: string) {
      const l = o.data.litter
      if (!l.ids.includes(id)) { l.ids.push(id); l.total++; if (id >= SUNK) o.data.sunk++; l.bag = Math.min(FULL, (l.bag ?? 0) + 1); if (l.bag === FULL) o.sound.grow() }
      o.sound.pick(); o.save(); count()
      sack.parentElement!.animate?.([{ transform: 'scale(1.25)' }, { transform: 'none' }], o.still() ? 0 : 320)
    },
    /** There is no room for another piece. */
    full() { o.sound.clank(); warn.animate?.([{ transform: 'none' }, { transform: 'translateX(-9px)' }, { transform: 'translateX(9px)' }, { transform: 'none' }], o.still() ? 0 : 260) },
    emptied() {
      const got = trade(o.data, Math.min(FULL, o.data.litter.bag ?? 0)), first = got > 0 && !o.data.planted
      if (o.data.litter.bag) o.did('empty'); o.data.litter.bag = 0; pay(got); count()
      if (got) o.toast(first ? `+${plural(got, 'seed')} for your trash. Press 1 to 4 to use them.` : `+${plural(got, 'seed')} for your trash`)
    },
    /** Something goes into the ground, or down for the animals. */
    sowed(what: Tool, at: { x: number; z: number }) {
      const w = o.world(), u = USES.find((u) => u.what === what)!
      if (o.data.seeds < u.cost) { hold(null); return }
      if (what === 'treat') {
        if (!w.walk.feed(at)) { o.toast(o.place().home.length > 1 ? 'No animals close enough. Try a greener spot.' : 'No animals live here yet. Clear more junk and they will come home.'); return }
        o.did('treat'); o.toast('Step back and wait. Somebody is on the way.')
      } else {
        const p = { kind: what, x: Math.round(at.x * 100) / 100, z: Math.round(at.z * 100) / 100, at: focusedInAll(o.data.days), v: Math.random() }
        w.walk.plant(p); (o.data.garden[o.data.planet.healed] ??= []).push(p); o.data.planted++
        if (o.data.planted === 1) o.toast('Planted! It grows while you focus.')
      }
      o.sound.pick(); pay(-u.cost)
      if (what === 'treat' || o.data.seeds < u.cost) { w.walk.tool = null; seeds() }
    },
    /** The animals that have come back so far. */
    home: (cleared: number) => RETURNS.filter((r) => cleared >= r.at && livesHere(r.kind)).map((r) => r.name),
  }
}
