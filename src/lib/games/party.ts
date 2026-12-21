// Pure rules for the party games (GAM-042 to GAM-059). Screens pass the phone; the scoring lives here, tested.
import { normText } from '../bible';
import { Lots } from './lots';
import { FACTS, MYTHS, type Cite } from './content/facts';
import { PLACES, type Place } from './content/party';
import { GROUPS, WORDS } from './content/text';

// ---------- Shared scoring ----------
export type Table = Record<string, number>;
const own = (s: Table, n: string) => (Object.hasOwn(s, n) ? s[n] : 0);
/** Add `n` points to each of these players. Returns a new table. */
export function award(s: Table, names: string[], n = 1): Table { const o = { ...s }; for (const x of names) o[x] = own(o, x) + n; return o; }
/** Add a round's points or votes (a table, or tally()'s pairs) to the running totals, for these players only. */
export function addRound(total: Table, round: Table | [string, number][], players: string[]): Table {
  const r = Array.isArray(round) ? Object.fromEntries(round) : round;
  return Object.fromEntries(players.map((p) => [p, own(total, p) + own(r, p)]));
}
/** The end-of-game order (GAM-008): named winners first (games not won on points), then by score. Everyone level with
 *  the top score shares the win. `allTied` means nobody lost. */
export function podiumOrder<S extends [string, number]>(scores: S[], { winners, lowWins }: { winners?: string[]; lowWins?: boolean } = {}) {
  const won = (n: string) => (winners?.includes(n) ? 0 : 1);
  const ranked = [...scores].sort((a, b) => won(a[0]) - won(b[0]) || (lowWins ? a[1] - b[1] : b[1] - a[1]));
  const top = winners?.length ? winners : ranked.filter((x) => x[1] === ranked[0]?.[1]).map(([n]) => n);
  return { ranked, top, others: ranked.map(([n]) => n).filter((n) => !top.includes(n)), allTied: top.length === ranked.length };
}
/** The same players in the same order round the room, starting with `first` (GAM-018: loser goes first). */
export const startingWith = (names: string[], first: string) => { const i = Math.max(0, names.indexOf(first)); return [...names.slice(i), ...names.slice(0, i)]; };

// ---------- Never Have I Ever: lamps of oil (A.10) ----------
/** Each "I have" burns one lamp. Returns the new lamps. */
export const burnLamps = (lamps: Record<string, number>, have: string[]) => Object.fromEntries(Object.entries(lamps).map(([n, l]) => [n, have.includes(n) ? Math.max(0, l - 1) : l]));
/** Last person with a lit lamp wins; if everyone goes out at once, the ones who were lit before share it. */
export function lampWinner(before: Record<string, number>, after: Record<string, number>): string[] | null {
  const lit = Object.keys(after).filter((n) => after[n] > 0);
  if (lit.length === 1) return lit;
  if (lit.length === 0) return Object.keys(before).filter((n) => before[n] > 0);
  return null;
}

// ---------- Flock Mentality (GAM-052) ----------
const key = (s: string) => normText(s).replace(/^(the|a|an) /, '').replace(/s$/, '');
/** The biggest group of matching answers scores a point each (a tie for biggest scores nobody). Anyone alone in their
 *  answer, when exactly one person is, takes the lost sheep. */
export function flock(answers: Record<string, string>): { flock: string[]; points: string[]; sheep: string | null; groups: string[][] } {
  const by = new Map<string, string[]>();
  for (const [name, a] of Object.entries(answers)) { const k = key(a); if (!k) continue; by.set(k, [...(by.get(k) ?? []), name]); }
  const groups = [...by.values()].sort((a, b) => b.length - a.length);
  const top = groups[0]?.length ?? 0;
  const tied = groups.filter((g) => g.length === top).length > 1;
  const points = !tied && top > 1 ? groups[0] : [];
  const loners = groups.filter((g) => g.length === 1);
  return { flock: groups[0] ?? [], points, sheep: loners.length === 1 && groups.length > 1 ? loners[0][0] : null, groups };
}

// ---------- Martha or Mary (GAM-053, A.13) ----------
/** Points by how close the team's needle (0–100) is to the hidden target. */
export const spectrumPoints = (target: number, guess: number) => { const d = Math.abs(target - guess); return d <= 5 ? 4 : d <= 12 ? 3 : d <= 20 ? 2 : 0; };

// ---------- Voting (Most Likely To, Announcements Improv, Sermon in 5 Words) ----------
export function tally(votes: string[]): [string, number][] {
  const c = new Map<string, number>(); for (const v of votes) c.set(v, (c.get(v) ?? 0) + 1);
  return [...c].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
}

// ---------- Stranger in the Camp (GAM-054) ----------
export function stranger(players: string[], seed: number): { place: Place; stranger: string; first: string } {
  const l = new Lots(seed); return { place: l.draw(PLACES), stranger: l.draw(players), first: l.draw(players) };
}

/** Points for a round. Voted out: a point each to everyone else. Got away: two to the stranger. A stranger who guesses the
 *  place wins the same two; a wrong guess gives them up. */
export type CampEnd = 'caught' | 'away' | 'guessed' | 'missed';
export const campPoints = (end: CampEnd, who: string, players: string[], pts: Table): Table =>
  end === 'away' || end === 'guessed' ? award(pts, [who], 2) : award(pts, players.filter((p) => p !== who));

// ---------- Two Truths and a Lie (GAM-043, A.11) ----------
export type Statement = { text: string; truth: boolean; cite?: Cite; fix?: string };
export function twoTruths(seed: number): Statement[] {
  const l = new Lots(seed);
  const truths = l.pick(FACTS, 2).map((f) => ({ text: f.truth, truth: true, cite: { ref: f.ref, quote: f.quote } }));
  const m = l.draw(MYTHS);
  return l.shuffle([...truths, { text: m.lie, truth: false, fix: m.fix, cite: m.ref ? { ref: m.ref, quote: m.quote! } : undefined }]);
}
/** A fake that is really the answer would give the game away (and leave its writer nothing to pick). */
export const isTruth = (fake: string, truth: string) => normText(fake) === normText(truth);
/** Bluff Mode: +2 for finding the truth, +1 to a faker for each player their fake fooled. */
export function bluffScores(picks: Record<string, string>, fakes: Record<string, string>, truth: string): Record<string, number> {
  const s: Record<string, number> = Object.fromEntries(Object.keys(picks).map((n) => [n, 0]));
  const t = normText(truth);
  for (const [who, pick] of Object.entries(picks)) {
    if (normText(pick) === t) s[who] += 2;
    else for (const [faker, fake] of Object.entries(fakes)) if (faker !== who && normText(fake) === normText(pick)) s[faker] = (s[faker] ?? 0) + 1;
  }
  return s;
}

// ---------- Spies of Canaan (GAM-050): two teams, one-word clues, a grid of Bible words ----------
export type Team = 'gold' | 'violet';
export type Role = Team | 'camp' | 'jericho';
export type Grid = { words: string[]; key: Role[]; first: Team };
export const SPY_WORDS = [...new Set([...WORDS.map((w) => w.word[0] + w.word.slice(1).toLowerCase()), ...GROUPS.flatMap((g) => g.words)].filter((w) => !/\d/.test(w) && w.length <= 11))];
/** 25 words: 9 for the starting team, 8 for the other, 7 camp (neutral), 1 Jericho (touch it and lose). */
export function spyGrid(seed: number): Grid {
  const l = new Lots(seed); const first: Team = l.draw(['gold', 'violet'] as const); const second: Team = first === 'gold' ? 'violet' : 'gold';
  const key = l.shuffle<Role>([...Array(9).fill(first), ...Array(8).fill(second), ...Array(7).fill('camp'), 'jericho']);
  return { words: l.pick(SPY_WORDS, 25), key, first };
}
/** Who has won. Opening Jericho loses it for the team that opened it (`by`). */
export function spyStatus(g: Grid, open: number[], by?: Team): { winner?: Team; left: Record<Team, number>; jericho: boolean } {
  const left = { gold: 0, violet: 0 } as Record<Team, number>;
  g.key.forEach((r, i) => { if ((r === 'gold' || r === 'violet') && !open.includes(i)) left[r]++; });
  if (open.includes(g.key.indexOf('jericho'))) return { winner: by ? (by === 'gold' ? 'violet' : 'gold') : undefined, left, jericho: true };
  if (left.gold === 0) return { winner: 'gold', left, jericho: false };
  if (left.violet === 0) return { winner: 'violet', left, jericho: false };
  return { left, jericho: false };
}
