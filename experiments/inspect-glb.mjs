/**
 * Question: what is the real size (bounding box) and which animations does each Kenney GLB have?
 * Answer: see the printed table; the results are baked into src/assets/catalog.ts.
 * Usage: node experiments/inspect-glb.mjs file1.glb file2.glb ...
 */
import { readFileSync } from 'node:fs'
import { basename } from 'node:path'

for (const f of process.argv.slice(2)) {
  const b = readFileSync(f)
  const len = b.readUInt32LE(12)
  const j = JSON.parse(b.slice(20, 20 + len).toString())
  const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity]
  for (const m of j.meshes ?? []) for (const p of m.primitives) {
    const a = j.accessors[p.attributes.POSITION]
    for (let i = 0; i < 3; i++) { min[i] = Math.min(min[i], a.min[i]); max[i] = Math.max(max[i], a.max[i]) }
  }
  const r = (v) => v.map((x) => x.toFixed(2)).join(',')
  const anims = (j.animations ?? []).map((a) => a.name).join('|')
  console.log(basename(f).padEnd(28), 'min', r(min), 'max', r(max), anims ? 'anims: ' + anims : '')
}
