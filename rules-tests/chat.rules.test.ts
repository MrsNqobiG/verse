import { readFileSync } from 'node:fs';
import { afterAll, beforeAll, beforeEach, describe, it } from 'vitest';
import { assertFails, assertSucceeds, initializeTestEnvironment, type RulesTestEnvironment } from '@firebase/rules-unit-testing';
import { writeBatch, arrayRemove, arrayUnion, deleteDoc, deleteField, doc, getDoc, getDocs, collection, query, where, collectionGroup, serverTimestamp, setDoc, updateDoc, addDoc } from 'firebase/firestore';

// Partner chat (STU-100, STU-104, SAFE-003, LEG-005), adults only (decision 18 Dec 2026), checked against the real rules engine.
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
  await seed('profiles/ana', { by: Y - 30, bm: 1, name: 'Ana' });
  await seed('profiles/ben', { by: Y - 40, bm: 1, name: 'Ben' });
  await seed('profiles/cal', { by: Y - 45, bm: 1, name: 'Cal' });
  await seed('profiles/tia', { by: Y - 15, bm: 1, name: 'Tia' }); // made before chat went adults-only
});

const group = (over: object = {}) => ({ kind: 'circle', name: 'Romans Circle', church: 'Grace Church', owner: 'ana', memberIds: ['ana'], names: { ana: 'Ana' }, at: new Date(), ...over });

describe('age gate', () => {
  it('gives a chat profile to adults only', async () => {
    await assertSucceeds(setDoc(doc(db('x1'), 'profiles/x1'), { by: Y - 19, bm: 1, name: 'X' }));
    await assertFails(setDoc(doc(db('x2'), 'profiles/x2'), { by: Y - 16, bm: 1, name: 'X' }));
  });
  it('never lets anyone change their birth date', async () => {
    await assertFails(updateDoc(doc(db('ana'), 'profiles/ana'), { by: Y - 50 }));
    await assertSucceeds(updateDoc(doc(db('ana'), 'profiles/ana'), { name: 'Ana M' }));
  });
  it('stops a birth date change by deleting and re-creating the profile', async () => {
    const d = db('ana');
    await assertFails(deleteDoc(doc(d, 'profiles/ana')));
    const b = writeBatch(d); b.delete(doc(d, 'profiles/ana')); b.set(doc(d, 'profileGone/ana'), {});
    await assertSucceeds(b.commit());
    await assertFails(setDoc(doc(d, 'profiles/ana'), { by: Y - 30, bm: 1, name: 'Ana' }));
  });
  it('keeps profiles private', async () => {
    await assertFails(getDoc(doc(db('ben'), 'profiles/ana')));
  });
});

describe('groups', () => {
  it('lets an adult start a circle and another adult join', async () => {
    await assertSucceeds(setDoc(doc(db('ana'), 'groups/g1'), { ...group(), at: serverTimestamp() }));
    await assertSucceeds(updateDoc(doc(db('ben'), 'groups/g1'), { memberIds: arrayUnion('ben'), 'names.ben': 'Ben' }));
  });
  it('keeps under-18s out, even with an older profile', async () => {
    await assertFails(setDoc(doc(db('tia'), 'groups/g2'), { ...group({ owner: 'tia', memberIds: ['tia'], names: { tia: 'Tia' } }), at: serverTimestamp() }));
    await seed('groups/g1', group());
    await assertFails(updateDoc(doc(db('tia'), 'groups/g1'), { memberIds: arrayUnion('tia'), 'names.tia': 'Tia' }));
  });
  it('stops someone adding another person', async () => {
    await seed('groups/g1', group());
    await assertFails(updateDoc(doc(db('ben'), 'groups/g1'), { memberIds: ['ana', 'ben', 'cal'], 'names.ben': 'Ben', 'names.cal': 'Cal' }));
  });
  it('caps a partnership at two', async () => {
    await seed('groups/p1', group({ kind: 'partner', memberIds: ['ana', 'ben'], names: { ana: 'Ana', ben: 'Ben' } }));
    await assertFails(updateDoc(doc(db('cal'), 'groups/p1'), { memberIds: arrayUnion('cal'), 'names.cal': 'Cal' }));
  });
  it('lets a member leave, and nobody remove someone else', async () => {
    await seed('groups/g1', group({ memberIds: ['ana', 'ben'], names: { ana: 'Ana', ben: 'Ben' } }));
    await assertFails(updateDoc(doc(db('ana'), 'groups/g1'), { memberIds: arrayRemove('ben'), 'names.ben': deleteField() }));
    await assertSucceeds(updateDoc(doc(db('ben'), 'groups/g1'), { memberIds: arrayRemove('ben'), 'names.ben': deleteField() }));
  });
  it('lists my groups only', async () => {
    await seed('groups/g1', group());
    await assertSucceeds(getDocs(query(collection(db('ana'), 'groups'), where('memberIds', 'array-contains', 'ana'))));
    await assertFails(getDocs(query(collection(db('ben'), 'groups'), where('memberIds', 'array-contains', 'ana'))));
  });
});

describe('messages', () => {
  beforeEach(async () => { await seed('groups/g1', group({ memberIds: ['ana', 'ben'], names: { ana: 'Ana', ben: 'Ben' } })); });
  const msg = (from: string, text: string) => ({ from, text, at: serverTimestamp() });
  it('lets members post and read', async () => {
    await assertSucceeds(addDoc(collection(db('ana'), 'groups/g1/messages'), { ...msg('ana', 'Romans 8:28-30 got me today'), ref: 'Romans 8' }));
    await assertSucceeds(getDocs(collection(db('ben'), 'groups/g1/messages')));
  });
  it('takes nudges and check-in answers, nothing else (STU-104)', async () => {
    await assertSucceeds(addDoc(collection(db('ana'), 'groups/g1/messages'), { ...msg('ana', 'Still on for this week\'s chapter?'), kind: 'nudge' }));
    await assertSucceeds(addDoc(collection(db('ana'), 'groups/g1/messages'), { ...msg('ana', 'Romans 8 stuck with me'), kind: 'checkin' }));
    await assertFails(addDoc(collection(db('ana'), 'groups/g1/messages'), { ...msg('ana', 'hi'), kind: 'announcement' }));
  });
  it('keeps outsiders out', async () => {
    await assertFails(getDocs(collection(db('cal'), 'groups/g1/messages')));
    await assertFails(addDoc(collection(db('cal'), 'groups/g1/messages'), msg('cal', 'hi')));
  });
  it('stops posting as someone else', async () => {
    await assertFails(addDoc(collection(db('ana'), 'groups/g1/messages'), msg('ben', 'hi')));
  });
  it('blocks phone numbers and bank details (SAFE-003)', async () => {
    await assertFails(addDoc(collection(db('ana'), 'groups/g1/messages'), msg('ana', 'whatsapp me on 082 555 1234')));
    await assertFails(addDoc(collection(db('ana'), 'groups/g1/messages'), msg('ana', 'acc 6201234567')));
    await assertFails(addDoc(collection(db('ana'), 'groups/g1/messages'), msg('ana', 'call +27 (82) 555-1234 ok')));
  });
  it('cuts off an under-18 left in a group from before chat went adults-only', async () => {
    await seed('groups/g1', group({ memberIds: ['ana', 'ben', 'tia'], names: { ana: 'Ana', ben: 'Ben', tia: 'Tia' } }));
    await assertFails(getDocs(collection(db('tia'), 'groups/g1/messages')));
    await assertFails(addDoc(collection(db('tia'), 'groups/g1/messages'), msg('tia', 'hi')));
    await assertSucceeds(updateDoc(doc(db('tia'), 'groups/g1'), { memberIds: arrayRemove('tia'), 'names.tia': deleteField() }));
  });
  it('cuts off a member whose profile is gone', async () => {
    const d = db('ben'); const b = writeBatch(d);
    b.delete(doc(d, 'profiles/ben')); b.set(doc(d, 'profileGone/ben'), {});
    await assertSucceeds(b.commit());
    await assertFails(getDocs(collection(db('ben'), 'groups/g1/messages')));
    await assertFails(addDoc(collection(db('ben'), 'groups/g1/messages'), msg('ben', 'still here')));
  });
});

describe('own data (LEG-005)', () => {
  it('lets a person find their own messages across groups, and nobody else\'s', async () => {
    await seed('groups/g1', group({ memberIds: ['ana', 'ben'], names: { ana: 'Ana', ben: 'Ben' } }));
    await seed('groups/g1/messages/m1', { from: 'ana', text: 'hi', at: new Date() });
    await assertSucceeds(getDocs(query(collectionGroup(db('ana'), 'messages'), where('from', '==', 'ana'))));
    await assertFails(getDocs(query(collectionGroup(db('ben'), 'messages'), where('from', '==', 'ana'))));
  });
  it('lets the sender delete their own message only', async () => {
    await seed('groups/g1', group({ memberIds: ['ana', 'ben'], names: { ana: 'Ana', ben: 'Ben' } }));
    await seed('groups/g1/messages/m1', { from: 'ana', text: 'hi', at: new Date() });
    await assertFails(deleteDoc(doc(db('ben'), 'groups/g1/messages/m1')));
    await assertSucceeds(deleteDoc(doc(db('ana'), 'groups/g1/messages/m1')));
  });
  it('has no parent links, requests or approvals any more', async () => {
    await assertFails(setDoc(doc(db('tia'), 'links/t1'), { teen: 'tia', name: 'Tia' }));
    await assertFails(setDoc(doc(db('ana'), 'guardians/tia'), { parent: 'ana', token: 't1', teenName: 'Tia' }));
    await assertFails(setDoc(doc(db('ana'), 'approvals/tia_g1'), { teen: 'tia', gid: 'g1', parent: 'ana', members: ['ana'] }));
  });
});
