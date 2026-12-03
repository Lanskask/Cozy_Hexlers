import { readMeta } from './save'

/** The two calls we need from `localStorage`; tests pass a Map-backed one, `null` means no storage at all. */
export interface KV { getItem(k: string): string | null; setItem(k: string, v: string): void }
export const SLOTS = 3
export type SlotName = 'auto' | '1' | '2' | '3'
const PREFIX = 'hexlers.'
const MAX_BEST = 500

/** Saves by name (`auto`, `1`..`3`) and the best score per seed. Every storage access is guarded: a failure means "unavailable", never an exception. */
export function createSaveStore(kv: KV | null) {
  let ok = kv !== null
  const read = (k: string) => {
    try { return kv?.getItem(PREFIX + k) ?? null } catch { ok = false; return null }
  }
  const write = (k: string, v: string) => {
    try { kv!.setItem(PREFIX + k, v); return true } catch { ok = false; return false }
  }

  // Entries, not an object: a seed may be called "__proto__".
  const best = new Map<string, number>()
  try {
    for (const e of JSON.parse(read('best') ?? '[]') as unknown[]) {
      if (Array.isArray(e) && typeof e[0] === 'string' && typeof e[1] === 'number' && e[1] > 0 && Number.isFinite(e[1]) && best.size < MAX_BEST) best.set(e[0], e[1])
    }
  } catch { /* damaged record: start empty */ }

  return {
    get available() { return ok },
    put: (name: SlotName, text: string) => write(name, text),
    get: (name: SlotName) => read(name),
    info(name: SlotName) {
      const t = read(name)
      return t === null ? null : readMeta(t)
    },
    best: (seed: string) => best.get(seed) ?? 0,
    /** Keeps the highest score of `seed`; writes only when it grows. */
    recordBest(seed: string, score: number) {
      if (score <= (best.get(seed) ?? 0) || (!best.has(seed) && best.size >= MAX_BEST)) return
      best.set(seed, score)
      write('best', JSON.stringify([...best]))
    },
  }
}
