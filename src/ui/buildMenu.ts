import { BUILDINGS, type BuildingType } from '../content/balance'

export type Tool = { kind: 'road' } | { kind: 'build'; type: BuildingType } | { kind: 'demolish' } | null

/** Bottom bar: road tool, one button per building with its cost, demolish. Clicking the active button turns it off. */
export function createBuildMenu(onTool: (t: Tool) => void) {
  const bar = document.createElement('div')
  bar.id = 'buildmenu'
  const btn = (id: string, label: string, tool: Tool) => {
    const b = document.createElement('button')
    b.dataset.tool = id
    b.innerHTML = label
    b.addEventListener('click', () => set(b.classList.contains('active') ? null : tool))
    bar.append(b)
  }
  btn('road', 'Road <small>(R)</small>', { kind: 'road' })
  for (const [n, [type, d]] of Object.entries(BUILDINGS).entries()) {
    const cost = Object.entries(d.cost).map(([i, n]) => `${n} ${i}`).join(', ')
    btn(type, `${d.name} <small>(${n + 1})</small><small>${cost}</small>`, { kind: 'build', type: type as BuildingType })
  }
  btn('demolish', 'Demolish <small>(X)</small>', { kind: 'demolish' })
  /** Highlights the button of `t` and reports it; also called by keyboard shortcuts. */
  function set(t: Tool) {
    const id = !t ? '' : t.kind === 'build' ? t.type : t.kind
    for (const b of bar.querySelectorAll<HTMLButtonElement>('button')) b.classList.toggle('active', b.dataset.tool === id)
    onTool(t)
  }
  document.body.append(bar)
  return { set }
}
