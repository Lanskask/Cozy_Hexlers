"""Question (iteration 7): can ALL five goals be finished in a realistic playthrough, on several seeds, and when?
Answer (8 seeds meadow hills a-f, balance of the goal-tuning pass): yes, all five goals are done on all 8 seeds, in 8-18
simulated min on 7 seeds (the one-bakery chain makes 90 bread in 12 min at best) and 30 min on seed c, where only the
chain-first layout works. "Own N hexes" (45% of the land, 40-47) is done within 2 min and is no longer the bottleneck.
One chain scores 1030-1240 at the end (1 star); 2 stars (1300) took the second chain on 3 seeds. 3 stars is not shown by the plain bot; `--excellent` shows it (see below).
Method: a bot plays inside the page against window.world with the game paused and `world.tick(0.1)` called in a loop: an
opening watchtower (road to its door first), the starter chain (common/chain.py), then every 10 s a watchtower on the
territory edge while stone and planks allow. Two layouts per seed (with and without the opening tower): the first that
finishes is reported. Limits: it never fells forest to open land, `--extra-chains=N` builds extra chains but their mills
often find no spot (no extra bread), one bakery caps bread, layouts are not searched beyond the two.
`--excellent` (make goals-excellent): the same bot also spams quarries, then woodcutters, on the hexes with the most rocks or
forest around them (adjacency points, roads laid to each). Stone delivered to the HQ (2 points per 8 s per quarry) is the
big lever, adjacency stays under 100. Result, 1800 = 3 stars: hills 2868 (15.8 min), b 2647 (15.8 min); a, d, f end at
1450-1650 (2 stars); e 4366 but only at 30.6 min, c 3614 but bread never finished (a quarry blocks the mill); meadow
never finishes (same cause). Sawmills for the logs scored less than quarries and were dropped.
Usage: make goals-reachable  (or PYTHONPATH=scripts python scripts/stages/iteration_7_goals_reachable.py [seed ...] [--extra-chains=N])
Reusable across stages: no (iteration-7 goals and balance).
"""
import sys

from common import open_game, report
from common.chain import BUILD_CHAIN_JS

ARGS = [a for a in sys.argv[1:] if not a.startswith("--")]
EXTRA = next((int(a.split("=")[1]) for a in sys.argv if a.startswith("--extra-chains=")), 0)  # one more chain every 2 min: the "efficient" player, aiming at 2-3 stars
MIN_STARS = next((int(a.split("=")[1]) for a in sys.argv if a.startswith("--min-stars=")), 0)  # fail when a seed ends with fewer stars
EXCELLENT = "--excellent" in sys.argv  # also spam adjacency buildings: the 3-star layout
SEEDS = ARGS or ["meadow", "hills", "a", "b", "c", "d", "e", "f"]
BOT_JS = """({ maxMinutes, chainSrc, extra, opening, excellent }) => {
const w = window.world
const key = (h) => `${h.q},${h.r}`
const DIRS = [[1, 0], [1, -1], [0, -1], [-1, 0], [-1, 1], [0, 1]]
const nb = (h) => DIRS.map(([q, r]) => ({ q: h.q + q, r: h.r + r }))
const dist = (h) => Math.max(Math.abs(h.q), Math.abs(h.r), Math.abs(h.q + h.r))
const freeRoad = (h) => w.canBuildRoad(h) || w.roads.has(key(h))
// A watchtower as far from the HQ as possible: BFS over road-able hexes from the HQ/roads to a hex next to the spot.
const place = (type, order, cost) => {
  const cands = []
  const all = [...w.owned].map((k) => { const [q, r] = k.split(',').map(Number); return { q, r } })
    .filter((h) => w.map.tiles.get(key(h))?.terrain === 'meadow' && !w.buildings.has(key(h)) && !w.fields.has(key(h)) && key(h) !== '0,0')
    .sort(order)
  for (const cand of cands.concat(all)) {
    if (w.stock.plank < cost.plank || w.stock.stone < (cost.stone || 0)) return false
    if (nb(cand).some((x) => key(x) === '0,0' || w.roads.has(key(x)))) { if (w.place(type, cand)) return true; continue }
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
    if (w.place(type, cand)) return true
  }
  return false
}
// Upper bound: greedy towers on any owned meadow hex, ignoring roads, buildings and cost (stone is plentiful later).
const tower = () => place('watchtower', (a, b) => dist(b) - dist(a), { plank: 2, stone: 4 })
// Excellent layout: woodcutters and quarries on the hexes with the most forest/rock around them (adjacency points), roads laid.
const hexAt = (k) => { const [q, r] = k.split(',').map(Number); return { q, r } }
const around = (h, terrain) => [...w.map.tiles].filter(([k, t]) => (terrain === 'forest' ? w.trees.has(k) : t.terrain === 'rocks') && Math.max(Math.abs(hexAt(k).q - h.q), Math.abs(hexAt(k).r - h.r), Math.abs(hexAt(k).q + hexAt(k).r - h.q - h.r)) <= 2).length
const rich = (type) => (a, b) => around(b, type === 'woodcutter' ? 'forest' : 'rocks') - around(a, type === 'woodcutter' ? 'forest' : 'rocks')
// Quarries first: stone delivered to the HQ is 2 points per 8 s each (sawmills for the woodcutters' logs were tried and scored less).
const greedy = () => { for (const type of ['quarry', 'woodcutter']) while (place(type, rich(type), { plank: 2 }) && w.stock.plank >= 2) { /* until no spot */ } }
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
if (opening) tower() // opening: a tower first (a road may box the mill in on some seeds: then the layout without it is tried)
const chain = (0, eval)(chainSrc)()
for (let t = 0; t < maxMinutes * 600 && w.endState === 'playing'; t++) {
  w.tick(0.1)
  if (t % 1200 === 0 && t / 1200 <= extra && t > 0) (0, eval)(chainSrc)()
  if (t % 100 === 0) tower()
  if (excellent && t % 100 === 50) greedy()
  for (const id of w.done) if (!(id in doneAt)) doneAt[id] = +(w.time / 60).toFixed(1)
}
const target = w.goals.find((g) => g.kind === 'hexes').target
return { chain, upper, target, doneAt, minutes: +(w.time / 60).toFixed(1), score: w.score, stars: w.stars, state: w.endState, owned: w.territoryCount(), parts: { production: w.production, adjacency: w.score - w.production, built: Object.fromEntries([...w.buildings.values()].reduce((m, b) => m.set(b.type, (m.get(b.type) || 0) + 1), new Map())) },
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
        for opening in (True, False):  # two layouts per seed; the first that finishes is reported
            page.fill("#seedbar input", seed)
            page.click("[data-go]")
            page.wait_for_timeout(300)
            res = page.evaluate(BOT_JS, {"maxMinutes": 60, "chainSrc": BUILD_CHAIN_JS, "extra": EXTRA, "opening": opening, "excellent": EXCELLENT})
            if res["state"] == "end":
                break
        res["opening"] = opening
        print(seed, res)
        if res["upper"] < res["target"]:
            problems.append(f"{seed}: the hex goal ({res['target']}) is impossible, even the best tower layout owns {res['upper']}")
        if res["state"] == "end" and res["stars"] < MIN_STARS:
            problems.append(f"{seed}: only {res['stars']} stars (score {res['score']}), wanted {MIN_STARS}")
        if res["state"] != "end":
            problems.append(f"{seed}: not all goals done after 60 min: {sorted(res['doneAt'])} (the bot is crude, see its limits above)")
report(problems, f"{'excellent layout, ' if EXCELLENT else ''}the hex goal is reachable on seeds {SEEDS} (the bot itself is crude: see the printed doneAt)")
