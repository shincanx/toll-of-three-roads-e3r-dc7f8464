# The Toll of Three Roads

[![make.fun](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)
[![rank](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/shincanx/toll-of-three-roads-e3r-dc7f8464/rank.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)
[![reward](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/shincanx/toll-of-three-roads-e3r-dc7f8464/reward.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)

An ASCII roguelike built for the make.fun bounty
[When the Mountain Calls: The ASCII Roguelike](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890).

Nine connected regions, one seeded quest (relic, curse or beast) with a clue
that is always true, and gear that gates danger. Every ordinary encounter
freezes time and prices four ways past in the open — **STRIKE** (pay HP),
**PAY WITH GEAR** (lose a named piece), **GAMBLE** (stated odds), or
**RETREAT** (pay HP and ground) — repriced by HP, weather, gear and terrain,
with every repricing reason printed on the option. Finish the quest and the
pass home has changed: flood, collapse and storm, journalled before/after.

## Play

Open `game/index.html` in a desktop browser (offline, no network), or serve
the folder: `python3 -m http.server` then visit `/game/`.
Move with WASD/arrows, `M` for the nine-region map, `1-4` to pay a toll,
`R` for a new seed. `?seed=<anything>` picks the mountain.

## Layout

- `game/js/rng.js` — deterministic seeded randomness
- `game/js/world.js` — nine regions, quest, clue, gear, changed pass
- `game/js/encounters.js` — the four priced options and their repricing
- `game/js/ui.js` — rendering (panel, map, encounter, journal, outcome)
- `game/js/main.js` — state and keyboard turns
- `main.ts` — hand-in: copies `game/` + `screenshots/`, writes `dossier.json`
- `tests/pricing.test.mjs` — proves no option dominates (15,840 situations)

Credits: original ASCII art and code, written for this entry — no external
assets, no libraries.
