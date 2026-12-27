// The camera you look through on foot, and the wildlife book your photos go into.
import { ArrowLeft, BookImage, Check, Download, Star, Trash2 } from 'lucide'
import { all, drop, keep, type Photo } from './album.ts'
import { h, svg } from './dom.ts'
import type { Sound } from './music.ts'
import type { Data } from './store.ts'
import { judge, PAGES, record, type Moment } from './wildlife.ts'
import { models, RETURNS, type Species } from './world/creatures.ts'
import { frameOf } from './world/framing.ts'
import type { World } from './world/world.ts'

type Needs = { world(): World; data: Data; sound: Sound; still(): boolean; city(): string; cleared(): number; save(): void; toast(text: string): void; panel(title: string, ...body: (Node | null)[]): { d: HTMLDialogElement; shut(): void } }
const KINDS = RETURNS.map((r) => r.kind)
const starRow = (n: number) => h('span', { class: 'stars', role: 'img', 'aria-label': `${n} of 3 stars` }, ...[1, 2, 3].map((i) => { const s = svg(Star); if (i <= n) s.classList.add('lit'); return s }))

/** An animal's outline, drawn from its own model. */
const outlines = new Map<Species, string>()
function outline(kind: Species) {
  const had = outlines.get(kind)
  if (had) return had
  const g = models[kind]().build(1), p = g.attributes.position, idx = g.index!, air = kind === 'gull' || kind === 'songbird', a = air ? 0.95 : 0.3, tip = air ? 0.75 : 0.12
  const pts = Array.from({ length: p.count }, (_, i) => { const x = p.getX(i), y = p.getY(i), z = p.getZ(i); return [z * Math.cos(a) + x * Math.sin(a), -y * Math.cos(tip) + (x * Math.cos(a) - z * Math.sin(a)) * Math.sin(tip)] })
  let [lx, ly, hx, hy] = [1e9, 1e9, -1e9, -1e9]
  for (const [x, y] of pts) { lx = Math.min(lx, x); ly = Math.min(ly, y); hx = Math.max(hx, x); hy = Math.max(hy, y) }
  const c = document.createElement('canvas'), W = c.width = 360, H = c.height = 240, k = Math.min((W * 0.66) / (hx - lx), (H * 0.66) / (hy - ly)), q = c.getContext('2d')!
  q.translate(W / 2 - ((lx + hx) / 2) * k, H / 2 - ((ly + hy) / 2) * k)
  q.fillStyle = q.strokeStyle = '#a9bcc6'; q.lineWidth = 1
  q.beginPath()
  for (let i = 0; i < idx.count; i += 3) { const [A, B, C] = [0, 1, 2].map((n) => pts[idx.getX(i + n)]); q.moveTo(A[0] * k, A[1] * k); q.lineTo(B[0] * k, B[1] * k); q.lineTo(C[0] * k, C[1] * k); q.closePath() }
  q.fill('nonzero'); q.stroke()
  // the triangles wind both ways, so some would cancel out: fill each one by itself as well
  for (let i = 0; i < idx.count; i += 3) { q.beginPath(); for (let n = 0; n < 3; n++) { const [x, y] = pts[idx.getX(i + n)]; q.lineTo(x * k, y * k) } q.fill() }
  g.dispose()
  const url = c.toDataURL()
  outlines.set(kind, url)
  return url
}

export function makePhotos(o: Needs) {
  const urls = new Map<number, string>()
  const src = (p: Photo) => { let u = urls.get(p.id); if (!u) urls.set(p.id, u = URL.createObjectURL(p.picture)); return u }
  const found = () => KINDS.filter((k) => o.data.book[k]).length

  // ---- Looking through it ----
  const edge = h('div', { class: 'edge' }, h('i'), h('i'), h('i'), h('i')), ring = h('div', { class: 'spot', hidden: true }), name = h('b'), rate = h('span', { class: 'rate' }), tip = h('span', { class: 'tip' }), power = h('span', { class: 'power' }), blink = h('div', { class: 'blink' })
  const told = h('div', { class: 'told' }, name, rate, tip), finder = h('div', { class: 'finder', hidden: true }, edge, ring, told, power, blink), prints = h('div', { class: 'prints', role: 'status' })
  let said = '', busy = false
  function raise(up: boolean) {
    const lens = o.world().walk.lens
    lens.raise(up)
    finder.hidden = !lens.up
    document.body.classList.toggle('framing', lens.up)
    if (lens.up) { said = ''; look() }
  }
  /** Follows whatever is in the frame. Called for every picture. */
  function look() {
    const lens = o.world().walk.lens
    if (finder.hidden) return
    if (!lens.up) { raise(false); return }
    const f = frameOf(innerWidth, innerHeight), s = lens.subject(), said2 = s ? judge(s) : null, doing = s ? s.moments.map((m) => PAGES[s.kind].moments[m]).filter(Boolean) : []
    Object.assign(edge.style, { left: `${f.x}px`, top: `${f.y}px`, width: `${f.w}px`, height: `${f.h}px` })
    finder.style.setProperty('--floor', `${innerHeight - f.y - f.h}px`)
    finder.style.setProperty('--side', `${f.x}px`)
    const z = `${lens.zoom.toFixed(1)}×`; if (power.textContent !== z) power.textContent = z
    ring.hidden = !s
    if (s) { const r = Math.max(26, Math.min(s.half * 1.15, f.h * 0.48)); ring.style.transform = `translate(${s.x.toFixed(1)}px, ${s.y.toFixed(1)}px)`; ring.style.setProperty('--r', `${r.toFixed(1)}px`); ring.classList.toggle('good', said2!.stars === 3) }
    const key = s ? `${s.kind}${said2!.stars}${said2!.tip}${doing}` : ''
    if (key === said && told.dataset.any) return
    said = key; told.dataset.any = '1'
    name.textContent = s ? PAGES[s.kind].name : ''
    rate.replaceChildren(...(s ? [starRow(said2!.stars)] : []))
    tip.textContent = s ? said2!.tip || (doing.length ? doing.join(' · ') : 'Great shot') : 'Find an animal, or snap the view'
  }
  async function shoot() {
    const lens = o.world().walk.lens
    if (!lens.up || busy) return
    busy = true
    const s = lens.subject(), stars = s ? judge(s).stars : 0, picture = lens.snap(), city = o.city()
    o.sound.shutter()
    blink.animate([{ opacity: 1 }, { opacity: 0 }], { duration: o.still() ? 1 : 260, easing: 'ease-out' })
    const blob = await new Promise<Blob | null>((f) => picture.toBlob(f, 'image/jpeg', 0.9))
    let id = 0
    try { if (blob) id = await keep({ at: Date.now(), kind: s?.kind ?? null, stars, moments: s?.moments ?? [], city, picture: blob }) } catch { /* no room left on the disk */ }
    busy = false
    if (!id) { o.toast('Your Mac could not save that photo. It may be out of space.'); return }
    const news: string[] = []
    if (s) {
      const r = record(o.data.book, s.kind, id, stars, s.moments)
      o.save()
      if (r.first) news.push(found() === KINDS.length ? 'Your wildlife book is full!' : 'New in your wildlife book')
      else if (r.best) news.push('Your best one yet')
      for (const m of r.news) news.push(`${PAGES[s.kind].moments[m]}`)
      if (r.first || r.news.length) o.sound.grow()
    }
    const print = h('figure', { class: 'print' }, h('div', {}, picture), h('figcaption', {}, h('b', {}, s ? PAGES[s.kind].name : city), s ? starRow(stars) : null, ...news.slice(0, 3).map((n) => h('small', {}, svg(Check), n))))
    picture.setAttribute('aria-hidden', 'true')
    prints.replaceChildren(print)
    setTimeout(() => { print.classList.add('gone'); setTimeout(() => print.remove(), 400) }, news.length ? 4200 : 2400)
  }

  // ---- The book ----
  async function openBook() {
    let photos: Photo[] = []
    try { photos = await all() } catch { /* it opens empty, and says so */ }
    if (document.querySelector('dialog[open]')) return
    const body = h('div', { class: 'book' }), { d } = o.panel('Wildlife book', body)
    d.classList.add('wide-panel')
    const top = () => { body.parentElement!.scrollTop = 0 }
    const when = (p: Photo) => `${p.city}, ${new Date(p.at).toLocaleDateString('en', { month: 'long', day: 'numeric', year: 'numeric' })}`
    const thumb = (p: Photo, go: () => void, on = false) => h('button', { class: `thumb ${on ? 'on' : ''}`, 'aria-label': `${p.kind ? PAGES[p.kind].name : 'A view'}, ${when(p)}`, 'aria-pressed': on ? 'true' : null, onclick: () => { o.sound.click(); go() } }, h('img', { src: src(p), alt: '', loading: 'lazy', decoding: 'async' }))
    const best = (k: Species) => photos.find((p) => p.id === o.data.book[k]?.photo) ?? photos.find((p) => p.kind === k)
    let many = 24
    function cover(focus?: Species) {
      const cards = KINDS.map((k) => {
        const e = o.data.book[k], p = best(k), at = RETURNS.find((r) => r.kind === k)!.at, home = o.cleared() >= at
        return h('button', { class: `leaf ${e ? '' : 'missing'}`, 'data-kind': k, onclick: () => { o.sound.click(); page(k) } }, h('div', { class: 'shot' }, h('img', { src: p ? src(p) : outline(k), alt: '', loading: 'lazy' })),
          h('b', {}, PAGES[k].name), e ? starRow(e.stars) : h('small', {}, home ? 'No photo yet' : `Comes home at ${at} pieces`))
      })
      const wall = photos.length ? h('div', { class: 'wall' }, ...photos.slice(0, many).map((p) => thumb(p, () => view(p)))) : null
      body.replaceChildren(
        h('p', { class: 'lead' }, h('b', {}, `${found()} of ${KINDS.length} animals. `), found() === KINDS.length ? 'You found them all!' : 'Walk around, press C for your camera, and click to take a photo.'),
        h('div', { class: 'leaves' }, ...cards),
        ...(wall ? [h('h3', {}, `All your photos (${photos.length})`), wall] : []),
        ...(photos.length > many ? [h('button', { class: 'plain wide', onclick: () => { many += 48; const y = body.parentElement!.scrollTop; cover(); body.parentElement!.scrollTop = y } }, 'Show more')] : []))
      if (focus) body.querySelector<HTMLElement>(`[data-kind=${focus}]`)?.focus()
    }
    const back = (k?: Species) => h('button', { class: 'plain back', onclick: () => { o.sound.click(); cover(k); if (!k) top() } }, svg(ArrowLeft), 'All animals')
    /** A photo, large, with what you can do with it. */
    function large(p: Photo, again: (gone: boolean) => void) {
      const file = `${p.kind ? PAGES[p.kind].name : 'Wildback'} ${p.id}.jpg`, e = p.kind ? o.data.book[p.kind] : null, chosen = e?.photo === p.id
      const bin = h('button', { class: 'plain', onclick: () => {
        if (!bin.dataset.sure) { bin.dataset.sure = '1'; bin.lastChild!.textContent = 'Delete for good?'; setTimeout(() => { delete bin.dataset.sure; if (bin.isConnected) bin.lastChild!.textContent = 'Delete' }, 4000); return }
        void drop(p.id).then(() => {
          photos = photos.filter((q) => q !== p); URL.revokeObjectURL(urls.get(p.id)!); urls.delete(p.id)
          if (chosen) { const next = photos.filter((q) => q.kind === p.kind).sort((a, b) => b.stars - a.stars)[0]; e!.photo = next?.id ?? 0; if (next) e!.stars = next.stars; o.save() }
          again(true)
        }, () => o.toast('That photo could not be deleted.'))
      } }, svg(Trash2), 'Delete')
      return h('div', { class: 'large' }, h('div', { class: 'shot' }, h('img', { src: src(p), alt: p.kind ? `Your photo of a ${PAGES[p.kind].name.toLowerCase()}` : `Your photo of ${p.city}` })),
        h('div', { class: 'under' }, h('span', {}, p.kind ? starRow(p.stars) : null, when(p)),
          p.kind ? h('button', { class: 'plain', disabled: chosen, onclick: () => { e!.photo = p.id; e!.stars = p.stars; o.save(); o.sound.click(); again(false) } }, svg(Check), chosen ? 'In your book' : 'Use in the book') : null,
          h('a', { class: 'plain', href: src(p), download: file }, svg(Download), 'Save a copy'), bin))
    }
    function view(p: Photo) {
      if (p.kind) { page(p.kind, p); return }
      body.replaceChildren(back(), large(p, () => { cover(); top() })); top()
    }
    function page(k: Species, p = best(k)) {
      const e = o.data.book[k], a = PAGES[k], mine = photos.filter((q) => q.kind === k), at = RETURNS.find((r) => r.kind === k)!.at
      body.replaceChildren(back(k), h('div', { class: 'spread' }, h('div', { class: 'side' }, p ? large(p, (gone) => page(k, gone ? best(k) : p)) : h('div', { class: 'shot empty' }, h('img', { src: outline(k), alt: '' }), h('span', {}, o.cleared() >= at ? 'No photo yet' : `Comes home when ${at} pieces are cleared`)),
        ...(mine.length > 1 ? [h('div', { class: 'wall' }, ...mine.map((q) => thumb(q, () => page(k, q), q === p)))] : [])),
        h('div', { class: 'side' }, h('h3', { class: 'title' }, a.name),
        e ? h('p', { class: 'fact' }, a.fact) : h('p', { class: 'fact' }, 'Take its photo to find out something about it.'),
        h('p', { class: 'lead' }, h('b', {}, 'Where to look: '), a.where),
        h('h3', {}, 'Catch it…'),
        h('div', { class: 'animals' }, ...(Object.entries(a.moments) as [Moment, string][]).map(([m, words]) => { const got = e?.moments.includes(m); return h('span', { class: got ? 'here' : '' }, got ? svg(Check) : null, words, got ? null : h('i', { class: 'unseen' }, ', not yet')) })))))
      top()
    }
    cover()
  }
  addEventListener('resize', look)
  return {
    /** Lets you choose one of your photos, or none. */
    async pick(title: string, now: number): Promise<number | null> {
      let photos: Photo[] = []
      try { photos = await all() } catch { /* an empty list says it */ }
      if (document.querySelector('dialog[open]')) return null
      return new Promise((yes) => {
        const done = (id: number | null) => { answer = id; shut() }
        let answer: number | null = null
        const { d, shut } = o.panel(title, h('p', { class: 'lead' }, photos.length ? 'Click the one you want to hang here.' : 'You have no photos yet. Outside, press C for your camera and click to take one.'),
          h('div', { class: 'wall' }, ...photos.map((p) => h('button', { class: `thumb ${p.id === now ? 'on' : ''}`, 'aria-label': `${p.kind ? PAGES[p.kind].name : 'A view'}, ${p.city}`, onclick: () => { o.sound.click(); done(p.id) } }, h('img', { src: src(p), alt: '', loading: 'lazy' })))),
          now ? h('button', { class: 'plain wide', onclick: () => { o.sound.click(); done(0) } }, 'Take the photo down') : null)
        d.classList.add('wide-panel'); d.addEventListener('close', () => yes(answer), { once: true })
      })
    },
    /** The picture itself, ready to be drawn. */
    async picture(id: number) { try { const p = (await all()).find((p) => p.id === id); return p ? await createImageBitmap(p.picture, { imageOrientation: 'flipY' }) : null } catch { return null } },
    icon: BookImage, raise, look, shoot, openBook,
    /** What sits on the screen while you walk. */
    parts: [finder, prints],
    get up() { return o.world().walk.lens.up },
    /** Zooms by this much, from the keys. */
    zoom: (by: number) => o.world().walk.lens.turn(by),
  }
}
export type Photos = ReturnType<typeof makePhotos>
