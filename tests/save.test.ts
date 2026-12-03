import { describe, expect, it } from 'vitest'
import { hexesInRadius } from '../src/sim/hex'
import { generateMap, hexKey, neighbours } from '../src/sim/mapgen'
import { SAVE_VERSION, SaveError, parseSave, serialise } from '../src/sim/save'
import { World } from '../src/sim/world'
import type { BuildingType } from '../src/content/balance'

const run = (w: World, ticks: number) => {
  for (let i = 0; i < ticks; i++) w.tick(0.1)
}
const text = (w: World, at = 1.8e12) => JSON.stringify(serialise(w, at))
const reload = (w: World) => parseSave(text(w))

/** A real island with roads on rings 1-2 and one of each building on ring 3 (first spot that fits). */
function chain(seed = 'meadow') {
  const w = new World(generateMap(seed))
  for (const ring of [1, 2]) for (const h of hexesInRadius(w.map.hq, ring)) w.toggleRoad(h)
  for (const type of ['woodcutter', 'quarry', 'sawmill', 'mill', 'bakery', 'watchtower'] as BuildingType[]) {
    const spot = hexesInRadius(w.map.hq, 3).find((h) => w.canPlace(type, h))
    if (spot) w.place(type, spot)
  }
  return w
}
const until = (w: World, pred: () => boolean, max = 6000) => {
  for (let i = 0; i < max && !pred(); i++) w.tick(0.1)
  expect(pred()).toBe(true)
}

describe('round trip', () => {
  it('serialise -> deserialise -> serialise is identical, on a fresh and on a busy world', () => {
    const fresh = new World(generateMap('abc'))
    expect(text(reload(fresh))).toBe(text(fresh))
    const w = chain()
    run(w, 1500)
    expect(w.buildings.size).toBeGreaterThan(3)
    expect(text(reload(w))).toBe(text(w))
  })

  it('carries seed, version and the end/sandbox flag', () => {
    const w = chain('seed-x')
    w.goals = w.goals.filter((g) => g.kind === 'points')
    w.production = 1000
    run(w, 2)
    expect(w.endState).toBe('end')
    const back = reload(w)
    expect([back.map.seed, back.endState, back.stars, back.done.has('points')]).toEqual(['seed-x', 'end', w.stars, true])
    w.keepBuilding()
    expect(reload(w).endState).toBe('sandbox')
    expect(serialise(w, 5).version).toBe(SAVE_VERSION)
  })

  it('restores felled forest as meadow and keeps the tree counts', () => {
    const w = chain()
    run(w, 4000)
    const felled = [...w.trees].filter(([, n]) => n === 0).map(([k]) => k)
    const back = reload(w)
    expect([...back.trees]).toEqual([...w.trees])
    for (const k of felled) expect(back.map.tiles.get(k)!.terrain).toBe('meadow')
  })
})

describe('determinism', () => {
  it('N ticks in one go equal N/2 ticks, save, load, N/2 ticks', () => {
    for (const seed of ['meadow', 'island-2']) {
      const a = chain(seed)
      run(a, 3000)
      const b = chain(seed)
      run(b, 1500)
      const c = reload(b)
      run(c, 1500)
      expect(text(c)).toBe(text(a))
      expect(a.barkRng()).toBe(c.barkRng()) // the bark generator is at the same place
    }
  })

  it('also holds when saved mid-construction and mid-delivery', () => {
    const a = chain()
    run(a, 2000)
    const b = chain()
    until(b, () => [...b.buildings.values()].some((x) => x.state === 'building'))
    expect([...b.buildings.values()].some((x) => x.state === 'building')).toBe(true) // sites under construction
    const mid = text(b)
    const c = parseSave(mid)
    const d = chain()
    until(d, () => d.carriers.some((x) => x.job?.picked && x.path.length > 0))
    const e = reload(d)
    run(b, 500)
    run(c, 500)
    expect(text(c)).toBe(text(b))
    run(d, 500)
    run(e, 500)
    expect(text(e)).toBe(text(d))
    expect(a.time).toBeGreaterThan(0)
  })
})

describe('hostile files', () => {
  const good = () => JSON.parse(text(chain())) as Record<string, any>
  const rejects = (data: unknown) => {
    expect(() => parseSave(typeof data === 'string' ? data : JSON.stringify(data))).toThrow(SaveError)
  }

  it('rejects garbage text', () => {
    for (const t of ['', 'not json', 'null', '42', '[]', '"x"', '{', '{}', 'x'.repeat(3_000_000)]) rejects(t)
  })

  it('rejects other versions clearly', () => {
    for (const v of [0, 2, 99, '1', null, undefined]) {
      const d = good()
      d.version = v
      rejects(d)
    }
    const d = good()
    d.version = 0
    expect(() => parseSave(JSON.stringify(d))).toThrow(/version/)
  })

  it('rejects a save with any top-level field missing', () => {
    for (const k of Object.keys(good())) {
      const d = good()
      delete d[k]
      rejects(d)
    }
  })

  it('rejects bad seeds', () => {
    for (const s of [5, null, {}, [], '', 'x'.repeat(100)]) {
      const d = good()
      d.seed = s
      rejects(d)
    }
  })

  it('rejects negative, fractional, huge and non-finite numbers', () => {
    const edits: ((d: any) => void)[] = [
      (d) => (d.stock.plank = -1),
      (d) => (d.stock.plank = 1.5),
      (d) => (d.stock.plank = 1e12),
      (d) => (d.stock.plank = '5'),
      (d) => (d.time = -3),
      (d) => (d.production = null),
      (d) => (d.buildings[0].timer = -500),
      (d) => (d.buildings[0].entrance = 9),
      (d) => (d.carriers[0].t = 7),
      (d) => (d.barkRng = -1),
    ]
    for (const edit of edits) {
      const d = good()
      edit(d)
      rejects(d)
    }
  })

  it('rejects huge arrays and unknown shapes', () => {
    const edits: ((d: any) => void)[] = [
      (d) => (d.roads = Array.from({ length: 100000 }, () => '0,1')),
      (d) => (d.carriers = Array.from({ length: 5000 }, () => d.carriers[0])),
      (d) => (d.queue = Array.from({ length: 100000 }, () => ({}))),
      (d) => (d.roads = 'a,b'),
      (d) => (d.buildings = { length: 2 }),
      (d) => (d.buildings[0].type = 'castle'),
      (d) => (d.buildings[0].hex = { q: 500, r: 0 }),
      (d) => (d.buildings[0].state = 'exploding'),
      (d) => (d.stock.gold = 5),
      (d) => (d.roads = ['999,999']),
      (d) => (d.buildings[0].hex = { q: 7, r: 0 }), // water rim
      (d) => (d.workers = [{ building: 'nope', at: { q: 0, r: 0 }, path: [], t: 0 }]),
      (d) => (d.fields = [{ key: '0,1', mill: 'nope', grown: 0 }]),
      (d) => (d.queue = [{ item: 'log', from: { q: 0, r: 0 }, to: { q: 1, r: 0 }, picked: false }]), // job nobody planned
    ]
    for (const edit of edits) {
      const d = good()
      edit(d)
      rejects(d)
    }
  })

  it('rejects prototype-pollution keys anywhere and leaves Object.prototype alone', () => {
    const raw = text(chain())
    rejects(raw.replace('{', '{"__proto__":{"polluted":true},'))
    rejects(raw.replace('"stock":{', '"stock":{"__proto__":{"polluted":true},'))
    rejects(raw.replace('{', '{"constructor":{"prototype":{"polluted":true}},'))
    expect(({} as any).polluted).toBeUndefined()
  })

  it('a rejected import leaves the running world untouched', () => {
    const w = chain()
    run(w, 200)
    const before = text(w)
    rejects('{"version":1}')
    expect(text(w)).toBe(before)
  })
})

describe('invariants of real play', () => {
  it('hold at every checkpoint, so the validator never refuses a genuine save', () => {
    const w = chain('meadow')
    for (let i = 0; i < 40; i++) {
      run(w, 100)
      expect(() => reload(w)).not.toThrow()
    }
    expect([...w.buildings.keys()].every((k) => neighbours(w.buildings.get(k)!.hex).length === 6)).toBe(true)
    expect(hexKey(w.map.hq)).toBe('0,0')
  })
})
