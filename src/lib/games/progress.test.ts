import { describe, expect, it } from 'vitest';
import { forBackup, mergeRecords } from './progress';

const rec = (o: object) => JSON.stringify({ plays: {}, badges: [], daily: {}, points: 0, ...o });

describe('game progress in the backup', () => {
  it("leaves other players' names out", () => {
    const out = forBackup(rec({ plays: { snap: 2 }, wins: { Thabo: 3 }, h2h: { 'snap|Lerato|Thabo': [1, 2] } }));
    expect(out).not.toContain('Thabo'); expect(out).not.toContain('Lerato');
    expect(JSON.parse(out).plays).toEqual({ snap: 2 });
  });
  it('keeps the best of both copies without counting shared history twice', () => {
    const m = JSON.parse(mergeRecords(
      rec({ plays: { snap: 5, pairs: 1 }, badges: ['first'], daily: { versle: ['2026-12-19', '2026-12-20'] }, points: 5, back: 'night' }),
      rec({ plays: { snap: 3, manna: 2 }, badges: ['first', 'ten'], daily: { versle: ['2026-12-18', '2026-12-19'] }, points: 20, back: 'linen' })));
    expect(m.plays).toEqual({ snap: 5, pairs: 1, manna: 2 });
    expect(m.badges).toEqual(['first', 'ten']);
    expect(m.daily.versle).toEqual(['2026-12-18', '2026-12-19', '2026-12-20']);
    expect(m.points).toBe(20); expect(m.back).toBe('night');
  });
  it('copes with a missing or damaged copy', () => {
    expect(JSON.parse(mergeRecords(null, rec({ points: 4 }))).points).toBe(4);
    expect(JSON.parse(mergeRecords('not json', rec({ points: 4 }))).points).toBe(4);
    expect(JSON.parse(mergeRecords(rec({ plays: { snap: 1 } }), '{"plays":{"snap":"lots"},"points":-3}'))).toMatchObject({ plays: { snap: 1 }, points: 0 });
  });
});
