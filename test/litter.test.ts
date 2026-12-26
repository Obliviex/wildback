import assert from 'node:assert/strict'
import test from 'node:test'
import { makeJunk, type Bit } from '../src/world/junk.ts'
import * as L from '../src/world/layout.ts'

const all = (j: ReturnType<typeof makeJunk>) => j.loose.near(0, 0, 140).sort((a, b) => a.id - b.id)
const plain = (l: Bit[]) => JSON.stringify(l.map(({ id, name, x, z, h, size }) => [id, name, x, z, h, size]))

test('litter keeps its numbers and stays within reach in every city tried', () => {
  for (const city of [0, 7, 37, 119]) {
    L.buildCity(city)
    const first = makeJunk(), bits = all(first)
    assert.equal(plain(bits), plain(all(makeJunk())), `city ${city} changed`)
    assert.equal(bits.length, first.loose.total)
    assert.ok(bits.length > 4000, `city ${city} has only ${bits.length}`)
    assert.ok(bits.every((b) => b.size > 0.005 && b.size < 0.6 && Number.isFinite(b.h) && !L.blocked(b.x, b.z, 0)))
  }
})

test('litter that was picked up is gone until it is given back', () => {
  L.buildCity(0)
  const j = makeJunk(), before = all(j), b = before[500], held = j.loose.take(b.id)
  assert.equal(held.name, b.name)
  assert.ok(!j.loose.near(b.x, b.z, 1).some((o) => o.id === b.id))
  j.loose.setTaken([before[3].id, before[9].id, 999999])
  assert.equal(all(j).length, before.length - 2)
  j.loose.setTaken([])
  assert.equal(plain(all(j)), plain(before))
})
