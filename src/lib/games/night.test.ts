import { describe, expect, it } from 'vitest';
import { awards, buildNight, choices, comeback, drop, each, finish, mvps, pickSides, placePoints, readNight, record, sideScores, standings, swap, upNext, type Night } from './night';
import { AWARDS, FOR_EVERYONE, SEATS, SLOTS, UNSCORED } from './content/night';

const four = ['Ana', 'Ben', 'Cat', 'Dan'];
const night = (...ids: string[]): Night => ({ names: four, seed: 7, begun: true, stops: ids.map((id) => ({ slot: 'ice', id })) });
const score = (a: number, b: number, c: number, d: number): [string, number][] => [['Ana', a], ['Ben', b], ['Cat', c], ['Dan', d]];

describe('the lineup', () => {
  it('always has a game for every part of the evening, for 2 to 10 people', () => {
    for (let n = 2; n <= 10; n++) for (const s of SLOTS) expect(choices(s.id, n).length, `${s.id} for ${n}`).toBeGreaterThan(0);
  });
  it('only picks games that seat everyone, in the right order', () => {
    for (let n = 2; n <= 10; n++) for (let seed = 1; seed < 20; seed++) {
      const names = Array.from({ length: n }, (_, i) => `P${i}`), five = buildNight(names, 5, seed);
      expect(five.stops.map((s) => s.slot)).toEqual(SLOTS.map((s) => s.id)); expect(buildNight(names, 3, seed).stops).toHaveLength(3);
      for (const s of five.stops) { expect(SEATS[s.id][0]).toBeLessThanOrEqual(n); expect(SEATS[s.id][1]).toBeGreaterThanOrEqual(n); }
    }
  });
  it('swaps within the slot and comes back round, and never drops the last game', () => {
    let n = buildNight(four, 3, 3); const seen = new Set<string>(), size = choices('ice', 4).length;
    for (let i = 0; i < size; i++) { seen.add(n.stops[0].id); n = swap(n, 0); }
    expect(seen.size).toBe(size);
    expect(drop(drop(drop(n, 0), 0), 0).stops).toHaveLength(1);
  });
  it('has an award for every scored game, and enough to go round', () => {
    for (const s of SLOTS) for (const g of s.games) { expect(SEATS[g]).toBeDefined(); expect(g in AWARDS).toBe(!UNSCORED.has(g)); }
    expect(new Set(FOR_EVERYONE).size).toBeGreaterThanOrEqual(10);
  });
});

describe('scores that carry', () => {
  it('gives 5, 3, 2 and 1, and level players the same', () => {
    expect(placePoints(score(9, 7, 4, 0))).toEqual({ Ana: 5, Ben: 3, Cat: 2, Dan: 1 });
    expect(placePoints(score(9, 9, 4, 0))).toEqual({ Ana: 5, Ben: 5, Cat: 2, Dan: 1 });
    expect(placePoints(score(0, 3, 1, 8), { lowWins: true })).toEqual({ Ana: 5, Cat: 3, Ben: 2, Dan: 1 });
  });
  it('puts a named winner first even when someone has more points', () => {
    expect(placePoints(score(2, 9, 4, 1), { winners: ['Ana'] })).toEqual({ Ana: 5, Ben: 3, Cat: 2, Dan: 1 });
  });
  it('counts a game once, and only for the people at this night', () => {
    const one = record(night('flock', 'amen'), 0, score(3, 2, 1, 0));
    expect(record(one, 0, score(0, 0, 0, 9))).toBe(one);
    expect(record(one, 1, [['You', 4], ['The computer', 2]])).toBe(one);
    expect(record(one, 1, score(3, 2, 1, 0).slice(0, 3))).toBe(one);
    expect(standings(record(one, 1, score(0, 5, 0, 0)))).toEqual([['Ben', 8], ['Ana', 8], ['Cat', 5], ['Dan', 4]].sort((a, b) => (b[1] as number) - (a[1] as number) || four.indexOf(a[0] as string) - four.indexOf(b[0] as string)));
  });
  it('moves on after a skip without scoring it', () => {
    const n = finish(night('flock', 'amen'), 0, 'skipped');
    expect(upNext(n)).toBe(1); expect(mvps(n)).toEqual([]); expect(upNext(finish(n, 1, 'played'))).toBe(-1); expect(upNext({ ...n, over: true })).toBe(-1);
  });
  it('splits into even sides and compares them per person', () => {
    const five = pickSides({ ...night('flock'), names: [...four, 'Eve'] }, true);
    expect(Object.values(five.sides!).filter((s) => s === 0)).toHaveLength(3);
    const n = record({ ...night('flock'), sides: { Ana: 0, Ben: 0, Cat: 1, Dan: 1 } }, 0, score(9, 7, 4, 0));
    expect(sideScores(n)).toEqual([['Gold', 4], ['Violet', 1.5]]);
    expect(pickSides(five, false).sides).toBeUndefined();
    // 29 between five is just ahead of 23 between four, and both the winner and the numbers shown say so.
    const nine = Array.from({ length: 9 }, (_, i) => `P${i}`), close: Night = { names: nine, seed: 1, begun: true, sides: Object.fromEntries(nine.map((p, i) => [p, i < 5 ? 0 : 1])), stops: [{ slot: 'ice', id: 'flock', done: 'played', points: Object.fromEntries(nine.map((p, i) => [p, [9, 5, 5, 5, 5, 8, 5, 5, 5][i]])) }] };
    const [g, v] = sideScores(close); expect(g[1]).toBeGreaterThan(v[1]); expect([each(g[1]), each(v[1])]).toEqual([5.8, 5.75]);
  });
});

describe('the end of the night', () => {
  it('gives everyone exactly one award, and the leader is MVP', () => {
    const n = record(record(night('flock', 'amen'), 0, score(9, 7, 4, 0)), 1, score(5, 1, 9, 0), {});
    const a = awards(n);
    expect(a.map(([p]) => p).sort()).toEqual(four); expect(new Set(a.map(([, t]) => t)).size).toBe(4);
    expect(a[0]).toEqual(['Ana', 'MVP']); expect(Object.fromEntries(a).Cat).toBe(AWARDS.amen);
  });
  it('spots a comeback of two places or more', () => {
    let n = record(night('flock', 'amen', 'manna'), 0, score(9, 7, 4, 0));
    expect(comeback(n)).toBeNull();
    n = record(record(n, 1, score(3, 0, 1, 9)), 2, score(3, 0, 1, 9));
    expect(comeback(n)).toBe('Dan');
  });
  it('crowns nobody when nothing was scored', () => {
    const n = finish(night('flock'), 0, 'skipped');
    expect(mvps(n)).toEqual([]); expect(awards(n).every(([, t]) => FOR_EVERYONE.includes(t))).toBe(true);
  });
  it('drops a saved night it does not understand', () => {
    expect(readNight(null)).toBeNull(); expect(readNight({ names: four, stops: [{ slot: 'ice', id: 'gone' }] })).toBeNull(); expect(readNight({ names: four })).toBeNull();
    const n = night('flock'); expect(readNight(n)).toBe(n);
    const full = pickSides(record(n, 0, score(3, 2, 1, 0)), true); expect(readNight(full)).toBe(full);
    const stop = (x: object) => ({ ...n, stops: [{ slot: 'ice', id: 'flock', ...x }] });
    for (const bad of ['x', 7, [], stop({ id: 'constructor' }), stop({ top: 4 }), stop({ top: ['Zed'] }), stop({ points: { Ana: 'lots' } }), stop({ done: 'maybe' }), { ...n, sides: { Ana: 2 } }, { ...n, seed: undefined }, { ...n, names: [1, 2] }, { ...n, stops: [null] }]) expect(readNight(bad), JSON.stringify(bad)).toBeNull();
  });
});
