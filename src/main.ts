import { generateMap } from './sim/mapgen'
import { startScene } from './render/scene'
import { createSeedBar } from './ui/seedBar'

const scene = startScene(document.getElementById('game') as HTMLCanvasElement)
createSeedBar('meadow', (seed) => scene.setMap(generateMap(seed)))
