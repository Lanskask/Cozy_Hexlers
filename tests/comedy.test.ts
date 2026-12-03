import { describe, expect, it } from 'vitest'
import { BARK_MAX, BARK_MIN, BARK_SECS, CHEER_SECS, NAP_AFTER } from '../src/content/balance'
import { hexesInRadius, type Hex } from '../src/sim/hex'
import { hexKey, type GameMap, type Tile } from '../src/sim/mapgen'
import { World } from '../src/sim/world'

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
const WOOD: Hex = { q: -1, r: -1 }
const SAW: Hex = { q: 0, r: 1 }
function chain() {
  const w = new World(map())
  w.toggleRoad({ q: -1, r: 0 })
  w.place('woodcutter', WOOD)
  w.place('sawmill', SAW)
  return w
}
const economy = (w: World) => JSON.stringify([w.stock, w.made, w.score, w.production, [...w.buildings.values()].map((b) => [b.state, b.outbox.length])])

describe('speech bubbles', () => {
  it('each settler schedules its next bark 20-40 s ahead', () => {
    const w = chain()
    const last = new Map<string, number>()
    let changes = 0
    for (let i = 0; i < 3000; i++) {
      w.tick(0.1)
      const speakers: [string, number][] = [
        ...w.carriers.map((c) => [`c${c.id}`, c.nextBark] as [string, number]),
        ...[...w.buildings].map(([k, b]) => [`b${k}`, b.nextBark] as [string, number]),
      ]
      for (const [k, next] of speakers) {
        if (last.has(k) && last.get(k) !== next) {
          changes++
          expect(next - w.time).toBeGreaterThanOrEqual(BARK_MIN - 1e-9)
          expect(next - w.time).toBeLessThanOrEqual(BARK_MAX + 0.1)
        }
        last.set(k, next)
      }
    }
    expect(changes).toBeGreaterThan(10)
  })
  it('a bark appears, shows for BARK_SECS and goes away; a settler never has two', () => {
    const w = chain()
    w.carriers[0].nextBark = 0
    w.tick(0.1)
    const first = w.bubbles.get('c0')!
    expect(first.text.length).toBeGreaterThan(0)
    w.carriers[0].nextBark = 0 // forced again while the bubble is up: it is not replaced
    w.tick(0.1)
    expect([...w.bubbles.keys()].filter((k) => k === 'c0')).toHaveLength(1)
    expect(w.bubbles.get('c0')).toBe(first)
    run(w, BARK_SECS + 0.3)
    expect(w.bubbles.has('c0')).toBe(false)
  })
  it('barks do not change the economy, and the same seed gives the same barks', () => {
    const quiet = chain(), loud = chain(), loud2 = chain()
    quiet.barks = false
    const log = (w: World) => {
      const seen: string[] = []
      for (let i = 0; i < 4000; i++) {
        w.tick(0.1)
        for (const [k, b] of w.bubbles) if (b.until === w.time + BARK_SECS) seen.push(`${w.time.toFixed(1)} ${k} ${b.text}`)
      }
      return seen
    }
    log(quiet)
    const a = log(loud), b = log(loud2)
    expect(economy(loud)).toBe(economy(quiet))
    expect(a.length).toBeGreaterThan(5)
    expect(a).toEqual(b)
    expect(quiet.bubbles.size).toBe(0)
  })
  it('a worker with a missing input shows it and sometimes barks about it', () => {
    const w = chain()
    run(w, 30)
    const saw = w.buildings.get(hexKey(SAW))!
    saw.inbox = {}
    saw.outbox = []
    w.demolish(WOOD) // nobody feeds it any more
    for (let i = 0; i < 150 && saw.state !== 'blocked'; i++) w.tick(0.1) // the current cycle finishes first
    expect(saw.state).toBe('blocked')
    const texts = new Set<string>()
    for (let i = 0; i < 200; i++) {
      saw.nextBark = 0
      w.bubbles.delete(`b${hexKey(SAW)}`)
      w.tick(0.1)
      texts.add(w.bubbles.get(`b${hexKey(SAW)}`)?.text ?? '')
    }
    expect([...texts].some((t) => t.includes('logs'))).toBe(true)
    expect([...texts].some((t) => !t.includes('logs'))).toBe(true)
  })
})

describe('demolish', () => {
  it('takes the building bubble with it (no bubble over an empty hex)', () => {
    const w = chain()
    const key = `b${hexKey(SAW)}`
    w.bubbles.set(key, { text: 'hi', until: w.time + BARK_SECS })
    w.demolish(SAW)
    expect(w.bubbles.has(key)).toBe(false)
  })
})

describe('comic moments', () => {
  it('an idle carrier standing on a road naps after NAP_AFTER seconds and wakes up for a job', () => {
    const w = new World(map())
    w.toggleRoad({ q: -1, r: 0 })
    const c = w.carriers[0]
    for (const o of w.carriers) o.at = { q: -1, r: 0 } // all on the road; the first one gets the job
    run(w, NAP_AFTER - 2)
    expect(c.napping).toBe(false)
    run(w, 3)
    expect(c.napping).toBe(true)
    expect(w.bubbles.get('c0')?.text).toMatch(/Z/)
    w.place('sawmill', { q: -1, r: 1 }) // a job: planks from the HQ
    run(w, 0.3)
    expect(c.job || c.path.length).toBeTruthy()
    expect(c.napping).toBe(false)
    expect(w.bubbles.get('c0')?.text ?? '').not.toMatch(/Z/)
  })
  it('a carrier waiting inside the HQ never naps (nobody would see it)', () => {
    const w = new World(map())
    run(w, NAP_AFTER * 3)
    expect(w.carriers.some((c) => c.napping)).toBe(false)
  })
  it('a woodcutter shakes his fist when he barks while working, then calms down', () => {
    const w = chain()
    const wood = w.buildings.get(hexKey(WOOD))!
    for (let i = 0; i < 1200 && !(wood.worker && wood.state === 'working'); i++) w.tick(0.1)
    expect(wood.state).toBe('working')
    wood.nextBark = 0
    w.tick(0.1)
    expect(wood.pose).toBe('fist')
    run(w, BARK_SECS + 0.3)
    expect(wood.pose).toBe(null)
  })
  it('reaching a goal makes everybody jump for CHEER_SECS', () => {
    const w = new World(map())
    w.goals = [{ id: 'p', kind: 'points', text: 'p', target: 10 }]
    w.tick(0.1)
    expect(w.time).toBeGreaterThanOrEqual(w.cheerUntil)
    w.production = 20
    w.tick(0.1)
    expect(w.cheerUntil).toBeCloseTo(w.time + CHEER_SECS)
    run(w, CHEER_SECS + 0.2)
    expect(w.time).toBeGreaterThan(w.cheerUntil)
  })
})
