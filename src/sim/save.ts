import { BUILDINGS, MAX_CARRIERS, OUTBOX_MAX, START_CARRIERS, START_STOCK, FIELD_GROW_SECS, type BuildingType, type Item } from '../content/balance'
import type { Hex } from './hex'
import { generateMap, hexKey } from './mapgen'
import { World, type Building, type BuildState, type Job } from './world'

/** Pure: World <-> plain JSON, no DOM. Loading rebuilds the island from the seed, then puts the saved state on it. */
export const SAVE_VERSION = 1
/** Limits for files from outside; a real save is well under 100 KB. */
export const MAX_SAVE_BYTES = 1_000_000
const MAX_JOBS = 2000
const BIG = 1e9
const MAX_EPOCH = 1e14 // milliseconds since 1970
const ITEMS = Object.keys(START_STOCK) as Item[]
const STATES: BuildState[] = ['site', 'building', 'idle', 'working', 'blocked']

/** A save that cannot be used; `message` is fit to show the player. */
export class SaveError extends Error {}
const bad = (m: string): never => { throw new SaveError(m) }

type Obj = Record<string, unknown>
export type SaveData = ReturnType<typeof serialise>

// ---- world -> JSON --------------------------------------------------------------------------------------------------

/** Maps and Sets become arrays of entries, so iteration order (which the sim depends on) survives. `savedAt` is epoch ms. */
export function serialise(w: World, savedAt: number) {
  const hex = (h: Hex) => ({ q: h.q, r: h.r })
  const job = (j: Job) => ({ item: j.item, from: hex(j.from), to: hex(j.to), picked: j.picked })
  const walker = (e: { at: Hex; path: Hex[]; t: number }) => ({ at: hex(e.at), path: e.path.map(hex), t: e.t })
  return {
    version: SAVE_VERSION,
    savedAt,
    seed: w.map.seed,
    score: w.score, // for the slot list only; ignored on load
    time: w.time,
    production: w.production,
    stock: { ...w.stock },
    made: { ...w.made },
    done: [...w.done],
    endState: w.endState,
    stars: w.stars,
    cheerUntil: w.cheerUntil,
    cheered: w.cheered,
    barkRng: w.barkRng.state,
    roads: [...w.roads],
    trees: [...w.trees],
    buildings: [...w.buildings.values()].map((b) => ({
      type: b.type, hex: hex(b.hex), entrance: b.entrance, state: b.state, inbox: { ...b.inbox }, incoming: { ...b.incoming },
      outbox: b.outbox.map((o) => ({ ...o })), timer: b.timer, worker: b.worker, sow: b.sow, points: b.points,
      nextBark: b.nextBark, pose: b.pose, poseUntil: b.poseUntil,
    })),
    fields: [...w.fields].map(([key, f]) => ({ key, mill: f.mill, grown: f.grown })),
    carriers: w.carriers.map((c) => ({
      ...walker(c), id: c.id, job: c.job && job(c.job), carrying: c.carrying, idle: c.idle, napping: c.napping, nextBark: c.nextBark,
    })),
    workers: w.workers.map((k) => ({ ...walker(k), building: k.building })),
    queue: w.queue.map(job),
    bubbles: [...w.bubbles].map(([key, b]) => ({ key, text: b.text, until: b.until })),
  }
}

// ---- JSON -> world --------------------------------------------------------------------------------------------------

const obj = (x: unknown, what: string): Obj => (typeof x === 'object' && x !== null && !Array.isArray(x) ? (x as Obj) : bad(`${what} is missing or damaged`))
const arr = (x: unknown, what: string, max: number): unknown[] => (Array.isArray(x) && x.length <= max ? x : bad(`${what} is missing, damaged or too long`))
const num = (x: unknown, what: string, min = 0, max = BIG): number => (typeof x === 'number' && Number.isFinite(x) && x >= min && x <= max ? x : bad(`${what} is not a valid number`))
const int = (x: unknown, what: string, min = 0, max = BIG): number => (Number.isInteger(num(x, what, min, max)) ? (x as number) : bad(`${what} is not a whole number`))
const bool = (x: unknown, what: string): boolean => (typeof x === 'boolean' ? x : bad(`${what} is not true or false`))
const str = (x: unknown, what: string, max = 64): string => (typeof x === 'string' && x.length > 0 && x.length <= max ? x : bad(`${what} is not valid text`))
const oneOf = <T extends string>(x: unknown, list: readonly T[], what: string): T => (list.includes(x as T) ? (x as T) : bad(`${what} has an unknown value`))
const own = (o: Obj, k: string) => (Object.hasOwn(o, k) ? o[k] : undefined)

/** Item counts: only known items, whole numbers. `all` demands every item to be present. */
function items(x: unknown, what: string, all = false): Partial<Record<Item, number>> {
  const o = obj(x, what)
  for (const k of Object.keys(o)) if (!ITEMS.includes(k as Item)) bad(`${what} has an unknown item`)
  const out: Partial<Record<Item, number>> = {}
  for (const i of ITEMS) {
    if (!Object.hasOwn(o, i)) { if (all) bad(`${what} lacks ${i}`); continue }
    out[i] = int(o[i], `${what}.${i}`)
  }
  return out
}

/** Reads and checks everything, then builds the World. Throws SaveError; never touches a running game. */
function build(raw: unknown): World {
  const d = obj(raw, 'The save')
  if (!Object.hasOwn(d, 'version')) bad('This is not a Cozy Hexlers save (no version)')
  if (d.version !== SAVE_VERSION) bad(`This save has version ${String(d.version).slice(0, 12)}, this game reads version ${SAVE_VERSION} only`)
  const seed = str(d.seed, 'seed', 24)
  const w = new World(generateMap(seed))
  const tile = (h: unknown, what: string): { h: Hex; k: string } => {
    const o = obj(h, what)
    const p = { q: int(o.q, `${what}.q`, -50, 50), r: int(o.r, `${what}.r`, -50, 50) }
    return w.map.tiles.has(hexKey(p)) ? { h: p, k: hexKey(p) } : bad(`${what} is off the island`)
  }
  const meadow = (h: unknown, what: string) => {
    const t = tile(h, what)
    return w.map.tiles.get(t.k)!.terrain === 'meadow' && t.k !== hexKey(w.map.hq) ? t : bad(`${what} is not on free meadow`)
  }

  num(d.savedAt, 'savedAt', 0, MAX_EPOCH); num(d.score, 'score')
  w.time = num(d.time, 'time')
  w.production = int(d.production, 'production')
  Object.assign(w.stock, items(d.stock, 'stock', true))
  Object.assign(w.made, items(d.made, 'made', true))
  w.done = new Set(arr(d.done, 'done', 50).map((g) => str(g, 'goal id')))
  w.endState = oneOf(d.endState, ['playing', 'end', 'sandbox'], 'endState')
  w.stars = int(d.stars, 'stars', 0, 3)
  w.cheerUntil = num(d.cheerUntil, 'cheerUntil')
  w.cheered = int(d.cheered, 'cheered', 0, 50)
  w.barkRng.state = int(d.barkRng, 'barkRng', 0, 2 ** 32 - 1)

  // Felled forest hexes are meadow again; the counts say which.
  w.trees = new Map()
  for (const e of arr(d.trees, 'trees', 400)) {
    const [k, n] = arr(e, 'tree entry', 2) as [unknown, unknown]
    const key = tile(parseKey(k), 'tree').k
    const left = int(n, 'trees left', 0, 100)
    if (w.map.tiles.get(key)!.terrain !== 'forest') bad('A tree stands outside a forest')
    w.trees.set(key, left)
    if (left === 0) w.map.tiles.get(key)!.terrain = 'meadow'
  }

  for (const r of arr(d.roads, 'roads', 400)) w.roads.add(meadow(parseKey(r), 'road').k)

  const bkeys = new Set<string>()
  for (const [i, raw] of arr(d.buildings, 'buildings', 200).entries()) {
    const b = obj(raw, `building ${i}`)
    const { h, k } = meadow(b.hex, 'building hex')
    if (w.roads.has(k) || w.buildings.has(k)) bad('A building stands on a road or on another building')
    const out = arr(b.outbox, 'outbox', OUTBOX_MAX).map((o) => {
      const e = obj(o, 'outbox item')
      return { item: oneOf(e.item, ITEMS, 'outbox item'), claimed: bool(e.claimed, 'claimed') }
    })
    const building: Building = {
      type: oneOf(b.type, Object.keys(BUILDINGS) as BuildingType[], 'building type'), hex: h, entrance: int(b.entrance, 'entrance', -1, 5),
      state: oneOf(b.state, STATES, 'building state'), inbox: items(b.inbox, 'inbox'), incoming: items(b.incoming, 'incoming'), outbox: out,
      timer: num(b.timer, 'timer', -1, 1000), worker: bool(b.worker, 'worker'), sow: num(b.sow, 'sow', -BIG), points: int(b.points, 'points'),
      nextBark: num(b.nextBark, 'nextBark'), pose: b.pose === null ? null : oneOf<'fist'>(b.pose, ['fist'], 'pose'), poseUntil: num(b.poseUntil, 'poseUntil'),
    }
    w.buildings.set(k, building)
    bkeys.add(k)
  }

  for (const [i, raw] of arr(d.fields, 'fields', 200).entries()) {
    const f = obj(raw, `field ${i}`)
    const { k } = meadow(parseKey(f.key), 'field')
    const mill = str(f.mill, 'field mill')
    if (w.roads.has(k) || w.buildings.has(k) || w.buildings.get(mill)?.type !== 'mill') bad('A field is misplaced')
    w.fields.set(k, { mill, grown: num(f.grown, 'grown', 0, FIELD_GROW_SECS) })
  }

  const job = (x: unknown): Job => {
    const j = obj(x, 'job')
    const end = (v: unknown) => {
      const t = tile(v, 'job end')
      return t.k === hexKey(w.map.hq) || bkeys.has(t.k) ? t.h : bad('A job points at an empty hex')
    }
    return { item: oneOf(j.item, ITEMS, 'job item'), from: end(j.from), to: end(j.to), picked: bool(j.picked, 'picked') }
  }
  const walk = (x: Obj, what: string) => ({
    at: tile(x.at, `${what} position`).h,
    path: arr(x.path, `${what} path`, 400).map((p) => tile(p, `${what} path`).h),
    t: num(x.t, `${what} t`, 0, 1),
  })

  const carriers = arr(d.carriers, 'carriers', MAX_CARRIERS)
  if (carriers.length < START_CARRIERS) bad('Too few carriers')
  w.carriers = carriers.map((raw, i) => {
    const c = obj(raw, `carrier ${i}`)
    const j = c.job === null ? null : job(c.job)
    const carrying = c.carrying === null ? null : oneOf(c.carrying, ITEMS, 'carrying')
    if (int(c.id, 'carrier id') !== i || carrying !== (j?.picked ? j.item : null)) bad('A carrier is inconsistent')
    return { ...walk(c, 'carrier'), id: i, job: j, carrying, idle: num(c.idle, 'idle'), napping: bool(c.napping, 'napping'), nextBark: num(c.nextBark, 'nextBark') }
  })
  w.workers = arr(d.workers, 'workers', 200).map((raw) => {
    const k = obj(raw, 'worker')
    const building = str(k.building, 'worker building')
    return bkeys.has(building) ? { ...walk(k, 'worker'), building } : bad('A worker has no building')
  })
  w.queue = arr(d.queue, 'queue', MAX_JOBS).map(job)
  if (w.queue.some((j) => j.picked)) bad('A queued job is already picked up')

  for (const [i, raw] of arr(d.bubbles, 'bubbles', 300).entries()) {
    const b = obj(raw, `bubble ${i}`)
    const key = str(b.key, 'bubble key', 20)
    if (!/^(c\d{1,3}|b-?\d{1,3},-?\d{1,3})$/.test(key)) bad('A bubble has a strange key')
    w.bubbles.set(key, { text: str(b.text, 'bubble text', 80), until: num(b.until, 'bubble until') })
  }

  checkJobs(w)
  return w
}

/** "q,r" -> {q, r} for the places where the save keeps hexes as keys. */
function parseKey(k: unknown): Hex {
  const m = typeof k === 'string' ? /^(-?\d{1,3}),(-?\d{1,3})$/.exec(k) : null
  return m ? { q: +m[1], r: +m[2] } : bad('A hex key is damaged')
}

/** The bookkeeping must add up, or ticking would hit a missing outbox item: promises match jobs, claims match unpicked jobs. */
function checkJobs(w: World) {
  const jobs = [...w.queue, ...w.carriers.flatMap((c) => (c.job ? [c.job] : []))]
  for (const [k, b] of w.buildings) {
    for (const item of ITEMS) {
      const promised = jobs.filter((j) => j.item === item && hexKey(j.to) === k).length
      const claimed = b.outbox.filter((o) => o.item === item && o.claimed).length
      const waiting = jobs.filter((j) => j.item === item && !j.picked && hexKey(j.from) === k).length
      if ((b.incoming[item] ?? 0) !== promised || claimed !== waiting) bad('The jobs do not match the buildings')
    }
  }
}

/** A forged but well-formed state can still break the sim; a short trial run catches that before the player sees it. */
function trial(w: World) {
  try {
    for (let i = 0; i < 50; i++) w.tick(0.1)
  } catch {
    bad('This save is inconsistent')
  }
}

/** A hostile file may carry keys that poison objects; refuse them wherever they are. */
const BANNED = new Set(['__proto__', 'constructor', 'prototype'])

/** Text -> World. Throws SaveError with a message for the player; any other failure is turned into one too. */
export function parseSave(text: string): World {
  try {
    if (typeof text !== 'string' || text.length > MAX_SAVE_BYTES) bad('This file is too large to be a save')
    const data = JSON.parse(text, (k, v) => (BANNED.has(k) ? bad('This file has forbidden keys') : v)) as unknown
    const w = build(data)
    trial(build(data))
    return w
  } catch (e) {
    throw e instanceof SaveError ? e : new SaveError('This is not a readable Cozy Hexlers save')
  }
}

/** What a slot list shows, or null if `text` is not a save header. Cheap: no world is built. */
export function readMeta(text: string): { seed: string; score: number; savedAt: number; time: number } | null {
  try {
    const d = obj(JSON.parse(text, (k, v) => (BANNED.has(k) ? bad('forbidden') : v)), 'save')
    if (d.version !== SAVE_VERSION) return null
    return { seed: str(d.seed, 'seed', 24), score: num(d.score, 'score'), savedAt: num(d.savedAt, 'savedAt', 0, MAX_EPOCH), time: num(d.time, 'time') }
  } catch {
    return null
  }
}
