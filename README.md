# Cozy Hexlers

A cozy, comic, real-time economy strategy on a small hex island (browser, single player). Assets by Kenney (kenney.nl),
CC0. The full brief is in `docs/INIT_INSTRUCTION.md`; the step-by-step plan and current state are in `docs/PLAN.md`.

## Use

Run `make` to list the commands. The usual ones:

- `make setup` installs dependencies (needs [Bun](https://bun.sh)).
- `make dev` starts the dev server with hot reload.
- `make build` writes `dist/index.html`, a single file you can open by double-clicking it (no server, no internet).
- `make scripts-setup` once, then `make verify` opens that file over `file://` in headless Chrome, fails on console
  errors and runs the iteration chain check. All scripts are described in `scripts/README.md`.
- `make size-study` renders the size and footprint pictures of `docs/SIZE_STUDY.md` into `docs/size-study/` (separate
  throwaway page, not part of the game build).
- `make goals-reachable` lets a bot play 8 seeds and shows when each goal is done; `make soak` is a 10-minute stability
  run.
- `make test` runs the unit tests, `make lint` type-checks.

## Playing

Type a seed to get a different island. WASD or right-drag moves, the wheel zooms, Q/E rotate. Use the bar at the bottom:
pick a building and click a free meadow hex inside the gold border; green means it fits, red means it does not.
Woodcutters need forest and quarries need rocks within 2 hexes. `R` is the road tool (click a free meadow hex next to
the headquarters or another road to build, click a road to remove), `X` is demolish (half of the cost comes back).
Right-click or `Esc` puts the tool away.

The headquarters owns the hexes within 3. A watchtower (2 planks, 4 stone; place it inside your territory) adds the
hexes within 2 of itself once it is finished, not while it is a construction site. The gold border follows the whole
territory and the top bar shows `Own N hexes`. Demolishing a tower shrinks the territory again.

Score and goals: buildings earn adjacency points (woodcutter per forest hex in range, quarry per rock hex, mill per
field, bakery next to a mill) and every good a building delivers earns production points. With a building tool picked,
hovering a legal hex shows the points the placement would add, and a "+5" floats up whenever points are earned. The top
bar shows `Score`, the Goals panel under it shows progress bars. When every goal is done an end screen shows the score
and 1-3 stars; "Keep building" continues in sandbox mode (there is no fail state). A new seed resets score and goals.
The numbers are in `src/content/balance.ts` and `src/content/goals.ts`.

A new building is a construction site: carriers bring its planks and stone from the headquarters over your roads, then
it builds for a few seconds. A building needs a road (or the headquarters) next to its entrance to get anything. Chain:
woodcutter fells trees (5 per forest hex) and makes logs, the sawmill turns logs into planks, and whatever nobody needs
goes to the headquarters. The quarry cuts stone from nearby rocks. The mill plants grain fields by itself on free meadow
hexes next to it (more free meadow, more fields; a field blocks building and roads there), the grain goes to the
headquarters and back as input, the mill grinds it to flour and the bakery bakes flour into bread, which ends up in the
headquarters (nothing eats it yet). The top bar shows logs, planks, stone, grain, flour, bread, busy/total carriers and
the speed (pause, x1, x2, x3). You start with 8 carriers and get one more every minute, up to 30.

Comedy and polish: settlers speak in short bubbles (one per settler, every 20-40 s); a worker without input shows a
small "no logs" tag; an idle carrier standing on a road sits down and naps (Zzz); a woodcutter shakes his fist when he
grumbles; everybody jumps when a goal is reached. Left-click a building or hex with no tool picked to see its state,
missing input, progress bar and points in the info panel. Keys `1`-`6` pick a building, `R` road, `X` demolish, `Esc`
clears. The Credits button (bottom left) lists the Kenney kits. The texts are in `src/content/barks.ts`.

## Saving

Click `Save / Load` (bottom left). The game autosaves every 60 s and when the tab closes; next time you open the page
the panel offers `Continue` for it. Three slots keep a timestamp, score and seed: `Save` overwrites a slot, `Load`
replaces the running island with it (the loaded game continues exactly as if you had never left). `Export file`
downloads the save as `cozy-hexlers-<seed>.json`, `Import file` reads one back; a damaged or foreign file is refused
with a message and your game keeps running. If the browser blocks storage (it can on `file://`), the bar says so and
Export / Import still work. The best score of each seed is shown next to the seed and on the end screen. Saves are
version 1; files of another version are refused.

## Assets

The Kenney zips live unpacked in `assets-raw/` (not committed). `src/assets/catalog.ts` maps game concepts to models;
`make assets` copies only the used models into `src/assets/models/`. If a model is missing, a coloured placeholder shape
is shown.
