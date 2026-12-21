import { describe, expect, it } from 'vitest';
import * as G from './biggames';

describe('question bank', () => {
  it('every topic gives questions with four distinct options including the answer', () => {
    for (const t of Object.keys(G.TOPIC_NAME) as G.Topic[]) {
      const qs = G.bank(4, t);
      expect(qs.length, t).toBeGreaterThanOrEqual(5);
      for (const q of qs) { expect(q.options).toContain(q.a); expect(new Set(q.options).size).toBe(q.options.length); expect(q.options.length).toBe(4); expect(q.ref).toBeTruthy(); }
    }
  });
  it('a place question never gives the answer away', () => { for (const q of G.bank(2, 'places')) expect(q.q).not.toContain(q.a); });
  it('quiz night has five rounds and a final that is not repeated', () => {
    const n = G.quizNight(7);
    expect(n.rounds.length).toBe(5); expect(n.rounds.every((r) => r.qs.length === 5)).toBe(true);
    expect(n.rounds.flatMap((r) => r.qs.map((q) => q.q))).not.toContain(n.final.q);
  });
  it('jokers double and wagers settle within the score', () => {
    expect(G.roundPoints(3, true)).toBe(6);
    expect(G.settleWager(10, 50, true)).toBe(20); expect(G.settleWager(10, 4, false)).toBe(6);
  });
});

describe('Bible Bingo', () => {
  it('cards have 24 distinct answers and a free centre, stable per code and name', () => {
    const c = G.bingoCard(123, 'Thabo');
    expect(c[G.FREE]).toBe('FREE'); expect(new Set(c).size).toBe(25);
    expect(G.bingoCard(123, 'thabo')).toEqual(c); expect(G.bingoCard(123, 'Lerato')).not.toEqual(c);
  });
  it('codes round-trip', () => { for (const s of [0, 5, 4000, 300000]) expect(G.seedOf(G.codeOf(s))).toBe(s % 24 ** 4); });
  it('patterns', () => {
    expect(G.hasPattern(new Set([0, 1, 2, 3, 4]), 'line')).toBe(true);
    expect(G.hasPattern(new Set([0, 6, 18, 24]), 'line')).toBe(true);
    expect(G.hasPattern(new Set([10, 11, 13, 14, 2, 7, 17, 22]), 'cross')).toBe(true);
    expect(G.hasPattern(new Set([0, 1, 2, 3]), 'line')).toBe(false);
  });
  it('a claim is checked against the calls', () => {
    const card = G.bingoCard(9, 'x'), calls = G.callOrder(9);
    const row = [10, 11, 13, 14];
    const at = Math.max(...row.map((i) => calls.findIndex((c) => c.a === card[i]) + 1));
    const ok = G.checkClaim(card, new Set(row), calls.slice(0, at), 'line');
    expect(ok.ok).toBe(true); expect(ok.at).toBe(at);
    expect(G.checkClaim(card, new Set(row), calls.slice(0, at - 1), 'line').ok).toBe(false);
  });
});

describe('Armour of God', () => {
  it('six pieces win; a wrong answer passes the turn', () => {
    let g = G.armourStart(2);
    for (const p of G.ARMOUR) g = G.armourAnswer(g, p.id, true);
    expect(g.winner).toBe(0);
    expect(G.armourAnswer(G.armourStart(2), 'ot', false).turn).toBe(1);
  });
});

describe('Wolves in Sheep’s Clothing', () => {
  it('deals one wolf to six players, two to seven, plus a shepherd and a watchman', () => {
    const g = G.wolvesDeal(1, 6); expect(g.roles.filter((r) => r === 'wolf').length).toBe(1);
    expect(g.roles).toContain('shepherd'); expect(g.roles).toContain('watchman');
    expect(G.wolvesDeal(1, 7).roles.filter((r) => r === 'wolf').length).toBe(2);
  });
  it('the shepherd guards; votes remove the most named; ties remove nobody', () => {
    const g = G.wolvesDeal(2, 5);
    expect(G.nightFalls(g, 1, 1).lost).toBeNull(); expect(G.nightFalls(g, 1, 2).lost).toBe(1);
    expect(G.dayVote(g, [1, 1, 2, 3]).out).toBe(1); expect(G.dayVote(g, [1, 2]).out).toBeNull();
  });
  it('the flock wins when the wolves are gone; the wolves win at parity', () => {
    const g = G.wolvesDeal(3, 5), w = g.roles.indexOf('wolf');
    expect(G.wolvesWinner({ ...g, alive: g.alive.map((_, i) => i !== w) })).toBe('flock');
    const keep = [w, g.roles.findIndex((r) => r !== 'wolf')];
    expect(G.wolvesWinner({ ...g, alive: g.alive.map((_, i) => keep.includes(i)) })).toBe('wolves');
  });
});

describe('Holy Moly', () => {
  it('decks mix by choice and fill the blank', () => {
    const d = G.holyDeck(1, ['bible']); expect(d.answers.every((a) => a.ref)).toBe(true);
    expect(G.fillPrompt('The sound guy just muted ___.', 'The aunties.')).toBe('The sound guy just muted The aunties.');
  });
});

describe('fairness', () => {
  it('the right answer lands in every position about equally', () => {
    const at = [0, 0, 0, 0];
    for (let seed = 1; seed <= 40; seed++) for (const t of Object.keys(G.TOPIC_NAME) as G.Topic[]) for (const q of G.bank(seed, t)) at[q.options.indexOf(q.a)]++;
    const total = at.reduce((a, b) => a + b, 0);
    for (const n of at) expect(n / total).toBeGreaterThan(0.18);
  });
  it('every place question has a gap', () => { for (const q of G.bank(3, 'places')) expect(q.q).toContain('_____'); });
  it('Holy Moly deals full hands of distinct cards to ten players from one small deck, and keeps drawing', () => {
    const d = G.holyDeck(1, ['bible']);
    const { hands, pile } = G.holyDeal(d.answers, 10);
    for (const h of hands) { expect(h.length).toBe(G.HAND); expect(new Set(h.map((c) => c.text)).size).toBe(G.HAND); }
    const h = hands[0].slice(1); const [c] = G.holyDraw(d.answers, pile, h);
    expect(h.some((x) => x.text === c.text)).toBe(false);
  });
});

describe('Bible Bingo codes', () => {
  it('carry the pattern to every phone that joins', () => {
    for (const p of ['line', 'cross', 'ark'] as const) for (const s of [0, 1, 331775, 4294967295]) {
      const seed = G.bingoSeed(s, p);
      expect(G.seedOf(G.codeOf(seed))).toBe(seed); expect(G.patternOf(seed)).toBe(p);
    }
  });
});
