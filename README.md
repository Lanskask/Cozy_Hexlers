# Cozy Hexlers

A cozy, comic, real-time economy strategy on a small hex island (browser, single player). Assets by Kenney (kenney.nl),
CC0. The full brief is in `docs/INIT_INSTRUCTION.md`; the step-by-step plan and current state are in `docs/PLAN.md`.

## Use

Run `make` to list the commands. The usual ones:

- `make setup` installs dependencies (needs [Bun](https://bun.sh)).
- `make dev` starts the dev server with hot reload.
- `make build` writes `dist/index.html`, a single file you can open by double-clicking it (no server, no internet).
- `make verify` opens that file over `file://` in headless Chrome and fails on console errors.
- `make test` runs the unit tests, `make lint` type-checks.

## Playing

Type a seed to get a different island. WASD or right-drag moves, the wheel zooms, Q/E rotate. Use the bar at the bottom:
pick a building (costs are shown, but nothing is spent yet) and click a free meadow hex inside the gold border; green
means it fits, red means it does not. Woodcutters need forest and quarries need rocks within 2 hexes. `R` is the road
tool (click a free meadow hex next to the headquarters or another road to build, click a road to remove), `X` is
demolish. Right-click or `Esc` puts the tool away.

## Assets

The Kenney zips live unpacked in `assets-raw/` (not committed). `src/assets/catalog.ts` maps game concepts to models;
`make assets` copies only the used models into `src/assets/models/`. If a model is missing, a coloured placeholder shape
is shown.
