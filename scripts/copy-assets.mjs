// Copies only the models listed in src/assets/catalog.ts from assets-raw/ into src/assets/models/,
// embedding the shared colormap texture into each GLB (needed for the single-file file:// build).
import { execFileSync } from 'node:child_process'
import { mkdirSync, readFileSync } from 'node:fs'

const dirs = {
  hexagon: 'kenney_hexagon-kit/Models/GLB format',
  nature: 'kenney_nature-kit/Models/GLTF format',
  characters: 'kenney_mini-characters/Models/GLB format',
  survival: 'kenney_survival-kit/Models/GLB format',
}
const catalog = readFileSync('src/assets/catalog.ts', 'utf8')
const wanted = new Set([...catalog.matchAll(/\bm\(\s*'(\w+)',\s*'([^']+)'/g)].map((x) => `${x[1]}/${x[2]}`))
for (const key of wanted) {
  const [kit, file] = key.split('/')
  mkdirSync(`src/assets/models/${kit}`, { recursive: true })
  execFileSync('bunx', ['gltf-transform', 'cp', `assets-raw/${dirs[kit]}/${file}.glb`, `src/assets/models/${kit}/${file}.glb`], { stdio: 'inherit' })
}
console.log(`copied ${wanted.size} models`)
