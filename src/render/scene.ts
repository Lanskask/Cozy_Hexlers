import * as THREE from 'three'
import { TERRITORY_RADIUS } from '../content/balance'
import { hexToWorld, worldToHex, type Hex } from '../sim/hex'
import { hexKey, neighbours } from '../sim/mapgen'
import type { World } from '../sim/world'
import { createCameraRig } from './cameraRig'
import { buildMapView } from './mapView'
import { spawn } from './models'

const TOP = 0.2 // height of a flat tile's top surface
const STEP = 0.1 // the simulation runs at 10 ticks per second, whatever the frame rate

/** Sets up the renderer, lights and camera. `setWorld` swaps the island (and everything on it) that is shown. */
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

  // Hex under the mouse: a flat tint that is green where the tool works and red where it does not.
  const cursor = new THREE.Mesh(
    new THREE.CylinderGeometry(0.5, 0.5, 0.04, 6),
    new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.5 }),
  )
  cursor.rotation.y = Math.PI / 6
  cursor.visible = false
  scene.add(cursor)

  const handlers = { hover: (_: Hex | null) => {}, click: (_: Hex) => {}, cancel: () => {} }
  const ray = new THREE.Raycaster()
  const ground = new THREE.Plane(new THREE.Vector3(0, 1, 0), -TOP)
  const hexAt = (e: PointerEvent): Hex | null => {
    ray.setFromCamera(new THREE.Vector2((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1), rig.cam)
    const p = ray.ray.intersectPlane(ground, new THREE.Vector3())
    return p && worldToHex(p.x, p.z)
  }
  canvas.addEventListener('pointermove', (e) => handlers.hover(hexAt(e)))
  canvas.addEventListener('pointerleave', () => handlers.hover(null))
  let down: { x: number; y: number; b: number } | null = null
  canvas.addEventListener('pointerdown', (e) => (down = { x: e.clientX, y: e.clientY, b: e.button }))
  canvas.addEventListener('pointerup', (e) => {
    if (!down || Math.hypot(e.clientX - down.x, e.clientY - down.y) > 5) return
    if (down.b === 2) return handlers.cancel() // a right-click that did not drag
    const h = down.b === 0 ? hexAt(e) : null
    if (h) handlers.click(h)
  })

  let view: THREE.Group | null = null
  let world: World | null = null
  const roadView = new THREE.Group()
  const buildingView = new THREE.Group()
  const carrierView = new Map<number, { obj: THREE.Group; mixers: THREE.AnimationMixer[] }>()
  let acc = 0
  const timer = new THREE.Timer()
  renderer.setAnimationLoop(() => {
    timer.update()
    const dt = Math.min(timer.getDelta(), 0.25)
    rig.update(dt)
    if (world) {
      for (acc += dt; acc >= STEP; acc -= STEP) world.tick(STEP)
      syncCarriers(world, dt)
    }
    renderer.render(scene, rig.cam)
  })

  /** Carriers that are out on the roads get a model; the ones resting in the headquarters are not drawn. */
  function syncCarriers(w: World, dt: number) {
    for (const c of w.carriers) {
      const out = c.path.length > 0
      let v = carrierView.get(c.id)
      if (!out) {
        if (v) view?.remove(v.obj), carrierView.delete(c.id)
        continue
      }
      if (!v) {
        const mixers: THREE.AnimationMixer[] = []
        v = { obj: spawn('character.carrier', mixers), mixers }
        carrierView.set(c.id, v)
        view?.add(v.obj)
      }
      const a = hexToWorld(c.at), b = hexToWorld(c.path[0])
      v.obj.position.set(a.x + (b.x - a.x) * c.t, TOP, a.z + (b.z - a.z) * c.t)
      v.obj.rotation.y = Math.atan2(b.x - a.x, b.z - a.z) // models face +z
      for (const m of v.mixers) m.update(dt)
    }
  }

  /** Thin gold bars along every edge of the territory that faces outwards. */
  function territoryBorder(hq: Hex): THREE.Group {
    const g = new THREE.Group()
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.05, 0.06), new THREE.MeshBasicMaterial({ color: 0xffc933 }))
    const dirs = [{ q: 1, r: 0 }, { q: 0, r: 1 }, { q: -1, r: 1 }, { q: -1, r: 0 }, { q: 0, r: -1 }, { q: 1, r: -1 }]
    const inside = (h: Hex) => Math.max(Math.abs(h.q - hq.q), Math.abs(h.r - hq.r), Math.abs(h.q + h.r - hq.q - hq.r)) <= TERRITORY_RADIUS
    for (let q = -TERRITORY_RADIUS; q <= TERRITORY_RADIUS; q++) {
      for (let r = -TERRITORY_RADIUS; r <= TERRITORY_RADIUS; r++) {
        const h = { q: hq.q + q, r: hq.r + r }
        if (!inside(h)) continue
        const c = hexToWorld(h)
        dirs.forEach((d, i) => {
          if (inside({ q: h.q + d.q, r: h.r + d.r })) return
          const angle = (i * Math.PI) / 3 // direction of the neighbour on the ground plane
          const e = bar.clone()
          e.position.set(c.x + Math.cos(angle) * 0.5, TOP + 0.03, c.z + Math.sin(angle) * 0.5)
          e.rotation.y = -(angle + Math.PI / 2)
          g.add(e)
        })
      }
    }
    return g
  }

  return {
    setWorld(w: World) {
      if (view) scene.remove(view)
      world = w
      carrierView.clear()
      radius = w.map.radius
      view = buildMapView(w.map)
      const hq = spawn('building.hq')
      const { x, z } = hexToWorld(w.map.hq)
      hq.position.set(x, 0.01, z)
      view.add(hq, territoryBorder(w.map.hq), roadView, buildingView)
      scene.add(view)
      this.refreshRoads()
      this.refreshBuildings()
    },
    /** Redraws the road tiles after the road set changed. */
    refreshRoads() {
      roadView.clear()
      for (const key of world?.roads ?? []) {
        const [q, r] = key.split(',').map(Number)
        const t = spawn('tile.field')
        const { x, z } = hexToWorld({ q, r })
        t.position.set(x, 0.11, z) // the dirt tile is 0.1 lower than grass, so lift it to the grass top
        roadView.add(t)
      }
    },
    /** Redraws the buildings, each turned to face its entrance. */
    refreshBuildings() {
      buildingView.clear()
      for (const b of world?.buildings.values() ?? []) {
        const m = spawn(`building.${b.type}`)
        const a = hexToWorld(b.hex), e = hexToWorld(neighbours(b.hex)[b.entrance])
        m.position.set(a.x, 0.01, a.z)
        m.rotation.y = Math.atan2(e.x - a.x, e.z - a.z)
        buildingView.add(m)
      }
    },
    on(h: Partial<typeof handlers>) {
      Object.assign(handlers, h)
    },
    setCursor(h: Hex | null, ok = true) {
      cursor.visible = !!h
      if (!h) return
      const { x, z } = hexToWorld(h)
      cursor.position.set(x, TOP + 0.02, z)
      ;(cursor.material as THREE.MeshBasicMaterial).color.set(ok ? 0x44dd66 : 0xdd4444)
    },
  }
}
