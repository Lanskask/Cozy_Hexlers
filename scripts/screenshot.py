"""Question: what does the built game look like right now?
Reusable across stages: yes. Usage: python scripts/screenshot.py [out.png]  (default dist-screenshot.png)
"""
import sys

from common import open_game, report, shot

with open_game() as (page, problems):
    shot(page, sys.argv[1] if len(sys.argv) > 1 else "dist-screenshot.png")
report(problems, "screenshot taken")
