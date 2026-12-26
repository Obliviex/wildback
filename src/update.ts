// New versions arrive by themselves; this only says so and offers to switch right away.
import { RefreshCw } from 'lucide'
import { $, h, svg } from './dom.ts'
export type News = { state: 'none' | 'loading' | 'ready' | 'error'; current: string; version: string | null; manual: boolean }

export function makeUpdates(o: { toast(words: string): void; click(): void; before(): void }) {
  const desk = window.desktop?.update
  let news: News | null = null, busy = false, row: HTMLElement | null = null
  const button = h('button', { class: 'plain fresh', hidden: true, onclick: () => void go() }, svg(RefreshCw), h('span'))
  async function go() {
    if (!desk || busy) return
    busy = true; o.click(); o.before(); draw()
    if (!(await desk.install())) { o.toast('The update could not be put in. Wildback will try again later.'); busy = false; draw() }
  }
  function words() {
    if (!news) return 'Looking for a newer version…'
    if (news.state === 'loading') return `Version ${news.version} is on its way`
    if (news.state === 'ready') return `Version ${news.version} is ready`
    return news.state === 'error' ? 'Could not look for updates just now' : 'You have the newest version'
  }
  function draw() {
    const ready = news?.state === 'ready'
    button.hidden = !ready
    button.querySelector('span')!.textContent = busy ? 'Updating…' : news?.manual ? `Get version ${news.version}` : 'Restart to update'
    if (row?.isConnected) row.replaceChildren(...inside())
  }
  const inside = () => [h('span', {}, `Wildback ${news?.current ?? ''}`, h('small', { 'aria-live': 'polite' }, words())),
    news?.state === 'ready' ? h('button', { class: 'plain', onclick: () => void go() }, news.manual ? 'Get it' : 'Restart to update')
    : h('button', { class: 'plain', disabled: news?.state === 'loading', onclick: async () => { o.click(); news = news && { ...news, state: 'none' }; news = await desk!.check(); draw() } }, 'Check now')]
  if (desk) {
    $('#top .tools').before(button)
    const hear = (n: News | null) => { if (n) { news = n; draw() } }
    desk.onNews(hear); void desk.status().then(hear)
  }
  return {
    /** The line in Settings. */
    row: () => { if (!desk) return null; row = h('div', { class: 'row' }, ...inside()); return row },
  }
}
