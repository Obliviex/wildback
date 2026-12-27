// What you do in your own house: hang photos, fill the pots, and change the colours.
import { POTS } from './decor.ts'
import { h } from './dom.ts'
import type { Sound } from './music.ts'
import type { Photos } from './photos.ts'
import type { Deed } from './quests.ts'
import { dayKey, focusedInAll, type Data } from './store.ts'
import { SHELLS } from './world/shells.ts'
import type { Thing } from './world/home.ts'
import type { World } from './world/world.ts'

type Needs = { world(): World; data: Data; sound: Sound; still(): boolean; photos: Photos; save(): void; toast(words: string): void; did(what: Deed): void; pay(n: number): void; radio(): void; mail(): void }
export function makeHouse(o: Needs) {
  const veil = h('div', { class: 'fade', 'aria-hidden': 'true' })
  let going = false
  const house = () => o.world().walk.house
  const dress = () => house().dress(o.data.home, focusedInAll(o.data.days), o.data.shells)
  async function hang() { for (const [i, id] of o.data.home.frames.entries()) house().hang(i, id, id ? await o.photos.picture(id) as ImageBitmap | null : null) }
  const today = () => { const day = dayKey(Date.now()); if (o.data.beach.day !== day) o.data.beach = { day, ids: [] }; return Number(day.replace(/\D/g, '')) % 1e6 }
  let washed = ''
  function go(way: boolean) {
    if (going) return
    going = true; o.sound.door(way)
    document.body.append(veil); void veil.offsetWidth; veil.classList.add('on')
    if (way) { dress(); void hang() }
    setTimeout(() => {
      house().go(way); document.body.classList.toggle('indoors', house().in)
      if (house().in) o.did('visit')
      veil.classList.remove('on'); going = false; setTimeout(() => { if (!going) veil.remove() }, 320)
    }, o.still() ? 0 : 300)
  }
  return {
    go, dress,
    /** Lays out today's shells. Called when you set foot in the city, and again after midnight. */
    beach() { const n = today(), key = `${n}:${o.data.planet.healed}`; if (washed !== key) { washed = key; o.world().walk.shells.wash(n + o.data.planet.healed * 13, o.data.beach.ids) } },
    fresh() { washed = '' },
    shell(id: number, kind: number) {
      today(); o.data.beach.ids.push(id); o.data.shells[kind]++; o.save(); o.sound.pick()
      if (o.data.shells[kind] === 1) o.toast(`Your first ${SHELLS[kind]}! It goes on the shelf in your house.`)
    },
    async use(what: Thing | 'in' | 'mail', i: number) {
      const d = o.data.home, again = () => { o.save(); dress(); o.sound.click() }
      if (what === 'in') go(true)
      else if (what === 'out') go(false)
      else if (what === 'mail') o.mail()
      else if (what === 'radio') o.radio()
      else if (what === 'wall') { d.wall++; again() } else if (what === 'rug') { d.rug++; again() } else if (what === 'bed') { d.bed++; again() } else if (what === 'lamp') { d.lamp = !d.lamp; again() }
      else if (what === 'shelf') { const n = o.data.shells.reduce((a, b) => a + b, 0), kinds = o.data.shells.filter(Boolean).length; o.toast(n ? `${n} ${n === 1 ? 'shell' : 'shells'}, ${kinds} of ${SHELLS.length} kinds. New ones wash up every day.` : 'Shells you find on the beach go here.') }
      else if (what === 'frame') {
        o.world().walk.free()
        const id = await o.photos.pick('Hang a photo', d.frames[i])
        o.world().walk.debug.lock()
        if (id === null) return
        d.frames[i] = id; o.save(); house().hang(i, id, id ? await o.photos.picture(id) as ImageBitmap | null : null); o.sound.pick(); if (id) o.did('hang')
      } else if (what === 'pot') {
        const p = d.pots[i]
        if (p) { p.kind = (p.kind + 1) % 4; again(); return }
        if (o.data.seeds < 1) { o.sound.clank(); o.toast('You need a seed. Every 5 bits of trash you put in a trash can make one.'); return }
        while (d.pots.length < POTS) d.pots.push(null)
        d.pots[i] = { kind: i % 4, at: focusedInAll(o.data.days) }; o.pay(-1); again(); o.did('pot'); o.toast('Planted! It grows while you focus.')
      }
    },
  }
}
export type House = ReturnType<typeof makeHouse>
