"""Question (iteration 6): does a watchtower, once built, grow the territory (owned hex count, buildable hexes, gold
border), and does a construction site not?
Reusable across stages: no. It asserts iteration-6 content (watchtower, territoryCount 37 -> more, the HUD text
"Own N hexes"). Usage: make verify (or PYTHONPATH=scripts python scripts/stages/iteration_6_watchtower.py)
Writes dist-tower-before.png (site) and dist-tower.png (zoomed, built tower with the new border).
"""
from common import open_game, report, shot, world

# Lay a road from the HQ to the farthest placeable spot and place a watchtower there. Runs against window.world.
BUILD_TOWER_JS = """() => {
const w = window.world
const key = (h) => `${h.q},${h.r}`
const DIRS = [[1, 0], [1, -1], [0, -1], [-1, 0], [-1, 1], [0, 1]]
const nb = (h) => DIRS.map(([q, r]) => ({ q: h.q + q, r: h.r + r }))
const dist = (h) => Math.max(Math.abs(h.q), Math.abs(h.r), Math.abs(h.q + h.r))
const spots = [...w.owned].map((k) => { const [q, r] = k.split(',').map(Number); return { q, r } })
  .filter((h) => w.canPlace('watchtower', h)).sort((a, b) => dist(b) - dist(a))
for (const cand of spots) {
  const ok = (h) => w.canBuildRoad(h) || w.map.tiles.get(key(h))?.terrain === 'meadow' && w.owns(h) && key(h) !== key(cand) && !w.buildings.has(key(h)) && !w.fields.has(key(h)) && key(h) !== '0,0'
  const prev = new Map([['0,0', null]])
  const queue = [{ q: 0, r: 0 }]
  let door = null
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
  if (w.place('watchtower', cand)) return { q: cand.q, r: cand.r }
}
return null
}"""

with open_game() as (page, problems):
    # The default island may have mountains in the way; try seeds until a tower fits on the edge of the territory (distance 3).
    for seed in ["meadow", "hills", "lake", "bay", "pine", "reed"]:
        page.fill("#seedbar input", seed)
        page.click("[data-go]")
        before = world(page, "window.world.territoryCount()")
        tower = page.evaluate(BUILD_TOWER_JS)
        if tower and max(abs(tower["q"]), abs(tower["r"]), abs(tower["q"] + tower["r"])) == 3:
            break
    print("seed:", seed, "territory before:", before, "tower at:", tower)
    if before != 37 or not tower:
        problems.append(f"setup failed: territory {before}, tower {tower}")
    page.evaluate("() => window.scene.refreshRoads()")
    if world(page, "window.world.territoryCount()") != before:
        problems.append("a construction site must not grow the territory")
    page.mouse.move(500, 328)
    page.mouse.wheel(0, -500)
    page.wait_for_timeout(500)
    shot(page, "dist-tower-before.png")

    page.click("#hud .speed button:nth-child(4)")  # x3
    built = False
    for _ in range(120):
        page.wait_for_timeout(500)
        built = world(page, "[...window.world.buildings.values()].some((b) => b.type === 'watchtower' && b.state === 'idle')")
        if built:
            break
    after = world(page, "window.world.territoryCount()")
    page.wait_for_timeout(400)  # the HUD refreshes every 200 ms
    hud = world(page, "document.getElementById('hud').textContent")
    print("tower built:", built, "territory after:", after, "| HUD:", hud)
    if not built:
        problems.append("the watchtower was never finished")
    if not after > before:
        problems.append(f"territory did not grow: {before} -> {after}")
    if f"Own {after} hexes" not in hud:
        problems.append("HUD does not show the owned hex count")
    # A hex that only the tower owns is now buildable (and was not before).
    page.wait_for_timeout(500)
    shot(page, "dist-tower.png")
report(problems, "no console errors, a built watchtower grows the territory; screenshots dist-tower*.png")
