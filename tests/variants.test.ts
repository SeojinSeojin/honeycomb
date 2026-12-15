import { it } from 'vitest';
import { playOut } from '../src/game/bots';
import { DEFAULT_CONFIG } from '../src/game/rules';
const env = (globalThis as { process?: { env: Record<string, string | undefined> } }).process?.env ?? {};
it.skipIf(!env.VARIANTS)('variants', () => {
  const D = DEFAULT_CONFIG;
  for (const v of [
    { name: 'any 3rec sq', cfg: { ...D } },
    
  ]) {
    const line: string[] = [];
    for (const strat of ['random', 'greedy', 'search'] as const) {
      let score = 0, rec = 0, used = 0, full = 0, wave = 0;
      for (let s = 101; s <= 110; s++) { const r = playOut(s, strat, v.cfg); score += r.score; rec += r.recipes; used += r.used; full += r.end === 'full' ? 1 : 0; wave = Math.max(wave, r.bestWave); }
      line.push(`${strat} score ${(score / 10).toFixed(0)} recipes ${(rec / 10).toFixed(1)} used ${(used / 10).toFixed(0)} full ${full}/10 maxwave ${wave}`);
    }
    console.log(`${v.name}: ${line.join(' | ')}`);
  }
}, 900000);
