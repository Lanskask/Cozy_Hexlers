import { describe, expect, it } from 'vitest'
import { hexDistance, hexesInRadius } from '../src/sim/hex'
import { hexKey, type GameMap, type Tile } from '../src/sim/mapgen'
import { World } from '../src/sim/world'

/** Meadow disc of radius 5 around the HQ at (0,0). */
function map(): GameMap {
  const tiles = new Map<string, Tile>()
  for (const h of hexesInRadius({ q: 0, r: 0 }, 5)) tiles.set(hexKey(h), { terrain: 'meadow', hill: false })
  return { seed: 't', radius: 7, tiles, hq: { q: 0, r: 0 } }
}

const TOWER = { q: 3, r: -1 }
const FAR = { q: 5, r: -1 } // 5 from the HQ, 2 from the tower

/** A world with a road to the tower's door and the tower placed (still a construction site). */
function withSite() {
  const w = new World(map())
  w.toggleRoad({ q: 1, r: 0 })
  w.toggleRoad({ q: 2, r: -1 })
  expect(w.place('watchtower', TOWER)).toBe(true)
  return w
}
function finish(w: World) {
  for (let i = 0; i < 1200 && w.buildings.get(hexKey(TOWER))?.state !== 'idle'; i++) w.tick(0.1)
  expect(w.buildings.get(hexKey(TOWER))?.state).toBe('idle')
}

describe('territory', () => {
  it('starts as the HQ disc of radius 3', () => {
    const w = new World(map())
    expect(w.territoryCount()).toBe(37)
    expect(w.owns({ q: 3, r: 0 })).toBe(true)
    expect(w.owns({ q: 4, r: 0 })).toBe(false)
  })
  it('counts only land hexes: water and off-map hexes inside a disc are not counted', () => {
    const m = map()
    m.tiles.set('1,0', { terrain: 'water', hill: false })
    m.tiles.delete('0,3')
    expect(new World(m).territoryCount()).toBe(35)
  })
  it('does not grow while the watchtower is a construction site', () => {
    const w = withSite()
    expect(w.territoryCount()).toBe(37)
    for (let i = 0; i < 30; i++) w.tick(0.1) // carriers are bringing materials; still not built
    expect(w.buildings.get(hexKey(TOWER))?.state).not.toBe('idle')
    expect(w.territoryCount()).toBe(37)
    expect(w.owns(FAR)).toBe(false)
  })
  it('is the union of the HQ disc and the finished tower disc (radius 2)', () => {
    const w = withSite()
    finish(w)
    const union = new Set([...hexesInRadius({ q: 0, r: 0 }, 3), ...hexesInRadius(TOWER, 2)].map(hexKey))
    expect(w.territoryCount()).toBe(union.size)
    expect(w.owns(FAR)).toBe(true)
    for (const k of union) {
      const [q, r] = k.split(',').map(Number)
      expect(w.owns({ q, r })).toBe(true)
    }
  })
  it('refuses placement outside the territory until the tower is built', () => {
    const w = withSite()
    expect(w.canPlace('sawmill', FAR)).toBe(false)
    finish(w)
    expect(w.canPlace('sawmill', FAR)).toBe(true)
  })
  it('refuses a watchtower outside the current territory', () => {
    expect(new World(map()).canPlace('watchtower', FAR)).toBe(false)
  })
  it('roads use the territory, not the distance to the HQ', () => {
    const w = withSite()
    w.toggleRoad({ q: 3, r: -2 }) // inside (distance 3)
    w.toggleRoad({ q: 4, r: -2 })
    expect(w.roads.has('4,-2')).toBe(false) // distance 4, not owned yet
    finish(w)
    expect(w.toggleRoad({ q: 4, r: -2 })).toBe('built')
    expect(hexDistance({ q: 4, r: -2 }, { q: 0, r: 0 })).toBe(4)
  })
  it('demolishing the tower shrinks the territory; what stands outside stays but nothing more can be added', () => {
    const w = withSite()
    finish(w)
    w.toggleRoad({ q: 3, r: -2 })
    expect(w.toggleRoad({ q: 4, r: -2 })).toBe('built')
    expect(w.place('sawmill', FAR)).toBe(true)
    w.demolish(TOWER)
    expect(w.territoryCount()).toBe(37)
    expect(w.roads.has('4,-2')).toBe(true)
    expect(w.buildings.has(hexKey(FAR))).toBe(true)
    expect(w.canPlace('sawmill', { q: 5, r: -2 })).toBe(false)
    expect(w.canBuildRoad({ q: 4, r: -1 })).toBe(false)
  })
})
