// Where everything in Marisol Bay stands. It is worked out from fixed seeds, so it is the same every time.
import { coast, height, rng, streamX } from './globe.ts'

export type Spot = { x: number; z: number }
export const PLAZA = { x: 6, z: -10, r: 6.5 }
export const FACTORY = { x: 66, z: -42 }
export const LIGHTHOUSE = { x: 74, z: 21 }
export const RIG = { x: 20, z: 50 }
export const RUIN = { x: -40, z: -72 }
export const CHURCH = { x: -3, z: -41 }
export const PIER = { x: -5, z: 20 }

const promenade: Spot[] = []
for (let x = -76; x <= 62; x += 6) promenade.push({ x, z: coast(x) - 12.5 })
export const ROADS: Spot[][] = [
  promenade,
  [{ x: 6, z: coast(6) - 12.5 }, { x: 6, z: -10 }, { x: 8, z: -29 }, { x: 10, z: -46 }, { x: 8, z: -62 }],
  [{ x: -78, z: -4 }, { x: -47, z: -11 }, { x: -18, z: -13 }, { x: 6, z: -10 }, { x: 30, z: -13 }, { x: 50, z: -8 }, { x: 74, z: 0 }],
  [{ x: -74, z: -27 }, { x: -36, z: -31 }, { x: 8, z: -29 }, { x: 34, z: -27 }, { x: 58, z: -25 }, { x: 76, z: -22 }],
  [{ x: 30, z: -13 }, { x: 34, z: -27 }, { x: 32, z: -48 }],
  [{ x: -36, z: -31 }, { x: -38, z: -12 }, { x: -38, z: coast(-38) - 12.5 }],
  [{ x: -58, z: -48 }, { x: -36, z: -50 }, { x: 10, z: -46 }, { x: 32, z: -48 }, { x: 46, z: -50 }],
  [{ x: -62, z: coast(-62) - 12.5 }, { x: -61, z: -7 }, { x: -58, z: -28 }, { x: -58, z: -48 }],
  [{ x: 56, z: coast(56) - 12.5 }, { x: 56, z: -6 }, { x: 58, z: -25 }],
]
export function roadDistance(x: number, z: number) {
  let best = 1e9
  for (const road of ROADS) for (let i = 1; i < road.length; i++) {
    const a = road[i - 1], b = road[i], dx = b.x - a.x, dz = b.z - a.z
    const t = Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz)))
    best = Math.min(best, Math.hypot(x - a.x - dx * t, z - a.z - dz * t))
  }
  return best
}
const plaza = (x: number, z: number) => Math.hypot(x - PLAZA.x, z - PLAZA.z)

export type House = Spot & { turn: number; w: number; d: number; floors: number; seed: number }
export const TOWERS: (Spot & { floors: number; r: number })[] = [
  { x: -30, z: -21.5, floors: 6, r: 4 }, { x: 19.5, z: -21, floors: 8, r: 4.4 }, { x: 40, z: -18.5, floors: 6, r: 3.8 },
  { x: -7, z: -21.5, floors: 7, r: 4 }, { x: 21, z: -38, floors: 6, r: 4 },
  { x: -49, z: -20, floors: 10, r: 4.4 }, { x: -69, z: -16, floors: 7, r: 4 }, { x: 46, z: -38, floors: 11, r: 4.6 }, { x: 20, z: -57, floors: 12, r: 4.8 }, { x: -5, z: -57, floors: 9, r: 4.2 },
  { x: -28, z: -40, floors: 9, r: 4.3 }, { x: -48, z: -39, floors: 13, r: 4.8 }, { x: 66, z: -12, floors: 8, r: 4.2 }, { x: 43, z: -59, floors: 9, r: 4.3 }, { x: -68, z: -38, floors: 8, r: 4 },
]
const solid: (Spot & { r: number })[] = [
  ...TOWERS.map((t) => ({ x: t.x, z: t.z, r: t.r + 1 })),
  { ...FACTORY, r: 9.5 }, { ...LIGHTHOUSE, r: 4 }, { ...CHURCH, r: 6 }, { ...RUIN, r: 7.5 },
]
export const HOUSES: House[] = []
{
  const rand = rng(41)
  for (const road of ROADS) for (let i = 1; i < road.length; i++) {
    const a = road[i - 1], b = road[i], len = Math.hypot(b.x - a.x, b.z - a.z), dx = (b.x - a.x) / len, dz = (b.z - a.z) / len
    for (let s = 3; s < len; s += 3) for (const side of [-1, 1]) {
      const x = a.x + dx * s - dz * side * 5.2, z = a.z + dz * s + dx * side * 5.2
      if (road === promenade && side === 1) continue // keep the beach open
      const w = 4.2 + rand() * 1.4
      if (roadDistance(x, z) < 4.4 || plaza(x, z) < 10.5 || Math.abs(x - streamX(z)) < 6 || coast(x) - z < 9) continue
      if (solid.some((o) => Math.hypot(o.x - x, o.z - z) < o.r + 3.4)) continue
      if (rand() < 0.16) continue // gaps become little parks
      HOUSES.push({ x, z, w, d: 4.2, floors: 1 + Math.floor(rand() * 3.4), turn: Math.atan2(dz * side, -dx * side), seed: Math.floor(rand() * 1e6) })
      solid.push({ x, z, r: 3.1 })
    }
  }
}
export const blocked = (x: number, z: number, room = 0) => solid.some((o) => Math.hypot(o.x - x, o.z - z) < o.r + room)

/** Where the opening film clears its one piece of rubbish. The blossom tree that grows there stays for good. */
export const GIFT: Spot = { x: 2, z: 1 }

// ---- Rubbish: one piece for each minute of focus ----
export const PIECES = 200
/** Marisol Bay is the first of them. */
export const CITIES = 120
export const WORLD = CITIES * PIECES
const FIRST = ['Marisol', 'Alder', 'Tamar', 'Coral', 'Juniper', 'Brisa', 'Heron', 'Saffron', 'Olmo', 'Pebble', 'Wren', 'Laurel', 'Amber', 'Salina', 'Fennel', 'Otter', 'Citron', 'Luna', 'Myrtle', 'Kestrel', 'Clover', 'Solana', 'Thistle', 'Mirto', 'Finch', 'Willow', 'Arena', 'Bramble', 'Plover', 'Verde', 'Hazel', 'Tern', 'Rosemary', 'Dorado', 'Moss', 'Lark', 'Pino', 'Sorrel', 'Marlin', 'Fern']
const KIND = ['Bay', 'Cove', 'Harbor', 'Sands', 'Point']
/** What the cities are called, starting with Marisol Bay. */
export const cityName = (i: number) => `${FIRST[i % 40]} ${KIND[(i + Math.floor(i / 40)) % 5]}`
export type Junk = Spot & { id: number; kind: number; h: number; turn: number; tilt: number; size: number }
export const JUNK: Junk[] = []
/** Keeps the film's last shot open: nothing right beside the tire, or between it and the camera. */
const inShot = (x: number, z: number) => { const dx = x - GIFT.x, dz = z - GIFT.z, d = Math.hypot(dx, dz), a = Math.atan2(dx, dz); return d < 5 || (d < 17 && a > -0.15 && a < 0.8) }
{
  const rand = rng(7)
  let gap = 9
  for (let tries = 0; JUNK.length < PIECES && tries < 60000; tries++) {
    if (tries % 600 === 599) gap *= 0.94
    const r = 86 * Math.sqrt(rand()), a = rand() * Math.PI * 2, x = r * Math.cos(a), z = r * Math.sin(a)
    const d = coast(x) - z
    if (d < -20 || blocked(x, z, 0.8) || plaza(x, z) < 3 || inShot(x, z)) continue
    if (JUNK.some((j) => Math.hypot(j.x - x, j.z - z) < gap)) continue
    const afloat = d < 1
    const kind = afloat ? [0, 1, 5, 8, 2][Math.floor(rand() * 5)] : Math.floor(rand() * 10)
    JUNK.push({ id: JUNK.length, x, z, kind, h: afloat ? 0.02 : height(x, z), turn: rand() * 6.28, tilt: (rand() - 0.5) * 0.5, size: 0.95 + rand() * 0.4 })
  }
}

/** The next piece to clear: the closest one left to where you chose to work. */
export function nextPiece(cleared: ReadonlySet<number>, from: Spot): Junk | undefined {
  let best: Junk | undefined, far = Infinity
  for (const j of JUNK) {
    if (cleared.has(j.id)) continue
    const d = Math.hypot(j.x - from.x, j.z - from.z)
    if (d < far) { far = d; best = j }
  }
  return best
}
