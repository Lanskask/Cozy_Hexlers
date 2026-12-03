import * as THREE from 'three'
import { BUILD_TIME, FIELD_GROW_SECS, type Item } from '../content/balance'
import { hexToWorld, worldToHex, type Hex } from '../sim/hex'
import { hexKey, neighbours } from '../sim/mapgen'
import type { Building, Worker, World } from '../sim/world'
import type { ModelKey } from '../assets/catalog'
import { createCameraRig } from './cameraRig'
import { buildMapView, clearForest } from './mapView'
import { spawn } from './models'

const TOP = 0.2 // height of a flat tile's top surface
/** Grain and flour both travel in a sack. */
const ITEM_MODEL: Record<Item, ModelKey> = {
  log: 'item.log', plank: 'item.plank', stone: 'item.stone', grain: 'item.sack', flour: 'item.sack', bread: 'item.bread',
}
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
  const fieldView = new THREE.Group()
  const borderView = new THREE.Group()
  let borderRev = -1
  const carrierView = new Map<number, { obj: THREE.Group; mixers: THREE.AnimationMixer[]; item: Item | null; itemObj?: THREE.Group }>()
  const workerView = new Map<Worker, { obj: THREE.Group; mixers: THREE.AnimationMixer[] }>()
  const buildingObjs = new Map<string, { b: Building; obj: THREE.Group }>()
  const fieldObjs = new Map<string, { obj: THREE.Group; crop: THREE.Object3D }>()
  let clearedSeen = 0
  let speed = 1 // 0 = paused
  let acc = 0
  const timer = new THREE.Timer()
  renderer.setAnimationLoop(() => {
    timer.update()
    const dt = Math.min(timer.getDelta(), 0.25)
    rig.update(dt)
    if (world) {
      for (acc += dt * speed; acc >= STEP; acc -= STEP) world.tick(STEP)
      while (clearedSeen < world.cleared.length && view) clearForest(view, world.cleared[clearedSeen++])
      if (borderRev !== world.territoryRev) borderView.clear(), borderView.add(territoryBorder(world)), (borderRev = world.territoryRev)
      syncBuildings(world)
      syncFields(world)
      syncWorkers(world, dt * speed)
      syncCarriers(world, dt * speed)
    }
    renderer.render(scene, rig.cam)
  })

  const place = (obj: THREE.Object3D, a: Hex, b: Hex, t: number) => {
    const p = hexToWorld(a), q = hexToWorld(b)
    obj.position.set(p.x + (q.x - p.x) * t, TOP, p.z + (q.z - p.z) * t)
    obj.rotation.y = Math.atan2(q.x - p.x, q.z - p.z) // models face +z
  }

  /** Carriers that are out on the roads get a model, with the item they carry above their head. */
  function syncCarriers(w: World, dt: number) {
    for (const c of w.carriers) {
      const out = c.path.length > 0 || hexKey(c.at) !== hexKey(w.map.hq)
      let v = carrierView.get(c.id)
      if (!out) {
        if (v) view?.remove(v.obj), carrierView.delete(c.id)
        continue
      }
      if (!v) {
        const mixers: THREE.AnimationMixer[] = []
        v = { obj: spawn('character.carrier', mixers), mixers, item: null }
        carrierView.set(c.id, v)
        view?.add(v.obj)
      }
      if (v.item !== c.carrying) {
        if (v.itemObj) v.obj.remove(v.itemObj)
        v.item = c.carrying
        v.itemObj = c.carrying ? spawn(ITEM_MODEL[c.carrying]) : undefined
        if (v.itemObj) v.itemObj.position.y = 0.55, v.obj.add(v.itemObj)
      }
      if (c.path.length) place(v.obj, c.at, c.path[0], c.t)
      else place(v.obj, c.at, c.at, 0)
      v.obj.userData.play(w.time < w.cheerUntil ? 'jump' : c.napping ? 'sit' : c.path.length ? 'walk' : 'idle')
      for (const m of v.mixers) m.update(dt)
    }
  }

  /** Workers walk in from the HQ and then stay beside their building. */
  function syncWorkers(w: World, dt: number) {
    const seen = new Set<Worker>(w.workers)
    for (const [k, v] of workerView) if (!seen.has(k)) view?.remove(v.obj), workerView.delete(k)
    for (const k of w.workers) {
      let v = workerView.get(k)
      if (!v) {
        const mixers: THREE.AnimationMixer[] = []
        v = { obj: spawn('character.worker', mixers), mixers }
        workerView.set(k, v)
        view?.add(v.obj)
      }
      const b = w.buildings.get(k.building)
      if (b?.worker) {
        const p = hexToWorld(b.hex)
        v.obj.position.set(p.x + 0.25, TOP, p.z + 0.15) // standing next to the building
      } else if (k.path.length) place(v.obj, k.at, k.path[0], k.t)
      v.obj.userData.play(w.time < w.cheerUntil ? 'jump' : b?.pose === 'fist' ? 'attack-melee-right' : 'idle')
      for (const m of v.mixers) m.update(dt)
    }
  }

  /** One model per building: a low foundation for a site, growing while it is built, then the full model facing its entrance. */
  function syncBuildings(w: World) {
    for (const [k, v] of buildingObjs) if (w.buildings.get(k) !== v.b) buildingView.remove(v.obj), buildingObjs.delete(k)
    for (const [k, b] of w.buildings) {
      let v = buildingObjs.get(k)
      if (!v) {
        v = { b, obj: spawn(`building.${b.type}` as ModelKey) }
        const a = hexToWorld(b.hex)
        v.obj.position.set(a.x, 0.01, a.z)
        buildingObjs.set(k, v)
        buildingView.add(v.obj)
      }
      const e = b.entrance >= 0 ? hexToWorld(neighbours(b.hex)[b.entrance]) : null
      if (e) v.obj.rotation.y = Math.atan2(e.x - hexToWorld(b.hex).x, e.z - hexToWorld(b.hex).z)
      const grown = b.state === 'site' ? 0 : b.state === 'building' ? 1 - b.timer / BUILD_TIME : 1
      v.obj.scale.y = 0.25 + 0.75 * grown
    }
  }

  /** A field is a dirt tile with wheat that grows from small to full size between harvests. */
  function syncFields(w: World) {
    for (const [k, v] of fieldObjs) if (!w.fields.has(k)) fieldView.remove(v.obj), fieldObjs.delete(k)
    for (const [k, f] of w.fields) {
      let v = fieldObjs.get(k)
      if (!v) {
        const [q, r] = k.split(',').map(Number)
        const { x, z } = hexToWorld({ q, r })
        const obj = new THREE.Group()
        obj.position.set(x, 0, z)
        const dirt = spawn('tile.field')
        dirt.position.y = 0.1 // the dirt tile is 0.1 lower than grass
        const crop = spawn('field.wheat')
        crop.position.y = TOP
        obj.add(dirt, crop)
        v = { obj, crop }
        fieldObjs.set(k, v)
        fieldView.add(obj)
      }
      v.crop.scale.setScalar(0.4 + 0.6 * (f.grown / FIELD_GROW_SECS))
    }
  }

  /** Thin gold bars along every edge of the territory (HQ disc plus towers) that faces outwards. */
  function territoryBorder(w: World): THREE.Group {
    const g = new THREE.Group()
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.05, 0.06), new THREE.MeshBasicMaterial({ color: 0xffc933 }))
    const dirs = [{ q: 1, r: 0 }, { q: 0, r: 1 }, { q: -1, r: 1 }, { q: -1, r: 0 }, { q: 0, r: -1 }, { q: 1, r: -1 }]
    for (const k of w.owned) {
      const [q, r] = k.split(',').map(Number)
      const c = hexToWorld({ q, r })
      dirs.forEach((d, i) => {
        if (w.owns({ q: q + d.q, r: r + d.r })) return
        const angle = (i * Math.PI) / 3 // direction of the neighbour on the ground plane
        const e = bar.clone()
        e.position.set(c.x + Math.cos(angle) * 0.5, TOP + 0.03, c.z + Math.sin(angle) * 0.5)
        e.rotation.y = -(angle + Math.PI / 2)
        g.add(e)
      })
    }
    return g
  }

  return {
    setWorld(w: World) {
      if (view) scene.remove(view)
      world = w
      carrierView.clear()
      workerView.clear()
      buildingObjs.clear()
      buildingView.clear()
      fieldObjs.clear()
      fieldView.clear()
      clearedSeen = 0
      radius = w.map.radius
      view = buildMapView(w.map)
      const hq = spawn('building.hq')
      const { x, z } = hexToWorld(w.map.hq)
      hq.position.set(x, 0.01, z)
      view.add(hq, borderView, roadView, fieldView, buildingView)
      borderRev = -1
      scene.add(view)
      this.refreshRoads()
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
    /** Screen position (CSS pixels) of the top of hex `h`, for DOM overlays. */
    project(h: Hex, up = 0.5) {
      const p = hexToWorld(h)
      const v = new THREE.Vector3(p.x, TOP + up, p.z).project(rig.cam)
      return { x: ((v.x + 1) / 2) * innerWidth, y: ((1 - v.y) / 2) * innerHeight }
    },
    /** Screen position above a bubble speaker (`c<id>` carrier, `b<hexKey>` building), or null if it is not on screen. */
    anchor(key: string) {
      if (key[0] === 'b') {
        const [q, r] = key.slice(1).split(',').map(Number)
        return this.project({ q, r }, 1.2)
      }
      const v = carrierView.get(+key.slice(1))
      if (!v) return null
      const p = v.obj.position.clone().add(new THREE.Vector3(0, 0.95, 0)).project(rig.cam)
      return { x: ((p.x + 1) / 2) * innerWidth, y: ((1 - p.y) / 2) * innerHeight }
    },
    setSpeed(s: number) {
      speed = s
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
