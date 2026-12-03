"""Question: what would humans and buildings look like at other scales and footprints (WHAT_I_WANT.md, point 1)?
Reusable across stages: no. It renders the throwaway `study.html` page (built into `dist-study/` by `make size-study`);
the game build is not touched. Draws the real GLB models, no simulation.
Answer: see docs/SIZE_STUDY.md; the pictures land in docs/size-study/*.png (contact sheet: 00_contact_sheet.png).
Usage: make size-study (this script builds the study page first, `bunx vite build --config vite.study.config.ts`)
"""
import json
import math
import sys
from pathlib import Path

from common import ROOT, run
from common.browser import open_game

STUDY = ROOT / "dist-study" / "study.html"
OUT = ROOT / "docs" / "size-study"
S3 = math.sqrt(3)
FOOT, FLAG, HIGH = "#2a6fdb", "#f2c200", "#ffffff"


def hw(q, r):
    return (q + r / 2, r * S3 / 2)


def spec(title, sub=None, objects=(), hexes=(), labels=(), cam=None, ground=None):
    return dict(ground=ground or {"radius": 4}, objects=list(objects), hexes=list(hexes), labels=list(labels),
                title=title, sub=sub, camera=cam or {"x": 0, "z": 0, "dist": 9, "tilt": 45})


def below(q, r):
    x, z = hw(q, r)
    return {"x": x, "z": z + 0.85}


def at(x, z):
    return {"x": x, "z": z}


def human_scales():
    objs, hexes, labels = [], [], []
    for i, f in enumerate([1.0, 0.75, 0.5, 0.35]):
        x = (i - 1.5) * 2.0
        hexes.append({**at(x, 0), "color": HIGH, "opacity": 0.25})
        objs += [{"model": "building.woodcutter", **at(x, -0.1)}, {"model": "character.carrier", **at(x + 0.05, 0.55), "s": f},
                 {"model": "character.worker", **at(x - 0.4, 0.5), "s": f}]
        labels.append({**at(x, 0.9), "text": f"human {f}x", "y": 0})
    return spec("A. Settler scale next to the same woodcutter (1 hex wide)",
                "carrier and worker at 1.0x (today), 0.75x, 0.5x, 0.35x; building unchanged", objs, hexes, labels,
                cam={"x": 0, "z": 0.3, "dist": 8, "tilt": 40}, ground={"radius": 5})


def building_scales(title, models, factors, gap, tilt=42, dist=11, ref=True):
    objs, labels = [], []
    for j, (name, model) in enumerate(models):
        for i, f in enumerate(factors):
            x, z = (i - (len(factors) - 1) / 2) * gap, (j - (len(models) - 1) / 2) * gap * 0.9
            objs.append({"model": model, **at(x, z), "s": f})
            if ref:
                objs.append({"model": "character.carrier", **at(x + 0.55 * f, z + 0.5 * f + 0.2), "s": 0.5})
            labels.append({**at(x, z + 0.55 * f + 0.2), "text": f"{name} {f}x", "y": 0})
    return spec(title, "carrier at 0.5x beside each building for scale; 1.0x is today", objs, [], labels,
                cam={"x": 0, "z": 0.5, "dist": dist, "tilt": tilt}, ground={"radius": 10})


def flower(cx, cz, s, theta, dirs):
    out = [at(cx, cz)]
    for k in dirs:
        a = math.radians(60 * k) + theta
        out.append(at(cx + s * math.cos(a), cz + s * math.sin(a)))
    return out


def footprints_small_medium():
    objs, hexes, labels = [], [], []
    # small: 1 hex + flag hex (the neighbour towards the camera)
    objs.append({"model": "building.woodcutter", **at(*hw(-3, 0))})
    hexes += [{**at(*hw(-3, 0)), "color": FOOT}, {**at(*hw(-3, 1)), "color": FLAG}]
    labels.append({**below(-3, 1), "text": "small: 1 hex + flag", "y": 0})
    # medium A: still 1 hex but a larger model
    objs.append({"model": "building.sawmill", **at(*hw(0, 0)), "s": 1.3})
    hexes += [{**at(*hw(0, 0)), "color": FOOT}, {**at(*hw(0, 1)), "color": FLAG}]
    labels.append({**below(0, 1), "text": "medium A: 1 hex, model 1.3x", "y": 0})
    # medium B: 2 hexes (centre + east), model between them
    cx = hw(3, 0)[0] + 0.5
    objs.append({"model": "building.mill", **at(cx, 0), "s": 1.5})
    hexes += [{**at(*hw(3, 0)), "color": FOOT}, {**at(*hw(4, 0)), "color": FOOT}, {**at(*hw(3, 1)), "color": FLAG}]
    labels.append({**below(3, 1), "text": "medium B: 2 hexes, model 1.5x", "y": 0})
    return spec("C1. Footprints on the hex grid: small and medium",
                "blue = footprint, yellow = flag hex (door side); one hex is 1.0 wide", objs, hexes, labels,
                cam={"x": 0.3, "z": 0.4, "dist": 11, "tilt": 42}, ground={"radius": 6})


def footprints_big():
    objs, hexes, labels = [], [], []
    tri = [hw(-3, 0), hw(-2, 0), hw(-3, 1)]  # three mutually adjacent hexes
    cx, cz = sum(p[0] for p in tri) / 3, sum(p[1] for p in tri) / 3
    objs.append({"model": "building.hq", **at(cx, cz), "s": 1.7})
    hexes += [{**at(*p), "color": FOOT} for p in tri] + [{**at(*hw(-3, 2)), "color": FLAG}]
    labels.append({**below(-3, 2), "text": "big, 3-hex flower: HQ 1.7x", "y": 0})
    c7 = hw(2, 0)
    objs.append({"model": "building.hq", **at(*c7), "s": 2.6})
    hexes += [{**at(c7[0] + dq + dr / 2, c7[1] + dr * S3 / 2), "color": FOOT}
              for dq, dr in [(0, 0), (1, 0), (1, -1), (0, -1), (-1, 0), (-1, 1), (0, 1)]]
    hexes.append({**at(*hw(2, 2)), "color": FLAG})
    labels.append({**below(2, 2), "text": "big, 7-hex cluster: HQ 2.6x", "y": 0})
    return spec("C2. Footprints on the hex grid: big (HQ castle)",
                "blue = footprint hexes, yellow = flag hex; today the castle covers 1 hex", objs, hexes, labels,
                cam={"x": 0, "z": 0.8, "dist": 12, "tilt": 45}, ground={"radius": 6})


def subgrid():
    """The user's idea: each current hex is 7 lesser hexes (aperture 7: width 1/sqrt(7), grid turned by 19.1 degrees)."""
    s, th = 1 / math.sqrt(7), math.atan(S3 / 5)
    rot = -math.degrees(th)  # Three.js turns about y the other way round
    objs, hexes, labels = [], [], []
    def cell(p, color, op=0.6):
        return {**p, "color": color, "w": s, "rot": rot, "opacity": op}
    # faint lesser lattice over the whole area, then the three classes
    for a in range(-14, 15):
        for b in range(-8, 9):
            x0, y0 = s * (a + b / 2), s * b * S3 / 2
            p = at(x0 * math.cos(th) - y0 * math.sin(th), x0 * math.sin(th) + y0 * math.cos(th))
            hexes.append(cell(p, HIGH, 0.12))
    seven = flower(0, 0, s, th, range(6))
    objs.append({"model": "building.hq", **at(0, 0), "s": 1.0})
    hexes += [cell(p, FOOT) for p in seven]
    hexes.append(cell(at(2 * s * math.cos(math.radians(60) + th), 2 * s * math.sin(math.radians(60) + th)), FLAG))
    labels.append({**at(0, 0.62), "text": "big: 7 lesser hexes (= 1 old hex) + flag", "y": 0})
    mx = 2.2
    med = flower(mx, 0, s, th, [0, 3, 4, 5])
    objs.append({"model": "building.sawmill", **at(mx, 0), "s": 0.8})
    hexes += [cell(p, FOOT) for p in med] + [cell(flower(mx, 0, s, th, [1])[1], FLAG)]
    labels.append({**at(mx, 0.62), "text": "medium: 5 lesser hexes + flag", "y": 0})
    sx = 3.7
    objs += [{"model": "building.woodcutter", **at(sx, 0), "s": 0.38}]
    hexes += [cell(at(sx, 0), FOOT), cell(flower(sx, 0, s, th, [1])[1], FLAG)]
    hx = sx + 0.9
    objs += [{"model": "character.carrier", **at(hx, 0), "s": 0.35}]
    hexes += [cell(at(hx, 0), FOOT)]
    labels.append({**at(sx + 0.45, 0.62), "text": "small 1 + flag, human 1 lesser hex", "y": 0})
    return spec("C3. The 'granular grid' idea: one old hex = 7 lesser hexes (human = 1, small = 1 + flag)",
                "faint white = lesser lattice (width 1/sqrt(7) = 0.38, turned 19.1 degrees); scales 1.0 / 0.8 / 0.38 / 0.35",
                objs, hexes, labels, cam={"x": 2.2, "z": 0.2, "dist": 8, "tilt": 55}, ground={"radius": 5})


def island(meadow, mock):
    key = lambda q, r: f"{q},{r}"
    dirs = [(1, 0), (1, -1), (0, -1), (-1, 0), (-1, 1), (0, 1)]
    kinds = ["building.woodcutter", "building.sawmill", "building.watchtower", "building.mill", "building.quarry", "building.bakery"]
    cls = {"building.woodcutter": 0.6, "building.watchtower": 0.6, "building.quarry": 0.6,
           "building.sawmill": 0.8, "building.mill": 0.8, "building.bakery": 0.8}
    objs, hexes = [], []
    objs.append({"model": "building.hq", **at(0, 0), "s": 2.6 if mock else 1.0})
    if mock:
        for dq, dr in [(0, 0)] + dirs:
            hexes.append({**at(*hw(dq, dr)), "color": FOOT, "opacity": 0.35})
    for (dq, dr), kind in zip(dirs, kinds):
        n = next((n for n in (3, 4, 2) if key(dq * n, dr * n) in meadow), None)
        if n is None:
            continue
        for k in range(2 if mock else 1, n):
            if key(dq * k, dr * k) in meadow:
                objs.append({"model": "tile.field", **at(*hw(dq * k, dr * k)), "y": 0.11})
                px, pz = hw(dq * k, dr * k)
                objs.append({"model": "character.carrier", **at(px, pz), "s": 0.5 if mock else 1.0})
        objs.append({"model": kind, **at(*hw(dq * n, dr * n)), "s": cls[kind] if mock else 1.0})
    title = ("D2. Mock: humans 0.5x, small 0.6x, medium 0.8x, HQ 2.6x over 7 hexes" if mock else
             "D1. Current look (everything 1.0x, HQ on 1 hex)")
    return spec(title, "same seed 'meadow', same building hexes; mock-up of models only, not a simulation", objs, hexes, [],
                cam={"x": 0, "z": 0.5, "dist": 10.5, "tilt": 48}, ground={"seed": "meadow"})


def compose(page, name, images, cols, w):
    """Grid of PNGs with captions, drawn as an HTML page and screenshotted."""
    cells = "".join(f'<figure><img src="{p.as_uri()}"><figcaption>{p.name}</figcaption></figure>' for p in images)
    html = (f'<style>body{{margin:0;background:#222;font:14px system-ui;color:#fff}}'
            f'main{{display:grid;grid-template-columns:repeat({cols},1fr);gap:8px;padding:8px}}'
            f'figure{{margin:0}}img{{width:100%;display:block}}figcaption{{padding:2px 0}}</style><main>{cells}</main>')
    f = ROOT / "dist-study" / "compose.html"
    f.write_text(html)
    page.set_viewport_size({"width": w, "height": 300})
    page.goto(f.as_uri())
    page.wait_for_timeout(800)
    page.screenshot(path=str(OUT / name), full_page=True)


def main():
    run("bunx", "vite", "build", "--config", "vite.study.config.ts")
    OUT.mkdir(parents=True, exist_ok=True)
    with open_game(url=STUDY.as_uri(), wait_ms=500, **{"width": 1280, "height": 800}) as (page, problems):
        meadow = set(page.evaluate("() => window.study.meadow('meadow')"))

        def shoot(name, sp):
            page.evaluate(f"() => window.study.render({json.dumps(sp)})")
            for _ in range(40):
                page.wait_for_timeout(250)
                if page.evaluate("() => window.study.ready()"):
                    break
            else:
                problems.append(f"{name}: placeholders still shown")
            page.wait_for_timeout(300)
            page.screenshot(path=str(OUT / name))
            return OUT / name

        files = [
            shoot("A_human_scales.png", human_scales()),
            shoot("B1_small_scales.png", building_scales(
                "B1. SMALL buildings: woodcutter, watchtower, quarry", [("woodcutter", "building.woodcutter"),
                ("watchtower", "building.watchtower"), ("quarry", "building.quarry")], [1.0, 0.8, 0.6, 0.45], 2.8, dist=12)),
            shoot("B2_medium_scales.png", building_scales(
                "B2. MEDIUM buildings: sawmill, mill, bakery", [("sawmill", "building.sawmill"),
                ("mill", "building.mill"), ("bakery", "building.bakery")], [1.0, 0.8, 0.65, 1.3], 3.2, dist=15)),
            shoot("B3_big_scales.png", building_scales(
                "B3. BIG building: HQ castle", [("HQ", "building.hq")], [1.0, 1.7, 2.2, 2.6], 5.2, dist=25, tilt=40)),
            shoot("C1_footprints_small_medium.png", footprints_small_medium()),
            shoot("C2_footprints_big.png", footprints_big()),
            shoot("C3_subgrid_7_lesser_hexes.png", subgrid()),
            shoot("D1_island_current.png", island(meadow, False)),
            shoot("D2_island_mock.png", island(meadow, True)),
        ]
        compose(page, "D_island_compare.png", files[-2:], 2, 1300)
        compose(page, "00_contact_sheet.png", files, 3, 1900)
    if problems:
        print("\n".join(problems), file=sys.stderr)
        sys.exit(1)
    print("OK: wrote", len(files) + 2, "images to", OUT)


if __name__ == "__main__":
    main()
