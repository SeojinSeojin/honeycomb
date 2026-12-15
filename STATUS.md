# Status — Honeycomb

**State: VERIFIED** (automated gate). Human playtesting not done.

| Gate item | Result | Evidence |
|---|---|---|
| `npm ci` / lockfile | PASS | `package-lock.json` |
| `npm test` | PASS: 13 tests (+1 opt-in report) | Hex neighbours and columns, connected triples, recipe matching, priority and no token used twice, gravity, a full column refusing drops, cascade ×4 scoring, termination to a stable board, supply end, hive-full end, determinism, search beats random by more than 25% |
| `npm run build` | PASS | `dist/` |
| `npm run smoke` | PASS on desktop (mouse + keyboard) and 390×844 touch (tap-to-aim, tap-to-drop) | `docs/screenshots/` |
| Scoring + loss run | 30 careful drops with real input, then careless drops until the hive is full (about 90 drops); the result card matches | `*-04b-wax.png`, `*-05-result.png` |
| Retry / restart | "Same pollen" restarts seed 2024; restart button | smoke |
| Errors | none | smoke report |

Known issues / unverified:
- v2 after playtest: endless pollen with rising wax; the day ends only when the hive is full. Real-player difficulty is unverified.
- The recipe cycle (which colour pairs with which) must be learned. The recipe panel is always visible, but this is unverified with players.
- Only Chromium emulation was tested.
