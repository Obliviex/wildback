import assert from 'node:assert/strict'
import test from 'node:test'
import { chat, who, type Line, type Place } from '../src/talk.ts'

const ANIMALS = ['Seagulls', 'Rabbits', 'Songbirds', 'Cats', 'Red squirrels', 'Foxes', 'Deer', 'Sea turtles', 'Ducks', 'Herons', 'Dolphins', 'Flamingos', 'Whales']
const at = (cleared: number, mode: Place['mode'] = 'idle', litter = 0): Place => ({ city: 'Rosemary Harbor', next: 'Rosemary Sands', heal: cleared / 200, cleared, left: 200 - cleared, litter, mode, home: ANIMALS.slice(0, Math.floor(cleared / 15)) })
const shape = (l: Line) => [l.text, l.replies.map((r) => r.say)], ID = (n: number, kid: boolean) => (kid ? n * 7 + 3 : n + Math.floor(n / 6) + (n % 6 >= 3 ? 1 : 0))
const check = (x: Line, most = 180) => {
  assert.ok(x.text.length <= most, `${x.text.length}: ${x.text}`)
  assert.ok(x.replies.length >= 1 && x.replies.length <= 6, `${x.replies.length} replies: ${x.text}`)
  assert.equal(new Set(x.replies.map((r) => r.say)).size, x.replies.length, `the same choice twice: ${x.replies.map((r) => r.say)}`)
  for (const t of [x.text, ...x.replies.map((r) => r.say)]) assert.ok(t && !/[{}]|undefined|NaN|\b0 (left|pieces|bits)/.test(t), t)
  for (const r of x.replies) assert.ok(r.say.length <= 36, r.say)
}
/** Talks until it is over, always choosing by `dice`. */
const talkOut = (l: Line, dice: () => number, stay = true) => { const said = [l]; for (let i = 0; i < 60; i++) { const on = l.replies.filter((r) => r.then), r = on.length && stay ? on[Math.floor(dice() * on.length)] : l.replies[Math.floor(dice() * l.replies.length)]; if (!r.then) return said; l = r.then(); check(l); said.push(l) } throw new Error('this one never ends') }
const dicer = (s: number) => () => (s = (s * 16807) % 2147483647) / 2147483647

test('everybody always has something true to say, and never opens the same way twice running', () => {
  const openings = new Set<string>()
  for (let cleared = 0; cleared <= 200; cleared += 4) for (const mode of ['idle', 'focus', 'paused', 'break'] as const) for (let n = 0; n < 12; n++) {
    const kid = n % 4 === 3, id = ID((n * 5 + cleared) % (kid ? 12 : 72), kid)
    let before = ''
    for (let met = 0; met < 6; met++) {
      const place = at(Math.min(200, cleared + met), mode, n % 2 ? 0 : 23), l = chat(id, kid, place, met + cleared * 10)
      assert.deepEqual(shape(chat(id, kid, place, met + cleared * 10)), shape(l), 'asking again gives the same line')
      assert.notEqual(l.text, before)
      before = l.text; check(l, 110)
      talkOut(l, dicer(cleared * 31 + n * 7 + met + 1))
      openings.add(l.text.replace(/\d+/g, '#').replaceAll(who(id, kid, place.city).name, 'NAME').replaceAll(who(id, kid, place.city).job, 'JOB').replace(new RegExp(ANIMALS.join('|'), 'gi'), 'ANIMAL'))
    }
  }
  assert.ok(openings.size >= 60, `${openings.size} openings`)
  console.log('openings', openings.size)
})
test('people keep their names, and nobody shares one', () => {
  assert.deepEqual(who(42, false, 'Rosemary Harbor'), who(42, false, 'Rosemary Harbor'))
  assert.equal(new Set(Array.from({ length: 84 }, (_, i) => who(i, i % 7 === 3, 'Rosemary Harbor').name)).size, 84)
})
test('no two people give you the same conversation, and some talk far longer than others', () => {
  const seen = new Set<string>(), long: number[] = [], stories = new Set<string>(), choices: number[] = []
  for (let i = 0; i < 84; i++) {
    const kid = i % 7 === 3, p = { ...at(60), city: 'Olive Point' }, said = talkOut(chat(i, kid, p, 0), dicer(5))
    seen.add(said.slice(1).map((l) => l.text).join('|')); long.push(said.length); choices.push(...said.map((l) => l.replies.length))
    let l = chat(i, kid, p, 1); const ask = /your story|about yourself|always lived|brought you/
    for (let k = 0; k < 8 && !l.replies.some((r) => ask.test(r.say)); k++) { const r = l.replies.find((r) => r.then); if (!r) break; l = r.then!() }
    const s = l.replies.find((r) => ask.test(r.say)); if (s) stories.add(s.then!().text)
  }
  long.sort((a, b) => a - b)
  console.log('different', seen.size, 'lengths', long[0], long[42], long[83], 'stories', stories.size, 'choices', (choices.reduce((a, b) => a + b) / choices.length).toFixed(1))
  assert.equal(seen.size, 84)
  assert.ok(long[83] >= long[0] * 2 + 2)
  assert.ok(stories.size >= 30, `${stories.size} stories`)
})
test('every line in every life fits and has work behind it', async () => {
  const L = await import('../src/lives.ts'), all = [L.STORIES, L.KID_STORIES, L.TOPICS, L.KID_TOPICS, L.WORK, L.DREAMS, L.KID_DREAMS, L.NATURES, L.KID_NATURES]
  JSON.stringify(all, (_k, v) => { if (typeof v === 'string') assert.ok(v.length <= 180, `${v.length}: ${v}`); return v })
  for (let i = 0; i < 84; i++) for (const c of ['A', 'Bb', 'Olive Point']) assert.ok(L.WORK[who(i, i % 7 === 3, c).job])
})
