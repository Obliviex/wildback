// The clock. Everything is worked out from the time of day, so a hidden window or a sleeping computer never makes it drift.
export type Phase = 'idle' | 'focus' | 'break'
export type TimerState = { phase: Phase; running: boolean; total: number; left: number; endsAt: number; credited: number; task: string }
export const MINUTE = 60_000

export const idle = (): TimerState => ({ phase: 'idle', running: false, total: 0, left: 0, endsAt: 0, credited: 0, task: '' })
export const start = (phase: 'focus' | 'break', minutes: number, now: number, task = ''): TimerState =>
  ({ phase, running: true, total: minutes * MINUTE, left: minutes * MINUTE, endsAt: now + minutes * MINUTE, credited: 0, task })
export const remaining = (t: TimerState, now: number) => (t.running ? Math.min(t.total, Math.max(0, t.endsAt - now)) : t.left)
export const pause = (t: TimerState, now: number): TimerState => (t.running ? { ...t, left: remaining(t, now), running: false } : t)
export const resume = (t: TimerState, now: number): TimerState => (t.running ? t : { ...t, running: true, endsAt: now + t.left })
/** Focus time that has passed but has not been counted yet. */
export function settle(t: TimerState, now: number): { timer: TimerState; earned: number } {
  if (t.phase !== 'focus') return { timer: t, earned: 0 }
  const spent = t.total - remaining(t, now), earned = Math.max(0, spent - t.credited)
  return { timer: { ...t, credited: Math.max(t.credited, spent) }, earned }
}
export const finished = (t: TimerState, now: number) => t.phase !== 'idle' && remaining(t, now) <= 0
export function clock(ms: number) {
  const s = Math.ceil(ms / 1000), h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60)
  return `${h ? `${h}:${String(m).padStart(2, '0')}` : m}:${String(s % 60).padStart(2, '0')}`
}
