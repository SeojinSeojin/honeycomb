# Skills used

All skills were copied unmodified from upstream into the batch-level project folder `~/game-batch/.claude/skills/` (project-local, not global) and pinned to the upstream commit cloned on 2026-12-16. No third-party install scripts or hooks were run.

| Skill | Source (commit) | Used for | Evidence |
|---|---|---|---|
| `puzzle` | gamedev-skills/awesome-gamedev-agent-skills (b673603) | Pattern 1 'resolve to stability': loop find-wave → clear → gravity until nothing matches, with a deterministic priority order. The pure `drop() → DropEvent[]` is animated by the view, and input is locked during cascades. | `src/game/rules.ts`, `tests/rules.test.ts` |
| `procedural-gen` | same | The day's pollen sequence is generated up front from the seed with an anti-streak weight, which keeps lookahead from consuming RNG state and makes the visible preview exact. | `Game` constructor |
| `game-feel` | same | Squash on landing, a glow pulse on matching pollen, honey arcing into a jar that fills, toasts and louder chimes for cascades, and a bee carrying the next pollen over the aimed column. | `src/main.ts` `play()` |
| `web-game-playtest` | same | The before → input → after route with real pointer/touch input, captures, and console/page/request error capture. Our `scripts/smoke.mjs` is a project-specific adaptation of its runner workflow (the bundled `playtest.mjs` was reviewed; we use the same Playwright approach with a game hook). | `scripts/play.mjs`, `artifacts/smoke-report.json`, `docs/screenshots/` |
| `test-playable-web-games` | MengTo/Skills (f83641b) | Fixed seed 2024 and a read-only `?test` hook with `suggest()` and `columnToScreen()`. The route plays all 60 drops with real input and checks for a cascade, the result card, best score, retry, the full-column refusal and restart. | `scripts/play.mjs` |
| `build-mobile-threejs-games` | MengTo/Skills (f83641b) | Touch uses tap-to-aim then tap-to-drop to avoid accidental drops. The Next/Recipes panel moves under the hive on narrow screens. | `docs/screenshots/mobile-*.png` |
| `build-game-audio-feedback` | MengTo/Skills (f83641b) | A distinct cue per event (select, drop, land, recipe, cascade, honey splash, invalid column, end of day). Audio unlocks on first gesture; persistent mute. | `src/engine/audio.ts` |
| `threejs-qa-release` | majidmanzarpour/threejs-game-skills (def2d5b) | Release pass: relative base path, debug hook gated behind `?test`, production preview tested on two viewports. The canvas-inspector script was not run (our smoke screenshots cover non-blank rendering). | `vite.config.ts`, `src/engine/loop.ts` |
| `balance-check` | Donchitos/Claude-Code-Game-Studios (abc0de7) | Random vs greedy vs search bots showed v0 had no skill gap. That led to cascade-squared scoring. | `docs/BALANCE.md`, `tests/variants.test.ts` |

Reviewed but not used: openai/skills (deprecated repo, no `develop-web-game` skill), xikhar/papercraft (paper style didn't fit), threejs-game-director's scaffold script (we used our own smaller starter).
