"""Question (iteration 9): do saves survive closing and reopening the built game over file://, does "Continue" restore
the autosave, do slots, Export and Import work, is a garbage import refused without touching the running game, and does
the page say so when browser storage is unavailable?
Reusable across stages: no. It asserts iteration-9 DOM (#savebar, #savepanel, #seedbar .best, #endscreen).
Answer (this run): see the OK line. localStorage on file:// persists inside a persistent browser profile (the same
directory on both runs); a throwaway profile starts empty, as the game's first visit does.
Usage: make verify (or PYTHONPATH=scripts python scripts/stages/iteration_9_saves.py)
Writes dist-saves-panel.png, dist-saves-continue.png, dist-saves-error.png, dist-saves-nostorage.png.
"""
import json
import tempfile
from pathlib import Path

from common import open_game, report, shot, world
from common.chain import BUILD_CHAIN_JS

PANEL = "document.getElementById('savepanel')"
STATE = "({ seed: window.world.map.seed, time: window.world.time, roads: window.world.roads.size, buildings: window.world.buildings.size, score: window.world.score })"

with tempfile.TemporaryDirectory() as tmp:
    profile, exported, garbage = Path(tmp) / "profile", Path(tmp) / "export.json", Path(tmp) / "garbage.json"
    garbage.write_text('{"version":1,"__proto__":{"x":1}}')

    # Session 1: play a chain, save to slot 2, autosave, export a file.
    with open_game(width=1280, height=800, profile=profile) as (page, problems):
        if world(page, f"{PANEL}.hidden") is not True:
            problems.append("panel opened on a clean profile: there was nothing to continue")
        page.click("[data-go]")
        chain = page.evaluate(BUILD_CHAIN_JS)
        if chain != "ok":
            problems.append("chain setup failed: " + chain)
        page.evaluate("() => window.scene.refreshRoads()")
        page.click("#hud .speed button:nth-child(4)")  # x3
        # save while an item is on its way (a carrier has picked it up and still walks), so the load is mid-delivery
        for _ in range(90):
            page.wait_for_timeout(500)
            if world(page, "window.world.carriers.some((c) => c.job?.picked && c.path.length > 0)"):
                break
        carrying = world(page, "window.world.carriers.filter((c) => c.job?.picked).length")
        print("carriers with an item in hand when saving:", carrying)
        if carrying < 1:
            problems.append("no delivery was in progress to save")
        page.click("#savebar [data-open]")
        page.click("[data-save='2']")
        slot2 = world(page, f"{PANEL}.textContent")
        if "Saved to slot 2" not in slot2 or "meadow" not in slot2:
            problems.append("slot 2 did not save: " + slot2)
        shot(page, "dist-saves-panel.png")
        with page.expect_download() as d:
            page.click("[data-export]")
        d.value.save_as(exported)
        saved = json.loads(exported.read_text())
        if saved.get("version") != 1 or saved.get("seed") != "meadow":
            problems.append(f"export file is wrong: {list(saved)[:5]}")
        # autosave on pagehide; read the state in the same JS turn so no tick happens in between
        before = page.evaluate(f"() => {{ dispatchEvent(new Event('pagehide')); return {STATE} }}")
        print("state at autosave:", before)
        if not world(page, "document.querySelector('#seedbar .best').textContent").startswith("Best"):
            problems.append("best score is not shown next to the seed")
        page.click("#savebar [data-open]")  # close the panel again

    # Session 2: a new browser on the same profile offers Continue.
    with open_game(width=1280, height=800, profile=profile) as (page, problems):
        if world(page, f"{PANEL}.hidden") is not False or world(page, f"{PANEL}.querySelector('.row.hot') !== null") is not True:
            problems.append("Continue was not offered on start")
        shot(page, "dist-saves-continue.png")
        page.click("[data-load='auto']")
        after = world(page, STATE)
        print("state after Continue:", after)
        if (after["seed"], after["roads"], after["buildings"]) != (before["seed"], before["roads"], before["buildings"]) or not 0 <= after["time"] - before["time"] < 10:
            problems.append(f"Continue did not restore the autosave: {before} -> {after}")
        if world(page, "document.querySelector('#seedbar input').value") != "meadow":
            problems.append("seed box does not show the loaded seed")
        page.wait_for_timeout(3000)
        if world(page, "window.world.time") <= after["time"]:
            problems.append("the restored game does not run")

        # Slot 2 and the exported file bring the island back after a new island was made.
        page.fill("#seedbar input", "other")
        page.click("[data-go]")
        page.click("#savebar [data-open]") if world(page, f"{PANEL}.hidden") else None
        page.click("[data-load='2']")
        s = world(page, STATE)
        if (s["seed"], s["buildings"]) != ("meadow", before["buildings"]):
            problems.append(f"slot 2 did not load: {s}")
        page.fill("#seedbar input", "other2")
        page.click("[data-go]")
        page.set_input_files(f"#savepanel input[type=file]", str(exported))
        page.wait_for_timeout(500)
        s = world(page, STATE)
        if (s["seed"], s["buildings"]) != ("meadow", before["buildings"]):
            problems.append(f"import did not load: {s}")

        # A hostile file is refused with a message, and the running game is untouched.
        run_before = world(page, STATE)
        page.set_input_files("#savepanel input[type=file]", str(garbage))
        page.wait_for_timeout(500)
        msg = world(page, f"{PANEL}.querySelector('.msg.bad')?.textContent")
        run_after = world(page, STATE)
        print("garbage import says:", msg)
        if not msg or run_after["seed"] != run_before["seed"] or run_after["buildings"] != run_before["buildings"] or run_after["time"] < run_before["time"]:
            problems.append(f"garbage import was not refused cleanly: {msg} {run_before} {run_after}")
        shot(page, "dist-saves-error.png")

    # No storage: the page says so and does not crash.
    with open_game(width=1280, height=800) as (page, problems):
        page.add_init_script("Object.defineProperty(window, 'localStorage', { get() { throw new DOMException('denied', 'SecurityError') } })")
        page.reload()
        page.wait_for_timeout(2500)
        page.click("#savebar [data-open]")
        status = world(page, "document.querySelector('#savebar [data-status]').textContent")
        if "unavailable" not in status or world(page, "typeof window.world") != "object":
            problems.append(f"no visible fallback message: {status}")
        page.evaluate("() => { const w = window.world; w.goals = w.goals.filter((g) => g.kind === 'points'); w.production = w.goals[0].target }")
        page.wait_for_timeout(600)
        end = world(page, "document.getElementById('endscreen')?.textContent")
        if not end or f"Best on this seed: {world(page, 'window.world.goals[0].target')}" not in end:
            problems.append(f"end screen does not show the best score: {end}")
        page.click("[data-save='1']")
        if "Could not save" not in world(page, f"{PANEL}.textContent"):
            problems.append("a failed save was not reported")
        shot(page, "dist-saves-nostorage.png")
report(problems, "no console errors; slot, autosave + Continue after reopen, export/import, garbage refused, no-storage message")
