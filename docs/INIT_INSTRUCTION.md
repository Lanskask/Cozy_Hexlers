# Prompt for Claude Code: Cozy Hexlers

You are building a small browser game with me, step by step. I can't draw and I am not a programmer, so: you write all the code, you use only free Kenney assets, and after every iteration I open the game and play it before we continue.

## The game in one paragraph

A cozy, comic, real-time economy strategy in the spirit of **The Settlers II (10th Anniversary)**, played on a **small hex island** inspired by **TerraScape**. You place a woodcutter next to a forest, a sawmill turns logs into planks, a quarry cuts stone, a mill plants fields around itself, a bakery bakes bread. Carriers walk along the roads you build and deliver every item by hand. New buildings need planks and stone. The island is small, so **where** you build matters: buildings score points for good neighbours, and each map has goals. No combat, no losing, just a puzzle-like economy with funny little settlers.

## Decisions already made (do not re-debate)

| Topic | Decision |
|---|---|
| Platform | Desktop browser, mouse and keyboard. No mobile/touch for now |
| Distribution | The player downloads the game and opens it **locally**. No backend server, no deploy for now |
| Stack | Vite + TypeScript + Three.js. Vitest for tests. No game engine editor |
| Package manager | **Bun** (`bun install`, `bun run …`, `bunx`). Do not use npm, yarn or pnpm, and commit `bun.lock`, not `package-lock.json`. Run tests with `bun run test` (Vitest), not `bun test`, which is Bun's own test runner |
| Look | Cozy 3D, isometric-style camera, Kenney low-poly models only |
| Grid | Hex grid (axial coordinates q, r) |
| Tempo | **Real time**, like Settlers. No turns, no cards, no decks. Speed: pause, x1, x2, x3 |
| Players | Single-player only |
| Tone | Cozy comic fantasy village. Light humour, nothing dark |
| Language | Everything in English: UI, code, comments, docs |

## Assets (Kenney, all CC0)

| Kit | Use |
|---|---|
| Hexagon Kit | Hex ground tiles, terrain, path/road tiles, water |
| Nature Kit | Trees, rocks, bushes, decoration |
| Fantasy Town Kit | Economy buildings (sawmill, mill, bakery, etc.) |
| Castle Kit | Headquarters, watchtower, flags |
| Mini Characters | Animated settlers (carriers and workers) |
| Survival Kit | Optional: logs, tools, sacks and other carried-item props |

How to get them:
1. Try to download the kits from kenney.nl yourself into `assets-raw/`.
2. If that fails, stop and tell me exactly which zip files to download and where to put them. Do not continue with guessed file names.
3. **Inspect the real contents** (model names, scale, pivot, animations in Mini Characters) and write `src/assets/catalog.ts` mapping game concepts (e.g. `building.sawmill`, `tree.pine`, `character.carrier`) to actual files. Mixing kits will cause scale differences, so normalise scale in the catalog.
4. Copy only the models we use into the project. CC0 means they can be committed to git. Add a credits line "Assets by Kenney (kenney.nl), CC0" anyway.
5. If a model is missing, the game must still run with simple coloured placeholder shapes.

## How it must run

- `bun run dev` for development with hot reload.
- `bun run build` produces a `dist/` folder that **works by double-clicking `dist/index.html`** (file://), in Chrome and Firefox, with no server and no internet.
- Watch out: browsers block ES-module scripts and `fetch()` of model files on file://. A reliable approach is to bundle everything into one HTML file (for example with `vite-plugin-singlefile`) and embed the GLB models as base64. Use that or something equally reliable, and **verify it by actually opening the built file**, not just by building.

## Map

- Seeded procedural hex island, about **80-120 hexes**, surrounded by water. Same seed = same map. The seed is shown on screen and can be typed in for a new game.
- Terrain types: **meadow** (buildable), **forest** (trees for the woodcutter), **mountain/rocks** (stone for the quarry), **water** (blocked). Gentle cosmetic height variation is welcome.
- Guarantee a fair start: the headquarters spot has meadow, some forest and some rocks within reach.

## Camera and controls

- Isometric-style view (orthographic or a narrow-FOV perspective, whichever looks cozier).
- Pan: drag with the right/middle mouse button, WASD, or the screen edge. Zoom: mouse wheel, clamped. Rotate: Q/E in 60° steps.
- Left-click: select or place. Right-click or Esc: cancel the current tool.

## Territory

- The headquarters owns the hexes within radius 3.
- A **watchtower** (peaceful, no soldiers) expands the territory by radius 2 once built.
- You can build only inside your territory. The border is drawn clearly.

## Roads and carriers (the Settlers heart)

- The player draws roads hex to hex with a road tool. **A road takes up a hex**, so space is a real trade-off.
- Every building has an entrance and must connect to the road network to receive or send goods.
- **Carriers** come from the headquarters. A carrier picks up one item and walks along the roads to the nearest building that needs it. If nobody needs it, the item goes to the headquarters. No flags and no "one carrier per road segment" for now. Keep the code open for it later.
- Start with 8 carriers, plus 1 new carrier every 60 s up to 30.
- Each production building gets one worker automatically from the headquarters.
- Carriers visibly hold what they carry (log, plank, stone, sack, bread).

## Construction

- Placing a building creates a **construction site**. Carriers bring its planks and stone. When everything has arrived, it builds over a few seconds and then starts working.
- Demolishing returns 50% of the materials.

## Buildings and production chains (first set)

| Building | Cost | Needs nearby | Works |
|---|---|---|---|
| Headquarters | given at start | n/a | Storage, carriers and workers. Start stock: 30 planks, 20 stone |
| Woodcutter | 2 planks | Forest within radius 2 | Chops a tree → 1 log. Trees deplete over time |
| Sawmill | 2 planks, 2 stone | n/a | 1 log → 1 plank |
| Quarry | 2 planks | Rocks within radius 2 | Cuts 1 stone. Needs no food |
| Mill | 3 planks, 2 stone | Free meadow around it | **Plants fields on free adjacent meadow hexes by itself** (more free space = more fields = more grain and more points). Grain → flour |
| Bakery | 3 planks, 3 stone | n/a | Flour → bread |
| Watchtower | 2 planks, 4 stone | n/a | Expands territory |

- **Bread is a goal for now, not an input.** Bread is delivered to the headquarters and counts towards the map goals (e.g. "Bake 30 bread"). Nothing consumes it yet.
- Later, food (bread, pork or fish) will feed **mines**. Keep the economy code generic enough that "a building consumes food" can be added without rewriting it, but do not build mines or food consumption now.
- No houses or population for now (like Settlers II).
- All numbers live in one balance file, e.g. `src/content/balance.ts`. First-pass numbers, we tune by playing.

## Scoring and goals (the TerraScape layer)

- **Adjacency points**, recalculated as the map changes. For example: woodcutter + points per forest hex in range; quarry + points per rock hex; mill + points per field it planted; bakery next to a mill gives a bonus. Show a preview of the points when hovering a placement, and a "+5" pop-up when points are earned.
- **Production points** for delivered goods.
- Each map has **3-5 goals**, for example "Bake 30 bread", "Own 60 hexes", "Reach 500 points", "Connect every quarry to the headquarters".
- When all goals are done, show a cheerful end screen with the score and 1-3 stars, then a "Keep building" button for sandbox mode. **No fail state.**
- Target length: about **15-20 minutes** per map.

## Comedy

- Settler speech bubbles ("barks"), at most one per settler at a time, every 20-40 s, from `src/content/barks.ts`. At least 6 per building type, plus 10 for carriers. Examples:
  - Woodcutter: "This tree is extra stubborn today."
  - Carrier: "I carry, therefore I am."
  - Baker: "Fresh bread! Mostly fresh. Fresh-ish."
- Small comic moments: an idle carrier sits down and naps, a woodcutter shakes his fist at a tree, a happy jump when a goal is reached.

## UI

- Top bar: logs, planks, stone, grain/flour, bread, carriers (busy/total), score, speed buttons.
- Build menu: buildings with costs and the road tool. Greyed out if unaffordable, and the reason shown on hover.
- Right panel: info about the selected hex or building (state, missing input, progress bar, points).
- Goals panel with progress.
- A worker with missing input shows an icon and occasionally a funny bark about it.

## Saves (local)

- Autosave every 60 s plus manual save/load (3 slots) in `localStorage`.
- Also "Export save" / "Import save" as a JSON file, because localStorage on file:// can be unreliable in some browsers.
- Store the best score per seed.

## Code structure

```
src/
  main.ts
  sim/        # PURE game logic, no Three.js, no DOM: hex math, map gen, territory,
              # roads graph + pathfinding, carriers, buildings, economy, scoring, goals, save
  render/     # Three.js scene, camera, models, animations, effects
  ui/         # DOM panels and menus
  content/    # balance.ts, barks.ts, goals.ts, strings
  assets/     # catalog.ts
tests/        # Vitest
```

- The simulation runs on a fixed timestep (e.g. 10 ticks/s), independent of frame rate. Rendering interpolates.
- `sim/` must be fully testable without a browser.

## Iterations

Work in this order. **After each iteration: run the tests, build, open the built file in a headless browser, check there are no console errors, commit, then stop.** Tell me in 3-5 short bullet points what I can now see and try, and wait for my feedback before the next iteration.

| # | Iteration | I can try |
|---|---|---|
| 0 | Scaffold, asset download/inspection, catalog, placeholder fallback, double-click build | Open `dist/index.html` and see a test scene with a few Kenney models |
| 1 | Seeded hex island with terrain and props, camera controls | Fly around different islands, type a seed |
| 2 | Headquarters, territory border, placing buildings (instant for now), demolish | Place buildings only where allowed |
| 3 | Road tool and carriers walking along roads (pathfinding on the road graph) | Draw roads, watch carriers walk |
| 4 | **First playable chain:** woodcutter → logs → sawmill → planks → HQ, carried by carriers. Construction sites need materials | Grow a tiny wood economy |
| 5 | Quarry, mill with self-planted fields, bakery, bread delivered to HQ | Full production chain |
| 6 | Watchtower and territory expansion | Expand across the island |
| 7 | Scoring, placement preview, goals, end screen with stars, sandbox | Play a full 15-20 min map |
| 8 | Comedy and polish: barks, comic moments, UI polish, credits screen | Laugh a bit |
| 9 | Saves: autosave, slots, export/import, best score per seed | Close and reopen without losing progress |

## Rules for you

- Small steps. Something visible and playable at the end of every iteration.
- If something is ambiguous, make a sensible choice, note it in `DECISIONS.md`, and mention it in your summary. Ask me only when a choice is hard to undo.
- Keep `README.md` up to date: how to run, how to build, how to open the game.
- Do not add anything from "Out of scope" without asking.

## Out of scope for now

Combat and soldiers, other nations, multiplayer, mobile and touch, sound and music, deployment and hosting, cards, decks and turns, flags and per-segment carriers, houses and population, trading, tech tree, mines, food consumption, pig farms, fishing.

## Ideas for later

Mines (coal, iron, gold) fed with food: bread, pork or fish. Pig farm, fisher, butcher. Flags and per-segment carriers. Sound. Mobile. Deployment.
