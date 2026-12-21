// Pure engines for the solo and daily games. Screens stay thin; the logic is tested here.
import { BOOKS, normText } from '../bible';
import { Lots, daySeed } from './lots';
import { FACTS, type Cite, type Level } from './content/facts';
import { GROUPS, SECTIONS, WORDS, EVENTS, type Group, type Event } from './content/text';

// ---------- Versle (GAM-060) ----------
export type Mark = 'hit' | 'near' | 'miss';
/** Wordle-style marking with correct duplicate handling. */
export function markGuess(guess: string, answer: string): Mark[] {
  const g = guess.toUpperCase(), a = answer.toUpperCase();
  const out: Mark[] = Array(g.length).fill('miss');
  const left: Record<string, number> = {};
  for (let i = 0; i < a.length; i++) { if (g[i] === a[i]) out[i] = 'hit'; else left[a[i]] = (left[a[i]] ?? 0) + 1; }
  for (let i = 0; i < g.length; i++) if (out[i] !== 'hit' && left[g[i]]) { out[i] = 'near'; left[g[i]]--; }
  return out;
}
export const dailyWord = (d = new Date()) => WORDS[daySeed(d) % WORDS.length];
/** Spoiler-free share grid. */
export const shareGrid = (rows: Mark[][]) => rows.map((r) => r.map((m) => (m === 'hit' ? '🟪' : m === 'near' ? '🟨' : '⬛')).join('')).join('\n');

// ---------- Tribes (GAM-051) ----------
export type Puzzle = { groups: { name: string; words: string[] }[]; tiles: string[] };
const groupsOf = (word: string) => GROUPS.filter((g) => g.words.includes(word));
/** Four groups of four. A word never appears that belongs to two of the chosen groups, so every puzzle has one answer. */
export function tribesPuzzle(seed: number): Puzzle {
  const lots = new Lots(seed);
  for (let attempt = 0; attempt < 200; attempt++) {
    const chosen = lots.pick(GROUPS, 4);
    const used = new Set<string>(); const groups: Puzzle['groups'] = []; let ok = true;
    for (const g of chosen) {
      const safe = g.words.filter((w) => !used.has(w) && groupsOf(w).every((o) => o === g || !chosen.includes(o)));
      if (safe.length < 4) { ok = false; break; }
      const words = lots.pick(safe, 4); words.forEach((w) => used.add(w)); groups.push({ name: g.name, words });
    }
    if (ok) return { groups, tiles: lots.shuffle(groups.flatMap((g) => g.words)) };
  }
  throw new Error('no puzzle');
}
/** A guess of four tiles: the group it completes, "one away", or a miss. */
export function checkTribe(sel: string[], p: Puzzle): { group?: string; oneAway?: boolean } {
  for (const g of p.groups) { const n = sel.filter((w) => g.words.includes(w)).length; if (n === 4) return { group: g.name }; }
  return { oneAway: p.groups.some((g) => sel.filter((w) => g.words.includes(w)).length === 3) };
}
export const groupFor = (name: string): Group | undefined => GROUPS.find((g) => g.name === name);

// ---------- Book Order (GAM-063) ----------
export const sectionOf = (book: string) => { let i = BOOKS.findIndex(([b]) => b === book); for (const [name, n] of SECTIONS) { if (i < n) return name; i -= n; } return ''; };
export const booksIn = (section: string) => { let start = 0; for (const [name, n] of SECTIONS) { if (name === section) return BOOKS.slice(start, start + n).map(([b]) => b); start += n; } return []; };
/** A Book Order round: up to `n` consecutive books from a random point, or a whole section. */
export function bookRound(seed: number, n = 6): { title: string; answer: string[] } {
  const lots = new Lots(seed);
  const multi = SECTIONS.filter(([, c]) => c >= 4);
  const [name] = lots.draw(multi);
  const books = booksIn(name);
  const start = lots.int(Math.max(1, books.length - n + 1));
  return { title: name, answer: books.slice(start, start + n) };
}

// ---------- Timeline Sort (GAM-069) ----------
export function timelineRound(seed: number, n = 5): { title: string; answer: Event[]; shown: Event[] } {
  const lots = new Lots(seed);
  const set = lots.draw(EVENTS);
  const picked = lots.pick(set.events.map((e, i) => [e, i] as const), Math.min(n, set.events.length)).sort((a, b) => a[1] - b[1]).map(([e]) => e);
  let shown = lots.shuffle(picked);
  if (shown.every((e, i) => e === picked[i])) shown = [...picked].reverse();
  return { title: set.title, answer: picked, shown };
}
/** How many are in the right place. */
export const placed = <T,>(order: T[], answer: T[]) => order.filter((x, i) => answer[i] === x).length;

// ---------- Verse Builder (GAM-061) ----------
const bare = (w: string) => w.replace(/[^\w']/g, '').toLowerCase();
/** Is `w` the word that comes next? Punctuation and capitals don't count, and either copy of a repeated word will do. */
export const isNext = (ws: string[], at: number, w: string) => at < ws.length && bare(ws[at]) === bare(w);
/** Five off for each slip, never below zero. */
export const builderScore = (slips: number) => Math.max(0, 100 - slips * 5);
export const BUILDER_LEVELS = 4;

// ---------- Tiered Quiz (GAM-064) with questions generated from data (GAM-113) ----------
export type Q = { q: string; options: string[]; answer: string; cite?: Cite; note?: string };
const OT = 39;
/** Questions built from the book list itself: always true, no writing needed (GAM-116). */
export function dataQuestion(lots: Lots, level: Level): Q {
  const kinds = level <= 2 ? ['testament', 'after'] : ['after', 'before', 'chapters', 'testament'];
  const kind = lots.draw(kinds);
  if (kind === 'testament') {
    const i = lots.int(BOOKS.length); const b = BOOKS[i][0];
    return { q: `Is ${b} in the Old or the New Testament?`, options: ['Old Testament', 'New Testament'], answer: i < OT ? 'Old Testament' : 'New Testament', note: 'From the order of the 66 books.' };
  }
  if (kind === 'chapters') {
    const [b, n] = lots.draw(BOOKS.filter(([, c]) => c > 1));
    const opts = new Set([n]); while (opts.size < 4) opts.add(Math.max(1, n + lots.draw([-6, -4, -3, -2, -1, 1, 2, 3, 5, 8])));
    return { q: `How many chapters are in ${b}?`, options: lots.shuffle([...opts].map(String)), answer: String(n), note: 'From the chapter count of the book.' };
  }
  const after = kind === 'after';
  const i = after ? lots.int(BOOKS.length - 1) : 1 + lots.int(BOOKS.length - 1);
  const ans = BOOKS[after ? i + 1 : i - 1][0];
  const near = [-3, -2, 2, 3].map((d) => BOOKS[i + d]?.[0]).filter((x): x is string => !!x && x !== ans && x !== BOOKS[i][0]);
  const wrong = lots.pick(near, 3);
  return { q: `Which book comes ${after ? 'right after' : 'just before'} ${BOOKS[i][0]}?`, options: lots.shuffle([ans, ...wrong]), answer: ans, note: 'From the order of the 66 books.' };
}
export function factQuestion(lots: Lots, f = lots.draw(FACTS)): Q {
  return { q: f.q, options: lots.shuffle([f.a, ...f.wrong]), answer: f.a, cite: { ref: f.ref, quote: f.quote } };
}
/** A round of `n` questions at a level: mostly from the verified bank, some generated from the book list. */
export function quizRound(seed: number, level: Level, n = 8): Q[] {
  const lots = new Lots(seed);
  const pool = FACTS.filter((f) => f.level <= level && f.level >= Math.max(1, level - 2));
  const facts = lots.pick(pool, Math.min(n - 2, pool.length));
  return lots.shuffle([...facts.map((f) => factQuestion(lots, f)), ...Array.from({ length: n - facts.length }, () => dataQuestion(lots, level))]);
}

// ---------- Verse Builder (GAM-061), Speak It (GAM-062), Spot the Difference (GAM-067) ----------
export const words = (s: string) => s.replace(/[—–]/g, ' ').split(/\s+/).filter(Boolean);
/** Which word positions are hidden at each fade level (0 = all shown, 3 = all hidden). Seeded so it's stable. */
export function fadeMask(n: number, level: number, seed: number): boolean[] {
  const share = [0, 0.35, 0.7, 1][Math.min(3, Math.max(0, level))];
  const order = new Lots(seed).shuffle(Array.from({ length: n }, (_, i) => i));
  const hide = new Set(order.slice(0, Math.round(n * share)));
  return Array.from({ length: n }, (_, i) => hide.has(i));
}
const lcs = (a: string[], b: string[]) => {
  const dp = Array.from({ length: a.length + 1 }, () => new Array<number>(b.length + 1).fill(0));
  for (let i = a.length - 1; i >= 0; i--) for (let j = b.length - 1; j >= 0; j--) dp[i][j] = a[i] === b[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
  return dp;
};
const nw = (s: string) => normText(s).split(' ').filter(Boolean);
/** Speak It score: share of the verse's words said in order (0–100). Forgiving of punctuation and case. */
export function recall(said: string, verse: string): number {
  const a = nw(said), b = nw(verse); if (!b.length) return 0;
  return Math.round((lcs(a, b)[0][0] / b.length) * 100);
}
/** Word positions in `b` that differ from `a` (Spot the Difference). */
export function changedWords(a: string, b: string): number[] {
  const A = nw(a), Bw = words(b), B = Bw.map((w) => normText(w));
  const dp = lcs(A, B); const keep = new Set<number>(); let i = 0, j = 0;
  while (i < A.length && j < B.length) { if (A[i] === B[j]) { keep.add(j); i++; j++; } else if (dp[i + 1][j] >= dp[i][j + 1]) i++; else j++; }
  return Bw.map((_, k) => k).filter((k) => !keep.has(k) && B[k]);
}
