import type { World } from '../sim/world'

const SPEEDS = [['Pause', 0], ['x1', 1], ['x2', 2], ['x3', 3]] as const

/** Top bar: stock counts, carriers busy/total and the speed buttons. `update` refreshes the numbers. */
export function createHud(onSpeed: (s: number) => void) {
  const bar = document.createElement('div')
  bar.id = 'hud'
  bar.innerHTML = `<span data-log></span><span data-plank></span><span data-stone></span><span data-grain></span><span data-flour></span><span data-bread></span><span data-carriers></span><span data-own></span><span data-score></span><span class="speed"></span>`
  const speed = bar.querySelector('.speed')!
  for (const [label, s] of SPEEDS) {
    const b = document.createElement('button')
    b.textContent = label
    b.classList.toggle('active', s === 1)
    b.addEventListener('click', () => {
      speed.querySelectorAll('button').forEach((x) => x.classList.toggle('active', x === b))
      onSpeed(s)
    })
    speed.append(b)
  }
  const text = (k: string, v: string) => (bar.querySelector(`[data-${k}]`)!.textContent = v)
  document.body.append(bar)
  return {
    update(w: World) {
      text('log', `Logs ${w.stock.log}`)
      text('plank', `Planks ${w.stock.plank}`)
      text('stone', `Stone ${w.stock.stone}`)
      text('grain', `Grain ${w.stock.grain}`)
      text('flour', `Flour ${w.stock.flour}`)
      text('bread', `Bread ${w.stock.bread}`)
      text('own', `Own ${w.territoryCount()} hexes`)
      text('score', `Score ${w.score}`)
      text('carriers', `Carriers ${w.busyCarriers}/${w.carriers.length}`)
    },
  }
}
