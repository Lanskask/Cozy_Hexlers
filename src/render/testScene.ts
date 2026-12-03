import * as THREE from 'three'
import { hexesInRadius, hexToWorld, type Hex } from '../sim/hex'
import type { ModelKey } from '../assets/catalog'
import { spawn } from './models'

/** Iteration 0 demo: a tiny island showing every kit works together. Replaced by the real map in iteration 1. */
export function startTestScene(canvas: HTMLCanvasElement) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true })
  renderer.setPixelRatio(devicePixelRatio)
  const scene = new THREE.Scene()
  scene.background = new THREE.Color(0xbfe6f5)
  scene.add(new THREE.HemisphereLight(0xffffff, 0x88aa88, 1.6))
  const sun = new THREE.DirectionalLight(0xfff2d0, 2)
  sun.position.set(4, 8, 3)
  scene.add(sun)

  const mixers: THREE.AnimationMixer[] = []
  const put = (key: ModelKey, h: Hex, scale = 1, dx = 0, dz = 0, y = 0) => {
    const o = spawn(key, mixers)
    const { x, z } = hexToWorld(h)
    o.position.set(x + dx, y, z + dz)
    o.scale.setScalar(scale)
    scene.add(o)
    return o
  }
  const tiles: Record<string, ModelKey> = {
    '0,0': 'tile.meadow', '1,0': 'tile.forest', '-1,0': 'tile.forest', '0,-1': 'tile.meadow', '1,-1': 'tile.meadow',
    '-1,1': 'tile.rocks', '0,1': 'tile.mountain', '2,-1': 'tile.hill', '-2,1': 'tile.field',
  }
  for (const h of hexesInRadius({ q: 0, r: 0 }, 3)) put(tiles[`${h.q},${h.r}`] ?? 'tile.water', h)
  put('tree.pine', { q: 1, r: 0 }, 1, -0.15, 0.1, 0.2)
  put('tree.oak', { q: -1, r: 0 }, 1, 0.1, -0.1, 0.2)
  put('rock.large', { q: 0, r: 1 }, 1, 0.2, 0.2, 0.2)
  put('building.hq', { q: 0, r: 0 })
  put('building.woodcutter', { q: 0, r: -1 })
  put('building.mill', { q: 1, r: -1 })
  put('field.wheat', { q: -2, r: 1 }, 1, 0, 0, 0.1)
  put('character.carrier', { q: 0, r: 0 }, 1, 0.3, 0.45, 0.2)
  const items: ModelKey[] = ['item.log', 'item.plank', 'item.stone', 'item.sack', 'item.bread']
  items.forEach((k, i) => put(k, { q: -1, r: 1 }, 1, -0.3 + i * 0.15, 0.5, 0.2))

  const cam = new THREE.OrthographicCamera()
  const resize = () => {
    const w = innerWidth, h = innerHeight, s = 3.2
    renderer.setSize(w, h, false)
    cam.left = -s * (w / h); cam.right = s * (w / h); cam.top = s; cam.bottom = -s
    cam.updateProjectionMatrix()
  }
  cam.position.set(7, 7, 7)
  cam.lookAt(0, 0, 0)
  addEventListener('resize', resize)
  resize()

  const clock = new THREE.Timer()
  renderer.setAnimationLoop(() => {
    clock.update()
    const dt = clock.getDelta()
    mixers.forEach((m) => m.update(dt))
    renderer.render(scene, cam)
  })
}
