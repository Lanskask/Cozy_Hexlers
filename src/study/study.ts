/** Throwaway size-study renderer: draws the real game models at arbitrary scales for `scripts/stages/size_study.py`.
 * It is a separate entry (`study.html`, built by `make size-study`); the game itself is untouched. */
import * as THREE from 'three'
import type { ModelKey } from '../assets/catalog'
import { hexToWorld, hexesInRadius } from '../sim/hex'
import { generateMap } from '../sim/mapgen'
import { buildMapView } from '../render/mapView'
import { spawn } from '../render/models'

const TOP = 0.2
interface At { q?: number; r?: number; x?: number; z?: number }
export interface Spec {
  /** Flat meadow disc of this radius, or the real island of `seed`. */
  ground: { radius: number } | { seed: string }
  objects: (At & { model: ModelKey; s?: number; ry?: number; y?: number })[]
  /** Flat coloured hexes on the ground; `w` is the flat-to-flat width (1 = one game hex), `rot` degrees. */
  hexes: (At & { color: string; w?: number; rot?: number; opacity?: number })[]
  labels: (At & { text: string; y?: number })[]
  title: string
  sub?: string
  camera: At & { dist: number; tilt: number }
}

const canvas = document.getElementById('c') as HTMLCanvasElement
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true })
renderer.setPixelRatio(1)
const scene = new THREE.Scene()
scene.background = new THREE.Color(0xbfe6f5)
scene.add(new THREE.HemisphereLight(0xffffff, 0x88aa88, 1.6))
const sun = new THREE.DirectionalLight(0xfff2d0, 2)
sun.position.set(4, 8, 3)
scene.add(sun)
const cam = new THREE.PerspectiveCamera(35, 1, 0.1, 200)
let content = new THREE.Group()
let labels: { el: HTMLElement; p: THREE.Vector3 }[] = []
const pos = (a: At) => (a.q !== undefined ? { ...hexToWorld({ q: a.q, r: a.r ?? 0 }), } : { x: a.x ?? 0, z: a.z ?? 0 })

renderer.setAnimationLoop(() => {
  renderer.render(scene, cam)
  for (const l of labels) {
    const v = l.p.clone().project(cam)
    l.el.style.left = `${((v.x + 1) / 2) * innerWidth}px`
    l.el.style.top = `${((1 - v.y) / 2) * innerHeight}px`
  }
})

const study = {
  /** Meadow hexes of a seed's island, as `q,r` keys (to choose a layout). */
  meadow(seed: string): string[] {
    const m = generateMap(seed)
    return [...m.tiles].filter(([, t]) => t.terrain === 'meadow').map(([k]) => k)
  },
  render(spec: Spec) {
    scene.remove(content)
    content = new THREE.Group()
    scene.add(content)
    document.querySelectorAll('.lbl, .title').forEach((e) => e.remove())
    labels = []
    renderer.setSize(innerWidth, innerHeight, false)
    cam.aspect = innerWidth / innerHeight
    if ('seed' in spec.ground) content.add(buildMapView(generateMap(spec.ground.seed)))
    else
      for (const h of hexesIn(spec.ground.radius)) {
        const t = spawn('tile.meadow')
        const { x, z } = hexToWorld(h)
        t.position.set(x, 0, z)
        content.add(t)
      }
    for (const h of spec.hexes) {
      const w = h.w ?? 1
      const m = new THREE.Mesh(
        new THREE.CylinderGeometry((w / Math.sqrt(3)) * 0.94, (w / Math.sqrt(3)) * 0.94, 0.05, 6),
        new THREE.MeshBasicMaterial({ color: h.color, transparent: true, opacity: h.opacity ?? 0.45, depthTest: false }),
      )
      m.userData.mine = true
      m.renderOrder = 10 // drawn over the models, so a footprint stays visible under a building
      const p = pos(h)
      m.position.set(p.x, TOP + 0.03, p.z)
      m.rotation.y = ((h.rot ?? 0) * Math.PI) / 180
      content.add(m)
    }
    for (const o of spec.objects) {
      const g = spawn(o.model)
      const p = pos(o)
      g.position.set(p.x, o.y ?? TOP, p.z)
      g.rotation.y = ((o.ry ?? 0) * Math.PI) / 180
      g.scale.setScalar(o.s ?? 1)
      content.add(g)
    }
    for (const l of spec.labels) {
      const el = document.createElement('div')
      el.className = 'lbl'
      el.textContent = l.text
      document.body.append(el)
      const p = pos(l)
      labels.push({ el, p: new THREE.Vector3(p.x, TOP + (l.y ?? 0), p.z) })
    }
    const t = document.createElement('div')
    t.className = 'title'
    t.innerHTML = `${spec.title}${spec.sub ? `<small>${spec.sub}</small>` : ''}`
    document.body.append(t)
    const c = pos(spec.camera)
    const a = (spec.camera.tilt * Math.PI) / 180
    cam.position.set(c.x, TOP + Math.sin(a) * spec.camera.dist, c.z + Math.cos(a) * spec.camera.dist)
    cam.lookAt(c.x, TOP, c.z)
    cam.updateProjectionMatrix()
  },
  /** True when no placeholder mesh is left (placeholders are parametric geometries, GLB meshes are not). */
  ready(): boolean {
    let ph = false
    content.traverse((o) => {
      const m = o as THREE.Mesh
      if (m.isMesh && !m.userData.mine && (m.geometry as { parameters?: unknown }).parameters) ph = true
    })
    return !ph
  },
}
function hexesIn(r: number) {
  return hexesInRadius({ q: 0, r: 0 }, r)
}
Object.assign(window, { study })
