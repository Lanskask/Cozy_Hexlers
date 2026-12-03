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

- **Island growth, not thresholding.** Land is grown from the HQ hex, always adding the best-scoring neighbouring hex, until it
  has 85-110 hexes. That makes the island one connected piece by construction (tested over 200 seeds). Reason: your
  requirement of "about 80-120 hexes, surrounded by water".
- **Kenney forest and rock tiles already contain trees and rocks**, so I add no extra props there (it looked cluttered).
  Meadows get the odd lone tree. Trees are not yet something the woodcutter can chop; that comes in iteration 4.
- **Hills are cosmetic**: a meadow drawn with the hill tile model. Still buildable.
- **Fair start** is forced after generation: within radius 3 of the HQ there are at least 8 meadow, 4 forest and 3 rock hexes.
- **No screen-edge panning**: the brief said "WASD, or the screen edge"; I took WASD and right/middle drag.
- Default seed is "meadow". The camera starts zoomed out so the whole island is visible.
