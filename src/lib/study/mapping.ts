// The map canvas (STU-022): group, connect, mark the key verse. Positions are only a picture: everything a map says is
// also in its outline, which can be read aloud and edited without dragging (ACC-010).
import type { Link } from './original';

export type Node = { id: string; text: string; ref?: string; x: number; y: number; group?: string; icon?: string };
export type Edge = { a: string; b: string; why: string };
export type StudyMap = { id: string; title: string; ref: string; nodes: Node[]; edges: Edge[]; key?: string; at: number };
export const ICONS = ['person', 'place', 'question', 'heart', 'warning', 'light'] as const;
export const newMap = (title: string, ref: string, at: number): StudyMap => ({ id: `m${at.toString(36)}`, title, ref, nodes: [], edges: [], at });

/** Put a new node in the next free spot of a three-wide grid, so nothing lands on top of anything else. */
export function place(nodes: Node[]): { x: number; y: number } {
  for (let i = 0; ; i++) { const x = 18 + (i % 3) * 32, y = 12 + Math.floor(i / 3) * 20; if (!nodes.some((n) => Math.abs(n.x - x) < 14 && Math.abs(n.y - y) < 10)) return { x, y }; }
}
export const addNode = (m: StudyMap, n: Pick<Node, 'text'> & Partial<Node>, id: string): StudyMap => ({ ...m, nodes: [...m.nodes, { ...place(m.nodes), ...n, id, text: n.text.trim().slice(0, 80) }] });
export const removeNode = (m: StudyMap, id: string): StudyMap => ({ ...m, nodes: m.nodes.filter((n) => n.id !== id), edges: m.edges.filter((e) => e.a !== id && e.b !== id), key: m.key === id ? undefined : m.key });
export const nudge = (m: StudyMap, id: string, dx: number, dy: number): StudyMap => ({ ...m, nodes: m.nodes.map((n) => (n.id === id ? { ...n, x: Math.min(86, Math.max(14, n.x + dx)), y: Math.max(8, n.y + dy) } : n)) });
/** Joining the same two again changes the reason; it never draws two lines. */
export function connect(m: StudyMap, a: string, b: string, why: string): StudyMap {
  if (a === b || !m.nodes.some((n) => n.id === a) || !m.nodes.some((n) => n.id === b)) return m;
  const same = (e: Edge) => (e.a === a && e.b === b) || (e.a === b && e.b === a);
  return { ...m, edges: [...m.edges.filter((e) => !same(e)), { a, b, why: why.trim().slice(0, 140) }] };
}
/** STU-007: the person draws the line, the data answers after. Backed by readers' cross references, or "your idea, explain
 *  it". Never "wrong". */
export function backing(a: Node, b: Node, links: Record<string, Link[]>): 'backed' | 'idea' {
  const hits = (x?: string, y?: string) => { const m = /^(.*) (\d+):(\d+)$/.exec(y ?? ''); return !!x && !!m && (links[x] ?? []).some((l) => l.book === m[1] && l.chapter === Number(m[2]) && Number(m[3]) >= l.verse && Number(m[3]) <= (l.endVerse ?? l.verse)); };
  return hits(a.ref, b.ref) || hits(b.ref, a.ref) ? 'backed' : 'idea';
}
/** The whole map in words, key verse first, then by group, then the connections. */
export function outline(m: StudyMap): string[] {
  const name = (id: string) => m.nodes.find((n) => n.id === id)?.text ?? '', key = m.nodes.find((n) => n.id === m.key), out: string[] = [];
  if (key) out.push(`Key verse: ${key.text}.`);
  const groups = [...new Set(m.nodes.map((n) => n.group ?? ''))].sort((a, b) => Number(!a) - Number(!b));
  for (const g of groups) { const list = m.nodes.filter((n) => (n.group ?? '') === g).map((n) => n.text); if (list.length) out.push(`${g || 'Not grouped yet'}: ${list.join('; ')}.`); }
  for (const e of m.edges) out.push(`${name(e.a)} connects to ${name(e.b)}${e.why ? `, because ${e.why.replace(/[.\s]+$/, '')}` : ''}.`);
  return out.length ? out : ['Nothing on this map yet.'];
}
