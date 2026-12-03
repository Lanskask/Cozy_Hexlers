import { POINTS } from '../content/balance'
import type { Goal } from '../content/goals'
import type { World } from './world'

/** How far goal `g` is. A goal that was done stays done. */
export function goalProgress(w: World, g: Goal): { value: number; target: number } {
  const { target } = g
  if (w.done.has(g.id)) return { value: target, target }
  const bs = [...w.buildings.values()]
  const quarries = bs.filter((b) => b.type === 'quarry')
  const value =
    g.kind === 'bread' ? w.made.bread
    : g.kind === 'hexes' ? w.territoryCount()
    : g.kind === 'points' ? w.score
    : g.kind === 'quarries' ? (quarries.length ? quarries.filter((b) => w.connected(b)).length / quarries.length : 0)
    : bs.some((b) => b.type === 'watchtower' && b.state !== 'site' && b.state !== 'building') ? 1 : 0
  return { value: Math.min(value, target), target }
}

export const starsFor = (score: number) => POINTS.stars.filter((s) => score >= s).length || 1

/** Latches finished goals; when the last one is done the end screen state starts (once). */
export function updateGoals(w: World) {
  for (const g of w.goals) {
    const p = goalProgress(w, g)
    if (p.value >= p.target) w.done.add(g.id)
  }
  if (w.endState === 'playing' && w.goals.every((g) => w.done.has(g.id))) w.endState = 'end', w.stars = starsFor(w.score)
}
