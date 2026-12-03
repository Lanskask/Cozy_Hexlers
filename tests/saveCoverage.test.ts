import { describe, expect, it } from 'vitest'
import { hexesInRadius } from '../src/sim/hex'
import { generateMap, hexKey } from '../src/sim/mapgen'
import { SaveError, parseSave, serialise } from '../src/sim/save'
import { World } from '../src/sim/world'
import type { BuildingType } from '../src/content/balance'

const text = (w: World) => JSON.stringify(serialise(w, 1.8e12))
// Item-count maps may differ in key order after a load (nothing in the sim reads that order), so compare sorted.
const canon = (w: World) => JSON.stringify(serialise(w, 0), (_, v) => (v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).sort(([x], [y]) => x.localeCompare(y))) : v))
const run = (w: World, n: number) => { for (let i = 0; i < n; i++) w.tick(0.1) }

function play(seed: string) {
  const w = new World(generateMap(seed))
  for (const ring of [1]) for (const h of hexesInRadius(w.map.hq, ring)) w.toggleRoad(h)
  for (const type of ['mill', 'quarry', 'woodcutter', 'sawmill', 'bakery', 'watchtower', 'quarry'] as BuildingType[]) {
    const spot = hexesInRadius(w.map.hq, 2).find((h) => w.canPlace(type, h))
    if (spot) w.place(type, spot)
  }
  return w
}

// A new World field must be saved or listed here on purpose (derived or transient).
const NOT_SAVED = ['map', 'goals', 'barks', 'cleared', 'gains', 'reach', 'ownedCache', 'territoryRev', 'barkTime', 'owns', 'territoryCount']
const SAVED_AS: Record<string, string> = { fields: 'fields', trees: 'trees', carriers: 'carriers', workers: 'workers', queue: 'queue', bubbles: 'bubbles' }

describe('nothing is forgotten', () => {
  it('every own property of World, Building and Carrier is saved or listed as derived', () => {
    const w = play('hills')
    w.production = 5
    run(w, 3000)
    const d = JSON.parse(text(w))
    for (const k of Object.keys(w)) {
      if (NOT_SAVED.includes(k) || typeof (w as any)[k] === 'function') continue
      const saved = SAVED_AS[k] ?? k
      expect(Object.keys(d), `World.${k} is not in the save`).toContain(saved)
    }
    const b = [...w.buildings.values()][0]
    expect(Object.keys(d.buildings[0]).sort()).toEqual(Object.keys(b).sort())
    expect(Object.keys(d.carriers[0]).sort()).toEqual(Object.keys(w.carriers[0]).sort())
    expect(Object.keys(d.workers[0]).sort()).toEqual(Object.keys(w.workers[0]).sort())
    expect(Object.keys(d.fields[0]).sort()).toEqual(['grown', 'key', 'mill'])
  })
})

describe('long determinism', () => {
  it('reloading every 137 ticks for 9000 ticks gives the same world, through end screen, sandbox and a demolish', () => {
    const script = (w: World, i: number) => {
      if (i === 40) w.goals = w.goals.filter((g) => g.kind === 'points')
      if (i === 40) w.production = w.goals[0].target // the one goal left: points
      if (i === 55) w.keepBuilding()
      if (i === 60) w.demolish([...w.buildings.values()].at(-1)!.hex)
    }
    for (const seed of ['hills', 'meadow']) {
      const a = play(seed)
      let b = play(seed)
      let fields = 0
      for (let i = 0; i < 66; i++) {
        script(a, i); run(a, 137)
        script(b, i); run(b, 137)
        b = parseSave(text(b))
        fields = Math.max(fields, a.fields.size)
      }
      expect(canon(b)).toBe(canon(a))
      expect([a.barkRng(), b.barkRng()].length).toBe(2)
      expect(b.barkRng()).toBe(a.barkRng())
      expect(a.endState).toBe('sandbox')
      if (seed === 'hills') expect(fields).toBeGreaterThan(0) // this island fits the whole chain with a mill field
    }
  }, 30_000) // about 5 s when the whole suite runs in parallel: the default limit is too tight
})

describe('more hostile files', () => {
  const good = () => JSON.parse(text(play('hills'))) as Record<string, any>
  const rejects = (t: string) => expect(() => parseSave(t)).toThrow(SaveError)
  it('deep nesting, infinity, duplicate ids, wrong terrain', () => {
    rejects('['.repeat(500_000) + ']'.repeat(500_000))
    rejects(`{"a":${'{"a":'.repeat(100_000)}1${'}'.repeat(100_000)}}`)
    rejects(text(play('hills')).replace('"time":', '"time":1e999,"x":'))
    const edits: ((d: any) => void)[] = [
      (d) => (d.carriers[1].id = 0),
      (d) => (d.buildings[1].hex = d.buildings[0].hex),
      (d) => (d.trees = [['7,0', 5]]),
      (d) => (d.trees = [['0,1', 5]]),
      (d) => (d.roads = [...d.roads, d.roads[0]].concat(d.buildings[0].hex.q + ',' + d.buildings[0].hex.r)),
      (d) => (d.bubbles = [{ key: '__proto__', text: 'x', until: 1 }]),
      (d) => (d.bubbles = [{ key: 'c1', text: '<img onerror=x>'.repeat(20), until: 1 }]),
    ]
    for (const e of edits) { const d = good(); e(d); rejects(JSON.stringify(d)) }
  })
  it('is never mutating the caller: rejected parse leaves a world as it was', () => {
    const w = play('hills'); run(w, 300)
    const before = text(w)
    rejects('{"version":1,"seed":"meadow"}')
    expect(text(w)).toBe(before)
    expect(hexKey(w.map.hq)).toBe('0,0')
  })
})
