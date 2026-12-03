import { hexDistance, hexToWorld, hexesInRadius, type Hex } from './hex'
import { makeNoise, makeRng } from './rng'

export type Terrain = 'meadow' | 'forest' | 'rocks' | 'mountain' | 'water'

export interface Tile {
  terrain: Terrain
  /** Cosmetic only: a meadow drawn as a gentle hill. Still buildable. */
  hill: boolean
}

export interface GameMap {
  seed: string
  /** Every hex within this radius of (0, 0) has a tile; the outer ring is water. */
  radius: number
  tiles: Map<string, Tile>
  hq: Hex
}

export const hexKey = (h: Hex) => `${h.q},${h.r}`
const DIRS: Hex[] = [{ q: 1, r: 0 }, { q: 1, r: -1 }, { q: 0, r: -1 }, { q: -1, r: 0 }, { q: -1, r: 1 }, { q: 0, r: 1 }]
export const neighbours = (h: Hex): Hex[] => DIRS.map((d) => ({ q: h.q + d.q, r: h.r + d.r }))

export const MAP_RADIUS = 7
const MIN_LAND = 85
const MAX_LAND = 110

/** Same seed, same island. Land is grown outwards from the HQ hex, so it is always one connected piece. */
export function generateMap(seed: string): GameMap {
  const rng = makeRng(seed)
  const shape = makeNoise(`${seed}:shape`)
  const rock = makeNoise(`${seed}:rock`)
  const wood = makeNoise(`${seed}:wood`)
  const lumpy = makeNoise(`${seed}:hill`)
  const at = (h: Hex) => hexToWorld(h)

  const all = hexesInRadius({ q: 0, r: 0 }, MAP_RADIUS)
  // High score = likely land: noisy, but strongly pulled towards the centre.
  const score = (h: Hex) => shape(at(h).x * 0.3 + 50, at(h).z * 0.3 + 50) - hexDistance(h, { q: 0, r: 0 }) * 0.12

  const target = MIN_LAND + Math.floor(rng() * (MAX_LAND - MIN_LAND + 1))
  const land = new Set<string>([hexKey({ q: 0, r: 0 })])
  while (land.size < target) {
    let best: Hex | null = null
    for (const h of all) {
      if (land.has(hexKey(h)) || hexDistance(h, { q: 0, r: 0 }) >= MAP_RADIUS) continue // keep a water rim
      if (!neighbours(h).some((n) => land.has(hexKey(n)))) continue
      if (!best || score(h) > score(best)) best = h
    }
    if (!best) break
    land.add(hexKey(best))
  }

  const tiles = new Map<string, Tile>()
  for (const h of all) {
    const k = hexKey(h)
    if (!land.has(k)) { tiles.set(k, { terrain: 'water', hill: false }); continue }
    const { x, z } = at(h)
    const r = rock(x * 0.45, z * 0.45)
    const w = wood(x * 0.4, z * 0.4)
    const terrain: Terrain = r > 0.7 ? 'mountain' : r > 0.6 ? 'rocks' : w > 0.52 ? 'forest' : 'meadow'
    tiles.set(k, { terrain, hill: terrain === 'meadow' && lumpy(x * 0.6, z * 0.6) > 0.62 })
  }

  const hq = { q: 0, r: 0 }
  tiles.set(hexKey(hq), { terrain: 'meadow', hill: false })
  guaranteeFairStart(tiles, hq, rng)
  // The first road must start next to the HQ, so the ring around it is always meadow.
  for (const n of neighbours(hq)) if (tiles.get(hexKey(n))?.terrain !== 'water') tiles.set(hexKey(n), { terrain: 'meadow', hill: false })
  return { seed, radius: MAP_RADIUS, tiles, hq }
}

/** The HQ must have meadow to build on, forest for a woodcutter and rocks for a quarry within reach. */
function guaranteeFairStart(tiles: Map<string, Tile>, hq: Hex, rng: () => number) {
  const near = hexesInRadius(hq, 3).filter((h) => hexDistance(h, hq) > 1 && tiles.get(hexKey(h))!.terrain !== 'water')
  const count = (t: Terrain) => near.filter((h) => tiles.get(hexKey(h))!.terrain === t).length
  const need: [Terrain, number][] = [['forest', 4], ['rocks', 3], ['meadow', 8]]
  for (const [terrain, min] of need) {
    while (count(terrain) < min) {
      // Convert from the most plentiful other terrain, so we never starve another need.
      const donors = near.filter((h) => {
        const t = tiles.get(hexKey(h))!.terrain
        return t !== terrain && (t === 'mountain' || t === 'meadow' ? count(t) > (t === 'meadow' ? 8 : 0) : count(t) > 4)
      })
      if (!donors.length) break
      const h = donors[Math.floor(rng() * donors.length)]
      tiles.set(hexKey(h), { terrain, hill: false })
    }
  }
}
