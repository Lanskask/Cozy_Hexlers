# Scripts

Python scripts for building assets and checking the built game. Setup once with `make scripts-setup` (creates
`scripts/.venv` with Python `playwright` and `pytest`; it drives the installed Google Chrome, no browser download). For
Firefox run once `scripts/.venv/bin/playwright install firefox` (about 110 MB into the playwright cache, not global),
then `make verify-firefox`; any script also takes `--browser firefox` (or `BROWSER=firefox`). Run scripts through `make`
(it sets `PYTHONPATH=scripts` so `stages/` can import `common`).

## Scripts

| Script                                  | What it does                                                                                                                                          | How to run                                                                             | Reusable across stages                        |
| --------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------- | --------------------------------------------- |
| `verify_build.py`                       | Opens `dist/index.html` over `file://`, fails on console errors or missing world                                                                      | `make verify` (first step)                                                             | yes: nothing specific                         |
| `screenshot.py`                         | Screenshot of the built game (default `dist-screenshot.png`)                                                                                          | `make screenshot`                                                                      | yes: nothing specific                         |
| `copy_assets.py`                        | Copies models listed in `src/assets/catalog.ts` from `assets-raw/` via gltf-transform                                                                 | `make assets`                                                                          | yes: driven by catalog                        |
| `inspect_glb.py`                        | Prints bounding box and animations of GLB files                                                                                                       | `scripts/.venv/bin/python scripts/inspect_glb.py f.glb`                                | yes: any model                                |
| `stages/iteration_5_full_chain.py`      | Builds roads and the full chain, asserts planks > 26 and bread > 0, takes 3 shots                                                                     | `make verify` (second step)                                                            | no: iteration-5 numbers and UI names          |
| `stages/iteration_6_watchtower.py`      | Builds a road and a watchtower on the territory edge, asserts the owned hex count grows, 2 shots                                                      | `make verify` (third step)                                                             | no: iteration-6 numbers and HUD text          |
| `stages/iteration_7_scoring.py`         | Builds the chain, asserts score > 0 and goals moving, hover preview, end screen once, new seed reset                                                  | `make verify` (fourth step)                                                            | no: iteration-7 HUD, goals, end screen        |
| `stages/iteration_8_comedy.py`          | Bubbles appear, carriers nap (Zzz), info panel opens, credits open, seed bar works over the end screen                                                | `make verify` (fifth step)                                                             | no: iteration-8 DOM and HUD                   |
| `stages/iteration_8_soak.py`            | 10 simulated minutes: DOM nodes and bubbles stay bounded; demolish and new seed leave no bubble; jump shot                                            | `make soak`                                                                            | no: iteration-8 DOM                           |
| `stages/iteration_9_saves.py`           | Chain, slot save, autosave, reopen with Continue (persistent profile), export/import, garbage refused, no storage                                     | `make verify` (sixth step)                                                             | no: iteration-9 DOM and storage keys          |
| `stages/iteration_9_verifier.py`        | Loads a save while the end screen is open: the screen and Keep building follow the loaded world                                                       | `make verify` (seventh step)                                                           | no: iteration-9 DOM                           |
| `stages/iteration_7_goals_reachable.py` | Bot plays 8 seeds with `world.tick` (two layouts each); reports when each goal is done; fails if a goal is not finished or the hex goal is impossible | `make goals-reachable` (`make goals-excellent`: `--excellent`, 3 stars on hills and b) | no: iteration-7 goals and balance             |
| `stages/size_study.py`                  | Renders the throwaway `dist-study/study.html`: human, building and footprint scale pictures into `docs/size-study/`                                   | `make size-study`                                                                      | no: one-off size study (`docs/SIZE_STUDY.md`) |
| `common/chain.py`                       | `BUILD_CHAIN_JS`: builds quarry, woodcutter, sawmill, mill and bakery with roads via `window.world`                                                   | imported by stage scripts                                                              | yes: nothing stage-specific                   |
| `tests/test_common.py`                  | Tests for `common/` (root path, `run`, `report`, a console error makes the run fail)                                                                  | `make scripts-test`                                                                    | yes: tests the shared code                    |

For a new iteration copy `stages/iteration_5_full_chain.py` to `stages/iteration_N_*.py`, change the assertions, and
point `make verify` at it.

## The `common` package

- `ROOT`, `DIST_HTML`: project root and `dist/index.html` as `Path`.
- `run(*cmd)`: run a command (for example `bunx ...`) in the project root, raise on failure.
- `open_game(wait_ms=3000, width=1000, height=700, url=None, profile=None, browser=None)`: context manager yielding
  `(page, problems)`; loads `dist/index.html` over `file://` in headless Chrome (or Firefox: `browser="firefox"`,
  default from `--browser` on the command line) and collects console errors, warnings and page errors into `problems`.
  With `profile=<dir>` the browser keeps its profile, so `localStorage` survives the next call with the same directory.
- `world(page, expr)`: evaluate a JS expression such as `window.world.stock` and return Python data.
- `shot(page, name)`: screenshot into the project root.
- `finish_goals(page)`: force the end screen (only the points goal left, target reached) on a fresh island.
- `report(problems, ok_message)`: print problems and exit 1, or print `OK: ...`.

## Firefox check (`make verify-firefox`)

Runs `verify_build.py` and the stage scripts of iterations 5-9 with `--browser firefox` (Playwright Firefox 159,
headless, macOS, `dist/index.html` over `file://`). Reusable across stages: yes (the flag works on every script using
`open_game`). Result of the last run: all pass with no console errors. Checked: WebGL2 context is created (software or
Apple M1, no flags needed), embedded GLB models render (HQ, trees, mountains in a screenshot), `localStorage` works on
`file://` (slots, autosave, Continue after reopen in a persistent profile), the Blob download of Export and the file
input of Import work, a garbage file is refused, the no-storage message shows. Not tested: a headed Firefox, Firefox on
Windows/Linux, a user profile with cookies blocked (simulated only by the throwing-`localStorage` stub), and Firefox ESR
or older versions.
