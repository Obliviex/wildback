// A postcard from your city, once a week: what it looks like now on the front, and what you did on the back.
import { Download, RotateCw } from 'lucide'
import { cards, keepCard, type Card } from './album.ts'
import { duration, h, plural, svg } from './dom.ts'
import type { Sound } from './music.ts'
import { dayKey, type Data } from './store.ts'

const DAY = 86_400_000, W = 1500, H = 1000, SANS = "'Fredoka Variable', ui-rounded, 'SF Pro Rounded', system-ui, sans-serif", HAND = "'Bradley Hand', 'Noteworthy', 'Segoe Print', cursive"
/** The Monday a day belongs to, at noon, so that changing the clocks never moves it. */
export function monday(t: number) { const d = new Date(t); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return d.getTime() }
/** What happened in the week that starts on this Monday. */
export function weekOf(d: Pick<Data, 'days' | 'came'>, start: number) {
  const days = Array.from({ length: 7 }, (_, i) => { const t = new Date(start); t.setDate(t.getDate() + i); return dayKey(t.getTime()) }), each = days.map((k) => d.days[k] ?? 0)
  return { ms: each.reduce((a, b) => a + b, 0), days: each.filter((ms) => ms >= 60_000).length, each, came: d.came.filter((c) => days.includes(dayKey(c.at))).map((c) => c.name) }
}
/** The week a postcard is still owed for, if there is one: last week, when you focused for a minute or more. */
export function due(d: Pick<Data, 'days' | 'came' | 'posted'>, now: number) {
  const last = new Date(monday(now)); last.setDate(last.getDate() - 7)
  const week = dayKey(last.getTime())
  return d.posted >= week || weekOf(d, last.getTime()).ms < 60_000 ? null : { start: last.getTime(), week }
}
const list = (l: string[]) => (l.length < 2 ? l.join('') : `${l.slice(0, -1).join(', ')} and ${l[l.length - 1]}`)

function front(c: Card, picture: CanvasImageSource & { width: number; height: number }) {
  const el = document.createElement('canvas'), q = el.getContext('2d')!; el.width = W; el.height = H
  q.fillStyle = '#fffaf0'; q.fillRect(0, 0, W, H)
  const m = 44, w = W - m * 2, hh = H - m * 2, k = Math.max(w / picture.width, hh / picture.height)
  q.save(); q.beginPath(); q.roundRect(m, m, w, hh, 18); q.clip()
  q.drawImage(picture, m + (w - picture.width * k) / 2, m + (hh - picture.height * k) / 2, picture.width * k, picture.height * k)
  q.restore()
  // big letters, white with a coloured edge and a hard shadow
  const words = (text: string, y: number, size: number, fill: string) => {
    q.font = `700 ${size}px ${SANS}`; q.textAlign = 'left'; q.lineJoin = 'round'
    while (q.measureText(text).width > W - 210 && size > 40) q.font = `700 ${size -= 4}px ${SANS}`
    q.lineWidth = size * 0.2; q.strokeStyle = '#1f4e5f'; q.fillStyle = '#1f4e5f'; q.strokeText(text, 104, y + size * 0.07); q.strokeText(text, 104, y); q.fillStyle = fill; q.fillText(text, 104, y)
  }
  q.save(); q.rotate(-0.035); words('Greetings from', 232, 84, '#fff4d6'); words(c.city, 392, 176, '#ffc93c'); q.restore()
  return el
}
function back(c: Card) {
  const el = document.createElement('canvas'), q = el.getContext('2d')!; el.width = W; el.height = H
  q.fillStyle = '#fdf6e6'; q.fillRect(0, 0, W, H)
  const start = new Date(c.start), end = new Date(c.start + 6 * DAY), day = (d: Date) => d.toLocaleDateString('en', { month: 'long', day: 'numeric' })
  q.strokeStyle = '#c9b996'; q.lineWidth = 3; q.beginPath(); q.moveTo(890, 90); q.lineTo(890, 900); q.stroke()
  const lines = [`This week you focused for ${duration(c.ms)}, on ${plural(c.days, 'day')}.`, `That cleared ${plural(c.pieces, 'piece')} of junk.`, c.came.length ? `${list(c.came)} came home!` : '', 'Thank you for looking after us.', `The people of ${c.city}`].filter(Boolean)
  q.fillStyle = '#2d4a5c'; q.font = `44px ${HAND}`; q.textBaseline = 'alphabetic'
  let y = 170
  for (const [i, l] of lines.entries()) { // wrap by hand
    if (i === lines.length - 1) y += 26
    let row = ''
    for (const word of l.split(' ')) { if (q.measureText(`${row} ${word}`).width > 740 && row) { q.fillText(row, 90, y); y += 62; row = word } else row = row ? `${row} ${word}` : word }
    q.fillText(row, 90, y); y += 78
  }
  // seven little bars, one for each day
  const most = Math.max(1, ...c.each); q.font = `600 24px ${SANS}`; q.textAlign = 'center'
  c.each.forEach((ms, i) => { const x = 130 + i * 100, tall = ms ? Math.max(8, (ms / most) * 120) : 4; q.fillStyle = ms ? '#8fce4e' : '#dccfb2'; q.beginPath(); q.roundRect(x - 26, 868 - tall, 52, tall, 10); q.fill(); q.fillStyle = '#7b7360'; q.fillText('MTWTFSS'[i], x, 904) })
  // address lines, then a stamp and a postmark
  q.textAlign = 'left'; q.font = `44px ${HAND}`; q.fillStyle = '#2d4a5c'
  ;['To you', 'Planet Wildback', `${day(start)} to ${day(end)}`].forEach((t, i) => { q.font = `${i === 2 ? 35 : 44}px ${HAND}`; q.fillText(t, 950, 560 + i * 100); q.fillStyle = '#c9b996'; q.fillRect(945, 578 + i * 100, 470, 3); q.fillStyle = '#2d4a5c' })
  const x = 1210, top = 90, w = 210, tall = 250
  q.fillStyle = '#fff'; q.beginPath(); q.rect(x, top, w, tall); q.fill(); q.fillStyle = '#fdf6e6'
  for (let i = 0; i <= 10; i++) for (const s of [0, 1]) { q.beginPath(); q.arc(x + (w * i) / 10, top + tall * s, 7, 0, 7); q.fill(); q.beginPath(); q.arc(x + w * s, top + (tall * i) / 10, 7, 0, 7); q.fill() }
  q.fillStyle = '#25465f'; q.fillRect(x + 20, top + 20, w - 40, tall - 40)
  q.save(); q.beginPath(); q.arc(x + w / 2, top + 116, 62, 0, 7); q.fillStyle = '#3f9fc4'; q.fill(); q.clip(); q.fillStyle = '#7dba4a'; for (const [a, b, r] of [[-30, -26, 36], [26, 8, 34], [-16, 44, 28], [44, -44, 20]]) { q.beginPath(); q.ellipse(x + w / 2 + a, top + 116 + b, r, r * 0.7, a, 0, 7); q.fill() } q.restore()
  q.fillStyle = '#ffc93c'; q.textAlign = 'center'; q.font = `700 27px ${SANS}`; q.fillText('WILDBACK', x + w / 2, top + 216)
  q.save(); q.translate(1165, 260); q.rotate(-0.2); q.globalAlpha = 0.62; q.strokeStyle = '#7a3b34'; q.fillStyle = '#7a3b34'; q.lineWidth = 5; for (const r of [84, 62]) { q.beginPath(); q.arc(0, 0, r, 0, 7); q.stroke() }
  q.font = `700 25px ${SANS}`; q.fillText(end.toLocaleDateString('en', { month: 'short', day: 'numeric' }).toUpperCase(), 0, 0); q.fillText(String(end.getFullYear()), 0, 29); for (let i = 0; i < 4; i++) { q.beginPath(); for (let k = 0; k <= 20; k++) q.lineTo(90 + k * 8, -30 + i * 20 + Math.sin(k * 0.7) * 6); q.stroke() } q.restore()
  return el
}

type Needs = { data: Data; sound: Sound; still(): boolean; city(): string; portrait(): HTMLCanvasElement | null; save(): void; toast(words: string): void; got(): void; panel(title: string, ...body: (Node | null)[]): { d: HTMLDialogElement; shut(): void } }
export function makePost(o: Needs) {
  let busy = false
  async function show(c: Card) {
    const picture = await createImageBitmap(c.picture), a = front(c, picture), b = back(c), both = document.createElement('canvas'), q = both.getContext('2d')!
    both.width = W; both.height = H * 2 + 40; q.drawImage(a, 0, 0); q.drawImage(b, 0, H + 40)
    a.setAttribute('role', 'img'); a.setAttribute('aria-label', `Greetings from ${c.city}`); b.setAttribute('role', 'img')
    b.setAttribute('aria-label', `You focused for ${duration(c.ms)} on ${plural(c.days, 'day')} and cleared ${plural(c.pieces, 'piece')} of junk. ${c.came.length ? `${list(c.came)} came home.` : ''}`)
    const card = h('button', { class: 'postcard', 'aria-label': 'Turn the postcard over', onclick: () => { o.sound.click(); card.classList.toggle('turned') } }, a, b)
    const save = h('a', { class: 'plain', download: `Wildback postcard ${c.week}.png` }, svg(Download), 'Save a copy')
    both.toBlob((blob) => { if (blob) save.href = URL.createObjectURL(blob) })
    o.data.unread = false; o.save(); o.got()
    if (document.querySelector('dialog[open]')) return
    const { d } = o.panel('Your weekly postcard', card, h('div', { class: 'cardrow' }, h('button', { class: 'plain', onclick: () => card.click() }, svg(RotateCw), 'Turn it over'), save))
    d.classList.add('wide-panel'); d.addEventListener('close', () => { if (save.href) URL.revokeObjectURL(save.href) }, { once: true })
  }
  /** All of them, the newest first. */
  const all = async () => { try { return (await cards()).sort((a, b) => b.start - a.start) } catch { return [] } }
  return {
    all, show,
    /** Opens the newest one. */
    async open() { const l = await all(); if (l[0]) void show(l[0]); else o.toast('No mail yet. A postcard comes every Monday after a week with some focus in it.') },
    /** Makes last week's postcard, if there is one to make and the city can be seen. */
    async check(now = Date.now()) {
      const w = due(o.data, now)
      if (!w || busy) return false
      const view = o.portrait()
      if (!view) return false
      busy = true
      const blob = await new Promise<Blob | null>((f) => view.toBlob(f, 'image/jpeg', 0.92)), sum = weekOf(o.data, w.start)
      try {
        if (blob) await keepCard({ week: w.week, start: w.start, city: o.city(), ms: sum.ms, days: sum.days, each: sum.each, pieces: Math.floor(sum.ms / 60_000), came: sum.came, picture: blob })
        o.data.posted = w.week; o.data.unread = true; o.save()
      } catch { busy = false; return false }
      busy = false
      return true
    },
    /** Small pictures of every card, for the journal. */
    async wall(open: (c: Card) => void) {
      const l = await all()
      return l.length ? h('div', { class: 'wall' }, ...l.slice(0, 24).map((c) => { const url = URL.createObjectURL(c.picture), img = h('img', { src: url, alt: '' }); img.addEventListener('load', () => URL.revokeObjectURL(url)); return h('button', { class: 'thumb', 'aria-label': `Postcard from ${c.city}, week of ${c.week}`, onclick: () => { o.sound.click(); open(c) } }, img) })) : h('p', { class: 'none' }, 'Your first one comes on Monday, after a week with some focus in it.')
    },
  }
}
