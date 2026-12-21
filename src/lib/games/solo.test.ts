import { describe, expect, it } from 'vitest';
import { BOOKS } from '../bible';
import { markGuess, tribesPuzzle, checkTribe, sectionOf, booksIn, bookRound, timelineRound, placed, quizRound, dataQuestion, fadeMask, recall, changedWords, dailyWord, shareGrid } from './solo';
import * as S from './solo';
import { FACTS, factsAt } from './content/facts';
import { NARRATOR, say, type Moment } from './content/lines';
import { Lots } from './lots';
import { GROUPS } from './content/text';

describe('Versle (GAM-060)', () => {
  it('marks hits, nears and misses, counting repeated letters properly', () => {
    expect(markGuess('GRACE', 'GRACE')).toEqual(['hit', 'hit', 'hit', 'hit', 'hit']);
    expect(markGuess('MANNA', 'ANGEL')).toEqual(['miss', 'near', 'near', 'miss', 'miss']);
    expect(markGuess('SHEEP', 'PEACE')).toEqual(['miss', 'miss', 'near', 'near', 'near']);
  });
  it('gives the same word all day and shares no letters', () => {
    expect(dailyWord(new Date(2026, 0, 1, 1)).word).toBe(dailyWord(new Date(2026, 0, 1, 22)).word);
    expect(shareGrid([['hit', 'near', 'miss', 'miss', 'miss']])).not.toMatch(/[A-Z]/);
  });
});
describe('Tribes (GAM-051)', () => {
  it('always builds four clean groups of four with a single solution', () => {
    for (let s = 0; s < 300; s++) {
      const p = tribesPuzzle(s);
      expect(p.tiles).toHaveLength(16); expect(new Set(p.tiles).size).toBe(16);
      for (const g of p.groups) {
        expect(checkTribe(g.words, p).group).toBe(g.name);
        for (const w of g.words) expect(GROUPS.filter((x) => x.words.includes(w) && p.groups.some((pg) => pg.name === x.name)).length).toBe(1);
      }
    }
  });
  it('says "one away" when three of four match', () => {
    const p = tribesPuzzle(5);
    expect(checkTribe([...p.groups[0].words.slice(0, 3), p.groups[1].words[0]], p)).toEqual({ oneAway: true });
  });
});
describe('Book Order and Timeline (GAM-063, GAM-069)', () => {
  it('knows which section every book is in', () => {
    expect(sectionOf('Genesis')).toBe('Law'); expect(sectionOf('Jude')).toBe('Other letters'); expect(sectionOf('Revelation')).toBe('Revelation');
    expect(booksIn('Gospels')).toEqual(['Matthew', 'Mark', 'Luke', 'John']);
    for (const [b] of BOOKS) expect(sectionOf(b), b).not.toBe('');
  });
  it('rounds are real stretches of the canon', () => {
    for (let s = 0; s < 50; s++) { const r = bookRound(s); const i = BOOKS.findIndex(([b]) => b === r.answer[0]); expect(r.answer).toEqual(BOOKS.slice(i, i + r.answer.length).map(([b]) => b)); }
  });
  it('timeline rounds start shuffled and score by position', () => {
    for (let s = 0; s < 50; s++) { const r = timelineRound(s); expect(placed(r.shown, r.answer)).toBeLessThan(r.answer.length); expect(placed(r.answer, r.answer)).toBe(r.answer.length); }
  });
});
describe('Tiered Quiz (GAM-064, GAM-113)', () => {
  it('every question has its answer among the options, with no repeats', () => {
    for (let s = 0; s < 40; s++) for (const lv of [1, 3, 5] as const) for (const q of quizRound(s, lv)) { expect(q.options).toContain(q.answer); expect(new Set(q.options).size).toBe(q.options.length); }
  });
  it('generated questions are true to the book list', () => {
    const l = new Lots(3);
    for (let i = 0; i < 300; i++) {
      const q = dataQuestion(l, 4);
      const m = q.q.match(/comes right after (.+)\?/); if (m) expect(BOOKS[BOOKS.findIndex(([b]) => b === m[1]) + 1][0]).toBe(q.answer);
      const c = q.q.match(/How many chapters are in (.+)\?/); if (c) expect(String(BOOKS.find(([b]) => b === c[1])![1])).toBe(q.answer);
    }
  });
});
describe('Verse Builder, Speak It, Spot the Difference', () => {
  it('fades more words at each level', () => {
    const n = 20; const c = [0, 1, 2, 3].map((lv) => fadeMask(n, lv, 9).filter(Boolean).length);
    expect(c[0]).toBe(0); expect(c[3]).toBe(n); expect(c[1]).toBeLessThan(c[2]);
  });
  it('scores what was said, forgiving punctuation', () => {
    expect(recall('Jesus wept', 'Jesus wept.')).toBe(100);
    expect(recall('for god so loved the world', 'For God so loved the world, that he gave')).toBe(67);
    expect(recall('', 'Jesus wept.')).toBe(0);
  });
  it('finds the words that change between translations', () => {
    expect(changedWords('The LORD is my shepherd; I shall not want.', 'Yahweh is my shepherd: I shall lack nothing.')).toEqual([0, 6, 7]);
  });
});

describe('small helpers', () => {
  it('finds a Tribes group by name', () => { const g = GROUPS[0]; expect(S.groupFor(g.name)).toBe(g); expect(S.groupFor('Nobody')).toBeUndefined(); });
  it('Verse Builder: ignores punctuation and capitals, takes either copy of a repeated word, and stops at the end', () => {
    const ws = ['Holy,', 'holy,', 'is', 'the', 'LORD'];
    expect(S.isNext(ws, 0, 'holy,')).toBe(true); expect(S.isNext(ws, 1, 'Holy,')).toBe(true); expect(S.isNext(ws, 2, 'the')).toBe(false); expect(S.isNext(ws, 5, 'LORD')).toBe(false);
  });
  it('Verse Builder: five off a slip, never below zero', () => { expect([0, 3, 40].map(S.builderScore)).toEqual([100, 85, 0]); });
  it('facts are filtered by level and by kind', () => {
    const cat = FACTS[0].cat, easy = factsAt(1);
    expect(easy.length).toBeGreaterThan(0); expect(easy.length).toBeLessThan(FACTS.length); expect(easy.every((f) => f.level <= 1)).toBe(true);
    expect(factsAt(5).length).toBe(FACTS.length); expect(factsAt(5, cat)).toEqual(FACTS.filter((f) => f.cat === cat));
  });
  it('the narrator says names, and has a word for nobody', () => {
    for (const m of Object.keys(NARRATOR) as Moment[]) NARRATOR[m].forEach((line, i) => {
      expect(say(m, 'Ana', 'Ben', i)).toBe(line.replaceAll('{name}', 'Ana').replaceAll('{other}', 'Ben'));
      expect(say(m, '', '', i)).toBe(line.replaceAll('{name}', 'Someone').replaceAll('{other}', 'someone'));
    });
  });
});
