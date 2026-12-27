// What the app may count, and nothing else (ARC-012, LEG-002, LEG-012). The app and the Worker (workers/usage) both use
// this list, so a new kind of event can't slip in from either side. Never here: anything typed, prayers, moods, notes,
// verses read, names, ids, or an exact place.
import { GAME_IDS } from './games';

/** Screens by the part of the address that names them. Anything else is counted as "other". */
export const SCREENS = ['welcome', 'today', 'bible', 'study', 'study/plans', 'study/planner', 'study/focus', 'content', 'connect', 'connect/play', 'connect/arena', 'connect/partners', 'connect/drop',
  'connect/room', 'connect/more', 'connect/churches', 'connect/network', 'connect/needs', 'you', 'notifications', 'search', 'other'] as const;
export type Kind =
  | 'visit' // the app was opened, at most once a day: "new" (the first visit this phone shared) or "back"
  | 'view' // a screen was opened
  | 'game' // a game was finished
  | 'load' // how long the app took to open, in milliseconds
  | 'fail' // someone was told something didn't work and to check their connection, and on which screen
  | 'crash'; // the app broke: the error's type and the line of our own code, never its message
export type Event = [kind: Kind, what: string, n?: number];
export type Batch = { d: 'phone' | 'computer'; i: 0 | 1; e: Event[] };
export const MAX_EVENTS = 25;

/** Never counted, not even as "other", and however it's typed, as the router takes /HELP and /%68elp too: going here says something about how a person is (SUP-009, CHK-011, LEG-001). */
export const uncounted = (path: string) => {
  const [first = '', second = ''] = path.split('/').filter(Boolean).map((p) => { try { return decodeURIComponent(p).toLowerCase(); } catch { return ''; } }); // not a real address, so not one of these either
  return first === 'help' || (first === 'today' && second === 'week');
};
export const screenOf = (path: string) => { const p = path.replace(/^\/+|\/+$/g, ''); return (SCREENS as readonly string[]).includes(p) ? p : 'other'; };
const CRASH = /^(?:[A-Za-z]{0,31}(?:Error|Exception)|Unknown)@(?:unknown:0:0|[\w.-]{1,55}\.m?[jt]sx?:\d{1,7}:\d{1,7})$/;
/** "TypeError@index-Bk2.js:1:5521". The message can quote what someone typed, so it stays on the phone. The place is read only from a
 *  stack frame that ends in one of this app's own files, with the message cut out first, since the message can look like one. */
export function crashOf(err: unknown, origin = globalThis.location?.origin ?? ''): string {
  const e = err instanceof Error ? err : null, name = /^[A-Za-z]{0,31}(?:Error|Exception)$/.test(e?.name ?? '') ? e!.name : 'Unknown';
  let frames = e?.stack ?? '';
  if (e?.message) frames = frames.split(e.message).join('\n');
  for (const line of frames.split('\n')) {
    const at = line.match(/^(?:\s*at .*?|[^@]*@)\(?(https?:\/\/[^/\s]+)\/(?:[^\s:?]*\/)?([\w.-]{1,55}\.m?[jt]sx?)(?:\?[^:\s)]*)?:(\d{1,7}):(\d{1,7})\)?$/);
    if (at && at[1] === origin) return `${name}@${at[2]}:${at[3]}:${at[4]}`;
  }
  return `${name}@unknown:0:0`;
}
export function allowed(e: unknown): e is Event {
  if (!Array.isArray(e) || e.length < 2 || e.length > 3) return false;
  const [k, what, n] = e as unknown[];
  if (typeof what !== 'string' || (n !== undefined && !(typeof n === 'number' && Number.isFinite(n) && n >= 0 && n <= 120_000))) return false;
  if (k === 'load') return what === 'open' && n !== undefined;
  if (n !== undefined) return false;
  if (k === 'visit') return what === 'new' || what === 'back';
  if (k === 'view' || k === 'fail') return (SCREENS as readonly string[]).includes(what);
  if (k === 'game') return (GAME_IDS as readonly string[]).includes(what);
  return k === 'crash' && CRASH.test(what);
}
export function parseBatch(raw: string): Batch | null {
  try {
    const b = JSON.parse(raw) as Batch;
    if ((b.d !== 'phone' && b.d !== 'computer') || (b.i !== 0 && b.i !== 1) || !Array.isArray(b.e) || !b.e.length || b.e.length > MAX_EVENTS) return null;
    return b.e.every(allowed) ? { d: b.d, i: b.i, e: b.e } : null;
  } catch { return null; }
}

// ------------------------------------------------------------------ What the team sees ----------
/** A place with fewer visits than this is folded into "Smaller places", so no number can point at one person. */
export const FLOOR = 5;
/** Where a country code would be, for what everyone everywhere used. */
export const WORLD = '*';
export type Stats = {
  /** Exact, for the whole world. Every number for a place below is rounded down to the nearest FLOOR. */
  days: { day: string; visits: number }[];
  countries: { cc: string; visits: number; fresh: number }[];
  cities: { cc: string; city: string; visits: number }[];
  use: { cc: string; kind: Kind; what: string; n: number }[];
  crashes: { what: string; device: string; n: number }[];
  speed: { cc: string; ms: number }[];
};
