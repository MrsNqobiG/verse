// Engines for the big games: Bible Quiz Night (GAM-024), Bible Bingo (GAM-025), Armour of God (GAM-022),
// Wolves in Sheep's Clothing (GAM-023) and Holy Moly (GAM-020). Every question comes from content that is already
// checked against the KJV (content.test.ts) or generated from open data (datagames). Nothing here is typed by hand.
import { Lots } from './lots';
import { FACTS, type Cat, type Level } from './content/facts';
import { SAID, MEMORY } from './content/text';
import { PROMPTS, ANSWERS_CHURCH, ANSWERS_BIBLE, EXPANSIONS } from './content/party';
import { PLACE_DATA } from './datagames';

export type Q = { q: string; a: string; options: string[]; ref: string; quote: string; level: Level };
const opts = (lots: Lots, a: string, wrong: string[]) => lots.shuffle([a, ...wrong.slice(0, 3)]);

// ------------------------------------------------------------------ The question bank ----------
export type Topic = 'ot' | 'gospels' | 'people' | 'places' | 'said' | 'verse';
export const TOPIC_NAME: Record<Topic, string> = { ot: 'Old Testament', gospels: 'Gospels', people: 'Bible People', places: 'Places', said: 'Who Said It?', verse: 'Finish the Verse' };
function factQs(lots: Lots, cats: Cat[], max: Level): Q[] {
  return FACTS.filter((f) => cats.includes(f.cat) && f.level <= max).map((f) => ({ q: f.q, a: f.a, options: opts(lots, f.a, f.wrong), ref: f.ref, quote: f.quote, level: f.level }));
}
function saidQs(lots: Lots): Q[] {
  return SAID.map((s) => ({ q: `Who said: “${s.line}”`, a: s.name, options: opts(lots, s.name, s.wrong), ref: s.ref, quote: s.quote, level: 2 as Level }));
}
/** A place verse with the name blanked out; the other choices are places not mentioned in the verse. */
function placeQs(lots: Lots): Q[] {
  const all = PLACE_DATA.places;
  return all.map((p) => {
    const wrong = lots.shuffle(all.filter((o) => o.name !== p.name && !p.text.includes(o.name))).slice(0, 3).map((o) => o.name);
    return { q: `Which place fills the gap? “${p.text.split(p.name).join('_____')}”`, a: p.name, options: opts(lots, p.name, wrong), ref: p.ref, quote: p.text.slice(0, 60), level: 3 as Level };
  });
}
/** The second half of a memory verse, against the second halves of others. */
function verseQs(lots: Lots): Q[] {
  const halves = MEMORY.map((m) => { const w = m.quote.split(' '); const k = Math.ceil(w.length / 2); return { m, first: w.slice(0, k).join(' '), second: w.slice(k).join(' ') }; }).filter((h) => h.second.split(' ').length >= 2);
  return halves.map((h) => ({ q: `Finish the verse (${h.m.ref}): “${h.first} …”`, a: h.second, options: opts(lots, h.second, lots.shuffle(halves.filter((o) => o !== h && o.second !== h.second)).map((o) => o.second)), ref: h.m.ref, quote: h.m.quote, level: 2 as Level }));
}
export function bank(seed: number, topic: Topic, max: Level = 5): Q[] {
  const lots = new Lots(seed);
  const qs = topic === 'said' ? saidQs(lots) : topic === 'places' ? placeQs(lots) : topic === 'verse' ? verseQs(lots)
    : factQs(lots, topic === 'ot' ? ['ot'] : topic === 'gospels' ? ['gospels', 'church'] : ['people', 'places'], max);
  return lots.shuffle(qs);
}

// ------------------------------------------------------------------ Bible Quiz Night ----------
export type QuizRound = { title: string; topic: Topic; qs: Q[] };
export function quizNight(seed: number, perRound = 5, level: Level = 5): { rounds: QuizRound[]; final: Q } {
  const topics: Topic[] = ['ot', 'said', 'places', 'gospels', 'verse'];
  const rounds = topics.map((t, i) => ({ title: `Round ${i + 1}: ${TOPIC_NAME[t]}`, topic: t, qs: bank(seed + i, t, level).slice(0, perRound) }));
  const used = new Set(rounds.flatMap((r) => r.qs.map((q) => q.q)));
  const final = bank(seed + 99, 'people', 5).filter((q) => !used.has(q.q)).sort((a, b) => b.level - a.level)[0];
  return { rounds, final };
}
/** Points for a round: one a question, doubled if that team played its joker on it. */
export const roundPoints = (correct: number, joker: boolean) => correct * (joker ? 2 : 1);
/** The final wager: win or lose up to everything you have. */
export const settleWager = (score: number, wager: number, right: boolean) => { const w = Math.max(0, Math.min(score, Math.round(wager))); return right ? score + w : score - w; };

// ------------------------------------------------------------------ Bible Bingo ----------
export type BingoCall = { clue: string; a: string; ref: string; quote: string };
export const BINGO_CALLS: BingoCall[] = FACTS.filter((f) => f.clue).map((f) => ({ clue: f.clue!, a: f.a, ref: f.ref, quote: f.quote }));
export const BINGO_ANSWERS = [...new Set(BINGO_CALLS.map((c) => c.a))];
export const FREE = 12; // the centre square
export type Pattern = 'line' | 'cross' | 'ark';
export const PATTERN_NAME: Record<Pattern, string> = { line: 'Any line', cross: 'The cross', ark: 'Full Ark' };
/** A 5 x 5 card, the same every time for the same game code and name. Index 12 is free. */
export function bingoCard(seed: number, name: string): string[] {
  let h = seed >>> 0; for (const ch of name.toLowerCase()) h = Math.imul(h ^ ch.charCodeAt(0), 16777619) >>> 0;
  const a = new Lots(h).shuffle(BINGO_ANSWERS).slice(0, 24);
  return [...a.slice(0, FREE), 'FREE', ...a.slice(FREE)];
}
/** The caller's order for a game code: every clue once. */
export const callOrder = (seed: number) => new Lots(seed ^ 0x5bd1e995).shuffle(BINGO_CALLS);
const LINES = [...[0, 1, 2, 3, 4].map((r) => [0, 1, 2, 3, 4].map((c) => r * 5 + c)), ...[0, 1, 2, 3, 4].map((c) => [0, 1, 2, 3, 4].map((r) => r * 5 + c)), [0, 6, 12, 18, 24], [4, 8, 12, 16, 20]];
const CROSS = [...new Set([10, 11, 12, 13, 14, 2, 7, 17, 22])];
export function hasPattern(marked: Set<number>, p: Pattern) {
  const m = new Set([...marked, FREE]);
  if (p === 'line') return LINES.some((l) => l.every((i) => m.has(i)));
  if (p === 'cross') return CROSS.every((i) => m.has(i));
  return m.size === 25;
}
/** Check a claim: every marked square must have been called, and the pattern complete. Returns the call it was won on. */
export function checkClaim(card: string[], marked: Set<number>, calls: BingoCall[], p: Pattern): { ok: boolean; wrong: number[]; at: number } {
  const wrong: number[] = []; let at = 0;
  for (const i of marked) { if (i === FREE) continue; const k = calls.findIndex((c) => c.a === card[i]); if (k < 0) wrong.push(i); else at = Math.max(at, k + 1); }
  return { ok: !wrong.length && hasPattern(marked, p), wrong, at };
}
/** A short code people can read out: four letters, no lookalikes. */
const CODE = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
export const codeOf = (seed: number) => Array.from({ length: 4 }, (_, i) => CODE[Math.floor(seed / CODE.length ** i) % CODE.length]).join('');
const PATTERNS = Object.keys(PATTERN_NAME) as Pattern[];
/** The code carries the pattern too, so every phone that joins plays for the same one as the caller. */
export const bingoSeed = (seed: number, p: Pattern) => { const s = seed % CODE.length ** 4; return s - (s % PATTERNS.length) + PATTERNS.indexOf(p); };
export const patternOf = (seed: number): Pattern => PATTERNS[seed % PATTERNS.length];
export const seedOf = (code: string) => code.toUpperCase().split('').reduce((s, ch, i) => s + Math.max(0, CODE.indexOf(ch)) * CODE.length ** i, 0);

// ------------------------------------------------------------------ Armour of God ----------
export type Piece = { id: Topic; name: string };
/** Ephesians 6:14–17, one piece per category. */
export const ARMOUR: Piece[] = [
  { id: 'ot', name: 'Belt of truth' }, { id: 'people', name: 'Breastplate of righteousness' }, { id: 'gospels', name: 'Shoes of the gospel of peace' },
  { id: 'said', name: 'Shield of faith' }, { id: 'places', name: 'Helmet of salvation' }, { id: 'verse', name: 'Sword of the Spirit' },
];
export type Armour = { pieces: Topic[][]; turn: number; winner?: number; asked: Record<Topic, number> };
export const armourStart = (players: number): Armour => ({ pieces: Array.from({ length: players }, () => []), turn: 0, asked: { ot: 0, people: 0, gospels: 0, said: 0, places: 0, verse: 0 } });
/** Answer a question in a category: right earns that piece (if new) and keeps the turn; wrong passes it. */
export function armourAnswer(g0: Armour, topic: Topic, right: boolean): Armour {
  const g: Armour = { ...g0, pieces: g0.pieces.map((p) => [...p]), asked: { ...g0.asked, [topic]: g0.asked[topic] + 1 } };
  if (right) { if (!g.pieces[g.turn].includes(topic)) g.pieces[g.turn].push(topic); if (g.pieces[g.turn].length === 6) g.winner = g.turn; }
  else g.turn = (g.turn + 1) % g.pieces.length;
  return g;
}

// ------------------------------------------------------------------ Wolves in Sheep's Clothing ----------
export type Role = 'sheep' | 'wolf' | 'shepherd' | 'watchman';
export const ROLE_NAME: Record<Role, string> = { sheep: 'Sheep', wolf: 'Wolf in sheep’s clothing', shepherd: 'Shepherd', watchman: 'Watchman' };
export const ROLE_TEXT: Record<Role, string> = {
  sheep: 'Find the wolves before they scatter the flock. You have no night job: just a good nose.',
  wolf: 'Blend in. Each night, you and any other wolves choose someone to lead astray. By day, act shocked.',
  shepherd: 'Each night, pick someone to keep safe, yourself included. The wolves cannot touch them.',
  watchman: 'Each night, pick someone. You will see whether they are a wolf. Use it wisely.',
};
export type Wolves = { roles: Role[]; alive: boolean[]; night: number };
export const wolfCount = (n: number) => (n >= 9 ? 3 : n >= 7 ? 2 : 1);
export function wolvesDeal(seed: number, n: number): Wolves {
  const roles: Role[] = [...Array(wolfCount(n)).fill('wolf'), 'shepherd', 'watchman'];
  while (roles.length < n) roles.push('sheep');
  return { roles: new Lots(seed).shuffle(roles), alive: Array(n).fill(true), night: 1 };
}
/** Resolve a night: the wolves' pick is led astray unless the shepherd guarded them. */
export function nightFalls(g: Wolves, wolfPick: number, guard: number): { g: Wolves; lost: number | null } {
  if (wolfPick === guard || !g.alive[wolfPick]) return { g: { ...g, night: g.night + 1 }, lost: null };
  const alive = [...g.alive]; alive[wolfPick] = false; return { g: { ...g, alive, night: g.night + 1 }, lost: wolfPick };
}
/** The day's vote: the most votes leaves; a tie means nobody does. */
export function dayVote(g: Wolves, votes: number[]): { g: Wolves; out: number | null } {
  const tally = new Map<number, number>(); for (const v of votes) if (v >= 0) tally.set(v, (tally.get(v) ?? 0) + 1);
  const sorted = [...tally.entries()].sort((a, b) => b[1] - a[1]);
  if (!sorted.length || (sorted[1] && sorted[1][1] === sorted[0][1])) return { g, out: null };
  const alive = [...g.alive]; alive[sorted[0][0]] = false; return { g: { ...g, alive }, out: sorted[0][0] };
}
export function wolvesWinner(g: Wolves): 'flock' | 'wolves' | null {
  const wolves = g.roles.filter((r, i) => r === 'wolf' && g.alive[i]).length, others = g.alive.filter(Boolean).length - wolves;
  if (!wolves) return 'flock'; if (wolves >= others) return 'wolves'; return null;
}

// ------------------------------------------------------------------ Holy Moly ----------
export type Deck = 'church' | 'bible' | string;
export type HCard = { text: string; ref?: string; quote?: string; blank?: boolean };
export function holyDeck(seed: number, decks: Deck[]): { prompts: string[]; answers: HCard[] } {
  const lots = new Lots(seed);
  const prompts = [...PROMPTS, ...decks.flatMap((d) => EXPANSIONS[d] ?? [])];
  const answers: HCard[] = [...(decks.includes('church') ? ANSWERS_CHURCH.map((text) => ({ text })) : []), ...(decks.includes('bible') ? ANSWERS_BIBLE.map((a) => ({ text: a.text, ref: a.cite?.ref, quote: a.cite?.quote })) : [])];
  return { prompts: lots.shuffle(prompts), answers: lots.shuffle(answers) };
}
/** Hands of five, plus one write-in blank each round (Quiplash-style). */
export const HAND = 5;
/** Next card for a hand: the deck recycles once it runs out, skipping anything already in that hand. */
export function holyDraw(answers: HCard[], pile: number, hand: HCard[]): [HCard, number] {
  for (let k = 0; k < answers.length; k++) { const c = answers[(pile + k) % answers.length]; if (!hand.some((h) => h.text === c.text)) return [c, pile + k + 1]; }
  return [answers[pile % answers.length], pile + 1];
}
/** Deal round-robin so every hand is full, however many players and however small the deck. */
export function holyDeal(answers: HCard[], players: number): { hands: HCard[][]; pile: number } {
  const hands: HCard[][] = Array.from({ length: players }, () => []); let pile = 0;
  for (let r = 0; r < HAND; r++) for (const h of hands) { const [c, p] = holyDraw(answers, pile, h); h.push(c); pile = p; }
  return { hands, pile };
}
export const fillPrompt = (prompt: string, answer: string) => (prompt.includes('___') ? prompt.replace('___', answer.replace(/\.$/, '')) : `${prompt} ${answer}`);
