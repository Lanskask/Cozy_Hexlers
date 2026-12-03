import { describe, expect, it } from 'vitest'
import { generateMap } from '../src/sim/mapgen'
import { serialise } from '../src/sim/save'
import { SLOTS, createSaveStore, type KV } from '../src/sim/saveStore'
import { World } from '../src/sim/world'

const memory = (): KV & { data: Map<string, string> } => {
  const data = new Map<string, string>()
  return { data, getItem: (k) => data.get(k) ?? null, setItem: (k, v) => void data.set(k, v) }
}
const save = (seed: string, score = 0, at = Date.now()) => {
  const w = new World(generateMap(seed))
  w.production = score
  return JSON.stringify(serialise(w, at))
}

describe('slots', () => {
  it('are independent: writing one leaves the others alone', () => {
    const s = createSaveStore(memory())
    expect(SLOTS).toBe(3)
    s.put('1', save('a', 10))
    s.put('2', save('b', 20))
    expect(s.info('1')).toMatchObject({ seed: 'a', score: 10 })
    expect(s.info('2')).toMatchObject({ seed: 'b', score: 20 })
    expect(s.info('3')).toBeNull()
    s.put('1', save('c', 30))
    expect(s.info('2')).toMatchObject({ seed: 'b', score: 20 })
    expect(s.info('1')).toMatchObject({ seed: 'c', score: 30 })
    expect(s.info('auto')).toBeNull()
  })

  it('survive a new store on the same storage, and a corrupt slot just shows as empty', () => {
    const kv = memory()
    createSaveStore(kv).put('3', save('z', 5, 1234))
    createSaveStore(kv).put('2', save('y'))
    expect(createSaveStore(kv).info('2')?.savedAt).toBeGreaterThan(1.7e12) // a real clock reading
    expect(createSaveStore(kv).info('3')).toMatchObject({ seed: 'z', score: 5, savedAt: 1234 })
    expect(createSaveStore(kv).info('3')).not.toBeNull()
    kv.setItem('hexlers.3', '{"__proto__":1}')
    expect(createSaveStore(kv).info('3')).toBeNull()
  })
})

describe('best score per seed', () => {
  it('keeps the highest per seed and never lowers it', () => {
    const s = createSaveStore(memory())
    expect(s.best('a')).toBe(0)
    s.recordBest('a', 50)
    s.recordBest('a', 30)
    s.recordBest('b', 5)
    expect([s.best('a'), s.best('b'), s.best('c')]).toEqual([50, 5, 0])
    s.recordBest('a', 80)
    expect(s.best('a')).toBe(80)
  })

  it('persists, and a seed called __proto__ is just a seed', () => {
    const kv = memory()
    createSaveStore(kv).recordBest('__proto__', 7)
    createSaveStore(kv).recordBest('toString', 9)
    const again = createSaveStore(kv)
    expect([again.best('__proto__'), again.best('toString'), again.best('constructor')]).toEqual([7, 9, 0])
    expect(({} as any).polluted).toBeUndefined()
  })

  it('ignores a damaged best-score record', () => {
    const kv = memory()
    kv.setItem('hexlers.best', '[["a","x"],5,["b",-3],["ok",4]]')
    const s = createSaveStore(kv)
    expect([s.best('a'), s.best('b'), s.best('ok')]).toEqual([0, 0, 4])
    kv.setItem('hexlers.best', 'not json')
    expect(createSaveStore(kv).best('a')).toBe(0)
  })
})

describe('storage unavailable', () => {
  it('no storage at all: nothing throws, writes report false, best score lives in memory', () => {
    const s = createSaveStore(null)
    expect(s.available).toBe(false)
    expect(s.put('1', save('a'))).toBe(false)
    expect(s.get('1')).toBeNull()
    expect(s.info('auto')).toBeNull()
    s.recordBest('a', 9)
    expect(s.best('a')).toBe(9)
  })

  it('a storage that throws (quota, privacy mode) is handled the same way', () => {
    const boom: KV = { getItem: () => { throw new Error('denied') }, setItem: () => { throw new Error('quota') } }
    const s = createSaveStore(boom)
    expect(s.put('2', save('a'))).toBe(false)
    expect(s.get('2')).toBeNull()
    expect(() => s.recordBest('a', 1)).not.toThrow()
    expect(s.best('a')).toBe(1)
    expect(s.available).toBe(false)
  })
})
