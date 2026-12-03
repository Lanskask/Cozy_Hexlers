# Decisions

| Decision                                                                         | Reason                                                                                              |
| -------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------- |
| One-hex buildings come from Hexagon Kit, not Fantasy Town Kit                    | Fantasy Town Kit is modular walls and roofs (no ready buildings); Hexagon Kit has one-hex buildings |
| Sawmill uses `dirt-lumber`, bakery uses `building-house`, quarry `building-mine` | Closest available models; swap in `src/assets/catalog.ts`                                           |
| Castle Kit is not used yet                                                       | HQ and watchtower exist in Hexagon Kit at the right scale; flags can come in a later iteration      |
| Models are copied by `scripts/copy-assets.mjs` with `gltf-transform cp`          | Kenney GLBs reference an external `colormap.png`; embedding it is required for the file:// build    |
| Single-file build via `vite-plugin-singlefile`                                   | Requirement: `dist/index.html` works by double-click (file://)                                      |
| Headless check uses `playwright-core` with the installed Google Chrome           | Avoids downloading a browser; measured: build opens with no console errors                          |
| Hex tile width is 1.0, pointy-top; row spacing is sqrt(3)/2                      | Measured from Kenney tiles with `experiments/inspect-glb.mjs`                                       |
| Unused kit folder `assets-raw/Kenney Donation version 1b` is ignored             | It contains audio; sound is out of scope                                                            |

## Iteration 1: map and camera

- **Island growth, not thresholding.** Land is grown from the HQ hex, always adding the best-scoring neighbouring hex,
  until it has 85-110 hexes. That makes the island one connected piece by construction (tested over 200 seeds). Reason:
  your requirement of "about 80-120 hexes, surrounded by water".
- **Kenney forest and rock tiles already contain trees and rocks**, so I add no extra props there (it looked cluttered).
  Meadows get the odd lone tree. Trees are not yet something the woodcutter can chop; that comes in iteration 4.
- **Hills are cosmetic**: a meadow drawn with the hill tile model. Still buildable.
- **Fair start** is forced after generation: within radius 3 of the HQ there are at least 8 meadow, 4 forest and 3 rock
  hexes.
- **No screen-edge panning**: the brief said "WASD, or the screen edge"; I took WASD and right/middle drag.
- Default seed is "meadow". The camera starts zoomed out so the whole island is visible.

## Iteration 3: roads and carriers

- **Iteration 2 was skipped**, so I pulled forward only what roads need: the HQ model and the radius-3 territory border.
  Placing and demolishing buildings is still open (see `docs/PLAN.md`).
- **Roads go on meadow only, inside the territory, and must touch the HQ or another road.** The network is connected by
  construction, so pathfinding from the HQ always succeeds. Clicking an existing road removes it.
- **Carriers only inspect new roads for now**: one walks to the new hex and back. Real deliveries come in iteration 4.
  Carriers resting in the HQ are not drawn.
- **A road is drawn with the Kenney dirt tile** lifted to the grass top (the dirt tile is 0.1 lower than grass).
- **The ring of six hexes around the HQ is forced to meadow**, otherwise some seeds had no place to start a road.
- **Simulation runs at 10 ticks per second** (brief) with an accumulator in the render loop; carriers are drawn at their
  sim position without extra smoothing.
- `window.world` is exposed so `scripts/verify-build.mjs` can check that clicks really built roads.

## Iteration 2: placing and demolishing buildings

- **Placing is free and instant.** There is no stock until iteration 4; the menu shows the costs from `balance.ts` but
  nothing is deducted. Demolish gives no refund yet. Reason: the brief says "instant for now".
- **Entrance is a direction index into `neighbours(hex)`.** Chosen at placement: an adjacent road or the HQ if there is
  one, else the first free meadow neighbour; a hex with no such neighbour is refused. The model is turned to face it.
  Reason: simplest data that iteration 4 can use to route carriers.
- **Roads and buildings never share a hex**, checked on both sides (`canPlace`, `canBuildRoad`).
- **"Needs nearby" is enforced** for woodcutter (forest within 2) and quarry (rocks within 2). The mill's "free meadow
  around it" is not checked until iteration 5, when it plants fields.
- **The tool state lives in `src/main.ts`**; `src/ui/buildMenu.ts` only draws buttons and reports the chosen tool. Keys:
  R road, X demolish, Esc or right-click off.
