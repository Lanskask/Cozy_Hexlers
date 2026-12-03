# Size study: buildings, humans and footprints

Question: what does point 1 of `WHAT_I_WANT.md` (more space between buildings, smaller humans and non-HQ buildings, HQ
as a big castle, three size classes) look like, and what would it cost? Pictures: `docs/size-study/` (start with
`00_contact_sheet.png`). Regenerate with `make size-study`. The pictures show the real GLB models at other scales; there
is no simulation behind them, and nothing in the game was changed.

## What the note asks

| #   | Wish                                                                                                                                                                                                                             |
| --- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1a  | More distance between buildings; humans and non-HQ buildings smaller than today                                                                                                                                                  |
| 1b  | HQ is a big castle spanning several hexes (like Settlers 2 Anniversary)                                                                                                                                                          |
| 1c  | Three classes with different space: small (woodcutter, forester, fisher, hunter, spring, mine, barracks, tower), medium (sawmill, smithy, metalworks, smelter, bakery, mill, ...), big (HQ, castle, farm, pig farm, donkey farm) |
| 1d  | Space between buildings, roads and flags; nothing is placed on a road and vice versa                                                                                                                                             |
| 1e  | A finer grid: one current hex = 7 lesser hexes; human = 1; small = 1 + flag; medium = 4-5 + flag; big = 7 + flag                                                                                                                 |
| 1f  | Measure sizes in the Settlers 2 screenshots (`Wandlers/sources/screenshots`)                                                                                                                                                     |

Points 2-7 (road look, shaders, grain farm as a big building, resource counters, worker animations, `dist-` folder) are
out of this study. Point 4 (farm = big) depends on the footprint model chosen here.

## How it maps onto the code today

- Footprint is exactly 1 hex for every building (`World.canPlace`, `buildings` is keyed by hex). The HQ is one hex too.
- Hex width is 1.0, pointy-top (`src/sim/hex.ts`). Buildings are Kenney "tile with a building on it" models at scale 1.0
  (`src/assets/catalog.ts`); carrier and worker use scale 0.7 (a person is about 0.7 tall on a 1.0 wide hex).
- A building model brings its own hex plate, so scaling a model scales its plate too (visible in `B*` pictures).
- Territory is radius 3 around the HQ (`TERRITORY_RADIUS`); a road is one hex of meadow, the door of a building is one
  neighbour hex (`entrance`), a mill plants fields on its free neighbours, scoring counts neighbours and radius-2
  terrain, saves store buildings and roads by hex key.

## Findings from the pictures

- Humans: 0.5x still reads as a person next to a woodcutter; 0.35x is a dot at the default zoom (`A`).
- Small buildings stay readable down to about 0.6x; 0.45x loses detail (`B1`). Medium at 0.8x is fine (`B2`).
- HQ at 2.6x covers a 7-hex flower, at 1.7x about a 3-hex triangle (`B3`, `C2`). The castle model is a one-hex tile, so
  it is just bigger, not more detailed. Only one castle model exists in the kit.
- The user's "1 hex = 7 lesser hexes" idea (`C3`) is the same relative sizes: a lesser hex is 1/sqrt(7) = 0.38 wide, so
  a human at 0.35x, a small building at 0.38x, a medium at about 0.8x and the HQ at 1.0x. Seen from the player it is
  equal to option 2 below; the only real difference is whether the logic grid is fine or coarse.

## Options

| Option                                              | Footprints                               | Cost                                                                                        |
| --------------------------------------------------- | ---------------------------------------- | ------------------------------------------------------------------------------------------- |
| 1. Keep grid, big buildings take more hexes         | small 1, medium 1 or 2, big 3 or 7 hexes | Smallest change: `canPlace`, entrance, roads, save and territory learn "building = hex set" |
| 2. Fine grid (aperture 7, 7 lesser hexes per hex)   | small 1+flag, medium 5+flag, big 7+flag  | Everything is rewritten: radius 3 becomes about 8, 7x the hexes for paths, roads and saves  |
| 3. Only shrink models (humans 0.5x, small 0.6x ...) | all stay 1 hex                           | Cheapest, gives visual air between buildings, but not "different space" and no big castle   |

Effects shared by the options:

- Territory radius 3: with option 1 keep it, but a 7-hex HQ eats 6 of the 37 owned hexes, so raise it to 4 or compare
  with the watchtower bonus. With option 2 radius is scaled by about 2.65.
- Roads: option 1 keeps roads at 1 hex, but they must not run through a footprint, and a flag hex per building is a new
  rule. Option 2 makes roads thin (1 lesser hex), which also answers point 2 of the note.
- Entrances and mills: the door becomes "any free hex next to the footprint"; the mill's field spots become the
  footprint's free ring (more fields for a bigger mill, a balance change).
- Scoring: `adjacency` counts neighbour hexes and terrain in radius 2, so it must count around the whole footprint;
  numbers change, and the goals and `make goals-reachable` need a re-check.
- Saves: footprint is derived from the building type and its anchor hex, so the file format needs no new fields if the
  anchor is the saved hex; a version bump is still wise because old saves would overlap.

## Recommendation

Option 1 in two steps: first the visuals (option 3 values: humans 0.5x, small 0.6x, medium 0.8x), then footprints for
the big class only (HQ 7 hexes, farm 3 hexes) with one flag hex rule. Reason: it delivers the castle and the air between
buildings (`D2_island_mock.png` against `D1_island_current.png`) without rewriting the grid. Go to option 2 only if you
want thin roads and many people per hex, since that is a different game scale.

## Not verified

- The Settlers 2 screenshots were not measured, nor was the original's real footprint rule (it uses small, medium, big
  sites on its own map grid); ask the agents in the `settlers2` folder before fixing numbers.
- The mock shows models only: no road or flag redraw, buildings at the same hexes, roads shortened beside the HQ.
- One seed (`meadow`), one camera angle; the medium footprint of 2 hexes and the 3-hex flower are guesses.
- Performance with 7x more hexes (option 2) was not measured.

## Open questions

1. Is "big = 7 old hexes" (the castle spans 7 hexes) or "big = 1 old hex = 7 lesser hexes" (humans shrink) what you
   mean? The pictures `C2` and `C3` show both.
2. Should the grid stay visible as 1-wide hexes, or may the player place on a finer grid?
3. How many hexes should a medium building take: 1 with a bigger model, 2, or 4-5 lesser hexes?
4. Where does the flag go: always the hex towards the HQ road, or chosen by the player?
5. Do you accept a new single castle model, or do you want Castle Kit pieces assembled into a bigger HQ?
