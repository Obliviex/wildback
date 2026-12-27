// What the wildlife book knows: every animal, where to find it, what to catch it doing, and how good a photo of it is.
import type { Species } from './world/creatures.ts'

export type Moment = 'eat' | 'play' | 'look' | 'walk' | 'fly' | 'rest' | 'leap' | 'group'
export type Page = { name: string; where: string; fact: string; moments: Partial<Record<Moment, string>> }
export const PAGES: Record<Species, Page> = {
  gull: { name: 'Seagull', where: 'On the beach, and in the sky over the shore.', fact: 'Some gulls patter their feet on the grass to bring worms up to the top.', moments: { fly: 'Flying', rest: 'Standing on the beach', group: 'Two in one photo' } },
  rabbit: { name: 'Rabbit', where: 'On the grass between the houses, not far from the beach.', fact: 'A happy rabbit leaps up and twists in the air. That jump is called a binky.', moments: { eat: 'Nibbling grass', play: 'Racing around', group: 'Two in one photo' } },
  songbird: { name: 'Songbird', where: 'Look up. They circle over the houses and the trees.', fact: 'Many songbirds learn their songs by listening to grown-up birds.', moments: { fly: 'Flying', group: 'Two in one photo' } },
  cat: { name: 'Cat', where: 'Around the houses.', fact: 'A cat that blinks slowly at you feels calm. Blink slowly back, and it may do it again.', moments: { look: 'Looking at you', play: 'Racing around', walk: 'Out for a stroll' } },
  squirrel: { name: 'Red squirrel', where: 'On the ground near the trees.', fact: 'Red squirrels hide food for the winter. Seeds they forget can grow into new trees.', moments: { eat: 'Having a snack', play: 'Racing around', walk: 'Hopping along' } },
  fox: { name: 'Fox', where: 'Away from the sea, where the town gets quiet.', fact: 'A fox can hear a mouse moving underneath the snow.', moments: { look: 'Looking at you', play: 'Racing around', walk: 'Trotting along' } },
  deer: { name: 'Deer', where: 'Far from the sea, on the green edge of town.', fact: 'Antlers fall off and grow back every single year.', moments: { eat: 'Grazing', play: 'Bounding around', group: 'Two in one photo' } },
  turtle: { name: 'Sea turtle', where: 'On the sand, close to the water.', fact: 'A mother sea turtle often comes back to the same stretch of coast where she hatched.', moments: { walk: 'Crawling', look: 'Looking at you' } },
  duck: { name: 'Duck', where: 'Floating on the water by the shore.', fact: 'Ducks spread oil on their feathers, so water rolls right off.', moments: { eat: 'Dipping for food', walk: 'Paddling', group: 'Two in one photo' } },
  heron: { name: 'Heron', where: 'Standing at the edge of the water.', fact: 'A heron can stand still for minutes, then catch a fish in a flash.', moments: { eat: 'Fishing', walk: 'Wading', look: 'Looking at you' } },
  dolphin: { name: 'Dolphin', where: 'Out at sea. Stand on the beach and zoom in.', fact: 'Every bottlenose dolphin has a whistle of its own, a bit like a name.', moments: { leap: 'Leaping', group: 'Two in one photo' } },
  flamingo: { name: 'Flamingo', where: 'In the shallow water where the stream meets the sea.', fact: 'Flamingos hatch grey. The food they eat slowly turns them pink.', moments: { eat: 'Sipping', walk: 'Wading', group: 'Two in one photo' } },
  jellyfish: { name: 'Fried egg jellyfish', where: 'Under water, drifting in the bay. Swim slowly.', fact: 'This jellyfish really looks like a fried egg. Little fish hide between its arms.', moments: { walk: 'Drifting', group: 'Two in one photo' } },
  ray: { name: 'Eagle ray', where: 'Deep in the bay, over the sand.', fact: 'Rays fly through the water by flapping their fins like wings.', moments: { walk: 'Gliding', look: 'Looking at you' } },
  seal: { name: 'Monk seal', where: 'Out in the bay, under water. It may come to you.', fact: 'The Mediterranean monk seal is one of the rarest seals in the world, and it sleeps in sea caves.', moments: { walk: 'Swimming', look: 'Looking at you', group: 'Two in one photo' } },
  whale: { name: 'Whale', where: 'Far out at sea. Zoom in and wait for it to come up.', fact: 'A whale breathes air, just like you, so it always has to come back up.', moments: { leap: 'Coming up for air' } },
}
/** The ones that live under water never stand still. */
export const UNDER = new Set<Species>(['jellyfish', 'ray', 'seal'])
/** What an animal is up to. `gaze` is how far its eyes are turned from you, and `far` how far away it is. */
export function doing(kind: Species, b: { play: number; feed: number; moving: number; high: number; path: number[] | null }, gaze: number, far: number): Moment[] {
  const can = PAGES[kind].moments, now: Record<Moment, boolean> = {
    play: b.play > 0, eat: b.feed > 0.6, walk: b.play <= 0 && b.moving > 0.45, look: (gaze < 0.4 || (UNDER.has(kind) && gaze < 1)) && far < 12 && (b.moving < 0.4 || UNDER.has(kind)) && b.play <= 0,
    fly: kind !== 'gull' || b.path !== null, rest: kind === 'gull' && b.path === null, leap: b.high > 0.35, group: false,
  }
  return (Object.keys(can) as Moment[]).filter((m) => now[m])
}
/** `share` is how much of the frame's height it fills, `face` runs from 1 (facing you) to -1 (facing away), `whole` is whether all of it is in the frame. */
export type Look = { share: number; face: number; whole: boolean }
export const CLOSE = 0.17
export function judge({ share, face, whole }: Look): { stars: number; tip: string } {
  const good = [share >= CLOSE, face > -0.25, whole], stars = Math.max(1, good.filter(Boolean).length)
  return { stars, tip: !good[0] ? 'Zoom in or get closer' : !good[2] ? 'Fit all of it in the frame' : !good[1] ? 'Wait for it to turn around' : '' }
}
/** What the book keeps about one animal: its best photo, and everything it was caught doing. */
export type Entry = { photo: number; stars: number; moments: Moment[]; count: number }
/** Adds a photo to the book. Says whether the animal is new, whether this is its best photo yet, and which moments are new. */
export function record(book: Partial<Record<Species, Entry>>, kind: Species, photo: number, stars: number, moments: Moment[]) {
  const was = book[kind], news = moments.filter((m) => !was?.moments.includes(m)), best = !was || !was.photo || stars > was.stars
  book[kind] = { photo: best ? photo : was!.photo, stars: best ? stars : was!.stars, moments: [...(was?.moments ?? []), ...news], count: (was?.count ?? 0) + 1 }
  return { first: !was, best, news }
}
