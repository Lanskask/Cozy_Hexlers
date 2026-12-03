import * as THREE from 'three'

const DIST = 9.9 // horizontal distance from the target; with HEIGHT this gives the classic ~35° isometric tilt
const HEIGHT = 7
const FOREGROUND = 1 / (HEIGHT / Math.hypot(DIST, HEIGHT)) // screen-up moves further on the ground than on screen
const SPEED = 6 // WASD, in world units per second at zoom 1 (scaled by zoom)

/** Orthographic isometric camera: WASD / right- or middle-drag to pan, wheel to zoom, Q/E to rotate in 60° steps. */
export function createCameraRig(canvas: HTMLCanvasElement, limit: () => number) {
  const cam = new THREE.OrthographicCamera()
  const target = new THREE.Vector2(0, 0)
  let zoom = 6.5 // half the visible height in world units
  let yaw = Math.PI / 4
  let yawGoal = yaw
  const keys = new Set<string>()

  const dirs = () => ({
    fwd: new THREE.Vector2(-Math.sin(yaw), -Math.cos(yaw)),
    right: new THREE.Vector2(Math.cos(yaw), -Math.sin(yaw)),
  })
  const clampTarget = () => target.clampLength(0, limit())

  addEventListener('keydown', (e) => {
    if (e.target instanceof HTMLInputElement) return
    const k = e.key.toLowerCase()
    if (k === 'q') yawGoal += Math.PI / 3
    else if (k === 'e') yawGoal -= Math.PI / 3
    else keys.add(k)
  })
  addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase()))
  addEventListener('blur', () => keys.clear())
  canvas.addEventListener('contextmenu', (e) => e.preventDefault())
  canvas.addEventListener('wheel', (e) => {
    e.preventDefault()
    zoom = THREE.MathUtils.clamp(zoom * Math.exp(e.deltaY * 0.001), 2, 12)
  }, { passive: false })
  canvas.addEventListener('pointermove', (e) => {
    if (!(e.buttons & 6)) return // right (2) or middle (4) button held
    const { fwd, right } = dirs()
    const perPixel = (2 * zoom) / innerHeight
    target.addScaledVector(right, -e.movementX * perPixel)
    target.addScaledVector(fwd, e.movementY * perPixel * FOREGROUND)
    clampTarget()
  })

  function update(dt: number) {
    const { fwd, right } = dirs()
    const step = SPEED * (zoom / 3.4) * dt
    if (keys.has('w')) target.addScaledVector(fwd, step)
    if (keys.has('s')) target.addScaledVector(fwd, -step)
    if (keys.has('d')) target.addScaledVector(right, step)
    if (keys.has('a')) target.addScaledVector(right, -step)
    clampTarget()
    yaw += (yawGoal - yaw) * Math.min(1, dt * 10)
    cam.position.set(target.x + Math.sin(yaw) * DIST, HEIGHT, target.y + Math.cos(yaw) * DIST)
    cam.lookAt(target.x, 0, target.y)
    const aspect = innerWidth / innerHeight
    cam.left = -zoom * aspect; cam.right = zoom * aspect; cam.top = zoom; cam.bottom = -zoom
    cam.updateProjectionMatrix()
  }
  return { cam, update }
}
