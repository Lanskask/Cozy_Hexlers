import { describeHex } from '../sim/info'
import { ITEM_NOUN } from '../content/barks'
import type { Hex } from '../sim/hex'
import type { World } from '../sim/world'

/** Right panel for the selected hex or building: state, missing input, progress bar and points. Hidden with no selection. */
export function createInfoPanel() {
  const el = document.createElement('div')
  el.id = 'info'
  el.hidden = true
  document.body.append(el)
  return {
    update(w: World, h: Hex | null) {
      el.hidden = !h
      if (!h) return
      const i = describeHex(w, h)
      el.innerHTML =
        `<h3>${i.title}</h3><div class="state">${i.state}</div>` +
        (i.missing ? `<div class="missing">Missing: ${ITEM_NOUN[i.missing]}</div>` : '') +
        (i.progress !== null ? `<div class="bar"><i style="width:${Math.round(100 * Math.min(1, Math.max(0, i.progress)))}%"></i></div>` : '') +
        (i.points !== null ? `<div>Points: <b>${i.points}</b></div>` : '')
    },
  }
}
