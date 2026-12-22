// Parallel Accounts (BIB-025): the same event in more than one book. Which passages belong together comes from the parallel
// references the Berean Standard Bible's translators print beside their headings (public domain); nothing is added by hand.
import { bookOf, refLabel, usfm } from '../bible';
import data from './parallels.json';

export type Passage = { book: string; chapter: number; verse: number; endChapter: number; endVerse: number };
export type Event = { id: number; title: string; group: 'gospels' | 'kings'; passages: Passage[] };
type Row = [string, 'g' | 'k', [string, number, number, number, number][]];
export const PARALLEL_SOURCE = 'Parallel passages: section references in the Berean Standard Bible (public domain).';

export const EVENTS: Event[] = ((data as unknown as { events: Row[] }).events).map(([title, g, spots], id) => ({
  id, title, group: g === 'g' ? 'gospels' : 'kings',
  passages: spots.map(([code, c1, v1, c2, v2]) => ({ book: bookOf(code)!, chapter: c1, verse: v1, endChapter: c2, endVerse: v2 })),
}));
export const passageLabel = (p: Passage) => `${refLabel(p)}–${p.endChapter === p.chapter ? '' : `${p.endChapter}:`}${p.endVerse}`;
/** Events told in this chapter that are also told elsewhere. */
export const eventsIn = (book: string, chapter: number) => EVENTS.filter((e) => e.passages.some((p) => p.book === book && p.chapter <= chapter && p.endChapter >= chapter));
export const findEvents = (q: string, group?: Event['group']) => { const w = q.toLowerCase().split(/\s+/).filter(Boolean); return EVENTS.filter((e) => (!group || e.group === group) && w.every((x) => e.title.toLowerCase().includes(x))); };
/** The chapters a passage runs over. */
export const chaptersIn = (p: Passage) => Array.from({ length: p.endChapter - p.chapter + 1 }, (_, i) => p.chapter + i);
export const within = (p: Passage, chapter: number, verse: number) => (chapter > p.chapter || verse >= p.verse) && (chapter < p.endChapter || verse <= p.endVerse);
export { usfm };
