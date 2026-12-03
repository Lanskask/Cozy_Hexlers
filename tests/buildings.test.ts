import { describe, expect, it } from 'vitest'
import { hexesInRadius } from '../src/sim/hex'
import { hexKey, neighbours, type GameMap, type Tile } from '../src/sim/mapgen'
import { World } from '../src/sim/world'

/** Meadow disc of radius 5; forest at (-2,0), rocks at (2,0); one meadow pocket at (0,-3) walled by water. */
function map(): GameMap {
  const tiles = new Map<string, Tile>()
  for (const h of hexesInRadius({ q: 0, r: 0 }, 5)) tiles.set(hexKey(h), { terrain: 'meadow', hill: false })
  tiles.set('-2,0', { terrain: 'forest', hill: false })
  tiles.set('2,0', { terrain: 'rocks', hill: false })
  return { seed: 't', radius: 7, tiles, hq: { q: 0, r: 0 } }
}

describe('buildings', () => {
  it('places on free meadow inside the territory and stores an entrance next to the hex', () => {
    const w = new World(map())
    const h = { q: 1, r: 1 }
    expect(w.canPlace('sawmill', h)).toBe(true)
    expect(w.place('sawmill', h)).toBe(true)
    const b = w.buildings.get(hexKey(h))!
    expect(b.type).toBe('sawmill')
    expect(hexKey(neighbours(h)[b.entrance])).not.toBe(hexKey(h))
    expect(w.map.tiles.get(hexKey(neighbours(h)[b.entrance]))?.terrain).toBe('meadow')
  })
  it('refuses outside the territory, non-meadow, the HQ, and occupied hexes', () => {
    const w = new World(map())
    expect(w.canPlace('sawmill', { q: 4, r: 0 })).toBe(false)
    expect(w.canPlace('sawmill', { q: 2, r: 0 })).toBe(false)
    expect(w.canPlace('sawmill', { q: 0, r: 0 })).toBe(false)
    w.place('sawmill', { q: 1, r: 1 })
    expect(w.canPlace('bakery', { q: 1, r: 1 })).toBe(false)
  })
  it('shares no hex with roads, in either order', () => {
    const w = new World(map())
    w.toggleRoad({ q: 1, r: 0 })
    expect(w.canPlace('sawmill', { q: 1, r: 0 })).toBe(false)
    w.place('sawmill', { q: 0, r: 1 })
    expect(w.canBuildRoad({ q: 0, r: 1 })).toBe(false)
  })
  it('woodcutter needs forest and quarry needs rocks within radius 2', () => {
    const w = new World(map())
    expect(w.canPlace('woodcutter', { q: -1, r: 0 })).toBe(true)
    expect(w.canPlace('woodcutter', { q: 1, r: 1 })).toBe(false)
    expect(w.canPlace('quarry', { q: 1, r: 0 })).toBe(true)
    expect(w.canPlace('quarry', { q: -1, r: 0 })).toBe(false)
  })
  it('needs a free meadow neighbour for the entrance', () => {
    const m = map()
    const h = { q: 1, r: 1 }
    for (const n of neighbours(h)) m.tiles.set(hexKey(n), { terrain: 'water', hill: false })
    expect(new World(m).canPlace('sawmill', h)).toBe(false)
  })
  it('demolish frees the hex; the HQ and empty hexes cannot be demolished', () => {
    const w = new World(map())
    const h = { q: 1, r: 1 }
    w.place('sawmill', h)
    expect(w.demolish({ q: 0, r: 0 })).toBe(false)
    expect(w.demolish(h)).toBe(true)
    expect(w.demolish(h)).toBe(false)
    expect(w.canPlace('sawmill', h)).toBe(true)
  })
  it('uses the exact radii: territory edge 3 is in, 4 is out; forest at distance 2 counts, 3 does not', () => {
    const w = new World(map())
    expect(w.canPlace('sawmill', { q: 3, r: 0 })).toBe(true)
    expect(w.canPlace('sawmill', { q: 4, r: -1 })).toBe(false)
    expect(w.canPlace('woodcutter', { q: 0, r: 0 })).toBe(false) // HQ hex, forest at distance 2
    expect(w.canPlace('woodcutter', { q: -1, r: 1 })).toBe(true) // forest (-2,0) is 2 away
    expect(w.canPlace('woodcutter', { q: 1, r: 0 })).toBe(false) // forest is 3 away
  })
  it('points the entrance at an adjacent road, and rebuilds after demolish even once the road is gone', () => {
    const w = new World(map())
    w.toggleRoad({ q: 1, r: 0 })
    const h = { q: 2, r: -1 }
    w.place('sawmill', h)
    expect(hexKey(neighbours(h)[w.buildings.get(hexKey(h))!.entrance])).toBe('1,0')
    w.toggleRoad({ q: 1, r: 0 }) // remove the road under the entrance: the building stays
    expect(w.buildings.has(hexKey(h))).toBe(true)
    w.demolish(h)
    expect(w.place('sawmill', h)).toBe(true)
  })
})
