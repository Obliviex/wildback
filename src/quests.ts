// The scroll: everything there is to do in Wildback, crossed off as you do it.
import type { Data } from './store.ts'
import { BABIES, RETURNS } from './world/creatures.ts'

/** Things that happen and are gone again, so they are noted down when they do. */
export type Deed = 'walk' | 'jump' | 'sneak' | 'talk' | 'swim' | 'dive' | 'seabed' | 'sunk' | 'seal' | 'vent' | 'empty' | 'hello' | 'treat' | 'space' | 'compare' | 'song' | 'choose' | 'ball' | 'bike' | 'boat' | 'light' | 'self' | 'visit' | 'hang' | 'pot' | 'baby' | 'party' | 'card'
type Quest = { id: string; name: string; how: string; /** How far along you are, and how far there is to go. */ at(d: Data): [number, number] }
const once = (deed: Deed) => (d: Data): [number, number] => [d.deeds[deed] ? 1 : 0, 1]
const many = (n: number, count: (d: Data) => number) => (d: Data): [number, number] => [Math.min(n, count(d)), n]
const photos = (d: Data) => Object.keys(d.book).length, minutes = (d: Data) => Math.floor(Object.values(d.days).reduce((a, b) => a + b, 0) / 60_000)

export const CHAPTERS: { name: string; quests: Quest[] }[] = [
  { name: 'Heal the world', quests: [
    { id: 'focus', name: 'Finish a minute of focus', how: 'Press Start. Every minute clears one big piece of junk.', at: many(1, minutes) },
    { id: 'hour', name: 'Focus for an hour in all', how: 'Your minutes add up, a few at a time.', at: many(60, minutes) },
    { id: 'choose', name: 'Choose what to clean next', how: 'Click a big piece of junk.', at: once('choose') },
    { id: 'home', name: 'Bring an animal back home', how: `The first ones return after ${Math.min(...RETURNS.map((r) => r.at))} pieces.`, at: (d) => [d.planet.healed || RETURNS.some((r) => d.bay.cleared.length >= r.at) ? 1 : 0, 1] },
    { id: 'city', name: 'Heal a whole city', how: 'Clear all the junk, then travel on to the next one.', at: (d) => [d.planet.healed ? 200 : Math.min(200, d.bay.cleared.length), 200] },
  ] },
  { name: 'Out for a walk', quests: [
    { id: 'walk', name: 'Walk around the city', how: 'Click the footprints at the top, or press F.', at: once('walk') },
    { id: 'litter', name: 'Pick up 10 bits of trash', how: 'Point at small trash on the ground and click.', at: many(10, (d) => d.litter.total) },
    { id: 'empty', name: 'Empty your bag', how: 'Click a trash can. Every 5 bits make a seed.', at: once('empty') },
    { id: 'talk', name: 'Talk to somebody', how: 'Walk up to a person and click.', at: once('talk') },
    { id: 'favour', name: 'Do somebody a favor', how: 'Some people ask for help while you talk. Go back to them when it is done.', at: many(1, (d) => d.helped.length) },
    { id: 'jump', name: 'Jump', how: 'Press Space.', at: once('jump') },
    { id: 'self', name: 'See yourself', how: 'Press X on foot. Press it again to look through your own eyes.', at: once('self') },
    { id: 'party', name: 'Go to a festival', how: 'The town throws one in the square every 50 pieces, once you stop focusing.', at: once('party') },
  ] },
  { name: 'Getting around', quests: [
    { id: 'bike', name: 'Ride a bike', how: 'They are parked around the city. Click one to get on, press E to get off.', at: once('bike') },
    { id: 'boat', name: 'Sail a boat', how: 'In a city with a pier, walk to the end of it and click the sailing boat, or swim up to it and press E.', at: once('boat') },
    { id: 'light', name: 'Sail to the lighthouse', how: 'Steer for the red and white tower.', at: once('light') },
  ] },
  { name: 'A home of your own', quests: [
    { id: 'visit', name: 'Go into your house', how: 'Look for the wooden heart beside a green door, and click the door.', at: once('visit') },
    { id: 'hang', name: 'Hang up a photo', how: 'Click a picture frame in your house.', at: once('hang') },
    { id: 'pot', name: 'Plant something in a pot', how: 'Click a flower pot in your house. It costs one seed.', at: once('pot') },
    { id: 'shells', name: 'Find 5 seashells', how: 'New ones wash up on the beach every day. They go on your shelf.', at: many(5, (d) => d.shells.reduce((a, b) => a + b, 0)) },
    { id: 'card', name: 'Get a postcard', how: 'One comes every Monday, about the week before. The mailbox is by your door.', at: once('card') },
  ] },
  { name: 'Under the sea', quests: [
    { id: 'swim', name: 'Go for a swim', how: 'Walk down the shore and straight into the water. Bays, lakes, rivers and islands all have some.', at: once('swim') },
    { id: 'dive', name: 'Swim underwater', how: 'Look down and press W, or hold Shift. Space takes you back up.', at: once('dive') },
    { id: 'seabed', name: 'Touch the deep sea floor', how: 'Follow the sandy path out until it gets deep, then dive to the bottom.', at: once('seabed') },
    { id: 'sunk', name: 'Clean up the sea floor', how: 'Pick up sunken trash. Color comes back to the reef around it.', at: many(10, (d) => d.sunk) },
    { id: 'vent', name: 'Breathe from a bubble spring', how: 'Bubbles rise from cracks in the sand. Swim into them for fresh air.', at: once('vent') },
    { id: 'seal', name: 'Swim with a seal', how: 'They come home after 40 pieces. Stay close, and one will circle you.', at: once('seal') },
  ] },
  { name: 'Friends of the animals', quests: [
    { id: 'hello', name: 'Say hello to an animal', how: 'Sneak up with Shift, then click.', at: once('hello') },
    { id: 'baby', name: 'Say hello to a baby animal', how: `The first ones are born after ${Math.min(...Object.values(BABIES).map((b) => b.at))} pieces, and stay close to their mothers.`, at: once('baby') },
    { id: 'treat', name: 'Feed the animals', how: 'On foot, press 1 to hold out a snack and click the ground.', at: once('treat') },
    { id: 'photo', name: 'Take a photo of an animal', how: 'On foot, press C for the camera, then click.', at: many(1, photos) },
    { id: 'book', name: 'Photograph every kind', how: 'Your wildlife book says where each one lives.', at: many(RETURNS.length, photos) },
    { id: 'star', name: 'Take a three star photo', how: 'Get close, fit all of it in, and wait until it faces you.', at: (d) => [Object.values(d.book).some((e) => e && e.stars >= 3) ? 1 : 0, 1] },
  ] },
  { name: 'Make it green', quests: [
    { id: 'plant', name: 'Plant something', how: 'On foot, press 2, 3 or 4 and click the ground.', at: many(1, (d) => d.planted) },
    { id: 'garden', name: 'Plant 10 things', how: 'They grow while you focus.', at: many(10, (d) => d.planted) },
  ] },
  { name: 'Look around', quests: [
    { id: 'space', name: 'See the planet from space', how: 'Click the globe at the top, or press G.', at: once('space') },
    { id: 'compare', name: 'See before and after', how: 'Click the two arrows at the top.', at: once('compare') },
    { id: 'song', name: 'Pick a song', how: 'Click the note at the top.', at: once('song') },
    { id: 'ball', name: 'Throw a beach ball', how: 'Take a break, then click the beach.', at: once('ball') },
  ] },
]
export const QUESTS = CHAPTERS.flatMap((c) => c.quests)
/** What finishing one is worth. */
export const REWARD = 2
export const isDone = (q: Quest, d: Data) => { const [n, of] = q.at(d); return n >= of }
/** Crosses off whatever has just been done, and says what that was. */
export function crossOff(d: Data) {
  const news = QUESTS.filter((q) => !d.quests.includes(q.id) && isDone(q, d))
  for (const q of news) d.quests.push(q.id)
  return news
}
