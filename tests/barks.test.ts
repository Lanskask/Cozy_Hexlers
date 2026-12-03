import { describe, expect, it } from 'vitest'
import { BUILDINGS } from '../src/content/balance'
import { BARKS, CARRIER_BARKS, MISSING_BARKS, missingBark } from '../src/content/barks'
import { catalog } from '../src/assets/catalog'
import { KITS } from '../src/content/credits'

describe('bark content', () => {
  it('every building type has at least 6 barks and carriers at least 10', () => {
    for (const type of Object.keys(BUILDINGS)) expect(BARKS[type as keyof typeof BARKS]?.length, type).toBeGreaterThanOrEqual(6)
    expect(CARRIER_BARKS.length).toBeGreaterThanOrEqual(10)
  })
  it('no bark is empty and none repeats, in a list or across lists', () => {
    const all = [...Object.values(BARKS).flat(), ...CARRIER_BARKS, ...MISSING_BARKS]
    for (const s of all) expect(s.trim().length).toBeGreaterThan(0)
    expect(new Set(all).size).toBe(all.length)
  })
  it('missing-input barks name the item', () => {
    expect(MISSING_BARKS.every((s) => s.includes('{item}'))).toBe(true)
    expect(missingBark('log', () => 0)).toContain('logs')
    expect(missingBark('log', () => 0)).not.toContain('{')
  })
  it('the credits list every kit the catalog uses', () => {
    const used = new Set(Object.values(catalog).map((d) => d.kit))
    expect(new Set(KITS.map((k) => k.id))).toEqual(used)
  })
})
