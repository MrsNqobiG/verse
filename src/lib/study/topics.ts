// Topic Study (STU-012): Nave's Topical Dictionary, searched and read as it was written. References become links; the
// words stay Nave's.
import { BOOKS, usfm } from '../bible';
import { studyData } from './data';

export type TopicHit = { name: string; passages: number };
export const loadTopicIndex = () => studyData<[string, number][]>('nave/index.json');
export async function loadTopic(name: string): Promise<string | null> {
  const L = /^[A-Z]/.test(name) ? name[0] : 'A';
  return (await studyData<Record<string, string>>(`nave/${L}.json`))[name] ?? null;
}
/** Topics that match, exact first, then those that start with the words, then the fullest. */
export function searchTopics(index: [string, number][], q: string, max = 30): TopicHit[] {
  const s = q.trim().toUpperCase(); if (s.length < 2) return [];
  const score = (n: string) => (n === s ? 0 : n.startsWith(s) ? 1 : n.split(/[^A-Z]+/).includes(s) ? 2 : 3);
  return index.filter(([n]) => n.includes(s)).sort((a, b) => score(a[0]) - score(b[0]) || b[1] - a[1]).slice(0, max).map(([name, passages]) => ({ name, passages }));
}
export const nice = (name: string) => name.toLowerCase().replace(/(^|[\s(-])([a-z])/g, (_, a, b) => a + b.toUpperCase()).replace(/\b(And|Of|The|In|To|A)\b/g, (w) => w.toLowerCase()).replace(/^./, (c) => c.toUpperCase());

const NAME = new Map(BOOKS.map(([b]) => [usfm(b), b]));
export type Line = { depth: number; text: string; refs: { label: string; to: string }[]; see?: string };
/** One Nave entry as lines: heading or point, its references in full, and "See" links to other topics. */
export function topicLines(entry: string): Line[] {
  return entry.split('\n').filter((l) => l.trim()).map((raw) => {
    const depth = Math.min(2, Math.floor((/^ */.exec(raw)?.[0].length ?? 0) / 5));
    const line = raw.replace(/^\s*-?\s*/, '').trim(), refs: Line['refs'] = [];
    const see = /^See\s+([A-Z][A-Z' ()-]{2,})/.exec(line)?.[1].trim();
    // The list stops before a digit that starts the next book: "JOS 21:4; 1CH 6:2" is Joshua, then 1 Chronicles.
    const text = line.replace(/\b([1-3]?[A-Z]{2,3}) (\d(?:[\d:,\-; ](?![A-Z]))*)/g, (all, code: string, list: string) => {
      const book = NAME.get(code); if (!book) return all;
      let ch = '';
      for (const semi of list.split(';')) semi.split(',').forEach((r, i) => {
        const x = r.trim(); if (!x) return;
        if (x.includes(':')) ch = x.split(':')[0]; else if (i === 0) ch = '';
        const full = x.includes(':') || !ch ? x : `${ch}:${x}`;
        refs.push({ label: `${book === 'Psalms' ? 'Psalm' : book} ${full.replace('-', '–')}`, to: `${book} ${full.replace(/-.*/, '')}` });
      });
      return ' ';
    }).replace(/[\s;,]+$/, '').replace(/\s+/g, ' ').trim();
    return { depth, text, refs, see };
  }).filter((l) => l.text || l.refs.length);
}
