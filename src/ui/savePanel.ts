import { AUTOSAVE_SECS } from '../content/balance'
import { MAX_SAVE_BYTES, SaveError, parseSave, serialise } from '../sim/save'
import { type SlotName, type createSaveStore } from '../sim/saveStore'
import type { World } from '../sim/world'

/** `localStorage`, or null where the browser refuses it (some file:// setups, private mode). */
export function browserStorage(): Storage | null {
  try {
    localStorage.setItem('hexlers.probe', '1')
    localStorage.removeItem('hexlers.probe')
    return localStorage
  } catch {
    return null
  }
}

const NAMES: SlotName[] = ['1', '2', '3']
/** Seeds come from files and storage: never put them into HTML raw. */
const esc = (t: string) => t.replace(/[<>&"']/g, (c) => `&#${c.charCodeAt(0)};`)
const when = (ms: number) => new Date(ms).toLocaleString([], { dateStyle: 'short', timeStyle: 'short' })

/**
 * Bottom-left "Save / Load" button and panel: autosave row (Continue), three slots (Save, Load) and file Export / Import.
 * If an autosave exists at start the panel opens with it offered; until the player answers (Continue, any load, or
 * closing the panel) autosave is paused, so the old one is not overwritten by the fresh island.
 */
export function createSavePanel(o: { store: ReturnType<typeof createSaveStore>; getWorld: () => World; load: (w: World) => void }) {
  const { store } = o
  const bar = document.createElement('div')
  bar.id = 'savebar'
  bar.innerHTML = `<button data-open>Save / Load</button><span data-status></span>`
  const panel = document.createElement('div')
  panel.id = 'savepanel'
  panel.hidden = true
  document.body.append(bar, panel)
  const status = bar.querySelector<HTMLElement>('[data-status]')!

  let pending = store.info('auto') !== null // an old autosave is waiting for an answer
  let message = { text: '', bad: false }
  let lastAuto = 0

  const say = (text: string, bad = false) => { message = { text, bad }; render() }
  const showStatus = () => {
    status.textContent = !store.available ? 'Browser storage unavailable: use Export / Import'
      : pending ? 'Autosave waits for your answer'
      : lastAuto ? `Autosaved ${new Date(lastAuto).toLocaleTimeString()}` : `Autosave every ${AUTOSAVE_SECS} s`
    status.classList.toggle('bad', !store.available)
  }
  const slotText = (n: SlotName, empty: string) => {
    const m = store.info(n)
    return m ? `${esc(m.seed)} · ${m.score} pts · ${when(m.savedAt)}` : empty
  }
  function render() {
    showStatus()
    panel.innerHTML = `<h3>Save / Load</h3>
      ${store.available ? '' : '<div class="msg bad">Browser storage is unavailable here, so slots and autosave cannot work. Use Export / Import to keep a save as a file.</div>'}
      <div class="msg${message.bad ? ' bad' : ''}">${esc(message.text)}</div>
      <div class="row${pending ? ' hot' : ''}"><span>Autosave: ${slotText('auto', 'none yet')}</span><button data-load="auto">Continue</button></div>
      ${NAMES.map((n) => `<div class="row"><span>Slot ${n}: ${slotText(n, 'empty')}</span><button data-save="${n}">Save</button><button data-load="${n}">Load</button></div>`).join('')}
      <div class="row"><button data-export>Export file</button><button data-import>Import file</button><input type="file" accept=".json,application/json" hidden></div>`
  }

  const loadText = (text: string | null, what: string) => {
    if (text === null) return say(`${what} is empty`, true)
    try {
      o.load(parseSave(text))
      pending = false
      say(`Loaded ${what}`)
    } catch (e) {
      say(e instanceof SaveError ? e.message : 'Could not load this save', true)
    }
  }
  const snapshot = () => JSON.stringify(serialise(o.getWorld(), Date.now()))

  panel.addEventListener('click', (e) => {
    const b = (e.target as HTMLElement).closest('button')
    if (!b) return
    if (b.dataset.save) {
      const n = b.dataset.save as SlotName
      const saved = store.put(n, snapshot())
      say(saved ? `Saved to slot ${n}` : 'Could not save: browser storage is unavailable. Use Export file.', !saved)
    } else if (b.dataset.load) {
      const n = b.dataset.load as SlotName
      loadText(store.get(n), n === 'auto' ? 'the autosave' : `slot ${n}`)
    } else if ('export' in b.dataset) {
      const a = document.createElement('a')
      a.href = URL.createObjectURL(new Blob([snapshot()], { type: 'application/json' }))
      a.download = `cozy-hexlers-${o.getWorld().map.seed.replace(/[^\w-]/g, '_')}.json`
      a.click()
      setTimeout(() => URL.revokeObjectURL(a.href), 1000)
      say('Exported a save file')
    } else if ('import' in b.dataset) panel.querySelector<HTMLInputElement>('input[type=file]')!.click()
  })
  panel.addEventListener('change', async (e) => {
    const input = e.target as HTMLInputElement
    const f = input.files?.[0]
    if (!f) return
    input.value = ''
    if (f.size > MAX_SAVE_BYTES) return say('This file is too large to be a save', true)
    loadText(await f.text().catch(() => null), 'the file')
  })

  const setOpen = (open: boolean) => {
    panel.hidden = !open
    if (open) message = { text: '', bad: false }, render()
    else pending = false // closing the offer is an answer
    showStatus()
  }
  bar.querySelector('[data-open]')!.addEventListener('click', () => setOpen(panel.hidden === true))

  /** Writes the autosave (not while an old one awaits an answer, not for an untouched island). */
  function autosave() {
    const w = o.getWorld()
    if (pending || (!w.buildings.size && !w.roads.size)) return
    if (store.put('auto', snapshot())) lastAuto = Date.now()
    showStatus()
    if (!panel.hidden) render()
  }
  setInterval(autosave, AUTOSAVE_SECS * 1000)
  addEventListener('pagehide', autosave)
  if (pending) setOpen(true)
  showStatus()
  return { autosave }
}
