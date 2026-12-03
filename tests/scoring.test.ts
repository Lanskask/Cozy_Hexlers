import { describe, expect, it } from 'vitest'
import { DELIVERY_POINTS, POINTS } from '../src/content/balance'
import { GOALS, goalsFor, type Goal } from '../src/content/goals'
import { generateMap } from '../src/sim/mapgen'
import { hexesInRadius, type Hex } from '../src/sim/hex'
import { hexKey, type GameMap, type Tile } from '../src/sim/mapgen'
import { goalProgress, starsFor } from '../src/sim/goals'
import { previewPoints } from '../src/sim/score'
import { World } from '../src/sim/world'

/** Meadow disc of radius 7; forest at (-2,0) and (-2,1); rocks at (2,0), (2,-1) and (3,-1). HQ at (0,0). */
function map(): GameMap {
  const tiles = new Map<string, Tile>()
  for (const h of hexesInRadius({ q: 0, r: 0 }, 7)) tiles.set(hexKey(h), { terrain: 'meadow', hill: false })
  for (const k of ['-2,0', '-2,1']) tiles.set(k, { terrain: 'forest', hill: false })
  for (const k of ['2,0', '2,-1', '3,-1']) tiles.set(k, { terrain: 'rocks', hill: false })
  return { seed: 't', radius: 9, tiles, hq: { q: 0, r: 0 } }
}
const run = (w: World, secs: number) => {
  for (let i = 0; i < Math.round(secs * 10); i++) w.tick(0.1)
}
const WOOD: Hex = { q: -1, r: -1 } // forest (-2,0) and (-2,1) are within 2
const QUARRY: Hex = { q: 1, r: 0 } // rocks (2,0), (2,-1), (3,-1) are within 2
const MILL: Hex = { q: 0, r: 1 }
const BAKERY: Hex = { q: 1, r: 1 } // next to the mill

describe('adjacency points', () => {
  it('woodcutter: points per forest hex in range', () => {
    const w = new World(map())
    expect(w.place('woodcutter', WOOD)).toBe(true)
    expect(w.score).toBe(2 * POINTS.perForest)
  })
  it('quarry: points per rock hex in range', () => {
    const w = new World(map())
    expect(w.place('quarry', QUARRY)).toBe(true)
    expect(w.score).toBe(3 * POINTS.perRock)
  })
  it('a felled forest hex keeps counting (the score does not fall while the woodcutter works)', () => {
    const w = new World(map())
    w.toggleRoad({ q: -1, r: 0 })
    w.place('woodcutter', WOOD)
    run(w, 120)
    expect(w.map.tiles.get('-2,0')!.terrain).toBe('meadow') // the hex is cleared: 5 trees gone
    expect(w.buildings.get(hexKey(WOOD))!.points).toBe(2 * POINTS.perForest)
  })
  it('mill: points per field it planted', () => {
    const w = new World(map())
    w.place('mill', MILL)
    expect(w.score).toBe(0)
    run(w, 60)
    const fields = w.fields.size
    expect(fields).toBeGreaterThan(0)
    expect(w.buildings.get(hexKey(MILL))!.points).toBe(fields * POINTS.perField)
  })
  it('bakery next to a mill gets a bonus, in either building order', () => {
    const a = new World(map())
    a.place('mill', MILL)
    a.place('bakery', BAKERY)
    expect(a.score).toBe(POINTS.bakeryNextToMill)
    const b = new World(map())
    b.place('bakery', BAKERY)
    expect(b.score).toBe(0)
    b.place('mill', MILL)
    expect(b.score).toBe(POINTS.bakeryNextToMill)
    const far = new World(map())
    far.place('mill', MILL)
    far.place('bakery', { q: -2, r: 3 })
    expect(far.score).toBe(0)
  })
  it('the preview equals the points awarded by placing', () => {
    const w = new World(map())
    const steps: [Parameters<World['place']>[0], Hex][] = [['woodcutter', WOOD], ['quarry', QUARRY], ['bakery', BAKERY], ['mill', MILL], ['sawmill', { q: -1, r: 1 }]]
    for (const [type, h] of steps) {
      const preview = previewPoints(w, type, h)
      const before = w.score
      expect(w.place(type, h)).toBe(true)
      expect(w.score - before).toBe(preview)
    }
    expect(w.score).toBeGreaterThan(0)
  })
  it('placing reports a gain for the pop-up; demolishing takes the points away', () => {
    const w = new World(map())
    w.place('woodcutter', WOOD)
    expect(w.gains).toEqual([{ hex: WOOD, points: 2 * POINTS.perForest }])
    w.demolish(WOOD)
    expect(w.score).toBe(0)
  })
})

describe('build and demolish', () => {
  it('building, demolishing and rebuilding does not farm points: the score stays at one building', () => {
    const w = new World(map())
    for (let i = 0; i < 5; i++) {
      expect(w.place('woodcutter', WOOD)).toBe(true)
      w.demolish(WOOD)
    }
    w.place('woodcutter', WOOD)
    expect(w.score).toBe(2 * POINTS.perForest)
    expect(w.production).toBe(0)
  })
})

describe('production points', () => {
  it('goods delivered to the HQ from a building score; stock sent out of the HQ does not', () => {
    const w = new World(map())
    w.toggleRoad({ q: -1, r: 0 })
    w.place('woodcutter', WOOD)
    run(w, 60)
    expect(w.stock.log).toBeGreaterThan(0)
    expect(w.production).toBe(w.stock.log * DELIVERY_POINTS.log)
    expect(w.score).toBe(w.production + 2 * POINTS.perForest)
  })
  it('is deterministic: the same actions give the same score and pop-ups', () => {
    const play = () => {
      const w = new World(map())
      w.toggleRoad({ q: -1, r: 0 })
      w.place('woodcutter', WOOD)
      w.place('sawmill', { q: 0, r: 1 })
      run(w, 90)
      return [w.score, w.production, w.gains]
    }
    expect(play()).toEqual(play())
  })
})

const goal = (kind: Goal['kind']) => GOALS.find((g) => g.kind === kind)!

describe('goals', () => {
  it('there are 3 to 5 goals', () => {
    expect(GOALS.length).toBeGreaterThanOrEqual(3)
    expect(GOALS.length).toBeLessThanOrEqual(5)
  })
  it('bread: counts bread baked', () => {
    const w = new World(map())
    expect(goalProgress(w, goal('bread'))).toEqual({ value: 0, target: goal('bread').target })
    w.made.bread = 12
    expect(goalProgress(w, goal('bread')).value).toBe(12)
    w.made.bread = goal('bread').target
    w.tick(0.1)
    expect(w.done.has(goal('bread').id)).toBe(true)
  })
  it('hexes: the owned land hex count', () => {
    const w = new World(map())
    const g = w.goals.find((x) => x.kind === 'hexes')!
    expect(goalProgress(w, g).value).toBe(37)
    expect(w.done.has(g.id)).toBe(false)
  })
  it('hexes: the target is a share of the island land, above the HQ start and within reach', () => {
    const land = (m: GameMap) => [...m.tiles.values()].filter((t) => t.terrain !== 'water').length
    const targets = ['meadow', 'hills', 'a', 'b', 'c', 'd', 'e', 'f'].map((seed) => {
      const m = generateMap(seed)
      const w = new World(m)
      const t = w.goals.find((x) => x.kind === 'hexes')!
      expect(t.target).toBeGreaterThan(w.territoryCount()) // not done at the start
      expect(t.target).toBeLessThan(land(m)) // all the land is never required
      expect(t.text).toContain(String(t.target))
      return t.target
    })
    expect(new Set(targets).size).toBeGreaterThan(1) // it follows the map
    expect(goalsFor(200).find((x) => x.kind === 'hexes')!.target).toBeGreaterThan(goalsFor(100).find((x) => x.kind === 'hexes')!.target)
  })
  it('points: finishing needs less than 2 stars, and 3 stars need more than 2', () => {
    expect(goal('points').target).toBeLessThan(POINTS.stars[1])
    expect(POINTS.stars[1]).toBeLessThan(POINTS.stars[2])
  })
  it('points: the score', () => {
    const w = new World(map())
    w.production = 123
    expect(goalProgress(w, goal('points')).value).toBe(123)
    w.production = goal('points').target
    w.tick(0.1)
    expect(w.done.has(goal('points').id)).toBe(true)
  })
  it('quarries: needs at least one, and all of them connected to the HQ', () => {
    const w = new World(map())
    expect(goalProgress(w, goal('quarries')).value).toBe(0) // no quarry: not done
    w.place('quarry', { q: 1, r: -1 }) // next to the HQ: connected
    expect(goalProgress(w, goal('quarries')).value).toBe(1)
    w.place('quarry', { q: 2, r: 1 }) // far from any road
    expect(goalProgress(w, goal('quarries')).value).toBe(0.5)
    w.toggleRoad({ q: 0, r: 1 })
    w.toggleRoad({ q: 1, r: 1 })
    expect(goalProgress(w, goal('quarries')).value).toBe(1)
  })
  it('tower: a finished watchtower, not a site', () => {
    const w = new World(map())
    w.toggleRoad({ q: 0, r: -1 })
    w.toggleRoad({ q: 0, r: -2 })
    w.place('watchtower', { q: 0, r: -3 })
    expect(goalProgress(w, goal('tower')).value).toBe(0)
    run(w, 60)
    expect(goalProgress(w, goal('tower')).value).toBe(1)
  })
  it('a completed goal stays completed', () => {
    const w = new World(map())
    w.production = goal('points').target
    w.tick(0.1)
    w.production = 0
    expect(goalProgress(w, goal('points'))).toEqual({ value: goal('points').target, target: goal('points').target })
  })
})

describe('stars and the end screen', () => {
  it('stars follow the thresholds, at least 1 and at most 3', () => {
    expect(starsFor(0)).toBe(1)
    expect(starsFor(POINTS.stars[1] - 1)).toBe(1)
    expect(starsFor(POINTS.stars[1])).toBe(2)
    expect(starsFor(POINTS.stars[2])).toBe(3)
    expect(starsFor(1e9)).toBe(3)
  })
  it('shows once when all goals are done; Keep building continues in sandbox and it never comes back', () => {
    const w = new World(map())
    w.goals = [{ id: 'p', kind: 'points', text: 'Reach 10 points', target: 10 }]
    w.tick(0.1)
    expect(w.endState).toBe('playing')
    w.production = POINTS.stars[1]
    w.tick(0.1)
    expect(w.endState).toBe('end')
    expect(w.stars).toBe(2)
    w.production = POINTS.stars[2]
    w.tick(0.1)
    expect(w.stars).toBe(2) // the result is frozen at the moment of the end
    w.keepBuilding()
    expect(w.endState).toBe('sandbox')
    run(w, 5)
    expect(w.endState).toBe('sandbox')
    expect(w.place('woodcutter', WOOD)).toBe(true) // the game goes on
  })
  it('a new world starts with score 0, no goals done and no end screen', () => {
    const w = new World(map())
    w.production = 999
    w.made.bread = 5
    w.tick(0.1)
    const fresh = new World(map())
    expect(fresh.score).toBe(0)
    expect(fresh.done.size).toBe(0)
    expect(fresh.made.bread).toBe(0)
    expect(fresh.endState).toBe('playing')
  })
})
