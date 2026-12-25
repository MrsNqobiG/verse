import { describe, expect, it } from 'vitest';
import { QUIZZES, score } from './vibe';
import { guessScores, roomOf, whoSaid } from './vibeTogether';
import { DUO, ROOMS, TALK, TALK_DUO, TRAITS } from './games/content/vibe';
import { quoteOk } from './games/cite';
import { Lots } from './games/lots';

const Q = QUIZZES.snack, by = (id: string) => Q.results.find((r) => r.id === id)!;

describe('the words (GAM-007, GAM-110)', () => {
  it('quotes every duo and every room word for word', () => {
    for (const r of DUO.results) expect(quoteOk(r.ref, r.quote!), r.ref).toBe(true);
    for (const r of Object.values(ROOMS)) expect(quoteOk(r.ref, r.quote), r.ref).toBe(true);
  });
  it('gives every result of every group quiz something to bring', () => {
    for (const q of Object.values(QUIZZES).filter((x) => !x.duo)) expect(Object.keys(TRAITS[q.id]).sort(), q.id).toEqual(q.results.map((r) => r.id).sort());
  });
  it('is 8 to 12 questions for a duo (GAM-100), with something to talk about after', () => {
    expect(DUO.questions.length).toBeGreaterThanOrEqual(8); expect(DUO.questions.length).toBeLessThanOrEqual(12);
    for (const t of [TALK, TALK_DUO]) expect(new Set(t).size).toBe(t.length);
  });
});

describe('roomOf', () => {
  it('names the room after what most people bring', () => expect(roomOf(Q, [by('loaves'), by('loaves'), by('figs')])).toBe(ROOMS.home));
  it('is the whole body when nobody outnumbers anybody', () => {
    expect(roomOf(Q, [by('loaves'), by('figs'), by('honey')])).toBe(ROOMS.mix);
    expect(roomOf(Q, [by('loaves'), by('loaves'), by('figs'), by('figs')])).toBe(ROOMS.mix);
  });
  it('needs three people, and says nothing about a duo quiz', () => {
    expect(roomOf(Q, [by('loaves'), by('loaves')])).toBeNull();
    expect(roomOf(DUO, [DUO.results[0], DUO.results[0], DUO.results[0]])).toBeNull();
  });
});

describe('guessScores', () => {
  const results = [by('manna'), by('figs'), by('honey')];
  it('gives a point for each one called right, and never for yourself', () => {
    expect(guessScores(['Ana', 'Ben', 'Cat'], [['manna', 'figs', 'honey'], ['manna', 'figs', 'figs'], []], results)).toEqual([['Ana', 2], ['Ben', 1], ['Cat', 0]]);
  });
});

describe('whoSaid', () => {
  const pick = (ids: string[]) => ids.map((id) => Q.questions.map(() => id));
  it('never reads out an answer everybody gave', () => expect(whoSaid(Q, pick(['figs', 'figs', 'figs']), new Lots(1))).toEqual([]));
  it('reads the rarest answer, and knows everyone who gave it', () => {
    for (let seed = 1; seed < 30; seed++) {
      const got = whoSaid(Q, pick(['figs', 'figs', 'honey']), new Lots(seed));
      expect(got).toHaveLength(4);
      for (const s of got) { expect(s.who).toEqual([2]); expect(Q.questions.find((q) => q.q === s.q)!.a.find(([l]) => l === s.label)![1]).toBe('honey'); }
      expect(new Set(got.map((s) => s.q)).size).toBe(4);
    }
  });
  it('goes round the room before it comes back to anyone', () => {
    for (let seed = 1; seed < 60; seed++) {
      const n = [0, 0, 0, 0];
      whoSaid(Q, pick(['figs', 'honey', 'manna', 'loaves']), new Lots(seed)).forEach((s) => s.who.forEach((w) => n[w]++));
      expect(Math.max(...n)).toBe(1);
    }
  });
});

it('scores a duo from the answers they agreed on', () => expect(score(DUO, ['silas', 'silas', 'aaron']).id).toBe('silas'));
