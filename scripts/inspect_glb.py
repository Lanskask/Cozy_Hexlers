"""Question: what is the real size (bounding box) and which animations does each Kenney GLB have?
Answer: see the printed table; the results are baked into src/assets/catalog.ts.
Reusable across stages: yes, for any new model. Usage: python scripts/inspect_glb.py file1.glb file2.glb ...
"""
import json
import struct
import sys
from pathlib import Path

for f in map(Path, sys.argv[1:]):
    b = f.read_bytes()
    (length,) = struct.unpack_from("<I", b, 12)  # first chunk is the JSON
    j = json.loads(b[20 : 20 + length])
    mn, mx = [float("inf")] * 3, [float("-inf")] * 3
    for m in j.get("meshes", []):
        for p in m["primitives"]:
            a = j["accessors"][p["attributes"]["POSITION"]]
            mn = [min(x, y) for x, y in zip(mn, a["min"])]
            mx = [max(x, y) for x, y in zip(mx, a["max"])]
    r = lambda v: ",".join(f"{x:.2f}" for x in v)
    anims = "|".join(a.get("name", "") for a in j.get("animations", []))
    print(f.name.ljust(28), "min", r(mn), "max", r(mx), f"anims: {anims}" if anims else "")
