import { BUILDINGS, POINTS, type BuildingType } from '../content/balance'
import { hexesInRadius, type Hex } from './hex'
import { hexKey, neighbours } from './mapgen'
import type { World } from './world'

const count = (w: World, h: Hex, type: BuildingType) => neighbours(h).filter((n) => w.buildings.get(hexKey(n))?.type === type).length

/** Adjacency points a `type` building at `h` has right now: terrain in range, its own fields, mills next to a bakery. */
export function adjacency(w: World, type: BuildingType, h: Hex): number {
  const near = BUILDINGS[type].near
  let n = 0
  if (near) {
    // `trees` has every hex that was forest, so a felled hex still counts
    const hit = (k: string) => (near.terrain === 'forest' ? w.trees.has(k) : w.map.tiles.get(k)?.terrain === 'rocks')
    n += hexesInRadius(h, near.radius).filter((x) => hit(hexKey(x))).length * (near.terrain === 'forest' ? POINTS.perForest : POINTS.perRock)
  }
  if (type === 'mill') n += [...w.fields.values()].filter((f) => f.mill === hexKey(h)).length * POINTS.perField
  if (type === 'bakery') n += count(w, h, 'mill') * POINTS.bakeryNextToMill
  return n
}

/** The points that placing `type` at `h` would add to the score: its own adjacency, plus the bonus a mill gives bakeries next to it. */
export const previewPoints = (w: World, type: BuildingType, h: Hex) =>
  adjacency(w, type, h) + (type === 'mill' ? count(w, h, 'bakery') * POINTS.bakeryNextToMill : 0)
