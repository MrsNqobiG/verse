// Spell or Sink engine (user request 20 Dec 2026). Words come only from cited content (GAM-007):
// the Versle words and the party "things", each with the verse that holds them.
import { WORDS } from './content/text';
import { THINGS } from './content/party';
import type { Cite } from './content/facts';
import { Lots } from './lots';

export const STEPS = 6;
export type SpellWord = Cite & { answer: string; kids: boolean };

const up = (s: string) => s.toUpperCase();
const inVerse = (phrase: string, quote: string) => phrase.toLowerCase().replace(/[^a-z' ]/g, '').split(' ').filter(Boolean).every((w) => new RegExp(`\\b${w}\\b`, 'i').test(quote));
export const SPELL_WORDS: SpellWord[] = [
  ...WORDS.map((w) => ({ answer: w.word, ref: w.ref, quote: w.quote, kids: true })),
  // Only phrases whose words all sit in the cited verse, so the hint and the reveal always show the word itself.
  ...THINGS.filter((t) => t.word.length <= 22 && inVerse(t.word, t.quote)).map((t) => ({ answer: up(t.word), ref: t.ref, quote: t.quote, kids: !!t.kids })),
];

export const isLetter = (c: string) => /^[A-Z]$/.test(c);

/** Where the round stands after these guesses. Spaces and punctuation show from the start. */
export function spellState(answer: string, guessed: string[], extra = 0) {
  const a = up(answer);
  const shown = [...a].map((c) => (!isLetter(c) || guessed.includes(c) ? c : '_')).join('');
  const misses = guessed.filter((g) => g.length === 1 && !a.includes(g)).length
    + guessed.filter((g) => g.length > 1 && g !== a).length * 2 + extra;
  const solved = !shown.includes('_') || guessed.includes(a);
  return { shown: solved ? a : shown, misses: Math.min(misses, STEPS), solved, sunk: !solved && misses >= STEPS };
}

/** The hint: the verse with the word itself blanked, when the verse holds it. */
export function hintOf(w: SpellWord): string {
  const re = new RegExp(w.answer.replace(/[^A-Z' ]/g, '').split(' ').filter(Boolean).join('\\W+'), 'i');
  return w.quote.replace(re, (m) => m.replace(/[A-Za-z]/g, '_'));
}

export function spellRound(seed: number, kids = false, n = 5): SpellWord[] {
  const pool = kids ? SPELL_WORDS.filter((w) => w.kids) : SPELL_WORDS;
  return new Lots(seed).shuffle(pool).slice(0, n);
}

/** Pass-the-phone turns: a right letter keeps your turn and scores one per tile; the solver gets three more. */
export function letterPoints(answer: string, letter: string) {
  return [...up(answer)].filter((c) => c === letter).length;
}
export const SOLVE_BONUS = 3;
