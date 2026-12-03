/** Top-left panel: shows the current seed, lets the player type another one or roll a random one. */
export function createSeedBar(initial: string, onSeed: (seed: string) => void) {
  const bar = document.createElement('div')
  bar.id = 'seedbar'
  bar.innerHTML = `
    <label>Seed <input type="text" maxlength="24" spellcheck="false"></label> <span class="best" data-best></span>
    <button data-go>New island</button><button data-dice title="Random seed">🎲</button>
    <div class="hint">WASD / right-drag: move · wheel: zoom · Q/E: rotate<br>Build menu below: pick a tool, click a hex · R road · X demolish · Esc/right-click: off</div>`
  const input = bar.querySelector('input')!
  const apply = (seed: string) => { input.value = seed; onSeed(seed) }
  const go = () => apply(input.value.trim() || initial)
  bar.querySelector('[data-go]')!.addEventListener('click', go)
  bar.querySelector('[data-dice]')!.addEventListener('click', () => apply(Math.random().toString(36).slice(2, 8)))
  input.addEventListener('keydown', (e) => e.key === 'Enter' && go())
  document.body.append(bar)
  apply(initial)
  return {
    /** Shows another seed in the box (after a load) without making a new island. */
    setSeed: (seed: string) => (input.value = seed),
    setBest: (n: number) => (bar.querySelector('[data-best]')!.textContent = n ? `Best ${n}` : ''),
  }
}
