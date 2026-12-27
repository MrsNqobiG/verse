import { describe, expect, it } from 'vitest';
import * as P from './pilgrim';
import { CALLINGS, FRUITS, LANDMARKS, LIFE, REAL_LIFE, ROADS } from './content/pilgrim';

/** Play a whole game with the computer in every seat. */
function play(seed: number, players = 4, o: { len: P.Length; marks: boolean } = { len: 'long', marks: false }, way?: (g: P.Road) => string) {
  let g = P.setOut(players, seed, o), turns = 0;
  const seen = new Set<P.Kind>();
  while (!g.over) {
    if (++turns > 200) throw new Error('never ends');
    if (P.isHome(g, g.turn)) g = P.welcome(g);
    else { const r = P.walk(g, P.botLot(g, P.drawTwo(g))); seen.add(r.kind); g = r.g; }
    const t = g.todo;
    if (t?.do === 'choose') g = P.choose(g, P.botChoice(g));
    else if (t?.do === 'real') g = P.real(g);
    else if (t?.do === 'fork') g = P.takeWay(g, way?.(g) ?? (t.fork === 'calling' ? CALLINGS : ROADS)[seed % (t.fork === 'calling' ? 7 : 3)].id);
    g = P.pass(g);
  }
  return { g, turns, seen };
}
const seeds = Array.from({ length: 300 }, (_, i) => i * 7919 + 1);

describe("Pilgrim's Road", () => {
  it('lays a road from Setting Out to Home with both forks, and the landmarks in Bunyan\'s order', () => {
    for (const len of ['short', 'long'] as const) for (const marks of [false, true]) {
      const r = P.layRoad(len, marks), kinds = r.map((s) => s.kind);
      expect(r).toHaveLength(P.LENGTHS[len].steps + 1); expect(kinds[0]).toBe('start'); expect(kinds.at(-1)).toBe('home');
      for (const k of ['calling', 'road']) expect(kinds.filter((x) => x === k)).toHaveLength(1);
      const m = r.flatMap((s) => (s.mark === undefined ? [] : [s.mark]));
      expect(m).toHaveLength(marks ? P.LENGTHS[len].marks : 0); expect([...m].sort((a, b) => a - b)).toEqual(m); expect(new Set(m).size).toBe(m.length);
      for (const k of ['help', 'forgive', 'give', 'rest', 'real', 'life']) expect(kinds, `${k} on ${len} ${marks}`).toContain(k);
    }
    expect(P.layRoad('long', true).filter((s) => s.mark !== undefined)).toHaveLength(LANDMARKS.length);
  });
  it('gives everyone the same number of days, and everyone arrives Home', () => {
    for (const s of seeds.slice(0, 60)) for (const len of ['short', 'long'] as const) for (const n of [2, 6]) {
      const { g, turns } = play(s, n, { len, marks: s % 2 === 0 });
      expect(turns).toBe(n * P.LENGTHS[len].days); expect(g.ps.every((p) => p.pos === g.road.length - 1)).toBe(true);
    }
  });
  it('always offers two different lots, the same ones for the same seed', () => {
    const g = P.setOut(3, 42, { len: 'long', marks: false }), [a, b] = P.drawTwo(g);
    expect(a).toBeLessThan(b); expect(P.drawTwo(g)).toEqual([a, b]);
    const all = new Set(seeds.flatMap((s) => P.drawTwo(P.setOut(2, s, { len: 'short', marks: false })))); expect(all.size).toBe(6);
  });
  it('stops at a fork until a way is chosen, and does not stop there twice', () => {
    let g = P.setOut(2, 1, { len: 'long', marks: false });
    g = { ...g, ps: g.ps.map((p) => ({ ...p, pos: 2 })) };
    expect(P.landing(g, 0, 6)).toBe(4);
    const r = P.walk(g, 6); expect(r.g.todo).toEqual({ do: 'fork', fork: 'calling' }); expect(P.pass(r.g)).toBe(r.g);
    g = P.takeWay(r.g, 'music'); expect(g.ps[0].calling).toBe('music'); expect(g.todo).toBeUndefined(); expect(P.landing(g, 0, 5)).toBe(9);
    expect(P.takeWay(r.g, 'family')).toBe(r.g); // a road is not a calling
  });
  it('makes no calling or road worth more than another', () => {
    const at = P.walk({ ...P.setOut(2, 1, { len: 'long', marks: false }), ps: P.setOut(2, 1, { len: 'long', marks: false }).ps.map((p, i) => ({ ...p, pos: i ? 0 : 3 })) }, 1).g;
    for (const c of CALLINGS) { const p = P.takeWay(at, c.id).ps[0]; expect([p.fruit.length, p.treasure], c.id).toEqual([1, 1]); }
    const fork = { ...at, todo: { do: 'fork', fork: 'road' } as const };
    for (const r of ROADS) { const p = P.takeWay(fork, r.id).ps[0]; expect([p.fruit.length, p.treasure], r.id).toEqual([1, 1]); expect(r.cards).toHaveLength(ROADS[0].cards.length); expect(new Set(r.cards.map((c) => c.fruit)).size, r.id).toBe(ROADS[0].cards.length); }
  });
  it('gives the same to both when you help, forgive or give, and treasure to the giver', () => {
    for (const why of ['help', 'forgive', 'give', 'welcome'] as const) {
      const g0 = { ...P.setOut(3, 5, { len: 'short', marks: false }), todo: { do: 'choose', why } as const };
      const g = P.choose(g0, 2); expect(g.ps[0].fruit).toEqual([P.fruitFor(why)]); expect(g.ps[2].fruit).toEqual([P.fruitFor(why)]);
      expect(g.ps.map((p) => p.treasure)).toEqual([1, 0, 0]); expect(P.choose(g0, 0)).toBe(g0); expect(P.choose(g0, 9)).toBe(g0);
    }
  });
  it('gives everyone on the same step a fruit for walking together', () => {
    const g0 = P.setOut(3, 9, { len: 'long', marks: false }); g0.ps[1].pos = 7; g0.ps[2].pos = 7; g0.ps[0].pos = 5; g0.ps[0].calling = 'music';
    const r = P.walk(g0, 2); expect(r.at).toBe(7); expect(r.company).toEqual([1, 2]); expect(r.g.ps[1].fruit).toEqual(['Love']); expect(r.got).toContain('Love');
    expect(g0.ps[1].fruit).toEqual([]); // the old state is untouched
  });
  it('settles a tie on fruit with treasure, then shares it; a full basket is worth three more', () => {
    const p = (n: number, treasure: number): P.Pilgrim => ({ pos: 0, fruit: Array(n).fill('Joy'), treasure, story: [], veto: true });
    expect(P.mostFruitful([p(5, 1), p(5, 3), p(4, 9)])).toEqual([1]); expect(P.mostFruitful([p(5, 2), p(5, 2)])).toEqual([0, 1]);
    expect(P.score({ ...p(0, 0), fruit: [...FRUITS] })).toBe(12); expect(P.score(p(9, 0))).toBe(9);
  });
  it('lets a traveller overrule the group once', () => {
    const g0 = { ...P.setOut(3, 5, { len: 'short', marks: false }), todo: { do: 'fork', fork: 'calling' } as const };
    const g = P.sayNo(g0); expect(g.ps[0].veto).toBe(false); expect(g.todo).toEqual(g0.todo); expect(P.sayNo(g)).toBe(g);
  });
  it('is fair: every seat wins about as often, and games end close', () => {
    const wins = [0, 0, 0, 0]; let gap = 0, full = 0;
    for (const s of seeds) { const { g } = play(s); for (const w of P.mostFruitful(g.ps)) wins[w]++; const v = g.ps.map(P.score); gap += Math.max(...v) - Math.min(...v); full += g.ps.filter(P.fullBasket).length; }
    const total = wins.reduce((a, b) => a + b); for (const w of wins) { expect(w / total).toBeGreaterThan(0.17); expect(w / total).toBeLessThan(0.33); }
    expect(gap / seeds.length).toBeLessThan(10); expect(full).toBeGreaterThan(0); expect(full).toBeLessThan(seeds.length * 4 * 0.6);
  });
  it('tells each pilgrim\'s story', () => {
    const { g } = play(11), s = P.lifeStory('Ana', g.ps[0], { feet: 'wellies', brings: 'a flask of tea' });
    expect(s).toMatch(/^Ana set out in wellies with a flask of tea\. The calling was /); expect(s).toContain('came Home with'); expect(P.lifeStory('You', g.ps[0])).toContain('You came Home');
  });
  it('has its cards in order: no repeats, every fruit within reach, and no money anywhere', () => {
    const cards = [...LIFE, ...ROADS.flatMap((r) => r.cards)]; expect(new Set(cards.map((c) => c.id)).size).toBe(cards.length); expect(new Set(REAL_LIFE).size).toBe(REAL_LIFE.length);
    expect(new Set(LIFE.map((c) => c.fruit)).size).toBe(FRUITS.length); for (const c of cards) { expect(c.story, c.id).not.toMatch(/\.$|^[A-Z](?!ranny)/); expect(c.line, c.id).not.toMatch(/£|\$|\bR\d/); }
  });
});
