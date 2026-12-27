import assert from 'node:assert/strict'
import test from 'node:test'
import { FAVOURS, KID_LEADS, LEADS, KID_MEETINGS, MEETINGS, SCENES } from '../src/scenes.ts'
import { chat, favourOf, keyOf, who, type Line, type Place } from '../src/talk.ts'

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
/** Everything you could ever say to somebody, found by going down every road. */
const choices = (l: Line, all = new Set<string>(), seen = new Set<string>(), deep = 0) => { for (const r of l.replies) { all.add(r.say); if (r.then && deep < 6 && !seen.has(r.say)) { seen.add(r.say); const x = r.then(); check(x); choices(x, all, seen, deep + 1) } } return all }
test('everybody gives you things to say that nobody else does', () => {
  const p = { ...at(60), city: 'Olive Point' }, sets = Array.from({ length: 84 }, (_, i) => choices(chat(i, i % 7 === 3, p, 0))), many = new Map<string, number>()
  for (const s of sets) for (const c of s) many.set(c, (many.get(c) ?? 0) + 1)
  const own = sets.map((s) => [...s].filter((c) => many.get(c) === 1).length)
  let same = 0; sets.forEach((a, i) => sets.forEach((b, j) => { if (j > i) same = Math.max(same, [...a].filter((c) => b.has(c)).length / Math.min(a.size, b.size)) }))
  own.sort((a, b) => a - b)
  console.log('choices only they have: least', own[0], 'middle', own[42], 'most', own[83], '| most alike', same.toFixed(2), '| most said', [...many].sort((a, b) => b[1] - a[1]).slice(0, 3))
  assert.ok(own[0] >= 2, `${own[0]}`)
  assert.ok(Math.max(...many.values()) <= 30)
})
test('talks are built differently: how many choices, how long, and how they begin', () => {
  const shapes = new Set<string>(), long: number[] = [], seen = new Set<string>()
  for (let i = 0; i < 84; i++) {
    const kid = i % 7 === 3, said = talkOut(chat(i, kid, { ...at(60), city: 'Olive Point' }, 0), dicer(5 + i))
    shapes.add(said.map((l) => l.replies.length).join('')); long.push(said.length); seen.add(said.map((l) => l.text).join('|'))
  }
  long.sort((a, b) => a - b)
  console.log('shapes', shapes.size, 'lengths', long[0], long[42], long[83])
  assert.equal(seen.size, 84); assert.ok(shapes.size > 50, `${shapes.size}`); assert.ok(long[83] >= long[0] + 4)
})
test('a favour is asked, remembered, paid for once, and then never asked again', () => {
  let asked = 0
  for (let i = 0; i < 84; i++) {
    const kid = i % 7 === 3, p = at(60), n = favourOf(i, kid, p)
    if (n === null) continue
    asked++
    let l = chat(i, kid, p, 1) // the second time they come straight out with it
    assert.equal(l.text, FAVOURS[n].ask)
    l = l.replies[0].then!(); check(l)
    assert.deepEqual(l.took, { key: keyOf(p.city, i), i: n })
    const wait = chat(i, kid, { ...p, errand: { key: keyOf(p.city, i), i: n, left: 2 } }, 2); check(wait)
    assert.ok(!wait.gift)
    const done = chat(i, kid, { ...p, errand: { key: keyOf(p.city, i), i: n, left: 0 } }, 3); check(done)
    assert.equal(done.gift, FAVOURS[n].pay); assert.equal(done.paid, keyOf(p.city, i))
    assert.equal(favourOf(i, kid, { ...p, helped: [keyOf(p.city, i)] }), null)
  }
  assert.ok(asked >= 8 && asked <= 30, `${asked}`)
})
test('every line in every life fits and has work behind it', async () => {
  const L = await import('../src/lives.ts'); assert.equal(LEADS.length, L.STORIES.length); assert.equal(KID_LEADS.length, L.KID_STORIES.length); assert.equal(SCENES.length, 36); assert.equal(MEETINGS.length, 36); assert.equal(KID_MEETINGS.length, 12); const all = [L.STORIES, L.KID_STORIES, L.TOPICS, L.KID_TOPICS, L.WORK, L.DREAMS, L.KID_DREAMS, L.NATURES, L.KID_NATURES]
  JSON.stringify(all, (_k, v) => { if (typeof v === 'string') assert.ok(v.length <= 180, `${v.length}: ${v}`); return v })
  for (let i = 0; i < 84; i++) for (const c of ['A', 'Bb', 'Olive Point']) assert.ok(L.WORK[who(i, i % 7 === 3, c).job])
})
