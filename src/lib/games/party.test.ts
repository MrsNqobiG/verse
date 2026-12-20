import { describe, expect, it } from 'vitest';
import { burnLamps, lampWinner, flock, spectrumPoints, tally, stranger, twoTruths, bluffScores, spyGrid, spyStatus, SPY_WORDS } from './party';

describe('party rules', () => {
  it('lamps of oil: last lit lamp wins; a total blackout shares it', () => {
    const a = { Thabo: 1, Lerato: 2 };
    const b = burnLamps(a, ['Thabo']); expect(b).toEqual({ Thabo: 0, Lerato: 2 }); expect(lampWinner(a, b)).toEqual(['Lerato']);
    expect(lampWinner({ A: 1, B: 1 }, { A: 0, B: 0 })).toEqual(['A', 'B']);
    expect(lampWinner(a, a)).toBeNull();
  });
  it('flock: biggest group scores, ties score nobody, a lone answer holds the lost sheep', () => {
    const r = flock({ A: 'The donkey', B: 'donkeys', C: 'Lion', D: 'donkey ' });
    expect(r.points.sort()).toEqual(['A', 'B', 'D']); expect(r.sheep).toBe('C');
    expect(flock({ A: 'x', B: 'x', C: 'y', D: 'y' }).points).toEqual([]);
    expect(flock({ A: 'x', B: 'y', C: 'z' }).sheep).toBeNull();
  });
  it('spectrum points shrink with distance', () => { expect(spectrumPoints(50, 52)).toBe(4); expect(spectrumPoints(50, 60)).toBe(3); expect(spectrumPoints(50, 69)).toBe(2); expect(spectrumPoints(0, 90)).toBe(0); });
  it('tally orders by votes', () => expect(tally(['b', 'a', 'b'])).toEqual([['b', 2], ['a', 1]]));
  it('stranger picks a real player and place', () => { const s = stranger(['A', 'B', 'C'], 4); expect(['A', 'B', 'C']).toContain(s.stranger); expect(s.place.name).toBeTruthy(); });
  it('two truths and a lie has exactly one lie, and every truth has its verse', () => {
    for (let i = 0; i < 100; i++) { const t = twoTruths(i); expect(t.filter((x) => !x.truth)).toHaveLength(1); for (const x of t.filter((y) => y.truth)) expect(x.cite).toBeTruthy(); }
  });
  it('bluff mode: 2 for the truth, 1 per player fooled', () => {
    expect(bluffScores({ A: 'right', B: 'left', C: 'left' }, { A: 'left', B: 'up', C: 'down' }, 'right')).toEqual({ A: 4, B: 0, C: 0 });
  });
  it('spy grid: 9/8/7/1, and Jericho loses it for whoever opens it', () => {
    const g = spyGrid(2);
    expect(g.words).toHaveLength(25); expect(new Set(g.words).size).toBe(25);
    const n = (r: string) => g.key.filter((k) => k === r).length;
    expect(n(g.first)).toBe(9); expect(n('camp')).toBe(7); expect(n('jericho')).toBe(1);
    expect(spyStatus(g, [g.key.indexOf('jericho')], 'gold').winner).toBe('violet');
    const firsts = g.key.map((k, i) => [k, i] as const).filter(([k]) => k === g.first).map(([, i]) => i);
    expect(spyStatus(g, firsts).winner).toBe(g.first);
    expect(SPY_WORDS.length).toBeGreaterThan(40);
  });
});
