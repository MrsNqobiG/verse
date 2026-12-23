// Duels (GAM-001 online mode, GAM-008): two players answer the same ten questions, dealt from one seed, each in their
// own time. That is why nobody has to be online at the same moment, and why the computer can sit in for a person.
// Every question comes from the verified banks and shows its verse (GAM-007). Tap only: players never type to each other.
import { BOOKS } from '../bible';
import { FACTS, type Level } from '../games/content/facts';
import { EVENTS, GROUPS, SAID, SECTIONS, WORDS } from '../games/content/text';
import { DRILL_POOL } from '../games/datagames';
import { Lots } from '../games/lots';
import { dataQuestion, factQuestion, type Q } from '../games/solo';

export const DUELS = [
  { id: 'quiz', title: 'Tiered Quiz', blurb: 'Bible facts, easy to properly hard' },
  { id: 'who-said', title: 'Who Said It?', blurb: 'Famous lines, who said them' },
  { id: 'timeline', title: 'What Came First?', blurb: 'Pick the earliest event' },
  { id: 'book-order', title: 'Book Order', blurb: 'What comes before, what comes after' },
  { id: 'sword', title: 'Sword Drill', blurb: 'Read the verse, name the place' },
] as const;
export type DuelId = (typeof DUELS)[number]['id'];
export const isDuel = (id: string): id is DuelId => DUELS.some((d) => d.id === id);
/** Firestore field names can't hold a hyphen without quoting, so boards use this form. */
export const keyOf = (id: string) => id.replace(/-/g, '_');
export const duelTitle = (id: string) => DUELS.find((d) => d.id === id || keyOf(d.id) === id)?.title ?? id;

export const ROUNDS = 10;
/** Later questions are worth more. No speed bonus: slow readers and screen reader users play on equal terms (ACC-007). */
export const WORTH = [1, 1, 1, 1, 2, 2, 2, 3, 3, 3] as const;
export const MAX_SCORE = WORTH.reduce<number>((a, b) => a + b, 0);
const LADDER: Level[] = [1, 1, 2, 2, 3, 3, 3, 4, 4, 5];

function quiz(lots: Lots): Q[] {
  const used = new Set<string>();
  return LADDER.map((level) => {
    const pool = FACTS.filter((f) => f.level === level && !used.has(f.id));
    if (!pool.length) return dataQuestion(lots, level);
    const f = lots.draw(pool); used.add(f.id);
    return factQuestion(lots, f);
  });
}
const whoSaid = (lots: Lots): Q[] => lots.pick(SAID, ROUNDS).map((s) => ({ q: `Who said: "${s.line}"`, options: lots.shuffle([s.who, ...s.wrong]), answer: s.who, cite: { ref: s.ref, quote: s.quote } }));
function timeline(lots: Lots): Q[] {
  const seen = new Set<string>(), out: Q[] = [];
  for (let guard = 0; out.length < ROUNDS && guard < 500; guard++) {
    const set = lots.draw(EVENTS), n = out.length < 4 ? 2 : out.length < 7 ? 3 : 4;
    const at = lots.pick(set.events.map((_, i) => i), Math.min(n, set.events.length)).sort((a, b) => a - b);
    const key = `${set.id}:${at.join()}`;
    if (seen.has(key)) continue;
    seen.add(key);
    const first = set.events[at[0]];
    out.push({ q: `${set.title}: what came first?`, options: lots.shuffle(at.map((i) => set.events[i].label)), answer: first.label, cite: { ref: first.ref, quote: first.quote } });
  }
  return out;
}
function books(lots: Lots): Q[] {
  const seen = new Set<string>(), out: Q[] = [];
  while (out.length < ROUNDS) {
    const q = dataQuestion(lots, out.length < 4 ? 1 : 4);
    if (seen.has(q.q)) continue;
    seen.add(q.q); out.push(q);
  }
  return out;
}
const bookOf = (ref: string) => ref.replace(/ \d+:.*$/, '');
/** Which reference is this verse? Wrong answers come from other books early on, then from near neighbours in the list of 66. */
/** Each verse's book and its place in the 66, worked out once: doing it for every question made cheap phones stutter. */
const DRILLS = DRILL_POOL.map((v) => { const book = bookOf(v.ref); return { ...v, book, at: BOOKS.findIndex(([b]) => b === book) }; });
function sword(lots: Lots): Q[] {
  return lots.pick(DRILLS, ROUNDS).map((v, i) => {
    const others = DRILLS.filter((o) => o.book !== v.book);
    const near = others.filter((o) => Math.abs(o.at - v.at) <= 8);
    const wrong: string[] = [];
    for (const o of lots.shuffle(i >= 5 && near.length >= 8 ? near : others)) { if (wrong.length === 3) break; if (!wrong.some((w) => bookOf(w) === bookOf(o.ref))) wrong.push(o.ref); }
    return { q: `Where is this? "${v.text}"`, options: lots.shuffle([v.ref, ...wrong]), answer: v.ref, cite: { ref: v.ref, quote: v.text } };
  });
}
const DEAL: Record<DuelId, (l: Lots) => Q[]> = { quiz, 'who-said': whoSaid, timeline, 'book-order': books, sword };
export const duelRound = (game: DuelId, seed: number): Q[] => DEAL[game](new Lots(seed));

/** Two phones only meet if they would deal the same questions. This changes whenever the question banks do. */
export function fingerprint(parts: readonly unknown[]): number {
  let h = 2166136261;
  for (const p of parts) { const s = JSON.stringify(p); for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); }
  return h >>> 0;
}
/** Every word a question can be built from, not a sample. */
export const BANKS = [FACTS, SAID, EVENTS, GROUPS, SECTIONS, WORDS, BOOKS, DRILL_POOL] as const;
/** Raise this when the way questions are dealt changes. The sample rounds below catch most changes someone forgets to mark. */
const DEALING = 1;
export const SAMPLES = [1, 7, 99] as const;
export const bankOf = (banks: readonly unknown[]) => fingerprint([DEALING, ...banks, ...DUELS.flatMap((d) => SAMPLES.map((seed) => duelRound(d.id, seed)))]);
export const BANK = bankOf(BANKS);

/** Answers so far, by duel. A duel can be picked up again for just under two days after it was entered, which touches three
 *  dates at 30 a day, so the newest 90 always include every one that can still be played. */
export const keepRun = (all: Record<string, string>, id: string, a: string): Record<string, string> =>
  Object.fromEntries([...Object.entries(all).filter(([k]) => k !== id), [id, a]].slice(-90));

/** Answers travel as one character per question: the option's number, or "-" for none. */
export const NO_ANSWER = '-';
export const right = (qs: Q[], answers: string) => qs.map((q, i) => answers[i] !== undefined && answers[i] !== NO_ANSWER && q.options[+answers[i]] === q.answer);
export const scoreOf = (qs: Q[], answers: string) => right(qs, answers).reduce((n, ok, i) => n + (ok ? WORTH[i] : 0), 0);

// ------------------------------------------------------------------ The computer ----------
/** Runs on the phone: free, offline, no account. It guesses at the odds below, a little worse as questions get harder. */
export const BOTS = [
  { id: 'gentle', name: 'Barnabas', label: 'Gentle', note: 'The encourager. Lets you win some.', odds: 0.5 },
  { id: 'steady', name: 'Lydia', label: 'Steady', note: 'Knows her stuff.', odds: 0.72 },
  { id: 'sharp', name: 'Apollos', label: 'Sharp', note: 'Mighty in the scriptures. Good luck.', odds: 0.92 },
] as const;
export type BotId = (typeof BOTS)[number]['id'];
export function botAnswers(qs: Q[], bot: BotId, seed: number): string {
  const lots = new Lots(seed ^ 0x5eed), { odds } = BOTS.find((b) => b.id === bot)!;
  return qs.map((q, i) => {
    const knows = lots.next() < odds - (WORTH[i] - 1) * 0.08;
    const pick = knows ? q.answer : lots.draw(q.options.filter((o) => o !== q.answer));
    return String(q.options.indexOf(pick));
  }).join('');
}
