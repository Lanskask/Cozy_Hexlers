"""Question: how do I build the whole chain (quarry, woodcutter, sawmill, mill + fields, bakery) with roads in a page?
Answer: `page.evaluate(BUILD_CHAIN_JS)` returns "ok" or "<type>: no spot". It runs against window.world.
"""
# Build each building on the first spot that works and lay a road to its door: breadth-first over free meadow (existing
# roads are walked for free), then build in path order. Runs inside the page against window.world.
BUILD_CHAIN_JS = """() => {
const w = window.world
const key = (h) => `${h.q},${h.r}`
const DIRS = [[1, 0], [1, -1], [0, -1], [-1, 0], [-1, 1], [0, 1]]
const nb = (h) => DIRS.map(([q, r]) => ({ q: h.q + q, r: h.r + r }))
const near = (h) => Math.max(Math.abs(h.q), Math.abs(h.r), Math.abs(h.q + h.r)) <= 3
const spots = []
for (let q = -3; q <= 3; q++) for (let r = -3; r <= 3; r++) if (near({ q, r })) spots.push({ q, r })
// Place `type` on the first spot that works and lay a road to its door: breadth-first over free meadow (existing
// roads are walked for free), then build in path order.
const free = (h) => w.map.tiles.get(key(h))?.terrain === 'meadow' && !w.buildings.has(key(h)) && !w.roads.has(key(h)) && key(h) !== '0,0'
const keep = new Set() // the mill's neighbours stay free for its fields
const build = (type) => {
  // the mill goes where most meadow is free around it
  const cands = spots.filter((h) => w.canPlace(type, h)).sort((a, b) => type === 'mill' ? nb(b).filter(free).length - nb(a).filter(free).length : 0)
  for (const cand of cands) {
    const ok = (h) => !keep.has(key(h)) && w.map.tiles.get(key(h))?.terrain === 'meadow' && near(h) && key(h) !== key(cand) && !w.buildings.has(key(h)) && !w.fields.has(key(h))
    const prev = new Map([['0,0', null]])
    const queue = [{ q: 0, r: 0 }]
    let door = nb(cand).some((x) => key(x) === '0,0' || w.roads.has(key(x))) ? { q: 0, r: 0 } : null
    for (let i = 0; i < queue.length && !door; i++) {
      for (const n of nb(queue[i])) {
        if (!ok(n) || prev.has(key(n))) continue
        prev.set(key(n), queue[i])
        queue.push(n)
        if (nb(n).some((x) => key(x) === key(cand))) { door = n; break }
      }
    }
    if (!door) continue
    const path = []
    for (let h = door; h && key(h) !== '0,0'; h = prev.get(key(h))) path.unshift(h)
    for (const h of path) if (!w.roads.has(key(h))) w.toggleRoad(h)
    if (w.place(type, cand)) return type === 'mill' && nb(cand).forEach((h) => keep.add(key(h))), null
  }
  return `${type}: no spot`
}
for (const type of ['quarry', 'woodcutter', 'sawmill', 'mill', 'bakery']) {
  const err = build(type)
  if (err) return err
}
  return 'ok'
}"""
