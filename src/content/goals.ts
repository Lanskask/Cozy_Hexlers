export type GoalKind = 'bread' | 'hexes' | 'points' | 'quarries' | 'tower'
/** `kind` says what is measured (see `goalProgress` in sim/goals.ts); `target` is the number to reach. */
export interface Goal { id: string; kind: GoalKind; text: string; target: number }

/** The goals of every map. First-pass numbers; we tune by playing so a map takes 15-20 minutes. */
export const GOALS: Goal[] = [
  { id: 'bread', kind: 'bread', text: 'Bake 30 bread', target: 30 },
  { id: 'hexes', kind: 'hexes', text: 'Own 60 hexes', target: 60 },
  { id: 'points', kind: 'points', text: 'Reach 500 points', target: 500 },
  { id: 'quarries', kind: 'quarries', text: 'Connect every quarry to the HQ', target: 1 },
  { id: 'tower', kind: 'tower', text: 'Build a watchtower', target: 1 },
]
