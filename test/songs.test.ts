import { test } from 'node:test'
import assert from 'node:assert/strict'
import { barsOf, degree, FIRST, settle, SONGS, voicing } from '../src/songs.ts'
test('every song is written out in full', () => {
  assert.equal(new Set(SONGS.map((s) => s.id)).size, SONGS.length)
  for (const s of SONGS.filter((s) => s.id !== FIRST && !s.file)) {
    const steps = s.beats * 2
    for (const c of s.chords) { assert.equal(c.split(' ').length, 8, s.name); for (const n of c.split(' ')) { const v = voicing(n); assert.equal(v.length, 5, n); assert.ok(v[0] >= 40 && v[0] < 52 && v[1] >= 55 && v[4] < 72, `${n} ${v}`) } }
    for (const t of s.tunes) { const bars = t.split('|'); assert.equal(bars.length, 8, s.name); for (const b of bars) assert.equal(b.trim().split(/\s+/).length, steps, `${s.name}: ${b}`) }
    for (const p of [s.pattern, s.kick, s.brush, s.shake]) if (p) assert.equal(p.split(' ').length, steps, `${s.name}: ${p}`)
    const long = barsOf(s) * s.beats * 60 / s.bpm
    assert.ok(long > 120 && long < 270, `${s.name} lasts ${long}`)
  }
})
test('no long note grates against its chord, and no tune jumps wildly', () => {
  for (const s of SONGS.filter((s) => s.id !== FIRST && !s.file)) s.tunes.forEach((tune, part) => {
    let last = 0
    tune.split('|').forEach((b, bar) => {
      const line = b.trim().split(/\s+/), chord = voicing(s.chords[part].split(' ')[bar])
      line.forEach((x, i) => {
        if (x === '.') return
        const next = line.findIndex((y, j) => j > i && y !== '.'), long = (next < 0 ? line.length : next) - i, note = settle(degree(s, Number(x)), chord, i % (s.beats === 3 ? 6 : 4) === 0, long)
        if (long > 2) assert.ok(!chord.some((c) => (note - c + 120) % 12 === 1), `${s.name} ${part} bar ${bar + 1}: ${note} over ${chord}`)
        if (last) assert.ok(Math.abs(note - last) <= 12, `${s.name} ${part} bar ${bar + 1} jumps ${last} to ${note}`)
        assert.ok(note >= 57 && note <= 86, `${s.name} ${note}`)
        last = note
      })
    })
  })
})
