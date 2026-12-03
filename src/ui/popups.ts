import { previewPoints } from '../sim/score'
import type { Hex } from '../sim/hex'
import type { BuildingType } from '../content/balance'
import type { World } from '../sim/world'

type Project = (h: Hex) => { x: number; y: number }

/** "+5" pop-ups for new score gains, and the "+N points" label that follows a building placement preview. */
export function createPopups(project: Project) {
  const preview = document.createElement('div')
  preview.id = 'preview'
  document.body.append(preview)
  let seen = 0
  return {
    /** Shows a pop-up for every gain since the last call; `w` may be a new world. */
    update(w: World) {
      if (seen > w.gains.length) seen = 0
      for (; seen < w.gains.length; seen++) {
        const g = w.gains[seen]
        const el = document.createElement('div')
        el.className = 'pop'
        el.textContent = `+${g.points}`
        const { x, y } = project(g.hex)
        el.style.left = `${x}px`
        el.style.top = `${y}px`
        document.body.append(el)
        setTimeout(() => el.remove(), 1400)
      }
    },
    setPreview(w: World, type: BuildingType | null, h: Hex | null) {
      preview.style.display = type && h ? 'block' : 'none'
      if (!type || !h) return
      const { x, y } = project(h)
      preview.style.left = `${x}px`
      preview.style.top = `${y}px`
      preview.textContent = `+${previewPoints(w, type, h)} points`
    },
    reset(w: World) {
      seen = w.gains.length
    },
  }
}
