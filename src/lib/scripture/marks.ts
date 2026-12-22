// Highlights, notes and bookmarks (BIB-012). Kept by standard reference ("Psalms 23:2"), whatever version they were made in,
// so they follow the verse into every other version. Every change is dated in `marks-log`, so two phones can be brought
// together without either losing a highlight, and something deleted on one stays deleted.
import { BOOKS, EXTRA_BOOKS, refLabel } from '../bible';

export const HUES = [['rose', 'Love', '#D981B7'], ['gold', 'Hope', '#F7B267'], ['violet', 'Peace', '#9B89C8'], ['green', 'Growth', '#6EE7B7']] as const;
/** A colour the reader made: its own name and value. Highlights store the id, so renaming a colour renames them all. */
export type Hue = { id: string; name: string; hex: string };
export const isHex = (s: string) => /^#[0-9a-f]{6}$/i.test(s);
export const allHues = (own: Hue[]): Hue[] => [...HUES.map(([id, name, hex]) => ({ id, name, hex })), ...own.filter((h) => isHex(h.hex))];
export const hueOf = (id: string | undefined, own: Hue[]) => (id ? allHues(own).find((h) => h.id === id) : undefined);

export const markId = (s: { book: string; chapter: number; verse: number }) => `${s.book} ${s.chapter}:${s.verse}`;
export function readId(id: string) { const m = /^(.+) (\d+):(\d+)$/.exec(id); return m ? { book: m[1], chapter: +m[2], verse: +m[3] } : null; }
const ORDER = [...BOOKS.map(([b]) => b), ...EXTRA_BOOKS.map(([b]) => b)];
/** Bible order. */
export const inOrder = (ids: string[]) => { const at = (id: string) => { const r = readId(id); return r ? ORDER.indexOf(r.book) * 1e6 + r.chapter * 1e3 + r.verse : 1e12; }; return [...ids].sort((a, b) => at(a) - at(b)); };

export const LOG_KEY = 'marks-log';
export type Log = Record<string, number>;
type Kind = 'highlights' | 'notes' | 'bookmarks' | 'highlight-colours';
const KINDS: Kind[] = ['highlights', 'notes', 'bookmarks', 'highlight-colours'];
export const stamp = (log: Log, kind: Kind, id: string, now = Date.now()): Log => ({ ...log, [`${kind}|${id}`]: now });

const parse = (s: string | null | undefined): unknown => { try { return JSON.parse(s ?? 'null'); } catch { return null; } };
const asMap = (kind: Kind, raw: unknown): Record<string, unknown> => {
  if (kind === 'bookmarks') return Object.fromEntries((Array.isArray(raw) ? raw : []).filter((x) => typeof x === 'string').map((x) => [x, true]));
  if (kind === 'highlight-colours') return Object.fromEntries((Array.isArray(raw) ? raw as Hue[] : []).filter((h) => h && typeof h.id === 'string' && isHex(String(h.hex))).map((h) => [h.id, h]));
  return raw && typeof raw === 'object' && !Array.isArray(raw) ? raw as Record<string, unknown> : {};
};
const back = (kind: Kind, m: Record<string, unknown>) => JSON.stringify(kind === 'bookmarks' ? Object.keys(m) : kind === 'highlight-colours' ? Object.values(m) : m);
type Raw = Record<string, string | null | undefined>;

/** Bring two copies together. For each verse the later change wins, whether it added or removed; with no date on either
 *  side (older builds) nothing is thrown away. Returns raw strings for the keys either side has. */
export function mergeMarks(mine: Raw, theirs: Raw): Record<string, string> {
  const a = (parse(mine[LOG_KEY]) ?? {}) as Log, b = (parse(theirs[LOG_KEY]) ?? {}) as Log;
  const out: Record<string, string> = {};
  for (const kind of KINDS) {
    if (mine[kind] == null && theirs[kind] == null) continue;
    const x = asMap(kind, parse(mine[kind])), y = asMap(kind, parse(theirs[kind])), m: Record<string, unknown> = {};
    for (const id of new Set([...Object.keys(x), ...Object.keys(y)])) {
      const ta = a[`${kind}|${id}`] ?? 0, tb = b[`${kind}|${id}`] ?? 0;
      const v = ta === tb ? x[id] ?? y[id] : ta > tb ? x[id] : y[id];
      if (v !== undefined) m[id] = v;
    }
    out[kind] = back(kind, m);
  }
  const log = { ...a }; for (const [k, t] of Object.entries(b)) log[k] = Math.max(log[k] ?? 0, t);
  if (Object.keys(log).length) out[LOG_KEY] = JSON.stringify(log);
  return out;
}
export const MARK_KEYS = new Set<string>([...KINDS, LOG_KEY]);

export type Saved = { marks: Record<string, string>; notes: Record<string, string>; bookmarks: string[]; own: Hue[] };
/** Everything saved, as a page anyone can read or print (BIB-012). `text` gives a verse's words where the phone has them. */
export function exportMarks(s: Saved, text: (id: string) => string | undefined, version: string, notice: string): string {
  const ids = inOrder([...new Set([...Object.keys(s.marks), ...Object.keys(s.notes), ...s.bookmarks])]);
  const lines = ['# My Bible: highlights, notes and bookmarks', ''];
  for (const id of ids) {
    const r = readId(id); if (!r) continue;
    const tags = [s.marks[id] && `Highlight: ${hueOf(s.marks[id], s.own)?.name ?? 'a colour since removed'}`, s.bookmarks.includes(id) && 'Bookmarked'].filter(Boolean);
    lines.push(`## ${refLabel(r)}`); const t = text(id); if (t) lines.push(`> ${t} (${version})`);
    if (tags.length) lines.push('', tags.join('. ') + '.'); if (s.notes[id]) lines.push('', s.notes[id]); lines.push('');
  }
  lines.push('---', `${version}: ${notice}`); return lines.join('\n');
}
