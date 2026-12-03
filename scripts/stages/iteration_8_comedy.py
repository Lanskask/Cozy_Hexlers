"""Question (iteration 8): do speech bubbles appear over settlers, does an idle carrier nap (Zzz), does clicking a
building fill the info panel, does the credits box open, and is the seed bar still clickable while the end screen shows?
Reusable across stages: no. It asserts iteration-8 DOM (#bubbles .bubble, #info, #credits, #creditsbox, #endscreen).
Usage: make verify (or PYTHONPATH=scripts python scripts/stages/iteration_8_comedy.py)
Writes dist-bubbles.png, dist-nap.png, dist-info.png, dist-credits.png and dist-cheer.png (end screen over the island).
"""
from common import open_game, report, shot, world
from common.chain import BUILD_CHAIN_JS

with open_game(width=1280, height=800) as (page, problems):
    page.click("[data-go]")
    chain = page.evaluate(BUILD_CHAIN_JS)
    if chain != "ok":
        problems.append("chain setup failed: " + chain)
    page.evaluate("() => window.scene.refreshRoads()")
    page.click("#hud .speed button:nth-child(4)")  # x3

    # Bubbles: the sim schedules a bark every 20-40 s per settler, so wait for one over a visible settler.
    bubbles = 0
    for _ in range(90):
        page.wait_for_timeout(1000)
        bubbles = world(page, "document.querySelectorAll('#bubbles .bubble').length")
        if bubbles > 0 and world(page, "window.world.bubbles.size") > 1:
            break
    print("bubbles on screen:", bubbles, world(page, "[...document.querySelectorAll('#bubbles .bubble')].map((b) => b.textContent)"))
    if bubbles < 1:
        problems.append("no speech bubble appeared in 90 s")
    shot(page, "dist-bubbles.png")

    # A bubble per settler at most: the sim keys bubbles by settler, the DOM must not show more than the sim has.
    extra = world(page, "document.querySelectorAll('#bubbles .bubble').length - window.world.bubbles.size")
    if extra > 0:
        problems.append(f"more bubbles on screen than in the sim: {extra}")

    # Info panel: with no tool, click a building.
    page.evaluate("() => { document.querySelector('[data-tool=woodcutter]').click(); document.querySelector('[data-tool=woodcutter]').click() }")  # tool off
    xy = page.evaluate("() => { const w = window.world; const b = [...w.buildings.values()][0]; return window.scene.project(b.hex) }")
    page.mouse.click(xy["x"], xy["y"] + 25)
    page.wait_for_timeout(500)
    info = world(page, "[document.getElementById('info').hidden, document.getElementById('info').textContent]")
    print("info:", info)
    if info[0] or len(info[1]) < 10:
        problems.append(f"info panel did not open: {info}")
    shot(page, "dist-info.png")

    # Nap: put every carrier on a road hex with nothing to do; after NAP_AFTER seconds they sit and snore.
    page.evaluate("() => { const w = window.world; const k = [...w.roads][0].split(',').map(Number); w.carriers.forEach((c) => { c.job = null; c.path = []; c.at = { q: k[0], r: k[1] } }) }")
    page.wait_for_timeout(6000)
    napping = world(page, "window.world.carriers.filter((c) => c.napping).length")
    zzz = world(page, "[...document.querySelectorAll('#bubbles .bubble')].filter((b) => b.textContent.startsWith('Zzz')).length")
    print("napping:", napping, "Zzz on screen:", zzz)
    if napping < 1 or zzz < 1:
        problems.append(f"no napping carrier visible: {napping}/{zzz}")
    shot(page, "dist-nap.png")

    # Credits.
    page.click("#credits")
    box = world(page, "[document.getElementById('creditsbox').hidden, document.getElementById('creditsbox').textContent]")
    if box[0] or "Kenney" not in box[1] or "Hexagon Kit" not in box[1]:
        problems.append(f"credits box did not open: {box}")
    shot(page, "dist-credits.png")
    page.keyboard.press("Escape")
    if not world(page, "document.getElementById('creditsbox').hidden"):
        problems.append("Esc did not close the credits")

    # Goal reached: everyone jumps, the end screen shows, and the seed bar below it must still be clickable.
    page.evaluate("() => { const w = window.world; w.goals = w.goals.filter((g) => g.kind === 'points'); w.production = w.goals[0].target }")
    page.wait_for_timeout(250)
    cheer = world(page, "window.world.cheerUntil > window.world.time")
    print("cheering:", cheer)
    shot(page, "dist-cheer.png")
    page.fill("#seedbar input", "after-end")
    page.click("[data-go]", timeout=3000)  # fails if the end screen covers the button
    page.wait_for_timeout(500)
    left = world(page, "[document.querySelectorAll('#endscreen').length, window.world.map.seed]")
    if left != [0, "after-end"]:
        problems.append(f"New island did not work from the end screen: {left}")
report(problems, "no console errors; bubbles, nap, info panel, credits and end-screen seed bar work; screenshots dist-bubbles/nap/info/credits/cheer.png")
