// Game Night (GAM-004): a few games in a row for the same people, scored as one evening. Everything stays on this phone.
import { award, podiumOrder, type Table } from './party';
import { Lots } from './lots';
import { AWARDS, COMEBACK, FOR_EVERYONE, SEATS, SLOTS, UNSCORED, type SlotId } from './content/night';

export const NIGHT_KEY = 'games:night';
export const SIDES = ['Gold', 'Violet'] as const;
export type Stop = { slot: SlotId; id: string; done?: 'played' | 'skipped'; points?: Table; top?: string[] };
export type Night = { names: string[]; seed: number; stops: Stop[]; begun: boolean; sides?: Record<string, 0 | 1>; over?: boolean };
type Ending = { winners?: string[]; lowWins?: boolean };

const fits = (id: string, players: number) => players >= SEATS[id][0] && players <= SEATS[id][1];
/** The games that could fill a slot for this many people. Never empty for 2 to 10 (tested). */
export const choices = (slot: SlotId, players: number) => SLOTS.find((s) => s.id === slot)!.games.filter((g) => fits(g, players));

/** Three games or five, always in the order icebreaker, competitive, chaos, funny, closer. */
export function buildNight(names: string[], length: 3 | 5, seed: number): Night {
  const l = new Lots(seed), slots = SLOTS.filter((s) => length === 5 || s.id === 'ice' || s.id === 'chaos' || s.id === 'funny');
  return { names, seed, begun: false, stops: slots.map((s) => ({ slot: s.id, id: l.draw(choices(s.id, names.length)) })) };
}
/** The next game that fits this slot, round and round. */
export function swap(n: Night, i: number): Night {
  const s = n.stops[i], all = choices(s.slot, n.names.length), id = all[(all.indexOf(s.id as never) + 1) % all.length];
  return { ...n, stops: n.stops.map((x, j) => (j === i ? { slot: x.slot, id } : x)) };
}
export const drop = (n: Night, i: number): Night => (n.stops.length > 1 ? { ...n, stops: n.stops.filter((_, j) => j !== i) } : n);
/** Two sides, as even as the numbers allow. */
export function pickSides(n: Night, on: boolean): Night {
  if (!on) { const { sides: _none, ...rest } = n; void _none; return rest; }
  return { ...n, sides: Object.fromEntries(new Lots(n.seed + 1).shuffle(n.names).map((p, i) => [p, (i % 2) as 0 | 1])) };
}
/** The game up next, or -1 when the evening is done. */
export const upNext = (n: Night) => (n.over ? -1 : n.stops.findIndex((s) => !s.done));

const PLACES = [5, 3, 2];
/** Games score in lamps, laps and leftover cards, so the evening counts places instead: 5, 3, 2, and 1 for playing.
 *  People who are level share the place. */
export function placePoints(scores: [string, number][], end: Ending = {}): Table {
  const { ranked, top } = podiumOrder(scores, end);
  const better = (a: number, b: number) => (end.lowWins ? a < b : a > b);
  return Object.fromEntries(ranked.map(([name, pts]) => {
    const ahead = top.includes(name) ? 0 : ranked.filter(([o, p]) => o !== name && (top.includes(o) || better(p, pts))).length;
    return [name, PLACES[ahead] ?? 1];
  }));
}
/** A game's final scores, added once. Scores for anyone who isn't at this night (the computer, a solo try) don't count. */
export function record(n: Night, i: number, scores: [string, number][], end: Ending = {}): Night {
  if (!n.stops[i] || n.stops[i].done || scores.length !== n.names.length || !scores.every(([p]) => n.names.includes(p))) return n;
  const points = placePoints(scores, end), top = podiumOrder(scores, end).top;
  return { ...n, stops: n.stops.map((s, j) => (j === i ? { ...s, done: 'played', points, top } : s)) };
}
export const finish = (n: Night, i: number, how: 'played' | 'skipped'): Night => ({ ...n, stops: n.stops.map((s, j) => (j === i && !s.done ? { ...s, done: how } : s)) });

/** Everyone's total so far, best first. `upTo` stops early, for working out who climbed. */
export function standings(n: Night, upTo = n.stops.length): [string, number][] {
  const start: Table = Object.fromEntries(n.names.map((p) => [p, 0]));
  const all = n.stops.slice(0, upTo).reduce((t, s) => Object.entries(s.points ?? {}).reduce((x, [p, v]) => award(x, [p], v), t), start);
  return n.names.map((p): [string, number] => [p, all[p]]).sort((a, b) => b[1] - a[1]);
}
/** Sides are compared by points per person, so the smaller side isn't behind before it starts. */
export function sideScores(n: Night): [string, number][] {
  const all = Object.fromEntries(standings(n));
  return SIDES.map((name, s): [string, number] => { const who = n.names.filter((p) => n.sides?.[p] === s); return [name, who.reduce((t, p) => t + all[p], 0) / Math.max(who.length, 1)]; });
}
/** Two decimal places always tell two sides of five or fewer apart. */
export const each = (points: number) => Math.round(points * 100) / 100;
const scored = (n: Night) => n.stops.some((s) => s.points);
export const mvps = (n: Night) => { const s = standings(n); return scored(n) ? s.filter(([, p]) => p === s[0][1]).map(([p]) => p) : []; };

/** Whoever climbed the most places since the first game, if anyone climbed at least two. */
export function comeback(n: Night): string | null {
  const first = n.stops.findIndex((s) => s.points), rank = (s: [string, number][], p: string) => { const mine = s.find(([x]) => x === p)![1]; return s.filter(([, v]) => v > mine).length; };
  if (first < 0) return null;
  const then = standings(n, first + 1), now = standings(n);
  const [who, up] = n.names.map((p): [string, number] => [p, rank(then, p) - rank(now, p)]).sort((a, b) => b[1] - a[1])[0];
  return up >= 2 ? who : null;
}
/** One award each, and nobody left out. */
export function awards(n: Night): [name: string, title: string][] {
  const best = mvps(n), climbed = comeback(n), used = new Set<string>(), spare = new Lots(n.seed + 2).shuffle(FOR_EVERYONE);
  return standings(n).map(([p]) => {
    if (best.includes(p)) return [p, 'MVP'];
    if (p === climbed) return [p, COMEBACK];
    const won = n.stops.find((s) => s.top?.includes(p) && !used.has(s.id));
    if (won) { used.add(won.id); return [p, AWARDS[won.id]]; }
    return [p, spare.pop()!];
  });
}
export const isScored = (id: string) => !UNSCORED.has(id);

/** What was saved, if it still makes sense. A night from an older version of the app is dropped, not guessed at. */
export function readNight(v: unknown): Night | null {
  const n = v as Night | null; if (!n || typeof n !== 'object') return null;
  const names = n.names, here = (p: unknown) => names.includes(p as string);
  if (!Array.isArray(names) || names.length < 2 || !names.every((p) => typeof p === 'string') || !Number.isFinite(n.seed) || typeof n.begun !== 'boolean') return null;
  const table = (t: unknown, right: (x: unknown) => boolean) => t === undefined || (!!t && typeof t === 'object' && Object.entries(t).every(([p, x]) => here(p) && right(x)));
  const stop = (s: Stop) => !!s && SLOTS.some((x) => x.id === s.slot) && typeof s.id === 'string' && Object.hasOwn(SEATS, s.id)
    && (s.done === undefined || s.done === 'played' || s.done === 'skipped') && table(s.points, Number.isFinite) && (s.top === undefined || (Array.isArray(s.top) && s.top.every(here)));
  return Array.isArray(n.stops) && n.stops.length > 0 && n.stops.every(stop) && table(n.sides, (x) => x === 0 || x === 1) ? n : null;
}
