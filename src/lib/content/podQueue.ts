// What's playing, what's next and where you stopped (MED-030). Plain data in, plain data out: podPlayer.ts does the
// playing. Listening history is personal (LEG-001), so only episodes still in play or half heard are kept, and capped.
import type { Show } from './podcasts';
import type { Episode } from './rss';

export type Item = { show: Pick<Show, 'id' | 'title' | 'image'>; ep: Episode };
/** t: seconds in. d: how long it is, or 0 while unknown. */
export type Place = { t: number; d: number };
export type Listening = { now: Item | null; queue: Item[]; at: Record<string, Place>; rate: number };
export const NOTHING: Listening = { now: null, queue: [], at: {}, rate: 1 };
export const RATES = [0.8, 1, 1.25, 1.5, 1.75, 2] as const;
const QUEUE_MAX = 50, PLACES_MAX = 60;

export const keyOf = (i: Item) => `${i.show.id}|${i.ep.id}`;
const without = (l: Item[], key: string) => l.filter((i) => keyOf(i) !== key);

/** Play this now. Something half heard goes to the front of the queue, so it is never lost. */
export function playNow(l: Listening, item: Item): Listening {
  const key = keyOf(item);
  if (l.now && keyOf(l.now) === key) return l;
  const queue = without(l.queue, key);
  return { ...l, now: item, queue: (l.now && l.at[keyOf(l.now)] ? [l.now, ...queue] : queue).slice(0, QUEUE_MAX) };
}
export const queued = (l: Listening, item: Item) => l.queue.some((i) => keyOf(i) === keyOf(item));
/** Add to the end, once. The one playing now can't also be waiting. */
export function addLast(l: Listening, item: Item): Listening {
  if (queued(l, item) || l.queue.length >= QUEUE_MAX || (l.now && keyOf(l.now) === keyOf(item))) return l;
  return { ...l, queue: [...l.queue, item] };
}
export const remove = (l: Listening, key: string): Listening => ({ ...l, queue: without(l.queue, key) });
export function move(l: Listening, key: string, by: -1 | 1): Listening {
  const i = l.queue.findIndex((x) => keyOf(x) === key), j = i + by;
  if (i < 0 || j < 0 || j >= l.queue.length) return l;
  const queue = [...l.queue]; [queue[i], queue[j]] = [queue[j], queue[i]];
  return { ...l, queue };
}
/** Leave this one and go to the next. finished: heard to the end, so its place is forgotten. */
export function next(l: Listening, finished: boolean): Listening {
  const at = { ...l.at };
  if (finished && l.now) delete at[keyOf(l.now)];
  return { ...l, at, now: l.queue[0] ?? null, queue: l.queue.slice(1) };
}
/** Remember a place. The first few seconds and the last few aren't worth coming back to. */
export function keepPlace(l: Listening, key: string, t: number, d: number): Listening {
  const rest = { ...l.at }; delete rest[key];
  if (t < 10 || (d > 0 && t > d - 20)) return { ...l, at: rest };
  return { ...l, at: Object.fromEntries([...Object.entries(rest), [key, { t: Math.floor(t), d: Math.floor(d) }]].slice(-PLACES_MAX)) };
}

const isItem = (x: unknown): x is Item => {
  const i = x as Item | null;
  return !!i && typeof i.show?.id === 'string' && typeof i.show.title === 'string' && typeof i.ep?.id === 'string' && typeof i.ep.title === 'string' && /^https:\/\//.test(String(i.ep.audio));
};
/** Whatever was stored, made safe to use. */
export function read(raw: string | null): Listening {
  try {
    const l = JSON.parse(raw ?? '') as Partial<Listening>;
    const at = Object.fromEntries(Object.entries(l.at ?? {}).filter(([, p]) => Number.isFinite(p?.t) && Number.isFinite(p?.d)));
    return { now: isItem(l.now) ? l.now : null, queue: Array.isArray(l.queue) ? l.queue.filter(isItem) : [], at, rate: RATES.find((r) => r === l.rate) ?? 1 };
  } catch { return NOTHING; }
}

/** 3723 as "1:02:03", 65 as "1:05". */
export function clock(s: number): string {
  const n = Math.max(0, Math.floor(s)), h = Math.floor(n / 3600), m = Math.floor((n % 3600) / 60), sec = String(n % 60).padStart(2, '0');
  return h ? `${h}:${String(m).padStart(2, '0')}:${sec}` : `${m}:${sec}`;
}
/** Which chapter is playing at t, or -1 before the first. */
export const chapterAt = (c: { at: number }[], t: number) => c.reduce((k, x, i) => (x.at <= t ? i : k), -1);

/** A link that opens this episode in the app, from a moment if one is given. */
export function shareLink(i: Item, t = 0, origin = location.origin): string {
  const q = new URLSearchParams({ show: i.show.id, ep: i.ep.id });
  if (t >= 10) q.set('t', String(Math.floor(t)));
  return `${origin}/content?${q}`;
}
export function readLink(q: URLSearchParams): { show: string; ep: string; t: number } | null {
  const show = q.get('show') ?? '', t = Number(q.get('t'));
  return /^\d{1,12}$/.test(show) ? { show, ep: (q.get('ep') ?? '').slice(0, 2000), t: Number.isInteger(t) && t > 0 && t < 86_400 ? t : 0 } : null;
}
