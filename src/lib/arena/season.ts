// Seasons (GAM-008): a week from Monday to Sunday, UTC, the same for the whole world. firestore.rules work out the same
// numbers from the server's clock, so a phone with the wrong date can't write into another week.
import { DUELS, keyOf, type DuelId } from './duel';

const DAY = 864e5;
export const dayNo = (t = Date.now()) => Math.floor(t / DAY);
export const weekNo = (t = Date.now()) => Math.floor((dayNo(t) + 3) / 7); // 1 Jan 1970 was a Thursday
export const weekId = (n = weekNo()) => `w${n}`;
export const weekEnds = (n = weekNo()) => ((n + 1) * 7 - 3) * DAY;
/** The Nations Cup: a new game every week, countries on the table. Points and pride only (LEG-031). */
export const cupGame = (n = weekNo()): DuelId => DUELS[n % DUELS.length].id;

/** Points for a finished duel. firestore.rules award exactly these. */
export const AWARD = { win: 5, draw: 3, loss: 1, solo: 1 } as const;
/** Results that count towards the boards each day, so nobody can grind their way up. */
export const DAILY_CAP = 10;
export const DUELS_A_DAY = 30;
export const outcome = (mine: number, theirs: number): 'win' | 'draw' | 'loss' => (mine > theirs ? 'win' : mine < theirs ? 'loss' : 'draw');

/** Divisions by all-time points, named after the quiz levels (GAM-003). They only ever go up. */
export const DIVISIONS = [['Seed', 0], ['Sprout', 25], ['Root', 100], ['Branch', 300], ['Cedar', 800]] as const;
export function division(points: number) {
  const i = DIVISIONS.filter(([, need]) => points >= need).length - 1;
  const next = DIVISIONS[i + 1];
  return { name: DIVISIONS[i][0], next: next?.[0], toGo: next ? next[1] - points : 0, share: next ? (points - DIVISIONS[i][1]) / (next[1] - DIVISIONS[i][1]) : 1 };
}
export type Pts = Record<string, number>;
export const ptsFor = (p: Pts | undefined, board: string) => p?.[board === 'all' ? 'all' : keyOf(board)] ?? 0;

/** Fair to small countries: points for each player, once enough people play for it to mean something. */
export const MIN_PLAYERS = 3;
export type Land = { cc: string; pts: Pts; n: number };
export function rankLands(lands: Land[], board: string, by: 'total' | 'each') {
  const val = (l: Land) => (by === 'total' ? ptsFor(l.pts, board) : ptsFor(l.pts, board) / Math.max(1, l.n));
  return lands.filter((l) => ptsFor(l.pts, board) > 0 && (by === 'total' || l.n >= MIN_PLAYERS)).map((l) => ({ ...l, value: Math.round(val(l) * 10) / 10 }))
    .sort((a, b) => b.value - a.value || a.cc.localeCompare(b.cc));
}
/** Same points, same place: 1, 2, 2, 4. */
export const places = (values: number[]) => values.map((v) => 1 + values.filter((x) => x > v).length);

/** Study by country (STU-105): totals only, and never a country so small that the number is really one person. */
export type StudyLand = { cc: string; min: number; n: number };
export const STUDY_CAP = 240;
export const studyBoard = (rows: StudyLand[]) => rows.filter((r) => r.n >= MIN_PLAYERS && r.min > 0).sort((a, b) => b.min - a.min || a.cc.localeCompare(b.cc));
export const hours = (min: number) => (min < 60 ? `${min} min` : `${(min / 60).toLocaleString(undefined, { maximumFractionDigits: 1 })} hours`);
