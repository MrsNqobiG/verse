// Vibe Check with other people (GAM-102 to GAM-104). Everything is worked out on this phone and forgotten when the
// game closes: only a solo result is ever kept (GAM-111).
import type { Quiz, Result } from './vibe';
import type { Lots } from './games/lots';
import { ROOMS, TRAITS, type Room, type Trait } from './games/content/vibe';

/** What a room of three or more adds up to. The trait most of them share, or "the whole body" when two are level. */
export function roomOf(quiz: Quiz, results: Result[]): Room | null {
  if (results.length < 3 || !TRAITS[quiz.id]) return null;
  const n = new Map<Trait, number>();
  for (const r of results) { const t = TRAITS[quiz.id][r.id]; n.set(t, (n.get(t) ?? 0) + 1); }
  const [a, b] = [...n].sort((x, y) => y[1] - x[1]);
  return ROOMS[!b || a[1] > b[1] ? a[0] : 'mix'];
}

/** guesses[guesser][player] = result id. One point for each one you called; nobody scores for themselves. */
export const guessScores = (players: string[], guesses: string[][], results: Result[]): [string, number][] =>
  players.map((p, g) => [p, results.filter((r, i) => i !== g && guesses[g]?.[i] === r.id).length]);

export type Said = { q: string; label: string; who: number[] };
/** Answers to read out without a name. The rarest one from each question, never one that everybody gave. */
export function whoSaid(quiz: Quiz, picks: string[][], lots: Lots, max = 4): Said[] {
  const left = lots.shuffle(quiz.questions.flatMap((q, i): Said[] => {
    const by = q.a.map(([label, id]) => ({ q: q.q, label, who: picks.flatMap((p, n) => (p[i] === id ? [n] : [])) })).filter((x) => x.who.length && x.who.length < picks.length);
    const least = Math.min(...by.map((x) => x.who.length));
    return by.filter((x) => x.who.length === least);
  }));
  // Whoever has been read out least goes next, so one person isn't up four times. One answer per question.
  const out: Said[] = [], used = picks.map(() => 0);
  const load = (s: Said) => Math.max(...s.who.map((w) => used[w]));
  while (out.length < max) {
    const open = left.filter((s) => !out.some((o) => o.q === s.q));
    if (!open.length) break;
    const next = open.reduce((a, b) => (load(b) < load(a) ? b : a));
    out.push(next); next.who.forEach((w) => used[w]++);
  }
  return out;
}
