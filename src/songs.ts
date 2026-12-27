// Wildback's own songs, written for it. Each one is a page of notes that music.ts plays live.
export type Voice = 'guitar' | 'harp' | 'piano' | 'keys' | 'marimba' | 'kalimba' | 'box' | 'flute' | 'strings' | 'mandolin' | 'accordion'
export type Song = {
  id: string; name: string; feel: string
  bpm: number; /** Beats in a bar. */ beats: number; swing: number
  /** The home note, and the steps of its scale. */ key: number; mode: number[]
  chords: [string, string]; /** Two tunes, a step of the scale for each half beat; a dot lets the last note ring. */ tunes: [string, string]
  comp: Voice; pattern: string; lead: Voice; second: Voice; pad: number; bass: number
  kick?: string; brush?: string; shake?: string; gain: number
  /** Set when the song is a recording, not notes: where to find it. */ file?: string
}
const major = [0, 2, 4, 5, 7, 9, 11], minor = [0, 2, 3, 5, 7, 8, 10], dorian = [0, 2, 3, 5, 7, 9, 10], lydian = [0, 2, 4, 6, 7, 9, 11], five = [0, 2, 4, 7, 9]
const song = (s: Partial<Song> & Pick<Song, 'id' | 'name' | 'feel' | 'bpm' | 'key' | 'chords' | 'tunes'>): Song => ({ beats: 4, swing: 0.08, mode: major, comp: 'guitar', pattern: '0 2 3 4 1 3 2 4', lead: 'marimba', second: 'flute', pad: 1, bass: 1, gain: 1, ...s })

/** The first song has its own way of playing: more of the band joins in as the bay heals. */
export const FIRST = 'marisol'
export const SONGS: Song[] = [
  song({ id: FIRST, name: 'Marisol Bay', feel: 'Grows as the bay heals', bpm: 82, key: 62, chords: ['', ''], tunes: ['', ''] }),
  song({ id: 'pranksters', gain: 0.44, name: 'The Pranksters’ Plot', feel: 'Made with Suno', bpm: 100, key: 60, chords: ['', ''], tunes: ['', ''], file: new URL('./tunes/pranksters-plot.mp3', import.meta.url).href }),
  song({ id: 'cafe', gain: 1.17, name: 'Café by the Sea', feel: 'Mediterranean café, with mandolin and accordion', bpm: 100, key: 69, mode: minor, swing: 0.06, comp: 'guitar', lead: 'mandolin', second: 'accordion', pattern: '0 2 34 2 1 34 2 3', pad: 0.4, kick: 'x . . x . . x .', brush: '. . x . . . x .',
    chords: ['Am Dm E7 Am F Dm E7 Am', 'C G Am Em F C Dm E7'],
    tunes: ['4 . 4 5 4 . 2 . | 3 . . . . 2 3 . | -1 . 1 . 3 . 1 . | 2 . . . 0 . . . | 5 . 5 7 5 . 4 . | 5 . . 3 . . 2 . | 1 . 3 1 -1 . 1 . | 0 . . . . . . .',
      '9 . 8 . 6 . 4 . | 8 . . 6 . . 3 . | 7 . . 9 7 . 4 . | 6 . . . 4 . . . | 5 . 7 . 9 . 7 . | 9 . . 6 . . 4 . | 5 . 4 . 3 . 5 . | 4 . 3 . 1 . . .'] }),
  song({ id: 'low-tide', gain: 0.83, name: 'Low Tide', feel: 'Slow piano', bpm: 66, key: 65, swing: 0, comp: 'piano', lead: 'piano', second: 'strings', pattern: '0 2 3 4 3 2 3 2', pad: 1.3,
    chords: ['Fmaj7 Am7 Bbmaj7 C Dm7 Am7 Bbmaj7 Csus', 'Bbmaj7 C Am7 Dm7 Gm7 Bbmaj7 Csus F'],
    tunes: ['4 . . 2 . . 1 . | 2 . . . . . . . | 5 . . 4 . . 2 . | 1 . . . . . . . | 0 . . 2 . . 4 . | 2 . . . . 1 0 . | 5 . 4 . 2 . 1 . | 0 . . . . . . .',
      '7 . . 5 . . 4 . | 4 . . . 2 . . . | 4 . . 5 . . 7 . | 5 . . . . . . . | 3 . . 4 . . 5 . | 7 . . . 5 . 4 . | 3 . . 1 . . 3 . | 2 . . . . . . .'] }),
  song({ id: 'rain', gain: 1.32, name: 'Rain on the Roof', feel: 'Lazy beat and warm keys', bpm: 74, key: 63, swing: 0.3, comp: 'keys', lead: 'keys', second: 'guitar', pattern: '0234 . . 23 . 1 . 34', kick: 'x . . x . x . .', brush: '. . x . . . x .', shake: 'x x x x x x x x',
    chords: ['Ebmaj9 Cm7 Fm9 Bb7 Ebmaj9 Gm7 Abmaj7 Bbsus', 'Abmaj7 Gm7 Fm9 Bb7 Abmaj7 Gm7 Fm9 Ebmaj9'],
    tunes: ['. . 4 5 7 . 5 . | 4 . . . 2 . . . | . . 1 2 4 . 2 . | 1 . . . . . . . | . . 4 5 7 . 8 . | 9 . . 7 . . 5 . | 4 . 5 . 4 . 2 . | 1 . . . . . . .',
      '7 . . 5 . 4 . . | 2 . . . . 4 . . | 5 . . 4 . 2 . . | 1 . . . . 2 . . | 7 . . 5 . 4 . . | 6 . . 4 . . . . | 3 . 2 . 1 . . . | 0 . . . . . . .'] }),
  song({ id: 'market', gain: 1.17, name: 'Market Morning', feel: 'Bouncy and bright', bpm: 104, key: 67, swing: 0.1, comp: 'guitar', lead: 'marimba', second: 'flute', pattern: '0 23 1 34 0 23 1 34', pad: 0.5, kick: 'x . . . x . . .', shake: 'x x x x x x x x',
    chords: ['G C G D G C D G', 'Em C G D Em C D G'],
    tunes: ['0 . 2 4 . 2 4 . | 5 . 4 . 2 . . . | 4 . 2 0 . 2 4 . | 1 . . . . . 1 2 | 0 . 2 4 . 2 4 . | 5 . 7 . 5 . 4 . | 4 . 3 . 1 . 3 . | 2 . 0 . . . . .',
      '7 . 7 5 . 4 . . | 5 . 5 4 . 2 . . | 4 . 4 2 . 0 . . | 1 . 2 . 3 . 4 . | 7 . 7 5 . 4 . . | 5 . 7 . 9 . 7 . | 8 . 6 . 4 . 6 . | 7 . . . . . . .'] }),
  song({ id: 'orange', gain: 1.22, name: 'Orange Grove', feel: 'A guitar waltz', bpm: 100, beats: 3, key: 64, mode: minor, swing: 0.04, comp: 'guitar', lead: 'flute', second: 'guitar', pattern: '0 3 2 4 3 2', pad: 0.9,
    chords: ['Em D C G Am Em D Em', 'G D Am Em C G D Em'],
    tunes: ['4 . . . 2 3 | 6 . . . 4 . | 5 . 4 . 2 . | 4 . . . . . | 3 . . . 4 5 | 4 . . . 2 . | 1 . 3 . 1 . | 0 . . . . .',
      '9 . . . 8 7 | 6 . . . 8 . | 7 . . 5 . 7 | 4 . . . . . | 5 . 7 . 9 . | 6 . . . 4 . | 3 . 1 . 3 . | 2 . . . . .'] }),
  song({ id: 'lighthouse', gain: 1.51, name: 'Lighthouse', feel: 'Wide, slow and calm', bpm: 52, key: 60, mode: lydian, swing: 0, comp: 'harp', lead: 'box', second: 'strings', pattern: '0 . 2 . 4 . 3 .', pad: 2.2,
    chords: ['Cmaj7 D Cmaj7 Em7 Am7 D Gmaj7 Cmaj7', 'Am7 Em7 Cmaj7 D Am7 Em7 D Cmaj7'],
    tunes: ['4 . . . . . 6 . | 5 . . . . . . . | 4 . . . 2 . . . | 6 . . . . . . . | 7 . . . . . 5 . | 8 . . . . . . . | 6 . . . 4 . . . | 4 . . . . . . .',
      '9 . . . 7 . . . | 6 . . . . . . . | 6 . . . 4 . . . | 5 . . . . . . . | 9 . . . 11 . . . | 8 . . . . . . . | 5 . . . 3 . . . | 2 . . . . . . .'] }),
  song({ id: 'tram', gain: 1.48, name: 'Old Tram', feel: 'Clicking along on thumb piano', bpm: 92, key: 70, swing: 0.16, comp: 'kalimba', lead: 'guitar', second: 'marimba', pattern: '0 2 4 3 2 4 3 2', pad: 0.8, kick: 'x . . . . . x .', shake: '. x . x . x . x',
    chords: ['Bb F Gm7 Eb Bb F Eb F', 'Eb F Dm7 Gm7 Eb F Bb Bb'],
    tunes: ['2 . . 1 0 . . . | 1 . . 0 -1 . . . | 0 . . 2 4 . . . | 3 . . . . . 2 3 | 4 . . 3 2 . . . | 1 . . 2 4 . . . | 3 . 2 . 0 . 3 . | 1 . . . . . . .',
      '5 . 4 . 3 . . . | 4 . 3 . 1 . . . | 4 . . 5 . . 4 . | 2 . . . . . . . | 5 . 7 . 5 . 3 . | 4 . . 1 . . 3 . | 2 . . 1 . . 0 . | 0 . . . . . . .'] }),
  song({ id: 'boats', gain: 1.45, name: 'Paper Boats', feel: 'A music box waltz', bpm: 84, beats: 3, key: 69, swing: 0, comp: 'harp', lead: 'box', second: 'piano', pattern: '0 . 23 . 34 .', pad: 1,
    chords: ['A E F#m7 C#m7 D A Bm7 E', 'D E C#m7 F#m7 D A E A'],
    tunes: ['4 . . . 2 . | 1 . . . 4 . | 7 . . . 5 . | 4 . . . . . | 5 . . . 3 . | 4 . . . 2 . | 3 . 2 . 1 . | 1 . . . . .',
      '7 . . . 5 . | 6 . . . 8 . | 9 . . . 8 . | 7 . . . . . | 5 . 7 . 5 . | 4 . . . 2 . | 1 . 2 . 3 . | 2 . . . . .'] }),
  song({ id: 'pines', gain: 1.33, name: 'Tall Pines', feel: 'Flute and harp in the woods', bpm: 72, key: 62, mode: dorian, swing: 0, comp: 'harp', lead: 'flute', second: 'harp', pattern: '0 1 2 3 4 3 2 1', pad: 1.1,
    chords: ['Dm G Dm C Dm G Am Dm', 'F C G Dm F C Am Dm'],
    tunes: ['7 . . . 6 5 4 . | 5 . . . . . . . | 4 . . 5 . . 7 . | 6 . . . . . . . | 7 . . 8 9 . 8 . | 7 . . 5 . . 3 . | 4 . . . 1 . 2 . | 0 . . . . . . .',
      '9 . . . 8 . 7 . | 8 . . . 6 . . . | 5 . . 7 . . 5 . | 4 . . . . . . . | 9 . . 10 . . 9 . | 8 . . . 6 . . . | 4 . 6 . 4 . 2 . | 3 . . . . . . .'] }),
  song({ id: 'bicycle', gain: 1.43, name: 'Slow Bicycle', feel: 'Soft beat for long afternoons', bpm: 80, key: 60, swing: 0.26, comp: 'keys', lead: 'marimba', second: 'keys', pattern: '0 . 234 . 1 . 23 4', kick: 'x . . . x x . .', brush: '. . x . . . x .', shake: '. x . x . x . x',
    chords: ['Cmaj7 Am7 Dm7 G7 Cmaj7 Em7 Fmaj7 G7', 'Fmaj7 Em7 Dm7 Cmaj7 Fmaj7 Em7 Dm7 G7'],
    tunes: ['4 . . 6 . . 4 . | 2 . . . . . . . | 3 . . 5 . . 3 . | 1 . . . . . . . | 2 . 4 . 6 . 7 . | 6 . . 4 . . . . | 5 . . 4 . . 2 . | 3 . . . . . . .',
      '9 . . 7 . . 5 . | 6 . . 4 . . . . | 5 . . 3 . . 1 . | 2 . . . . . . . | 9 . . 7 . . 5 . | 8 . . 6 . . . . | 5 . 7 . 5 . 3 . | 4 . . . . . . .'] }),
  song({ id: 'blossom', gain: 1.17, name: 'Falling Blossom', feel: 'Five notes and a lot of air', bpm: 60, key: 66, mode: five, swing: 0, comp: 'harp', lead: 'piano', second: 'flute', pattern: '0 . 3 . . 4 . 2', pad: 1.5,
    chords: ['F# D#m7 B C# F# D#m7 B F#', 'B C# D#m7 F# B C# D#m7 F#'],
    tunes: ['5 . . 4 3 . . . | 2 . . . . . . . | 3 . . 4 5 . . . | 6 . . . . . . . | 7 . . 6 5 . . . | 4 . . . 3 . . . | 2 . . 1 . . 2 . | 0 . . . . . . .',
      '5 . . . 6 . 8 . | 6 . . . . . . . | 7 . . . 5 . 4 . | 3 . . . . . . . | 5 . . . 6 . 8 . | 8 . . . 6 . . . | 5 . 4 . 2 . 1 . | 0 . . . . . . .'] }),
  song({ id: 'harbour', gain: 1.16, name: 'Harbor Lights', feel: 'A gentle bossa nova', bpm: 118, key: 65, swing: 0.02, comp: 'guitar', lead: 'flute', second: 'piano', pattern: '0 . 234 . 1 234 . 234', pad: 0.7, kick: 'x . . x x . . x', shake: 'x x x x x x x x',
    chords: ['Fmaj7 Fmaj7 Gm7 C7 Fmaj7 Dm7 Gm7 C7', 'Bbmaj7 Bbm6 Am7 D7 Gm7 C7 Fmaj7 C7'],
    tunes: ['4 . . . . 2 . 4 | 6 . . . 4 . . . | 5 . . . . 3 . 5 | 6 . . . . . . . | 4 . . . . 6 . 4 | 2 . . . 0 . . . | 1 . . 3 . . 5 . | 4 . . . . . . .',
      '9 . . . . 7 . 5 | 7 . . . 5 . . . | 6 . . . . 4 . 2 | 5 . . . . . . . | 5 . . . . 3 . 1 | 3 . . . 1 . . . | 2 . . . . . . . | . . . . . . . .'] }),
  song({ id: 'ferry', gain: 1.40, name: 'Night Ferry', feel: 'Quiet and starry', bpm: 63, key: 69, mode: minor, swing: 0, comp: 'keys', lead: 'box', second: 'flute', pattern: '0 2 . 3 . 4 . 3', pad: 1.7,
    chords: ['Am9 Fmaj7 Cmaj7 G Am9 Fmaj7 Dm7 Esus', 'Fmaj7 G Am9 Cmaj7 Fmaj7 G Am9 Am9'],
    tunes: ['4 . . . . 2 . . | 4 . . . . . . . | 6 . . . . 4 . . | 3 . . . . . . . | 7 . . . . 6 . . | 4 . . . 2 . . . | 3 . . 2 . . 0 . | 1 . . . . . . .',
      '7 . . . 5 . . . | 6 . . . 8 . . . | 9 . . . 7 . . . | 6 . . . . . . . | 5 . . . 7 . . . | 6 . . . 3 . . . | 4 . . 2 . . 1 . | 0 . . . . . . .'] }),
  song({ id: 'garden', gain: 1.33, name: 'Rooftop Garden', feel: 'Sunny and strolling', bpm: 96, key: 64, swing: 0.14, comp: 'guitar', lead: 'kalimba', second: 'marimba', pattern: '0 . 234 1 . 23 1 4', pad: 0.8, kick: 'x . . . x . . .', brush: '. . x . . . x .',
    chords: ['E A E B C#m7 A B E', 'A B G#m7 C#m7 A B E E'],
    tunes: ['2 . 4 . 7 . 4 . | 5 . . 4 . . 3 . | 4 . 2 . 0 . 2 . | 1 . . . . . . . | 2 . 4 . 5 . 7 . | 9 . . 7 . . 5 . | 6 . 5 . 4 . 3 . | 2 . . . . . . .',
      '5 . . 7 . . 9 . | 8 . . 6 . . . . | 6 . . 8 . . 6 . | 7 . . . . . . . | 5 . . 7 . . 9 . | 8 . 6 . 4 . 6 . | 7 . . . 4 . . . | 2 . . . . . . .'] }),
]

const ROOTS: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }
const KINDS: Record<string, number[]> = { '': [0, 4, 7], m: [0, 3, 7], maj7: [0, 4, 7, 11], maj9: [2, 4, 7, 11], 7: [0, 4, 7, 10], m7: [0, 3, 7, 10], m9: [2, 3, 7, 10], m6: [0, 3, 7, 9], sus: [0, 5, 7] }
/** A chord by name as five notes: one low, then four close together in the middle, easy to move between. */
export function voicing(name: string): number[] {
  const [, letter, sign, kind] = name.match(/^([A-G])([#b]?)(.*)$/)!, root = (ROOTS[letter] + (sign === '#' ? 1 : sign === 'b' ? 11 : 0)) % 12, up: number[] = []
  for (let n = 55; up.length < 4; n++) if (KINDS[kind].some((i) => (root + i) % 12 === n % 12)) up.push(n)
  return [40 + ((root + 12 - 4) % 12), ...up]
}
/** The order the parts come in: i and o are breaths between tunes. */
const FORM = 'iAABAoBA'
export const barsOf = (s: Song) => Math.max(5, Math.min(11, Math.round(170 / ((60 / s.bpm) * s.beats * 8)))) * 8
export const partOf = (s: Song, bar: number) => { const n = Math.floor(bar / 8), last = barsOf(s) / 8 - 1; return n === last ? 'A' : FORM[n % FORM.length] }
export const degree = (s: Song, d: number) => { const n = s.mode.length; return s.key + Math.floor(d / n) * 12 + s.mode[((d % n) + n) % n] }
/** Moves a tune's note onto the chord where it would grate: on strong beats, and when it is held a half step from the harmony. */
export function settle(note: number, chord: number[], strong: boolean, long: number) {
  const tones = chord.map((c) => c % 12), on = (v: number) => tones.includes(((v % 12) + 12) % 12)
  const rough = (v: number) => long > 2 && on(v - 1), near = [1, -1, 2, -2, 3, -3, 4, -4].map((d) => note + d)
  if ((!on(note) && (strong || (long > 2 && on(note + 1)))) || rough(note)) note = near.find((v) => on(v) && !rough(v)) ?? note
  while (note > 86) note -= 12
  return note
}

/** Only heard at a festival: quick, bright, and round and round until the last dance. */
export const FIESTA = song({ id: 'fiesta', name: 'Dance in the Square', feel: 'Festival music', gain: 1.1, bpm: 126, key: 62, swing: 0.08, comp: 'guitar', lead: 'accordion', second: 'mandolin', pattern: '0 234 1 234 0 234 1 234', pad: 0.2, kick: 'x . . . x . . .', brush: '. . x . . . x .', shake: '. x . x . x . x',
  chords: ['D G D A D G A D', 'Bm G D A Bm G A D'],
  tunes: ['4 . 2 4 7 . 4 . | 5 . 3 5 7 . 5 . | 4 . 2 4 6 5 4 2 | 1 . 1 2 4 . . . | 4 . 2 4 7 . 9 . | 10 9 8 7 5 . 7 . | 6 . 4 5 6 7 8 6 | 7 . 7 . 7 . . .',
    '9 . 9 8 7 . 5 . | 7 . 7 5 3 . 5 . | 4 5 4 2 0 . 2 . | 1 . 4 . 6 . . . | 9 . 9 8 7 . 9 . | 10 . 10 9 7 . 5 . | 4 5 6 8 6 . 4 . | 7 . 4 . 7 . . .'] })
