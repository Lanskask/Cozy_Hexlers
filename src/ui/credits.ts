import { KITS } from '../content/credits'

/** A "Credits" button bottom-left; it opens a box with the asset credits. Esc or a click closes it. */
export function createCredits() {
  const btn = document.createElement('button')
  btn.id = 'credits'
  btn.textContent = 'Credits'
  const box = document.createElement('div')
  box.id = 'creditsbox'
  box.hidden = true
  box.innerHTML = `<div class="card"><h2>Credits</h2><p>Assets by <a href="https://kenney.nl" target="_blank" rel="noopener">Kenney (kenney.nl)</a>, CC0.</p><ul>${KITS.map((k) => `<li><b>${k.name}</b>: ${k.use}</li>`).join('')}</ul><button>Close</button></div>`
  const set = (open: boolean) => (box.hidden = !open)
  btn.addEventListener('click', () => set(true))
  box.addEventListener('click', (e) => (e.target === box || e.target instanceof HTMLButtonElement) && set(false))
  addEventListener('keydown', (e) => e.key === 'Escape' && set(false))
  document.body.append(btn, box)
}
