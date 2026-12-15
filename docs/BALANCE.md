# Balance notes

Bots are in `src/game/bots.ts`:
- **random**: random legal column.
- **greedy**: best immediate points plus a board-shape term.
- **search**: exhaustive search over the visible queue (current + next two pollen). It is the only bot that deliberately builds cascades.

## Iterations (seeds 101–115 or 101–110, 60 pollen)
| Variant | random | greedy | search / lookahead | Notes |
|---|---|---|---|---|
| v0: any connected triple, 3 recipes, wave × n | 536 | 572 | 580 | Clears happen almost every drop and skill barely matters. |
| v0b: straight lines only / 2 recipes | 352–514 | 410–562 | 422–600 | Still a small gap. |
| **v1 (current): any connected triple, 3 recipes, wave × n²** | **549** | **573** | **861** | Planning cascades pays off: about +57% over random. |

**v1 had no way to lose (playtest feedback):** with 60 pollen the hive never filled in these runs. The "hive full" end condition exists and is unit-tested, but the real limit is the pollen supply (60 drops, about 3 minutes). Planned play makes about 19 recipes, close to the 20-recipe ceiling (60 ÷ 3), so score differences come from cascades and multi-jar waves.

**Limitations:** the bots are not people. Whether players discover cascades on their own, without the help card, is unverified.

## v2: endless day with wax (current, after playtest feedback)
Pollen is endless and the day ends only when the hive is full. Wax lumps arrive at 8% of drops, rising by 0.6% per drop to a 40% cap. Wax matches nothing.

| Wax melts next to… | random drops / score | search drops / score |
|---|---|---|
| any recipe | survives 600+ / 7271 | 600+ / 10145 (no failure) |
| cascades or double brews only, slow ramp | 144 / 1315 | 233 / 2964 |
| **cascades or double brews only, fast ramp (current)** | **106 / 961** | **144 / 1741** |

Random play fills the hive after about 100 drops, roughly 3 minutes of real play. Planned play lasts about 40% longer and scores about 80% more. `tests/rules.test.ts` asserts that search scores more than 1.4× random.
