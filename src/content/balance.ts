/** All tunable numbers live here. First-pass values; we tune by playing. */
export const TERRITORY_RADIUS = 3 // hexes owned by the headquarters
export const START_CARRIERS = 8
export const CARRIER_SPEED = 1.5 // hexes per second

export type BuildingType = 'woodcutter' | 'sawmill' | 'quarry' | 'mill' | 'bakery' | 'watchtower'
export type Item = 'plank' | 'stone'
/** Cost and the terrain that must lie within `radius` of the building (from the brief's table). */
export const BUILDINGS: Record<BuildingType, { name: string; cost: Partial<Record<Item, number>>; near?: { terrain: 'forest' | 'rocks'; radius: number } }> = {
  woodcutter: { name: 'Woodcutter', cost: { plank: 2 }, near: { terrain: 'forest', radius: 2 } },
  sawmill: { name: 'Sawmill', cost: { plank: 2, stone: 2 } },
  quarry: { name: 'Quarry', cost: { plank: 2 }, near: { terrain: 'rocks', radius: 2 } },
  mill: { name: 'Mill', cost: { plank: 3, stone: 2 } },
  bakery: { name: 'Bakery', cost: { plank: 3, stone: 3 } },
  watchtower: { name: 'Watchtower', cost: { plank: 2, stone: 4 } },
}
