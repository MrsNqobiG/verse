import { readFileSync } from 'node:fs';
import { afterAll, beforeAll, beforeEach, describe, it } from 'vitest';
import { assertFails, assertSucceeds, initializeTestEnvironment, type RulesTestEnvironment } from '@firebase/rules-unit-testing';
import { Timestamp, query, where, addDoc, collection, doc, getDoc, getDocs, serverTimestamp, setDoc, updateDoc, writeBatch, type Firestore } from 'firebase/firestore';

// Moderation console (ADM-001, SAFE-001, SAFE-002, SAFE-005): staff roles, audit trail, sanctions, evidence access.
let env: RulesTestEnvironment;
const Y = new Date().getFullYear();
const db = (uid: string) => env.authenticatedContext(uid).firestore();
const seed = (path: string, data: object) => env.withSecurityRulesDisabled(async (c) => { await setDoc(doc(c.firestore(), path), data); });

beforeAll(async () => {
  env = await initializeTestEnvironment({ projectId: 'demo-verse', firestore: { rules: readFileSync('firestore.rules', 'utf8'), host: '127.0.0.1', port: 8085 } });
});
afterAll(async () => { await env?.cleanup(); });
beforeEach(async () => {
  await env.clearFirestore();
  for (const [u, by] of [['ana', Y - 30], ['ben', Y - 40], ['sue', Y - 50], ['max', Y - 35]] as const) await seed(`profiles/${u}`, { by, bm: 1, name: u });
  await seed('admins/sue', { role: 'super', name: 'Sue' });
  await seed('admins/max', { role: 'moderator', name: 'Max' });
  await seed('groups/g1', { kind: 'circle', name: 'C', church: '', owner: 'ana', memberIds: ['ana', 'ben'], names: { ana: 'Ana', ben: 'Ben' }, at: new Date() });
  await seed('groups/g1/messages/m1', { from: 'ben', text: 'nasty', at: new Date() });
  await seed('cases/g1', { at: new Date(), open: false });
  await seed('reports/rb', { by: 'ana', gid: 'g1', mid: 'm1', about: 'ben', text: 'nasty', reason: 'Something else', at: new Date(), status: 'open', priority: 'normal' });
});

const report = (over: object = {}) => ({ by: 'ana', gid: 'g1', mid: 'm1', about: 'ben', text: 'nasty', reason: 'Harassment or bullying', at: serverTimestamp(), status: 'open', priority: 'normal', ...over });
async function staff(uid: string, path: string, data: Record<string, unknown>, opts: { audit?: boolean; update?: boolean; target?: string; action?: string; report?: string } = {}) {
  const d = db(uid); const b = writeBatch(d); const a = doc(collection(d, 'audit'));
  if (opts.audit !== false) b.set(a, { by: uid, action: opts.action ?? (data.kind as string) ?? 'test', target: opts.target ?? path, at: serverTimestamp(), ...((opts.report ?? (path.startsWith('sanctions/') ? 'rb' : undefined)) ? { report: opts.report ?? 'rb' } : {}) });
  const body = { ...data, audit: a.id };
  if (opts.update) b.update(doc(d, path), body); else b.set(doc(d, path), body);
  return b.commit();
}

describe('reports', () => {
  it('members file them with the right priority; others cannot', async () => {
    await assertSucceeds(addDoc(collection(db('ana'), 'reports'), report()));
    await assertFails(addDoc(collection(db('ana'), 'reports'), report({ reason: 'Something sexual', priority: 'normal' })));
    await assertSucceeds(addDoc(collection(db('ana'), 'reports'), report({ reason: 'Something sexual', priority: 'urgent' })));
    await assertFails(addDoc(collection(db('sue'), 'reports'), report({ by: 'sue' })));
    await assertFails(addDoc(collection(db('ana'), 'reports'), report({ status: 'closed' })));
  });
  it('only staff can read them', async () => {
    await seed('reports/r1', { ...report(), at: new Date() });
    await assertFails(getDoc(doc(db('ana'), 'reports/r1')));
    await assertSucceeds(getDoc(doc(db('max'), 'reports/r1')));
    await assertSucceeds(getDocs(query(collection(db('max'), 'reports'), where('about', '!=', 'max'))));
  });
  it('staff close them only with an audit entry', async () => {
    await seed('reports/r1', { ...report(), at: new Date() });
    const body = { status: 'closed', outcome: 'removed', handledBy: 'max', handledAt: serverTimestamp() };
    await assertFails(staff('max', 'reports/r1', body, { audit: false, update: true }));
    await assertSucceeds(staff('max', 'reports/r1', body, { update: true }));
    await assertFails(staff('ana', 'reports/r1', { ...body, handledBy: 'ana' }, { update: true }));
  });
});

describe('evidence', () => {
  it('opens a group\'s messages to moderators only while a case is open', async () => {
    await assertFails(getDocs(collection(db('max'), 'groups/g1/messages')));
    await assertSucceeds(setDoc(doc(db('ana'), 'cases/g1'), { at: serverTimestamp(), open: true }));
    await assertSucceeds(getDocs(collection(db('max'), 'groups/g1/messages')));
    await assertFails(setDoc(doc(db('sue'), 'cases/g1'), { at: serverTimestamp(), open: true }));
    await assertSucceeds(staff('max', 'cases/g1', { at: serverTimestamp(), open: false }));
    await assertFails(getDocs(collection(db('max'), 'groups/g1/messages')));
  });
  it('lets a moderator remove and restore a message, never edit it', async () => {
    await seed('cases/g1', { at: new Date(), open: true });
    await seed('reports/r1', { ...report(), at: new Date() });
    await assertSucceeds(staff('max', 'groups/g1/messages/m1', { hidden: true, text: '' }, { update: true, report: 'r1' }));
    await assertSucceeds(staff('max', 'groups/g1/messages/m1', { hidden: false, text: 'nasty' }, { update: true, report: 'r1' }));
    await assertFails(staff('max', 'groups/g1/messages/m1', { text: 'edited' }, { update: true }));
    await assertFails(updateDoc(doc(db('ana'), 'groups/g1/messages/m1'), { hidden: true }));
  });
});

describe('sanctions', () => {
  it('a suspension stops posting until it ends; a warning does not', async () => {
    await seed('sanctions/ben', { kind: 'warn', reason: 'x', by: 'max', at: new Date() });
    await assertSucceeds(addDoc(collection(db('ben'), 'groups/g1/messages'), { from: 'ben', text: 'hi', at: serverTimestamp() }));
    await seed('sanctions/ben', { kind: 'suspend', until: Timestamp.fromMillis(Date.now() + 86400000), reason: 'x', by: 'max', at: new Date() });
    await assertFails(addDoc(collection(db('ben'), 'groups/g1/messages'), { from: 'ben', text: 'hi', at: serverTimestamp() }));
    await seed('sanctions/ben', { kind: 'suspend', until: Timestamp.fromMillis(Date.now() - 1000), reason: 'x', by: 'max', at: new Date() });
    await assertSucceeds(addDoc(collection(db('ben'), 'groups/g1/messages'), { from: 'ben', text: 'hi', at: serverTimestamp() }));
  });
  it('a ban stops posting, joining and starting groups', async () => {
    await seed('sanctions/ben', { kind: 'ban', reason: 'x', by: 'max', at: new Date() });
    await assertFails(addDoc(collection(db('ben'), 'groups/g1/messages'), { from: 'ben', text: 'hi', at: serverTimestamp() }));
    await assertFails(setDoc(doc(db('ben'), 'groups/g2'), { kind: 'circle', name: 'N', church: '', owner: 'ben', memberIds: ['ben'], names: { ben: 'Ben' }, at: serverTimestamp() }));
  });
  it('moderators sanction members with an audit entry, not themselves or other staff', async () => {
    const s = (by: string) => ({ kind: 'ban', reason: 'Something else', by, at: serverTimestamp() });
    await assertSucceeds(staff('max', 'sanctions/ben', s('max')));
    await assertFails(staff('max', 'sanctions/ana', s('max'), { audit: false }));
    await assertFails(staff('max', 'sanctions/max', s('max')));
    await assertFails(staff('max', 'sanctions/sue', s('max')));
    await assertFails(staff('ana', 'sanctions/ben', s('ana')));
    await assertSucceeds(getDoc(doc(db('ben'), 'sanctions/ben')));
  });
});

describe('holes found in review', () => {
  it('a report must quote the real message and its real sender', async () => {
    await assertFails(addDoc(collection(db('ana'), 'reports'), report({ text: 'made up' })));
    await assertFails(addDoc(collection(db('ana'), 'reports'), report({ about: 'ana' })));
    await assertFails(addDoc(collection(db('ana'), 'reports'), report({ mid: 'nope' })));
  });
  it('a moderator can open a case only for a group with a live report', async () => {
    await seed('groups/g2', { kind: 'circle', name: 'D', church: '', owner: 'ana', memberIds: ['ana'], names: { ana: 'Ana' }, at: new Date() });
    await assertFails(staff('max', 'cases/g2', { at: serverTimestamp(), open: true }));
    await seed('reports/r1', { ...report(), at: new Date() });
    await assertFails(staff('max', 'cases/g2', { at: serverTimestamp(), open: true, report: 'r1' }));
    await assertSucceeds(staff('max', 'cases/g1', { at: serverTimestamp(), open: true, report: 'r1' }));
    await seed('reports/r1', { ...report(), status: 'closed', at: new Date() });
    await assertFails(staff('max', 'cases/g1', { at: serverTimestamp(), open: true, report: 'r1' }));
  });
  it('the audit entry must name the thing changed and, for sanctions, the kind', async () => {
    await assertFails(staff('max', 'sanctions/ben', { kind: 'ban', reason: 'x', by: 'max', at: serverTimestamp() }, { target: 'reports/r9' }));
    await assertFails(staff('max', 'sanctions/ben', { kind: 'ban', reason: 'x', by: 'max', at: serverTimestamp() }, { action: 'warn' }));
  });
  it('a later warning cannot undo a ban or a running suspension; lifting can', async () => {
    await seed('sanctions/ben', { kind: 'ban', reason: 'x', by: 'max', at: new Date() });
    const s = (kind: string, extra = {}) => ({ kind, reason: 'Something else', by: 'max', at: serverTimestamp(), ...extra });
    await assertFails(staff('max', 'sanctions/ben', s('warn')));
    await assertFails(staff('max', 'sanctions/ben', s('suspend', { until: Timestamp.fromMillis(Date.now() + 1e8) })));
    await seed('sanctions/ben', { kind: 'suspend', until: Timestamp.fromMillis(Date.now() + 1e8), reason: 'x', by: 'max', at: new Date() });
    await assertFails(staff('max', 'sanctions/ben', s('warn')));
    await assertSucceeds(staff('max', 'sanctions/ben', s('lifted')));
    await assertSucceeds(staff('max', 'sanctions/ben', s('warn')));
  });
  it('removing blanks the text for members; restoring puts back the reported copy only', async () => {
    await seed('cases/g1', { at: new Date(), open: true });
    await seed('reports/r1', { ...report(), at: new Date() });
    const m = 'groups/g1/messages/m1';
    await assertFails(staff('max', m, { hidden: true }, { update: true, report: 'r1' }));
    await assertSucceeds(staff('max', m, { hidden: true, text: '' }, { update: true, report: 'r1' }));
    await assertFails(staff('max', m, { hidden: false, text: 'something else' }, { update: true, report: 'r1' }));
    await assertSucceeds(staff('max', m, { hidden: false, text: 'nasty' }, { update: true, report: 'r1' }));
  });
  it('acts on the message that was reported, never on another put in its place (SAFE-002, MED-060)', async () => {
    const m = 'groups/g1/messages/m1', A = 'aaaaaaaaaaa@754', B = 'bbbbbbbbbbb@10', pin = { from: 'ben', text: 'Pinned', kind: 'pin', at: new Date() };
    await seed('cases/g1', { at: new Date(), open: true });
    await seed('reports/r1', { ...report({ text: 'Pinned', ref: A, kind: 'pin' }), at: new Date() });
    const remove = (r = 'r1') => staff('max', m, { hidden: true, text: '' }, { update: true, report: r }), restore = (text = 'Pinned', r = 'r1') => staff('max', m, { hidden: false, text }, { update: true, report: r });
    for (const other of [{ ...pin, ref: B }, { ...pin, ref: A, from: 'ana' }, { ...pin, ref: A, text: 'Something else' }, { from: 'ben', text: 'Pinned', ref: A, at: new Date() }]) { await seed(m, other); await assertFails(remove()); }
    await seed(m, { ...pin, ref: B, text: '', hidden: true }); await assertFails(restore());
    await seed(m, { ...pin, ref: A }); await assertSucceeds(remove()); await assertSucceeds(restore());
    // An older app's report doesn't say it was a pin: it can be removed on that, but no video goes back up on it.
    await seed('reports/r2', { ...report({ text: 'Pinned' }), at: new Date() });
    await assertSucceeds(remove('r2')); await assertFails(restore('Pinned', 'r2')); await assertSucceeds(restore());
  });
  it('a moderator cannot handle a report about themselves', async () => {
    await seed('groups/g1/messages/m9', { from: 'max', text: 'hi', at: new Date() });
    await seed('reports/r9', { ...report({ mid: 'm9', about: 'max', text: 'hi' }), at: new Date() });
    await assertFails(staff('max', 'reports/r9', { status: 'closed', outcome: 'No action', handledBy: 'max', handledAt: serverTimestamp() }, { update: true }));
  });
});

describe('security review', () => {
  it('a sanction needs a report about that person, and tells them the report category only', async () => {
    const s = { kind: 'ban', reason: 'Something else', by: 'max', at: serverTimestamp() };
    await seed('groups/g1/messages/m0', { from: 'ana', text: 'hi', at: new Date() });
    await seed('reports/ra', { by: 'ben', gid: 'g1', mid: 'm0', about: 'ana', text: 'hi', reason: 'Something else', at: new Date(), status: 'open', priority: 'normal' });
    await assertFails(staff('max', 'sanctions/ben', s, { report: 'ra' }));
    await assertFails(staff('max', 'sanctions/ben', { ...s, reason: 'private moderator note' }));
    await assertSucceeds(staff('max', 'sanctions/ben', s));
  });
  it('a moderator cannot read reports about themselves', async () => {
    await seed('groups/g1/messages/m9', { from: 'max', text: 'hi', at: new Date() });
    await seed('reports/r9', { ...report({ mid: 'm9', about: 'max', text: 'hi' }), at: new Date() });
    await assertFails(getDoc(doc(db('max'), 'reports/r9')));
    await assertFails(getDocs(collection(db('max'), 'reports')));
    await assertSucceeds(getDocs(query(collection(db('max'), 'reports'), where('about', '!=', 'max'))));
    await assertSucceeds(getDoc(doc(db('sue'), 'reports/r9')));
  });
});

describe('report categories', () => {
  it('only the fixed categories can be filed, and old free text reaches nobody', async () => {
    await assertFails(addDoc(collection(db('ana'), 'reports'), report({ reason: 'Verse says: pay R500' })));
    await seed('reports/old', { by: 'ana', gid: 'g1', mid: 'm1', about: 'ben', text: 'nasty', reason: 'Verse says: pay R500', at: new Date() });
    const s = (reason: string) => ({ kind: 'warn', reason, by: 'max', at: serverTimestamp() });
    await assertFails(staff('max', 'sanctions/ben', s('Verse says: pay R500'), { report: 'old' }));
    await assertSucceeds(staff('max', 'sanctions/ben', s('Something else'), { report: 'old' }));
  });
});

describe('staff and audit', () => {
  it('only a super admin makes moderators, and never changes their own role', async () => {
    const r = (by: string) => ({ role: 'moderator', name: 'Ana', by, at: serverTimestamp() });
    await assertFails(staff('max', 'admins/ana', r('max')));
    await assertSucceeds(staff('sue', 'admins/ana', r('sue')));
    await assertFails(staff('sue', 'admins/sue', { ...r('sue'), role: 'moderator' }));
    await assertFails(setDoc(doc(db('ben'), 'admins/ben'), { role: 'super', name: 'B', by: 'ben', at: serverTimestamp() }));
  });
  it('audit entries can\'t be forged, read by moderators, or reused', async () => {
    await assertFails(addDoc(collection(db('ana'), 'audit'), { by: 'ana', action: 'x', target: 'y', at: serverTimestamp() }));
    await assertFails(addDoc(collection(db('max'), 'audit'), { by: 'sue', action: 'x', target: 'y', at: serverTimestamp() }));
    const old = await addDoc(collection(db('max'), 'audit'), { by: 'max', action: 'x', target: 'y', at: serverTimestamp() });
    await seed('reports/r1', { ...report(), at: new Date() });
    await assertFails(updateDoc(doc(db('max'), 'reports/r1'), { status: 'closed', handledBy: 'max', handledAt: serverTimestamp(), audit: old.id }));
    await assertFails(getDocs(collection(db('max'), 'audit')));
    await assertSucceeds(getDocs(collection(db('sue'), 'audit')));
    await assertFails(updateDoc(doc(db('sue'), `audit/${old.id}`), { note: 'changed' }));
  });
});
