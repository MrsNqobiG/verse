// Whole translations on the phone: one download (about 7 MB) makes every chapter open instantly offline
// and lets you search every verse by word. Stored with the Cache API, which has room for it; localStorage does not.
import { BOOKS, VERSIONS, aoText, usfm, type VersionId } from './bible';

/** book name → chapters → verse texts (index 0 = verse 1). */
export type Compact = Record<string, string[][]>;
export type Hit = { book: string; chapter: number; verse: number; text: string };

const CACHE = 'verse-bible-v1';
const key = (v: VersionId) => `/offline-bible/${v}.json`;
const flag = (v: VersionId) => `verse:offline:${v}`;
const mem = new Map<VersionId, Promise<Compact | null>>();

export const isDownloaded = (v: VersionId) => localStorage.getItem(flag(v)) === 'true';

type AoBook = { id: string; chapters: { chapter: { number: number; content: { type: string; number?: number; content?: Parameters<typeof aoText>[0] }[] } }[] };

/** Turn the Free Use Bible API's complete.json into the compact shape. Pure, so it can be tested. */
export function compact(books: AoBook[]): Compact {
  const out: Compact = {};
  for (const b of books) {
    const name = BOOKS.find(([n]) => usfm(n) === b.id)?.[0];
    if (!name) continue;
    out[name] = b.chapters.map((c) => {
      const vs: string[] = [];
      for (const piece of c.chapter.content) if (piece.type === 'verse' && piece.number) vs[piece.number - 1] = aoText(piece.content ?? []);
      return Array.from(vs, (t) => t ?? '');
    });
  }
  return out;
}

export async function downloadTranslation(v: VersionId, progress: (p: number) => void): Promise<boolean> {
  const ver = VERSIONS.find(([id]) => id === v);
  if (!ver) return false;
  try {
    const res = await fetch(`https://bible.helloao.org/api/${ver[3]}/complete.json`);
    if (!res.ok || !res.body) return false;
    const total = Number(res.headers.get('content-length')) || 7_500_000;
    const reader = res.body.getReader(); const parts: Uint8Array[] = []; let got = 0;
    for (;;) { const { done, value } = await reader.read(); if (done) break; parts.push(value); got += value.length; progress(Math.min(0.99, got / total)); }
    const json = JSON.parse(new TextDecoder().decode(await new Blob(parts as BlobPart[]).arrayBuffer())) as { books: AoBook[] };
    const data = compact(json.books);
    const cache = await caches.open(CACHE);
    await cache.put(key(v), new Response(JSON.stringify(data), { headers: { 'content-type': 'application/json' } }));
    localStorage.setItem(flag(v), 'true'); mem.set(v, Promise.resolve(data)); progress(1);
    return true;
  } catch { return false; }
}

export async function removeTranslation(v: VersionId) {
  localStorage.removeItem(flag(v)); mem.delete(v);
  try { await (await caches.open(CACHE)).delete(key(v)); } catch { /* nothing stored */ }
}

export function loadTranslation(v: VersionId): Promise<Compact | null> {
  if (!isDownloaded(v) || typeof caches === 'undefined') return Promise.resolve(null);
  if (!mem.has(v)) mem.set(v, caches.open(CACHE).then((c) => c.match(key(v))).then((r) => (r ? r.json() as Promise<Compact> : null)).catch(() => null));
  return mem.get(v)!;
}

const norm = (s: string) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[’']/g, "'");
/** Every verse containing all the words, in Bible order. Whole words, so "love" doesn't match "glove". */
export function searchIn(data: Compact, query: string, limit = 60): { hits: Hit[]; total: number } {
  const words = norm(query).split(/[^a-z0-9']+/).filter((w) => w.length > 1);
  if (!words.length) return { hits: [], total: 0 };
  const res = words.map((w) => new RegExp(`(^|[^a-z0-9'])${w.replace(/'/g, "'")}(?![a-z0-9])`));
  // The exact phrase ranks first, then verses with all the words anywhere; Bible order within each.
  const phrase = new RegExp(`(^|[^a-z0-9'])${words.join("[^a-z0-9']+")}(?![a-z0-9])`);
  const exact: Hit[] = [], loose: Hit[] = [];
  for (const [book] of BOOKS) {
    const chs = data[book]; if (!chs) continue;
    chs.forEach((vs, ci) => vs.forEach((t, vi) => {
      const n = norm(t);
      if (res.every((r) => r.test(n))) (phrase.test(n) ? exact : loose).push({ book, chapter: ci + 1, verse: vi + 1, text: t });
    }));
  }
  return { hits: [...exact, ...loose].slice(0, limit), total: exact.length + loose.length };
}
