// What the app remembers, kept on this Mac only.
import type { Time } from './world/day.ts'
import { plainDecor, type Decor } from './decor.ts'
import type { Deed } from './quests.ts'
import { MINUTE, idle, type TimerState } from './timer.ts'
import type { Entry } from './wildlife.ts'
import type { Planted } from './world/garden.ts'
import type { Species } from './world/creatures.ts'
import { CITIES, PIECES, buildCity, nextPiece } from './world/layout.ts'
/** Raise this when a change to the cities or to where litter lies gives the bits other numbers: what was picked up is then forgotten, but still counted. */
export const LITTER = 2

export type Session = { at: number; task: string; ms: number; done: boolean; pieces: number }
export type Pad = { id: string; name: string; color: string; sites: { name: string; url: string }[]; apps: { name: string; path: string }[] }
export type Data = {
  version: 1
  focus: number; rest: number; task: string; pad: string
  music: number; sounds: boolean; calm: boolean | null; autoBreak: boolean
  /** Pictures a second: 30, 60, 120, or 0 for no limit. */
  speed: number
  /** Film-like light: shine, reflections, beams and glow. */
  fancy: boolean
  /** How far small things are drawn. */
  reach: 'near' | 'usual' | 'far'
  /** Time slows down when a whale leaps close by. */
  moments: boolean
  /** Whether the day goes round, follows the clock, or stays at one time. */
  time: Time
  /** The song that plays, and whether it plays again instead of moving on. */
  song: string; repeat: boolean
  bay: { ms: number; cleared: number[]; at?: { x: number; z: number } }
  /** Cities healed before the one you are in now. */
  planet: { healed: number }
  /** Small litter picked up by hand: how much in all, and which bits in the city you are in. */
  litter: { city: number; ids: number[]; total: number; v: number; /** How many are in your bag right now. */ bag?: number }
  /** The wildlife book. The photos themselves are in album.ts. */
  book: Partial<Record<Species, Entry>>
  /** Seeds in your pocket, and bits of trash that haven't added up to one yet. */
  seeds: number; scraps: number
  /** What you planted in each city, by its number, and how many plants that makes in all. */
  garden: Record<number, Planted[]>; planted: number
  /** A favour you are doing: `from` is what the count stood at when you said yes. `helped` is everybody you have already done one for. */
  errand: { key: string; id: number; i: number; from: number; name: string } | null; helped: string[]
  /** The scroll: things you have done at least once, the quests crossed off so far, and how much trash you brought up from the sea floor. */
  deeds: Partial<Record<Deed, true>>; quests: string[]; sunk: number
  /** Whether you see yourself from behind while you walk. */
  outside: boolean
  /** Your house, how many shells of each kind you have, and which ones you picked up today. */
  home: Decor; shells: number[]; beach: { day: string; ids: number[] }
  /** Animals that came home, and when. Then the last week that got its postcard, and whether one is waiting in the mailbox. */
  came: { name: string; at: number }[]; posted: string; unread: boolean
  /** The last festival: which city and how many pieces it was for, and how much of it is left. */
  party: { key: string; left: number }
  /** The buttons at the top you have clicked at least once. */
  opened: string[]
  days: Record<string, number>
  sessions: Session[]
  pads: Pad[]
  timer: TimerState
  seen: boolean
}
const KEY = 'wildback'
const fresh = (): Data => ({
  version: 1, focus: 25, rest: 5, task: '', pad: '', music: 0.6, sounds: true, calm: null, autoBreak: false, speed: 60, fancy: true, reach: 'usual', moments: true, time: 'day', song: 'marisol', repeat: false, outside: false, came: [], posted: '', unread: false, party: { key: '', left: 0 }, opened: [], home: plainDecor(), shells: [0, 0, 0, 0, 0, 0], beach: { day: '', ids: [] },
  bay: { ms: 0, cleared: [] }, planet: { healed: 0 }, litter: { city: 0, ids: [], total: 0, v: LITTER }, book: {}, seeds: 3, scraps: 0, garden: {}, planted: 0, errand: null, helped: [], deeds: {}, quests: [], sunk: 0, days: {}, sessions: [], timer: idle(), seen: false,
  pads: [
    { id: 'school', name: 'School', color: '#ffc93c', sites: [{ name: 'Google Docs', url: 'https://docs.google.com' }, { name: 'Wikipedia', url: 'https://www.wikipedia.org' }], apps: [] },
    { id: 'editing', name: 'Editing', color: '#ff7e67', sites: [{ name: 'YouTube', url: 'https://www.youtube.com' }], apps: [] },
  ],
})
export function load(): Data {
  try {
    const d = JSON.parse(localStorage.getItem(KEY) ?? '')
    if (d?.version === 1) return { ...fresh(), ...d }
  } catch { /* first run, or unreadable */ }
  return fresh()
}
/** Leaves a healed city for the next one, and lays out its streets. Minutes focused after it healed come along and clear pieces there. */
export function travel(d: Data) {
  if (d.bay.cleared.length < PIECES || d.planet.healed >= CITIES - 1) return false
  buildCity(d.planet.healed + 1)
  const ms = Math.max(0, d.bay.ms - PIECES * MINUTE), cleared: number[] = [], seen = new Set<number>()
  let at = { x: 6, z: 4 }
  for (let i = Math.min(PIECES, Math.floor(ms / MINUTE)); i > 0; i--) { const j = nextPiece(seen, at)!; seen.add(j.id); cleared.push(j.id); at = { x: j.x, z: j.z } }
  d.planet.healed++
  d.bay = { ms, cleared, at }
  return true
}
export const save = (d: Data) => { try { localStorage.setItem(KEY, JSON.stringify(d)) } catch { /* storage is full or off; keep going */ } }

export const dayKey = (t: number) => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` }
const shift = (t: number, n: number) => { const d = new Date(t); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() + n); return d.getTime() }
/** Days in a row with at least a minute of focus. Today only counts once you have started. */
export function streak(days: Record<string, number>, now: number) {
  const on = (n: number) => (days[dayKey(shift(now, n))] ?? 0) >= 60_000
  let n = 0
  for (let i = on(0) ? 0 : -1; on(i); i--) n++
  return n
}
export const lastWeek = (days: Record<string, number>, now: number) => Array.from({ length: 7 }, (_, i) => { const t = shift(now, i - 6); return { t, ms: days[dayKey(t)] ?? 0 } })
/** All the time you ever focused. */
export const focusedInAll = (days: Record<string, number>) => Object.values(days).reduce((a, b) => a + b, 0)
/** This many bits of trash make one seed. */
export const PER_SEED = 5
/** Trades a bag of trash for seeds. What doesn't add up to a whole one is kept for next time. */
export function trade(d: Pick<Data, 'seeds' | 'scraps'>, bits: number) {
  const all = d.scraps + bits, got = Math.floor(all / PER_SEED)
  d.scraps = all % PER_SEED; d.seeds += got
  return got
}
