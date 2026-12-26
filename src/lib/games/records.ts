// Points, badges, rivalries and cosmetics (GAM-008, GAM-017, GAM-019). Points and badges only: nothing of value,
// nothing to buy, no loot boxes (LEG-031). Stored on this phone like everything else (local-first). If the person turns
// sync on, their own progress is backed up (progress.ts); the names typed into a game, and the wins and rivalries tied
// to them, are other people's and stay on this phone. Names here are nicknames, not accounts.
import { RECORDS_KEY } from './progress';

export type Records = {
  plays: Record<string, number>; // game id → games finished
  wins: Record<string, number>; // player name → wins (all games)
  h2h: Record<string, [number, number]>; // "game|a|b" (a < b) → [a's wins, b's wins]
  badges: string[];
  daily: Record<string, string[]>; // game id → days played (yyyy-mm-dd)
  points: number; // bragging points from predictions and story time (GAM-014, GAM-090)
  back: string; // chosen card back / board skin
};
const KEY = `verse:${RECORDS_KEY}`, PEOPLE = 'verse:games:people';
/** A table with no inherited keys, so a player called "constructor" starts from nothing like everyone else. */
const table = <T>(o?: Record<string, T>): Record<string, T> => Object.assign(Object.create(null) as Record<string, T>, o);
const stored = (key: string): Partial<Records> => { try { return JSON.parse(localStorage.getItem(key) ?? '{}') ?? {}; } catch { return {}; } };
/** A fresh copy every time: nothing a game changes leaks into the next read. */
export function readRecords(): Records {
  const mine = stored(KEY), people = stored(PEOPLE);
  return {
    plays: table(mine.plays), badges: [...(mine.badges ?? [])], daily: table(mine.daily), points: mine.points ?? 0, back: mine.back ?? 'linen',
    // Records from before the split kept the names in one place; the next save moves them.
    wins: table(people.wins ?? mine.wins), h2h: table(people.h2h ?? mine.h2h),
  };
}
/** Returns false, with nothing changed, if the phone would not store it (full, or private browsing). */
function save(r: Records): boolean {
  const { wins, h2h, ...mine } = r;
  let before: string | null = null;
  try {
    before = localStorage.getItem(PEOPLE);
    localStorage.setItem(PEOPLE, JSON.stringify({ wins, h2h }));
    localStorage.setItem(KEY, JSON.stringify(mine));
  } catch {
    try { if (before === null) localStorage.removeItem(PEOPLE); else localStorage.setItem(PEOPLE, before); } catch { /* storage blocked altogether */ }
    return false;
  }
  window.dispatchEvent(new CustomEvent('verse-store', { detail: RECORDS_KEY }));
  return true;
}

export const BADGES: Record<string, string> = {
  first: 'First game night',
  ten: 'Ten games in',
  fifty: 'Fifty games. Bring a cushion.',
  allrounder: 'Played five different games',
  streak3: 'Three days in a row',
  streak7: 'A whole week of dailies',
  storyteller: 'Shared at Story Time',
  prophet: 'Called it: five correct predictions',
};

/** Free cosmetics unlocked by playing (GAM-019). Seasonal ones appear in their month. */
export type Cosmetic = { id: string; name: string; need: number; month?: number; css: string };
export const COSMETICS: Cosmetic[] = [
  { id: 'linen', name: 'Fine linen', need: 0, css: 'linear-gradient(135deg,#efe6d4,#d9c9a8)' },
  { id: 'purple', name: 'Seller of purple', need: 3, css: 'linear-gradient(135deg,#7A4D9F,#4B2E83)' },
  { id: 'sandal', name: 'Sandal drip', need: 10, css: 'repeating-linear-gradient(45deg,#c58b4e 0 8px,#a86f38 8px 16px)' },
  { id: 'night', name: 'Shepherds by night', need: 25, css: 'radial-gradient(circle at 70% 30%,#F7B267 0 6%,transparent 7%),linear-gradient(160deg,#0B1B3F,#211B50)' },
  { id: 'christmas', name: 'Christmas drop', need: 1, month: 11, css: 'linear-gradient(135deg,#7a1f2b,#1f5a3a)' },
  { id: 'easter', name: 'Easter drop', need: 1, month: 3, css: 'linear-gradient(135deg,#f4c7c8,#E6E8FF)' },
  { id: 'camp', name: 'Youth camp drop', need: 1, month: 6, css: 'linear-gradient(135deg,#2f6b45,#F7B267)' },
];
export const totalPlays = (r = readRecords()) => Object.values(r.plays).reduce((a, b) => a + b, 0);
export const unlocked = (r = readRecords(), now = new Date()) => COSMETICS.filter((c) => totalPlays(r) >= c.need && (c.month === undefined || c.month === now.getMonth()));
export const backCss = (r = readRecords()) => (COSMETICS.find((c) => c.id === r.back) ?? COSMETICS[0]).css;
export function setBack(id: string): boolean { const r = readRecords(); r.back = id; return save(r); }

const pairKey = (game: string, a: string, b: string) => (a < b ? `${game}|${a}|${b}` : `${game}|${b}|${a}`);
/** Badges for the number of games finished. */
function countBadges(r: Records) {
  const total = totalPlays(r);
  if (total >= 1) r.badges.push('first');
  if (total >= 10) r.badges.push('ten');
  if (total >= 50) r.badges.push('fifty');
  if (Object.keys(r.plays).length >= 5) r.badges.push('allrounder');
  r.badges = [...new Set(r.badges)];
}
/** Games that never earn board points: in Make a Quiz you can write the questions yourself. The rules (soloGames) leave them out too. */
export const NO_POINTS = new Set(['trivia']);
/** Tells the arena a game was finished and saved (components/ArenaBoot). It decides whether that goes anywhere, and a
 *  game against the computer never earns board points (GAM-008). */
const finished = (computer = false) => { if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent('verse-game-done', { detail: { computer } })); };
/** Record a finished game. Everyone in `winners` won (more than one is a tie, and a tie is not a win over each other).
 *  `saved` is false, and there are no new badges, if this phone could not store the result. */
export function recordGame(game: string, winners: string[], others: string[] = [], r = readRecords(), computer = false): { r: Records; newBadges: string[]; saved: boolean } {
  const before = new Set(r.badges);
  r.plays[game] = (r.plays[game] ?? 0) + 1;
  const top = winners.filter(Boolean), rest = others.filter(Boolean);
  if (top.length + rest.length > 1) for (const w of top) {
    r.wins[w] = (r.wins[w] ?? 0) + 1;
    for (const other of rest) {
      const k = pairKey(game, w, other), cur = r.h2h[k] ?? [0, 0];
      r.h2h[k] = w < other ? [cur[0] + 1, cur[1]] : [cur[0], cur[1] + 1];
    }
  }
  countBadges(r);
  const saved = save(r);
  if (saved) finished(computer || NO_POINTS.has(game));
  return { r, newBadges: saved ? r.badges.filter((b) => !before.has(b)) : [], saved };
}
/** "Thabo leads 7–5 in Jubilee" (GAM-017). */
export function rivalry(game: string, title: string, a: string, b: string, r = readRecords()): string | null {
  const v = r.h2h[pairKey(game, a, b)]; if (!v) return null;
  const [x, y] = a < b ? v : [v[1], v[0]];
  if (x === y) return `${a} and ${b} are level at ${x}–${y} in ${title}.`;
  return x > y ? `${a} leads ${x}–${y} in ${title}.` : `${b} leads ${y}–${x} in ${title}.`;
}
/** Daily games (Versle, Tribes, Patience of Job): mark a day played and return the streak, or 0 if this phone
 *  could not store it. The first finish of a day counts as a game played; finishing again that day changes nothing. */
export function markDaily(game: string, day: string, r = readRecords()): number {
  const days = new Set(r.daily[game] ?? []), first = !days.has(day);
  if (first) { r.plays[game] = (r.plays[game] ?? 0) + 1; countBadges(r); }
  days.add(day); r.daily[game] = [...days].sort().slice(-400);
  const s = streak(r.daily[game], day);
  if (s >= 3) r.badges.push('streak3');
  if (s >= 7) r.badges.push('streak7');
  r.badges = [...new Set(r.badges)];
  if (!save(r)) return 0;
  if (first) finished();
  return s;
}
/** Days in a row up to today. The dates are plain calendar days (see dayKey), so the sums are done in UTC throughout. */
export function streak(days: string[], today: string): number {
  const set = new Set(days); let n = 0; const d = new Date(`${today}T00:00:00Z`);
  while (set.has(d.toISOString().slice(0, 10))) { n++; d.setUTCDate(d.getUTCDate() - 1); }
  return n;
}
/** Returns false if this phone could not store them. */
export function addPoints(n: number, badge?: string): boolean { const r = readRecords(); r.points += n; if (badge) r.badges = [...new Set([...r.badges, badge])]; return save(r); }
