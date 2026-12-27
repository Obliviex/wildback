import assert from 'node:assert/strict'
import test from 'node:test'
import { PerspectiveCamera, Vector3 } from 'three'
import { CLOSE, doing, judge, PAGES, record, type Entry } from '../src/wildlife.ts'
import { makeCreatures, RETURNS, type Species } from '../src/world/creatures.ts'
import { makeFraming } from '../src/world/framing.ts'
import { floorAt, buildCity } from '../src/world/layout.ts'
import { R, toWorld } from '../src/world/globe.ts'
import { lookFrom } from '../src/world/heal.ts'

test('every animal has a page in the wildlife book, with something to catch it doing', () => {
  for (const { kind } of RETURNS) { assert.ok(PAGES[kind].fact && PAGES[kind].where, kind); assert.ok(Object.keys(PAGES[kind].moments).length, kind) }
})
test('a close photo of an animal that faces you gets three stars, and a tip says what is missing', () => {
  assert.deepEqual(judge({ share: 0.4, face: 0.5, whole: true }), { stars: 3, tip: '' })
  assert.equal(judge({ share: CLOSE / 2, face: 0.5, whole: true }).stars, 2)
  assert.match(judge({ share: 0.4, face: -0.9, whole: true }).tip, /turn/)
  assert.equal(judge({ share: 0.05, face: -1, whole: false }).stars, 1)
})
test('the book keeps the best photo and never forgets a moment', () => {
  const book: Partial<Record<Species, Entry>> = {}
  assert.deepEqual(record(book, 'fox', 1, 2, ['look']), { first: true, best: true, news: ['look'] })
  assert.deepEqual(record(book, 'fox', 2, 1, ['look', 'walk']), { first: false, best: false, news: ['walk'] })
  assert.deepEqual(book.fox, { photo: 1, stars: 2, moments: ['look', 'walk'], count: 2 })
  assert.equal(record(book, 'fox', 3, 3, []).best, true)
  assert.equal(book.fox!.photo, 3)
  book.fox!.photo = 0 // its photos were all deleted
  assert.equal(record(book, 'fox', 9, 1, []).best, true)
})
test('only moments that belong to an animal count', () => {
  const b = { play: 0, feed: 1, moving: 0, high: 0, path: null }
  assert.deepEqual(doing('deer', b, 0, 3), ['eat'])
  assert.deepEqual(doing('gull', b, 0, 3), ['rest'])
  assert.deepEqual(doing('whale', { ...b, high: 0.6 }, 2, 60), ['leap'])
})
test('the camera names the animal in the frame, unless something hides it', () => {
  buildCity(0)
  const life = makeCreatures(), cats = life.flocks.find((f) => f.kind === 'cat')!, camera = new PerspectiveCamera(60, 1.6, 0.06, 6000)
  let hidden = false
  const find = makeFraming(life.flocks, { ask() {}, sees: () => !hidden }), x = cats.list[0].home.x, z = cats.list[0].home.z
  for (const f of life.flocks) for (const b of f.list) b.shown = 0
  Object.assign(cats.list[0], { shown: 1, x, z, tx: x, tz: z, wait: 9, turn: 0 })
  const from = (a: number, away = 0) => {
    const ex = x + Math.sin(a) * 1.6, ez = z + Math.cos(a) * 1.6
    toWorld(ex, ez, floorAt(x, z) + 0.8, camera.position); camera.up.copy(camera.position).add(new Vector3(0, R, 0)).normalize()
    camera.lookAt(toWorld(x, z, floorAt(x, z) + 0.2, new Vector3())); camera.rotateY(away); camera.updateMatrixWorld(); camera.updateProjectionMatrix(); lookFrom(camera, 15)
    life.step(1e-4, 0, null, camera)
    return find(camera, 1200, 750, 0)
  }
  const front = from(0)!, behind = from(Math.PI)!
  assert.equal(front.kind, 'cat'); assert.ok(front.whole && front.share > CLOSE)
  assert.ok(front.face > 0.5 && behind.face < -0.5, `${front.face} ${behind.face}`)
  assert.equal(from(0, 1.5), null)
  hidden = true
  assert.equal(from(0), null)
})
