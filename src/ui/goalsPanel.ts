import { goalProgress } from '../sim/goals'
import type { World } from '../sim/world'

/** Right panel: one line per goal with a progress bar. `update` refreshes it. */
export function createGoalsPanel() {
  const el = document.createElement('div')
  el.id = 'goals'
  document.body.append(el)
  return {
    update(w: World) {
      el.innerHTML = '<h3>Goals</h3>' + w.goals.map((g) => {
        const { value, target } = goalProgress(w, g)
        const done = w.done.has(g.id)
        const shown = g.kind === 'quarries' || g.kind === 'tower' ? '' : ` ${Math.floor(value)}/${target}`
        return `<div class="goal${done ? ' done' : ''}" data-goal="${g.id}"><span>${g.text}${shown}</span><div class="bar"><i style="width:${(100 * value) / target}%"></i></div></div>`
      }).join('')
    },
  }
}
