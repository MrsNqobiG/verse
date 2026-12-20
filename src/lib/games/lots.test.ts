import { describe, expect, it } from 'vitest';
import { Lots, SIX, commit, daySeed, rng, verifyCommit } from './lots';

describe('lots (GAM-002)', () => {
  it('replays the same draws from the same seed, and logs every one', () => {
    const a = new Lots(42), b = new Lots(42);
    const da = a.drawMany(SIX, 50), db = b.drawMany(SIX, 50);
    expect(da).toEqual(db);
    expect(a.log).toHaveLength(50);
    expect(a.log[0]).toMatchObject({ n: 1, value: da[0] });
  });
  it('is fair: each of six lots comes up about a sixth of the time', () => {
    const l = new Lots(7); const counts = [0, 0, 0, 0, 0, 0];
    for (let i = 0; i < 60000; i++) counts[l.draw(SIX) - 1]++;
    for (const c of counts) expect(Math.abs(c - 10000)).toBeLessThan(400);
  });
  it('shuffles without losing or duplicating anything', () => {
    const xs = Array.from({ length: 52 }, (_, i) => i);
    const s = new Lots(1).shuffle(xs);
    expect([...s].sort((a, b) => a - b)).toEqual(xs);
    expect(s).not.toEqual(xs);
  });
  it('gives every phone the same daily seed', () => {
    expect(daySeed(new Date(2026, 11, 20))).toBe(daySeed(new Date(2026, 11, 20, 23, 59)));
    expect(daySeed(new Date(2026, 11, 20))).not.toBe(daySeed(new Date(2026, 11, 21)));
  });
  it('commit-reveal: a seed matches its published hash and nothing else', async () => {
    const h = await commit(1234);
    expect(await verifyCommit(1234, h)).toBe(true);
    expect(await verifyCommit(1235, h)).toBe(false);
  });
  it('rng stays in [0, 1)', () => { const r = rng(9); for (let i = 0; i < 1000; i++) { const x = r(); expect(x).toBeGreaterThanOrEqual(0); expect(x).toBeLessThan(1); } });
});
