"""Question (iteration 7): can ALL five goals be finished in a realistic playthrough, on several seeds, and when?
Answer (seeds meadow hills a-f, 2026-12): structurally yes, "Own 60 hexes" is the bottleneck: the best tower layout owns
70-99 land hexes, but this crude road-building bot owns only 45-67, finishing all goals on 2 of 8 seeds (after about 6
min; bread and points are done by minute 5-7). Run it for the per-seed numbers.
Method: a bot (towers need a road to their door, so it lays one first) plays inside the page against window.world with the game paused and `world.tick(0.1)` called in a loop:
builds two towers, then the starter chain (common/chain.py), then from minute 2 every 10 s only builds watchtowers on the territory
edge (road to the door first) while stone and planks allow, and a second quarry/woodcutter/mill chain is not added.
Usage: make goals-reachable  (or PYTHONPATH=scripts python scripts/stages/iteration_7_goals_reachable.py [seed ...])
Reusable across stages: no (iteration-7 goals and balance).
"""
import sys

from common import open_game, report
from common.chain import BUILD_CHAIN_JS

SEEDS = sys.argv[1:] or ["meadow", "hills", "a", "b", "c", "d", "e", "f"]
BOT_JS = """({ maxMinutes, chainSrc }) => {
const w = window.world
const key = (h) => `${h.q},${h.r}`
const DIRS = [[1, 0], [1, -1], [0, -1], [-1, 0], [-1, 1], [0, 1]]
const nb = (h) => DIRS.map(([q, r]) => ({ q: h.q + q, r: h.r + r }))
const dist = (h) => Math.max(Math.abs(h.q), Math.abs(h.r), Math.abs(h.q + h.r))
const freeRoad = (h) => w.canBuildRoad(h) || w.roads.has(key(h))
// A watchtower as far from the HQ as possible: BFS over road-able hexes from the HQ/roads to a hex next to the spot.
const tower = () => {
  const cands = []
  const all = [...w.owned].map((k) => { const [q, r] = k.split(',').map(Number); return { q, r } })
    .filter((h) => w.map.tiles.get(key(h))?.terrain === 'meadow' && !w.buildings.has(key(h)) && !w.fields.has(key(h)) && key(h) !== '0,0')
    .sort((a, b) => dist(b) - dist(a))
  for (const cand of cands.concat(all)) {
    if (w.stock.plank < 2 || w.stock.stone < 4) return false
    if (nb(cand).some((x) => key(x) === '0,0' || w.roads.has(key(x)))) { if (w.place('watchtower', cand)) return true; continue }
    const prev = new Map([['0,0', null]]); const queue = [{ q: 0, r: 0 }]; let door = null
    for (let i = 0; i < queue.length && !door; i++) for (const n of nb(queue[i])) {
      if (prev.has(key(n)) || key(n) === key(cand) || !w.owns(n) || w.buildings.has(key(n)) || w.fields.has(key(n))) continue
      if (!(w.roads.has(key(n)) || w.canBuildRoad(n))) continue
      prev.set(key(n), queue[i]); queue.push(n)
      if (nb(n).some((x) => key(x) === key(cand))) { door = n; break }
    }
    if (!door) continue
    const path = []
    for (let h = door; h && key(h) !== '0,0'; h = prev.get(key(h))) path.unshift(h)
    for (const h of path) if (!w.roads.has(key(h))) w.toggleRoad(h)
    if (w.place('watchtower', cand)) return true
  }
  return false
}
// Upper bound: greedy towers on any owned meadow hex, ignoring roads, buildings and cost (stone is plentiful later).
const upper = (() => {
  const inR = (a, b, r) => Math.max(Math.abs(a.q - b.q), Math.abs(a.r - b.r), Math.abs(a.q + a.r - b.q - b.r)) <= r
  const land = [...w.map.tiles].filter(([, t]) => t.terrain !== 'water').map(([k, t]) => ({ ...Object.fromEntries(['q', 'r'].map((n, i) => [n, +k.split(',')[i]])), t: t.terrain }))
  const own = new Set(land.filter((h) => inR(h, { q: 0, r: 0 }, 3)).map(key))
  for (let n = 0; n < 40; n++) {
    let best = null, gain = 0
    for (const c of land) {
      if (c.t !== 'meadow' || !own.has(key(c)) || key(c) === '0,0') continue
      const g = land.filter((h) => !own.has(key(h)) && inR(h, c, 2)).length
      if (g > gain) best = c, gain = g
    }
    if (!best) break
    for (const h of land) if (inR(h, best, 2)) own.add(key(h))
  }
  return own.size
})()
const doneAt = {}
tower(); for (let i = 0; i < 100; i++) w.tick(0.1); tower() // opening: two towers first, so the chain cannot box the HQ in
const chain = (0, eval)(chainSrc)()
for (let t = 0; t < maxMinutes * 600 && w.endState === 'playing'; t++) {
  w.tick(0.1)
  if (t % 100 === 0 && t >= 1200) tower() // after 2 min: the mill has planted its fields, roads cannot cover them
  for (const id of w.done) if (!(id in doneAt)) doneAt[id] = +(w.time / 60).toFixed(1)
}
return { chain, upper, doneAt, minutes: +(w.time / 60).toFixed(1), score: w.score, stars: w.stars, state: w.endState, owned: w.territoryCount(),
  bread: w.made.bread, land: [...w.map.tiles.values()].filter((t) => t.terrain !== 'water').length, stock: w.stock }
}"""

with open_game() as (page, problems):
    page.click("#hud .speed button:nth-child(1)")  # pause: the bot drives world.tick itself
    for seed in SEEDS:
        if page.query_selector("#endscreen button"):
            page.click("#endscreen button")  # the end screen covers the seed bar until "Keep building"
        page.wait_for_timeout(400)  # the end screen DOM appears at the next 200 ms UI tick
        if page.query_selector("#endscreen button"):
            page.click("#endscreen button")
        page.fill("#seedbar input", seed)
        page.click("[data-go]")
        page.wait_for_timeout(300)
        res = page.evaluate(BOT_JS, {"maxMinutes": 60, "chainSrc": BUILD_CHAIN_JS})
        print(seed, res)
        if res["upper"] < 60:
            problems.append(f"{seed}: 'Own 60 hexes' is impossible, even the best tower layout owns {res['upper']}")
report(problems, f"the hex goal is reachable on seeds {SEEDS} (the bot itself is crude: see the printed doneAt)")
