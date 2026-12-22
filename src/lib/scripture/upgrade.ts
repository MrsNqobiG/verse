// Before 22 Dec 2026 a highlight, note or bookmark was kept by the number its own version printed. They are now kept by the
// standard number (BIB-006, BIB-012), so older ones are moved over once. They never recorded which version they were made in;
// the version last being read is the best guess there is, and it only matters for the few versions that number differently.
import { LOG_KEY, markId, readId, type Log } from './marks';

export const UPGRADED = 'marks-standard';
const parse = <T,>(s: string | null | undefined, or: T): T => { try { return (JSON.parse(s ?? 'null') as T) ?? or; } catch { return or; } };

/** What changes in this data (raw strings, keyed without the prefix). Empty when it is already done. */
export async function upgradeMarks(data: Record<string, string | null | undefined>): Promise<Record<string, string>> {
  if (data[UPGRADED]) return {};
  const done = { [UPGRADED]: 'true' }, version = parse<string>(data.version, 'kjv');
  const kinds = (['highlights', 'notes', 'bookmarks'] as const).filter((k) => data[k]);
  if (!kinds.length) return {};
  if (version === 'kjv') return done;
  const { toStandard } = await import('./numbering');
  const log = parse<Log>(data[LOG_KEY], {}), out: Record<string, string> = {};
  for (const kind of kinds) {
    // Anything with a date was saved by a build that already used standard numbers.
    const to = (id: string) => { const r = log[`${kind}|${id}`] ? null : readId(id); return r ? markId(toStandard(version as Parameters<typeof toStandard>[0], r)[0]) : id; };
    if (kind === 'bookmarks') { const l = parse<string[]>(data[kind], []); if (Array.isArray(l)) out[kind] = JSON.stringify([...new Set(l.map(to))]); continue; }
    const next: Record<string, string> = {};
    for (const [id, v] of Object.entries(parse<Record<string, string>>(data[kind], {}))) { const n = to(id); next[n] = next[n] === undefined || next[n] === v ? v : kind === 'notes' ? `${next[n]}\n\n${v}` : next[n]; }
    out[kind] = JSON.stringify(next);
  }
  return { ...out, ...done };
}
