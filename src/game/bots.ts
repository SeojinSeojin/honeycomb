/** Strategies: random column, greedy (best immediate points), lookahead (uses the visible next pollen). */
import { Rng } from '../engine/rng';
import { CELLS, COLUMNS, Game } from './rules';

/** Penalise tall stacks and same-colour clumps that no recipe can use. */
function shape(g: Game): number {
  let filled = 0, top = 0;
  for (const col of COLUMNS) { const h = col.filter((i) => g.board[i] !== -1).length; filled += h; top = Math.max(top, h / col.length); }
  return -filled * 3 - top * 20 + (g.over && g.endReason === 'full' ? -500 : 0) + CELLS.length * 0;
}

export function bestColumn(g: Game, depth = 2): number {
  let best = -1, bestV = -Infinity;
  for (const c of g.legalColumns()) {
    const a = g.clone(); a.drop(c);
    let v = a.score - g.score + shape(a);
    if (depth > 1 && !a.over) {
      let inner = -Infinity;
      for (const c2 of a.legalColumns()) { const b = a.clone(); b.drop(c2); inner = Math.max(inner, b.score - a.score + shape(b)); }
      if (inner > -Infinity) v = (a.score - g.score) + inner;
    }
    if (v > bestV) { bestV = v; best = c; }
  }
  return best;
}

/** Exhaustive search over the visible queue (current + next two). */
export function searchColumn(g: Game, depth = 3): number {
  let best = -1, bestV = -Infinity;
  const rec = (h: Game, d: number): number => {
    if (d === 0 || h.over) return shape(h) * 0.5;
    let m = -Infinity;
    for (const c of h.legalColumns()) { const x = h.clone(); x.drop(c); m = Math.max(m, x.score - h.score + rec(x, d - 1)); }
    return m === -Infinity ? 0 : m;
  };
  for (const c of g.legalColumns()) {
    const a = g.clone(); a.drop(c);
    const v = a.score - g.score + rec(a, Math.min(depth, a.queue.length) - 1);
    if (v > bestV) { bestV = v; best = c; }
  }
  return best;
}

export function playOut(seed: number, strategy: 'random' | 'greedy' | 'lookahead' | 'search', cfg?: import('./rules').Config) {
  const g = new Game(seed, cfg);
  const rng = new Rng(seed ^ 0xbee);
  while (!g.over) {
    const cols = g.legalColumns();
    const c = strategy === 'random' ? cols[rng.int(cols.length)] : strategy === 'search' ? searchColumn(g, 3) : bestColumn(g, strategy === 'greedy' ? 1 : 2);
    g.drop(c);
  }
  return { seed, strategy, score: g.score, recipes: g.recipesMade, bestWave: g.bestWave, used: g.used, end: g.endReason };
}
