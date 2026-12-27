// Moderation console (ADM-001, SAFE-001, SAFE-002, SAFE-005). firestore.rules decide who can do what; every action
// here writes its audit entry in the same batch, and the rules refuse the action without it.
import { cloud } from './cloud';
import { REPORT_REASONS, URGENT_REASONS, type Message, type Sanction } from './chat';

export type Role = 'super' | 'moderator';
/** `coll` is 'shared' for something in Study together (STU-102, STU-018); chat reports have none. */
export type Report = { id: string; by: string; gid: string; mid: string; coll?: 'shared'; about: string; text: string; /** What it pointed to: a verse, or the video and second of a pinned moment (MED-060). */ ref?: string; /** Checked by the rules, so only a real pin is shown as a video. */ kind?: 'pin'; reason: string; at: number; status: 'open' | 'escalated' | 'closed'; priority: 'urgent' | 'normal'; outcome?: string; note?: string; handledBy?: string; handledAt?: number };
export type Staff = { uid: string; role: Role | 'removed'; name: string };
export type AuditEntry = { id: string; by: string; action: string; target: string; note?: string; at: number };

/** Response targets, user decision 18 Dec 2026: urgent within 1 hour, everything else within 24 hours. */
export const TARGET_MS = { urgent: 60 * 60_000, normal: 24 * 60 * 60_000 } as const;
export const dueAt = (r: Pick<Report, 'at' | 'priority'>) => r.at + TARGET_MS[r.priority];
export function dueText(r: Pick<Report, 'at' | 'priority'>, now = Date.now()) {
  const ms = dueAt(r) - now, late = ms < 0, m = Math.round(Math.abs(ms) / 60_000);
  const span = m < 60 ? `${m} min` : m < 48 * 60 ? `${Math.round(m / 60)} h` : `${Math.round(m / 1440)} days`;
  return { late, text: late ? `Overdue by ${span}` : `Due in ${span}` };
}
/** Oldest overdue first, then by how soon each is due. Urgent work naturally rises because its target is shorter. */
export const byDue = (a: Report, b: Report) => dueAt(a) - dueAt(b);
export const isUrgent = (reason: string) => URGENT_REASONS.includes(reason);
/** SAFE-006: shield moderators from sexual content until they choose to look. */
export const shielded = (reason: string) => reason === 'Something sexual';

const fs = () => Promise.all([cloud(), import('firebase/firestore')]);
const ms = (t: unknown) => (t as { toMillis?: () => number })?.toMillis?.() ?? 0;

export async function roleOf(uid: string): Promise<Role | null> {
  const [{ db }, f] = await fs();
  try { const s = await f.getDoc(f.doc(db, 'admins', uid)); const r = s.data()?.role; return r === 'super' || r === 'moderator' ? r : null; }
  catch { return null; }
}

/** How many waiting reports of each priority the queue loads at once, and how many handled ones. COST_FLAG: one read per report. */
export const QUEUE = 300, HANDLED = 50;
/** The queue, live. Urgent, normal and handled reports are asked for separately, and those that have waited longest come
 *  first, so neither handled ones nor a pile of normal ones can push an urgent one out of sight (SAFE-002). */
export async function watchReports(uid: string, cb: (r: Report[]) => void, fail: () => void) {
  const [{ db }, f] = await fs();
  // Staff never see reports about themselves (enforced by the rules, so the query must say so too).
  const mine = f.where('about', '!=', uid), all = f.collection(db, 'reports');
  const waiting = (p: Report['priority']) => f.query(all, f.where('priority', '==', p), f.where('status', 'in', ['open', 'escalated']), mine, f.orderBy('at', 'asc'), f.limit(QUEUE));
  const parts: (Report[] | undefined)[] = [undefined, undefined, undefined];
  let t: ReturnType<typeof setTimeout> | undefined;
  const offs = [waiting('urgent'), waiting('normal'), f.query(all, f.where('status', '==', 'closed'), mine, f.orderBy('handledAt', 'desc'), f.limit(HANDLED))].map((q, i) => f.onSnapshot(q, { includeMetadataChanges: true }, (s) => {
    if (!parts[i] && s.metadata.fromCache) return; // no signal yet: an empty phone is not an empty queue
    parts[i] = s.docs.map((d) => {
      const x = d.data({ serverTimestamps: 'estimate' });
      return { ...(x as Omit<Report, 'id' | 'at' | 'handledAt'>), id: d.id, at: ms(x.at), handledAt: x.handledAt ? ms(x.handledAt) : undefined, priority: isUrgent(x.reason) ? 'urgent' : 'normal' };
    });
    // A report that is handled or reopened leaves one part and joins another a moment apart: wait for both, so it never blinks out.
    clearTimeout(t);
    t = setTimeout(() => { if (parts.every((x) => x)) cb([...new Map(parts.flatMap((x) => x!).map((r) => [r.id, r])).values()]); }, 30);
  }, fail));
  return () => { clearTimeout(t); offs.forEach((off) => off()); };
}
/** Whether more may be waiting than the queue has loaded. They show up as the older ones are handled. */
export const more = (rs: Report[]) => {
  const full = (p: Report['priority']) => rs.filter((r) => r.priority === p && r.status !== 'closed').length >= QUEUE;
  return { urgent: full('urgent'), normal: full('normal') };
};
/** Every report about this person, handled or not. */
export async function countAbout(who: string) {
  const [{ db }, f] = await fs();
  return (await f.getCountFromServer(f.query(f.collection(db, 'reports'), f.where('about', '==', who)))).data().count;
}

export async function groupFor(gid: string) {
  const [{ db }, f] = await fs();
  const s = await f.getDoc(f.doc(db, 'groups', gid));
  return s.exists() ? (s.data() as { name: string; kind: string; church: string; names: Record<string, string>; memberIds: string[] }) : null;
}
/** Evidence: the group's recent messages, readable only while its case is open. */
/** The newest 40, and always the reported one (`mid`), however old it is: removing it must never depend on how much came after. */
export async function context(gid: string, coll: 'messages' | 'shared' = 'messages', mid?: string): Promise<Message[]> {
  const [{ db }, f] = await fs();
  const s = await f.getDocs(f.query(f.collection(db, 'groups', gid, coll), f.orderBy('at', 'desc'), f.limit(40)));
  const old = mid && !s.docs.some((d) => d.id === mid) ? await f.getDoc(f.doc(db, 'groups', gid, coll, mid)) : null;
  return [...s.docs, ...(old?.exists() ? [old] : [])].map((d) => { const x = d.data()!; return { id: d.id, from: x.from, text: x.text, ref: x.ref, kind: x.kind, hidden: x.hidden, at: ms(x.at) }; }).reverse();
}

/** Runs one staff action with its audit entry in a single batch. */
async function audited(uid: string, action: string, target: string, note: string | undefined, write: (b: import('firebase/firestore').WriteBatch, audit: string, now: import('firebase/firestore').FieldValue) => void, report?: string) {
  const [{ db }, f] = await fs();
  const b = f.writeBatch(db);
  const a = f.doc(f.collection(db, 'audit'));
  b.set(a, { by: uid, action, target, at: f.serverTimestamp(), ...(note ? { note: note.slice(0, 500) } : {}), ...(report ? { report } : {}) });
  write(b, a.id, f.serverTimestamp());
  await b.commit();
}
const docRef = async (path: string) => { const [{ db }, f] = await fs(); return f.doc(db, path); };

/** Whether this is the message that was reported, and not another its sender has since put in its place under the same id: the
 *  rules refuse to remove or restore that on this report. A report filed without what it pointed to can't be held to it. */
export const isReported = (r: Pick<Report, 'mid' | 'about' | 'text' | 'ref' | 'kind'>, m: Pick<Message, 'id' | 'from' | 'text' | 'ref' | 'kind' | 'hidden'>) =>
  m.id === r.mid && m.from === r.about && (!!m.hidden || m.text === r.text) && (!r.ref || m.ref === r.ref) && (!r.kind || m.kind === r.kind);
/** Remove blanks the text for every member; restore puts back the copy the report holds (the rules check both). */
export async function setHidden(uid: string, r: Report, hidden: boolean, note?: string) {
  const ref = await docRef(`groups/${r.gid}/${r.coll ?? 'messages'}/${r.mid}`);
  await audited(uid, hidden ? 'remove message' : 'restore message', ref.path, note, (b, audit) => b.update(ref, { hidden, text: hidden ? '' : r.text, audit }), r.id);
}
export async function sanctionOf(who: string): Promise<Sanction | null> {
  const [{ db }, f] = await fs();
  const s = await f.getDoc(f.doc(db, 'sanctions', who));
  if (!s.exists()) return null;
  const d = s.data();
  return { kind: d.kind, reason: d.reason, until: d.until ? ms(d.until) : undefined };
}
/** The person is told the report's category; the moderator's note goes only to the audit log. */
export async function sanction(uid: string, r: Report, kind: 'warn' | 'suspend' | 'ban' | 'lifted', note?: string, days = 7) {
  const [{ db }, f] = await fs();
  const ref = f.doc(db, 'sanctions', r.about);
  const report = r.id, reason = kind === 'lifted' ? 'Lifted after review' : (REPORT_REASONS as readonly string[]).includes(r.reason) ? r.reason : 'Something else';
  await audited(uid, kind, ref.path, note || undefined, (b, audit, now) => b.set(ref, {
    kind, reason, by: uid, at: now, audit, ...(kind === 'suspend' ? { until: f.Timestamp.fromMillis(Date.now() + days * 86_400_000) } : {}),
  }), report);
}
export async function setStatus(uid: string, r: Report, status: Report['status'], outcome: string, note?: string) {
  const ref = await docRef(`reports/${r.id}`);
  await audited(uid, status === 'escalated' ? 'escalate' : status === 'closed' ? 'close report' : 'reopen report', ref.path, note,
    (b, audit, now) => b.update(ref, { status, priority: r.priority, outcome, handledBy: uid, handledAt: now, audit, ...(note ? { note: note.slice(0, 500) } : {}) }), r.id);
}
/** Ends moderator access to a group's messages, unless a report on it still waits. The server is asked, because the queue may
 *  not have loaded them all. One about the person closing it can't be seen here, and saying so would tell them they were
 *  reported. Another moderator still has it, and opening it opens the case again. */
export async function closeCaseIfDone(uid: string, gid: string) {
  const [{ db }, f] = await fs();
  const q = f.query(f.collection(db, 'reports'), f.where('gid', '==', gid), f.where('status', 'in', ['open', 'escalated']), f.where('about', '!=', uid), f.orderBy('about'), f.limit(1));
  if ((await f.getDocsFromServer(q)).empty) await closeCase(uid, gid);
}
export async function closeCase(uid: string, gid: string) {
  const ref = await docRef(`cases/${gid}`);
  await audited(uid, 'close case', ref.path, undefined, (b, audit, now) => b.set(ref, { at: now, open: false, audit }));
}
/** Opens a group to moderators on the strength of a live report (a reopened one, or one filed before cases existed). */
export async function openCase(uid: string, r: Report) {
  const ref = await docRef(`cases/${r.gid}`);
  await audited(uid, 'open case', ref.path, undefined, (b, audit, now) => b.set(ref, { at: now, open: true, report: r.id, audit }), r.id);
}

export async function listStaff(): Promise<Staff[]> {
  const [{ db }, f] = await fs();
  return (await f.getDocs(f.collection(db, 'admins'))).docs.map((d) => ({ uid: d.id, role: d.data().role, name: d.data().name }));
}
export async function setRole(uid: string, who: string, role: Staff['role'], name: string) {
  const ref = await docRef(`admins/${who}`);
  await audited(uid, `role: ${role}`, ref.path, undefined, (b, audit, now) => b.set(ref, { role, name: name.slice(0, 40), by: uid, at: now, audit }));
}
export async function recentAudit(): Promise<AuditEntry[]> {
  const [{ db }, f] = await fs();
  const s = await f.getDocs(f.query(f.collection(db, 'audit'), f.orderBy('at', 'desc'), f.limit(100)));
  return s.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<AuditEntry, 'id' | 'at'>), at: ms(d.data().at) }));
}
