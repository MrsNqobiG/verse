// Whole translations on the phone: one download (about 7 MB) makes every chapter open instantly offline
// and lets you search every verse by word. Stored with the Cache API, which has room for it; localStorage does not.
import { BOOKS, EXTRA_BOOKS, VERSIONS, bookOf, usfm, type VersionId } from './bible';
import { aoBlocks, freeUse, segText, type AoContent, type ChapterText } from './scripture/provider';

/** book name → chapters → verse texts (index 0 = verse 1). */
export type Compact = Record<string, string[][]>;
export type Hit = { book: string; chapter: number; verse: number; text: string };

const CACHE = 'verse-bible-v1';
const key = (v: VersionId) => `/offline-bible/${v}.json`;
/** Since Dec 2026 downloads keep headings, paragraphs and red letters too. Older downloads are still read from `key`. */
const richKey = (v: VersionId) => `/offline-bible/${v}.rich.json`;
const flag = (v: VersionId) => `verse:offline:${v}`;
const mem = new Map<VersionId, Promise<Compact | null>>();

export const isDownloaded = (v: VersionId) => localStorage.getItem(flag(v)) === 'true';

type AoBook = { id: string; chapters: { chapter: { number: number; content: AoContent } }[] };
/** USFM code → chapters, each in the reader's shape. */
export type Rich = Record<string, ChapterText['blocks'][]>;
const richMem = new Map<VersionId, Promise<Rich | null>>();

/** Chapters by their own number: the KJV's Greek Esther starts at 10, so its place in the list is not its number. */
const byNumber = (l: AoBook['chapters']) => { const out: ChapterText['blocks'][] = []; for (const c of l) out[c.chapter.number - 1] = aoBlocks(c.chapter.content); return Array.from(out, (x) => x ?? []); };
/** Turn the Free Use Bible API's complete.json into the reader's shape. Books we don't know are left out. */
export const enrich = (books: AoBook[]): Rich => Object.fromEntries(books.filter((b) => bookOf(b.id)).map((b) => [b.id, byNumber(b.chapters)]));
/** The verses alone, by book name: what word search runs on. */
export function flatten(rich: Rich): Compact {
  const out: Compact = {};
  for (const [code, chapters] of Object.entries(rich)) out[bookOf(code)!] = chapters.map((blocks) => {
    const vs: string[] = []; for (const b of blocks) if (b.k === 'v') vs[b.n - 1] = segText(b.segs);
    return Array.from(vs, (t) => t ?? '');
  });
  return out;
}
export const compact = (books: AoBook[]): Compact => flatten(enrich(books));

export async function downloadTranslation(v: VersionId, progress: (p: number) => void): Promise<boolean> {
  const ver = VERSIONS.find(([id]) => id === v);
  if (!ver || !freeUse.policy.download) return false;
  try {
    const res = await fetch(`https://bible.helloao.org/api/${ver[3]}/complete.json`);
    if (!res.ok || !res.body) return false;
    const total = Number(res.headers.get('content-length')) || 7_500_000;
    const reader = res.body.getReader(); const parts: Uint8Array[] = []; let got = 0;
    for (;;) { const { done, value } = await reader.read(); if (done) break; parts.push(value); got += value.length; progress(Math.min(0.99, got / total)); }
    const json = JSON.parse(new TextDecoder().decode(await new Blob(parts as BlobPart[]).arrayBuffer())) as { books: AoBook[] };
    const rich = enrich(json.books);
    const cache = await caches.open(CACHE);
    await cache.put(richKey(v), new Response(JSON.stringify(rich), { headers: { 'content-type': 'application/json' } }));
    localStorage.setItem(flag(v), 'true'); await cache.delete(key(v)); richMem.set(v, Promise.resolve(rich)); mem.delete(v); progress(1);
    return true;
  } catch { return false; }
}

export async function removeTranslation(v: VersionId) {
  localStorage.removeItem(flag(v)); mem.delete(v); richMem.delete(v);
  try { const c = await caches.open(CACHE); await c.delete(key(v)); await c.delete(richKey(v)); } catch { /* nothing stored */ }
}

const stored = <T,>(path: string): Promise<T | null> => caches.open(CACHE).then((c) => c.match(path)).then((r) => (r ? r.json() as Promise<T> : null)).catch(() => null);
function loadRich(v: VersionId): Promise<Rich | null> {
  if (!isDownloaded(v) || typeof caches === 'undefined') return Promise.resolve(null);
  if (!richMem.has(v)) richMem.set(v, stored<Rich>(richKey(v)));
  return richMem.get(v)!;
}
export function loadTranslation(v: VersionId): Promise<Compact | null> {
  if (!isDownloaded(v) || typeof caches === 'undefined') return Promise.resolve(null);
  if (!mem.has(v)) mem.set(v, loadRich(v).then((r) => (r ? flatten(r) : stored<Compact>(key(v)))));
  return mem.get(v)!;
}
/** The same, for the search worker, which has caches but no localStorage. */
export const readDownloaded = (v: VersionId): Promise<Compact | null> => stored<Rich>(richKey(v)).then((r) => (r ? flatten(r) : stored<Compact>(key(v))));
/** Everything the app keeps of the Bible on this phone, removed (POPIA erase). */
export async function forgetTranslations() { mem.clear(); richMem.clear(); if (typeof caches !== 'undefined') await caches.delete(CACHE).catch(() => false); }
/** One chapter from a downloaded version, or null when it isn't on the phone. */
export async function loadChapter(v: VersionId, book: string, chapter: number): Promise<ChapterText | null> {
  const blocks = (await loadRich(v))?.[usfm(book)]?.[chapter - 1];
  if (blocks?.length) return { blocks };
  const vs = (await loadTranslation(v))?.[book]?.[chapter - 1]?.map((t, i) => ({ k: 'v' as const, n: i + 1, segs: [{ t }] })).filter((x) => x.segs[0].t);
  return vs?.length ? { blocks: vs } : null;
}

const norm = (s: string) => s.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replace(/[’']/g, "'");
/** Every verse containing all the words, in Bible order. Whole words, so "love" doesn't match "glove". Any alphabet. */
export function searchIn(data: Compact, query: string, limit = 60): { hits: Hit[]; total: number } {
  const words = norm(query).split(/[^\p{L}\p{N}']+/u).filter((w) => w.length > 1);
  if (!words.length) return { hits: [], total: 0 };
  const res = words.map((w) => new RegExp(`(^|[^\\p{L}\\p{N}'])${w}(?![\\p{L}\\p{N}])`, 'u'));
  // The exact phrase ranks first, then verses with all the words anywhere; Bible order within each.
  const phrase = new RegExp(`(^|[^\\p{L}\\p{N}'])${words.join("[^\\p{L}\\p{N}']+")}(?![\\p{L}\\p{N}])`, 'u');
  const exact: Hit[] = [], loose: Hit[] = [];
  for (const [book] of [...BOOKS, ...EXTRA_BOOKS]) {
    const chs = data[book]; if (!chs) continue;
    chs.forEach((vs, ci) => vs.forEach((t, vi) => {
      const n = norm(t);
      if (res.every((r) => r.test(n))) (phrase.test(n) ? exact : loose).push({ book, chapter: ci + 1, verse: vi + 1, text: t });
    }));
  }
  return { hits: [...exact, ...loose].slice(0, limit), total: exact.length + loose.length };
}
