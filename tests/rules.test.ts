import { describe, expect, it } from 'vitest';
import { CELLS, COLUMNS, NEIGHBORS, TRIPLES, LINES, cellIndex, recipeFor, WAX, waxChance, findWave, applyGravity, landingCell, Game, DEFAULT_CONFIG, type Board, type Color } from '../src/game/rules';
import { playOut } from '../src/game/bots';

const empty = (): Board => new Array(CELLS.length).fill(-1);
const at = (q: number, r: number) => cellIndex(q, r);

describe('hex board', () => {
  it('radius-3 hexagon has 37 cells in 7 columns of 4,5,6,7,6,5,4', () => {
    expect(CELLS.length).toBe(37);
    expect(COLUMNS.map((c) => c.length)).toEqual([4, 5, 6, 7, 6, 5, 4]);
  });
  it('neighbours are symmetric; interior cells have 6, corners 3', () => {
    for (const c of CELLS) for (const n of NEIGHBORS[c.i]) expect(NEIGHBORS[n]).toContain(c.i);
    expect(NEIGHBORS[at(0, 0)].length).toBe(6);
    expect(NEIGHBORS[at(3, 0)].length).toBe(3);
    expect(NEIGHBORS[at(0, 0)].sort()).toEqual([at(1, 0), at(1, -1), at(0, -1), at(-1, 0), at(-1, 1), at(0, 1)].sort());
  });
  it('every enumerated triple is connected and distinct; lines are a subset', () => {
    const keys = new Set(TRIPLES.map((t) => t.join()));
    expect(keys.size).toBe(TRIPLES.length);
    for (const t of TRIPLES) {
      const conn = (a: number, b: number) => NEIGHBORS[a].includes(b);
      const [a, b, c] = t;
      const links = [conn(a, b), conn(b, c), conn(a, c)].filter(Boolean).length;
      expect(links).toBeGreaterThanOrEqual(2);
    }
    for (const l of LINES) expect(keys.has(l.join())).toBe(true);
  });
});

describe('recipes', () => {
  it('match exactly two of the pair colour and one of the single colour', () => {
    expect(recipeFor([0, 0, 1])?.id).toBe('clover');
    expect(recipeFor([1, 0, 0])?.id).toBe('clover');
    expect(recipeFor([1, 1, 2])?.id).toBe('rose');
    expect(recipeFor([2, 0, 2])?.id).toBe('lavender');
    expect(recipeFor([0, 0, 0])).toBeNull();
    expect(recipeFor([0, 1, 2])).toBeNull();
    expect(recipeFor([0, 0, 2])).toBeNull(); // sun pairs only with rose
  });
  it('overlapping candidates resolve by the fixed priority (bottom-most first), each token once', () => {
    const b = empty();
    // bottom of the centre column: sun, sun, rose, sun stacked upward
    const col = COLUMNS[3];
    const n = col.length;
    b[col[n - 1]] = 0; b[col[n - 2]] = 0; b[col[n - 3]] = 1; b[col[n - 4]] = 0;
    const wave = findWave(b);
    const used = wave.flatMap((w) => w.cells);
    expect(new Set(used).size).toBe(used.length); // no token used twice
    expect(wave.length).toBe(1);
    expect(wave[0].cells).toContain(col[n - 1]); // the bottom-most triple wins
    expect(findWave(b)).toEqual(wave); // deterministic
  });
});

describe('gravity', () => {
  it('drops land on the lowest empty cell of a column and compaction keeps order', () => {
    const b = empty();
    const col = COLUMNS[0];
    expect(landingCell(b, 0)).toBe(col[col.length - 1]);
    b[col[0]] = 2; b[col[1]] = 1; // floating tokens at the top
    const moves = applyGravity(b);
    expect(moves.length).toBe(2);
    expect(b[col[col.length - 1]]).toBe(1);
    expect(b[col[col.length - 2]]).toBe(2);
    expect(b[col[0]]).toBe(-1);
  });
  it('a full column refuses drops', () => {
    const g = new Game(1);
    for (const i of COLUMNS[0]) g.board[i] = 0;
    expect(g.canDrop(0)).toBe(false);
    expect(g.drop(0)).toBeNull();
  });
});

describe('cascades', () => {
  it('a clear lets tokens fall into a second recipe (wave 2 scores x4)', () => {
    const g = new Game(5);
    const b = g.board;
    const c3 = COLUMNS[3], n3 = c3.length;
    // column 3 bottom → up: rose, sky, sky  (sky sky + ... waiting)   neighbour column 2 bottom: sun sun
    // Build a known cascade by brute force: try boards until one produces wave 2 from a single drop.
    let found = false;
    for (let s = 1; s < 4000 && !found; s++) {
      const t = new Game(s);
      for (let k = 0; k < 25 && !t.over; k++) {
        const cols = t.legalColumns();
        const before = t.clone();
        const ev = t.drop(cols[(s * 7 + k * 3) % cols.length])!;
        const waves = ev.filter((e) => e.kind === 'wave');
        if (waves.length >= 2) {
          found = true;
          const w1 = waves[0], w2 = waves[1];
          if (w1.kind === 'wave' && w2.kind === 'wave') {
            expect(w2.wave).toBe(2);
            expect(w2.matches.every((m) => m.points === m.recipe.points * 4)).toBe(true);
          }
          expect(ev.some((e) => e.kind === 'fall')).toBe(true);
          expect(t.score).toBeGreaterThan(before.score);
          break;
        }
      }
    }
    expect(found).toBe(true);
    void b; void c3; void n3;
  });
  it('resolution always terminates with a stable board', () => {
    for (let s = 1; s <= 30; s++) {
      const g = new Game(s);
      while (!g.over) { g.drop(g.legalColumns()[s % g.legalColumns().length]); expect(findWave(g.board).length).toBe(0); }
    }
  });
});

describe('round', () => {
  it('there is no fixed supply: careless play fills the hive and loses', () => {
    for (let s = 1; s <= 10; s++) {
      const g = new Game(s);
      let n = 0;
      while (!g.over) { const c = g.legalColumns(); g.drop(c[(n * 5 + s) % c.length]); n++; }
      expect(g.endReason).toBe('full');
      expect(n).toBeLessThan(DEFAULT_CONFIG.supply);
      expect(g.legalColumns().length).toBe(0);
    }
  });
  it('wax lumps arrive more often as the day goes on, never two in a row', () => {
    let early = 0, late = 0;
    for (let s = 1; s <= 20; s++) {
      const q = new Game(s).sequence;
      early += q.slice(0, 30).filter((c) => c === WAX).length;
      late += q.slice(100, 130).filter((c) => c === WAX).length;
    }
    expect(late).toBeGreaterThan(early * 1.5);
    const g = new Game(42);
    for (let i = 1; i < g.sequence.length; i++) expect(g.sequence[i] === WAX && g.sequence[i - 1] === WAX).toBe(false);
    expect(waxChance(0)).toBeCloseTo(DEFAULT_CONFIG.waxStart);
    expect(waxChance(10000)).toBe(DEFAULT_CONFIG.waxMax);
  });
  it('wax never forms a recipe', () => {
    expect(recipeFor([WAX, 0, 0])).toBeNull();
    expect(recipeFor([WAX, WAX, 1])).toBeNull();
  });
  it('a plain single recipe leaves neighbouring wax; a cascade or double brew melts it', () => {
    const empty = () => new Array(CELLS.length).fill(-1) as (Color | -1)[];
    const col = COLUMNS[3], n = col.length;
    // single wave: wax next to a clover stays
    const g = new Game(1);
    g.board = empty();
    g.board[col[n - 1]] = 0; g.board[col[n - 2]] = 0; // sun, sun
    g.board[COLUMNS[2][COLUMNS[2].length - 1]] = WAX;
    g.sequence[g.used] = 1; // rose completes the clover on top of the column
    const ev = g.drop(3)!;
    const waves = ev.filter((e) => e.kind === 'wave');
    expect(waves.length).toBe(1);
    expect(waves[0].kind === 'wave' && waves[0].wax.length).toBe(0);
    expect(g.board.includes(WAX)).toBe(true);
    // cascades / multi-brews do melt adjacent wax, for points
    let melted = false;
    for (let s = 1; s < 3000 && !melted; s++) {
      const t = new Game(s);
      for (let k = 0; k < 200 && !t.over && !melted; k++) {
        const c = t.legalColumns();
        const e2 = t.drop(c[(s * 3 + k * 5) % c.length])!;
        for (const w of e2) if (w.kind === 'wave' && w.wax.length) {
          melted = true;
          expect(w.wave >= 2 || w.matches.length >= 2).toBe(true);
          for (const i of w.wax) expect(t.board[i]).not.toBe(WAX);
        }
      }
    }
    expect(melted).toBe(true);
  }, 60000);
  it('a full hive ends the day', () => {
    const g = new Game(3);
    // fill everything except one cell with a pattern that has no recipe (all sun)
    g.board = g.board.map(() => 0 as Color);
    const last = COLUMNS[6][0];
    g.board[last] = -1;
    g.sequence[g.used] = 0; // next pollen is sun: no recipe with all-sun
    const ev = g.drop(6)!;
    expect(ev.some((e) => e.kind === 'end' && e.reason === 'full')).toBe(true);
  });
  it('preview shows current + next two and is deterministic per seed', () => {
    const a = new Game(77), b = new Game(77);
    expect(a.queue.length).toBe(3);
    expect(a.sequence).toEqual(b.sequence);
  });
  it('planning ahead clearly beats random drops', () => {
    let r = 0, s = 0;
    for (let k = 1; k <= 6; k++) { r += playOut(k, 'random').score; s += playOut(k, 'search').score; }
    expect(s).toBeGreaterThan(r * 1.4);
  }, 120000);
});
