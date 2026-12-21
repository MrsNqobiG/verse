// How game progress travels in the account backup (LEG-001, GAM-008). Only the account holder's own progress is backed
// up: other players' names, and the wins and rivalries tied to them, stay on the phone they were typed into.
export const RECORDS_KEY = 'games:records';
type Counts = Record<string, number>;
export type Progress = { plays: Counts; badges: string[]; daily: Record<string, string[]>; points: number; back?: string };

const obj = (v: unknown): Record<string, unknown> => (v && typeof v === 'object' && !Array.isArray(v) ? v as Record<string, unknown> : {});
const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) && v > 0 ? v : 0);
const list = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []);
function read(raw: string | null): Progress {
  let o: Record<string, unknown> = {};
  try { o = obj(JSON.parse(raw ?? '{}')); } catch { /* unreadable: treat as empty */ }
  return {
    plays: Object.fromEntries(Object.entries(obj(o.plays)).map(([k, v]) => [k, num(v)])),
    badges: list(o.badges),
    daily: Object.fromEntries(Object.entries(obj(o.daily)).map(([k, v]) => [k, list(v)])),
    points: num(o.points),
    ...(typeof o.back === 'string' ? { back: o.back } : {}),
  };
}

/** The stored record as it goes into the backup: progress only, no player names. */
export const forBackup = (raw: string) => JSON.stringify(read(raw));

/** Two copies of the same person's progress, joined. Counters keep the higher value (the copies share a past, so adding
 *  would count it twice), badges and days played keep everything, and this phone's card back wins. */
export function mergeRecords(mine: string | null, theirs: string): string {
  const a = read(mine), b = read(theirs), keys = (x: object, y: object) => [...new Set([...Object.keys(x), ...Object.keys(y)])];
  const back = a.back ?? b.back;
  let old: Record<string, unknown> = {}; // names this phone has not moved out of the record yet (records.ts) must not be lost
  try { const o = obj(JSON.parse(mine ?? '{}')); old = { ...(o.wins ? { wins: o.wins } : {}), ...(o.h2h ? { h2h: o.h2h } : {}) }; } catch { /* unreadable */ }
  const daily = Object.fromEntries(keys(a.daily, b.daily).map((k) => [k, [...new Set([...(a.daily[k] ?? []), ...(b.daily[k] ?? [])])].sort()]));
  // A daily game is played once a day, so it has been played at least once for every day either phone finished it.
  const plays = Object.fromEntries(keys(a.plays, { ...b.plays, ...daily }).map((k) => [k, Math.max(a.plays[k] ?? 0, b.plays[k] ?? 0, daily[k]?.length ?? 0)]));
  return JSON.stringify({
    plays,
    badges: [...new Set([...a.badges, ...b.badges])],
    daily: Object.fromEntries(Object.entries(daily).map(([k, d]) => [k, d.slice(-400)])),
    points: Math.max(a.points, b.points),
    ...(back ? { back } : {}),
    ...old,
  } satisfies Progress);
}
