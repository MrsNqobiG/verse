import { NO_POINTS } from '../games/records';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { BANK, BANKS, BOTS, SAMPLES, bankOf, DUELS, MAX_SCORE, ROUNDS, botAnswers, duelRound, fingerprint, keepRun, keyOf, right, scoreOf } from './duel';
import { pairsBoard, pairsBot } from '../games/cardgames';
import { Lots } from '../games/lots';
import { FIRST, LAST, flag, handleName, newHandle } from './names';
import { AWARD, DAILY_CAP, DUELS_A_DAY, MIN_PLAYERS, STUDY_CAP, cupGame, division, outcome, places, rankLands, studyBoard, weekEnds, weekId, weekNo, type Land } from './season';

const seeds = Array.from({ length: 60 }, (_, i) => i * 7919 + 1);
describe('duel rounds (GAM-007)', () => {
  for (const { id } of DUELS) it(`${id}: ten fair questions, the same for both players`, () => {
    for (const seed of seeds) {
      const qs = duelRound(id, seed);
      expect(qs).toHaveLength(ROUNDS);
      expect(duelRound(id, seed)).toEqual(qs);
      expect(new Set(qs.map((q) => q.q + q.options.join())).size).toBe(ROUNDS);
      for (const q of qs) {
        expect(q.options.filter((o) => o === q.answer)).toHaveLength(1);
        expect(new Set(q.options).size).toBe(q.options.length);
        expect(q.options.length).toBeGreaterThanOrEqual(2);
        expect(q.options.length).toBeLessThanOrEqual(4);
        expect(q.cite || q.note, 'shows where the answer comes from').toBeTruthy();
      }
    }
  });
  it('scores answers, and a skipped question scores nothing', () => {
    const qs = duelRound('quiz', 5), all = qs.map((q) => q.options.indexOf(q.answer)).join('');
    expect(scoreOf(qs, all)).toBe(MAX_SCORE);
    expect(scoreOf(qs, '-'.repeat(ROUNDS))).toBe(0);
    expect(scoreOf(qs, '-' + all.slice(1))).toBe(MAX_SCORE - 1);
    expect(right(qs, '')).toEqual(Array(ROUNDS).fill(false));
    expect(BANK).toBeGreaterThan(0);
  });
});
describe('which phones may meet', () => {
  it('changes with any edit to any bank, even one that keeps the length', () => {
    const was = fingerprint(BANKS);
    BANKS.forEach((bank, i) => {
      const s = JSON.stringify(bank), at = s.length - 1 - [...s].reverse().findIndex((c) => /[a-z]/.test(c));
      const edited = JSON.parse(s.slice(0, at) + (s[at] === 'x' ? 'y' : 'x') + s.slice(at + 1));
      expect(JSON.stringify(edited)).toHaveLength(s.length);
      expect(fingerprint(BANKS.map((b, j) => (j === i ? edited : b))), `bank ${i}`).not.toBe(was);
    });
  });
  it('changes the real fingerprint when a fact outside the sample rounds is edited', () => {
    const sampled = new Set(SAMPLES.flatMap((s) => duelRound('quiz', s).map((q) => q.q)));
    const facts = BANKS[0], i = facts.findIndex((f) => !sampled.has(f.q)), f = facts[i];
    expect(i).toBeGreaterThanOrEqual(0); expect(bankOf(BANKS)).toBe(BANK);
    const edited = facts.map((x, j) => (j === i ? { ...f, q: `${f.q.slice(0, -1)}!` } : x));
    expect(JSON.stringify(edited)).toHaveLength(JSON.stringify(facts).length);
    expect(bankOf([edited, ...BANKS.slice(1)])).not.toBe(BANK);
  });
  it('keeps every half-played duel that can still be finished, over three dates of 30', () => {
    let runs = keepRun({}, 'first', '012');
    for (let i = 1; i < 3 * DUELS_A_DAY; i++) runs = keepRun(runs, `d${i}`, '0');
    expect(runs.first).toBe('012');
    runs = keepRun(runs, 'first', '0123'); expect(Object.keys(runs).at(-1)).toBe('first'); expect(Object.keys(runs)).toHaveLength(90);
  });
  it('games with a computer seat all say so when they end', () => {
    const src = ['cards', 'boards', 'pilgrim'].map((f) => readFileSync(`src/screens/games/${f}.tsx`, 'utf8')).join('');
    for (const g of ['"snap"', '"pairs"', '{mode}', '"amen"', '"serpents"', '"refuge"', '"manna"', '"frogs"', '"pilgrim"']) expect(src).toContain(`<Podium game=${g} computer={`);
  });
});
describe('the computer', () => {
  it('gives legal answers, plays the same from the same seed, and gets better by level', () => {
    const avg = BOTS.map((b) => seeds.reduce((n, s) => {
      const qs = duelRound('quiz', s), a = botAnswers(qs, b.id, s);
      expect(a).toMatch(/^[0-3]{10}$/); expect(botAnswers(qs, b.id, s)).toBe(a);
      return n + scoreOf(qs, a);
    }, 0) / seeds.length);
    expect(avg[0]).toBeLessThan(avg[1]); expect(avg[1]).toBeLessThan(avg[2]); expect(avg[2]).toBeLessThan(MAX_SCORE);
  });
});
describe('Pairs against the computer', () => {
  it('only ever turns a hidden card, takes a pair it remembers, and can finish a board', () => {
    const { tiles } = pairsBoard(3), all = tiles.map((t) => t.id), mate = (id: number) => tiles.find((t) => t.id !== id && t.pair === tiles.find((x) => x.id === id)!.pair)!.id;
    expect(pairsBot(tiles, all, all, all[0], new Lots(1), 1)).toBe(mate(all[0]));
    const lots = new Lots(9); let hidden = [...all], seen: number[] = [], turns = 0;
    while (hidden.length && turns++ < 200) {
      const a = pairsBot(tiles, hidden, seen, null, lots), b = pairsBot(tiles, hidden, [...seen, a], a, lots);
      expect(hidden).toContain(a); expect(hidden).toContain(b); expect(b).not.toBe(a);
      seen = [...new Set([...seen, a, b])]; if (b === mate(a)) hidden = hidden.filter((x) => x !== a && x !== b);
    }
    expect(hidden).toEqual([]);
  });
});
describe('names', () => {
  it('only come from the lists', () => {
    for (let i = 0; i < 200; i++) expect(handleName(newHandle())).toMatch(new RegExp(`^(${FIRST.join('|')}) (${LAST.join('|')}) [1-9][0-9]$`));
    expect(flag('ZA')).toBe('🇿🇦'); expect(flag('')).toBe('🌍');
  });
});
describe('seasons', () => {
  it('turn over on Monday, UTC', () => {
    const sun = Date.UTC(2026, 11, 27, 23, 59), mon = Date.UTC(2026, 11, 28);
    expect(new Date(mon).getUTCDay()).toBe(1);
    expect(weekNo(mon)).toBe(weekNo(sun) + 1);
    expect(weekEnds(weekNo(sun))).toBe(mon);
    expect(new Set([0, 1, 2, 3, 4].map((i) => cupGame(weekNo(mon) + i))).size).toBe(5);
  });
  it('ranks countries by total or by player, and keeps tiny ones out of the per-player table', () => {
    const l: Land[] = [{ cc: 'ZA', pts: { all: 90 }, n: 30 }, { cc: 'KE', pts: { all: 50 }, n: 5 }, { cc: 'VA', pts: { all: 40 }, n: 1 }, { cc: 'GH', pts: { quiz: 4 }, n: 3 }];
    expect(rankLands(l, 'all', 'total').map((x) => x.cc)).toEqual(['ZA', 'KE', 'VA']);
    expect(rankLands(l, 'all', 'each').map((x) => [x.cc, x.value])).toEqual([['KE', 10], ['ZA', 3]]);
    expect(places([9, 7, 7, 1])).toEqual([1, 2, 2, 4]);
    expect(studyBoard([{ cc: 'VA', min: 500, n: MIN_PLAYERS - 1 }, { cc: 'ZA', min: 60, n: 9 }]).map((x) => x.cc)).toEqual(['ZA']);
  });
  it('divisions only climb', () => {
    expect(division(0)).toMatchObject({ name: 'Seed', next: 'Sprout', toGo: 25 });
    expect(division(100).name).toBe('Root'); expect(division(5000)).toMatchObject({ name: 'Cedar', next: undefined, share: 1 });
    expect([outcome(3, 1), outcome(1, 1), outcome(0, 1)]).toEqual(['win', 'draw', 'loss']);
  });
});
describe('firestore.rules agree with the app', () => {
  const rules = readFileSync('firestore.rules', 'utf8');
  const list = (fn: string) => [...(rules.match(new RegExp(`function ${fn}\\(\\) \\{ return \\[([^\\]]+)\\]`))?.[1] ?? '').matchAll(/'([^']+)'/g)].map((m) => m[1]);
  it('on games, points, limits and names', () => {
    expect(list('duelGames')).toEqual(DUELS.map((d) => keyOf(d.id)));
    const shelf = [...readFileSync('src/screens/games/index.tsx', 'utf8').matchAll(/\{ id: '([^']+)', gam:/g)].map((m) => keyOf(m[1]));
    expect(list('soloGames').sort()).toEqual([...new Set(shelf)].filter((g) => !NO_POINTS.has(g)).sort());
    expect(rules).toContain(`? ${AWARD.win} : mine() == theirs() ? ${AWARD.draw} : ${AWARD.loss}`);
    for (const [k, n] of [['c', DAILY_CAP], ['m', DUELS_A_DAY], ['s', STUDY_CAP]]) expect(rules).toContain(`d().${k} <= ${n}`);
    expect(rules).toContain(`d.a < ${FIRST.length}`); expect(rules).toContain(`d.b < ${LAST.length}`);
    expect(rules).toContain(`s().score <= ${MAX_SCORE}`); expect(rules).toContain(`{${ROUNDS}}$`);
    expect(weekId(5)).toBe('w5');
  });
});
