// Staff side of Global Connect (ADM-007, ADM-008, SAFE-002). Every change writes its audit entry in the same batch,
// one entry per document changed, and the rules refuse the change without it.
import { cloud } from '../cloud';
import { QUEUE } from '../moderation';
import type { Church, Org, OrgApp } from './network';

const fs = () => Promise.all([cloud(), import('firebase/firestore')]);
const ms = (t: unknown) => (t as { toMillis?: () => number })?.toMillis?.() ?? 0;
type B = import('firebase/firestore').WriteBatch;
type Step = { action: string; target: string; write: (b: B, audit: string, now: import('firebase/firestore').FieldValue) => void };

async function staff(uid: string, steps: Step[], note?: string) {
  const [{ db }, f] = await fs();
  const b = f.writeBatch(db);
  for (const s of steps) {
    const a = f.doc(f.collection(db, 'audit'));
    b.set(a, { by: uid, action: s.action.slice(0, 30), target: s.target, at: f.serverTimestamp(), ...(note ? { note: note.slice(0, 500) } : {}) });
    s.write(b, a.id, f.serverTimestamp());
  }
  await b.commit();
}
const ref = async (path: string) => { const [{ db }, f] = await fs(); return f.doc(db, path); };

// ---- Post reports (SAFE-001 on the wall and Verse Drop)
export type PostReport = { id: string; path: string; text: string; reason: string; at: number; status: 'open' | 'closed'; priority: 'urgent' | 'normal'; outcome?: string };
/** What still waits, the longest waiting first. Urgent ones are asked for on their own, so nothing handled and no pile of normal
 *  ones can push them out of sight (SAFE-002). Asks the server itself: with no signal, this fails instead of coming back empty. COST_FLAG: one read per report. */
export async function postReports(): Promise<PostReport[]> {
  const [{ db }, f] = await fs();
  const waiting = (p: PostReport['priority']) => f.getDocsFromServer(f.query(f.collection(db, 'postReports'), f.where('priority', '==', p), f.where('status', '==', 'open'), f.orderBy('at', 'asc'), f.limit(QUEUE)));
  const [urgent, normal] = await Promise.all([waiting('urgent'), waiting('normal')]);
  return [...urgent.docs, ...normal.docs].map((d) => { const x = d.data(); return { id: d.id, path: x.path, text: x.text, reason: x.reason, at: ms(x.at), status: x.status, priority: x.priority, outcome: x.outcome }; });
}
/** Hide (or keep) the post and close the report together. */
export async function settleReport(uid: string, r: PostReport, hide: boolean, note?: string) {
  const post = await ref(r.path), rep = await ref(`postReports/${r.id}`);
  const steps: Step[] = [{ action: 'close post report', target: rep.path, write: (b, audit, now) => b.update(rep, { status: 'closed', outcome: hide ? 'Hidden' : 'Kept', handledBy: uid, handledAt: now, audit }) }];
  if (hide) steps.unshift({ action: 'hide post', target: post.path, write: (b, audit) => b.update(post, { hidden: true, audit }) });
  await staff(uid, steps, note);
}

// ---- Partner applications and the verified list (CON-022, CON-024)
export type AppRow = OrgApp & { uid: string };
export async function applications(): Promise<AppRow[]> {
  const [{ db }, f] = await fs();
  const s = await f.getDocs(f.query(f.collection(db, 'orgApps'), f.limit(300)));
  return s.docs.map((d) => ({ ...(d.data() as OrgApp), uid: d.id, at: ms(d.data().at) })).sort((a, b) => (a.at ?? 0) - (b.at ?? 0));
}
export async function decide(uid: string, a: AppRow, status: 'approved' | 'declined' | 'more', reason: string) {
  const app = await ref(`orgApps/${a.uid}`), org = await ref(`orgs/${a.uid}`);
  const steps: Step[] = [{ action: `partner ${status}`, target: app.path, write: (b, audit) => b.update(app, { status, reason: reason.slice(0, 500), audit }) }];
  if (status === 'approved') steps.push({ action: 'verify partner', target: org.path, write: (b, audit, now) => b.set(org, { name: a.name, kind: a.kind, cc: a.cc, region: a.region, city: a.city, website: a.website, status: 'active', since: now, audit }) });
  await staff(uid, steps, reason);
}
export async function setOrgStatus(uid: string, o: Org, status: Org['status'], note: string) {
  const org = await ref(`orgs/${o.uid}`);
  await staff(uid, [{ action: status === 'suspended' ? 'suspend partner' : 'reinstate partner', target: org.path, write: (b, audit) => b.update(org, { status, audit }) }], note);
}
/** Records a spot-check (CON-024). What was checked goes in the note, kept in the audit log. */
export async function recordCheck(uid: string, o: Org, note: string) {
  const org = await ref(`orgs/${o.uid}`);
  await staff(uid, [{ action: 'spot-check partner', target: org.path, write: (b, audit, now) => b.update(org, { checked: now, audit }) }], note);
}
export async function setNeedsMin(uid: string, min: number) {
  const cfg = await ref('config/needs');
  await staff(uid, [{ action: 'needs threshold', target: cfg.path, write: (b, audit) => b.set(cfg, { min, audit }) }]);
}

// ---- Church listings (ADM-008)
export async function churchesToCheck(): Promise<Church[]> {
  const [{ db }, f] = await fs();
  const s = await f.getDocs(f.query(f.collection(db, 'churches'), f.where('verified', '==', false), f.limit(200)));
  return s.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Church, 'id'>) }));
}
export async function verifyChurch(uid: string, c: Church, ok: boolean, note: string) {
  const ch = await ref(`churches/${c.id}`);
  await staff(uid, [{ action: ok ? 'verify church' : 'unlist church', target: ch.path, write: (b, audit) => b.update(ch, { verified: ok, audit }) }], note);
}
