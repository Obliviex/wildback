// How your house is done up. Kept apart from the drawing so that saving needs none of it.
export type Pot = { kind: number; at: number }
/** How you did your house up. It comes along to every city. */
export type Decor = { frames: number[]; pots: (Pot | null)[]; wall: number; rug: number; bed: number; lamp: boolean }
export const FRAMES = 5, POTS = 4
export const plainDecor = (): Decor => ({ frames: Array(FRAMES).fill(0), pots: Array(POTS).fill(null), wall: 0, rug: 0, bed: 0, lamp: true })
