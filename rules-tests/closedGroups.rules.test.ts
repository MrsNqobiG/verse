import { readFileSync } from 'node:fs';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { assertFails, assertSucceeds, initializeTestEnvironment, type RulesTestEnvironment } from '@firebase/rules-unit-testing';
import { arrayRemove, arrayUnion, collection, deleteDoc, deleteField, doc, getDoc, getDocs, serverTimestamp, setDoc, updateDoc, writeBatch, type Firestore } from 'firebase/firestore';

// A closed group stays closed (STU-100, LEG-005, SAFE-002): its id is never used again and what people wrote in it goes.
let env: RulesTestEnvironment;
let as = 'ana';
// One connection per person, reused like the app's own cloud() does.
const conns = new Map<RulesTestEnvironment, Record<string, Firestore>>();
const db = (uid: string) => { if (!conns.has(env)) conns.set(env, {}); return (conns.get(env)![uid] ??= env.authenticatedContext(uid).firestore() as unknown as Firestore); };
vi.mock('../src/lib/cloud', () => ({ cloud: async () => ({ db: db(as), auth: {} }) }));
const Y = new Date().getFullYear(), G = 'groups/g1', M = `${G}/messages`;
const seed = (path: string, data: object) => env.withSecurityRulesDisabled(async (c) => { await setDoc(doc(c.firestore(), path), data); });
const peek = async (path: string) => { let d: Record<string, unknown> | undefined; await env.withSecurityRulesDisabled(async (c) => { d = (await getDoc(doc(c.firestore(), path))).data(); }); return d; };
const left = async (path = M) => { let n: string[] = []; await env.withSecurityRulesDisabled(async (c) => { n = (await getDocs(collection(c.firestore(), path))).docs.map((d) => d.id); }); return n; };
const group = (over: object = {}) => ({ kind: 'circle', name: 'C', church: '', owner: 'ana', memberIds: ['ana'], names: { ana: 'Ana' }, at: new Date(), ...over });
const remake = (uid: string) => setDoc(doc(db(uid), G), { ...group({ owner: uid, memberIds: [uid], names: { [uid]: uid } }), at: serverTimestamp() });
/** The last step of closing: the group goes and the marker comes, together. */
const shut = (uid: string) => { const b = writeBatch(db(uid)); b.delete(doc(db(uid), G)); b.set(doc(db(uid), 'groupGone/g1'), {}); return b.commit(); };
const start = (rules: string, projectId = 'demo-verse') => initializeTestEnvironment({ projectId, firestore: { rules, host: '127.0.0.1', port: 8085 } });
const people = async () => {
  for (const [u, age] of [['ana', 30], ['ben', 40], ['cal', 45], ['max', 35], ['tia', 15]] as const) await seed(`profiles/${u}`, { by: Y - age, bm: 1, name: u });
  await seed('admins/max', { role: 'moderator', name: 'Max' });
};
beforeAll(async () => { env = await start(readFileSync('firestore.rules', 'utf8')); });
afterAll(async () => { await env?.cleanup(); });
beforeEach(async () => {
  as = 'ana'; await env.clearFirestore(); await people();
  await seed(G, group()); // Ben was here, and has left
  await seed(`${M}/b1`, { from: 'ben', text: 'private to the group', at: new Date() });
  await seed(`${M}/a1`, { from: 'ana', text: 'hi', at: new Date() });
});

describe('a closed group', () => {
  it('can never be made again, so nobody reads what was in it', async () => {
    await updateDoc(doc(db('ana'), G), { closing: true }).catch(() => {}); // today's rules don't know this step
    await shut('ana').catch(() => deleteDoc(doc(db('ana'), G)));
    await assertFails(remake('ben'));
    await assertFails(remake('ana'));
    await assertFails(getDocs(collection(db('ben'), M)));
    await assertFails(getDocs(collection(db('cal'), M)));
  });
  it('can\'t go without its marker, or before it is closing', async () => {
    await assertFails(deleteDoc(doc(db('ana'), G)));
    await assertFails(shut('ana'));
    await updateDoc(doc(db('ana'), G), { closing: true });
    await assertFails(deleteDoc(doc(db('ana'), G)));
    await assertSucceeds(shut('ana'));
    expect(await peek('groupGone/g1')).toEqual({});
  });
  it('takes a marker only from the person closing it, empty, and for good', async () => {
    await assertFails(setDoc(doc(db('ana'), 'groupGone/g1'), {}));
    await assertFails(setDoc(doc(db('cal'), 'groupGone/never-made'), {}));
    await updateDoc(doc(db('ana'), G), { closing: true });
    const b = writeBatch(db('ana')); b.delete(doc(db('ana'), G)); b.set(doc(db('ana'), 'groupGone/g1'), { by: 'ana' });
    await assertFails(b.commit());
    await shut('ana');
    await assertFails(deleteDoc(doc(db('ana'), 'groupGone/g1')));
    await assertFails(getDoc(doc(db('cal'), 'groupGone/g1')));
  });
});
describe('closing', () => {
  const closing = (uid: string) => updateDoc(doc(db(uid), G), { closing: true });
  it('is only for the last person there', async () => {
    await assertFails(closing('ben'));
    await seed(G, group({ memberIds: ['ana', 'ben'], names: { ana: 'Ana', ben: 'Ben' } }));
    await assertFails(closing('ana')); await assertFails(closing('ben'));
    await seed(G, group({ memberIds: ['ben'], names: { ben: 'Ben' } })); // the owner left first
    await assertSucceeds(closing('ben')); await assertFails(closing('ana'));
    await assertSucceeds(shut('ben'));
  });
  it('shuts the door: nobody joins, posts or opens it again', async () => {
    await closing('ana');
    await assertFails(updateDoc(doc(db('ben'), G), { memberIds: arrayUnion('ben'), 'names.ben': 'Ben' }));
    await assertFails(setDoc(doc(db('ana'), `${M}/new`), { from: 'ana', text: 'wait', at: serverTimestamp() }));
    await assertFails(updateDoc(doc(db('ana'), G), { closing: false }));
    await assertFails(updateDoc(doc(db('ana'), G), { closing: deleteField() }));
  });
  it('can\'t be slipped in while joining or leaving, and an empty group can\'t be walked into', async () => {
    await assertFails(updateDoc(doc(db('ben'), G), { memberIds: arrayUnion('ben'), 'names.ben': 'Ben', closing: true }));
    await assertFails(updateDoc(doc(db('ana'), G), { memberIds: arrayRemove('ana'), 'names.ana': deleteField(), closing: true }));
    await seed(G, group({ memberIds: [], names: {} }));
    await assertFails(updateDoc(doc(db('ben'), G), { memberIds: arrayUnion('ben'), 'names.ben': 'Ben' }));
  });
});
describe('clearing what others wrote', () => {
  const sayClear = (uid: string) => { const b = writeBatch(db(uid)), a = doc(collection(db(uid), 'audit')); b.set(a, { by: uid, action: 'clear closed group', target: 'cases/g1', at: serverTimestamp() }); b.set(doc(db(uid), 'cases/g1'), { at: serverTimestamp(), open: true, clear: true, audit: a.id }); return b.commit(); };
  const wipe = (uid: string) => deleteDoc(doc(db(uid), `${M}/b1`));
  it('never works in a group still in use', async () => {
    await assertFails(wipe('ana')); // alone in it, but not closing it
    await seed(G, group({ memberIds: ['ana', 'cal'], names: { ana: 'Ana', cal: 'Cal' } }));
    await assertFails(wipe('ana')); await assertFails(wipe('cal')); await assertFails(wipe('max'));
    await seed(G, group({ memberIds: ['ana', 'cal'], names: { ana: 'Ana', cal: 'Cal' }, closing: true })); // can't happen; refused anyway
    await assertFails(wipe('ana'));
  });
  it('is for the person closing it and nobody else', async () => {
    await updateDoc(doc(db('ana'), G), { closing: true });
    await assertFails(wipe('cal')); await assertFails(wipe('max'));
    await assertSucceeds(wipe('ana'));
  });
  it('waits while a report is being looked at; staff clear it once the group is gone (SAFE-002)', async () => {
    await seed('cases/g1', { at: new Date(), open: true });
    await assertFails(wipe('max')); // the group is still there
    await updateDoc(doc(db('ana'), G), { closing: true });
    await assertFails(wipe('ana'));
    await shut('ana');
    await assertFails(wipe('ana')); await assertFails(wipe('cal'));
    await assertSucceeds(getDocs(collection(db('max'), M)));
    await assertFails(wipe('max')); // not without saying so on the audit log
    await assertFails(setDoc(doc(db('max'), 'cases/g1'), { at: serverTimestamp(), open: true, clear: true }));
    await assertFails(sayClear('ana'));
    await assertSucceeds(sayClear('max'));
    await assertSucceeds(wipe('max'));
    await seed(`${M}/b2`, { from: 'ben', text: 'x', at: new Date() }); await seed('cases/g1', { at: new Date(), open: false });
    await assertFails(deleteDoc(doc(db('max'), `${M}/b2`)));
  });
  it('staff can\'t start clearing a group that is still there, or a case that is closed', async () => {
    await seed('cases/g1', { at: new Date(), open: true });
    await assertFails(sayClear('max'));
    await updateDoc(doc(db('ana'), G), { closing: true }); await shut('ana');
    await seed('cases/g1', { at: new Date(), open: false });
    await assertFails(sayClear('max'));
  });
  it('still lets people delete their own message after the group has gone (LEG-005)', async () => {
    await seed('cases/g1', { at: new Date(), open: true });
    await updateDoc(doc(db('ana'), G), { closing: true }); await shut('ana');
    await assertSucceeds(wipe('ben'));
  });
});
describe('the app\'s own code', () => {
  const chat = () => import('../src/lib/chat');
  it('the last person leaving closes it, however much is in it', async () => {
    await env.withSecurityRulesDisabled(async (c) => { const b = writeBatch(c.firestore() as unknown as Firestore); for (let i = 0; i < 120; i++) b.set(doc(c.firestore() as unknown as Firestore, `${M}/m${i}`), { from: 'ben', text: 'x', at: new Date() }); await b.commit(); });
    await (await chat()).leaveGroup('g1', 'ana');
    expect(await left()).toEqual([]); expect(await peek(G)).toBeUndefined(); expect(await peek('groupGone/g1')).toEqual({});
  });
  it('leaving a group others are in changes nothing else', async () => {
    await seed(G, group({ memberIds: ['ana', 'ben'], names: { ana: 'Ana', ben: 'Ben' } }));
    await (await chat()).leaveGroup('g1', 'ana');
    expect(await left()).toEqual(['a1', 'b1']); expect(await peek(G)).toMatchObject({ memberIds: ['ben'] }); expect(await peek(G)).not.toHaveProperty('closing');
  });
  it('picks up a close that was cut off half-way', async () => {
    await updateDoc(doc(db('ana'), G), { closing: true }); await deleteDoc(doc(db('ana'), `${M}/a1`));
    await (await chat()).leaveGroup('g1', 'ana');
    expect(await left()).toEqual([]); expect(await peek('groupGone/g1')).toEqual({});
  });
  it('deleting an account closes the groups only that person is in', async () => {
    await (await chat()).deleteChat('ana');
    expect(await left()).toEqual([]); expect(await peek(G)).toBeUndefined(); expect(await peek('groupGone/g1')).toEqual({}); expect(await peek('profiles/ana')).toBeUndefined();
  });
  it('keeps what a live report needs, then staff closing the case clears it', async () => {
    await seed('cases/g1', { at: new Date(), open: true });
    await seed('reports/r1', { by: 'ana', gid: 'g1', mid: 'b1', about: 'ben', text: 'private to the group', reason: 'Something else', at: new Date(), status: 'open', priority: 'normal' });
    await (await chat()).deleteChat('ana');
    expect(await peek(G)).toBeUndefined(); expect(await left()).toEqual(['b1']);
    as = 'max'; const m = await import('../src/lib/moderation');
    expect((await m.context('g1')).map((x) => x.text)).toEqual(['private to the group']);
    await m.closeCase('max', 'g1');
    expect(await left()).toEqual([]); expect((await peek('cases/g1'))?.open).toBe(false);
    expect((await peek('reports/r1'))?.text).toBe('private to the group'); // the report keeps its own copy
  });
  it('closing a case leaves a group that is still going alone', async () => {
    await seed('cases/g1', { at: new Date(), open: true });
    as = 'max'; await (await import('../src/lib/moderation')).closeCase('max', 'g1');
    expect(await left()).toEqual(['a1', 'b1']);
  });
  it('someone from before chat went adults-only can still delete their account', async () => {
    await seed(G, group({ owner: 'tia', memberIds: ['tia'], names: { tia: 'Tia' } }));
    as = 'tia'; await (await chat()).deleteChat('tia');
    expect(await peek(G)).toBeUndefined(); expect(await peek('groupGone/g1')).toEqual({}); expect(await peek('profiles/tia')).toBeUndefined();
  });
  it('before these rules are deployed, leaving, deleting and closing a case still work', async () => {
    const now = env;
    // The same rules with closing taken out: the owner may simply delete, nothing else is known.
    let old = readFileSync('firestore.rules', 'utf8');
    for (const [from, to] of [[' || closes());', ');'], [' || clears());', ');'], ['/groupGone/{gid}', '/notYet/{gid}'], [", 'report', 'clear'])", ", 'report'])"],
      ['lastOne(g()) && closing(g()) && existsAfter(/databases/$(database)/documents/groupGone/$(gid));', 'g().owner == me() && lastOne(g());']]) {
      expect(old.split(from)).toHaveLength(2); old = old.replace(from, () => to);
    }
    env = await start(old, 'demo-verse-old');
    try {
      await people(); await seed(G, group({ memberIds: ['ben'], names: { ben: 'Ben' } })); await seed('groups/g2', group());
      await seed('cases/gx', { at: new Date(), open: true }); await seed('groups/gx/messages/x', { from: 'ben', text: 'x', at: new Date() });
      as = 'max'; await (await import('../src/lib/moderation')).closeCase('max', 'gx'); expect((await peek('cases/gx'))?.open).toBe(false);
      as = 'ben'; await (await chat()).leaveGroup('g1', 'ben'); expect((await peek(G))?.memberIds).toEqual([]);
      as = 'ana'; await (await chat()).deleteChat('ana'); expect(await peek('groups/g2')).toBeUndefined(); expect(await peek('profiles/ana')).toBeUndefined();
    } finally { await env.clearFirestore(); await env.cleanup(); env = now; }
  });
});
