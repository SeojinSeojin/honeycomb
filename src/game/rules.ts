/**
 * Honeycomb — pure rules.
 *
 * Board: radius-3 hexagon of flat-top hex cells in axial coords (q, r). Columns are fixed q;
 * gravity pulls tokens toward larger r (down the screen). A token dropped into a column settles in
 * its lowest empty cell.
 *
 * Recipes: a CONNECTED triple of cells (a path or a little triangle of neighbours) whose colours are
 * exactly "two of X + one of Y" for one of the recipes below. All matching triples are enumerated in
 * a fixed order; non-overlapping ones are chosen greedily in that order (bottom-most first), cleared
 * together as one wave, tokens fall, and waves repeat until stable. Wave n multiplies its points by n.
 * The day ends when a drop is impossible (the hive is full). Wax lumps arrive more and more often;
 * they match nothing and melt when a recipe is brewed next to them.
 */
import { Rng } from '../engine/rng';

export const COLORS = ['sun', 'rose', 'sky'] as const; // yellow, pink, blue
export type Color = 0 | 1 | 2 | 3;
/** Wax lump: matches nothing; removed when a recipe is brewed next to it. */
export const WAX: Color = 3;
export const RADIUS = 3;

export interface Recipe { id: string; name: string; pair: Color; single: Color; points: number }
export const RECIPES: Recipe[] = [
  { id: 'clover', name: 'Clover', pair: 0, single: 1, points: 30 },
  { id: 'rose', name: 'Rosehip', pair: 1, single: 2, points: 30 },
  { id: 'lavender', name: 'Lavender', pair: 2, single: 0, points: 30 },
];

export interface Cell { q: number; r: number; i: number }
export const CELLS: Cell[] = [];
const INDEX = new Map<string, number>();
for (let q = -RADIUS; q <= RADIUS; q++) {
  for (let r = Math.max(-RADIUS, -q - RADIUS); r <= Math.min(RADIUS, -q + RADIUS); r++) {
    INDEX.set(`${q},${r}`, CELLS.length);
    CELLS.push({ q, r, i: CELLS.length });
  }
}
export const cellIndex = (q: number, r: number): number => INDEX.get(`${q},${r}`) ?? -1;
const DIRS = [[1, 0], [1, -1], [0, -1], [-1, 0], [-1, 1], [0, 1]];
export const NEIGHBORS: number[][] = CELLS.map((c) => DIRS.map(([dq, dr]) => cellIndex(c.q + dq, c.r + dr)).filter((j) => j >= 0));
export const COLUMNS: number[][] = [];
for (let q = -RADIUS; q <= RADIUS; q++) COLUMNS.push(CELLS.filter((c) => c.q === q).sort((a, b) => a.r - b.r).map((c) => c.i)); // top → bottom

/** All connected triples as sorted index triples, in a fixed deterministic order. */
export const TRIPLES: number[][] = (() => {
  const seen = new Set<string>();
  const out: number[][] = [];
  for (const a of CELLS) for (const b of NEIGHBORS[a.i]) for (const c of [...NEIGHBORS[a.i], ...NEIGHBORS[b]]) {
    if (c === a.i || c === b) continue;
    const t = [a.i, b, c].sort((x, y) => x - y);
    const k = t.join(',');
    if (!seen.has(k)) { seen.add(k); out.push(t); }
  }
  // priority: bottom-most first (largest r sum), then left-most (smallest q sum), then index
  const key = (t: number[]) => [-t.reduce((s, i) => s + CELLS[i].r + CELLS[i].q / 2, 0), t.reduce((s, i) => s + CELLS[i].q, 0), t[0], t[1], t[2]];
  out.sort((x, y) => { const a = key(x), b = key(y); for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return a[i] - b[i]; return 0; });
  return out;
})();

/** Straight lines of three along the three hex axes (a subset of TRIPLES, same priority order). */
export const LINES: number[][] = TRIPLES.filter((t) => {
  const [a, b, c] = t.map((i) => CELLS[i]);
  const sameQ = a.q === b.q && b.q === c.q, sameR = a.r === b.r && b.r === c.r, sameS = a.q + a.r === b.q + b.r && b.q + b.r === c.q + c.r;
  return sameQ || sameR || sameS;
});

export function recipeFor(colors: Color[], recipes: Recipe[] = RECIPES): Recipe | null {
  for (const rc of recipes) {
    const pairs = colors.filter((c) => c === rc.pair).length;
    const singles = colors.filter((c) => c === rc.single).length;
    if (pairs === 2 && singles === 1) return rc;
  }
  return null;
}

export type Board = (Color | -1)[];

/** One wave: non-overlapping matching triples in priority order. */
export function findWave(board: Board, cfg: Config = DEFAULT_CONFIG): { cells: number[]; recipe: Recipe }[] {
  const used = new Set<number>();
  const out: { cells: number[]; recipe: Recipe }[] = [];
  const recipes = RECIPES.filter((r) => cfg.recipes.includes(r.id));
  for (const t of cfg.linesOnly ? LINES : TRIPLES) {
    if (t.some((i) => board[i] === -1 || used.has(i))) continue;
    const rc = recipeFor(t.map((i) => board[i] as Color), recipes);
    if (!rc) continue;
    t.forEach((i) => used.add(i));
    out.push({ cells: t, recipe: rc });
  }
  return out;
}

/** Compact every column downward. Returns moves (from → to) for animation. */
export function applyGravity(board: Board): { from: number; to: number }[] {
  const moves: { from: number; to: number }[] = [];
  for (const col of COLUMNS) {
    let write = col.length - 1;
    for (let k = col.length - 1; k >= 0; k--) {
      const i = col[k];
      if (board[i] === -1) continue;
      const to = col[write];
      if (to !== i) { board[to] = board[i]; board[i] = -1; moves.push({ from: i, to }); }
      write--;
    }
  }
  return moves;
}

export function landingCell(board: Board, column: number): number {
  const col = COLUMNS[column];
  for (let k = col.length - 1; k >= 0; k--) if (board[col[k]] === -1) return col[k];
  return -1;
}

export interface Config {
  supply: number; weights: [number, number, number]; antiStreak: number; linesOnly: boolean; recipes: string[]; cascadePower: 1 | 2;
  /** Wax chance starts at waxStart, grows by waxRamp per drop, capped at waxMax. */
  waxStart: number; waxRamp: number; waxMax: number;
  /** Minimum cascade wave that melts neighbouring wax (1 = any recipe). */
  waxWave: number;
}
export const DEFAULT_CONFIG: Config = {
  supply: 600, weights: [1, 1, 1], antiStreak: 0.5, linesOnly: false, recipes: ['clover', 'rose', 'lavender'], cascadePower: 2,
  waxStart: 0.08, waxRamp: 0.006, waxMax: 0.4, waxWave: 2,
};
export const waxChance = (i: number, cfg: Config = DEFAULT_CONFIG) => Math.min(cfg.waxMax, cfg.waxStart + i * cfg.waxRamp);

export type DropEvent =
  | { kind: 'drop'; column: number; cell: number; color: Color }
  | { kind: 'wave'; wave: number; matches: { cells: number[]; recipe: Recipe; points: number }[]; wax: number[]; points: number }
  | { kind: 'fall'; moves: { from: number; to: number }[] }
  | { kind: 'end'; reason: 'supply' | 'full' };

export class Game {
  board: Board = new Array(CELLS.length).fill(-1);
  /** The whole day's pollen, generated up front (so lookahead never touches the RNG). */
  readonly sequence: Color[];
  used = 0;
  score = 0;
  recipesMade = 0;
  waxMelted = 0;
  bestWave = 0;
  over = false;
  endReason: 'supply' | 'full' | null = null;

  constructor(public readonly seed: number, public readonly cfg: Config = DEFAULT_CONFIG) {
    const rng = new Rng(seed);
    const seq: Color[] = [];
    for (let i = 0; i < cfg.supply; i++) {
      const waxRoll = rng.float();
      if (waxRoll < waxChance(i, cfg) && seq[i - 1] !== WAX) { seq.push(WAX); continue; }
      // weighted pick; a colour that just appeared twice in a row is less likely (keeps the mix lively)
      const w = cfg.weights.slice() as number[];
      if (i >= 2 && seq[i - 1] === seq[i - 2] && seq[i - 1] !== WAX) w[seq[i - 1]] *= cfg.antiStreak;
      const total = w.reduce((a, b) => a + b, 0);
      let x = rng.float() * total, pick: Color = 2;
      for (let c = 0; c < 3; c++) { x -= w[c]; if (x <= 0) { pick = c as Color; break; } }
      seq.push(pick);
    }
    this.sequence = seq;
  }

  get supplyLeft(): number { return this.cfg.supply - this.used; }
  /** Current pollen followed by the next two (shorter at the end of the day). */
  get queue(): Color[] { return this.sequence.slice(this.used, this.used + 3); }
  get current(): Color { return this.sequence[this.used]; }
  canDrop(column: number): boolean { return !this.over && column >= 0 && column < COLUMNS.length && landingCell(this.board, column) >= 0; }
  legalColumns(): number[] { return COLUMNS.map((_, c) => c).filter((c) => this.canDrop(c)); }

  drop(column: number): DropEvent[] | null {
    if (!this.canDrop(column)) return null;
    const color = this.sequence[this.used++];
    const cell = landingCell(this.board, column);
    this.board[cell] = color;
    const ev: DropEvent[] = [{ kind: 'drop', column, cell, color }];
    for (let wave = 1; ; wave++) {
      const found = findWave(this.board, this.cfg);
      if (!found.length) break;
      const mult = this.cfg.cascadePower === 2 ? wave * wave : wave;
      const matches = found.map((m) => ({ ...m, points: m.recipe.points * mult }));
      let points = matches.reduce((s, m) => s + m.points, 0);
      if (matches.length > 1) points += 20 * (matches.length - 1) * mult; // several jars at once
      const cleared = new Set(found.flatMap((m) => m.cells));
      // wax only melts in the heat of a cascade (wave 2+) or when several jars brew at once
      const hot = wave >= this.cfg.waxWave || found.length >= 2;
      const wax = hot ? [...new Set([...cleared].flatMap((i) => NEIGHBORS[i]).filter((j) => this.board[j] === WAX && !cleared.has(j)))] : [];
      points += wax.length * 10 * mult;
      for (const i of cleared) this.board[i] = -1;
      for (const i of wax) this.board[i] = -1;
      this.waxMelted += wax.length;
      this.score += points;
      this.recipesMade += found.length;
      this.bestWave = Math.max(this.bestWave, wave);
      ev.push({ kind: 'wave', wave, matches, wax, points });
      const moves = applyGravity(this.board);
      if (moves.length) ev.push({ kind: 'fall', moves });
    }
    if (this.supplyLeft <= 0) { this.over = true; this.endReason = 'supply'; ev.push({ kind: 'end', reason: 'supply' }); }
    else if (this.legalColumns().length === 0) { this.over = true; this.endReason = 'full'; ev.push({ kind: 'end', reason: 'full' }); }
    return ev;
  }

  clone(): Game {
    const g = Object.create(Game.prototype) as Game;
    Object.assign(g, this);
    g.board = this.board.slice();
    return g;
  }
}
