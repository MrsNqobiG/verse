// Points, badges, rivalries and cosmetics (GAM-008, GAM-017, GAM-019). Points and badges only: nothing of value,
// nothing to buy, no loot boxes (LEG-031). Stored on this phone like everything else (local-first) and backed up
// only if the person turns sync on. Names here are the nicknames typed into a game, not accounts.

export type Records = {
  plays: Record<string, number>; // game id → games finished
  wins: Record<string, number>; // player name → wins (all games)
  h2h: Record<string, [number, number]>; // "game|a|b" (a < b) → [a's wins, b's wins]
  badges: string[];
  daily: Record<string, string[]>; // game id → days played (yyyy-mm-dd)
  points: number; // bragging points from predictions and story time (GAM-014, GAM-090)
  back: string; // chosen card back / board skin
};
const KEY = 'verse:games:records';
const EMPTY: Records = { plays: {}, wins: {}, h2h: {}, badges: [], daily: {}, points: 0, back: 'linen' };
export const readRecords = (): Records => { try { return { ...EMPTY, ...JSON.parse(localStorage.getItem(KEY) ?? '{}') }; } catch { return { ...EMPTY }; } };
const save = (r: Records) => { try { localStorage.setItem(KEY, JSON.stringify(r)); window.dispatchEvent(new CustomEvent('verse-store', { detail: 'games:records' })); } catch { /* storage full */ } };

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
export function setBack(id: string) { const r = readRecords(); r.back = id; save(r); }

const pairKey = (game: string, a: string, b: string) => (a < b ? `${game}|${a}|${b}` : `${game}|${b}|${a}`);
/** Record a finished game. `ranking` is best first; ties share a place only if you pass them in the same order. */
export function recordGame(game: string, ranking: string[], r = readRecords()): { r: Records; newBadges: string[] } {
  const before = new Set(r.badges);
  r.plays[game] = (r.plays[game] ?? 0) + 1;
  const names = ranking.filter(Boolean);
  if (names.length > 1) {
    r.wins[names[0]] = (r.wins[names[0]] ?? 0) + 1;
    for (const other of names.slice(1)) {
      const k = pairKey(game, names[0], other); const cur = r.h2h[k] ?? [0, 0];
      r.h2h[k] = names[0] < other ? [cur[0] + 1, cur[1]] : [cur[0], cur[1] + 1];
    }
  }
  const total = totalPlays(r);
  if (total >= 1) r.badges.push('first');
  if (total >= 10) r.badges.push('ten');
  if (total >= 50) r.badges.push('fifty');
  if (Object.keys(r.plays).length >= 5) r.badges.push('allrounder');
  r.badges = [...new Set(r.badges)];
  save(r);
  return { r, newBadges: r.badges.filter((b) => !before.has(b)) };
}
/** "Thabo leads 7–5 in Jubilee" (GAM-017). */
export function rivalry(game: string, title: string, a: string, b: string, r = readRecords()): string | null {
  const v = r.h2h[pairKey(game, a, b)]; if (!v) return null;
  const [x, y] = a < b ? v : [v[1], v[0]];
  if (x === y) return `${a} and ${b} are level at ${x}–${y} in ${title}.`;
  return x > y ? `${a} leads ${x}–${y} in ${title}.` : `${b} leads ${y}–${x} in ${title}.`;
}
/** Daily games (Versle, Tribes, Patience of Job): mark today played and return the current streak. */
export function markDaily(game: string, day: string, r = readRecords()): number {
  const days = new Set(r.daily[game] ?? []); days.add(day); r.daily[game] = [...days].sort().slice(-400);
  const s = streak(r.daily[game], day);
  if (s >= 3) r.badges.push('streak3');
  if (s >= 7) r.badges.push('streak7');
  r.badges = [...new Set(r.badges)];
  save(r);
  return s;
}
export function streak(days: string[], today: string): number {
  const set = new Set(days); let n = 0; const d = new Date(`${today}T12:00:00`);
  while (set.has(d.toISOString().slice(0, 10))) { n++; d.setDate(d.getDate() - 1); }
  return n;
}
export function addPoints(n: number, badge?: string) { const r = readRecords(); r.points += n; if (badge) r.badges = [...new Set([...r.badges, badge])]; save(r); }
