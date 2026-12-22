/* eslint-disable no-control-regex -- two control characters mark where red letters start and stop while spaces are tidied */
// The provider layer (BIB-002): every Bible text, wherever it comes from, reaches the reader in one shape and under its own
// licence rules (BIB-003). The phone's own copy answers first, then the provider. Adding YouVersion, API.Bible or Bible Brain
// means adding a Provider here; their keys must sit behind a server, never in the app, and their agreements are the owner's
// to sign (LEGAL_REVIEW, COST_FLAG: API.Bible paid tiers above the free Starter allowance).

/** A run of words; `j` marks the words of Jesus, as the publisher marked them. */
export type Seg = { t: string; j?: boolean };
/** h: section heading, s: the title printed above a psalm, p: a new paragraph, v: a verse. */
export type Block = { k: 'h' | 's'; t: string } | { k: 'p' } | { k: 'v'; n: number; segs: Seg[] };
export type ChapterText = { blocks: Block[]; audio?: Record<string, string>; /** Usage token some publishers need back (API.Bible's FUMS). */ report?: string };

/** What a publisher lets us do with its text. `store`: keep chapters that were opened. `download`: keep the whole Bible. */
export type Policy = { store: boolean; download: boolean };
export type Source = { ref: string; usfm: string; chapter: number };
export interface Provider {
  id: string;
  /** Shown with the text, in the reader's footer. */
  credit: string;
  policy: Policy;
  chapter(s: Source): Promise<ChapterText>;
  /** Tells the publisher a chapter was shown, when its licence asks for that. */
  report?(token: string): void;
}

export type AoPiece = string | { text?: string; noteId?: number; lineBreak?: boolean; wordsOfJesus?: boolean };
export type AoContent = { type: string; number?: number; content?: AoPiece[] }[];

// Markers that travel through the tidying below, so the red words stay marked and the text comes out exactly as aoText's.
const ON = '\u0001', OFF = '\u0002';
/** One verse as runs. Joined, the runs are the verse's plain text: footnote markers dropped, stray spaces closed up. */
export function aoSegs(content: AoPiece[]): Seg[] {
  const s = content.map((c) => {
    if (typeof c === 'string') return c;
    const t = c.text ?? (c.lineBreak ? '\n' : '');
    return c.wordsOfJesus && t ? ON + t + OFF : t;
  }).join(' ')
    .replace(/\s+([\u0001\u0002]*)([,.;:!?”’])/g, '$1$2').replace(/([“‘])([\u0001\u0002]*)\s+/g, '$1$2')
    .replace(/[ \t]+([\u0001\u0002]*)[ \t]+/g, ' $1').replace(/[ \t]+/g, ' ');
  const out: Seg[] = []; let j = false;
  for (const part of s.split(/([\u0001\u0002])/)) {
    if (part === ON) j = true; else if (part === OFF) j = false;
    else if (part) { const l = out[out.length - 1]; if (l && (!!l.j === j || !part.trim())) l.t += part; else out.push(j ? { t: part, j } : { t: part }); }
  }
  if (out.length) { out[0].t = out[0].t.trimStart(); out[out.length - 1].t = out[out.length - 1].t.trimEnd(); }
  return out.filter((x) => x.t);
}
export const segText = (segs: Seg[]) => segs.map((s) => s.t).join('');

const plain = (c: AoPiece[] = []) => segText(aoSegs(c));
/** A Free Use Bible API chapter in the reader's shape. */
export function aoBlocks(content: AoContent): Block[] {
  const out: Block[] = [];
  for (const c of content) {
    if (c.type === 'verse' && c.number) {
      // The King James text marks new paragraphs with a pilcrow; it becomes the break it stands for.
      const raw = aoSegs(c.content ?? []), opens = /^\s*¶/.test(raw[0]?.t ?? '');
      const segs = raw.map((s) => ({ ...s, t: s.t.replace(/¶\s*/g, '') })).filter((s) => s.t.trim());
      if (opens && out.length && out[out.length - 1].k !== 'p') out.push({ k: 'p' });
      if (segs.length) out.push({ k: 'v', n: c.number, segs });
    }
    else if (c.type === 'heading') { const t = plain(c.content); if (t) out.push({ k: 'h', t }); }
    else if (c.type === 'hebrew_subtitle') { const t = plain(c.content); if (t) out.push({ k: 's', t }); }
    else if (c.type === 'line_break' && out[out.length - 1]?.k !== 'p') out.push({ k: 'p' });
  }
  return out;
}

const ok = (r: Response) => { if (!r.ok) throw new Error(r.status === 429 ? 'busy' : 'missing'); return r.json(); };

/** Free Use Bible API (bible.helloao.org, no key): openly licensed texts only, so they may be kept on the phone. */
export const freeUse: Provider = {
  id: 'free-use', credit: 'Text via the Free Use Bible API', policy: { store: true, download: true },
  chapter: ({ ref, usfm, chapter }) => fetch(`https://bible.helloao.org/api/${ref}/${usfm}/${chapter}.json`).then(ok)
    .then((d: { chapter: { content: AoContent }; thisChapterAudioLinks?: Record<string, string> }) => {
      const blocks = aoBlocks(d.chapter.content);
      if (!blocks.some((b) => b.k === 'v')) throw new Error('missing');
      return { blocks, audio: d.thisChapterAudioLinks };
    }),
};

/** bible-api.com: a second home for six public-domain versions, used when the first can't be reached. Verses only. */
export const bibleApi = (book: string): Provider => ({
  id: 'bible-api', credit: 'Text via bible-api.com', policy: { store: true, download: false },
  chapter: ({ ref, chapter }) => fetch(`https://bible-api.com/${encodeURIComponent(`${book} ${chapter}`)}?translation=${ref}`).then(ok)
    .then((d: { verses: { verse: number; text: string }[] }) => ({ blocks: d.verses.map((x) => ({ k: 'v', n: x.verse, segs: [{ t: x.text.trim() }] })) })),
});

const STORE = 'verse-bible-chapters-v2';
const open = () => (typeof caches === 'undefined' ? Promise.resolve(null) : caches.open(STORE).catch(() => null));

/** Read a chapter through the first provider that has it. Only text whose licence allows it is kept on the phone. */
export async function readThrough(key: string, chain: { provider: Provider; source: Source }[]): Promise<ChapterText> {
  const store = await open(); const at = `/bible-chapter/${key}`;
  const kept = await store?.match(at).catch(() => undefined);
  if (kept) return kept.json() as Promise<ChapterText>;
  let last: unknown = new Error('missing');
  for (const { provider, source } of chain) {
    try {
      const text = await provider.chapter(source);
      if (text.report) provider.report?.(text.report);
      // Kept only from the first choice: the fallback has no headings, so the fuller text should win next time.
      if (provider.policy.store && provider === chain[0].provider) await store?.put(at, new Response(JSON.stringify(text))).catch(() => undefined);
      return text;
    } catch (e) { last = e; }
  }
  throw last;
}
export async function forgetChapters() { if (typeof caches !== 'undefined') await caches.delete(STORE).catch(() => false); }
