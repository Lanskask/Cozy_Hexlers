# Cozy Hexlers: detailed plan

This file expands the iteration table in `docs/INIT_INSTRUCTION.md`. The brief stays the source of truth for rules and
scope; this file says how each iteration is built, what it tests, and where we are. Update the status column when an
iteration is committed.

## Status

| #   | Iteration                                      | Status                                         |
| --- | ---------------------------------------------- | ---------------------------------------------- |
| 0   | Scaffold, assets, catalog, single-file build   | Done                                           |
| 1   | Seeded island, terrain, camera, seed bar       | Done                                           |
| 2   | Headquarters, territory, place and demolish    | Done                                           |
| 3   | Road tool and carriers walking on roads        | Done (carriers only inspect new roads for now) |
| 4   | First chain: woodcutter, sawmill, construction | Done                                           |
| 5   | Quarry, mill with fields, bakery, bread        | Done                                           |
| 6   | Watchtower and territory growth                | Done                                           |
| 7   | Scoring, goals, end screen, sandbox            | Done                                           |
| 8   | Comedy and polish                              | Done                                           |
| 9   | Saves                                          | Planned                                        |

## Architecture rules (all iterations)

- `src/sim/` is pure TypeScript: no Three.js, no DOM. Every rule gets a Vitest test there first.
- `src/render/` only reads the `World` and draws it. It never changes game state.
- `src/ui/` is DOM panels. They call methods on `World` and read from it.
- All numbers live in `src/content/balance.ts`; all text in `src/content/`.
- The simulation ticks at 10 per second (`STEP` in `src/render/scene.ts`); speed buttons multiply the time fed to it.
- `World` is the one state object. Saves (iteration 9) serialise it, so keep it plain data: Maps and Sets of keys,
  numbers and strings, no class instances inside.
- Models come only from `src/assets/catalog.ts`; a missing model falls back to a coloured placeholder.
- Each iteration ends with: tests, `make verify` (headless Chrome on `dist/index.html`, no console errors), a commit on
  a feature branch, and a short report to the player.

## Iteration 0: scaffold (done)

Vite, TypeScript, Three.js, Vitest, Bun. Kenney models in `src/assets/models/`, copied by `make assets`. Single-file
build with `vite-plugin-singlefile`, checked by `scripts/verify_build.py`.

## Iteration 1: island and camera (done)

- `src/sim/mapgen.ts`: island grown from the HQ hex to 85-110 land hexes; terrain from seeded noise; forced fair start.
- `src/render/cameraRig.ts`: orthographic isometric camera, WASD or right-drag to pan, wheel zoom, Q/E in 60° steps.
- `src/ui/seedBar.ts`: seed box, "New island", random seed.

## Iteration 2: headquarters, territory, buildings

Done so far (pulled forward because roads need them): the HQ model at hex (0,0) and the gold territory border for radius
3 (`TERRITORY_RADIUS`).

Done (all of the below):

- `src/sim/world.ts`: add `buildings: Map<hexKey, Building>` with `{ type, hex, entrance }`. `canPlace(type, hex)`
  checks meadow, inside the territory, hex free of roads and buildings, and the "needs nearby" rule (forest or rocks
  within radius 2) from `balance.ts`. `place` and `demolish` are instant in this iteration.
- Build menu (`src/ui/buildMenu.ts`): one button per building with its cost; the road tool is a button too. Left-click
  places, right-click or Esc cancels. The cursor tint already shows green or red.
- Demolish tool; refunds 50% of the cost once stock exists (iteration 4).
- Tests: placement rules, demolish frees the hex.

## Iteration 3: roads and carriers (done)

- `World.canBuildRoad`, `toggleRoad`, `findPath` (breadth-first over road hexes) in `src/sim/world.ts`.
- Roads go on meadow inside the territory and must touch the HQ or another road, so the network is always connected.
  Clicking an existing road removes it.
- 8 carriers start in the HQ. For now a new road sends one carrier out to the new hex and back, to show the pathfinding.
  The carrier model is only drawn while it is outside the HQ.
- Left for later: the carrier growth of +1 per 60 s up to 30 (iteration 4, when carriers get real jobs).

## Iteration 4: first playable chain (done)

Not built: the right-hand panel with the selected building's state (the top bar is there).

- Stock in `World`: `stock: Record<Item, number>` starting at 30 planks and 20 stone, held by the HQ.
- Each building has `needs` (items it wants), `inbox`, `outbox` and a `state`: `site`, `idle`, `working`, `blocked`.
- Construction site: placing a building creates a site that requests its cost. When all items arrived, a build timer
  runs (a few seconds) and the building starts working.
- Jobs: a `Job` is `{ item, from, to }`. The dispatcher pairs an item that is waiting in some outbox (or the HQ) with
  the nearest building that needs it (road distance); with no taker the item goes to the HQ. An idle carrier takes the
  oldest job, walks to the source, picks the item up, walks to the target, drops it.
- Woodcutter: needs forest within radius 2; each work cycle removes one tree (a `trees` count per forest hex) and puts 1
  log in the outbox. Forest hexes turn into meadow when the trees run out.
- Sawmill: 1 log in, 1 plank out. Planks with no taker go to the HQ.
- Workers: each production building takes one worker from the HQ when it opens.
- Carrier growth: +1 every 60 s up to 30.
- Carriers show the item they carry (`item.*` models) above their head or in their hands.
- Top bar with stock counts; right panel with the selected building's state.
- Tests: pathing job pairing, a site gets built after its items arrive, a woodcutter depletes trees, a closed chain
  (woodcutter, sawmill, HQ) delivers planks.

## Iteration 5: stone and bread (done)

- Quarry (rocks within radius 2, no input), mill, bakery (data entries in `balance.ts` plus the generic production code
  from iteration 4; avoid special cases).
- Mill plants fields on free adjacent meadow hexes by itself (`field` tiles, `tile.field`), harvests grain, makes flour.
  More free neighbours means more fields.
- Bakery: flour in, bread out; bread goes to the HQ and is counted for goals.
- Keep "a building consumes food" possible: inputs are a list per building, so a mine can later list bread.
- Tests: field planting only on free meadow, flour chain end to end.

## Iteration 6: watchtower (done)

- Territory becomes a set of owned hexes (`World.owned`) instead of a radius check; the HQ owns radius 3, each finished
  watchtower adds radius 2 around itself.
- Border drawing generalises from the current radius-3 hexagon to "edges between owned and not owned hexes".
- Roads and buildings use `owned`. Tests: ownership union, border edges.

## Iteration 7: scoring and goals (done)

- `src/sim/scoring.ts`: adjacency points (woodcutter per forest hex, quarry per rock hex, mill per field, bakery next to
  a mill bonus) recomputed when the map changes; production points per delivered good.
- Placement preview: hover shows the points the building would earn; a "+5" pop-up when points are earned.
- `src/content/goals.ts`: 3-5 goals per map ("Bake 90 bread", "Own N hexes" (a share of the land), "Reach 1000 points",
  "Connect every quarry to the HQ"). Goals panel with progress; end screen with 1-3 stars and "Keep building" (sandbox,
  no fail).
- Pace the numbers so a map takes 12-20 minutes.

## Iteration 8: comedy and polish (done)

- `src/content/barks.ts`: at least 6 per building type, 10 for carriers; speech bubbles at most one per settler, every
  20-40 s; a missing-input icon with a bark.
- Comic moments: idle carrier naps, woodcutter shakes a fist, a jump when a goal is reached.
- UI polish and a credits screen.

## Iteration 9: saves (done)

- `World` to JSON and back (the plain-data rule above). Autosave every 60 s, three manual slots in `localStorage`,
  Export and Import as a JSON file, best score per seed.
- Tests: save then load gives an identical world; a corrupt file is rejected without losing the running game.
- Done: `src/sim/save.ts` (pure), `src/sim/saveStore.ts` (slots, best score), `src/ui/savePanel.ts`; see `DECISIONS.md`.

## Risks to watch

- Carrier dispatch (iteration 4) is the hardest logic; keep it in `sim/` with tests before any rendering.
- Kenney models differ in scale and pivot; every new model goes through `catalog.ts` and gets a screenshot check.
- Forest-heavy islands can leave little meadow for roads; tune `mapgen.ts` if play-testing shows it.
