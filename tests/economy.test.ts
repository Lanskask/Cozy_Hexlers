import { describe, expect, it } from 'vitest'
import { FOREST_TREES } from '../src/content/balance'
import { hexesInRadius, type Hex } from '../src/sim/hex'
import { hexKey, neighbours, type GameMap, type Tile } from '../src/sim/mapgen'
import { World } from '../src/sim/world'

/** Meadow disc of radius 5; one forest hex at (-2,0), rocks at (2,0). HQ at (0,0). */
function map(): GameMap {
  const tiles = new Map<string, Tile>()
  for (const h of hexesInRadius({ q: 0, r: 0 }, 5)) tiles.set(hexKey(h), { terrain: 'meadow', hill: false })
  tiles.set('-2,0', { terrain: 'forest', hill: false })
  tiles.set('2,0', { terrain: 'rocks', hill: false })
  return { seed: 't', radius: 7, tiles, hq: { q: 0, r: 0 } }
}
const run = (w: World, secs: number) => {
  for (let i = 0; i < Math.round(secs * 10); i++) w.tick(0.1)
}
const WOOD: Hex = { q: -1, r: -1 } // forest (-2,0) is 2 away; its road is (-1,0)
const SAW: Hex = { q: 0, r: 1 } // next to the HQ
/** Woodcutter + road + sawmill, as the player would lay them. */
function chain() {
  const w = new World(map())
  w.toggleRoad({ q: -1, r: 0 })
  w.place('woodcutter', WOOD)
  w.place('sawmill', SAW)
  return w
}

describe('stock and construction', () => {
  it('starts with 30 planks, 20 stone, nothing else and 8 carriers', () => {
    const w = new World(map())
    expect(w.stock).toEqual({ plank: 30, stone: 20, log: 0, grain: 0, flour: 0, bread: 0 })
    expect(w.carriers).toHaveLength(8)
  })
  it('a placed building is a site; carriers bring the materials out of the stock, then it builds over time', () => {
    const w = new World(map())
    w.place('sawmill', SAW)
    const b = w.buildings.get(hexKey(SAW))!
    expect(b.state).toBe('site')
    w.tick(0.1)
    expect(b.state).toBe('site')
    run(w, 3)
    expect(b.inbox).toEqual({ plank: 2, stone: 2 })
    expect(b.state).toBe('building')
    run(w, 10)
    expect(['idle', 'working', 'blocked']).toContain(b.state)
    expect(w.stock).toMatchObject({ plank: 28, stone: 18 })
  })
  it('a building that is not connected to the HQ gets nothing', () => {
    const w = new World(map())
    const h = { q: 3, r: 0 }
    w.place('sawmill', h)
    run(w, 60)
    const b = w.buildings.get(hexKey(h))!
    expect(b.state).toBe('site')
    expect(b.inbox).toEqual({})
    expect(w.stock).toMatchObject({ plank: 30, stone: 20 })
  })
  it('demolish refunds half of the cost (rounded down) once built', () => {
    const w = new World(map())
    w.place('sawmill', SAW)
    run(w, 15)
    w.demolish(SAW)
    expect(w.stock).toMatchObject({ plank: 29, stone: 19 })
  })
  it('demolishing a site gives back half of what had arrived, and carriers on the way are not lost', () => {
    const w = new World(map())
    w.place('sawmill', SAW)
    w.tick(0.1)
    w.demolish(SAW)
    run(w, 20)
    expect(w.stock).toMatchObject({ plank: 30, stone: 20 })
    expect(w.carriers.every((c) => !c.job)).toBe(true)
  })
})

describe('the wood chain', () => {
  it('woodcutter -> logs -> sawmill -> planks -> HQ raises the plank stock', () => {
    const w = chain()
    run(w, 200)
    // 30 planks - 4 spent on construction = 26 before any sawmill output
    expect(w.stock.plank).toBeGreaterThan(26)
    expect(w.buildings.get(hexKey(WOOD))!.worker).toBe(true)
  })
  it('logs nobody needs go to the HQ', () => {
    const w = new World(map())
    w.toggleRoad({ q: -1, r: 0 })
    w.place('woodcutter', WOOD)
    run(w, 100)
    expect(w.stock.log).toBeGreaterThan(0)
  })
  it('carriers visibly carry an item while walking', () => {
    const w = chain()
    let carrying = false
    for (let i = 0; i < 1500; i++) {
      w.tick(0.1)
      if (w.carriers.some((c) => c.carrying === 'log')) carrying = true
    }
    expect(carrying).toBe(true)
  })
  it('each chop removes a tree; an empty forest hex turns into meadow', () => {
    const w = new World(map())
    w.toggleRoad({ q: -1, r: 0 })
    w.place('woodcutter', WOOD)
    expect(w.trees.get('-2,0')).toBe(FOREST_TREES)
    run(w, 400)
    expect(w.trees.get('-2,0') ?? 0).toBe(0)
    expect(w.map.tiles.get('-2,0')!.terrain).toBe('meadow')
    expect(w.stock.log).toBe(FOREST_TREES)
  })
})

const MILL: Hex = { q: 0, r: 1 } // next to the HQ
const BAKERY: Hex = { q: 1, r: 0 }
describe('stone and bread', () => {
  it('a quarry next to rocks cuts stone without any input', () => {
    const w = new World(map())
    w.place('quarry', { q: 1, r: 0 })
    run(w, 100)
    expect(w.stock.stone).toBeGreaterThan(20)
  })
  it('a mill plants fields only on free adjacent meadow: not on the HQ, roads or buildings', () => {
    const w = new World(map())
    w.toggleRoad({ q: -1, r: 1 })
    w.place('bakery', BAKERY)
    w.place('mill', MILL)
    run(w, 200)
    const ns = neighbours(MILL).map(hexKey)
    expect([...w.fields.keys()].sort()).toEqual(ns.filter((k) => !['0,0', '-1,1', '1,0'].includes(k)).sort())
    expect(w.canBuildRoad({ q: 1, r: 1 })).toBe(false)
    expect(w.canPlace('sawmill', { q: 1, r: 1 })).toBe(false)
  })
  it('a mill never plants on the only entrance of another building', () => {
    const m = map()
    for (const k of ['2,1', '1,2', '2,0', '0,2']) m.tiles.get(k)!.terrain = 'water'
    const w = new World(m)
    w.place('bakery', { q: 1, r: 1 })
    w.place('mill', MILL)
    run(w, 200)
    expect(w.buildings.get('1,1')!.entrance).toBeGreaterThanOrEqual(0)
    expect(w.fields.has('1,0')).toBe(false)
  })
  it('more free meadow around the mill means more fields', () => {
    const w = new World(map())
    w.place('mill', MILL)
    run(w, 200)
    expect(w.fields.size).toBe(5)
  })
  it('a mill needs a free meadow neighbour, and demolishing it removes its fields', () => {
    const m = map()
    for (const n of neighbours(MILL)) if (hexKey(n) !== '0,0') m.tiles.get(hexKey(n))!.terrain = 'water'
    expect(new World(m).canPlace('mill', MILL)).toBe(false)
    const w = new World(map())
    w.place('mill', MILL)
    run(w, 60)
    expect(w.fields.size).toBeGreaterThan(0)
    w.demolish(MILL)
    expect(w.fields.size).toBe(0)
  })
  it('mill -> flour -> bakery -> bread reaches the HQ stock', () => {
    const w = new World(map())
    w.place('mill', MILL)
    w.place('bakery', BAKERY)
    run(w, 400)
    expect(w.stock.bread).toBeGreaterThan(0)
  })
})

describe('carriers', () => {
  it('an idle carrier left off the road network (its road was removed) is sent home', () => {
    const w = new World(map())
    w.toggleRoad({ q: 1, r: 0 })
    w.toggleRoad({ q: 2, r: -1 })
    w.carriers[0].at = { q: 2, r: -1 }
    w.toggleRoad({ q: 1, r: 0 })
    w.toggleRoad({ q: 2, r: -1 })
    w.tick(0.1)
    expect(hexKey(w.carriers[0].at)).toBe('0,0')
  })
  it('a carrier walking a road that is removed gives up its job and goes home', () => {
    const w = chain()
    let c = w.carriers.find((x) => x.carrying === 'log')
    for (let i = 0; i < 3000 && !c; i++) w.tick(0.1), (c = w.carriers.find((x) => x.carrying === 'log'))
    expect(c).toBeDefined()
    w.toggleRoad({ q: -1, r: 0 })
    expect(c!.job).toBeNull()
    expect(c!.carrying).toBeNull()
    run(w, 30)
    expect(hexKey(c!.at)).toBe('0,0')
  })
  it('grow by 1 every 60 s up to 30', () => {
    const w = new World(map())
    run(w, 59)
    expect(w.carriers).toHaveLength(8)
    run(w, 2)
    expect(w.carriers).toHaveLength(9)
    run(w, 3000)
    expect(w.carriers).toHaveLength(30)
  })
})

describe('determinism', () => {
  it('the same actions give the same world', () => {
    const snap = () => {
      const w = chain()
      w.place('mill', BAKERY)
      run(w, 150)
      return JSON.stringify([w.stock, w.carriers, [...w.buildings.values()], [...w.trees], [...w.fields]])
    }
    expect(snap()).toBe(snap())
  })
})

describe('entrances', () => {
  const door = (w: World, h: Hex) => hexKey(neighbours(h)[w.buildings.get(hexKey(h))!.entrance])
  it('a road laid later next to a building re-aims its entrance', () => {
    const w = new World(map())
    const h = { q: 2, r: -2 } // not next to the HQ
    w.place('sawmill', h)
    expect(w.roads.has(door(w, h))).toBe(false)
    w.toggleRoad({ q: 1, r: 0 })
    w.toggleRoad({ q: 1, r: -1 })
    expect(door(w, h)).toBe('1,-1')
  })
  it('a building placed on another building\'s entrance hex re-aims that building', () => {
    const w = new World(map())
    const h = { q: 1, r: 1 }
    w.place('sawmill', h)
    const first = neighbours(h)[w.buildings.get(hexKey(h))!.entrance]
    w.place('bakery', first)
    expect(door(w, h)).not.toBe(hexKey(first))
    expect(w.buildings.get(hexKey(h))!.entrance).toBeGreaterThanOrEqual(0)
  })
})
