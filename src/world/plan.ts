// What makes each city itself: its coastline, streets, hills, colours and landmarks. Everything is worked out from the city's number, so it never changes.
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
const KIND = ['Bay', 'Cove', 'Harbor', 'Sands', 'Point'] as const
const kindOf = (i: number) => KIND[(i + Math.floor(i / 40)) % 5]
/** What the cities are called. The second word is also the shape of the coast. */
export const cityName = (i: number) => `${FIRST[i % 40]} ${kindOf(i)}`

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
export type Streets = 'marisol' | 'grid' | 'fan' | 'rings' | 'winding'
export type Hall = 'church' | 'glasshouse' | 'clock' | 'wheel'
export type Hill = 'castle' | 'aqueduct' | 'windmills' | 'stones'

export function planFor(city: number) {
  if (!city) return {
    city, salt: 0, shift: 0, mid: 16, wave: 3.5, freq: 0.07, phase: 0, curve: 7, cap: 99, stream: -19, bend: 3.5, twist: 0.09, lean: 0, out: 0, side: 1,
    hillFrom: 58, hillTo: 98, hillUp: 9, hillRough: 9, light: { x: 74, z: 21 }, islet: false, piers: 1,
    streets: 'marisol' as Streets, hall: 'church' as Hall, hill: 'castle' as Hill, look: LOOKS[0], land: LANDS[0], grove: GROVES[0], houseTall: 3.4, towers: 15, tall: 13,
  }
  const r = raw(city * 9973 + 17), between = (a: number, b: number) => a + r() * (b - a), kind = kindOf(city), side = r() < 0.5 ? -1 : 1
  const [mid, curve, wave, cap] = {
    Bay: [between(14.5, 18), between(5, 9), between(2, 4), 5], Cove: [between(13, 16), between(12, 17), between(0.8, 2), 3.5], Harbor: [between(16, 19), between(4, 8), between(0.8, 2), 5],
    Sands: [between(15, 18), between(0, 2.4), between(1.2, 3), 5], Point: [between(22, 25), between(-8, -5), between(0.8, 2), 4],
  }[kind]
  const freq = between(0.045, 0.085), phase = between(0, 6.28), islet = kind === 'Harbor' || (kind === 'Point' && r() < 0.5), lx = islet ? between(48, 56) : side * between(68, 75)
  const shore = mid + wave * Math.sin(lx * freq + phase) + curve * Math.min((lx / 45) ** 2, cap), hillFrom = between(46, 64), sky = [[7, 6], [13, 10], [20, 14]][Math.floor(city / 2) % 3]
  return {
    city, salt: city * 7919, shift: city * 31.7, mid, wave, freq, phase, curve, cap, stream: -side * between(17, 31), bend: between(2, 5.5), twist: between(0.05, 0.11), lean: between(0, 6.28), out: Math.max(0, mid - 16), side,
    hillFrom, hillTo: hillFrom + between(30, 42), hillUp: between(4, 14), hillRough: between(6, 14), light: { x: lx, z: islet ? shore + 17 : shore - 10.7 }, islet, piers: kind === 'Harbor' ? 3 : 1,
    streets: (['fan', 'grid', 'winding', 'rings'] as const)[(city + Math.floor(city / 4) - 1) % 4] as Streets,
    hall: (['wheel', 'clock', 'glasshouse', 'church'] as const)[(city - 1 + Math.floor(city / 12)) % 4] as Hall,
    hill: (['aqueduct', 'windmills', 'castle', 'stones'] as const)[(city - 1 + Math.floor(city / 8)) % 4] as Hill,
    look: LOOKS[(city + Math.floor(city / 6)) % 6], land: LANDS[(city * 2 + Math.floor(city / 5)) % 5], grove: GROVES[(city + Math.floor(city / 5)) % 5],
    houseTall: between(2.4, 4.4), towers: sky[0], tall: sky[1],
  }
}
/** The city that is standing now. */
export const plan = planFor(0)
export const usePlan = (city: number) => { Object.assign(plan, planFor(city)) }
