import { describe, expect, it } from 'vitest'
import { hexesInRadius, hexToWorld, worldToHex } from '../src/sim/hex'
import { hexKey, type GameMap, type Tile } from '../src/sim/mapgen'
import { World } from '../src/sim/world'

/** A flat meadow disc of radius 5 with one rock hex at (2,0) and everything else water. */
function flatMap(): GameMap {
  const tiles = new Map<string, Tile>()
  for (const h of hexesInRadius({ q: 0, r: 0 }, 5)) tiles.set(hexKey(h), { terrain: 'meadow', hill: false })
  tiles.set('2,0', { terrain: 'rocks', hill: false })
  return { seed: 't', radius: 7, tiles, hq: { q: 0, r: 0 } }
}

describe('worldToHex', () => {
  it('inverts hexToWorld', () => {
    for (const h of hexesInRadius({ q: 0, r: 0 }, 6)) {
      const { x, z } = hexToWorld(h)
      expect(worldToHex(x + 0.1, z - 0.1)).toEqual(h)
    }
  })
})

describe('roads', () => {
  it('must touch the headquarters or another road', () => {
    const w = new World(flatMap())
    expect(w.canBuildRoad({ q: 2, r: -1 })).toBe(false)
    expect(w.toggleRoad({ q: 1, r: 0 })).toBe('built')
    expect(w.canBuildRoad({ q: 2, r: -1 })).toBe(true)
  })
  it('refuses the headquarters, non-meadow, and hexes outside the territory', () => {
    const w = new World(flatMap())
    expect(w.canBuildRoad({ q: 0, r: 0 })).toBe(false)
    for (const q of [1, 2, 3]) w.roads.add(hexKey({ q, r: -1 })) // pretend a road reaches the border
    expect(w.canBuildRoad({ q: 2, r: 0 })).toBe(false) // rocks
    expect(w.canBuildRoad({ q: 4, r: -1 })).toBe(false) // distance 4
    expect(w.canBuildRoad({ q: 3, r: -2 })).toBe(true) // distance 3
  })
  it('clicking a road again removes it', () => {
    const w = new World(flatMap())
    w.toggleRoad({ q: 1, r: 0 })
    expect(w.toggleRoad({ q: 1, r: 0 })).toBe('removed')
    expect(w.roads.size).toBe(0)
  })
})

describe('carriers', () => {
  it('start at home; a new road sends one to its end and back', () => {
    const w = new World(flatMap())
    expect(w.carriers).toHaveLength(8)
    w.toggleRoad({ q: 1, r: 0 })
    w.toggleRoad({ q: 2, r: -1 })
    const walkers = () => w.carriers.filter((c) => c.path.length > 0)
    expect(walkers()).toHaveLength(2)
    const visited = new Set<string>()
    for (let i = 0; i < 200; i++) {
      w.tick(0.1)
      for (const c of w.carriers) visited.add(hexKey(c.at))
    }
    expect(visited.has('2,-1')).toBe(true)
    expect(walkers()).toHaveLength(0)
    expect(w.carriers.every((c) => hexKey(c.at) === '0,0')).toBe(true)
  })
})
