// Sermon notes (STU-017), and the verses live listening heard (BIB-036) turning up in them.
import { refLabel, type Ref } from '../bible';
import { clock } from '../scripture/sermon';

export type Sermon = { id: string; title: string; at: number; notes: string; point: string; challenge: string; todo: string };
export const newSermon = (at: number): Sermon => ({ id: `s${at.toString(36)}`, at, title: '', notes: '', point: '', challenge: '', todo: '' });
const sameDay = (a: number, b: number) => new Date(a).toDateString() === new Date(b).toDateString();

/** Puts heard verses into the notes from that day, or into new ones. The reference comes first, so the notes page finds it.
 *  Doing it twice adds only what's new, and nothing already written is touched. */
export function withHeard(all: Sermon[], heard: { ref: Ref; at: number }[], started: number): { all: Sermon[]; id: string; added: number } {
  const old = all.find((s) => sameDay(s.at, started)), s = old ?? newSermon(started);
  const have = new Set(s.notes.split('\n').map((l) => l.trim()));
  const lines = [...new Set(heard.map((h) => `${refLabel(h.ref)} (${clock(h.at)} in)`))].filter((l) => !have.has(l));
  if (old && !lines.length) return { all, id: s.id, added: 0 };
  const next = { ...s, notes: s.notes + (s.notes && !s.notes.endsWith('\n') ? '\n' : '') + lines.join('\n') };
  return { all: old ? all.map((x) => (x.id === s.id ? next : x)) : [next, ...all], id: s.id, added: lines.length };
}
