import { missingInput } from '../sim/info'
import { ITEM_NOUN } from '../content/barks'
import type { World } from '../sim/world'

type Anchor = (key: string) => { x: number; y: number } | null

/** DOM speech bubbles that follow their settler, fade out before they go, plus a small "no <item>" icon over a blocked worker. */
export function createBubbles(anchor: Anchor, getWorld: () => World | undefined) {
  const layer = document.createElement('div')
  layer.id = 'bubbles'
  document.body.append(layer)
  const els = new Map<string, HTMLElement>()
  const show = (id: string, cls: string, text: string, key: string, fading: boolean) => {
    const at = anchor(key)
    let el = els.get(id)
    if (!at) return el?.remove(), els.delete(id)
    if (!el) layer.append((el = document.createElement('div'))), els.set(id, el), (el.className = cls)
    if (el.textContent !== text) el.textContent = text // a bark can turn into "Zzz..."
    el.classList.toggle('fade', fading)
    el.style.transform = `translate(${at.x}px, ${at.y}px) translate(-50%, -100%)`
    return true
  }
  const frame = () => {
    const w = getWorld()
    const live = new Set<string>()
    if (w) {
      for (const [key, b] of w.bubbles) if (show(key, 'bubble', b.text, key, b.until - w.time < 0.6)) live.add(key)
      for (const [k, b] of w.buildings) {
        const lacks = missingInput(b)
        if (lacks && b.worker && show(`!${k}`, 'need', `no ${ITEM_NOUN[lacks]}`, `b${k}`, false)) live.add(`!${k}`)
      }
    }
    for (const [id, el] of els) if (!live.has(id)) el.remove(), els.delete(id)
    requestAnimationFrame(frame)
  }
  frame()
}
