import { describe, expect, it } from 'vitest';
import { QUIZZES, QUIZ_OF_THE_WEEK, groupRead, score, simulate } from './vibe';
import { parseRef } from './bible';

const quizzes = Object.values(QUIZZES);

describe.each(quizzes)('vibe check: $title', (quiz) => {
  it('every answer points to a real result and every result is reachable', () => {
    const ids = new Set(quiz.results.map((r) => r.id));
    const used = new Set(quiz.questions.flatMap((q) => q.a.map(([, id]) => id)));
    for (const id of used) expect(ids.has(id), id).toBe(true);
    expect(used).toEqual(ids);
  });
  it('uses no villains as results (GAM-110)', () => {
    for (const r of quiz.results) expect(r.id).not.toMatch(/judas|jezebel|pharaoh|herod|goliath|delilah/);
  });
  it('every result points to a real chapter', () => {
    for (const r of quiz.results) expect(parseRef(r.open).length, r.open).toBeGreaterThan(0);
  });
  it('is balanced: no result is too rare or too common (GAM-109)', () => {
    let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    const share = simulate(quiz, 20000, rnd); const fair = 1 / quiz.results.length;
    for (const [id, s] of Object.entries(share)) { expect(s, id).toBeGreaterThan(fair * 0.5); expect(s, id).toBeLessThan(fair * 1.6); }
  });
});

describe('scoring', () => {
  it('scores the most-picked result, tie going to the latest pick', () => {
    const q = QUIZZES.character;
    expect(score(q, ['ruth', 'ruth', 'peter']).id).toBe('ruth');
    expect(score(q, ['ruth', 'peter']).id).toBe('peter');
  });
  it('has a valid quiz of the week', () => expect(QUIZZES[QUIZ_OF_THE_WEEK]).toBeDefined());
  it('reads the room for group results', () => {
    const [a, b] = QUIZZES.snack.results;
    expect(groupRead([a])).toBe('');
    expect(groupRead([a, a])).toMatch(/soulmates/);
    expect(groupRead([a, b])).toMatch(/fully staffed/);
  });
});
