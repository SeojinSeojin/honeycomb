import '@fontsource/fredoka/400.css';
import '@fontsource/fredoka/600.css';
import './engine/styles.css';
import './game/game.css';
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { Stage } from './engine/stage';
import { Shell } from './engine/ui';
import { Tweens, ease } from './engine/tween';
import { Particles } from './engine/particles';
import { runLoop, exposeTestHook, urlSeed } from './engine/loop';
import { randomSeed } from './engine/rng';
import { audio } from './engine/audio';
import { modelInstance, assetUrl } from './engine/models';
import { CELLS, COLUMNS, RECIPES, Game, landingCell, type Color, type DropEvent } from './game/rules';
import { buildToken, pollenSvg, POLLEN } from './game/art';
import { searchColumn } from './game/bots';

const S = 0.62; // hex size (centre to corner)
const cellPos = (i: number) => { const c = CELLS[i]; return new THREE.Vector3(1.5 * S * c.q, -Math.sqrt(3) * S * (c.r + c.q / 2), 0); };
const colX = (col: number) => 1.5 * S * (col - 3);

// ------------------------------------------------------------------ shell
const shell = new Shell({ title: 'Honeycomb', ns: 'honeycomb' });
shell.stat('score', 'Score', 0);
shell.stat('pollen', 'Drops', 0);
shell.stat('best', 'Best', shell.store.get('best', 0));
const panel = document.createElement('div');
panel.className = 'panel';
panel.innerHTML = `
  <div class="box next"><div class="cap">Next</div><div class="q" id="queue"></div></div>
  <div class="box recipes"><div class="cap">Recipes</div>${RECIPES.map((r) => `<div class="rc" title="${r.name}: two ${POLLEN[r.pair].name} + one ${POLLEN[r.single].name}">${pollenSvg(r.pair, 22)}${pollenSvg(r.pair, 22)}<span>+</span>${pollenSvg(r.single, 22)}</div>`).join('')}<div class="note">any 3 touching</div><div class="rc wax">${pollenSvg(3 as Color, 20)}<span>melts in cascades</span></div></div>`;
shell.root.appendChild(panel);
const queueEl = panel.querySelector('#queue') as HTMLElement;
const popLayer = document.createElement('div');
popLayer.className = 'pops';
shell.root.appendChild(popLayer);

// ------------------------------------------------------------------ stage
const stage = new Stage(document.getElementById('app')!, { background: '#f6ead2', pitch: 12, sunIntensity: 1.9, hemiIntensity: 1.7, shadowSize: 9, skyColor: '#fff5e0', groundColor: '#b8925a' });
stage.sun.position.set(-5, 9, 12);
function layout(): void {
  const wide = window.innerWidth / window.innerHeight > 1.05;
  document.body.classList.toggle('wide', wide);
  if (wide) { stage.insets.right = 200; stage.insets.bottom = 24; stage.insets.left = 16; }
  else { stage.insets.right = 12; stage.insets.left = 12; stage.insets.bottom = 172; }
  // hive + jar + the bee hovering above the columns
  stage.focus.set(new THREE.Vector3(wide ? -7.3 : -4.0, wide ? -4.2 : -3.9, -0.5), new THREE.Vector3(4.0, 5.0, 0.8));
}
stage.onResize(layout);
layout();
stage.resize();
const tweens = new Tweens();
const fx = new Particles(stage.scene);
const applyMotion = (r: boolean) => { tweens.reduced = r; fx.reduced = r; };
applyMotion(shell.reducedMotion);
shell.onMotionChange = applyMotion;

// ------------------------------------------------------------------ scene
/** Flat-top hexagon prism in the XY plane, front face at z = depth/2. */
function hexGeo(radius: number, depth: number, bevel = 0.04): THREE.ExtrudeGeometry {
  const sh = new THREE.Shape();
  for (let k = 0; k < 6; k++) { const a = (k * Math.PI) / 3; const px = Math.cos(a) * radius, py = Math.sin(a) * radius; if (k) sh.lineTo(px, py); else sh.moveTo(px, py); }
  sh.closePath();
  const g = new THREE.ExtrudeGeometry(sh, { depth, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 2 });
  g.translate(0, 0, -depth / 2);
  return g;
}
const m = (c: string, r = 0.85, extra: Partial<THREE.MeshStandardMaterialParameters> = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: r, ...extra });
const wall = new THREE.Mesh(new THREE.PlaneGeometry(60, 40), m('#efdcb8', 1));
wall.position.z = -1.2; wall.receiveShadow = true;
stage.scene.add(wall);
const shelf = new THREE.Mesh(new RoundedBoxGeometry(22, 0.5, 3, 2, 0.15), m('#b9875a'));
shelf.position.set(0, -4.25, 0.3); shelf.receiveShadow = true; shelf.castShadow = true;
stage.scene.add(shelf);
// hive frame: a big wooden hexagon (flat-top) behind the comb
// the comb is a radius-3 flat-top hex of hexes, so its outline is a pointy-top hexagon
const frame = new THREE.Mesh(hexGeo(4.35, 0.6, 0.12), m('#c48d52'));
frame.rotation.z = Math.PI / 6; frame.position.z = -0.45;
frame.castShadow = true; frame.receiveShadow = true;
stage.scene.add(frame);
const frameIn = new THREE.Mesh(hexGeo(4.05, 0.6, 0.04), m('#e4ae55', 0.7));
frameIn.rotation.z = Math.PI / 6; frameIn.position.z = -0.38;
stage.scene.add(frameIn);
// wax cells
const cellGeo = hexGeo(S * 0.9, 0.24, 0.03);
const cellMat = m('#f0b547', 0.55);
const holeGeo = hexGeo(S * 0.74, 0.24, 0.02);
const holeMat = m('#c97d1e', 0.7);
CELLS.forEach((c) => {
  const g = new THREE.Group();
  const rim = new THREE.Mesh(cellGeo, cellMat);
  rim.receiveShadow = true;
  const hole = new THREE.Mesh(holeGeo, holeMat);
  hole.position.z = 0.04;
  g.add(rim, hole);
  g.position.copy(cellPos(c.i)).setZ(-0.1);
  stage.scene.add(g);
});
// column highlight
const colHi = new THREE.Mesh(new THREE.PlaneGeometry(1.5 * S * 0.98, 1), new THREE.MeshBasicMaterial({ color: '#fff6d8', transparent: true, opacity: 0.0, depthWrite: false }));
colHi.position.z = 0.2;
stage.scene.add(colHi);
const ghostRing = new THREE.Mesh(new THREE.RingGeometry(0.34, 0.44, 24), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.85 }));
ghostRing.position.z = 0.35;
stage.scene.add(ghostRing);
// honey jar (left of the hive)
const jar = new THREE.Group();
const glass = new THREE.Mesh(new THREE.CylinderGeometry(1.05, 1.0, 2.3, 24, 1, true), m('#fff7e8', 0.15, { transparent: true, opacity: 0.35, side: THREE.DoubleSide }));
glass.position.y = 1.15;
const honey = new THREE.Mesh(new THREE.CylinderGeometry(0.98, 0.94, 1, 24), m('#f0a020', 0.35, { emissive: new THREE.Color('#7a3d00'), emissiveIntensity: 0.15 }));
honey.position.y = 0.05; honey.scale.y = 0.05;
const lid = new THREE.Mesh(new THREE.CylinderGeometry(1.12, 1.12, 0.28, 24), m('#c7643f'));
lid.position.y = 2.42; lid.castShadow = true;
const cloth = new THREE.Mesh(new THREE.ConeGeometry(1.35, 0.45, 24, 1, true), m('#e7d3b0', 1, { side: THREE.DoubleSide }));
cloth.position.y = 2.32;
const label = new THREE.Mesh(new THREE.CircleGeometry(0.5, 20), m('#fff3d6'));
label.position.set(0, 1.0, 1.04);
jar.add(glass, honey, lid, cloth);
void label;
jar.position.set(-6.0, -4.0, 0.3);
stage.scene.add(jar);
let jarFill = 0;
function setJar(k: number): void { jarFill = k; const h = Math.max(0.05, Math.min(2.15, 0.05 + k * 2.1)); honey.scale.y = h; honey.position.y = h / 2 + 0.02; }

// bees
interface Bee { obj: THREE.Group; home: THREE.Vector3; phase: number; target: THREE.Vector3 | null; t: number }
const bees: Bee[] = [];
modelInstance(assetUrl('cute-bee.glb'), 0.9).then((proto) => {
  for (let k = 0; k < 3; k++) {
    const obj = proto.clone(true);
    obj.scale.setScalar(k === 0 ? 1.15 : 0.8);
    stage.scene.add(obj);
    bees.push({ obj, home: k === 0 ? new THREE.Vector3(0, 4.5, 0.8) : new THREE.Vector3(k === 1 ? -6 : 5.2, k === 1 ? -0.4 : 2.8, 0.6), phase: k * 2, target: null, t: 0 });
  }
});

// ------------------------------------------------------------------ game state
let game: Game;
let busy = false;
let selCol = 3;
let tokens: (THREE.Group | null)[] = [];
let held: THREE.Group | null = null;
let seedForRetry = 0;
let touchArmed = -1;

function newGame(seed = urlSeed() ?? randomSeed()): void {
  seedForRetry = seed;
  game = new Game(seed);
  busy = false;
  tokens.forEach((t) => t && stage.scene.remove(t));
  tokens = new Array(CELLS.length).fill(null);
  setJar(0);
  selCol = 3; touchArmed = -1;
  refreshHeld();
  updateHud();
}

function refreshHeld(): void {
  if (held) stage.scene.remove(held);
  held = game.over || game.current === undefined ? null : buildToken(game.current);
  if (held) stage.scene.add(held);
  queueEl.innerHTML = game.queue.map((c, i) => `<div class="qi${i === 0 ? ' now' : ''}">${pollenSvg(c, i === 0 ? 40 : 30)}</div>`).join('');
}

function updateHud(): void {
  shell.stat('score', 'Score', game.score);
  shell.stat('pollen', 'Drops', game.used);
  shell.setHint(game.over ? '' : game.used === 0 ? (matchMedia('(pointer: coarse)').matches ? 'Tap a column twice to drop' : 'Click a column to drop the pollen · ←/→ and Space work too') : '');
}

function pop(at: THREE.Vector3, text: string, big = false): void {
  const p = stage.toScreen(at);
  const el = document.createElement('div');
  el.className = big ? 'pop big' : 'pop'; el.textContent = text;
  el.style.left = `${p.x}px`; el.style.top = `${p.y}px`;
  popLayer.appendChild(el);
  setTimeout(() => el.remove(), 1000);
}

async function drop(col: number): Promise<void> {
  if (busy || game.over || shell.modalOpen) return;
  if (!game.canDrop(col)) { audio.invalid(); shell.toast('That column is full'); return; }
  const color = game.current;
  const events = game.drop(col);
  if (!events) return;
  busy = true; touchArmed = -1;
  await play(events, color);
  busy = false;
  refreshHeld();
  updateHud();
  if (game.over) endGame();
}

async function play(events: DropEvent[], color: Color): Promise<void> {
  for (const e of events) {
    if (e.kind === 'drop') {
      const t = held ?? buildToken(color);
      held = null;
      const from = t.position.clone();
      const to = cellPos(e.cell).setZ(0.15);
      audio.swish();
      await tweens.add(0.12 + 0.05 * Math.abs(from.y - to.y), (k) => { t.position.lerpVectors(from, to, k); }, { ease: ease.inCubic });
      tokens[e.cell] = t;
      audio.tap(0.9 + color * 0.15);
      tweens.add(0.25, (k) => t.scale.set(1 + 0.2 * (1 - k), 1 - 0.25 * (1 - k), 1), { ease: ease.outElastic });
    } else if (e.kind === 'wave') {
      // glow, then whisk the pollen into honey drops that fly to the jar
      const cells = [...e.matches.flatMap((mm) => mm.cells), ...e.wax];
      if (e.wax.length) { shell.toast(`Wax melted ×${e.wax.length}!`); }
      audio.chime(3 + e.matches.length * 2, e.wave * 2);
      if (e.wave > 1) { shell.toast(`Cascade ×${e.wave * e.wave}!`); audio.chirp(1.3, 4); }
      else if (e.matches.length > 1) shell.toast(`${e.matches.length} jars at once!`);
      for (const mm of e.matches) {
        const c = mm.cells.map(cellPos).reduce((a, b) => a.add(b), new THREE.Vector3()).multiplyScalar(1 / 3);
        pop(c.clone().setZ(0.5), `${mm.recipe.name} +${mm.points}`, e.wave > 1);
      }
      await tweens.add(0.28, (k) => { for (const i of cells) tokens[i]?.scale.setScalar(1 + 0.3 * Math.sin(k * Math.PI)); });
      const flights = cells.map(async (i, n) => {
        const t = tokens[i]; tokens[i] = null;
        if (!t) return;
        fx.burst(t.position.clone(), { count: 5, colors: ['#ffd27a', '#f5a623', '#fff3c8'], speed: 1.3, up: 1.5, size: 0.12, life: 0.5 });
        const from = t.position.clone(), to = jar.position.clone().add(new THREE.Vector3(0, 2.6, 0));
        await tweens.add(0.45, (k) => {
          t.position.lerpVectors(from, to, k); t.position.y += Math.sin(k * Math.PI) * 1.5;
          t.scale.setScalar(1 - 0.75 * k);
        }, { delay: n * 0.03, ease: ease.inOutSine });
        stage.scene.remove(t);
      });
      await Promise.all(flights);
      audio.splash();
      const target = Math.min(1, jarFill + e.matches.length * 0.05);
      const j0 = jarFill;
      tweens.add(0.4, (k) => setJar(j0 + (target - j0) * k));
      shell.stat('score', 'Score', game.score);
    } else if (e.kind === 'fall') {
      await Promise.all(e.moves.map(async (mv) => {
        const t = tokens[mv.from]; tokens[mv.from] = null; tokens[mv.to] = t;
        if (!t) return;
        const from = t.position.clone(), to = cellPos(mv.to).setZ(0.15);
        await tweens.add(0.22, (k) => t.position.lerpVectors(from, to, k), { ease: ease.inCubic });
      }));
      audio.tap(0.8);
    }
  }
}

function endGame(): void {
  const best = shell.store.get('best', 0);
  const record = game.score > best;
  if (record) shell.store.set('best', game.score);
  shell.stat('best', 'Best', Math.max(best, game.score));
  if (record) audio.win(); else audio.lose();
  setTimeout(() => {
    shell.card(`<h2>${game.endReason === 'full' ? 'The hive is full!' : 'Sunset at the hive'}</h2>
      <div class="big" id="final-score">${game.score}</div>
      <p>${game.used} drops · ${game.recipesMade} jars of honey${game.waxMelted ? ` · ${game.waxMelted} wax melted` : ''}${game.bestWave >= 2 ? ` · best cascade ×${game.bestWave * game.bestWave}` : ''}</p>
      ${record ? '<p class="record">New best!</p>' : `<p>Best: ${best}</p>`}
      <p class="seed" style="font-size:12px;opacity:.7">Seed ${game.seed}</p>`, [
      { label: 'New day', primary: true, id: 'btn-again', onClick: () => newGame(randomSeed()) },
      { label: 'Same pollen', id: 'btn-retry', onClick: () => newGame(seedForRetry) },
    ]);
  }, tweens.reduced ? 100 : 700);
}

function showRules(first: boolean): void {
  shell.card(`<h2>Honeycomb</h2>
    <p>Drop pollen into the hive. Three touching pollen that match a recipe turn into honey.</p>
    <div class="rules-recipes">${RECIPES.map((r) => `<div>${pollenSvg(r.pair, 26)}${pollenSvg(r.pair, 26)}<b>+</b>${pollenSvg(r.single, 26)}<span>${r.name}</span></div>`).join('')}</div>
    <ul>
      <li>Pollen falls into the gaps; new recipes from falling pollen are cascades (×4, ×9…).</li>
      <li>${pollenSvg(3 as Color, 18)} Wax comes more and more often. It never matches and melts only next to a cascade or two jars at once.</li>
      <li>The day ends when the hive is full.</li>
    </ul>`, [{ label: first ? 'Start buzzing' : 'Back to the hive', primary: true, id: 'play', onClick: () => {} }]);
}
shell.onHelp = () => showRules(false);
shell.onRestart = () => newGame(randomSeed());

// ------------------------------------------------------------------ input
function columnAt(clientX: number, clientY: number): number {
  const p = stage.pointOnWall(clientX, clientY, 0);
  if (!p) return -1;
  const c = Math.round(p.x / (1.5 * S)) + 3;
  return c >= 0 && c < COLUMNS.length && p.y < 5.5 && p.y > -4.3 ? c : -1;
}
stage.canvas.addEventListener('pointermove', (e) => {
  if (e.pointerType !== 'mouse' || busy || shell.modalOpen) return;
  const c = columnAt(e.clientX, e.clientY);
  if (c >= 0) selCol = c;
});
stage.canvas.addEventListener('pointerdown', (e) => {
  if (busy || shell.modalOpen || game.over) return;
  const c = columnAt(e.clientX, e.clientY);
  if (c < 0) return;
  if (e.pointerType === 'mouse') { selCol = c; void drop(c); return; }
  if (touchArmed === c) { void drop(c); return; }
  selCol = c; touchArmed = c;
  audio.tap(1.3);
  shell.setHint('Tap the same column again to drop');
});
window.addEventListener('keydown', (e) => {
  if (shell.modalOpen) return;
  const k = e.key.toLowerCase();
  if (k === 'arrowleft' || k === 'a') { selCol = Math.max(0, selCol - 1); e.preventDefault(); }
  else if (k === 'arrowright' || k === 'd') { selCol = Math.min(6, selCol + 1); e.preventDefault(); }
  else if (k === ' ' || k === 'enter' || k === 'arrowdown' || k === 's') { e.preventDefault(); void drop(selCol); }
  else if (k === 'r') newGame(randomSeed());
  else if (/^[1-7]$/.test(k)) selCol = Number(k) - 1;
});

exposeTestHook({
  state: () => ({ score: game.score, pollen: game.supplyLeft, used: game.used, over: game.over, endReason: game.endReason, busy, selCol, recipes: game.recipesMade, bestWave: game.bestWave, filled: game.board.filter((v) => v !== -1).length, queue: game.queue, seed: game.seed, modal: shell.modalOpen, legal: game.legalColumns() }),
  columnToScreen: (c: number) => { const top = COLUMNS[c][0]; return stage.toScreen(cellPos(top).add(new THREE.Vector3(0, 0, 0.2))); },
  suggest: () => searchColumn(game, 3),
});

// ------------------------------------------------------------------ loop
newGame();
showRules(true);
runLoop((dt, time) => {
  tweens.update(dt);
  fx.update(dt);
  const x = colX(selCol);
  // the carrier bee hovers above the selected column holding the current pollen
  const hoverY = 4.35;
  if (held && !busy) {
    held.position.x += (x - held.position.x) * Math.min(1, dt * 14);
    held.position.y = hoverY - 0.55 + (tweens.reduced ? 0 : Math.sin(time * 4) * 0.05);
    held.position.z = 0.3;
  }
  bees.forEach((b, k) => {
    const o = b.obj;
    if (k === 0) {
      const tx = held ? held.position.x : x;
      o.position.x += (tx - o.position.x) * Math.min(1, dt * 10);
      o.position.y = hoverY + 0.2 + (tweens.reduced ? 0 : Math.sin(time * 6) * 0.08);
      o.position.z = 0.5;
      o.rotation.y = Math.sin(time * 2) * 0.3;
    } else {
      const r = 0.7;
      o.position.set(b.home.x + Math.cos(time * 1.3 + b.phase) * r, b.home.y + Math.sin(time * 2.1 + b.phase) * r * 0.6, b.home.z);
      o.rotation.y = Math.cos(time * 1.3 + b.phase) > 0 ? -0.8 : 0.8;
    }
  });
  const legal = !game.over && landingCell(game.board, selCol) >= 0;
  { const col = COLUMNS[selCol]; const yTop = cellPos(col[0]).y + S, yBot = cellPos(col[col.length - 1]).y - S; colHi.scale.y = yTop - yBot; colHi.position.set(x, (yTop + yBot) / 2, 0.2); }
  (colHi.material as THREE.MeshBasicMaterial).opacity = busy || game.over ? 0 : 0.16;
  ghostRing.visible = legal && !busy;
  if (legal) ghostRing.position.set(x, cellPos(landingCell(game.board, selCol)).y, 0.35);
  ghostRing.scale.setScalar(1 + Math.sin(time * 5) * 0.06);
  if (game.current !== undefined) (ghostRing.material as THREE.MeshBasicMaterial).color.set(POLLEN[game.current].color);
  stage.render();
});
