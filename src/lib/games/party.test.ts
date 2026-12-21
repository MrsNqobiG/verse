import { describe, expect, it } from 'vitest';
import * as P from './party';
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

describe('the podium order', () => {
  it('ranks by score, and everyone level at the top shares the win', () => {
    const r = P.podiumOrder([['Ana', 3], ['Ben', 5], ['Cat', 5]]);
    expect(r.ranked.map(([n]) => n)).toEqual(['Ben', 'Cat', 'Ana']); expect(r.top).toEqual(['Ben', 'Cat']); expect(r.others).toEqual(['Ana']); expect(r.allTied).toBe(false);
  });
  it('lowest first when low wins, and a full tie is a tie', () => {
    expect(P.podiumOrder([['Ana', 3], ['Ben', 1]], { lowWins: true }).top).toEqual(['Ben']);
    expect(P.podiumOrder([['Ana', 2], ['Ben', 2]]).allTied).toBe(true);
  });
  it('named winners come first, whatever the points', () => {
    const r = P.podiumOrder([['Ana', 9], ['Ben', 1]], { winners: ['Ben'] });
    expect(r.ranked[0][0]).toBe('Ben'); expect(r.top).toEqual(['Ben']); expect(r.others).toEqual(['Ana']);
  });
});

describe('scoring shared by the party games', () => {
  it('adds points without touching the old table, even for a player called constructor', () => {
    const a = { Ana: 1 };
    expect(P.award(a, ['Ana', 'constructor'], 2)).toEqual({ Ana: 3, constructor: 2 }); expect(a).toEqual({ Ana: 1 });
  });
  it('adds a round of points or votes for the players only', () => {
    expect(P.addRound({ Ana: 1 }, { Ana: 2, Zed: 9 }, ['Ana', 'Ben'])).toEqual({ Ana: 3, Ben: 0 });
    expect(P.addRound({ Ben: 1 }, P.tally(['Ben', 'Ben', 'Ana']), ['Ana', 'Ben'])).toEqual({ Ana: 1, Ben: 3 });
  });
  it('starts with the loser and keeps the order round the room', () => {
    expect(P.startingWith(['Ana', 'Ben', 'Cat'], 'Ben')).toEqual(['Ben', 'Cat', 'Ana']); expect(P.startingWith(['Ana', 'Ben'], 'Zed')).toEqual(['Ana', 'Ben']);
  });
  it('Stranger in the Camp: getting away or naming the place pays the stranger; anything else pays the camp', () => {
    const all = ['Ana', 'Ben', 'Cat'];
    for (const e of ['away', 'guessed'] as const) expect(P.campPoints(e, 'Ana', all, {})).toEqual({ Ana: 2 });
    for (const e of ['caught', 'missed'] as const) expect(P.campPoints(e, 'Ana', all, {})).toEqual({ Ben: 1, Cat: 1 });
  });
  it('spots a fake that is really the answer', () => { expect(P.isTruth(' TentMakers! ', 'tentmakers')).toBe(true); expect(P.isTruth('fishermen', 'tentmakers')).toBe(false); });
});
