/** All tunable numbers live here. First-pass values; we tune by playing. */
export const TERRITORY_RADIUS = 3 // hexes owned by the headquarters
export const START_CARRIERS = 8
export const CARRIER_SPEED = 1.5 // hexes per second
export const MAX_CARRIERS = 30
export const CARRIER_EVERY = 60 // seconds between new carriers
export const BUILD_TIME = 5 // seconds a complete construction site takes to turn into a building
export const FOREST_TREES = 5 // logs one forest hex yields before it turns into meadow
export const OUTBOX_MAX = 4 // a building stops producing when this many items wait for pickup

export type BuildingType = 'woodcutter' | 'sawmill' | 'quarry' | 'mill' | 'bakery' | 'watchtower'
export type Item = 'log' | 'plank' | 'stone'
export const START_STOCK: Record<Item, number> = { log: 0, plank: 30, stone: 20 }
/** One work cycle: take `in` from the inbox, wait `secs`, put `out` in the outbox. `tree` also fells a tree in range. */
export interface Work { in?: Partial<Record<Item, number>>; out: Item; secs: number; tree?: boolean }
/** Cost and the terrain that must lie within `radius` of the building (from the brief's table). */
export const BUILDINGS: Record<BuildingType, { name: string; cost: Partial<Record<Item, number>>; near?: { terrain: 'forest' | 'rocks'; radius: number }; work?: Work }> = {
  woodcutter: { name: 'Woodcutter', cost: { plank: 2 }, near: { terrain: 'forest', radius: 2 }, work: { out: 'log', secs: 8, tree: true } },
  sawmill: { name: 'Sawmill', cost: { plank: 2, stone: 2 }, work: { in: { log: 1 }, out: 'plank', secs: 6 } },
  quarry: { name: 'Quarry', cost: { plank: 2 }, near: { terrain: 'rocks', radius: 2 } },
  mill: { name: 'Mill', cost: { plank: 3, stone: 2 } },
  bakery: { name: 'Bakery', cost: { plank: 3, stone: 3 } },
  watchtower: { name: 'Watchtower', cost: { plank: 2, stone: 4 } },
}
