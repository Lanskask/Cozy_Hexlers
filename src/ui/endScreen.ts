import type { World } from '../sim/world'

/** The cheerful end screen: shown once when `world.endState` becomes 'end'; "Keep building" switches to sandbox. */
export function createEndScreen() {
  let el: HTMLElement | null = null
  let shownFor: World | null = null
  return {
    update(w: World, best = 0) {
      if (el && shownFor !== w) el.remove(), (el = null) // another world was loaded: rebuild for it
      if (w.endState === 'end' && !el) {
        shownFor = w
        el = document.createElement('div')
        el.id = 'endscreen'
        const stars = [1, 2, 3].map((n) => `<span class="${n <= w.stars ? '' : 'off'}">★</span>`).join('')
        el.innerHTML = `<div class="card"><h2>Your island is cozy!</h2><div>All goals done. Score: <b>${w.score}</b> · Best on this seed: <b>${Math.max(best, w.score)}</b></div><div class="stars">${stars}</div><button>Keep building</button></div>`
        el.querySelector('button')!.addEventListener('click', () => w.keepBuilding())
        document.body.append(el)
      } else if (w.endState !== 'end' && el) el.remove(), (el = null)
    },
  }
}
