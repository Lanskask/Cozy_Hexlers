"""Question (iteration 7): does a built chain earn points (score in the top bar, goal bars moving), does a hover show a
placement preview, and does finishing all goals show the end screen once, with "Keep building" closing it?
Reusable across stages: no. It asserts iteration-7 content (HUD "Score N", the #goals panel, #endscreen, #preview).
Usage: make verify (or PYTHONPATH=scripts python scripts/stages/iteration_7_scoring.py)
Writes dist-score.png (chain running, goals panel, a "+N" pop-up if one is on screen), dist-preview.png (hover preview)
and dist-end.png (end screen).
"""
from common import open_game, report, shot, world
from common.chain import BUILD_CHAIN_JS

with open_game() as (page, problems):
    page.click("[data-go]")
    chain = page.evaluate(BUILD_CHAIN_JS)
    print("chain setup:", chain)
    if chain != "ok":
        problems.append("chain setup failed: " + chain)
    page.evaluate("() => window.scene.refreshRoads()")
    page.click("#hud .speed button:nth-child(4)")  # x3

    score = 0
    for _ in range(150):
        page.wait_for_timeout(1000)
        score = world(page, "window.world.score")
        if score > 60 and world(page, "window.world.made.bread") > 0:
            break
    page.wait_for_timeout(400)
    hud = world(page, "document.getElementById('hud').textContent")
    goals = world(page, "[...document.querySelectorAll('#goals .goal')].map((g) => g.textContent)")
    print("score:", score, "| goals:", goals)
    if not score > 0 or "Score " not in hud:
        problems.append(f"score not shown or zero: {score} / {hud}")
    if len(goals) < 3:
        problems.append("goals panel is empty")
    if any(g.startswith("Bake") and g.endswith(" 0/" + g.split("/")[-1]) for g in goals):
        problems.append("bread goal did not move: " + str(goals))
    shot(page, "dist-score.png")

    # Placement preview: pick a woodcutter and hover a spot where it fits.
    spot = page.evaluate("""() => { const w = window.world
      for (const k of w.owned) { const [q, r] = k.split(',').map(Number); if (w.canPlace('woodcutter', { q, r })) return { q, r } } return null }""")
    page.click("[data-tool=woodcutter]")
    if spot:
        xy = page.evaluate("(h) => window.scene.project(h)", spot)
        page.mouse.move(xy["x"], xy["y"] + 20)
        page.wait_for_timeout(300)
        preview = world(page, "getComputedStyle(document.getElementById('preview')).display + ' ' + document.getElementById('preview').textContent")
        print("preview:", preview)
        if "block +" not in preview:
            problems.append("no placement preview: " + preview)
        shot(page, "dist-preview.png")
    else:
        problems.append("no woodcutter spot")

    # Force-complete the goals to see the end screen; it must show once and "Keep building" must close it.
    page.evaluate("() => { const w = window.world; w.goals = w.goals.filter((g) => g.kind === 'points'); w.production = w.goals[0].target }")
    page.wait_for_timeout(600)
    shows = world(page, "document.querySelectorAll('#endscreen').length")
    shot(page, "dist-end.png")
    page.click("#endscreen button")
    page.wait_for_timeout(500)
    gone = world(page, "document.querySelectorAll('#endscreen').length")
    page.wait_for_timeout(600)
    again = world(page, "document.querySelectorAll('#endscreen').length")
    print("end screens:", shows, "after Keep building:", gone, "later:", again, "state:", world(page, "window.world.endState"))
    if shows != 1 or gone != 0 or again != 0:
        problems.append(f"end screen should show once and close: {shows}/{gone}/{again}")

    # A new seed resets score and goals.
    page.fill("#seedbar input", "reset")
    page.click("[data-go]")
    page.wait_for_timeout(500)
    fresh = world(page, "[window.world.score, window.world.done.size, window.world.endState]")
    if fresh != [0, 0, "playing"]:
        problems.append(f"a new seed must reset score and goals: {fresh}")
report(problems, "no console errors, a chain scores points, goals move, preview and end screen work; screenshots dist-score/preview/end.png")
