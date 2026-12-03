# Cozy Hexlers

A cozy, comic, real-time economy strategy on a small hex island (browser, single player). Assets by Kenney (kenney.nl),
CC0. The full brief is in `docs/INIT_INSTRUCTION.md`; the current state is iteration 0 (scaffold and a test scene).

## Use

Run `make` to list the commands. The usual ones:

- `make setup` installs dependencies (needs [Bun](https://bun.sh)).
- `make dev` starts the dev server with hot reload.
- `make build` writes `dist/index.html`, a single file you can open by double-clicking it (no server, no internet).
- `make verify` opens that file over `file://` in headless Chrome and fails on console errors.
- `make test` runs the unit tests, `make lint` type-checks.

## Assets

The Kenney zips live unpacked in `assets-raw/` (not committed). `src/assets/catalog.ts` maps game concepts to models;
`make assets` copies only the used models into `src/assets/models/`. If a model is missing, a coloured placeholder shape
is shown.
