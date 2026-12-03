import { generateMap, hexKey } from './sim/mapgen'
import { World } from './sim/world'
import { startScene } from './render/scene'
import { createSeedBar } from './ui/seedBar'
import { createBuildMenu, type Tool } from './ui/buildMenu'
import { createHud } from './ui/hud'
import { createGoalsPanel } from './ui/goalsPanel'
import { createEndScreen } from './ui/endScreen'
import { createPopups } from './ui/popups'

const scene = startScene(document.getElementById('game') as HTMLCanvasElement)
let world: World
let tool: Tool = null

const hud = createHud((s) => scene.setSpeed(s))
const goals = createGoalsPanel()
const endScreen = createEndScreen()
const popups = createPopups((h) => scene.project(h))
const menu = createBuildMenu((t) => (tool = t))
createSeedBar('meadow', (seed) => {
  world = new World(generateMap(seed))
  scene.setWorld(world)
  popups.reset(world)
  Object.assign(window, { world, scene }) // lets scripts/verify-build.mjs inspect the game
})

const ok = (h: Parameters<World['canPlace']>[1]) =>
  tool?.kind === 'road' ? world.roads.has(hexKey(h)) || world.canBuildRoad(h)
  : tool?.kind === 'build' ? world.canPlace(tool.type, h)
  : world.buildings.has(hexKey(h))

scene.on({
  hover: (h) => {
    scene.setCursor(tool ? h : null, !!h && ok(h))
    popups.setPreview(world, tool?.kind === 'build' && h && ok(h) ? tool.type : null, h)
  },
  cancel: () => menu.set(null),
  click: (h) => {
    if (tool?.kind === 'road' && world.toggleRoad(h)) scene.refreshRoads()
    else if (tool?.kind === 'build') world.place(tool.type, h)
    else if (tool?.kind === 'demolish') world.demolish(h)
  },
})
setInterval(() => {
  hud.update(world)
  goals.update(world)
  endScreen.update(world)
  popups.update(world)
}, 200)
addEventListener('keydown', (e) => {
  if (e.target instanceof HTMLInputElement) return
  if (e.key === 'r') menu.set({ kind: 'road' })
  if (e.key === 'x') menu.set({ kind: 'demolish' })
  if (e.key === 'Escape') menu.set(null)
})
