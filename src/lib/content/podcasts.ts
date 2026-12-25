// Podcasts (MED-030). Which shows appear is Apple's call, not ours: its Christianity chart for your country, and its
// free search. No invented picks. Episodes come through the feeds Worker; audio plays straight from the publisher.
// LEGAL_REVIEW: Apple's iTunes Search API terms (showing Apple Podcasts directory data and artwork in the app).
import type { Feed } from './rss';

export type Show = { id: string; title: string; by: string; image: string; apple: string };
const CHRISTIANITY = 1439; // Apple Podcasts genre id: Religion & Spirituality > Christianity

/** Where episodes come from. Empty until the Worker is deployed and VITE_FEEDS_URL is set. */
export const FEEDS_URL = String(import.meta.env.VITE_FEEDS_URL ?? '').replace(/\/$/, '');
const apple = (id: string) => `https://podcasts.apple.com/podcast/id${id}`;

type ChartEntry = { id: { attributes: { 'im:id': string } }; 'im:name': { label: string }; 'im:artist': { label: string }; 'im:image'?: { label: string }[] };
export function readChart(data: unknown): Show[] {
  const e = (data as { feed?: { entry?: ChartEntry | ChartEntry[] } })?.feed?.entry;
  const list = Array.isArray(e) ? e : e ? [e] : [];
  return list.flatMap((x) => {
    const id = x?.id?.attributes?.['im:id'];
    if (!id || !/^\d+$/.test(id)) return [];
    const img = x['im:image']?.[x['im:image'].length - 1]?.label ?? '';
    return [{ id, title: x['im:name']?.label ?? '', by: x['im:artist']?.label ?? '', image: img.startsWith('https://') ? img : '', apple: apple(id) }];
  });
}
type SearchHit = { collectionId?: number; collectionName?: string; artistName?: string; artworkUrl600?: string; artworkUrl100?: string };
export function readSearch(data: unknown): Show[] {
  const r = (data as { results?: SearchHit[] })?.results ?? [];
  return r.flatMap((x) => {
    if (!x.collectionId) return [];
    const img = x.artworkUrl600 || x.artworkUrl100 || '';
    return [{ id: String(x.collectionId), title: x.collectionName ?? '', by: x.artistName ?? '', image: img.startsWith('https://') ? img : '', apple: apple(String(x.collectionId)) }];
  });
}

/** Apple's top Christianity shows for a country. Falls back to the US chart when a country has none. */
export async function chart(cc: string): Promise<Show[]> {
  const get = async (c: string) => readChart(await (await fetch(`https://itunes.apple.com/${c}/rss/toppodcasts/limit=25/genre=${CHRISTIANITY}/json`)).json());
  const mine = /^[A-Z]{2}$/.test(cc) ? await get(cc.toLowerCase()).catch(() => []) : [];
  return mine.length ? mine : get('us');
}
export async function search(term: string, cc = 'US'): Promise<Show[]> {
  const q = new URLSearchParams({ media: 'podcast', term: term.trim().slice(0, 100), limit: '25', genreId: String(CHRISTIANITY), country: /^[A-Z]{2}$/.test(cc) ? cc : 'US' });
  return readSearch(await (await fetch(`https://itunes.apple.com/search?${q}`)).json());
}
/** One show by its Apple id, for a link somebody shared. */
export async function lookup(id: string): Promise<Show | null> {
  const r = await fetch(`https://itunes.apple.com/lookup?id=${encodeURIComponent(id)}&entity=podcast`);
  if (!r.ok) throw new Error(String(r.status));
  return readSearch(await r.json())[0] ?? null;
}
export async function episodes(id: string): Promise<Feed> {
  if (!FEEDS_URL) throw new Error('no-worker');
  const r = await fetch(`${FEEDS_URL}/podcast/${encodeURIComponent(id)}`);
  if (!r.ok) throw new Error(String(r.status));
  return r.json();
}
