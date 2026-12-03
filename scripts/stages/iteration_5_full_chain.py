"""Question (iteration 5): do clicks build roads and a sawmill, and does the full chain (quarry, woodcutter, sawmill,
mill + fields, bakery) deliver planks and bread to the HQ?
Reusable across stages: no. It asserts iteration-5 content (plank > 26, bread > 0, the build-menu data-tool names, the
HUD speed button). Copy it to stages/iteration_N_*.py and edit the assertions for the next iteration; the generic
browser plumbing lives in common/. Usage: make verify (or PYTHONPATH=scripts python scripts/stages/iteration_5_full_chain.py)
Writes dist-screenshot.png, dist-chain-early.png, dist-chain.png.
"""
import json

from common import open_game, report, shot, world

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

HQ = (497, 328)  # screen position of the headquarters at the default zoom

with open_game() as (page, problems):
    # Place a sawmill via the build menu on a hex next to the headquarters (ring 1 is always meadow).
    page.click("[data-tool=sawmill]")
    page.mouse.click(HQ[0] + 27, HQ[1] + 31)
    built = world(page, "window.world.buildings.size")
    print("buildings placed:", built)
    if built != 1:
        problems.append("expected 1 building to be placed")
    page.click("[data-tool=road]")
    # Draw a few roads around the headquarters and catch carriers mid-walk.
    for dx, dy in [(54, 0), (108, 0), (-54, 0), (-108, 0), (27, 31), (-27, 31), (27, -31), (-27, -31), (0, 62)]:
        page.mouse.click(HQ[0] + dx, HQ[1] + dy)
    print("roads built:", world(page, "window.world.roads.size"))
    page.mouse.move(500, 250)
    page.wait_for_timeout(500)
    shot(page, "dist-screenshot.png")

    # Economy: on a fresh island build the whole chain with roads and check that planks and bread come out.
    page.click("[data-go]")
    chain = page.evaluate(BUILD_CHAIN_JS)
    print("chain setup:", chain)
    if chain != "ok":
        problems.append("chain setup failed: " + chain)
    page.click("#hud .speed button:nth-child(4)")  # x3
    page.evaluate("() => window.scene.refreshRoads()")
    page.mouse.move(500, 328)
    page.mouse.wheel(0, -950)  # zoom in on the HQ for the close-up screenshot
    stock, early = {}, False
    for i in range(150):
        page.wait_for_timeout(250 if i < 3 else 1000)
        if not early:
            early = world(page, "window.world.carriers.some((c) => c.carrying)")
            if early:
                shot(page, "dist-chain-early.png")  # a carrier with an item
        stock = world(page, "({ ...window.world.stock, hud: document.getElementById('hud').textContent })")
        if stock["plank"] > 26 and stock["bread"] > 0:  # sawmill and mill -> bakery chains delivered
            break
    shot(page, "dist-chain.png")
    print("stock after chain:", json.dumps(stock))
    if not stock.get("plank", 0) > 26:
        problems.append("no planks reached the HQ: " + json.dumps(stock))
    if not stock.get("bread", 0) > 0:
        problems.append("no bread reached the HQ: " + json.dumps(stock))
report(problems, "no console errors, chain delivers planks and bread; screenshots in dist-*.png")
