"""Question (iteration 8 verification): do DOM nodes, JS heap and bubbles stay bounded over a long fast-forward, do
bubbles survive a demolish or a new seed, and is the goal jump visible without the end screen?
Answer: see the printed table; fails if DOM nodes or bubble elements keep growing, or a bubble outlives its world.
Method: the page runs normally (renderer + bubble layer) while `world.tick(0.1)` is called 300 times (30 s) per round,
20 rounds = 10 simulated minutes. Samples DOM node count, #bubbles children and (Chrome only) the JS heap.
Usage: PYTHONPATH=scripts python scripts/stages/iteration_8_soak.py   (needs `make build`)
Writes dist-jump.png: a goal is reached while two goals stay open, so carriers jump with no overlay.
Reusable across stages: no (iteration-8 DOM).
"""
from common import open_game, report, shot, world
from common.chain import BUILD_CHAIN_JS

SAMPLE = "[document.querySelectorAll('*').length, document.querySelectorAll('#bubbles .bubble').length, window.world.bubbles.size, performance.memory ? performance.memory.usedJSHeapSize / 1e6 : 0]"

with open_game(width=1280, height=800) as (page, problems):
    page.click("[data-go]")
    if (r := page.evaluate(BUILD_CHAIN_JS)) != "ok":
        problems.append("chain setup failed: " + r)
    page.evaluate("() => window.scene.refreshRoads()")
    rows = []
    for i in range(20):
        page.evaluate("() => { for (let i = 0; i < 300; i++) window.world.tick(0.1) }")
        page.wait_for_timeout(300)
        rows.append(world(page, SAMPLE))
        print(f"min {(i + 1) / 2:4.1f}: dom={rows[-1][0]} layer={rows[-1][1]} sim={rows[-1][2]} heapMB={rows[-1][3]:.0f}")
    dom = [r[0] for r in rows]
    if max(dom[10:]) > max(dom[:10]) + 15:
        problems.append(f"DOM node count keeps growing: {dom}")
    if any(r[1] > r[2] for r in rows):
        problems.append("more bubble elements than bubbles in the sim")
    # Demolish: its bubble must go at once; a new island must leave nothing of the old one.
    page.evaluate("() => { const w = window.world; const k = [...w.buildings.keys()][0]; window.gone = 'b' + k; w.bubbles.set(window.gone, { text: 'x', until: w.time + 4 }); w.demolish(w.buildings.get(k).hex) }")
    page.wait_for_timeout(200)
    if world(page, "window.world.bubbles.has(window.gone)"):
        problems.append("bubble of a demolished building still in the sim")
    page.click("[data-go]")
    page.wait_for_timeout(300)
    left = world(page, "[document.getElementById('bubbles').children.length, document.querySelectorAll('#endscreen').length]")
    if left != [0, 0]:
        problems.append(f"leftovers after a new island: {left}")
    # Goal jump with no overlay: rebuild, keep the points goal and the watchtower goal, reach the first.
    page.evaluate(BUILD_CHAIN_JS)
    page.evaluate("() => { const w = window.world; w.goals = w.goals.filter((g) => g.kind === 'points' || g.kind === 'tower'); window.scene.refreshRoads(); window.scene.setSpeed(1) }")
    page.evaluate("() => { for (let i = 0; i < 400; i++) window.world.tick(0.1) }")  # carriers out on the roads
    page.evaluate("() => { window.world.production = 1000 }")
    page.wait_for_timeout(500)
    print("cheer:", world(page, "[window.world.cheerUntil > window.world.time, window.world.endState]"))
    shot(page, "dist-jump.png")
report(problems, "DOM and bubbles stay bounded over 10 simulated minutes; dist-jump.png written")
