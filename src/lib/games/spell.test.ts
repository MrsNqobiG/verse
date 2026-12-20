import { describe, expect, it } from 'vitest';
import { SPELL_WORDS, STEPS, hintOf, letterPoints, spellRound, spellState } from './spell';
import { versesOf } from './cite';

describe('Spell or Sink', () => {
  it('every word sits in its cited verse, or its verse is shown as the clue', () => {
    for (const w of SPELL_WORDS) { expect(versesOf(w.ref).length, w.ref).toBeGreaterThan(0); expect(hintOf(w), w.answer).not.toBe(w.quote); }
  });
  it('shows guessed letters and punctuation', () => {
    expect(spellState("NOAH'S ARK", ['A']).shown).toBe("__A_'_ A__");
    expect(spellState('GRACE', ['G', 'R', 'A', 'C', 'E']).solved).toBe(true);
  });
  it('a wrong letter costs a step, a wrong whole-word guess costs two, hints cost what they cost', () => {
    expect(spellState('GRACE', ['Z']).misses).toBe(1);
    expect(spellState('GRACE', ['PEACE']).misses).toBe(2);
    expect(spellState('GRACE', [], 1).misses).toBe(1);
    expect(spellState('GRACE', ['GRACE']).solved).toBe(true);
  });
  it('sinks at the last step', () => {
    const s = spellState('GRACE', ['B', 'D', 'F', 'H', 'I', 'J']);
    expect(s.misses).toBe(STEPS); expect(s.sunk).toBe(true);
  });
  it('hint blanks the word inside its verse', () => {
    expect(hintOf({ answer: 'GRACE', ref: 'Ephesians 2:8', quote: 'For by grace are ye saved through faith', kids: true })).toBe('For by _____ are ye saved through faith');
  });
  it('rounds are seeded and kids rounds use kids words', () => {
    expect(spellRound(4).map((w) => w.answer)).toEqual(spellRound(4).map((w) => w.answer));
    expect(spellRound(9, true).every((w) => w.kids)).toBe(true);
  });
  it('scores a letter once per tile', () => { expect(letterPoints('MANNA', 'N')).toBe(2); });
});
