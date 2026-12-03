import { describe, expect, it } from 'vitest'
import { hexesInRadius, type Hex } from '../src/sim/hex'
import { describeHex } from '../src/sim/info'
import { hexKey, type GameMap, type Tile } from '../src/sim/mapgen'
import { World } from '../src/sim/world'

function map(): GameMap {
  const tiles = new Map<string, Tile>()
  for (const h of hexesInRadius({ q: 0, r: 0 }, 6)) tiles.set(hexKey(h), { terrain: 'meadow', hill: false })
  tiles.set('-2,0', { terrain: 'forest', hill: false })
  return { seed: 't', radius: 8, tiles, hq: { q: 0, r: 0 } }
}
const run = (w: World, secs: number) => {
  for (let i = 0; i < Math.round(secs * 10); i++) w.tick(0.1)
}
const SAW: Hex = { q: 0, r: 1 }

describe('info panel data', () => {
  it('describes a bare hex', () => {
    const w = new World(map())
    expect(describeHex(w, { q: -2, r: 0 }).title).toMatch(/forest/i)
    expect(describeHex(w, { q: 5, r: 0 }).state).toMatch(/outside/i)
    expect(describeHex(w, { q: 0, r: 0 }).title).toMatch(/headquarters/i)
  })
  it('a site shows delivery progress, then a building shows its build progress', () => {
    const w = new World(map())
    w.place('sawmill', SAW)
    expect(describeHex(w, SAW)).toMatchObject({ title: 'Sawmill', progress: 0 })
    const b = w.buildings.get(hexKey(SAW))!
    for (let i = 0; i < 100 && b.state !== 'building'; i++) w.tick(0.1)
    run(w, 2)
    const i = describeHex(w, SAW)
    expect(i.state).toBe('Under construction')
    expect(i.progress).toBeGreaterThan(0)
  })
  it('a sawmill without logs says which input is missing; points are reported', () => {
    const w = new World(map())
    w.place('sawmill', SAW)
    run(w, 40)
    const b = w.buildings.get(hexKey(SAW))!
    expect(b.state).toBe('blocked')
    const i = describeHex(w, SAW)
    expect(i.missing).toBe('log')
    expect(i.state).toMatch(/logs/i)
    expect(i.points).toBe(b.points)
  })
  it('a working building has a progress bar between 0 and 1', () => {
    const w = new World(map())
    w.place('sawmill', SAW)
    run(w, 40)
    const b = w.buildings.get(hexKey(SAW))!
    b.state = 'working'
    b.timer = 3
    const p = describeHex(w, SAW).progress!
    expect(p).toBeGreaterThan(0)
    expect(p).toBeLessThan(1)
  })
})
