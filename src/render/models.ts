import * as THREE from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { clone } from 'three/examples/jsm/utils/SkeletonUtils.js'
import { catalog, type ModelDef, type ModelKey } from '../assets/catalog'

// Vite turns each GLB into a URL (a base64 data URL in the single-file build).
const urls = import.meta.glob('../assets/models/**/*.glb', { query: '?url', import: 'default', eager: true }) as Record<
  string,
  string
>
const loader = new GLTFLoader()
const cache = new Map<ModelKey, Promise<{ scene: THREE.Group; clips: THREE.AnimationClip[] } | null>>()

function load(key: ModelKey) {
  let p = cache.get(key)
  if (!p) {
    const d = catalog[key] as ModelDef
    const url = urls[`../assets/models/${d.kit}/${d.file}.glb`]
    p = url
      ? loader.loadAsync(url).then(
          (g) => ({ scene: g.scene, clips: g.animations }),
          (e) => (console.warn(`model ${key} failed, using placeholder`, e), null),
        )
      : Promise.resolve(null)
    cache.set(key, p)
  }
  return p
}

function placeholder({ shape, color, size }: ModelDef['placeholder']): THREE.Object3D {
  const geo =
    shape === 'hex' ? new THREE.CylinderGeometry(0.577, 0.577, 0.2, 6)
    : shape === 'cone' ? new THREE.ConeGeometry(size / 2, size * 2, 8)
    : shape === 'sphere' ? new THREE.SphereGeometry(size, 12, 8)
    : new THREE.BoxGeometry(size, size, size)
  const mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color }))
  mesh.position.y = shape === 'hex' ? 0.1 : shape === 'cone' ? size : size / 2
  if (shape === 'hex') mesh.rotation.y = Math.PI / 6 // pointy-top, like the Kenney tiles
  const g = new THREE.Group()
  g.add(mesh)
  return g
}

/** Returns an object right away (placeholder) and swaps in the real model when it has loaded.
 * `root.userData.play(name)` switches the looping clip (ignored while the model is a placeholder or has no such clip). */
export function spawn(key: ModelKey, mixers?: THREE.AnimationMixer[]): THREE.Group {
  const def = catalog[key] as ModelDef
  const root = new THREE.Group()
  root.add(placeholder(def.placeholder))
  let want = def.anim
  let apply = () => {}
  root.userData.play = (name: string) => ((want = name), apply())
  void load(key).then((m) => {
    if (!m) return
    const model = clone(m.scene)
    model.scale.setScalar(def.scale)
    root.clear()
    root.add(model)
    if (!mixers) return
    const mixer = new THREE.AnimationMixer(model)
    mixers.push(mixer)
    let cur: THREE.AnimationAction | undefined
    apply = () => {
      const clip = m.clips.find((c) => c.name === want)
      if (!clip) return
      const next = mixer.clipAction(clip)
      if (next === cur) return
      next.reset().play()
      if (cur) cur.crossFadeTo(next, 0.2, false)
      cur = next
    }
    apply()
  })
  return root
}
