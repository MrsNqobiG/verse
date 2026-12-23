// Verses by theme (BIB-032): "verses about fear". Nave's Topical Bible (1896, public domain, from CrossWire's text) and
// OpenBible.info's topics, ranked by its readers' votes (CC BY 4.0). Verses are named here; their words come from the version.
import { BOOKS, type Ref } from '../bible';
import { stem } from './fuzzy';

export const THEME_SOURCE = 'Topics: Nave’s Topical Bible (1896, public domain) and OpenBible.info (CC BY 4.0).';
type Nave = Record<string, [[string, string][], string[]?]>;
export type Theme = { name: string; source: 'nave' | 'open'; groups: { title: string; refs: Ref[] }[]; see?: string[] };
let files: Promise<[Nave, Record<string, string>]> | null = null;
const json = (f: string) => fetch(`/data/bible/${f}`).then((r) => { if (!r.ok) throw new Error('missing'); return r.json(); });
export const loadThemes = () => (files ??= Promise.all([json('topics.json').then((d) => d.topics), json('themes.json').then((d) => d.themes)]).catch((e) => { files = null; throw e; }) as Promise<[Nave, Record<string, string>]>);

/** "18.27.1 18.23.1-6 1.6" → references. Books are numbered from 0 in Bible order. */
export const readRefs = (s: string): Ref[] => s.split(' ').filter(Boolean).flatMap((x) => { const m = /^(\d+)\.(\d+)(?:\.(\d+)(?:-(\d+))?)?$/.exec(x); return m && BOOKS[+m[1]] ? [{ book: BOOKS[+m[1]][0], chapter: +m[2], ...(m[3] ? { verse: +m[3] } : {}), ...(m[4] ? { verseEnd: +m[4] } : {}) }] : []; });
/** Take the asking away and keep the subject: "what does the Bible say about being afraid?" → "being afraid". */
export const subject = (q: string) => q.toLowerCase().replace(/[?!.“”"]/g, '').replace(/^(please )?(show me |find me |find |give me |i need |any )?/, '').replace(/^(some )?(bible )?(verses?|scriptures?|passages?|quotes?)\s+(about|on|for|when|to do with)\s+/, '').replace(/^what does (the bible|scripture|god) say (about|on)\s+/, '').trim();
const asked = (q: string) => subject(q) !== q.toLowerCase().replace(/[?!.“”"]/g, '').trim();

/** Topics that fit, best first: the same name, then names with the same words, then names that hold all of them. */
export function matchNames(names: string[], q: string, limit = 6): string[] {
  const s = subject(q), w = s.split(/[^a-z']+/).filter((x) => x && !['the', 'of', 'a', 'and', 'being', 'to', 'in', 'my'].includes(x)).map(stem); if (!w.length) return [];
  const wide = w.length <= 3 || asked(q);
  return names.map((n) => {
    const nw = n.toLowerCase().split(/[^a-z']+/).filter(Boolean).map(stem); const set = new Set(nw);
    const score = n.toLowerCase() === s ? 100 : w.every((x) => set.has(x)) ? 80 - (nw.length - w.length) * 4 : wide && w.length > 1 && w.some((x) => x.length > 3 && set.has(x)) && nw.length === 1 ? 30 : 0;
    return [n, score] as const;
  }).filter(([, x]) => x > 0).sort((a, b) => b[1] - a[1] || a[0].length - b[0].length).slice(0, limit).map(([n]) => n);
}
export function themesFrom([nave, open]: [Nave, Record<string, string>], q: string): Theme[] {
  const a = matchNames(Object.keys(open), q, 3).map((n): Theme => ({ name: n, source: 'open', groups: [{ title: 'Readers’ most chosen', refs: readRefs(open[n]) }] }));
  const b = matchNames(Object.keys(nave), q, 3).map((n): Theme => ({ name: n[0] + n.slice(1).toLowerCase(), source: 'nave', see: nave[n][1], groups: nave[n][0].map(([title, refs]) => ({ title, refs: readRefs(refs) })).filter((g) => g.refs.length) })).filter((t) => t.groups.length || t.see?.length);
  return [...a, ...b];
}
export const findThemes = async (q: string) => themesFrom(await loadThemes(), q);

/** The themes a verse belongs to (OpenBible.info), those that rank it highest first. */
export function themesOf(open: Record<string, string>, r: Ref, limit = 12): string[] {
  const b = BOOKS.findIndex(([x]) => x === r.book); if (b < 0 || !r.verse) return [];
  return Object.entries(open).flatMap(([name, list]) => { const at = readRefs(list).findIndex((x) => x.book === r.book && x.chapter === r.chapter && x.verse !== undefined && x.verse <= r.verse! && (x.verseEnd ?? x.verse) >= r.verse!); return at < 0 ? [] : [[name, at] as const]; })
    .sort((x, y) => x[1] - y[1] || x[0].localeCompare(y[0])).slice(0, limit).map(([n]) => n);
}
