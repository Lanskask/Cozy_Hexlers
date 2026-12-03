# Decisions

| Decision                                                                         | Reason                                                                                              |
| -------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------- |
| One-hex buildings come from Hexagon Kit, not Fantasy Town Kit                    | Fantasy Town Kit is modular walls and roofs (no ready buildings); Hexagon Kit has one-hex buildings |
| Sawmill uses `dirt-lumber`, bakery uses `building-house`, quarry `building-mine` | Closest available models; swap in `src/assets/catalog.ts`                                           |
| Castle Kit is not used yet                                                       | HQ and watchtower exist in Hexagon Kit at the right scale; flags can come in a later iteration      |
| Models are copied by `scripts/copy_assets.py` with `gltf-transform cp`           | Kenney GLBs reference an external `colormap.png`; embedding it is required for the file:// build    |
| Single-file build via `vite-plugin-singlefile`                                   | Requirement: `dist/index.html` works by double-click (file://)                                      |
| Headless check uses Python `playwright` with the installed Google Chrome         | Avoids downloading a browser; `playwright-core` (Node) was removed, nothing used it                 |
| Hex tile width is 1.0, pointy-top; row spacing is sqrt(3)/2                      | Measured from Kenney tiles with `scripts/inspect_glb.py`                                            |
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
- `window.world` is exposed so `scripts/stages/iteration_5_full_chain.py` can check that clicks really built roads.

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

## Iteration 4: wood economy

- **Entrance rule.** A building's entrance is the first neighbour that is a road or the HQ (it is then connected). It
  keeps that entrance while it stays valid. With no road yet it points at a free meadow neighbour, where a road can
  still be laid; with none free it is -1 and the building stays unconnected. Every road or building change re-aims all
  entrances (`World.reaim`), which fixes both known issues (a later road next door; a later building on the entrance
  hex). Reason: simplest rule that is always consistent with the current map.
- **Carriers go to the building's door, then step into the building.** The door is the entrance hex (a road or the HQ).
  A building whose door is not reachable from the HQ is never given a job, so it gets nothing.
- **Jobs.** An outbox item goes to the nearest connected building that still wants it (road distance), else to the HQ.
  The HQ stock feeds sites and inputs. Stock is taken when a job is made and given back if the job is cancelled. The
  nearest idle carrier takes the oldest job. Idle carriers stay where they finished and are drawn there, unless they are
  in the HQ. Reason: no walking home keeps the code short; revisit if it looks odd when playing.
- **Demand is generic.** `BUILDINGS[type].work` = `{ in?, out, secs, tree? }`; a building wants twice its inputs as
  buffer, a site wants its cost. A food-consuming building later is one more `in` entry.
- **Placing never fails for lack of stock.** The site waits until carriers bring the items (Settlers II behaviour).
- **Refund** is half the cost rounded down (a 2-plank woodcutter gives 1). For a site it is half of what had arrived.
  Jobs that involve the building are cancelled and their items returned.
- **Trees:** 5 per forest hex (`FOREST_TREES`); each chop takes one in radius 2. The Kenney forest tile has its trees
  baked in, so the hex turns into a meadow tile when the last tree is gone (no per-tree shrinking).
- **Workers** are unlimited and walk from the HQ once the building is finished; the building starts to work when the
  worker arrives. The worker then stands next to the building.
- **A building under construction grows** (scale 0.25 to 1 on the Y axis) instead of a separate site model.
- **Removing a road stops carriers whose way runs over it** (added after iteration 4): with a job they give it up (the
  item goes back) and walk home; idle ones just stop and are sent to the HQ if stranded. Workers are not affected.
- **The old "carrier inspects a new road" demo was removed** (its test replaced): carriers now have real jobs.
- **`scripts/stages/iteration_5_full_chain.py` builds a chain through `window.world`** (roads by breadth-first search to
  a woodcutter spot) and waits at x3 speed for the plank stock to rise above 26.
- **Demolishing a site refunds floor(half) per item that had arrived** (a sawmill site with 1 plank gives 0): accepted,
  it is the same rounding as a finished building.

## Iteration 5: stone and bread

- **Fields are sim state** (`World.fields`, hex key to `{ mill, grown }`), not map terrain: the tile stays meadow. They
  are refused for buildings, roads and entrances (`freeMeadow`). Demolishing the mill removes its fields. Reason: the
  mill owns them and they must vanish with it.
- **Mill rule.** A mill can be placed if at least one free meadow neighbour exists besides its entrance hex (the
  entrance is never sown, so a road can still be laid there). It sows one field every 10 s (`FIELD_SOW_SECS`) and a
  field is ripe 20 s after sowing or harvest (`FIELD_GROW_SECS`); a ripe field is harvested into the mill's outbox as
  grain. Reason: more free meadow gives more fields, and the numbers sit in `balance.ts`.
- **Grain takes the generic route**: outbox, then nearest other building that wants it, else the HQ, which feeds the
  mill's inbox. A round trip to the HQ is silly but needs no special case (the dispatcher never sends an item to its own
  source). Same for flour and bread.
- **Quarry rocks are endless** (no depletion), 8 s per stone. Grain and flour both show the sack model.
- **Verify script** builds the chain with its own road search and keeps the mill's neighbours free of roads; it runs up
  to 150 s of wall time at x3 and asserts planks and bread in the HQ.
- **Scripts are Python with a shared `scripts/common` package** (user requirement: one Python script per script used).
  Python `playwright` in `scripts/.venv` (gitignored, `make scripts-setup`) drives the installed Chrome: no global
  install and no Node runner. Generic scripts live at the top of `scripts/`, per-iteration checks in `scripts/stages/`.

## Iteration 6: watchtower and territory

- **Territory is derived, not stored.** `World.owned` is the HQ disc (radius 3) plus a radius-2 disc around every
  watchtower whose state is not `site` or `building`; it is cached and rebuilt when a tower finishes or is demolished
  (`territoryRev` tells the renderer to redraw the border). Reason: nothing to keep in sync with the buildings. The
  roads rule "within radius of the HQ" and the placement rule now both read `World.owns`. `World.territoryCount()` is
  there for the "Own 60 hexes" goal in iteration 7.
- **A watchtower must be placed inside the current territory** (same rule as any building), so towers chain outwards.
- **Demolishing a tower shrinks the territory; what stands outside stays** (roads, buildings, fields keep working) but
  nothing new can be added there. Reason: simplest rule; destroying player work on a click would feel bad. A second
  tower built from the first keeps its own disc after the first is demolished (union of discs, no dependency graph).
- **The tower model stays `building-tower` from the Hexagon Kit**, not the Castle Kit: it already exists at the right
  scale (see the Castle Kit decision above). Placeholder fallback is unchanged.
- **The stage script tries a few seeds** until a tower fits on the edge of the territory: on the default island
  mountains block the way east, so the tower would only add 3 hexes.
- **`territoryCount()` counts land hexes only** (tiles that exist and are not water); `owned`, `owns` and the border
  still cover the whole discs. Reason: a tower on the shore would otherwise add sea hexes to the "Own N hexes" goal.

## Iteration 7: scoring and goals

- **Adjacency points live on the building** (`Building.points`, recalculated every tick by `refreshScore`): woodcutter 2
  per forest hex in range, quarry 2 per rock hex, mill 3 per field it planted, bakery 10 per mill next to it. The score
  is the banked production points plus the sum of these. Reason: "recalculated as the map changes" and the numbers sit
  in `balance.ts` (`POINTS`). Demolishing a building takes its points away, so placing and demolishing cannot be farmed.
- **A felled forest hex still counts** (the woodcutter looks at `World.trees` keys, i.e. every hex that was forest).
  Reason: otherwise the score would fall while the woodcutter works, which is not cozy.
- **The bakery bonus belongs to the bakery** and counts per adjacent mill, whichever was built first. The preview of a
  mill therefore includes the bonus of bakeries already next to it. Test: preview equals the score gained by placing.
- **Production points are paid per item delivered from a building** (log 1, plank 2, stone 2, grain 1, flour 2, bread 5;
  `DELIVERY_POINTS`), not for stock leaving the HQ. Reason: paying HQ-to-site shipments would reward building, not
  producing.
- **Pop-ups and the preview are DOM** (`ui/popups.ts`, CSS animation, `scene.project` gives the screen position). The
  sim only records `World.gains` (hex and points), read by index like `cleared`. Reason: simplest, and no sprites
  needed.
- **Goals are one fixed list for every map** (`content/goals.ts`: 30 bread, 60 hexes, 500 points, every quarry
  connected, a watchtower); the brief asks for 3-5. A finished goal stays finished (latched in `World.done`), because
  the owned hex count can shrink when a tower is demolished. "Connect every quarry" needs at least one quarry.
  `World.goals` is a field so tests can use a short list.
- **End state is `playing -> end -> sandbox`** (`World.endState`): `end` is set once when the last goal is done, with
  the stars frozen at that score; "Keep building" sets `sandbox`, which never goes back. A new seed makes a new `World`,
  so score, goals and end state reset. Stars: 1 for finishing, 2 at 800, 3 at 1200 points (`POINTS.stars`).
- **All numbers are first guesses.** Goal targets, points and star thresholds are tuned by playing, aiming at 15-20
  minutes per map; the stage script only shows the chain earning about 60 points in the first minute at x3 speed, which
  is not a measurement of a full map.
- **`BUILD_CHAIN_JS` moved to `scripts/common/chain.py`** so the iteration 5 and 7 stage scripts share it.

## Iteration 8: comedy and polish

- **Bubbles are keyed by settler in `World.bubbles`** (`c<id>` carrier, `b<hexKey>` building), so "at most one per
  settler" holds by construction; a forced second bark does not replace a visible one. Reason: simplest structure that
  the brief's rule needs.
- **Barks have their own rng** (`makeRng(seed + ':barks')`) and only read the economy, so the economy is identical with
  `World.barks` on or off (test). Scheduling lives in `sim/world.ts`, texts in `content/barks.ts`, DOM bubbles in
  `ui/bubbles.ts`. Interval is 20-40 s (`BARK_MIN`, `BARK_MAX`), a bubble stays 4 s and fades in the last 0.6 s.
- **A worker's bark belongs to its building**, not to the worker object (the worker stands next to it). The watchtower
  has no worker, so a finished tower speaks itself (its 6 barks would otherwise never be used).
- **Missing input**: a blocked building shows a small "no logs" tag while it lacks an input, and half of its barks are
  about it. Derived from the state (`missingInput`), nothing stored.
- **Naps only happen away from the HQ.** A carrier waiting inside the HQ is not drawn, so a nap there would be
  invisible. It sits down after 12 s idle (`NAP_AFTER`) and wakes the moment it gets a job.
- **Comic poses use the clips the Mini Characters already have** (`sit`, `jump`, `attack-melee-right` for the fist,
  `idle`, `walk`); `spawn(...).userData.play(name)` switches them. No new transforms were needed. The jump lasts 2 s
  after a goal is done (`World.cheerUntil`).
- **Info panel**: left-click with no tool selects a hex; data comes from `sim/info.ts` (`describeHex`, testable without
  DOM). Picking a tool clears the selection. Keys `1`-`6` pick buildings (keyboard hints on the buttons).
- **End screen no longer blocks the page**: the overlay ignores the pointer (only its card takes clicks) and the seed
  bar and top bar sit above it, so "New island" works without clicking "Keep building" first.
- **Credits** list the kits the catalog uses (a test compares them with `catalog.ts`); the Castle and Fantasy Town kits
  are not used and not listed.
- **One panel style** (warm paper, soft edge, round corners) shared by seed bar, HUD, build menu, goals and info panel
  through CSS variables in `index.html`.

## Iteration 9: saves

- **Autosave runs on wall-clock time, every 60 s (`AUTOSAVE_SECS`), plus once on `pagehide`.** Sim time would save
  rarely at pause and often at x3; the goal is "closing the tab loses little", which is wall-clock. Reason: simplest
  rule that meets the brief. An untouched island (no roads, no buildings) is not autosaved.
- **A save stores state, not the map.** Loading rebuilds the island from the seed with `generateMap` and puts roads,
  buildings, carriers with their jobs and items in transit, workers, fields, trees left, stock, score parts, goals done,
  end state, time and both comedy timers on it. Felled forest hexes come back as meadow from the tree counts. Reason:
  the map is a pure function of the seed (brief), so the file stays about 3 KB.
- **Determinism is a tested property**: 300 s continuous equals 150 s, save, load, 150 s, state for state (test in
  `tests/save.test.ts`, also mid-construction and mid-delivery). That needed the bark generator's state in the file
  (`Rng.state`, one 32-bit number) and every timer, `cheered` and `nextBark` included. Maps and Sets are saved as arrays
  of entries because the sim iterates them in insertion order. Not saved on purpose: `gains` (pop-ups), `cleared`
  (renderer cursor), caches and `territoryRev`; none feeds back into the sim. The goal list itself is content, only the
  ids done are saved.
- **Import is validated at the trust boundary** (`parseSave`): size cap 1 MB, `JSON.parse` with a reviver that refuses
  `__proto__`, `constructor` and `prototype` anywhere, exact version match (older and newer are refused with the
  versions in the message, no migration: there is only version 1), every number range-checked (whole, non-negative, at
  most 1e9; only `timer` and `sow` may be negative, as in real play), every hex must exist on the rebuilt map, array
  length caps, only known item and building names. Only whitelisted fields are copied, so nothing from the file reaches
  the World as an object.
- **Consistency checks beat trust**: a well-formed but forged file could still crash the sim (a claimed outbox item no
  job points at). So `checkJobs` verifies that `incoming` equals the jobs heading for a building and `claimed` equals
  the unpicked jobs leaving it, and a 50-tick trial run on a throwaway copy must not throw. A rejected import never
  touches the running game: the new World is built first and swapped in only on success.
- **Storage is guarded, never assumed.** `sim/saveStore.ts` takes a two-method storage (or `null`) and treats every
  failure as "unavailable"; the panel then says so in red and offers Export / Import. Best scores are kept as entries,
  not an object, so a seed named `__proto__` is harmless. Best score per seed is recorded every 200 ms tick when higher
  and shown next to the seed and on the end screen (also without storage, for the session).
- **Continue**: if an autosave exists at start, the panel opens with it highlighted. Autosave is paused until the player
  answers (Continue, any load, or closing the panel), otherwise the fresh island would overwrite the old save after 60
  s. Slot and autosave texts put seeds into HTML only through an escape function (a seed is free text, also in a file).
- **Scripts**: `open_game(profile=...)` uses a persistent Chrome profile, because a normal headless launch forgets
  `localStorage`. With a profile directory `localStorage` on `file://` does persist between two browser runs (checked by
  `scripts/stages/iteration_9_saves.py` and a pytest); a real browser may still block it, hence Export / Import.

## Size study (branch `feature/size-study`)

- **Study renders from a separate throwaway entry, not from the game.** `study.html` + `src/study/study.ts`, built by
  `vite.study.config.ts` into `dist-study/` (git-ignored) with `make size-study`. Reason: the game does not expose its
  Three.js scene, and a `?study=1` flag or a scene debug hook inside `src/main.ts` would put test code into the shipped
  build; the separate entry reuses `spawn`, `buildMapView` and `generateMap` unchanged, so `bun run build` and
  `make verify` are unaffected (my requirement: do not change shipped behaviour).
- **Labels and the contact sheet are HTML overlays**, screenshotted in Chrome, so no Pillow dependency is added (YAGNI).
- **Screenshots are committed** in `docs/size-study/` because the study's deliverable is the pictures.

## Final polish (branch `feature/final-polish`)

- **Goal tuning, first pass: NEEDS HUMAN PLAYTESTING.** Every number below was tuned against the crude bot of
  `make goals-reachable`, not against a person. Before: "Own 60 hexes" was done on 2 of 8 seeds, bread and points in 5-7
  min, 800 / 1200 stars out of reach. After (bot, 8 seeds): all five goals done on all 8 seeds, in 8-18 min on seven and
  30 min on seed c (the bot's mill is boxed in unless it skips the opening tower); one chain scores 1030-1240 at the
  end.
- **"Own N hexes" is computed per map**: `goalsFor(land)` in `content/goals.ts` sets N to `HEX_GOAL_SHARE` (45%) of the
  island's land hexes (40-47 on the 8 seeds). Reason: a fixed 60 was impossible for the bot on small islands (it owned
  42-75 of 88-105 land hexes, because roads and towers need meadow and the bot never fells forest); a share follows the
  island. `World.goals` is filled from it in the constructor. The goal is now met within 2 min: the pacing comes from
  bread and points.
- **Bread 90, points 1000.** One bakery makes a loaf every 8 s, so 90 bread is 12 min at best plus the build-up: the bot
  finishes in about 13 min. Stars: 1300 (2) and 1800 (3) at the end. One plain chain earns 1030-1240 (1 star); a second
  chain raised it to 1300-1650 on 4 seeds (2 stars on one). 3 stars is not shown by the bot, a guess.
- **The bot got two layouts per seed** (opening tower or not) and `common/chain.py` places buildings anywhere in the
  territory, not only within 3 hexes of the HQ. Limits: it never fells forest to open land, extra chains rarely find a
  spot for their mill, and it does not search layouts beyond the two.
- **The long determinism test sets the points goal's own target** instead of a literal 400, and has a 30 s timeout (5 s
  default was borderline in a parallel run).

## Firefox and 3 stars (branch `feature/firefox-stars`)

- **Firefox needed no code fix.** `make verify-firefox` (Playwright Firefox 159, headless, macOS) passes the whole chain
  on `file://`: WebGL2, embedded GLB models, `localStorage` (persists in a persistent profile; the stubbed-away storage
  path shows the visible message), Blob export and file import. Reason for a flag, not a copy of the scripts: one
  `--browser` option in `open_game` keeps every stage script reusable. Not tested: headed Firefox, other OS, user
  profiles that block storage (only simulated).
- **Star thresholds stay 1300 / 1800 (measured, not guessed).** Score at the end is mostly production points, and stone
  delivered to the HQ is 2 points per 8 s per quarry, so a layout with many quarries beats the plain chain (1030-1240)
  by a lot. `make goals-excellent` (the bot plus quarries and woodcutters on the richest hexes) reaches 3 stars on hills
  (2868, 15.8 min) and b (2647, 15.8 min); 2 stars on a, d, f (1450-1650). Limits: seeds e (30.6 min) and c, meadow (a
  quarry boxes the mill in, bread never finishes) are not 3-star within 20 min with this bot. Adjacency points stay
  under 100 per game: the cheap lever is quarries, not adjacency. NEEDS HUMAN PLAYTESTING: stone spam may be a cheap
  exploit (stone has no other use late); if a human finds it dull, lower `DELIVERY_POINTS.stone` and raise the stars.
