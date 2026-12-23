// Moderation console (ADM-001, SAFE-001, SAFE-002, SAFE-005). firestore.rules decide who can do what; every action
// here writes its audit entry in the same batch, and the rules refuse the action without it.
import { cloud } from './cloud';
import { REPORT_REASONS, URGENT_REASONS, clearWritten, getGroup, type Message, type Sanction } from './chat';

export type Role = 'super' | 'moderator';
/** `coll` is 'shared' for something in Study together (STU-102, STU-018); chat reports have none. */
export type Report = { id: string; by: string; gid: string; mid: string; coll?: 'shared'; about: string; text: string; reason: string; at: number; status: 'open' | 'escalated' | 'closed'; priority: 'urgent' | 'normal'; outcome?: string; note?: string; handledBy?: string; handledAt?: number };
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

export async function watchReports(uid: string, cb: (r: Report[]) => void, fail: () => void) {
  const [{ db }, f] = await fs();
  // Staff never see reports about themselves (enforced by the rules, so the query must say so too).
  const q = f.query(f.collection(db, 'reports'), f.where('about', '!=', uid), f.orderBy('about'), f.orderBy('at', 'desc'), f.limit(300)); // COST_FLAG: one read per report
  return f.onSnapshot(q, (s) => cb(s.docs.map((d) => {
    const x = d.data({ serverTimestamps: 'estimate' });
    // Reports filed before the console existed have no status or priority: treat them as open, priority from the reason.
    return { ...(x as Omit<Report, 'id' | 'at' | 'handledAt'>), id: d.id, at: ms(x.at), handledAt: x.handledAt ? ms(x.handledAt) : undefined,
      status: x.status ?? 'open', priority: isUrgent(x.reason) ? 'urgent' : 'normal' };
  })), fail);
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
  return [...s.docs, ...(old?.exists() ? [old] : [])].map((d) => { const x = d.data()!; return { id: d.id, from: x.from, text: x.text, ref: x.ref, hidden: x.hidden, at: ms(x.at) }; }).reverse();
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
/** Ends moderator access to a group's messages, once no report about it is still open. */
export async function closeCase(uid: string, gid: string) {
  // The group closed while this case was open, so its messages were kept as evidence. They go now, before the door shuts;
  // each report keeps its own copy.
  if (!(await getGroup(gid))) await clearWritten(gid);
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
