import { generateMap, hexKey } from './sim/mapgen'
import { World } from './sim/world'
import { startScene } from './render/scene'
import { createSeedBar } from './ui/seedBar'

const scene = startScene(document.getElementById('game') as HTMLCanvasElement)
let world: World
let roadTool = true // the only tool so far; Esc / right-click turn it off, R turns it on

createSeedBar('meadow', (seed) => {
  world = new World(generateMap(seed))
  scene.setWorld(world)
  Object.assign(window, { world }) // lets scripts/verify-build.mjs inspect the game
})

scene.on({
  hover: (h) => scene.setCursor(roadTool ? h : null, !!h && (world.roads.has(hexKey(h)) || world.canBuildRoad(h))),
  cancel: () => (roadTool = false),
  click: (h) => roadTool && world.toggleRoad(h) && scene.refreshRoads(),
})
addEventListener('keydown', (e) => {
  if (e.target instanceof HTMLInputElement) return
  if (e.key === 'r') roadTool = true
  if (e.key === 'Escape') roadTool = false
})
