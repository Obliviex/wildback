// What makes each city itself: its coastline, streets, hills, colours and landmarks. Everything is worked out from the city's number, so it never changes.
import places from './places.json' with { type: 'json' }

export function raw(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
/** Marisol Bay is the first of them. */
export const CITIES = 120
const FIRST = ['Marisol', 'Alder', 'Tamar', 'Coral', 'Juniper', 'Brisa', 'Heron', 'Saffron', 'Olmo', 'Pebble', 'Wren', 'Laurel', 'Amber', 'Salina', 'Fennel', 'Otter', 'Citron', 'Luna', 'Myrtle', 'Kestrel', 'Clover', 'Solana', 'Thistle', 'Mirto', 'Finch', 'Willow', 'Arena', 'Bramble', 'Plover', 'Verde', 'Hazel', 'Tern', 'Rosemary', 'Dorado', 'Moss', 'Lark', 'Pino', 'Sorrel', 'Marlin', 'Fern']
/** What a city is built on. Only the bays and islands lie by the sea; the lakes, rivers and oases have fresh water, and the rest only a stream or nothing at all. */
export const KINDS = ['bay', 'lake', 'river', 'island', 'valley', 'hill', 'woods', 'oasis'] as const
export type Kind = (typeof KINDS)[number]
const SHORES = ['Bay', 'Cove', 'Harbor', 'Sands', 'Point'] as const
const WORDS: Record<Kind, readonly string[]> = { bay: SHORES, lake: ['Lake', 'Mere', 'Waters'], river: ['River', 'Ford', 'Bridges'], island: ['Island', 'Isle', 'Rock'], valley: ['Valley', 'Vale', 'Glen'], hill: ['Hill', 'Heights', 'Crest'], woods: ['Woods', 'Grove', 'Forest'], oasis: ['Oasis', 'Springs', 'Dunes'] }
/** Where a city is on the planet: the way up there, the way south, and what kind of land it is. */
export const placeOf = (i: number) => places[i] ?? places[0]
export const kindOf = (i: number): Kind => KINDS[placeOf(i)[6]]
const NAMES: string[] = []
for (let i = 0; i < CITIES; i++) {
  const words = WORDS[kindOf(i)]; let n = i ? i + Math.floor(i / 40) : 0
  while (NAMES.includes(`${FIRST[i % 40]} ${words[n % words.length]}`) && n < i + 9) n++
  NAMES.push(`${FIRST[i % 40]} ${words[n % words.length]}`)
}
/** What the cities are called. The second word says what kind of place it is. */
export const cityName = (i: number) => NAMES[i]

/** Sun-faded paint: every colour leans a little towards the same warm grey, so that a whole town belongs together. */
const faded = (hex: string, much: number) => {
  const n = parseInt(hex.slice(1), 16), to = [0xb9, 0xa8, 0x92]
  return '#' + [n >> 16, (n >> 8) & 255, n & 255].map((v, i) => Math.round(v + (to[i] - v) * much).toString(16).padStart(2, '0')).join('')
}
type Look = { walls: string[]; roofs: string[]; trim: string[]; tower: string[]; glass: [string, string]; ledge: string; flat: number }
const LOOKS: Look[] = [
  { walls: ['#fff6e6', '#ffe7c4', '#ffd9b0', '#fbc9a4', '#f7e3b4', '#ffffff', '#ffc9ae', '#cfe8e4', '#ffe08f'], roofs: ['#e8744a', '#d9623f', '#ef8a55', '#c9573d'], trim: ['#2f9c95', '#3b7dbd', '#e2574c', '#f2a63b', '#4b9e5f', '#7566b8'], tower: ['#f3dcb8', '#9fbcc4', '#f0b896', '#f7ecd8'], glass: ['#7cc3cf', '#8ed0d4'], ledge: '#fff3dd', flat: 0.42 },
  // whitewash and sea blue
  { walls: ['#ffffff', '#fbf7ee', '#f4f6f5', '#fffaf0', '#e4eff4'], roofs: ['#3f7fb8', '#5a97c6', '#2f6da6'], trim: ['#2f6da6', '#3f8fc0', '#1f5f8f', '#e0a04a'], tower: ['#ffffff', '#e8f0f4', '#fbf3e2', '#d8e8f0'], glass: ['#5fa3cc', '#86bfdc'], ledge: '#ffffff', flat: 0.78 },
  // sherbet
  { walls: ['#f9c6cc', '#fbdcc0', '#c9e4d2', '#cdd9f0', '#fbe9b2', '#e6cfe8'], roofs: ['#b8606a', '#a9566c', '#c9737a'], trim: ['#ffffff', '#8c5f9e', '#3f8f8a', '#d0587a'], tower: ['#f6cdd2', '#cfe3ea', '#f9e2b8', '#d9cdea'], glass: ['#9cc9d8', '#b9d9e2'], ledge: '#fff4f0', flat: 0.3 },
  // ochre and brick
  { walls: ['#e6b46a', '#d99a5e', '#efc88a', '#c98058', '#f0d6a4', '#dba57c'], roofs: ['#a4492f', '#8f3f2c', '#b85a3a'], trim: ['#3c6a4e', '#7a3d2c', '#2f6a78', '#f3e6c8'], tower: ['#d99a6a', '#e9c48c', '#c47c58', '#efdcb4'], glass: ['#6fa8a4', '#8cbcb2'], ledge: '#f3dfb8', flat: 0.35 },
  // painted timber, steep and bright
  { walls: ['#c8493c', '#e0b23f', '#f2ede0', '#4f7f8f', '#6f9a63', '#d9794a'], roofs: ['#4c5560', '#5f6a72', '#3f4a55'], trim: ['#ffffff', '#fbf4e4', '#ffffff', '#f3e2b8'], tower: ['#e9e2d2', '#8fa9b0', '#d8b060', '#c56a54'], glass: ['#7fb0bd', '#9cc4cc'], ledge: '#f6f1e4', flat: 0.08 },
  // warm sandstone
  { walls: ['#ecd3ac', '#e2c396', '#f3e0c0', '#d8b48c', '#f0cfb0'], roofs: ['#c98f62', '#b87c54', '#d6a274'], trim: ['#2f8f8a', '#1f7a80', '#a85a3c', '#4a8f9c'], tower: ['#ead2aa', '#dcbb8e', '#f3e3c6', '#cfa884'], glass: ['#5fb0ac', '#7fc4bc'], ledge: '#f8ead0', flat: 0.88 },
]
for (const l of LOOKS) { l.walls = l.walls.map((c) => faded(c, 0.14)); l.roofs = l.roofs.map((c) => faded(c, 0.2)); l.trim = l.trim.map((c) => faded(c, 0.3)); l.tower = l.tower.map((c) => faded(c, 0.18)); l.ledge = faded(l.ledge, 0.12); l.glass = [faded(l.glass[0], 0.3), faded(l.glass[1], 0.25)] }
type Land = { grass: [string, string, string]; lush: [string, string]; sand: string; wet: string; path: string; clay: string; rock: string }
const GOLD: Land = { grass: ['#efbe58', '#e5ad4a', '#f5cb70'], lush: ['#bdb052', '#97994a'], sand: '#ecd09c', wet: '#cfb48e', path: '#ecc48e', clay: '#dfa878', rock: '#c9a58c' }
const LANDS: Land[] = [
  GOLD,
  { ...GOLD, grass: ['#b9bd5a', '#a6b04e', '#cbc76a'], lush: ['#93a34b', '#7b9244'] }, // green meadows
  { ...GOLD, grass: ['#e6cf86', '#dcc276', '#efdc9c'], lush: ['#b9b868', '#9aa35a'], sand: '#f3e6cc', wet: '#d8c8aa', path: '#eedcb6', rock: '#cfc2b0' }, // straw and white sand
  { ...GOLD, grass: ['#d9b058', '#c79c4c', '#e4c06c'], lush: ['#a3a04c', '#868f46'], sand: '#e8bd98', wet: '#c99e80', path: '#e2ae88', clay: '#d68f68', rock: '#bd8a74' }, // rose sand and red earth
  { ...GOLD, grass: ['#cbbd62', '#b8ac54', '#d8ca78'], lush: ['#94a04e', '#768a46'], sand: '#cdbda6', wet: '#a3927c', path: '#cdb492', clay: '#b08a70', rock: '#8f8078' }, // dark island sand
  { ...GOLD, grass: ['#9db455', '#8aa54b', '#b4c069'], lush: ['#7f9a48', '#678440'], sand: '#d5c39a', wet: '#a99a78', path: '#d9c19a', clay: '#a88f6c', rock: '#a39c8c' }, // 5: wet green
  { ...GOLD, grass: ['#7f9a4c', '#6e8b45', '#98a85a'], lush: ['#5f7f3e', '#4d6e38'], sand: '#b9a67c', wet: '#8d7c5e', path: '#c2a57c', clay: '#8f7355', rock: '#8d8a7c' }, // 6: under the trees
  { ...GOLD, grass: ['#efd29a', '#e8c486', '#f5dcaa'], lush: ['#a9b057', '#8a9c49'], sand: '#f0d29c', wet: '#c9a676', path: '#e6bf8a', clay: '#d99a62', rock: '#c78f66' }, // 7: desert
  { ...GOLD, grass: ['#a8b060', '#93a055', '#bcbd72'], lush: ['#7f9650', '#6a8446'], sand: '#cfc2a4', wet: '#a89c82', path: '#d3bf9e', clay: '#a99a84', rock: '#98958e' }, // 8: mountain meadow
]
/** Shares of oak, blossom and cypress in town, the rest being pine; then the two blossom colours. */
type Grove = { oak: number; blossom: number; cypress: number; bloom: [string, string] }
const GROVES: Grove[] = [
  { oak: 0.34, blossom: 0.21, cypress: 0.2, bloom: ['#cc8398', '#f1adb6'] },
  { oak: 0.2, blossom: 0.36, cypress: 0.1, bloom: ['#8d78b8', '#b9a4dc'] },
  { oak: 0.14, blossom: 0.12, cypress: 0.46, bloom: ['#d8b04a', '#f2d47a'] },
  { oak: 0.5, blossom: 0.2, cypress: 0.06, bloom: ['#d9cfc4', '#fbf4ea'] },
  { oak: 0.16, blossom: 0.14, cypress: 0.12, bloom: ['#c9653f', '#ee9a62'] },
]
/** Groves that belong to one kind of land. */
const LAND: Partial<Record<Kind, { land: number[]; grove: Partial<Grove>; looks: number[] }>> = {
  lake: { land: [5, 1], grove: { oak: 0.42, cypress: 0.12 }, looks: [4, 1, 2] }, river: { land: [5, 0, 1], grove: { oak: 0.5, blossom: 0.24, cypress: 0.1 }, looks: [3, 2, 0] }, island: { land: [2, 4, 3], grove: { cypress: 0.3 }, looks: [1, 2, 5] },
  valley: { land: [8, 1], grove: { oak: 0.2, blossom: 0.14, cypress: 0.06 }, looks: [4, 0, 3] }, hill: { land: [0, 3], grove: { oak: 0.16, blossom: 0.14, cypress: 0.52 }, looks: [5, 3, 0] }, woods: { land: [6], grove: { oak: 0.55, blossom: 0.1, cypress: 0.05 }, looks: [4, 3] }, oasis: { land: [7], grove: { oak: 0.1, blossom: 0.3, cypress: 0.2 }, looks: [5, 1] },
}
export type Streets = 'marisol' | 'grid' | 'fan' | 'rings' | 'winding' | 'own'
/** The water a city is built around, other than the sea: the middle of it, how far it reaches east and south, and how uneven its edge is. */
export type Pool = { x: number; z: number; a: number; b: number; wob: number; ph: number }
export type Hall = 'church' | 'glasshouse' | 'clock' | 'wheel'
export type Hill = 'castle' | 'aqueduct' | 'windmills' | 'stones'

/** What every kind of land shares; each then changes what it must. */
const BASE = {
  kind: 'bay' as Kind, pool: { x: 0, z: 0, a: 1, b: 1, wob: 0, ph: 0 } as Pool, /** The stream runs from one of these to the other. */ from: -106, to: 999, /** How wide the sand is, and how far out and how deep the water gets. */ beach: 9.5, /** How far from the water the promenade runs. */ edge: 12.5, shelf: 30, deep: 9.6,
  /** Whether there is a shore at all, water big enough to swim in, water to sail on, and open sea. */ wet: true, swim: true, sail: true, sea: true, /** Up in the hills, how far out the wild land starts. */ wild: 62, crest: { x: 0, z: 0 },
}
export function planFor(city: number) {
  const at = placeOf(city), up = [at[0], at[1], at[2]], south = [at[3], at[4], at[5]], east = [up[1] * south[2] - up[2] * south[1], up[2] * south[0] - up[0] * south[2], up[0] * south[1] - up[1] * south[0]], turned = [east, up, south]
  if (!city) return {
    ...BASE, turned, city, salt: 0, shift: 0, mid: 16, wave: 3.5, freq: 0.07, phase: 0, curve: 7, cap: 99, stream: -19, bend: 3.5, twist: 0.09, lean: 0, out: 0, side: 1,
    hillFrom: 58, hillTo: 98, hillUp: 9, hillRough: 9, light: { x: 74, z: 21 }, islet: false, piers: 1,
    streets: 'marisol' as Streets, hall: 'church' as Hall, hill: 'castle' as Hill, look: LOOKS[0], land: LANDS[0], grove: GROVES[0], houseTall: 3.4, towers: 15, tall: 13,
  }
  const r = raw(city * 9973 + 17), between = (a: number, b: number) => a + r() * (b - a), kind = kindOf(city), word = kind === 'bay' ? cityName(city).split(' ')[1] as (typeof SHORES)[number] : 'Bay', side = r() < 0.5 ? -1 : 1
  const [mid, curve, wave, cap] = {
    Bay: [between(14.5, 18), between(5, 9), between(2, 4), 5], Cove: [between(13, 16), between(12, 17), between(0.8, 2), 3.5], Harbor: [between(16, 19), between(4, 8), between(0.8, 2), 5],
    Sands: [between(15, 18), between(0, 2.4), between(1.2, 3), 5], Point: [between(22, 25), between(-8, -5), between(0.8, 2), 4],
  }[word]
  const freq = between(0.045, 0.085), phase = between(0, 6.28), islet = word === 'Harbor' || (word === 'Point' && r() < 0.5), lx = islet ? between(48, 56) : side * between(68, 75)
  const shore = mid + wave * Math.sin(lx * freq + phase) + curve * Math.min((lx / 45) ** 2, cap), hillFrom = between(46, 64), sky = [[7, 6], [13, 10], [20, 14]][Math.floor(city / 2) % 3]
  const plan = {
    ...BASE, turned, kind, city, salt: city * 7919, shift: city * 31.7, mid, wave, freq, phase, curve, cap, stream: -side * between(17, 31), bend: between(2, 5.5), twist: between(0.05, 0.11), lean: between(0, 6.28), out: Math.max(0, mid - 16), side,
    hillFrom, hillTo: hillFrom + between(30, 42), hillUp: between(4, 14), hillRough: between(6, 14), light: { x: lx, z: islet ? shore + 17 : shore - 10.7 }, islet, piers: word === 'Harbor' ? 3 : 1,
    streets: (['fan', 'grid', 'winding', 'rings'] as const)[(city + Math.floor(city / 4) - 1) % 4] as Streets,
    hall: (['wheel', 'clock', 'glasshouse', 'church'] as const)[(city - 1 + Math.floor(city / 12)) % 4] as Hall,
    hill: (['aqueduct', 'windmills', 'castle', 'stones'] as const)[(city - 1 + Math.floor(city / 8)) % 4] as Hill,
    look: LOOKS[(city + Math.floor(city / 6)) % 6], land: LANDS[(city * 2 + Math.floor(city / 5)) % 5], grove: GROVES[(city + Math.floor(city / 5)) % 5],
    houseTall: between(2.4, 4.4), towers: sky[0], tall: sky[1],
  }
  if (kind === 'bay') return plan
  const own = LAND[kind]!, n = Math.floor(city / 3)
  Object.assign(plan, { islet: false, streets: 'own', out: 0, wave: between(1.5, 3.5), curve: 0, cap: 0, look: LOOKS[own.looks[n % own.looks.length]], land: LANDS[own.land[n % own.land.length]], grove: { ...plan.grove, ...own.grove } })
  const pool = (x: number, z: number, a: number, b: number, wob: number) => { plan.pool = { x, z, a, b, wob, ph: between(0, 6.28) } }
  switch (kind) {
    case 'lake': pool(between(-20, 20), between(14, 24), between(36, 47), between(25, 31), between(0.05, 0.13)); Object.assign(plan, { mid: plan.pool.z - plan.pool.b, stream: plan.pool.x - side * between(8, 16), sea: false, edge: 9, beach: between(3, 6), shelf: 22, deep: 8, hillFrom: 60, hillTo: 104, hillUp: between(9, 20), wild: 70 }); break
    // `mid` is the middle of the river and `b` half its width
    case 'river': pool(0, between(10, 20), 999, between(17.5, 20), 0); Object.assign(plan, { mid: plan.pool.z - plan.pool.b, wave: between(5, 11), freq: between(0.024, 0.036), sea: false, sail: false, edge: 8, beach: 2.5, shelf: 15, deep: 5.5, hillFrom: 62, hillTo: 104, hillUp: between(5, 12), wild: 74, stream: -side * between(40, 56), bend: between(1.5, 3) }); break
    case 'island': pool(0, -6, between(66, 74), between(62, 70), between(0.05, 0.12)); Object.assign(plan, { mid: plan.pool.z + plan.pool.b, from: 1, to: 0, out: plan.pool.z + plan.pool.b - 16, edge: 11, beach: between(5, 9), hillUp: between(9, 15), crest: { x: -side * between(14, 26), z: between(-34, -22) }, wild: 999, towers: Math.min(plan.towers, 9), tall: Math.min(plan.tall, 9) }); break
    case 'valley': Object.assign(plan, { mid: 46, wet: false, sea: false, swim: false, sail: false, to: 106, stream: side * between(0, 9), bend: between(6, 11), twist: between(0.035, 0.055), hillFrom: 20, hillTo: 82, hillUp: between(20, 29), hillRough: between(6, 10), wild: 60, towers: 6, tall: 8, houseTall: between(2, 3) }); break
    case 'hill': Object.assign(plan, { mid: 46, wet: false, sea: false, swim: false, sail: false, from: 1, to: 0, hillUp: between(14, 19), hillRough: 5, crest: { x: between(-6, 6), z: between(-14, -4) }, wild: 78, towers: 8, tall: 7, houseTall: between(2.4, 3.6) }); break
    case 'woods': Object.assign(plan, { mid: 46, wet: false, sea: false, swim: false, sail: false, to: 106, stream: -side * between(14, 26), bend: between(7, 12), twist: between(0.04, 0.06), hillUp: between(3, 7), hillRough: 6, wild: 30, towers: 4, tall: 6, houseTall: between(1.6, 2.4) }); break
    case 'oasis': pool(between(-10, 10), between(2, 10), between(17, 22), between(14, 18), between(0.08, 0.16)); Object.assign(plan, { mid: plan.pool.z - plan.pool.b, sea: false, sail: false, from: 1, to: 0, edge: 8, beach: 5, shelf: 10, deep: 3.4, hillUp: between(8, 13), hillRough: between(7, 11), wild: 74, towers: 6, tall: 7, houseTall: between(1.6, 2.8) }); break
  }
  return plan
}
/** The city that is standing now. */
export const plan = planFor(0)
export const usePlan = (city: number) => { Object.assign(plan, planFor(city)) }
