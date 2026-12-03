import * as THREE from 'three'
import type { GameMap } from '../sim/mapgen'
import { createCameraRig } from './cameraRig'
import { buildMapView } from './mapView'

/** Sets up the renderer, lights and camera. `setMap` swaps the island that is shown. */
export function startScene(canvas: HTMLCanvasElement) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true })
  renderer.setPixelRatio(devicePixelRatio)
  const scene = new THREE.Scene()
  scene.background = new THREE.Color(0xbfe6f5)
  scene.add(new THREE.HemisphereLight(0xffffff, 0x88aa88, 1.6))
  const sun = new THREE.DirectionalLight(0xfff2d0, 2)
  sun.position.set(4, 8, 3)
  scene.add(sun)

  let radius = 7
  const rig = createCameraRig(canvas, () => radius)
  const resize = () => renderer.setSize(innerWidth, innerHeight, false)
  addEventListener('resize', resize)
  resize()

  let view: THREE.Group | null = null
  const timer = new THREE.Timer()
  renderer.setAnimationLoop(() => {
    timer.update()
    rig.update(timer.getDelta())
    renderer.render(scene, rig.cam)
  })

  return {
    setMap(map: GameMap) {
      if (view) scene.remove(view)
      radius = map.radius
      view = buildMapView(map)
      scene.add(view)
    },
  }
}
