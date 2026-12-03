import * as THREE from 'three'
import type { ModelKey } from '../assets/catalog'
import { hexToWorld, hexesInRadius, type Hex } from '../sim/hex'
import { hexKey, type GameMap, type Terrain } from '../sim/mapgen'
import { makeRng } from '../sim/rng'
import { spawn } from './models'

const TILE: Record<Terrain, ModelKey> = {
  meadow: 'tile.meadow', forest: 'tile.forest', rocks: 'tile.rocks', mountain: 'tile.mountain', water: 'tile.water',
}
const TOP = 0.2 // height of a flat tile's top surface: props stand here

/** Builds the 3D island for a map: ground tiles, a ring of extra water, and trees/rocks scattered per tile. */
export function buildMapView(map: GameMap): THREE.Group {
  const root = new THREE.Group()
  const grounds = new Map<string, THREE.Object3D>()
  root.userData.grounds = grounds
  for (const h of hexesInRadius({ q: 0, r: 0 }, map.radius + 4)) {
    const tile = map.tiles.get(hexKey(h))
    const { x, z } = hexToWorld(h)
    const ground = spawn(tile?.hill ? 'tile.hill' : TILE[tile?.terrain ?? 'water'])
    ground.position.set(x, 0, z)
    root.add(ground)
    grounds.set(hexKey(h), ground)
    if (!tile) continue
    const rng = makeRng(`${map.seed}:${hexKey(h)}`) // props are fixed by seed, not by when we draw them
    const scatter = (key: ModelKey, n: number, spread: number) => {
      for (let i = 0; i < n; i++) {
        const p = spawn(key)
        const a = rng() * Math.PI * 2, d = Math.sqrt(rng()) * spread
        p.position.set(x + Math.cos(a) * d, TOP, z + Math.sin(a) * d)
        p.rotation.y = rng() * Math.PI * 2
        p.scale.setScalar(0.85 + rng() * 0.3)
        root.add(p)
      }
    }
    // Forest and rock tiles already come with their own trees and rocks; meadows get the odd lone tree.
    if (tile.terrain === 'meadow' && !tile.hill && rng() < 0.12) scatter('tree.oak', 1, 0.3)
  }
  return root
}

/** A forest hex ran out of trees: swap its tile (trees are baked into the Kenney forest tile) for plain meadow. */
export function clearForest(root: THREE.Group, h: Hex) {
  const grounds = root.userData.grounds as Map<string, THREE.Object3D>
  const old = grounds.get(hexKey(h))!
  const meadow = spawn('tile.meadow')
  meadow.position.copy(old.position)
  root.remove(old)
  root.add(meadow)
  grounds.set(hexKey(h), meadow)
}
