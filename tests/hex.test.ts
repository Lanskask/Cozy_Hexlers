import { describe, expect, it } from 'vitest'
import { hexDistance, hexesInRadius, hexToWorld } from '../src/sim/hex'

describe('hex', () => {
  it('counts 3r(r+1)+1 hexes in a radius', () => {
    expect(hexesInRadius({ q: 0, r: 0 }, 3)).toHaveLength(37)
  })
  it('measures distance in steps', () => {
    expect(hexDistance({ q: 0, r: 0 }, { q: 2, r: -1 })).toBe(2)
    expect(hexDistance({ q: 1, r: 1 }, { q: -1, r: 2 })).toBe(2)
  })
  it('places neighbours exactly one tile width apart', () => {
    const a = hexToWorld({ q: 0, r: 0 })
    for (const n of [{ q: 1, r: 0 }, { q: 0, r: 1 }, { q: -1, r: 1 }]) {
      const b = hexToWorld(n)
      expect(Math.hypot(b.x - a.x, b.z - a.z)).toBeCloseTo(1)
    }
  })
})
