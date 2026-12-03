import { HEX_GOAL_SHARE } from './balance'

export type GoalKind = 'bread' | 'hexes' | 'points' | 'quarries' | 'tower'
/** `kind` says what is measured (see `goalProgress` in sim/goals.ts); `target` is the number to reach. */
export interface Goal { id: string; kind: GoalKind; text: string; target: number }

/** The goals of every map. First-pass numbers (see DECISIONS.md); a map should take 12-20 minutes. */
export const GOALS: Goal[] = [
  { id: 'bread', kind: 'bread', text: 'Bake 90 bread', target: 90 },
  { id: 'hexes', kind: 'hexes', text: 'Own N hexes', target: 0 }, // template: `goalsFor` sets N from the island size
  { id: 'points', kind: 'points', text: 'Reach 1000 points', target: 1000 },
  { id: 'quarries', kind: 'quarries', text: 'Connect every quarry to the HQ', target: 1 },
  { id: 'tower', kind: 'tower', text: 'Build a watchtower', target: 1 },
]

/** The goals of one island: "Own N hexes" is a share of the land, so small islands stay winnable. */
export function goalsFor(landHexes: number): Goal[] {
  const n = Math.round(HEX_GOAL_SHARE * landHexes)
  return GOALS.map((g) => (g.kind === 'hexes' ? { ...g, target: n, text: `Own ${n} hexes` } : g))
}
