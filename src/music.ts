// Original music, played live by the app rather than from a recording. It starts sparse and dusty,
// and more of the band joins in as the bay heals. Everything here is made from scratch in Web Audio.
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
  let ctx: AudioContext | undefined, desk!: Desk, sfx!: Desk, tuneGain!: GainNode, muffle!: BiquadFilterNode, sfxGain!: GainNode, sea!: GainNode, seaTone!: BiquadFilterNode
  let volume = 0.6, sounds = true, mood: Mood = 'idle', heal = 0, bar = 0, next = 0, away = false, nextBird = 0, lastPop = 0
  const level = () => (away && (mood === 'idle' || mood === 'paused') || mood === 'film' ? 0 : volume * volume * (mood === 'focus' ? 0.75 : 1))
  const glide = (p: AudioParam, v: number, time = 0.8) => { p.cancelScheduledValues(ctx!.currentTime); p.setTargetAtTime(v, ctx!.currentTime, time / 3) }
  function mixdown() {
    if (!ctx) return
    glide(tuneGain.gain, level(), 1.4)
    glide(muffle.frequency, mood === 'paused' ? 420 : 3200 + heal * 14000, 1)
    glide(sfxGain.gain, sounds ? 0.8 : 0, 0.1)
    glide(sea.gain, sounds && !(away && mood !== 'focus' && mood !== 'break') ? 0.05 + heal * 0.05 : 0, 2)
    glide(seaTone.frequency, 260 + heal * 700, 2)
    if (level() === 0 && (!sounds || away)) { if (mood !== 'focus' && mood !== 'break') setTimeout(() => { if (level() === 0 && ctx && away) void ctx.suspend() }, 3000) } else if (ctx.state === 'suspended') void ctx.resume()
  }
  function wake() {
    if (ctx) { if (ctx.state === 'suspended') void ctx.resume(); return }
    ctx = new AudioContext()
    const limit = ctx.createDynamicsCompressor()
    limit.threshold.value = -10; limit.ratio.value = 6
    limit.connect(ctx.destination)
    tuneGain = ctx.createGain(); tuneGain.gain.value = 0; muffle = ctx.createBiquadFilter(); muffle.type = 'lowpass'; muffle.connect(tuneGain).connect(limit)
    sfxGain = ctx.createGain(); sfxGain.connect(limit)
    desk = makeDesk(ctx, muffle); sfx = makeDesk(ctx, sfxGain)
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
  function conduct() {
    if (!ctx || ctx.state !== 'running') return
    if (next < ctx.currentTime) next = ctx.currentTime + 0.15 // woke from sleep
    while (next < ctx.currentTime + 2.6) { // far enough ahead to survive a hidden window's slow timers
      if (level() > 0) playBar(desk, bar, next, heal, mood)
      bar++; next += BEAT * 4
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
    step: () => play((t) => { tone(sfx, t, 88 + Math.random() * 26, 'sine', 0.032, 0.003, 0, 0.07, 0.02, 0, 0.7) }),
    pick: () => play((t) => { for (let i = 0; i < 5; i++) tone(sfx, t + i * 0.022, 900 + Math.random() * 1700, 'square', 0.006, 0.001, 0, 0.03, 0.05); marimba(sfx, t + 0.42, SCALE[3 + Math.floor(Math.random() * 5)] + 12, 0.09) }),
    /** Somebody's voice, without words: `seed` sets how high it is. */
    speak: (seed: number, kid: boolean, long: number) => play((t) => { for (let i = 0; i < Math.min(16, long); i++) tone(sfx, t + i * 0.13 + Math.random() * 0.03, (kid ? 400 : 175 + seed * 130) * (0.9 + Math.random() * 0.28), 'triangle', 0.034, 0.012, 0.03, 0.06, 0.12, 0, 0.92 + Math.random() * 0.2) }),
    click: () => play((t) => { tone(sfx, t, 620, 'sine', 0.07, 0.002, 0, 0.06, 0.05, 0, 1.4) }),
    clank: () => play((t) => { for (const f of [523, 1240, 2110]) tone(sfx, t, f * (0.9 + Math.random() * 0.2), 'square', 0.014, 0.002, 0, 0.14, 0.2) }),
    bounce: (hard: number) => play((t) => { tone(sfx, t, 150 + hard * 60, 'sine', 0.05 + hard * 0.2, 0.003, 0, 0.16, 0.1, 0, 1.7) }),
    hello: (big: boolean) => play((t) => { const f = big ? 420 : 900 + Math.random() * 400; tone(sfx, t, f, 'triangle', 0.09, 0.01, 0.02, 0.12, 0.4, 0, 1.5); tone(sfx, t + 0.15, f * 1.25, 'triangle', 0.09, 0.01, 0.02, 0.15, 0.4, 0, 1.4) }),
  }
}
export type Sound = ReturnType<typeof makeSound>
