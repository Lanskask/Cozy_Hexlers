"""Question (iteration 9 verification): after loading a save while the end screen is open, does "Keep building" act on
the loaded world (not on the one that was replaced), and does the end screen show the loaded world's score?
Reusable across stages: no. It asserts iteration-9 DOM (#endscreen, #savepanel) and the `window.world` hook.
Answer (this run): see the OK line; before the fix in ui/endScreen.ts the button kept ending the old world and the
end screen never closed.
Usage: PYTHONPATH=scripts scripts/.venv/bin/python scripts/stages/iteration_9_verifier.py
"""
from common import open_game, report, shot, world

with open_game(width=1280, height=800) as (page, problems):
    page.evaluate("() => { const w = window.world; w.goals = w.goals.filter((g) => g.kind === 'points'); w.production = w.goals[0].target }")
    page.wait_for_selector("#endscreen")
    page.click("#savebar [data-open]")
    page.click("[data-save='1']")
    target = world(page, "window.world.goals[0].target")
    page.evaluate("() => { window.world.production *= 1.5 }")  # the open end screen now shows 1.5 times as much
    page.wait_for_timeout(500)
    page.click("[data-load='1']")  # loads the saved world while the end screen is still open
    page.wait_for_timeout(500)
    shown = world(page, "document.querySelector('#endscreen b').textContent")
    if shown != str(target):
        problems.append(f"end screen shows a replaced world's score: {shown}")
    shot(page, "dist-saves-endscreen.png")
    page.click("#endscreen button")
    page.wait_for_timeout(500)
    state = world(page, "window.world.endState")
    if state != "sandbox" or world(page, "document.getElementById('endscreen') === null") is not True:
        problems.append(f"Keep building did not act on the loaded world: {state}")
report(problems, "load while the end screen is open keeps the screen in step with the loaded world")
