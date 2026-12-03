"""Question: does the built dist/index.html load over file:// without console errors and expose window.world?
Reusable across stages: yes, it checks nothing iteration-specific. Usage: python scripts/verify_build.py
"""
from common import open_game, report, world

with open_game() as (page, problems):
    if world(page, "typeof window.world") != "object":
        problems.append("window.world missing: the game did not start")
report(problems, "no console errors, game started")
