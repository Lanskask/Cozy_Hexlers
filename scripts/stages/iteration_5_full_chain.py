"""Question (iteration 5): do clicks build roads and a sawmill, and does the full chain (quarry, woodcutter, sawmill,
mill + fields, bakery) deliver planks and bread to the HQ?
Reusable across stages: no (the chain builder itself is in common/chain.py). It asserts iteration-5 content (plank > 26, bread > 0, the build-menu data-tool names, the
HUD speed button). Copy it to stages/iteration_N_*.py and edit the assertions for the next iteration; the generic
browser plumbing lives in common/. Usage: make verify (or PYTHONPATH=scripts python scripts/stages/iteration_5_full_chain.py)
Writes dist-screenshot.png, dist-chain-early.png, dist-chain.png.
"""
import json

from common import open_game, report, shot, world
from common.chain import BUILD_CHAIN_JS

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
