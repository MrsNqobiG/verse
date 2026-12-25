// Study together (STU-018, STU-032, STU-100, STU-102 to STU-104, STU-107): the thinking, with no network in it.
// Nothing here reads the study log, a journal or a map by itself. A person picks one thing, sees it, and sends it (STU-105).
import { BOOKS } from '../bible';
import { blockedReason, type Group } from '../chat';
import { ICONS, addNode, newMap, outline, type StudyMap } from './mapping';
import type { Length, Level } from './session';

export type What = 'study' | 'insight' | 'journal' | 'map';
export type Icon = (typeof ICONS)[number];
type Base = { id: string; from: string; text: string; at: number; hidden?: boolean };
export type Share = Base & { kind: 'share'; what: What; ref?: string; amens: string[]; prayed: string[] };
export type Comment = Base & { kind: 'comment'; on: string };
export type Question = Base & { kind: 'question'; on: string };
export type Note = Base & { kind: 'note'; on: string; icon: Icon };
export type MapLink = Base & { kind: 'link'; on: string; a: string; b: string };
export type Shared = Share | Comment | Question | Note | MapLink;
export const WHAT_LABEL: Record<What, string> = { study: 'Studied', insight: 'Noticed', journal: 'From a journal', map: 'A map, in words' };

/** One thing, ready to be looked over before it goes anywhere. */
export type Draft = { what: What; ref: string; text: string };
/** Must match firestore.rules. */
export const LIMIT = { share: 3000, comment: 1000, question: 500, note: 80, link: 140 } as const;
/** Why this can't go yet, in plain words, or ''. */
export function textProblem(text: string, max: number): string {
  const t = text.trim();
  if (!t) return 'There\'s nothing here yet.';
  if (t.length > max) return `That's ${t.length - max} characters too long. Trim it a little?`;
  return blockedReason(t);
}

type Entry = { ref: string; lines: { a: string }[]; openOn?: string };
/** A sealed letter stays sealed, even from its writer. */
export const sealed = (e: Pick<Entry, 'openOn'>, today: string) => !!e.openOn && e.openOn > today;
/** A journal page as something to share: only the person's own words, never the prompts. */
export const journalDraft = (e: Entry): Draft => ({ what: 'journal', ref: e.ref, text: e.lines.map((l) => l.a.trim()).filter(Boolean).join('\n\n') });
/** A map as words, so everyone in the group can read it or hear it (ACC-010). */
export const mapDraft = (m: StudyMap): Draft => ({ what: 'map', ref: m.ref, text: outline(m).join('\n') });

/** Things from people hidden on this phone stay out of sight here too (SAFE-005). */
export const visible = <T extends { from: string }>(items: T[], blocks: string[]) => items.filter((i) => !blocks.includes(i.from));
/** "You, Ben and Cal". Someone who has left keeps their Amen, without a name. */
export function names(uids: string[], g: Pick<Group, 'names'>, me: string): string {
  const list = [...(uids.includes(me) ? ['You'] : []), ...uids.filter((u) => u !== me).map((u) => g.names[u] ?? 'someone who left')];
  return list.length < 2 ? list[0] ?? '' : `${list.slice(0, -1).join(', ')} and ${list[list.length - 1]}`;
}

// ---- Group goals (STU-103). Chapters read between everyone. No names are kept, so there is nobody to compare.
export type Goal = { book: string; total: number; read: number[]; at: number };
export const chaptersIn = (book: string) => BOOKS.find(([b]) => b === book)?.[1] ?? 0;
export function goalLine(g: Pick<Goal, 'total' | 'read'>): string {
  const n = new Set(g.read).size, left = g.total - n;
  return left <= 0 ? 'All of it, read between you.' : n === 0 ? `${g.total} ${g.total === 1 ? 'chapter' : 'chapters'} to share out.` : `${n} of ${g.total} chapters read between you.`;
}

// ---- Group study (STU-018)
export type GroupStudy = { id: string; leader: string; ref: string; length: Length; level: Level; step: number; key?: string; at: number };
export const STUCK_MS = 6 * 36e5;
/** What a leader who leaves the group puts in place of their own id: still running, nobody leading. Must match firestore.rules. */
export const LEFT = 'left';
export type Role = 'leading' | 'following' | 'stuck' | 'ended';
/** 'stuck': the leader has left the group, or nothing has moved for six hours, so anyone may take over. */
export function roleIn(s: Pick<GroupStudy, 'leader' | 'at'>, g: Pick<Group, 'memberIds'>, me: string, now = Date.now()): Role {
  if (!s.leader) return 'ended';
  if (s.leader === me) return 'leading';
  return !g.memberIds.includes(s.leader) || now - s.at > STUCK_MS ? 'stuck' : 'following';
}
/** The group's map from everyone's own notes and links. Oldest first, so nothing already placed ever jumps.
 *  A link whose note has been deleted or removed simply isn't drawn. */
export function groupMap(items: Shared[], s: Pick<GroupStudy, 'ref' | 'key'>): StudyMap {
  const on = items.filter((i) => !i.hidden).sort((x, y) => x.at - y.at || x.id.localeCompare(y.id));
  let m = newMap(s.ref, s.ref, 0);
  for (const n of on) if (n.kind === 'note') m = addNode(m, { text: n.text, icon: n.icon }, n.id);
  const has = (id: string) => m.nodes.some((n) => n.id === id);
  return { ...m, key: s.key && has(s.key) ? s.key : undefined, edges: on.flatMap((l) => (l.kind === 'link' && has(l.a) && has(l.b) ? [{ a: l.a, b: l.b, why: l.text }] : [])) };
}

// ---- The quiet room (STU-107, SUP-002): sitting together without talking.
export type Chair = { uid: string; until: number };
export const QUIET_MINS = [10, 25, 50] as const;
/** Who is here now, first to leave first. */
export const seated = (chairs: Chair[], now = Date.now()) => chairs.filter((c) => c.until > now).sort((a, b) => a.until - b.until);
export const minsLeft = (until: number, now = Date.now()) => Math.max(0, Math.ceil((until - now) / 60_000));
