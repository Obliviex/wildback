import assert from 'node:assert/strict'
import test from 'node:test'
import { chat, who, type Line, type Place } from '../src/talk.ts'

const ANIMALS = ['Seagulls', 'Rabbits', 'Songbirds', 'Cats', 'Red squirrels', 'Foxes', 'Deer', 'Sea turtles', 'Ducks', 'Herons', 'Dolphins', 'Flamingos', 'Whales']
const at = (cleared: number, mode: Place['mode'] = 'idle', litter = 0): Place => ({ city: 'Rosemary Harbor', next: 'Rosemary Sands', heal: cleared / 200, cleared, left: 200 - cleared, litter, mode, home: ANIMALS.slice(0, Math.floor(cleared / 15)) })
const lines = (l: Line): Line[] => [l, ...l.replies.flatMap((r) => (r.then ? lines(r.then) : []))], deep = (l: Line): number => 1 + Math.max(0, ...l.replies.map((r) => (r.then ? deep(r.then) : 0)))

test('everybody always has something short and true to say, and never the same thing twice running', () => {
  const openings = new Set<string>()
  for (let cleared = 0; cleared <= 200; cleared += 4) for (const mode of ['idle', 'focus', 'paused', 'break'] as const) for (let n = 0; n < 12; n++) {
    const kid = n % 4 === 3, seed = (n * 0.61803 + cleared * 0.0137) % 1
    let before = ''
    for (let met = 0; met < 6; met++) {
      const place = at(Math.min(200, cleared + met), mode, n % 2 ? 0 : 23), l = chat(seed, kid, place, met)
      assert.deepEqual(chat(seed, kid, place, met), l, 'asking again gives the same line')
      assert.notEqual(l.text, before)
      before = l.text
      openings.add(l.text.replace(/\d+/g, '#').replaceAll(who(seed, kid).name, 'NAME').replaceAll(who(seed, kid).job, 'JOB').replace(new RegExp(ANIMALS.join('|'), 'gi'), 'ANIMAL'))
      assert.ok(deep(l) <= 3)
      for (const x of lines(l)) {
        assert.ok(x.text.length <= 110, `${x.text.length}: ${x.text}`)
        assert.ok(x.replies.length >= 1 && x.replies.length <= 3)
        for (const t of [x.text, ...x.replies.map((r) => r.say)]) assert.ok(!/[{}]|undefined|NaN|\b0 (left|pieces|bits)/.test(t), t)
        for (const r of x.replies) assert.ok(r.say.length <= 28, r.say)
      }
    }
  }
  assert.ok(openings.size >= 60, `${openings.size} openings`)
  console.log('openings', openings.size)
})
test('people keep their names', () => assert.deepEqual(who(0.42, false), who(0.42, false)))
