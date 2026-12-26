// Websites that float over the bay while you focus. Only the Mac app can show them.
import type { News } from './update.ts'
import { AppWindow, ArrowLeft, ExternalLink, Minus, RotateCw, X } from 'lucide'
import { $, h, svg } from './dom.ts'
import type { Pad } from './store.ts'

export type Desktop = {
  openApps(paths: string[]): Promise<string[]>
  openOutside(url: string): void
  running(on: boolean): void
  onTick(f: () => void): void
  onPopup(f: (url: string) => void): void
  update: { status(): Promise<News | null>; check(): Promise<News | null>; install(): Promise<boolean>; onNews(f: (news: News) => void): void }
}
declare global { interface Window { desktop?: Desktop } }
type WebView = HTMLElement & { goBack(): void; canGoBack(): boolean; reload(): void; getURL(): string; getTitle(): string }

type Float = { el: HTMLElement; name: string; tucked: boolean; x: number; y: number; w: number; h: number }
const open: Float[] = []
let top = 1, changed = () => {}
const layer = () => $('#windows'), quick = () => document.documentElement.classList.contains('calm')
/** Windows fly out of the middle of the bay, and back into it. */
const fromBay = (f: Float) => `translate(${innerWidth / 2 - f.x - f.w / 2}px, ${innerHeight * 0.45 - f.y - f.h / 2}px) scale(.02) rotate(-14deg)`
const fly = (f: Float, out: boolean) => f.el.animate(
  quick() ? [{ opacity: out ? 0 : 1 }, { opacity: out ? 1 : 0 }] : out ? [{ transform: fromBay(f), opacity: 0 }, { opacity: 1, offset: 0.3 }, { transform: 'none', opacity: 1 }] : [{ transform: 'none', opacity: 1 }, { opacity: 1, offset: 0.7 }, { transform: fromBay(f), opacity: 0 }],
  { duration: quick() ? 150 : out ? 620 : 380, easing: out ? 'cubic-bezier(.2,1.35,.4,1)' : 'cubic-bezier(.6,0,.9,.4)', fill: 'backwards' })

export function toUrl(text: string) {
  const t = text.trim()
  if (!t || /\s/.test(t)) return null
  try { const u = new URL(/^https?:\/\//i.test(t) ? t : `https://${t}`); return u.hostname.includes('.') && !u.username ? u.href.replace(/^http:/, 'https:') : null } catch { return null }
}
export function openSite(name: string, url: string, delay = 0) {
  const n = open.length, w = Math.min(760, innerWidth * 0.56), hh = Math.min(560, innerHeight * 0.66)
  const f: Float = { el: h('section', { class: 'float', 'aria-label': name }), name, tucked: false, w, h: hh, x: Math.max(16, innerWidth * 0.06 + ((n * 150) % Math.max(1, innerWidth - w - 60))), y: 132 + ((n * 44) % Math.max(1, innerHeight - hh - 208)) }
  const title = h('span', { class: 'float-title' }, name)
  const view = document.createElement('webview') as WebView
  view.setAttribute('src', url); view.setAttribute('partition', 'persist:windows'); view.setAttribute('allowpopups', '')
  const button = (label: string, i: typeof X, go: () => void) => h('button', { class: 'dot', 'aria-label': label, title: label, onclick: go }, svg(i))
  const place = () => Object.assign(f.el.style, { left: `${f.x}px`, top: `${f.y}px`, width: `${f.w}px`, height: `${f.h}px` })
  const raise = () => { f.el.style.zIndex = String(++top) }
  const bar = h('header', {}, button('Back', ArrowLeft, () => { if (view.canGoBack()) view.goBack() }), button('Reload', RotateCw, () => view.reload()), title,
    button('Open in your browser', ExternalLink, () => window.desktop?.openOutside(view.getURL())), button('Tuck away', Minus, () => tuck(f, true)), button('Close', X, () => close(f)))
  const grip = h('div', { class: 'grip', 'aria-hidden': 'true' }), trouble = h('p', { class: 'trouble', hidden: true }, 'This page could not be opened. Check your connection, then press Reload.')
  const drag = (el: HTMLElement, move: (dx: number, dy: number) => void) => el.addEventListener('pointerdown', (e) => {
    if ((e.target as HTMLElement).closest('button')) return
    e.preventDefault(); raise(); el.setPointerCapture(e.pointerId); layer().classList.add('moving') // stops the page inside from swallowing the drag
    let x = e.clientX, y = e.clientY
    const go = (m: PointerEvent) => { move(m.clientX - x, m.clientY - y); x = m.clientX; y = m.clientY; place() }
    const stop = () => { el.removeEventListener('pointermove', go); layer().classList.remove('moving') }
    el.addEventListener('pointermove', go); el.addEventListener('lostpointercapture', stop, { once: true })
  })
  drag(bar, (dx, dy) => { f.x = Math.min(innerWidth - 90, Math.max(90 - f.w, f.x + dx)); f.y = Math.min(innerHeight - 60, Math.max(6, f.y + dy)) })
  drag(grip, (dx, dy) => { f.w = Math.max(320, f.w + dx); f.h = Math.max(220, f.h + dy) })
  view.addEventListener('page-title-updated', () => { title.textContent = view.getTitle() || name })
  view.addEventListener('did-start-loading', () => { trouble.hidden = true })
  view.addEventListener('did-fail-load', (e) => { const x = e as Event & { errorCode: number; isMainFrame: boolean }; if (x.isMainFrame && x.errorCode !== -3) trouble.hidden = false })
  view.addEventListener('focus', raise)
  // Google refuses sign-ins from windows inside other apps, so say so before anyone types a password
  const google = (u: string) => { try { return new URL(u).hostname === 'accounts.google.com' } catch { return false } }
  const notice = h('div', { class: 'notice', role: 'status', hidden: true }, ...(google(url)
    ? ['Google doesn’t allow signing in here. Close this window and sign in another way, like with your email.']
    : [h('span', {}, 'Google doesn’t allow signing in here. You can use this site in your own browser instead.'), h('button', { class: 'plain', onclick: () => window.desktop?.openOutside(url) }, 'Open in browser')]))
  const look = (e: Event) => { const x = e as Event & { url: string; isMainFrame?: boolean }; if (x.isMainFrame !== false) notice.hidden = !google(x.url) }
  view.addEventListener('did-navigate', look); view.addEventListener('did-navigate-in-page', look)
  f.el.append(bar, notice, view, trouble, grip)
  place(); raise(); layer().append(f.el); open.push(f); changed()
  fly(f, true).effect!.updateTiming({ delay })
}
function tuck(f: Float, away: boolean) {
  if (f.tucked === away) return
  f.tucked = away
  if (away) fly(f, false).finished.then(() => { if (f.tucked) f.el.classList.add('tucked') }, () => {})
  else { f.el.classList.remove('tucked'); f.el.style.zIndex = String(++top); fly(f, true) }
  changed()
}
function close(f: Float) {
  open.splice(open.indexOf(f), 1)
  fly(f, false).finished.finally(() => f.el.remove())
  changed()
}
export async function launch(pad: Pad): Promise<string[]> {
  pad.sites.forEach((s, i) => { if (!open.some((f) => f.name === s.name)) openSite(s.name, s.url, i * 140) })
  return pad.apps.length ? (await window.desktop?.openApps(pad.apps.map((a) => a.path))) ?? [] : []
}
export const tuckAll = (away: boolean) => [...open].forEach((f) => tuck(f, away))
/** The row of tabs for windows that are open or tucked away. */
export function startWindows() {
  const shelf = $('#shelf')
  changed = () => shelf.replaceChildren(...open.map((f) => h('button', { class: 'tab', 'aria-pressed': String(!f.tucked), title: f.tucked ? `Show ${f.name}` : `Tuck ${f.name} away`, onclick: () => tuck(f, !f.tucked) }, svg(AppWindow), f.name)))
  window.desktop?.onPopup((url) => openSite(new URL(url).hostname.replace(/^www\./, ''), url))
}
