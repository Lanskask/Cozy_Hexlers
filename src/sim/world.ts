import {
  BARK_MAX, BARK_MIN, BARK_SECS, CHEER_SECS, NAP_AFTER, BUILD_TIME, BUILDINGS, CARRIER_EVERY, CARRIER_SPEED, FIELD_GROW_SECS, FIELD_SOW_SECS, FOREST_TREES, MAX_CARRIERS, OUTBOX_MAX, START_CARRIERS,
  START_STOCK, TERRITORY_RADIUS, TOWER_RADIUS, DELIVERY_POINTS, type BuildingType, type Item,
} from '../content/balance'
import { BARKS, CARRIER_BARKS, missingBark, pick } from '../content/barks'
import { goalsFor, type Goal } from '../content/goals'
import { updateGoals } from './goals'
import { missingInput } from './info'
import { makeRng, type Rng } from './rng'
import { adjacency } from './score'
import { hexesInRadius, type Hex } from './hex'
import { hexKey, neighbours, type GameMap } from './mapgen'

type Items = Partial<Record<Item, number>>

/** Something that walks: `path` hex by hex, `t` (0..1) is the progress from `at` to `path[0]`. */
interface Walker {
  at: Hex
  path: Hex[]
  t: number
}

/** Move `item` from `from` (the HQ or a building's outbox) to `to` (the HQ or a building's inbox). */
export interface Job {
  item: Item
  from: Hex
  to: Hex
  picked: boolean
}

export interface Carrier extends Walker {
  id: number
  job: Job | null
  /** The item in the carrier's hands (the same as `job.item` once picked up). */
  carrying: Item | null
  /** Seconds standing idle; after `NAP_AFTER` away from the HQ the carrier naps (`napping`). */
  idle: number
  napping: boolean
  /** When the carrier speaks next (`World.time`). */
  nextBark: number
}

/** A production building's worker. Walks from the HQ; once inside, the building may work. */
export interface Worker extends Walker {
  building: string
}

/** site: waiting for materials; building: under construction; idle: no worker or nothing to do; working; blocked: missing input or full outbox. */
export type BuildState = 'site' | 'building' | 'idle' | 'working' | 'blocked'

/** `entrance` indexes `neighbours(hex)`: the hex where a road connects; -1 if no neighbour can serve. */
export interface Building {
  type: BuildingType
  hex: Hex
  entrance: number
  state: BuildState
  /** Items that arrived. `incoming` are promised by jobs that are on their way. */
  inbox: Items
  incoming: Items
  /** Finished items waiting for a carrier; `claimed` ones already have a job. */
  outbox: { item: Item; claimed: boolean }[]
  /** Seconds left of the construction or of the current work cycle. */
  timer: number
  worker: boolean
  /** Seconds until a mill plants its next field. */
  sow: number
  /** Adjacency points this building currently earns (see score.ts). */
  points: number
  /** When the worker (or a tower's lookout) speaks next, and the comic pose he holds until `poseUntil`. */
  nextBark: number
  pose: 'fist' | null
  poseUntil: number
}

/** A speech bubble over a settler: carriers are keyed `c<id>`, buildings `b<hexKey>`. One per key by construction. */
export interface Bubble { text: string; until: number }

/** Points earned at `hex`, for the "+5" pop-up; the UI reads new entries by index. */
export interface Gain { hex: Hex; points: number }

/** A grain field owned by the mill (its hex key) next to it; `grown` counts seconds up to `FIELD_GROW_SECS`. */
export interface Field {
  mill: string
  grown: number
}

/** The live game state. Pure: no Three.js, no DOM. */
export class World {
  roads = new Set<string>()
  buildings = new Map<string, Building>()
  carriers: Carrier[]
  workers: Worker[] = []
  fields = new Map<string, Field>()
  stock: Record<Item, number> = { ...START_STOCK }
  /** Trees left per forest hex; a hex at 0 becomes meadow and is appended to `cleared` (the renderer reads it). */
  trees = new Map<string, number>()
  cleared: Hex[] = []
  /** Jobs that wait for a free carrier, oldest first. */
  queue: Job[] = []
  time = 0
  /** Production points banked so far; `score` adds the adjacency points of the buildings. */
  production = 0
  gains: Gain[] = []
  /** Items made by buildings so far. */
  made: Record<Item, number> = { log: 0, plank: 0, stone: 0, grain: 0, flour: 0, bread: 0 }
  goals: Goal[]
  done = new Set<string>()
  /** playing -> end (all goals done, the end screen shows) -> sandbox (after "Keep building"); never goes back. */
  endState: 'playing' | 'end' | 'sandbox' = 'playing'
  stars = 0
  /** Comedy: bubbles, and when the goal cheer ends. Own rng, so the economy never sees it. Off in tests of determinism. */
  barks = true
  bubbles = new Map<string, Bubble>()
  cheerUntil = 0
  /** Goals already cheered, and the bark generator: public because `sim/save.ts` freezes and restores them. */
  cheered = 0
  barkRng: Rng
  private reach: Set<string> | null = null
  private ownedCache: Set<string> | null = null
  /** Grows whenever the territory changes, so the renderer knows when to redraw the border. */
  territoryRev = 0

  constructor(public map: GameMap) {
    this.barkRng = makeRng(`${map.seed}:barks`)
    this.goals = goalsFor([...map.tiles.values()].filter((t) => t.terrain !== 'water').length)
    this.carriers = Array.from({ length: START_CARRIERS }, (_, id) => this.newCarrier(id))
    for (const [k, t] of map.tiles) if (t.terrain === 'forest') this.trees.set(k, FOREST_TREES)
  }

  private newCarrier(id: number): Carrier {
    return { id, at: this.map.hq, path: [], t: 0, job: null, carrying: null, idle: 0, napping: false, nextBark: this.barkTime() }
  }

  private barkTime = () => this.time + BARK_MIN + this.barkRng() * (BARK_MAX - BARK_MIN)

  get busyCarriers() {
    return this.carriers.filter((c) => c.job).length
  }

  get score() {
    let n = this.production
    for (const b of this.buildings.values()) n += b.points
    return n
  }
  keepBuilding() {
    if (this.endState === 'end') this.endState = 'sandbox'
  }
  /** Recalculates every building's adjacency points; a rise is reported as a gain. */
  private refreshScore() {
    for (const b of this.buildings.values()) {
      const n = adjacency(this, b.type, b.hex)
      if (n > b.points) this.gains.push({ hex: b.hex, points: n - b.points })
      b.points = n
    }
  }

  private isHq = (h: Hex) => hexKey(h) === hexKey(this.map.hq)
  /** A meadow hex with nothing on it: no HQ, road, building or field. */
  private freeMeadow = (h: Hex) =>
    this.map.tiles.get(hexKey(h))?.terrain === 'meadow' && !this.isHq(h) && !this.roads.has(hexKey(h)) &&
    !this.buildings.has(hexKey(h)) && !this.fields.has(hexKey(h))
  /** A hex carriers can stand on: a road or the HQ. */
  private linked = (h: Hex) => this.isHq(h) || this.roads.has(hexKey(h))

  /** The owned hexes: the HQ disc plus a disc around every finished watchtower. */
  get owned(): Set<string> {
    if (!this.ownedCache) {
      const s = new Set(hexesInRadius(this.map.hq, TERRITORY_RADIUS).map(hexKey))
      for (const b of this.buildings.values()) {
        if (b.type === 'watchtower' && b.state !== 'site' && b.state !== 'building') {
          for (const h of hexesInRadius(b.hex, TOWER_RADIUS)) s.add(hexKey(h))
        }
      }
      this.ownedCache = s
    }
    return this.ownedCache
  }
  owns = (h: Hex) => this.owned.has(hexKey(h))
  /** Owned land hexes (water and off-map hexes inside a disc do not count). */
  territoryCount = () => [...this.owned].filter((k) => { const t = this.map.tiles.get(k)?.terrain; return t && t !== 'water' }).length
  private territoryChanged() {
    this.ownedCache = null
    this.territoryRev++
  }

  /** Roads go on meadow inside the territory and must touch the headquarters or another road. */
  canBuildRoad(h: Hex): boolean {
    const key = hexKey(h)
    return (
      this.map.tiles.get(key)?.terrain === 'meadow' &&
      !this.isHq(h) &&
      !this.roads.has(key) &&
      !this.buildings.has(key) &&
      !this.fields.has(key) &&
      this.owns(h) &&
      neighbours(h).some(this.linked)
    )
  }

  /**
   * Entrance rule: the first neighbour that is a road or the HQ (the building is connected), keeping the current one
   * while it still is. Else the current or first free meadow neighbour, where a road can still be laid; else -1.
   */
  private entranceFor(h: Hex, current = -1): number {
    const ns = neighbours(h)
    const free = (n: Hex) => this.map.tiles.get(hexKey(n))?.terrain === 'meadow' && !this.buildings.has(hexKey(n)) && !this.isHq(n) && !this.fields.has(hexKey(n))
    if (current >= 0 && this.linked(ns[current])) return current
    const linked = ns.findIndex(this.linked)
    if (linked >= 0) return linked
    return current >= 0 && free(ns[current]) ? current : ns.findIndex(free)
  }

  /** Roads or buildings changed: entrances may point at a hex that is now taken, or a road may now be next door. */
  private reaim() {
    for (const b of this.buildings.values()) b.entrance = this.entranceFor(b.hex, b.entrance)
    this.reach = null
  }

  canPlace(type: BuildingType, h: Hex): boolean {
    const key = hexKey(h)
    const near = BUILDINGS[type].near
    return (
      this.map.tiles.get(key)?.terrain === 'meadow' &&
      !this.isHq(h) &&
      !this.roads.has(key) &&
      !this.buildings.has(key) &&
      !this.fields.has(key) &&
      this.owns(h) &&
      (!BUILDINGS[type].fields || this.fieldSpots(h).length > 0) &&
      (!near || hexesInRadius(h, near.radius).some((n) => this.map.tiles.get(hexKey(n))?.terrain === near.terrain)) &&
      this.entranceFor(h) >= 0
    )
  }

  /** Where a mill at `h` can plant: free meadow neighbours, except its entrance (a road may still be laid there). */
  private fieldSpots(h: Hex, entrance = this.entranceFor(h)): Hex[] {
    const doors = new Set([...this.buildings.values()].map((b) => b.entrance >= 0 && hexKey(neighbours(b.hex)[b.entrance])))
    return neighbours(h).filter((n, i) => i !== entrance && this.freeMeadow(n) && !doors.has(hexKey(n))) // keep other buildings' entrances free
  }

  /** Places a construction site; carriers bring its materials from the stock. */
  place(type: BuildingType, h: Hex): boolean {
    if (!this.canPlace(type, h)) return false
    this.buildings.set(hexKey(h), {
      type, hex: h, entrance: this.entranceFor(h), state: 'site', inbox: {}, incoming: {}, outbox: [], timer: 0, worker: false, sow: 0, points: 0, nextBark: this.barkTime(), pose: null, poseUntil: 0,
    })
    this.reaim()
    this.refreshScore()
    return true
  }

  /** Removes a building; half of the cost comes back (rounded down). Jobs that involve it are cancelled. */
  demolish(h: Hex): boolean {
    const key = hexKey(h)
    const b = this.buildings.get(key)
    if (!b) return false
    const involves = (j: Job) => hexKey(j.to) === key || (hexKey(j.from) === key && !j.picked)
    for (const c of this.carriers) if (c.job && involves(c.job)) this.abort(c)
    for (const j of this.queue.filter(involves)) this.cancel(j)
    this.queue = this.queue.filter((j) => !involves(j))
    const cost = BUILDINGS[b.type].cost
    for (const [item, n] of Object.entries(cost) as [Item, number][]) {
      this.stock[item] += Math.floor((b.state === 'site' ? b.inbox[item] ?? 0 : n) / 2)
    }
    if (b.state !== 'site' && b.state !== 'building') for (const [item, n] of Object.entries(b.inbox) as [Item, number][]) this.stock[item] += n
    for (const o of b.outbox) if (!o.claimed) this.stock[o.item]++
    this.workers = this.workers.filter((w) => w.building !== key)
    for (const [k, f] of this.fields) if (f.mill === key) this.fields.delete(k)
    this.buildings.delete(key)
    this.bubbles.delete(`b${key}`)
    if (b.type === 'watchtower') this.territoryChanged()
    this.reaim()
    return true
  }

  /** Builds a road on a free hex, or removes the road that is there. */
  toggleRoad(h: Hex): 'built' | 'removed' | null {
    const key = hexKey(h)
    if (this.roads.delete(key)) {
      this.reaim()
      // Carriers whose way (or standing hex) ran over this road stop: with a job they give it up and go home.
      for (const c of this.carriers) {
        if (![c.at, ...c.path].some((p) => hexKey(p) === key)) continue
        if (c.job) this.abort(c)
        else c.path = []
      }
      return 'removed'
    }
    if (!this.canBuildRoad(h)) return null
    this.roads.add(key)
    this.reaim()
    return 'built'
  }

  // ---- routing -------------------------------------------------------------------------------------------------

  /** The hex a carrier uses to enter `b`: its entrance, if that is a road or the HQ. */
  private door(b: Building): Hex | null {
    const n = b.entrance >= 0 ? neighbours(b.hex)[b.entrance] : null
    return n && this.linked(n) ? n : null
  }
  /** The road-network hex that stands for `h`: itself, or the door if `h` is a building. */
  private node(h: Hex): Hex | null {
    const b = this.buildings.get(hexKey(h))
    return b ? this.door(b) : h
  }

  /** Breadth-first walk over roads and the HQ: distance and predecessor of every hex reachable from `start`. */
  private bfs(start: Hex) {
    const dist = new Map<string, number>([[hexKey(start), 0]])
    const prev = new Map<string, Hex>()
    const queue = [start]
    for (let i = 0; i < queue.length; i++) {
      const cur = queue[i]
      for (const n of neighbours(cur)) {
        const k = hexKey(n)
        if (this.linked(n) && !dist.has(k)) dist.set(k, dist.get(hexKey(cur))! + 1), prev.set(k, cur), queue.push(n)
      }
    }
    return { dist, prev }
  }

  private reachable(): Set<string> {
    return (this.reach ??= new Set(this.bfs(this.map.hq).dist.keys()))
  }

  connected(b: Building): boolean {
    const d = this.door(b)
    return !!d && this.reachable().has(hexKey(d))
  }

  /** Steps from `from` to `to` over roads (start excluded); either end may be a building, entered through its door. */
  route(from: Hex, to: Hex): Hex[] | null {
    const s = this.node(from), e = this.node(to)
    if (!s || !e) return null
    const { dist, prev } = this.bfs(s)
    if (!dist.has(hexKey(e))) return null
    const path: Hex[] = []
    for (let h = e; hexKey(h) !== hexKey(s); h = prev.get(hexKey(h))!) path.unshift(h)
    if (this.buildings.has(hexKey(from))) path.unshift(s)
    if (this.buildings.has(hexKey(to))) path.push(to)
    return path
  }

  // ---- jobs ------------------------------------------------------------------------------------------------------

  /** What `b` still wants: construction materials for a site, else a small buffer of its inputs. */
  private demand(b: Building): Items {
    const want: Items = {}
    if (b.state === 'site') Object.assign(want, BUILDINGS[b.type].cost)
    else if (b.state !== 'building') for (const [i, n] of Object.entries(BUILDINGS[b.type].work?.in ?? {})) want[i as Item] = n * 2
    for (const i of Object.keys(want) as Item[]) want[i]! -= (b.inbox[i] ?? 0) + (b.incoming[i] ?? 0)
    return want
  }

  private createJob(item: Item, from: Hex, to: Hex) {
    this.queue.push({ item, from, to, picked: false })
    const t = this.buildings.get(hexKey(to))
    if (t) t.incoming[item] = (t.incoming[item] ?? 0) + 1
  }

  /** Releases what a job had reserved: the claimed item or stock at the source, the promise at the target. */
  private cancel(j: Job) {
    const t = this.buildings.get(hexKey(j.to))
    if (t) t.incoming[j.item]!--
    const s = this.buildings.get(hexKey(j.from))
    if (!s) this.stock[j.item]++ // from the HQ, or the source building is gone
    else if (j.picked) s.outbox.push({ item: j.item, claimed: false })
    else s.outbox.find((o) => o.item === j.item && o.claimed)!.claimed = false
  }

  /** Drops a carrier's job and sends the carrier home. */
  private abort(c: Carrier) {
    this.cancel(c.job!)
    c.job = null
    c.carrying = null
    c.t = 0
    const home = this.route(c.at, this.map.hq)
    c.path = home ?? []
    if (!home) c.at = this.map.hq
  }

  /** Pairs waiting outbox items with the nearest building that needs them (else the HQ), and stock with sites. */
  private makeJobs() {
    const hq = this.map.hq
    for (const b of this.buildings.values()) {
      if (!this.connected(b)) continue
      for (const o of b.outbox) {
        if (o.claimed) continue
        const { dist } = this.bfs(this.door(b)!)
        let best: Building | null = null, bestD = Infinity
        for (const t of this.buildings.values()) {
          const d = this.door(t)
          const away = d ? dist.get(hexKey(d)) : undefined
          if (t !== b && away !== undefined && away < bestD && (this.demand(t)[o.item] ?? 0) > 0) best = t, bestD = away
        }
        o.claimed = true
        this.createJob(o.item, b.hex, best ? best.hex : hq)
      }
    }
    for (const b of this.buildings.values()) {
      if (!this.connected(b)) continue
      for (const [item, n] of Object.entries(this.demand(b)) as [Item, number][]) {
        for (let i = 0; i < n && this.stock[item] > 0; i++) this.stock[item]--, this.createJob(item, hq, b.hex)
      }
    }
  }

  /** Gives each waiting job to the idle carrier that is closest to its source. */
  private assign() {
    const reach = this.reachable()
    for (const c of this.carriers) if (!c.job && !c.path.length && !reach.has(hexKey(c.at))) c.at = this.map.hq // stranded by a removed road
    for (const job of [...this.queue]) {
      const s = this.node(job.from), e = this.node(job.to)
      if (!s || !e || !reach.has(hexKey(s)) || !reach.has(hexKey(e))) { // the road was removed: give the job up
        this.queue.splice(this.queue.indexOf(job), 1)
        this.cancel(job)
        continue
      }
      const { dist } = this.bfs(s)
      let best: Carrier | null = null, bestD = Infinity
      for (const c of this.carriers) {
        const d = c.job || c.path.length ? undefined : dist.get(hexKey(c.at))
        if (d !== undefined && d < bestD) best = c, bestD = d
      }
      if (!best) continue
      this.queue.splice(this.queue.indexOf(job), 1)
      best.job = job
      best.path = this.route(best.at, job.from)!
      this.arrive(best)
    }
  }

  /** A carrier with a job has no path left: pick the item up, or deliver it. */
  private arrive(c: Carrier) {
    while (c.job && !c.path.length) {
      const j = c.job
      if (!j.picked) {
        const src = this.buildings.get(hexKey(j.from))
        if (src) src.outbox.splice(src.outbox.findIndex((o) => o.item === j.item && o.claimed), 1)
        j.picked = true
        c.carrying = j.item
        const p = this.route(c.at, j.to)
        if (!p) return this.abort(c)
        c.path = p
      } else {
        const t = this.buildings.get(hexKey(j.to))
        if (t) t.inbox[j.item] = (t.inbox[j.item] ?? 0) + 1, t.incoming[j.item]!--
        else this.stock[j.item]++
        if (!this.isHq(j.from)) this.production += DELIVERY_POINTS[j.item], this.gains.push({ hex: j.to, points: DELIVERY_POINTS[j.item] })
        c.job = null
        c.carrying = null
        const d = t && this.door(t)
        if (t && d) c.path = [d] // step back out of the building
        else if (t) c.at = this.map.hq
      }
    }
  }

  // ---- buildings -------------------------------------------------------------------------------------------------

  private pickTree(b: Building): string | null {
    const radius = BUILDINGS[b.type].near!.radius
    for (const h of hexesInRadius(b.hex, radius)) if ((this.trees.get(hexKey(h)) ?? 0) > 0) return hexKey(h)
    return null
  }

  /** Starts a work cycle if the inputs, the outbox space and (for a woodcutter) a tree are there. */
  private startWork(b: Building): boolean {
    const w = BUILDINGS[b.type].work!
    const ins = Object.entries(w.in ?? {}) as [Item, number][]
    const tree = w.tree ? this.pickTree(b) : null
    if (b.outbox.length >= OUTBOX_MAX || ins.some(([i, n]) => (b.inbox[i] ?? 0) < n) || (w.tree && !tree)) return false
    for (const [i, n] of ins) b.inbox[i]! -= n
    if (tree) {
      const left = this.trees.get(tree)! - 1
      this.trees.set(tree, left)
      if (left === 0) {
        const [q, r] = tree.split(',').map(Number)
        this.map.tiles.get(tree)!.terrain = 'meadow'
        this.cleared.push({ q, r })
      }
    }
    b.timer = w.secs
    return true
  }

  private updateBuilding(b: Building, dt: number) {
    const cost = BUILDINGS[b.type].cost
    if (b.state === 'site') {
      if ((Object.entries(cost) as [Item, number][]).every(([i, n]) => (b.inbox[i] ?? 0) >= n)) b.state = 'building', b.timer = BUILD_TIME
      return
    }
    if (b.state === 'building') {
      b.timer -= dt
      if (b.timer <= 0) b.state = 'idle', b.inbox = {}, b.type === 'watchtower' && this.territoryChanged()
      return
    }
    const work = BUILDINGS[b.type].work
    if (!work) return
    if (!b.worker) {
      const key = hexKey(b.hex)
      const path = !this.workers.some((w) => w.building === key) && this.route(this.map.hq, b.hex)
      if (path) this.workers.push({ building: key, at: this.map.hq, path, t: 0 })
      return
    }
    if (BUILDINGS[b.type].fields) this.tendFields(b, dt)
    if (b.state === 'working') {
      b.timer -= dt
      if (b.timer > 0) return
      b.outbox.push({ item: work.out, claimed: false })
      this.made[work.out]++
    }
    b.state = this.startWork(b) ? 'working' : 'blocked'
  }

  /** A mill sows a field on a free neighbour now and then, and harvests ripe ones into its outbox as grain. */
  private tendFields(b: Building, dt: number) {
    const key = hexKey(b.hex)
    for (const f of this.fields.values()) {
      if (f.mill !== key) continue
      f.grown = Math.min(FIELD_GROW_SECS, f.grown + dt)
      if (f.grown >= FIELD_GROW_SECS && b.outbox.length < OUTBOX_MAX) f.grown = 0, b.outbox.push({ item: 'grain', claimed: false })
    }
    b.sow -= dt
    const spot = b.sow <= 0 ? this.fieldSpots(b.hex, b.entrance)[0] : undefined
    if (!spot) return
    this.fields.set(hexKey(spot), { mill: key, grown: 0 })
    b.sow = FIELD_SOW_SECS
    this.reaim() // another building may have pointed its entrance at this hex
  }

  private move(e: Walker, dt: number): boolean {
    if (!e.path.length) return false
    e.t += dt * CARRIER_SPEED
    while (e.t >= 1 && e.path.length) {
      e.t -= 1
      e.at = e.path.shift()!
    }
    if (!e.path.length) e.t = 0
    return !e.path.length
  }

  tick(dt: number) {
    this.time += dt
    if (this.carriers.length < MAX_CARRIERS && this.time >= (this.carriers.length - START_CARRIERS + 1) * CARRIER_EVERY) {
      this.carriers.push(this.newCarrier(this.carriers.length))
    }
    for (const b of this.buildings.values()) this.updateBuilding(b, dt)
    this.refreshScore()
    this.makeJobs()
    this.assign()
    for (const c of this.carriers) if (this.move(c, dt)) this.arrive(c)
    for (const w of this.workers) {
      if (this.move(w, dt)) this.buildings.get(w.building)!.worker = true
    }
    updateGoals(this)
    if (this.done.size > this.cheered) this.cheered = this.done.size, this.cheerUntil = this.time + CHEER_SECS
    if (this.barks) this.speak(dt)
  }

  /** Bubbles, naps and poses. Reads the economy, never changes it. */
  private speak(dt: number) {
    const t = this.time
    for (const [k, b] of this.bubbles) if (b.until <= t) this.bubbles.delete(k)
    const say = (key: string, text: string) => this.bubbles.has(key) || this.bubbles.set(key, { text, until: t + BARK_SECS })
    for (const c of this.carriers) {
      const key = `c${c.id}`
      c.idle = !c.job && !c.path.length ? c.idle + dt : 0
      const wasNapping = c.napping
      c.napping = c.idle >= NAP_AFTER && !this.isHq(c.at) // inside the HQ nobody can see it
      if (c.napping) this.bubbles.set(key, { text: 'Zzz...', until: t + BARK_SECS })
      else if (wasNapping) this.bubbles.delete(key)
      if (t >= c.nextBark) c.nextBark = this.barkTime(), c.napping || say(key, pick(CARRIER_BARKS, this.barkRng))
    }
    for (const [k, b] of this.buildings) {
      if (b.pose && t >= b.poseUntil) b.pose = null
      if (t < b.nextBark) continue
      const lookout = b.type === 'watchtower' && b.state === 'idle'
      if (!lookout && !(b.worker && BUILDINGS[b.type].work)) continue
      b.nextBark = this.barkTime()
      const lacks = missingInput(b)
      say(`b${k}`, lacks && this.barkRng() < 0.5 ? missingBark(lacks, this.barkRng) : pick(BARKS[b.type], this.barkRng))
      if (b.type === 'woodcutter' && b.state === 'working') b.pose = 'fist', b.poseUntil = t + BARK_SECS
    }
  }
}
