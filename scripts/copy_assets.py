"""Question: which Kenney models does the game need, and how do they get into src/assets/models/?
Answer: the ones listed as m('kit','file') in src/assets/catalog.ts are copied from assets-raw/ with `gltf-transform cp`
(embeds the shared colormap.png, needed for the single-file file:// build).
Reusable across stages: yes. Usage: python scripts/copy_assets.py  (or `make assets`)
"""
import re

from common import ROOT, run

DIRS = {
    "hexagon": "kenney_hexagon-kit/Models/GLB format",
    "nature": "kenney_nature-kit/Models/GLTF format",
    "characters": "kenney_mini-characters/Models/GLB format",
    "survival": "kenney_survival-kit/Models/GLB format",
}

catalog = (ROOT / "src/assets/catalog.ts").read_text()
wanted = sorted(set(re.findall(r"\bm\(\s*'(\w+)',\s*'([^']+)'", catalog)))
for kit, file in wanted:
    (ROOT / f"src/assets/models/{kit}").mkdir(parents=True, exist_ok=True)
    run("bunx", "gltf-transform", "cp", f"assets-raw/{DIRS[kit]}/{file}.glb", f"src/assets/models/{kit}/{file}.glb")
print(f"copied {len(wanted)} models")
