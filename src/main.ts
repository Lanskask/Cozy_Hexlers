import { BUILDINGS, type BuildingType } from './content/balance'
import { generateMap, hexKey } from './sim/mapgen'
import { World } from './sim/world'
import { startScene } from './render/scene'
import { createSeedBar } from './ui/seedBar'
import { createBuildMenu, type Tool } from './ui/buildMenu'
import { createHud } from './ui/hud'
import { createGoalsPanel } from './ui/goalsPanel'
import { createEndScreen } from './ui/endScreen'
import { createPopups } from './ui/popups'
import { createBubbles } from './ui/bubbles'
import { createInfoPanel } from './ui/infoPanel'
import { createCredits } from './ui/credits'
import { browserStorage, createSavePanel } from './ui/savePanel'
import { createSaveStore } from './sim/saveStore'
import type { Hex } from './sim/hex'

const BUILD_KEYS = Object.keys(BUILDINGS) as BuildingType[] // keys 1-6
const scene = startScene(document.getElementById('game') as HTMLCanvasElement)
let world: World
let tool: Tool = null
let selected: Hex | null = null // the hex shown in the info panel (left-click with no tool)

const hud = createHud((s) => scene.setSpeed(s))
const goals = createGoalsPanel()
const endScreen = createEndScreen()
const popups = createPopups((h) => scene.project(h))
const info = createInfoPanel()
createCredits()
createBubbles((k) => scene.anchor(k), () => world)
const menu = createBuildMenu((t) => ((tool = t), t && (selected = null)))
const show = (w: World) => {
  world = w
  scene.setWorld(world)
  popups.reset(world)
  selected = null
  Object.assign(window, { world, scene }) // lets scripts/verify-build.mjs inspect the game
}
const seedBar = createSeedBar('meadow', (seed) => show(new World(generateMap(seed))))
const store = createSaveStore(browserStorage())
createSavePanel({ store, getWorld: () => world, load: (w) => (show(w), seedBar.setSeed(w.map.seed)) })

const ok = (h: Parameters<World['canPlace']>[1]) =>
  tool?.kind === 'road' ? world.roads.has(hexKey(h)) || world.canBuildRoad(h)
  : tool?.kind === 'build' ? world.canPlace(tool.type, h)
  : world.buildings.has(hexKey(h))

scene.on({
  hover: (h) => {
    scene.setCursor(tool ? h : selected, !tool || (!!h && ok(h)))
    popups.setPreview(world, tool?.kind === 'build' && h && ok(h) ? tool.type : null, h)
  },
  cancel: () => (menu.set(null), (selected = null), scene.setCursor(null)),
  click: (h) => {
    if (tool?.kind === 'road' && world.toggleRoad(h)) scene.refreshRoads()
    else if (tool?.kind === 'build') world.place(tool.type, h)
    else if (tool?.kind === 'demolish') world.demolish(h)
    else if (!tool) (selected = h), scene.setCursor(h)
  },
})
setInterval(() => {
  store.recordBest(world.map.seed, world.score)
  seedBar.setBest(store.best(world.map.seed))
  hud.update(world)
  goals.update(world)
  endScreen.update(world, store.best(world.map.seed))
  popups.update(world)
  info.update(world, selected)
}, 200)
addEventListener('keydown', (e) => {
  if (e.target instanceof HTMLInputElement) return
  if (e.key === 'r') menu.set({ kind: 'road' })
  if (e.key === 'x') menu.set({ kind: 'demolish' })
  const n = Number(e.key) - 1
  if (n >= 0 && n < BUILD_KEYS.length) menu.set({ kind: 'build', type: BUILD_KEYS[n] })
  if (e.key === 'Escape') menu.set(null), (selected = null), scene.setCursor(null)
})
