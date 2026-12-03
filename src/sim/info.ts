import { BUILD_TIME, BUILDINGS, type Item } from '../content/balance'
import { ITEM_NOUN as NOUN } from '../content/barks'
import { hexKey } from './mapgen'
import type { Hex } from './hex'
import type { Building, World } from './world'

/** What the info panel shows for a hex. `progress` is 0..1 or null; `points` is null when the hex has no building. */
export interface Info { title: string; state: string; missing: Item | null; progress: number | null; points: number | null }

/** The first input a blocked building lacks, or null. */
export function missingInput(b: Building): Item | null {
  if (b.state !== 'blocked') return null
  const need = Object.entries(BUILDINGS[b.type].work?.in ?? {}) as [Item, number][]
  return need.find(([i, n]) => (b.inbox[i] ?? 0) < n)?.[0] ?? null
}

function building(w: World, b: Building): Info {
  const d = BUILDINGS[b.type]
  const base = { title: d.name, missing: missingInput(b), points: b.points }
  if (b.state === 'site') {
    const cost = Object.entries(d.cost) as [Item, number][]
    const have = cost.reduce((s, [i, n]) => s + Math.min(b.inbox[i] ?? 0, n), 0)
    return { ...base, state: w.connected(b) ? 'Waiting for materials' : 'Waiting for a road', progress: have / cost.reduce((s, [, n]) => s + n, 0) }
  }
  if (b.state === 'building') return { ...base, state: 'Under construction', progress: 1 - b.timer / BUILD_TIME }
  if (!d.work) return { ...base, state: 'Standing guard', progress: null }
  if (!w.connected(b)) return { ...base, state: 'No road at the entrance', progress: null }
  if (!b.worker) return { ...base, state: 'Waiting for its worker', progress: null }
  if (b.state === 'working') return { ...base, state: 'Working', progress: 1 - b.timer / d.work.secs }
  if (base.missing) return { ...base, state: `Missing ${NOUN[base.missing]}`, progress: null }
  return { ...base, state: b.outbox.length ? 'Output is full' : 'Nothing to do here', progress: null }
}

export function describeHex(w: World, h: Hex): Info {
  const key = hexKey(h)
  const b = w.buildings.get(key)
  if (b) return building(w, b)
  const t = w.map.tiles.get(key)?.terrain
  const title = key === hexKey(w.map.hq) ? 'Headquarters' : w.roads.has(key) ? 'Road' : w.fields.has(key) ? 'Grain field' : t ? t[0].toUpperCase() + t.slice(1) : 'Open sea'
  return { title, state: w.owns(h) ? 'In your territory' : 'Outside your territory', missing: null, progress: null, points: null }
}
