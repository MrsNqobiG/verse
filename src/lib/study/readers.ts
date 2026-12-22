// How a passage has been read (STU-041, STU-047). The app takes no side: each reading is given in the reader's own words,
// with a name and a century. All five are in the public domain and come from the Free Use Bible API.
import { usfm } from '../bible';
import { cachedJson } from './original';
export const READERS = [
  { id: 'john-calvin', name: 'John Calvin', when: 'Geneva, 1500s', ot: false }, { id: 'matthew-henry', name: 'Matthew Henry', when: 'England, early 1700s', ot: false }, { id: 'john-gill', name: 'John Gill', when: 'London, 1700s', ot: false },
  { id: 'jamieson-fausset-brown', name: 'Jamieson, Fausset and Brown', when: 'Scotland and Ireland, 1871', ot: false }, { id: 'keil-delitzsch', name: 'Keil and Delitzsch', when: 'Germany, 1800s', ot: true },
] as const;
export type ReaderId = (typeof READERS)[number]['id'];
export const READERS_SOURCE = 'Public domain commentaries, from the Free Use Bible API (bible.helloao.org).';
export const READERS_NOTE = "One person's reading, not the app's. These five are all European and Protestant, and they wrote in their own time. Older and wider voices still need adding.";
export type Passage = { from: number; text: string[] };
type Raw = { chapter: { introduction?: string; content: { type: string; number: number; content: unknown[] }[] } };
/** What this reader wrote about a verse. Comments cover a run of verses, so it's the last one that starts at or before it. */
export function pick(d: Raw, verse: number): Passage | null {
  const vs = d.chapter.content.filter((c) => c.type === 'verse' && c.number <= verse).sort((a, b) => b.number - a.number)[0];
  if (!vs) return null;
  const text = vs.content.filter((x): x is string => typeof x === 'string').join('\n').split(/\n+/).map((t) => t.replace(/\s+/g, ' ').trim()).filter(Boolean);
  return text.length ? { from: vs.number, text } : null;
}
export const reading = async (id: ReaderId, book: string, chapter: number, verse: number) => pick(await cachedJson<Raw>(`/c/${id}/${usfm(book)}/${chapter}.json`), verse);
