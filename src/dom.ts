import { createElement as icon, type IconNode } from 'lucide'
type Child = Node | string | null | undefined | false
type Props = Record<string, unknown>
/** Makes an element. Keys starting with "on" are listeners; the rest are attributes. */
export function h<K extends keyof HTMLElementTagNameMap>(tag: K, props: Props = {}, ...kids: Child[]): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag)
  for (const [k, v] of Object.entries(props)) {
    if (v === undefined || v === null || v === false) continue
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v as EventListener)
    else if (k === 'style') el.setAttribute('style', String(v))
    else el.setAttribute(k, v === true ? '' : String(v))
  }
  el.append(...kids.filter((c): c is Node | string => !!c))
  return el
}
export const svg = (i: IconNode) => { const s = icon(i); s.setAttribute('aria-hidden', 'true'); return s }
export const $ = <T extends HTMLElement = HTMLElement>(q: string) => document.querySelector<T>(q)!
export const plural = (n: number, one: string, many = one + 's') => `${n} ${n === 1 ? one : many}`
export function duration(ms: number) {
  const m = Math.floor(ms / 60_000), hr = Math.floor(m / 60)
  return hr ? `${hr}h${m % 60 ? ` ${m % 60}m` : ''}` : `${m}m`
}
