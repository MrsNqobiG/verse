import { describe, expect, it } from 'vitest';
import * as G from './cardgames';

describe('Patience of Job', () => {
  it('deals 28 to the tableau with only the last card face up, and 24 to the stock', () => {
    const g = G.deal(7);
    expect(g.tab.map((c) => c.length)).toEqual([1, 2, 3, 4, 5, 6, 7]);
    for (const col of g.tab) col.forEach((c, i) => expect(c.up).toBe(i === col.length - 1));
    expect(g.stock.length).toBe(24);
    const all = [...g.stock, ...g.tab.flat()].map((c) => `${c.r}${c.s}`);
    expect(new Set(all).size).toBe(52);
  });
  it('the same seed gives the same daily deal', () => { expect(G.deal(42)).toEqual(G.deal(42)); });
  it('follows the stacking rules', () => {
    expect(G.onTableau({ r: 12, s: 1, up: true }, [{ r: 13, s: 0, up: true }])).toBe(true);
    expect(G.onTableau({ r: 12, s: 3, up: true }, [{ r: 13, s: 0, up: true }])).toBe(false);
    expect(G.onTableau({ r: 13, s: 0, up: true }, [])).toBe(true);
    expect(G.onTableau({ r: 5, s: 0, up: true }, [])).toBe(false);
    expect(G.onFoundation({ r: 1, s: 2, up: true }, [])).toBe(true);
    expect(G.onFoundation({ r: 2, s: 2, up: true }, [{ r: 1, s: 2, up: true }])).toBe(true);
    expect(G.onFoundation({ r: 2, s: 1, up: true }, [{ r: 1, s: 2, up: true }])).toBe(false);
  });
  it('drawing through the stock and turning it over keeps every card', () => {
    let g = G.deal(3);
    for (let i = 0; i < 25; i++) g = G.draw(g);
    expect(g.stock.length).toBe(24); expect(g.waste.length).toBe(0);
  });
  it('moving off a column turns the next card up', () => {
    const g: G.Patience = { stock: [], waste: [], found: [[], [], [], []], moves: 0,
      tab: [[{ r: 9, s: 0, up: false }, { r: 1, s: 1, up: true }], [], [], [], [], [], []] };
    const n = G.autoMove(g, { kind: 'tab', i: 0, at: 1 })!;
    expect(n.found.some((f) => f.length === 1)).toBe(true);
    expect(n.tab[0][0].up).toBe(true);
  });
  it('finishes a board that is all face up', () => {
    const found: G.PCard[][] = [0, 1, 2, 3].map((s) => Array.from({ length: 12 }, (_, i) => ({ r: i + 1, s: s as G.Suit, up: true })));
    const tab: G.PCard[][] = [0, 1, 2, 3].map((s) => [{ r: 13, s: s as G.Suit, up: true }]).concat([[], [], []]);
    const g: G.Patience = { stock: [], waste: [], found, tab, moves: 0 };
    expect(G.canFinish(g)).toBe(true);
    expect(G.won(G.finish(g))).toBe(true);
  });
});

describe('Bible Snap and Pairs', () => {
  it('a snap deck holds 13 words four times each', () => {
    const d = G.snapDeck(5);
    expect(d.length).toBe(52);
    const counts = new Map<string, number>(); for (const c of d) counts.set(c.word, (counts.get(c.word) ?? 0) + 1);
    expect([...counts.values()].every((n) => n === 4)).toBe(true);
  });
  it('spots a snap only on two matching tops', () => {
    const a = { id: 1, word: 'LIGHT', ref: '', quote: '' }, b = { ...a, id: 2 }, c = { ...a, id: 3, word: 'BREAD' };
    expect(G.isSnap([a, b])).toBe(true); expect(G.isSnap([a, c])).toBe(false); expect(G.isSnap([a])).toBe(false);
  });
  it('a pairs board has each pair twice, and the bonus round is only odd duos', () => {
    const { tiles, pairs } = G.pairsBoard(9);
    expect(tiles.length).toBe(12);
    for (let i = 0; i < pairs.length; i++) expect(tiles.filter((t) => t.pair === i).length).toBe(2);
    expect(G.pairsBoard(9, true).pairs.every((p) => p.odd)).toBe(true);
  });
});

describe('Fishers of Men and Bible Families', () => {
  it('deals every card exactly once and plays to the end for 2 to 6 players', () => {
    for (const mode of ['fish', 'family'] as const) for (let n = 2; n <= 6; n++) for (const seed of [1, 2, 3]) {
      let g = G.askStart(G.askDeal(seed, n, mode));
      const all = [...g.hands.flat(), ...g.sea];
      expect(all.length + g.made.flat().length * 4).toBe(24); expect(new Set(all).size).toBe(all.length);
      expect(g.hands.filter((h) => h.length > 0).length).toBeGreaterThan(1);
      let guard = 0;
      while (!G.askOver(g) && guard++ < 5000) { if (!g.hands[g.turn].length) { g = { ...g, turn: G.nextWithCards(g, g.turn) }; continue; } const m = G.botAsk(g, g.turn, seed * 1000 + guard); g = G.ask(g, m.from, m.what).g; }
      expect(G.askOver(g), `${mode} with ${n}`).toBe(true);
    }
  });
  it('a hit takes every card of the set and keeps the turn', () => {
    const g0 = G.askDeal(1, 2, 'fish');
    const set = G.setOf(g0.hands[0][0]);
    const g: G.AskGame = { ...g0, hands: [[`${set}:0`], [`${set}:1`, `${set}:2`, 'x:0']], sea: ['y:0'] };
    const r = G.ask(g, 1, `${set}:0`);
    expect(r.got).toBe(2); expect(r.g.hands[0].length).toBe(3); expect(r.g.turn).toBe(0);
  });
  it('a miss in Fishers goes fishing and passes the turn', () => {
    const g0 = G.askDeal(1, 2, 'fish');
    const set = G.setOf(g0.hands[0][0]);
    const g: G.AskGame = { ...g0, hands: [[`${set}:0`], ['other:1']], sea: ['other:2'] };
    const r = G.ask(g, 1, `${set}:0`);
    expect(r.got).toBe(0); expect(r.fished).toBe('other:2'); expect(r.g.turn).toBe(1);
  });
  it('you cannot ask for a set you do not hold', () => {
    const g0 = G.askDeal(1, 2, 'fish');
    const g: G.AskGame = { ...g0, hands: [['a:0'], ['b:0']] };
    expect(G.ask(g, 1, 'b:0').g).toBe(g);
  });
  it('a full set is laid down', () => {
    const g0 = G.askDeal(1, 2, 'family');
    const s = g0.sets[0].id;
    const g: G.AskGame = { ...g0, hands: [[`${s}:0`, `${s}:1`, `${s}:2`], [`${s}:3`, 'z:0']] };
    const r = G.ask(g, 1, `${s}:3`);
    expect(r.g.made[0]).toContain(s); expect(r.g.hands[0]).toEqual([]);
  });
  it('the computer only asks for a set it holds', () => {
    const g = G.askStart(G.askDeal(4, 3, 'fish'));
    const p = g.hands.findIndex((h) => h.length);
    const { what, from } = G.botAsk(g, p, 2);
    expect(g.hands[p].some((c) => G.setOf(c) === G.setOf(what))).toBe(true);
    expect(from).not.toBe(p);
  });
});

describe('Amen!', () => {
  it('has 108 cards and deals seven each', () => {
    expect(G.amenDeck().length).toBe(108);
    const g = G.amenDeal(1, 4);
    expect(g.hands.every((h) => h.length === 7)).toBe(true);
    expect(g.pile[0].k).toBe('n');
  });
  it('matches by colour, number or action; wilds always play', () => {
    const g = G.amenDeal(1, 2);
    const t = g.pile[0];
    expect(G.playable({ id: -1, c: g.colour, k: 'n', n: (t.n! + 1) % 10 }, g)).toBe(true);
    expect(G.playable({ id: -1, c: g.colour === 'gold' ? 'blue' : 'gold', k: 'n', n: t.n }, g)).toBe(true);
    expect(G.playable({ id: -1, c: null, k: 'wind' }, g)).toBe(true);
  });
  const fixed = (hand0: G.ACard[], players = 3): G.Amen => ({
    draw: Array.from({ length: 20 }, (_, i) => ({ id: 500 + i, c: 'blue', k: 'n', n: 1 })),
    pile: [{ id: 400, c: 'gold', k: 'n', n: 5 }], hands: [hand0, ...Array.from({ length: players - 1 }, (_, p) => [{ id: 300 + p, c: 'scarlet', k: 'n', n: 2 }, { id: 310 + p, c: 'scarlet', k: 'n', n: 3 }] as G.ACard[])],
    turn: 0, dir: 1, colour: 'gold', said: Array(players).fill(false) });
  it('Sabbath skips, Turn Around reverses, Double Portion makes the next draw two', () => {
    const extra: G.ACard = { id: 99, c: 'gold', k: 'n', n: 7 };
    expect(G.amenPlay(fixed([{ id: 1, c: 'gold', k: 'sabbath' }, extra]), 1)!.turn).toBe(2);
    const t = G.amenPlay(fixed([{ id: 1, c: 'gold', k: 'turn' }, extra]), 1)!; expect(t.dir).toBe(-1); expect(t.turn).toBe(2);
    const d = G.amenPlay(fixed([{ id: 1, c: 'gold', k: 'double' }, extra]), 1)!; expect(d.hands[1].length).toBe(4); expect(d.turn).toBe(2);
  });
  it('a wild sets the chosen colour', () => {
    const g = G.amenPlay(fixed([{ id: 1, c: null, k: 'wind' }, { id: 2, c: 'gold', k: 'n', n: 1 }]), 1, 'purple')!;
    expect(g.colour).toBe('purple');
  });
  it('playing your last card wins', () => { expect(G.amenPlay(fixed([{ id: 1, c: 'gold', k: 'n', n: 3 }]), 1)!.winner).toBe(0); });
  it('caught on one card without Amen draws two; saying it protects you', () => {
    const g = fixed([{ id: 1, c: 'gold', k: 'n', n: 3 }]);
    expect(G.catchOut(g, 0)!.hands[0].length).toBe(3);
    expect(G.catchOut(G.sayAmen(g, 0), 0)).toBeNull();
  });
  it('the computer plays a legal card', () => {
    const g = fixed([{ id: 1, c: 'blue', k: 'n', n: 1 }, { id: 2, c: 'gold', k: 'n', n: 9 }]);
    expect(G.amenBot(g).play).toBe(2);
  });
});

describe('card helpers', () => {
  const num = (id: number, c: G.Colour, n: number): G.ACard => ({ id, c, k: 'n', n });
  const amen = (over: Partial<G.Amen> = {}): G.Amen => ({ draw: [num(1, 'gold', 3)], pile: [num(2, 'gold', 5)], hands: [[num(3, 'blue', 1)], [num(4, 'blue', 2)], [num(5, 'blue', 4)]], turn: 0, dir: 1, colour: 'gold', said: [false, false, false], ...over });
  it('says every card in words', () => {
    expect(G.cardName({ r: 1, s: 0, up: true })).toBe('Ace of spades'); expect(G.cardName({ r: 12, s: 1, up: true })).toBe('Queen of hearts');
    expect(G.aName(num(1, 'gold', 7))).toBe('gold 7'); expect(G.aName({ id: 1, c: 'blue', k: 'sabbath' })).toBe('blue Sabbath'); expect(G.aName({ id: 1, c: null, k: 'winds' })).toBe('Four Winds');
    const g = G.askDeal(1, 2, 'family'), s = g.sets[0];
    expect(G.cardLabel(g, `${s.id}:2`)).toBe(s.cards[2]);
  });
  it('a drawn card that plays keeps the turn; one that does not passes it', () => {
    const a = G.amenDraw(amen()); expect(a.card).toEqual(num(1, 'gold', 3)); expect(a.g.turn).toBe(0); expect(a.g.hands[0].length).toBe(2);
    expect(G.amenDraw(amen({ draw: [num(1, 'scarlet', 9)] })).g.turn).toBe(1);
  });
  it('passing moves on, the way play is going', () => { expect(G.amenPass(amen()).turn).toBe(1); expect(G.amenPass(amen({ dir: -1 })).turn).toBe(2); });
  it('an empty draw pile is refilled from under the top card', () => {
    const { g, card } = G.amenDraw(amen({ draw: [], pile: [num(6, 'blue', 8), num(7, 'purple', 8), num(2, 'gold', 5)] }));
    expect([6, 7]).toContain(card!.id); expect(g.pile).toEqual([num(2, 'gold', 5)]); expect(g.draw.length).toBe(1);
  });
  it('never opens on a player with no cards', () => {
    for (const mode of ['fish', 'family'] as const) for (const seed of [3599, ...Array.from({ length: 400 }, (_, i) => i)]) {
      const g = G.askStart(G.askDeal(seed, 6, mode));
      expect(g.hands[g.turn].length, `${mode} ${seed}`).toBeGreaterThan(0);
    }
    expect(G.askStart(G.askDeal(3599, 6, 'fish')).hands[0]).toEqual([]);
  });
});
