# Honeycomb

<!-- play -->
**▶ Play in your browser: [https://seojinseojin.github.io/honeycomb/](https://seojinseojin.github.io/honeycomb/)** (desktop or phone)

<p>
  <img src="docs/screenshots/desktop-04-midday.png" alt="Desktop gameplay" width="620">
  <img src="docs/screenshots/mobile-03-building.png" alt="Phone gameplay" width="200">
</p>


A cozy drop puzzle in a hexagonal hive. Drop pollen into the comb's columns. When three touching pollen match a honey recipe, they turn into honey, the pollen above falls into the gaps, and new recipes made by falling pollen are cascades worth much more.

**Rule in one sentence:** drop pollen so that three touching ones make a recipe (two of one colour plus one partner colour), chain cascades, and keep the hive from filling up with wax.

## Rules
- **Board:** a radius-3 hexagon of 37 flat-top cells, in 7 vertical columns. Gravity pulls straight down each column.
- **Pollen:** three colours, each with its own symbol: Sun (☀ symbol, yellow), Rose (heart, pink), Sky (drop, blue). You see the current pollen and the next two.
- **Recipes:** Clover is 2 Sun + 1 Rose. Rosehip is 2 Rose + 1 Sky. Lavender is 2 Sky + 1 Sun. The three pollen must form a connected group: a line or a little triangle. Three of one colour never clears.
- **Resolution:** all matching triples are checked in a fixed order (bottom-most first, then left-most). Non-overlapping ones clear together as one wave, and each pollen can be used only once per wave. Then pollen falls and the check repeats until nothing matches.
- **Scoring:** a recipe is worth 30 × wave², so the first wave scores ×1, the first cascade ×4, the next ×9. Several jars in the same wave add a bonus.
- **Wax:** grey wax lumps (hexagon mark) arrive more and more often, starting at 8% and rising to 40% of drops. Wax never matches. It melts only next to a cascade (wave 2+) or a wave that brews two jars at once, for 10 × wave² points each.
- **End:** pollen never runs out. The day ends when the hive is full and nothing can be dropped. Best score is saved locally.

## Controls
- **Mouse:** click a column to drop.
- **Touch:** tap a column to aim, tap it again to drop.
- **Keyboard:** ←/→ (or A/D, or 1–7) to aim, then Space / Enter / ↓ to drop. R starts a new day.

## Run, build, test
```bash
npm ci
npm run dev       # http://127.0.0.1:5305
npm test
npm run build
npm run smoke     # serves dist on :4305, plays a full day in Chromium (desktop + phone touch)
VARIANTS=1 npx vitest run tests/variants.test.ts   # strategy comparison
```
`?seed=N` fixes the pollen order.

## Deploy
`dist/` is a relative-path static site. `.github/workflows/deploy.yml` deploys to GitHub Pages when you run it by hand, after Pages is enabled. Live at https://seojinseojin.github.io/honeycomb/.

## Credits
- Cute Bee model by Grab3D, CC0.
- The hive, pollen, jar and icons are procedural or drawn for this game.
- Sounds are synthesised; the audio engine is adapted from the author's Autumn Pantry.
- Font: Fredoka (OFL). Code: MIT.
