// Original music, played live by the app rather than from a recording. It starts sparse and dusty,
// and more of the band joins in as the bay heals. Everything here is made from scratch in Web Audio.
import { FIESTA, barsOf, degree, FIRST, partOf, settle, SONGS, voicing, type Song, type Voice } from './songs.ts'
export type Mood = 'idle' | 'focus' | 'paused' | 'break' | 'film'
const hz = (m: number) => 440 * 2 ** ((m - 69) / 12)

const CHORDS: Record<string, number[]> = {
  D: [50, 57, 62, 66, 69], Bm: [47, 54, 59, 62, 66], G: [43, 50, 59, 62, 67], A: [45, 52, 57, 61, 64], Em: [40, 52, 55, 59, 64], Fsm: [42, 54, 57, 61, 66], Asus: [45, 52, 57, 62, 64], Gmaj: [43, 50, 59, 62, 66],
}
const SONG = [
  ['D', 'Fsm', 'G', 'Asus', 'D', 'Bm', 'Gmaj', 'A'],
  ['D', 'Fsm', 'G', 'Asus', 'Bm', 'Em', 'Asus', 'D'],
  ['G', 'A', 'Fsm', 'Bm', 'G', 'Em', 'Asus', 'A'],
  ['Bm', 'Gmaj', 'D', 'A', 'G', 'Em', 'Asus', 'D'],
]
const SCALE = [62, 64, 66, 69, 71, 74, 76, 78, 81, 83, 86]
const PICKS = [[0, 2, 3, 4, 1, 3, 2, 4], [0, 3, 2, 4, 1, 2, 4, 3], [0, 2, 4, 3, 1, 4, 3, 2]]
const BEAT = 60 / 82

const plucks = new WeakMap<BaseAudioContext, Map<number, AudioBuffer>>()
/** A plucked nylon string: a short burst of noise going round a loop that softens it each time. */
function pluck(ctx: BaseAudioContext, midi: number) {
  let bank = plucks.get(ctx)
  if (!bank) plucks.set(ctx, (bank = new Map()))
  const had = bank.get(midi)
  if (had) return had
  const sr = ctx.sampleRate, n = Math.floor(sr * 2.4), out = ctx.createBuffer(1, n, sr), d = out.getChannelData(0), period = sr / hz(midi), len = Math.floor(period - 0.5), frac = period - 0.5 - len, line = new Float32Array(len + 1)
  let soft = 0
  for (let i = 0; i <= len; i++) { soft += ((Math.random() * 2 - 1) - soft) * 0.42; line[i] = soft }
  const keep = 0.9965 - Math.max(0, midi - 60) * 0.00012
  let p = 0, last = 0
  for (let i = 0; i < n; i++) {
    const a = line[p], b = line[(p + 1) % (len + 1)], v = a + (b - a) * frac, y = (v + last) * 0.5 * keep
    last = v
    d[i] = v * Math.min(1, i / 40) * Math.min(1, (n - i) / 4000)
    line[p] = y
    p = (p + 1) % (len + 1)
  }
  let peak = 0
  for (const v of d) peak = Math.max(peak, Math.abs(v))
  for (let i = 0; i < n; i++) d[i] /= peak || 1
  bank.set(midi, out)
  return out
}
let hiss: AudioBuffer | undefined
function noise(ctx: BaseAudioContext) {
  if (hiss?.sampleRate === ctx.sampleRate) return hiss
  hiss = ctx.createBuffer(1, ctx.sampleRate * 4, ctx.sampleRate)
  const d = hiss.getChannelData(0)
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1
  return hiss
}

export type Desk = { ctx: BaseAudioContext; dry: AudioNode; wet: AudioNode }
export function makeDesk(ctx: BaseAudioContext, out: AudioNode): Desk {
  const room = ctx.createConvolver(), n = Math.floor(ctx.sampleRate * 2.6), ir = ctx.createBuffer(2, n, ctx.sampleRate)
  for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); let s = 0; for (let i = 0; i < n; i++) { const t = i / n; s += ((Math.random() * 2 - 1) - s) * (0.7 - t * 0.55); d[i] = s * (1 - t) ** 3.2 } }
  room.buffer = ir
  const wet = ctx.createGain()
  wet.gain.value = 0.5
  wet.connect(room).connect(out)
  return { ctx, dry: out, wet }
}
function send(k: Desk, node: AudioNode, wet: number, pan = 0) {
  const p = k.ctx.createStereoPanner(), g = k.ctx.createGain()
  p.pan.value = pan; g.gain.value = wet
  node.connect(p); p.connect(k.dry); p.connect(g).connect(k.wet)
}
function guitar(k: Desk, t: number, midi: number, vol: number, pan = -0.18) {
  const s = k.ctx.createBufferSource(), g = k.ctx.createGain(), f = k.ctx.createBiquadFilter()
  s.buffer = pluck(k.ctx, midi); f.type = 'lowpass'; f.frequency.value = 1500 + vol * 5000; g.gain.value = vol
  s.connect(f).connect(g); send(k, g, 0.4, pan); s.start(t)
}
function tone(k: Desk, t: number, freq: number, type: OscillatorType, vol: number, attack: number, hold: number, release: number, wet = 0.4, pan = 0, slide = 0) {
  const o = k.ctx.createOscillator(), g = k.ctx.createGain()
  o.type = type; o.frequency.setValueAtTime(freq, t)
  if (slide) o.frequency.exponentialRampToValueAtTime(freq * slide, t + attack + hold + release * 0.6)
  g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + attack); g.gain.setValueAtTime(vol, t + attack + hold); g.gain.exponentialRampToValueAtTime(0.0001, t + attack + hold + release)
  o.connect(g); send(k, g, wet, pan); o.start(t); o.stop(t + attack + hold + release + 0.05)
  return o
}
export function marimba(k: Desk, t: number, midi: number, vol: number, pan = 0.25) {
  tone(k, t, hz(midi), 'sine', vol, 0.004, 0, 0.9, 0.5, pan)
  tone(k, t, hz(midi) * 3.98, 'sine', vol * 0.22, 0.002, 0, 0.16, 0.3, pan)
}
function flute(k: Desk, t: number, midi: number, len: number, vol: number) {
  const o = tone(k, t, hz(midi), 'triangle', vol, 0.07, Math.max(0, len - 0.15), 0.3, 0.9, 0.12), l = k.ctx.createOscillator(), d = k.ctx.createGain()
  l.frequency.value = 5; d.gain.setValueAtTime(0, t); d.gain.linearRampToValueAtTime(hz(midi) * 0.006, t + 0.35)
  l.connect(d).connect(o.frequency); l.start(t); l.stop(t + len + 0.4)
}
function shaker(k: Desk, t: number, vol: number) {
  const s = k.ctx.createBufferSource(), f = k.ctx.createBiquadFilter(), g = k.ctx.createGain()
  s.buffer = noise(k.ctx); f.type = 'highpass'; f.frequency.value = 6500
  g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.09)
  s.connect(f).connect(g); send(k, g, 0.15, 0.35); s.start(t, Math.random() * 3, 0.12)
}

const waves = new WeakMap<BaseAudioContext, PeriodicWave>()
function piano(k: Desk, t: number, midi: number, vol: number, pan = 0) {
  let wave = waves.get(k.ctx)
  if (!wave) waves.set(k.ctx, (wave = k.ctx.createPeriodicWave(new Float32Array(9), new Float32Array([0, 1, 0.42, 0.2, 0.13, 0.06, 0.04, 0.02, 0.015]))))
  const f = k.ctx.createBiquadFilter(), g = k.ctx.createGain(), long = 3.4 - (midi - 48) * 0.035
  f.type = 'lowpass'; f.frequency.setValueAtTime(900 + vol * 14000, t); f.frequency.exponentialRampToValueAtTime(500 + hz(midi), t + 0.9)
  g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + 0.006); g.gain.exponentialRampToValueAtTime(vol * 0.35, t + 0.5); g.gain.exponentialRampToValueAtTime(0.0001, t + long)
  for (const cents of [-2.5, 2.5]) { const o = k.ctx.createOscillator(); o.setPeriodicWave(wave); o.frequency.value = hz(midi) * 2 ** (cents / 1200); o.connect(f); o.start(t); o.stop(t + long + 0.05) }
  f.connect(g); send(k, g, 0.5, pan + (midi - 64) / 60)
}
/** Pairs of thin steel strings; a long note is picked over and over to keep it ringing. */
function mandolin(k: Desk, t: number, midi: number, len: number, vol: number, pan: number) {
  const f = k.ctx.createBiquadFilter(), low = k.ctx.createBiquadFilter(), picks = len > 0.8 ? Math.min(28, Math.round((len - 0.1) / 0.078)) : 1
  f.type = 'peaking'; f.frequency.value = 2600; f.gain.value = 9; f.Q.value = 0.7; low.type = 'highpass'; low.frequency.value = 220
  f.connect(low); send(k, low, 0.55, pan)
  for (let i = 0; i < picks; i++) for (const cents of [-4, 5]) {
    const s = k.ctx.createBufferSource(), g = k.ctx.createGain(), at = t + i * 0.078 + (cents > 0 ? 0.007 : 0) + (i ? Math.random() * 0.008 : 0), end = i === picks - 1 ? 1.3 : 0.17
    const swell = i ? 0.42 + 0.22 * Math.sin((i / picks) * Math.PI) : 0.8
    s.buffer = pluck(k.ctx, midi); s.playbackRate.value = 2 ** (cents / 1200); g.gain.setValueAtTime(vol * swell, at); g.gain.exponentialRampToValueAtTime(0.0005, at + end)
    s.connect(g).connect(f); s.start(at, 0, end + 0.05)
  }
}
const reeds = new WeakMap<BaseAudioContext, PeriodicWave>()
/** Three reeds a hair out of tune with each other, and a push of the bellows. */
function accordion(k: Desk, t: number, midi: number, len: number, vol: number, pan: number) {
  let wave = reeds.get(k.ctx)
  if (!wave) reeds.set(k.ctx, (wave = k.ctx.createPeriodicWave(new Float32Array(10), new Float32Array([0, 1, 0.55, 0.5, 0.26, 0.24, 0.12, 0.1, 0.05, 0.04]))))
  const g = k.ctx.createGain(), f = k.ctx.createBiquadFilter(), hold = Math.max(0.16, len * 0.92)
  f.type = 'lowpass'; f.frequency.value = 2600
  g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol * 0.8, t + 0.05); g.gain.linearRampToValueAtTime(vol, t + hold * 0.6); g.gain.linearRampToValueAtTime(vol * 0.7, t + hold); g.gain.exponentialRampToValueAtTime(0.0001, t + hold + 0.16)
  for (const cents of [-9, 0, 10]) { const o = k.ctx.createOscillator(); o.setPeriodicWave(wave); o.frequency.value = hz(midi) * 2 ** (cents / 1200); o.connect(f); o.start(t); o.stop(t + hold + 0.2) }
  f.connect(g); send(k, g, 0.5, pan)
}
function thump(k: Desk, t: number, vol: number) { tone(k, t, 120, 'sine', vol, 0.004, 0.02, 0.22, 0.04, 0, 0.38) }
function brush(k: Desk, t: number, vol: number) {
  const s = k.ctx.createBufferSource(), f = k.ctx.createBiquadFilter(), g = k.ctx.createGain()
  s.buffer = noise(k.ctx); f.type = 'bandpass'; f.frequency.value = 2400; f.Q.value = 0.6
  g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.2)
  s.connect(f).connect(g); send(k, g, 0.35, -0.1); s.start(t, Math.random() * 3, 0.24)
}
/** One note on any of the band's instruments, at about the same loudness on each. */
function sing(k: Desk, voice: Voice, t: number, midi: number, len: number, vol: number, pan = 0) {
  if (voice === 'guitar') guitar(k, t, midi, vol * 1.5, pan)
  else if (voice === 'harp') { guitar(k, t, midi, vol * 1.1, pan); tone(k, t, hz(midi), 'sine', vol * 0.4, 0.005, 0, 1.6, 0.8, pan) }
  else if (voice === 'piano') piano(k, t, midi, vol, pan)
  else if (voice === 'keys') { tone(k, t, hz(midi), 'sine', vol * 0.9, 0.006, 0.02, 1.9, 0.45, pan); tone(k, t, hz(midi) * 2, 'sine', vol * 0.16, 0.006, 0, 1, 0.4, -pan); tone(k, t, hz(midi) * 7, 'sine', vol * 0.05, 0.002, 0, 0.18, 0.4, pan) }
  else if (voice === 'marimba') marimba(k, t, midi, vol, pan)
  else if (voice === 'kalimba') { tone(k, t, hz(midi), 'sine', vol, 0.003, 0, 1.1, 0.5, pan); tone(k, t, hz(midi) * 5.4, 'sine', vol * 0.12, 0.001, 0, 0.1, 0.3, pan) }
  else if (voice === 'box') { tone(k, t, hz(midi + 12), 'sine', vol * 0.7, 0.002, 0, 1.9, 1, pan); tone(k, t, hz(midi + 12) * 3.01, 'sine', vol * 0.14, 0.001, 0, 0.5, 0.8, pan) }
  else if (voice === 'mandolin') mandolin(k, t, midi, len, vol * 1.2, pan)
  else if (voice === 'accordion') accordion(k, t, midi, Math.min(len, 3.2), vol * 0.22, pan)
  else if (voice === 'flute') flute(k, t, midi, Math.min(len, 3.2), vol * 0.5)
  else for (const cents of [-7, 6]) tone(k, t, hz(midi) * 2 ** (cents / 1200), 'triangle', vol * 0.36, 0.22, Math.max(0.1, len - 0.3), 0.9, 0.9, pan + cents / 40)
}
const score = new Map<string, string[][]>()
/** The tokens of a line of music, bar by bar. */
const read = (line: string) => { let r = score.get(line); if (!r) score.set(line, (r = line.split('|').map((b) => b.trim().split(/\s+/)))); return r }

export const barTime = (s: Song) => (60 / s.bpm) * s.beats
/** Plays one bar of any song. */
export function playSong(k: Desk, s: Song, bar: number, t: number, heal: number, mood: Mood) {
  if (s.id === FIRST) return playBar(k, bar, t, heal, mood)
  const step = 30 / s.bpm, quiet = mood === 'focus' || mood === 'paused', steps = s.beats * 2, part = partOf(s, bar), b = part === 'B' || part === 'o' ? 1 : 0, last = bar === barsOf(s) - 1
  const at = (i: number) => t + i * step + (i % 2 ? step * s.swing : 0) + Math.random() * 0.01, human = () => 0.88 + Math.random() * 0.24
  const names = s.chords[b].split(' '), notes = voicing(last ? s.chords[1].split(' ').at(-2)! : names[bar % 8]), opening = bar < 4
  const home = last ? voicing(names[0]) : notes
  for (const [i, n] of home.slice(1, 5).entries()) for (const cents of [-5, 6]) tone(k, t, hz(n) * 2 ** (cents / 1200), 'triangle', 0.011 * s.pad, Math.min(1.1, step * 2), step * (steps - 3), 1.9, 0.8, (i - 1.5) * 0.4)
  if (last) { home.forEach((n, i) => sing(k, s.comp, t + i * 0.09, n, 4, 0.13)); sing(k, s.lead, t + 0.55, degree(s, s.mode.length), 4, 0.12, 0.2); return step * steps }
  if (!opening || bar % 2 === 0) tone(k, t, hz(notes[0]), 'sine', 0.12 * s.bass, 0.02, step * 1.4, 1, 0.08)
  if (!opening && s.beats === 4) tone(k, at(4), hz(notes[0] + (bar % 4 === 3 ? 7 : 0)), 'sine', 0.075 * s.bass, 0.02, step, 0.8, 0.08)
  s.pattern.split(' ').forEach((token, i) => { if (token !== '.') [...token].forEach((n, j) => sing(k, s.comp, at(i) + j * 0.012, notes[Number(n)], step * 2, (i === 0 ? 0.12 : 0.08) / Math.sqrt(token.length) * human(), -0.2 + Number(n) * 0.08)) })
  if (part === 'A' || part === 'B') {
    const line = read(s.tunes[b])[bar % 8], n = Math.floor(bar / 8), lead = n > 3 && n % 2 ? s.second : s.lead
    line.forEach((token, i) => {
      if (token === '.') return
      const next = line.findIndex((x, j) => j > i && x !== '.'), long = (next < 0 ? steps : next) - i, strong = i % (s.beats === 3 ? 6 : 4) === 0
      const note = settle(degree(s, Number(token)), notes, strong, long)
      sing(k, lead, at(i), note, long * step, 0.15 * (quiet ? 0.62 : 1) * human(), 0.18)
    })
  }
  if (!opening) {
    const hit = (line: string | undefined, f: (i: number) => void) => line?.split(' ').forEach((x, i) => { if (x === 'x') f(i) })
    hit(s.kick, (i) => thump(k, at(i), quiet ? 0.13 : 0.19)); hit(s.brush, (i) => brush(k, at(i), (quiet ? 0.03 : 0.05) * human())); hit(s.shake, (i) => shaker(k, at(i), (i % 2 ? 0.012 : 0.02) * (quiet ? 0.7 : 1)))
  }
  return step * steps
}

/** Writes and plays one bar. `heal` runs from 0 to 1. Returns how long the bar lasts. */
export function playBar(k: Desk, bar: number, t: number, heal: number, mood: Mood) {
  const verse = Math.floor(bar / 8), name = SONG[verse % SONG.length][bar % 8], notes = CHORDS[name], quiet = mood === 'focus' || mood === 'paused', step = BEAT / 2
  const lively = quiet ? 0.55 : 1, at = (i: number) => t + i * step + (i % 2 ? step * 0.12 : 0) + Math.random() * 0.012
  // warm chords underneath
  for (const [i, n] of notes.slice(1, 4).entries()) for (const cents of [-5, 6]) tone(k, t, hz(n) * 2 ** (cents / 1200), 'triangle', 0.013 + heal * 0.006, 1.1, BEAT * 1.6, 2, 0.8, (i - 1) * 0.5)
  tone(k, t, hz(notes[0]), 'sine', 0.13, 0.03, BEAT * 0.7, 1.1, 0.1)
  if (bar % 2 || !quiet) tone(k, t + BEAT * 2, hz(notes[bar % 4 === 3 ? 1 : 0]), 'sine', 0.085, 0.03, BEAT * 0.5, 0.9, 0.1)
  // guitar, picked one string at a time; missing notes fill in as the bay heals
  const pattern = PICKS[verse % PICKS.length], full = 0.45 + heal * 0.55
  pattern.forEach((string, i) => {
    if (i && (i * 0.37 + bar * 0.23) % 1 > full * (quiet ? 0.82 : 1)) return
    guitar(k, at(i), notes[string], (i === 0 ? 0.3 : i === 4 ? 0.25 : 0.17) * (0.85 + Math.random() * 0.25))
  })
  // a tune that answers itself: the shape from bars 1-2 comes back in 5-6
  if (heal > 0.12 && (!quiet || verse % 2 === 1 || heal > 0.7)) {
    const phrase = (bar % 8) % 4, seed = verse * 13 + phrase * 5, shape = [[0, 2, 3], [0, 3, 6], [1, 2, 4, 6], [0]][(phrase + verse) % 4]
    shape.forEach((beat, i) => {
      const around = 4 + Math.round(2.6 * Math.sin(seed * 1.7 + i * 1.9 + (bar % 8 > 3 ? 0.5 : 0)))
      let n = SCALE[Math.max(0, Math.min(SCALE.length - 1, around + 1))]
      if (beat % 4 === 0) n = notes.map((c) => [c, c + 12, c + 24]).flat().filter((c) => c > 65 && c < 84).sort((a, b) => Math.abs(a - n) - Math.abs(b - n))[0] ?? n
      if (heal > 0.62 && verse % 2 === 0) flute(k, at(beat), n + (n < 72 ? 12 : 0), ((shape[i + 1] ?? 8) - beat) * step * 0.85, 0.05 * lively)
      else marimba(k, at(beat), n, 0.13 * lively)
    })
  }
  if (heal > 0.35 && !quiet) for (let i = 0; i < 8; i++) shaker(k, at(i), i % 2 ? 0.022 : 0.04)
  return BEAT * 4
}

export function makeSound() {
  let ctx: AudioContext | undefined, desk!: Desk, sfx!: Desk, tuneGain!: GainNode, muffle!: BiquadFilterNode, sfxGain!: GainNode, dull!: BiquadFilterNode, drag = 0, sea!: GainNode, seaTone!: BiquadFilterNode
  let deepDown = false, volume = 0.6, sounds = true, mood: Mood = 'idle', heal = 0, bar = 0, next = 0, song = SONGS[0], before = SONGS[0].id, repeat = false, told: (s: Song) => void = () => {}, room!: Desk, bus: GainNode[] = [], away = false, nextBird = 0, lastPop = 0
  /** The recording that is loaded, and the one that is playing and when it ends. */
  let reel: { id: string; sound?: AudioBuffer; bad?: boolean } | undefined, tape: { src: AudioBufferSourceNode; ends: number } | undefined
  function thread(s: Song) {
    if (reel?.id === s.id) return reel
    const r: NonNullable<typeof reel> = (reel = { id: s.id })
    void fetch(s.file!).then((a) => a.arrayBuffer()).then((b) => ctx!.decodeAudioData(b)).then((b) => { r.sound = b }, () => { r.bad = true })
    return r
  }
  const level = () => (away && (mood === 'idle' || mood === 'paused') || mood === 'film' ? 0 : volume * volume * (mood === 'focus' ? 0.75 : 1))
  const glide = (p: AudioParam, v: number, time = 0.8) => { p.cancelScheduledValues(ctx!.currentTime); p.setTargetAtTime(v, ctx!.currentTime, time / 3) }
  function mixdown() {
    if (!ctx) return
    glide(tuneGain.gain, level(), 1.4)
    glide(muffle.frequency, deepDown ? 620 : mood === 'paused' ? 420 : (song.file ? 18000 : 3200 + heal * 14000) * (1 - 0.95 * drag) + 0, drag ? 0.25 : 1) // a recording is never dulled by the state of the bay
    glide(sfxGain.gain, sounds ? 0.8 : 0, 0.1)
    glide(sea.gain, sounds && !(away && mood !== 'focus' && mood !== 'break') ? (deepDown ? 0.16 : 0.05 + heal * 0.05) : 0, deepDown ? 0.4 : 2)
    glide(seaTone.frequency, deepDown ? 170 : 260 + heal * 700, deepDown ? 0.4 : 2)
    if (level() === 0 && (!sounds || away)) { if (mood !== 'focus' && mood !== 'break') setTimeout(() => { if (level() === 0 && ctx && away) void ctx.suspend() }, 3000) } else if (ctx.state === 'suspended') void ctx.resume()
  }
  function wake() {
    if (ctx) { if (ctx.state === 'suspended') void ctx.resume(); return }
    ctx = new AudioContext()
    const limit = ctx.createDynamicsCompressor()
    limit.threshold.value = -10; limit.ratio.value = 6
    limit.connect(ctx.destination)
    tuneGain = ctx.createGain(); tuneGain.gain.value = 0; muffle = ctx.createBiquadFilter(); muffle.type = 'lowpass'; muffle.connect(tuneGain).connect(limit)
    sfxGain = ctx.createGain(); dull = ctx.createBiquadFilter(); dull.type = 'lowpass'; dull.frequency.value = 20000; sfxGain.connect(dull).connect(limit)
    room = makeDesk(ctx, muffle); stage(); sfx = makeDesk(ctx, sfxGain)
    // waves on the beach
    const s = ctx.createBufferSource(), lfo = ctx.createOscillator(), depth = ctx.createGain(), swell = ctx.createGain()
    s.buffer = noise(ctx); s.loop = true
    seaTone = ctx.createBiquadFilter(); seaTone.type = 'lowpass'; sea = ctx.createGain(); sea.gain.value = 0
    swell.gain.value = 0.55; lfo.frequency.value = 0.11; depth.gain.value = 0.42
    lfo.connect(depth).connect(swell.gain); s.connect(seaTone).connect(swell).connect(sea).connect(limit)
    s.start(); lfo.start()
    next = ctx.currentTime + 0.4
    mixdown()
    setInterval(conduct, 400)
  }
  /** Each song plays into a bus of its own, so that it can be faded out when you pick another. */
  function stage() {
    const old = bus
    old.forEach((g) => glide(g.gain, 0, 0.5)); setTimeout(() => old.forEach((g) => g.disconnect()), 2500)
    const dry = ctx!.createGain(), wet = ctx!.createGain()
    dry.gain.value = wet.gain.value = song.gain
    dry.connect(room.dry); wet.connect(room.wet)
    bus = [dry, wet]; desk = { ctx: ctx!, dry, wet }
  }
  function choose(id: string, now = true) {
    const s = id === FIESTA.id ? FIESTA : SONGS.find((o) => o.id === id)
    if (!s) return
    if (tape && now) { const { src } = tape; tape = undefined; setTimeout(() => src.stop(), 2500) }
    song = s; bar = 0
    if (!s.file) reel = undefined
    if (ctx) { if (now) { stage(); next = ctx.currentTime + 0.45 } else { const g = ctx.createGain(), w = ctx.createGain(); g.gain.value = w.gain.value = s.gain; g.connect(room.dry); w.connect(room.wet); const old = bus; setTimeout(() => old.forEach((o) => o.disconnect()), 12000); bus = [g, w]; desk = { ctx, dry: g, wet: w } } }
    if (ctx) mixdown()
    if (s !== FIESTA) told(s)
  }
  const after = (by: number) => SONGS[(SONGS.indexOf(song) + by + SONGS.length) % SONGS.length].id
  function conduct() {
    if (!ctx || ctx.state !== 'running') return
    if (tape && tape.ends < ctx.currentTime + 2.6) { next = tape.ends + 3.5; tape = undefined; choose(repeat ? song.id : after(1), false) }
    if (next < ctx.currentTime) next = ctx.currentTime + 0.15 // woke from sleep
    while (!tape && next < ctx.currentTime + 2.6) { // far enough ahead to survive a hidden window's slow timers
      if (song.file) {
        if (level() === 0) { next += 1; continue }
        const { sound: b, bad } = thread(song)
        if (bad) { choose(after(1), false); continue }
        if (!b) break // still loading
        const src = ctx.createBufferSource()
        src.buffer = b; src.connect(desk.dry); src.start(next); tape = { src, ends: next + b.duration }; break
      }
      if (level() > 0) { playSong(desk, song, bar, next, heal, mood); bar++ }
      next += barTime(song)
      if (bar >= barsOf(song)) { next += 3.5; choose(song === FIESTA ? FIESTA.id : repeat ? song.id : after(1), false) } // a breath between songs
    }
    if (sounds && !away && heal > 0.2 && ctx.currentTime > nextBird) {
      nextBird = ctx.currentTime + 4 + Math.random() * (mood === 'focus' ? 26 : 9)
      bird(0.018)
    }
  }
  function bird(vol: number) {
    const base = 2300 + Math.random() * 1500, n = 2 + Math.floor(Math.random() * 4), pan = Math.random() * 1.6 - 0.8, t = ctx!.currentTime + 0.05
    for (let i = 0; i < n; i++) tone(sfx, t + i * 0.13, base * (1 + (i % 2) * 0.17), 'sine', vol, 0.015, 0.01, 0.09, 1, pan, i % 2 ? 0.8 : 1.3)
  }
  // the film's sound: a low, uneasy drone and a dry wind
  let dread: GainNode | undefined
  function drone(on: boolean) {
    if (!ctx) return
    if (!on) { if (dread) { const d = dread; dread = undefined; glide(d.gain, 0, 1.6); setTimeout(() => d.disconnect(), 4000) } return }
    if (dread || (!sounds && !volume)) return
    dread = ctx.createGain(); dread.gain.value = 0
    const f = ctx.createBiquadFilter(), wind = ctx.createBufferSource(), wf = ctx.createBiquadFilter(), wg = ctx.createGain(), slow = ctx.createOscillator(), sweep = ctx.createGain()
    f.type = 'lowpass'; f.frequency.value = 340
    for (const n of [38, 38.12, 45, 50.08, 53]) { const o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'sawtooth'; o.frequency.value = hz(n); g.gain.value = 0.075; o.connect(g).connect(f); o.start(); o.stop(ctx.currentTime + 120) }
    wind.buffer = noise(ctx); wind.loop = true; wf.type = 'bandpass'; wf.frequency.value = 480; wf.Q.value = 1.4; wg.gain.value = 0.32
    slow.frequency.value = 0.13; sweep.gain.value = 230; slow.connect(sweep).connect(wf.frequency); slow.start(); slow.stop(ctx.currentTime + 120)
    wind.connect(wf).connect(wg).connect(dread); wind.start(); wind.stop(ctx.currentTime + 120)
    f.connect(dread); dread.connect(ctx.destination)
    glide(dread.gain, 0.5, 5)
  }
  const play = (f: (t: number) => void) => { if (sounds && ctx?.state === 'running') f(ctx.currentTime + 0.01) }
  return {
    wake, drone,
    /** Festival music for as long as it lasts, then back to the song from before. */
    party(on: boolean) { if (on) { if (song !== FIESTA) { before = song.id; choose(FIESTA.id) } } else if (song === FIESTA) choose(before) },
    /** A rocket bursts, this far away. */
    bang: (far: number) => play((t) => { const v = 0.16 * Math.min(1, 34 / far), late = t + Math.min(0.5, far / 340); tone(sfx, late, 88, 'sine', v, 0.004, 0.02, 0.5, 0.8, 0, 0.45); for (let i = 0; i < 5; i++) tone(sfx, late + 0.12 + Math.random() * 0.7, 1900 + Math.random() * 1500, 'triangle', v * 0.035, 0.002, 0, 0.04, 0.6, Math.random() * 1.4 - 0.7) }),
    /** Picks a song by its id and starts it from the top. */
    choose: (id: string) => choose(id), skip: (by: number) => choose(after(by)),
    get song() { return song }, set repeat(v: boolean) { repeat = v }, set onSong(f: (s: Song) => void) { told = f },
    boom: () => play((t) => { tone(sfx, t, 72, 'sine', 0.42, 0.01, 0.05, 1.8, 0.7, 0, 0.55) }),
    set(o: { volume?: number; sounds?: boolean; mood?: Mood; heal?: number; away?: boolean }) {
      volume = o.volume ?? volume; sounds = o.sounds ?? sounds; mood = o.mood ?? mood; heal = o.heal ?? heal; away = o.away ?? away
      mixdown()
    },
    pop: (count: number) => play((t) => { if (t - lastPop < 0.05) return; lastPop = t; const n = SCALE[4 + (count % 5)]; marimba(sfx, t, n, 0.16, 0); marimba(sfx, t + 0.09, n + 12, 0.07, 0.2); tone(sfx, t, 210, 'sine', 0.13, 0.004, 0, 0.12, 0.1, 0, 2.6) }),
    grow: () => play((t) => [62, 66, 69, 74].forEach((n, i) => marimba(sfx, t + i * 0.1, n + 12, 0.1))),
    home: () => play((t) => { [69, 74, 78, 81].forEach((n, i) => marimba(sfx, t + i * 0.12, n, 0.14)); setTimeout(() => ctx && bird(0.05), 500) }),
    start: () => play((t) => { [50, 57, 62, 66, 69, 74].forEach((n, i) => guitar(sfx, t + i * 0.045, n, 0.34, 0)); tone(sfx, t, 90, 'sine', 0.3, 0.01, 0, 0.5, 0.2, 0, 0.5); marimba(sfx, t + 0.3, 86, 0.1) }),
    pause: () => play((t) => { marimba(sfx, t, 69, 0.16); marimba(sfx, t + 0.12, 62, 0.16) }),
    resume: () => play((t) => { marimba(sfx, t, 62, 0.16); marimba(sfx, t + 0.12, 69, 0.16) }),
    finish: () => play((t) => {
      ;[[62, 66, 69], [67, 71, 74], [69, 73, 76], [74, 78, 81, 86]].forEach((c, i) => c.forEach((n, j) => { const at = t + [0, 0.3, 0.6, 0.95][i] + j * 0.02; marimba(sfx, at, n, 0.17); guitar(sfx, at, n - 12, 0.26, 0) }))
      tone(sfx, t + 0.95, hz(50), 'sine', 0.24, 0.01, 0.4, 1.4, 0.3)
      for (let i = 0; i < 9; i++) marimba(sfx, t + 1.3 + i * 0.08, SCALE[Math.min(10, 2 + i)] + 12, 0.045, i / 5 - 0.8)
    }),
    rest: () => play((t) => [81, 78, 74, 69].forEach((n, i) => marimba(sfx, t + i * 0.16, n, 0.13))),
    jump: () => play((t) => { tone(sfx, t, 170, 'sine', 0.06, 0.006, 0, 0.13, 0.05, 0, 1.9) }),
    /** Your head goes under, and everything sounds far away. */
    set deep(v: boolean) { if (v !== deepDown) { deepDown = v; mixdown() } },
    /** Splashing in, coming up, an arm through the water, a breath, bubbles. */
    wet: (what: 'in' | 'out' | 'under' | 'up' | 'stroke' | 'gasp' | 'breathe' | 'woke' | 'vent' | 'seabed' | 'seal') => play((t) => {
      const hush = (at: number, long: number, vol: number, from: number, to: number) => { const s = ctx!.createBufferSource(), f = ctx!.createBiquadFilter(), g = ctx!.createGain(); s.buffer = noise(ctx!); f.type = 'bandpass'; f.Q.value = 0.7; f.frequency.setValueAtTime(from, at); f.frequency.exponentialRampToValueAtTime(to, at + long); g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(vol, at + long * 0.12); g.gain.exponentialRampToValueAtTime(0.0001, at + long); s.connect(f).connect(g).connect(sfx.dry); s.start(at, Math.random()); s.stop(at + long + 0.05) }
      const glug = (n: number, vol: number) => { for (let i = 0; i < n; i++) tone(sfx, t + i * 0.07 + Math.random() * 0.05, 260 + Math.random() * 420, 'sine', vol * (0.5 + Math.random() * 0.5), 0.006, 0, 0.07, 0.15, Math.random() - 0.5, 1.8) }
      if (what === 'in') { hush(t, 0.7, 0.3, 1900, 420); tone(sfx, t, 130, 'sine', 0.12, 0.004, 0, 0.2, 0.1, 0, 0.6) }
      else if (what === 'under') { hush(t, 0.9, 0.24, 900, 160); glug(9, 0.035) }
      else if (what === 'up') hush(t, 0.55, 0.22, 700, 2600)
      else if (what === 'out') hush(t, 0.4, 0.12, 900, 1800)
      else if (what === 'stroke') hush(t, 0.6, deepDown ? 0.05 : 0.09, deepDown ? 240 : 700, deepDown ? 420 : 1300)
      else if (what === 'gasp') hush(t + 0.1, 0.5, 0.1, 1500, 3200)
      else if (what === 'breathe') glug(6, 0.026)
      else if (what === 'woke') [74, 78, 81, 86, 90].forEach((n, i) => marimba(sfx, t + 0.35 + i * 0.09, n, 0.075, i / 3 - 0.6))
    }),
    /** One more thing crossed off the scroll. */
    /** Bells, bumps and getting on or off what you ride. */
    /** Time slows down: everything sounds far away and deep for a moment. */
    slow(k: number) { if (!ctx) return; drag = k; glide(dull.frequency, 20000 * 0.03 ** k, 0.05); glide(muffle.frequency, (song.file ? 18000 : 3200 + heal * 14000) * 0.04 ** k, 0.05) },
    ride: (what: 'bike' | 'boat', how: 'on' | 'off' | 'bell' | 'bump' | 'light', hard = 0.5) => play((t) => {
      if (how === 'bell' && what === 'bike') for (const at of [0, 0.13]) { tone(sfx, t + at, 2217, 'sine', 0.06, 0.002, 0, 0.55, 0.3); tone(sfx, t + at, 3322, 'sine', 0.028, 0.002, 0, 0.3, 0.3); tone(sfx, t + at, 5400, 'sine', 0.012, 0.001, 0, 0.09, 0.2) }
      else if (how === 'bell') for (const at of [0, 0.42]) { tone(sfx, t + at, 740, 'sine', 0.1, 0.003, 0, 1.3, 0.5); tone(sfx, t + at, 1493, 'sine', 0.045, 0.002, 0, 0.8, 0.5); tone(sfx, t + at, 2230, 'sine', 0.02, 0.002, 0, 0.35, 0.4) }
      else if (how === 'bump') { tone(sfx, t, what === 'boat' ? 95 : 150, 'sine', 0.12 + 0.14 * hard, 0.003, 0, 0.16, 0.12, 0, 0.6); tone(sfx, t + 0.02, what === 'boat' ? 260 : 900, 'triangle', 0.03 * hard + 0.01, 0.002, 0, 0.09, 0.15) }
      else if (how === 'light') [69, 74, 78, 81, 86].forEach((n, i) => marimba(sfx, t + i * 0.11, n, 0.1, i / 3 - 0.6))
      else { const up = how === 'on'; tone(sfx, t, up ? 190 : 240, 'triangle', 0.05, 0.004, 0, 0.1, 0.1, 0, up ? 1.4 : 0.7); tone(sfx, t + 0.12, up ? 300 : 170, 'sine', 0.05, 0.004, 0, 0.12, 0.1) }
    }),
    /** The front door: a latch, a creak and a soft thud. */
    door: (into: boolean) => play((t) => { tone(sfx, t, 1100, 'square', 0.012, 0.001, 0, 0.04, 0.05); tone(sfx, t + 0.06, into ? 190 : 240, 'triangle', 0.03, 0.06, 0.1, 0.12, 0.15, 0, into ? 1.7 : 0.6); tone(sfx, t + 0.42, 92, 'sine', 0.2, 0.004, 0, 0.18, 0.15, 0, 0.7) }),
    quest: () => play((t) => [69, 74, 78, 81].forEach((n, i) => marimba(sfx, t + i * 0.1, n, 0.1, i / 3 - 0.5))),
    step: () => play((t) => { tone(sfx, t, 88 + Math.random() * 26, 'sine', 0.032, 0.003, 0, 0.07, 0.02, 0, 0.7) }),
    pick: () => play((t) => { for (let i = 0; i < 5; i++) tone(sfx, t + i * 0.022, 900 + Math.random() * 1700, 'square', 0.006, 0.001, 0, 0.03, 0.05); marimba(sfx, t + 0.42, SCALE[3 + Math.floor(Math.random() * 5)] + 12, 0.09) }),
    /** Somebody's voice, without words: `seed` sets how high it is. */
    speak: (seed: number, kid: boolean, long: number) => play((t) => { for (let i = 0; i < Math.min(16, long); i++) tone(sfx, t + i * 0.13 + Math.random() * 0.03, (kid ? 400 : 175 + seed * 130) * (0.9 + Math.random() * 0.28), 'triangle', 0.034, 0.012, 0.03, 0.06, 0.12, 0, 0.92 + Math.random() * 0.2) }),
    click: () => play((t) => { tone(sfx, t, 620, 'sine', 0.07, 0.002, 0, 0.06, 0.05, 0, 1.4) }),
    /** A trash can: the lid creaks up, something lands inside, the lid bangs shut. */
    can: (what: 'open' | 'drop' | 'shut') => play((t) => {
      if (what === 'open') { tone(sfx, t, 210, 'triangle', 0.05, 0.05, 0.12, 0.16, 0.2, 0, 2.1); tone(sfx, t + 0.3, 340, 'square', 0.012, 0.003, 0, 0.09, 0.2) }
      else if (what === 'drop') { const f = 0.8 + Math.random() * 0.6; tone(sfx, t, 150 * f, 'sine', 0.09, 0.003, 0, 0.09, 0.15, 0, 0.6); tone(sfx, t, (Math.random() < 0.4 ? 2300 : 900) * f, 'triangle', 0.02, 0.001, 0, 0.06, 0.25) }
      else { tone(sfx, t, 105, 'sine', 0.24, 0.003, 0.01, 0.2, 0.2, 0, 0.5); for (const f of [310, 720, 1330]) tone(sfx, t, f, 'square', 0.014, 0.002, 0, 0.12, 0.25); marimba(sfx, t + 0.28, 81, 0.09); marimba(sfx, t + 0.38, 86, 0.09) }
    }),
    /** A camera's shutter: open, shut. */
    shutter: () => play((t) => { for (const [at, f] of [[0, 1], [0.07, 0.8]]) { tone(sfx, t + at, 1900 * f, 'square', 0.03, 0.001, 0, 0.018, 0.05); tone(sfx, t + at, 4300 * f, 'sawtooth', 0.016, 0.001, 0, 0.012, 0.05); tone(sfx, t + at, 240 * f, 'sine', 0.09, 0.001, 0, 0.04, 0.05) } }),
    clank: () => play((t) => { for (const f of [523, 1240, 2110]) tone(sfx, t, f * (0.9 + Math.random() * 0.2), 'square', 0.014, 0.002, 0, 0.14, 0.2) }),
    bounce: (hard: number) => play((t) => { tone(sfx, t, 150 + hard * 60, 'sine', 0.05 + hard * 0.2, 0.003, 0, 0.16, 0.1, 0, 1.7) }),
    hello: (big: boolean) => play((t) => { const f = big ? 420 : 900 + Math.random() * 400; tone(sfx, t, f, 'triangle', 0.09, 0.01, 0.02, 0.12, 0.4, 0, 1.5); tone(sfx, t + 0.15, f * 1.25, 'triangle', 0.09, 0.01, 0.02, 0.15, 0.4, 0, 1.4) }),
  }
}
export type Sound = ReturnType<typeof makeSound>
