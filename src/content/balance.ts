/** All tunable numbers live here. First-pass values; we tune by playing. */
export const TERRITORY_RADIUS = 3 // hexes owned by the headquarters
export const HEX_GOAL_SHARE = 0.45 // "Own N hexes": N is this share of the island's land hexes
export const TOWER_RADIUS = 2 // hexes a finished watchtower adds around itself
export const START_CARRIERS = 8
export const CARRIER_SPEED = 1.5 // hexes per second
export const MAX_CARRIERS = 30
export const CARRIER_EVERY = 60 // seconds between new carriers
export const BUILD_TIME = 5 // seconds a complete construction site takes to turn into a building
export const FOREST_TREES = 5 // logs one forest hex yields before it turns into meadow
export const OUTBOX_MAX = 4 // a building stops producing when this many items wait for pickup

export type BuildingType = 'woodcutter' | 'sawmill' | 'quarry' | 'mill' | 'bakery' | 'watchtower'
export const FIELD_SOW_SECS = 10 // a mill plants one new field this often, while it has free meadow next to it
export const FIELD_GROW_SECS = 20 // a field is ripe this long after it was planted or last harvested

export type Item = 'log' | 'plank' | 'stone' | 'grain' | 'flour' | 'bread'
export const START_STOCK: Record<Item, number> = { log: 0, plank: 30, stone: 20, grain: 0, flour: 0, bread: 0 }
/** One work cycle: take `in` from the inbox, wait `secs`, put `out` in the outbox. `tree` also fells a tree in range. A building with `fields` plants and harvests grain fields next to it. */
export interface Work { in?: Partial<Record<Item, number>>; out: Item; secs: number; tree?: boolean }
/** Cost and the terrain that must lie within `radius` of the building (from the brief's table). */
export const BUILDINGS: Record<BuildingType, { name: string; cost: Partial<Record<Item, number>>; near?: { terrain: 'forest' | 'rocks'; radius: number }; work?: Work; fields?: boolean }> = {
  woodcutter: { name: 'Woodcutter', cost: { plank: 2 }, near: { terrain: 'forest', radius: 2 }, work: { out: 'log', secs: 8, tree: true } },
  sawmill: { name: 'Sawmill', cost: { plank: 2, stone: 2 }, work: { in: { log: 1 }, out: 'plank', secs: 6 } },
  quarry: { name: 'Quarry', cost: { plank: 2 }, near: { terrain: 'rocks', radius: 2 }, work: { out: 'stone', secs: 8 } },
  mill: { name: 'Mill', cost: { plank: 3, stone: 2 }, fields: true, work: { in: { grain: 1 }, out: 'flour', secs: 6 } },
  bakery: { name: 'Bakery', cost: { plank: 3, stone: 3 }, work: { in: { flour: 1 }, out: 'bread', secs: 8 } },
  watchtower: { name: 'Watchtower', cost: { plank: 2, stone: 4 } },
}

/** Scoring (first-pass numbers; we tune by playing). Adjacency points belong to a building and are recalculated live. */
export const POINTS = {
  perForest: 2, // woodcutter: per forest hex in range (counts hexes that were forest, so felling does not lower it)
  perRock: 2, // quarry: per rock hex in range
  perField: 3, // mill: per field it planted
  bakeryNextToMill: 10, // bakery: per mill next to it
  stars: [0, 1300, 1800], // score at the end for 1, 2 and 3 stars (finishing all goals is already 1 star)
}
/** Production points: per item delivered from a building (to a building or the HQ). */
export const DELIVERY_POINTS: Record<Item, number> = { log: 1, plank: 2, stone: 2, grain: 1, flour: 2, bread: 5 }

/** Comedy: every settler speaks every BARK_MIN..BARK_MAX seconds; a bubble stays BARK_SECS. */
export const BARK_MIN = 20
export const BARK_MAX = 40
export const BARK_SECS = 4
export const NAP_AFTER = 12 // seconds a carrier stands idle on the road before it sits down
export const CHEER_SECS = 2 // everybody jumps this long when a goal is reached

/** Saves: the game writes its autosave this often (wall-clock seconds, so a paused or fast game is treated alike). */
export const AUTOSAVE_SECS = 60
