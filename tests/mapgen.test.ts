import { describe, expect, it } from 'vitest'
import { hexDistance, hexesInRadius } from '../src/sim/hex'
import { generateMap, hexKey, neighbours } from '../src/sim/mapgen'

const seeds = Array.from({ length: 200 }, (_, i) => `seed-${i}`)
const landOf = (m: ReturnType<typeof generateMap>) => [...m.tiles].filter(([, t]) => t.terrain !== 'water')

describe('generateMap', () => {
  it('is deterministic: same seed, same map; different seed, different map', () => {
    const a = generateMap('cozy'), b = generateMap('cozy'), c = generateMap('other')
    expect([...a.tiles]).toEqual([...b.tiles])
    expect([...a.tiles]).not.toEqual([...c.tiles])
  })

  it('makes an island of 85-110 land hexes surrounded by water', () => {
    for (const s of seeds) {
      const m = generateMap(s)
      expect(landOf(m).length).toBeGreaterThanOrEqual(85)
      expect(landOf(m).length).toBeLessThanOrEqual(110)
      for (const h of hexesInRadius({ q: 0, r: 0 }, m.radius).filter((h) => hexDistance(h, { q: 0, r: 0 }) === m.radius)) {
        expect(m.tiles.get(hexKey(h))!.terrain).toBe('water')
      }
    }
  })

  it('is one connected island', () => {
    for (const s of seeds) {
      const m = generateMap(s)
      const seen = new Set([hexKey(m.hq)])
      const todo = [m.hq]
      while (todo.length) {
        for (const n of neighbours(todo.pop()!)) {
          const t = m.tiles.get(hexKey(n))
          if (t && t.terrain !== 'water' && !seen.has(hexKey(n))) { seen.add(hexKey(n)); todo.push(n) }
        }
      }
      expect(seen.size).toBe(landOf(m).length)
    }
  })

  it('gives a fair start: meadow, forest and rocks near the HQ', () => {
    for (const s of seeds) {
      const m = generateMap(s)
      expect(m.tiles.get(hexKey(m.hq))!.terrain).toBe('meadow')
      const near = hexesInRadius(m.hq, 3).map((h) => m.tiles.get(hexKey(h))!.terrain)
      for (const n of neighbours(m.hq)) expect(['meadow', 'water']).toContain(m.tiles.get(hexKey(n))?.terrain) // roads can start
      expect(near.filter((t) => t === 'forest').length).toBeGreaterThanOrEqual(4)
      expect(near.filter((t) => t === 'rocks').length).toBeGreaterThanOrEqual(3)
      expect(near.filter((t) => t === 'meadow').length).toBeGreaterThanOrEqual(8)
    }
  })
})
