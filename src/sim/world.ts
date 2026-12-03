import { BUILDINGS, CARRIER_SPEED, START_CARRIERS, TERRITORY_RADIUS, type BuildingType } from '../content/balance'
import { hexDistance, hexesInRadius, type Hex } from './hex'
import { hexKey, neighbours, type GameMap } from './mapgen'

/** A carrier walks `path` hex by hex; `t` (0..1) is the progress from `at` to `path[0]`. */
export interface Carrier {
  id: number
  at: Hex
  path: Hex[]
  t: number
}

/** `entrance` indexes `neighbours(hex)`: the adjacent hex where a road can connect. */
export interface Building {
  type: BuildingType
  hex: Hex
  entrance: number
}

/** The live game state. Pure: no Three.js, no DOM. */
export class World {
  roads = new Set<string>()
  buildings = new Map<string, Building>()
  carriers: Carrier[]

  constructor(public map: GameMap) {
    this.carriers = Array.from({ length: START_CARRIERS }, (_, id) => ({ id, at: map.hq, path: [], t: 0 }))
  }

  private isHq = (h: Hex) => hexKey(h) === hexKey(this.map.hq)

  /** Roads go on meadow inside the territory and must touch the headquarters or another road. */
  canBuildRoad(h: Hex): boolean {
    const key = hexKey(h)
    return (
      this.map.tiles.get(key)?.terrain === 'meadow' &&
      !this.isHq(h) &&
      !this.roads.has(key) &&
      !this.buildings.has(key) &&
      hexDistance(h, this.map.hq) <= TERRITORY_RADIUS &&
      neighbours(h).some((n) => this.isHq(n) || this.roads.has(hexKey(n)))
    )
  }

  /** Direction of the entrance: an adjacent road or the HQ if there is one, else any free meadow neighbour; -1 if none. */
  private entranceFor(h: Hex): number {
    const ns = neighbours(h)
    const free = (n: Hex) => this.map.tiles.get(hexKey(n))?.terrain === 'meadow' && !this.buildings.has(hexKey(n)) && !this.isHq(n)
    const linked = ns.findIndex((n) => this.isHq(n) || this.roads.has(hexKey(n)))
    return linked >= 0 ? linked : ns.findIndex(free)
  }

  canPlace(type: BuildingType, h: Hex): boolean {
    const key = hexKey(h)
    const near = BUILDINGS[type].near
    return (
      this.map.tiles.get(key)?.terrain === 'meadow' &&
      !this.isHq(h) &&
      !this.roads.has(key) &&
      !this.buildings.has(key) &&
      hexDistance(h, this.map.hq) <= TERRITORY_RADIUS &&
      (!near || hexesInRadius(h, near.radius).some((n) => this.map.tiles.get(hexKey(n))?.terrain === near.terrain)) &&
      this.entranceFor(h) >= 0
    )
  }

  /** Instant for now (no cost is taken: there is no stock until iteration 4). */
  place(type: BuildingType, h: Hex): boolean {
    if (!this.canPlace(type, h)) return false
    this.buildings.set(hexKey(h), { type, hex: h, entrance: this.entranceFor(h) })
    return true
  }

  demolish(h: Hex): boolean {
    return this.buildings.delete(hexKey(h))
  }

  /** Builds a road on a free hex (a carrier inspects it), or removes the road that is there. */
  toggleRoad(h: Hex): 'built' | 'removed' | null {
    const key = hexKey(h)
    if (this.roads.delete(key)) return 'removed'
    if (!this.canBuildRoad(h)) return null
    this.roads.add(key)
    this.sendCarrier(h)
    return 'built'
  }

  /** Shortest walk from the headquarters to `goal` over roads (breadth-first), start excluded; null if unreachable. */
  findPath(goal: Hex): Hex[] | null {
    const from = new Map<string, Hex | null>([[hexKey(this.map.hq), null]])
    const queue = [this.map.hq]
    for (let i = 0; i < queue.length; i++) {
      const cur = queue[i]
      if (hexKey(cur) === hexKey(goal)) {
        const path: Hex[] = []
        for (let h: Hex | null = cur; h && !this.isHq(h); h = from.get(hexKey(h)) ?? null) path.unshift(h)
        return path
      }
      for (const n of neighbours(cur)) {
        const k = hexKey(n)
        if (this.roads.has(k) && !from.has(k)) from.set(k, cur), queue.push(n)
      }
    }
    return null
  }

  // shortcut: the carrier just walks out and back; real deliveries replace this in iteration 4
  private sendCarrier(goal: Hex) {
    const out = this.findPath(goal)
    const c = this.carriers.find((c) => c.path.length === 0 && this.isHq(c.at))
    if (out && c) c.path = [...out, ...out.slice(0, -1).reverse(), this.map.hq]
  }

  tick(dt: number) {
    for (const c of this.carriers) {
      if (!c.path.length) continue
      c.t += dt * CARRIER_SPEED
      while (c.t >= 1 && c.path.length) {
        c.t -= 1
        c.at = c.path.shift()!
      }
      if (!c.path.length) c.t = 0
    }
  }
}
