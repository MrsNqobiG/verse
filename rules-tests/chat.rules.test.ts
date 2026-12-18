import { readFileSync } from 'node:fs';
import { afterAll, beforeAll, beforeEach, describe, it } from 'vitest';
import { assertFails, assertSucceeds, initializeTestEnvironment, type RulesTestEnvironment } from '@firebase/rules-unit-testing';
import { writeBatch, arrayRemove, arrayUnion, deleteDoc, deleteField, doc, getDoc, getDocs, collection, query, where, collectionGroup, serverTimestamp, setDoc, updateDoc, addDoc } from 'firebase/firestore';

// Partner chat and teen safety (STU-100, STU-104, SAFE-003, SAFE-004, LEG-004), checked against the real rules engine.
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
  await seed('profiles/mom', { by: Y - 45, bm: 1, name: 'Mom' });
  await seed('profiles/tia', { by: Y - 15, bm: 1, name: 'Tia' });
  await seed('profiles/tom', { by: Y - 16, bm: 1, name: 'Tom' });
});

const group = (over: object = {}) => ({ kind: 'circle', name: 'Romans Circle', church: 'Grace Church', owner: 'ana', memberIds: ['ana'], names: { ana: 'Ana' }, teens: [], watchers: [], at: new Date(), ...over });
const teenJoin = (who: string, parent: string) => { const d = db(who); const b = writeBatch(d);
    b.update(doc(d, 'groups/g1'), { memberIds: arrayUnion(who), [`names.${who}`]: who, teens: arrayUnion(who), watchers: arrayUnion(parent), [`parents.${who}`]: parent });
    b.delete(doc(d, `approvals/${who}_g1`)); return b.commit(); };
const linkTia = () => seed('guardians/tia', { parent: 'mom', token: 't', teenName: 'Tia' });

describe('age gate', () => {
  it('lets a 15-year-old make a profile but not a 10-year-old', async () => {
    await assertSucceeds(setDoc(doc(db('kid1'), 'profiles/kid1'), { by: Y - 15, bm: 1, name: 'Kid' }));
    await assertFails(setDoc(doc(db('kid2'), 'profiles/kid2'), { by: Y - 10, bm: 1, name: 'Kid' }));
  });
  it('never lets anyone change their birth date', async () => {
    await assertFails(updateDoc(doc(db('tia'), 'profiles/tia'), { by: Y - 30 }));
    await assertSucceeds(updateDoc(doc(db('tia'), 'profiles/tia'), { name: 'Tia M' }));
  });
  it('stops a birth date change by deleting and re-creating the profile', async () => {
    const d = db('tia');
    await assertFails(deleteDoc(doc(d, 'profiles/tia')));
    const b = writeBatch(d); b.delete(doc(d, 'profiles/tia')); b.set(doc(d, 'profileGone/tia'), {});
    await assertSucceeds(b.commit());
    await assertFails(setDoc(doc(d, 'profiles/tia'), { by: Y - 30, bm: 1, name: 'Tia' }));
  });
  it('keeps profiles private', async () => {
    await assertFails(getDoc(doc(db('ben'), 'profiles/tia')));
  });
});

describe('parent link', () => {
  it('lets an adult redeem a teen token, and nobody else', async () => {
    await assertSucceeds(setDoc(doc(db('tia'), 'links/tok1'), { teen: 'tia', name: 'Tia' }));
    await assertFails(setDoc(doc(db('tom'), 'guardians/tia'), { parent: 'tom', token: 'tok1', teenName: 'Tia' }));
    await assertFails(setDoc(doc(db('mom'), 'guardians/tom'), { parent: 'mom', token: 'tok1', teenName: 'Tom' }));
    await assertFails(setDoc(doc(db('mom'), 'guardians/tia'), { parent: 'mom', token: 'tok1', teenName: 'Tia' }));
    const m = db('mom'); const b = writeBatch(m);
    b.set(doc(m, 'guardians/tia'), { parent: 'mom', token: 'tok1', teenName: 'Tia' }); b.delete(doc(m, 'links/tok1'));
    await assertSucceeds(b.commit());
  });
  it('stops a teen from naming themselves or a friend as parent', async () => {
    await setDoc(doc(db('tia'), 'links/tok2'), { teen: 'tia', name: 'Tia' });
    await assertFails(setDoc(doc(db('tia'), 'guardians/tia'), { parent: 'tia', token: 'tok2', teenName: 'Tia' }));
    await assertFails(setDoc(doc(db('tom'), 'guardians/tia'), { parent: 'tom', token: 'tok2', teenName: 'Tia' }));
  });
  it('stops an adult making a link token', async () => {
    await assertFails(setDoc(doc(db('ana'), 'links/x'), { teen: 'ana', name: 'Ana' }));
  });
});

describe('groups', () => {
  it('lets an adult start a circle and another adult join', async () => {
    await assertSucceeds(setDoc(doc(db('ana'), 'groups/g1'), { ...group(), at: serverTimestamp() }));
    await assertSucceeds(updateDoc(doc(db('ben'), 'groups/g1'), { memberIds: arrayUnion('ben'), 'names.ben': 'Ben' }));
  });
  it('stops someone adding another person', async () => {
    await seed('groups/g1', group());
    await assertFails(updateDoc(doc(db('ben'), 'groups/g1'), { memberIds: ['ana', 'ben', 'mom'], 'names.ben': 'Ben', 'names.mom': 'Mom' }));
  });
  it('caps a partnership at two', async () => {
    await seed('groups/p1', group({ kind: 'partner', memberIds: ['ana', 'ben'], names: { ana: 'Ana', ben: 'Ben' } }));
    await assertFails(updateDoc(doc(db('mom'), 'groups/p1'), { memberIds: arrayUnion('mom'), 'names.mom': 'Mom' }));
  });
  it('stops a teen joining without approval', async () => {
    await linkTia();
    await seed('groups/g1', group());
    await assertFails(updateDoc(doc(db('tia'), 'groups/g1'), { memberIds: arrayUnion('tia'), 'names.tia': 'Tia', teens: ['tia'], watchers: ['mom'] }));
  });
  it('lets a teen join once their parent approves the exact members, using the yes up', async () => {
    await linkTia();
    await seed('groups/g1', group());
    await assertFails(setDoc(doc(db('tia'), 'approvals/tia_g1'), { teen: 'tia', gid: 'g1', parent: 'tia', members: ['ana'] }));
    await assertSucceeds(setDoc(doc(db('mom'), 'approvals/tia_g1'), { teen: 'tia', gid: 'g1', parent: 'mom', members: ['ana'] }));
    await assertFails(updateDoc(doc(db('tia'), 'groups/g1'), { memberIds: arrayUnion('tia'), 'names.tia': 'Tia', teens: ['tia'], watchers: ['mom'] }));
    await assertSucceeds(teenJoin('tia', 'mom'));
  });
  it('keeps a teen out after their parent takes them out', async () => {
    await linkTia();
    await seed('groups/g1', group());
    await setDoc(doc(db('mom'), 'approvals/tia_g1'), { teen: 'tia', gid: 'g1', parent: 'mom', members: ['ana'] });
    await teenJoin('tia', 'mom');
    await updateDoc(doc(db('mom'), 'groups/g1'), { memberIds: arrayRemove('tia'), teens: arrayRemove('tia'), 'names.tia': deleteField(), 'parents.tia': deleteField(), watchers: arrayRemove('mom') });
    await assertFails(teenJoin('tia', 'mom'));
  });
  it('stops a teen starting a group', async () => {
    await linkTia();
    await assertFails(setDoc(doc(db('tia'), 'groups/g9'), { ...group({ owner: 'tia', memberIds: ['tia'], names: { tia: 'Tia' }, teens: ['tia'], watchers: ['mom'] }), at: serverTimestamp() }));
  });
  it('voids the approval if someone joined after the parent looked', async () => {
    await linkTia();
    await seed('groups/g1', group());
    await setDoc(doc(db('mom'), 'approvals/tia_g1'), { teen: 'tia', gid: 'g1', parent: 'mom', members: ['ana'] });
    await updateDoc(doc(db('ben'), 'groups/g1'), { memberIds: arrayUnion('ben'), 'names.ben': 'Ben' });
    await assertFails(teenJoin('tia', 'mom'));
  });
  it('refuses approval for a group with no church', async () => {
    await linkTia();
    await seed('groups/g1', group({ church: '' }));
    await assertFails(setDoc(doc(db('mom'), 'approvals/tia_g1'), { teen: 'tia', gid: 'g1', parent: 'mom', members: ['ana'] }));
  });
  it('closes the group to new adults once a teen is in', async () => {
    await seed('groups/g1', group({ memberIds: ['ana', 'tia'], names: { ana: 'Ana', tia: 'Tia' }, teens: ['tia'], watchers: ['mom'] }));
    await assertFails(updateDoc(doc(db('ben'), 'groups/g1'), { memberIds: arrayUnion('ben'), 'names.ben': 'Ben' }));
  });
  it('stops anyone reopening a group by editing the teen list', async () => {
    await seed('groups/g1', group({ memberIds: ['ana', 'tia'], names: { ana: 'Ana', tia: 'Tia' }, teens: ['tia'], watchers: ['mom'] }));
    await assertFails(updateDoc(doc(db('ana'), 'groups/g1'), { teens: [] }));
    await assertFails(updateDoc(doc(db('ana'), 'groups/g1'), { church: '' }));
  });
  it('lets the parent take their teen out, and only their teen', async () => {
    await linkTia();
    await seed('groups/g1', group({ memberIds: ['ana', 'tia'], names: { ana: 'Ana', tia: 'Tia' }, teens: ['tia'], watchers: ['mom'] }));
    await assertFails(updateDoc(doc(db('mom'), 'groups/g1'), { memberIds: arrayRemove('ana'), 'names.ana': deleteField() }));
    await assertSucceeds(updateDoc(doc(db('mom'), 'groups/g1'), { memberIds: arrayRemove('tia'), teens: arrayRemove('tia'), 'names.tia': deleteField() }));
  });
  it('lets a member leave', async () => {
    await seed('groups/g1', group({ memberIds: ['ana', 'ben'], names: { ana: 'Ana', ben: 'Ben' } }));
    await assertSucceeds(updateDoc(doc(db('ben'), 'groups/g1'), { memberIds: arrayRemove('ben'), 'names.ben': deleteField() }));
  });
  it('lists my groups, and a parent sees their teen\'s', async () => {
    await seed('groups/g1', group({ memberIds: ['ana', 'tia'], names: { ana: 'Ana', tia: 'Tia' }, teens: ['tia'], watchers: ['mom'] }));
    await assertSucceeds(getDocs(query(collection(db('ana'), 'groups'), where('memberIds', 'array-contains', 'ana'))));
    await assertSucceeds(getDocs(query(collection(db('mom'), 'groups'), where('watchers', 'array-contains', 'mom'))));
    await assertFails(getDocs(query(collection(db('ben'), 'groups'), where('memberIds', 'array-contains', 'ana'))));
  });
});

describe('messages', () => {
  beforeEach(async () => { await seed('groups/g1', group({ memberIds: ['ana', 'tia'], names: { ana: 'Ana', tia: 'Tia' }, teens: ['tia'], watchers: ['mom'] })); });
  const msg = (from: string, text: string) => ({ from, text, at: serverTimestamp() });
  it('lets members post and read', async () => {
    await assertSucceeds(addDoc(collection(db('ana'), 'groups/g1/messages'), { ...msg('ana', 'Romans 8:28-30 got me today'), ref: 'Romans 8' }));
    await assertSucceeds(getDocs(collection(db('tia'), 'groups/g1/messages')));
  });
  it('keeps parents and outsiders out of the messages', async () => {
    await assertFails(getDocs(collection(db('mom'), 'groups/g1/messages')));
    await assertFails(addDoc(collection(db('ben'), 'groups/g1/messages'), msg('ben', 'hi')));
  });
  it('stops posting as someone else', async () => {
    await assertFails(addDoc(collection(db('ana'), 'groups/g1/messages'), msg('tia', 'hi')));
  });
  it('blocks phone numbers and bank details (SAFE-003)', async () => {
    await assertFails(addDoc(collection(db('ana'), 'groups/g1/messages'), msg('ana', 'whatsapp me on 082 555 1234')));
    await assertFails(addDoc(collection(db('ana'), 'groups/g1/messages'), msg('ana', 'acc 6201234567')));
    await assertFails(addDoc(collection(db('ana'), 'groups/g1/messages'), msg('ana', 'call +27 (82) 555-1234 ok')));
  });
});

describe('own data (LEG-005)', () => {
  it('lets a person find their own messages across groups, and nobody else\'s', async () => {
    await seed('groups/g1', group({ memberIds: ['ana', 'ben'], names: { ana: 'Ana', ben: 'Ben' } }));
    await seed('groups/g1/messages/m1', { from: 'ana', text: 'hi', at: new Date() });
    await assertSucceeds(getDocs(query(collectionGroup(db('ana'), 'messages'), where('from', '==', 'ana'))));
    await assertFails(getDocs(query(collectionGroup(db('ben'), 'messages'), where('from', '==', 'ana'))));
  });
  it('lets a second sibling join a group their parent already watches', async () => {
    await linkTia();
    await seed('guardians/tom', { parent: 'mom', token: 't2', teenName: 'Tom' });
    await seed('groups/g1', group({ memberIds: ['ana', 'tia'], names: { ana: 'Ana', tia: 'Tia' }, teens: ['tia'], watchers: ['mom'], parents: { tia: 'mom' } }));
    await setDoc(doc(db('mom'), 'approvals/tom_g1'), { teen: 'tom', gid: 'g1', parent: 'mom', members: ['ana', 'tia'] });
    await assertSucceeds(teenJoin('tom', 'mom'));
  });
});



describe('cleanup when people leave (LEG-005, SAFE-004)', () => {
  const withTia = (over: object = {}) => seed('groups/g1', group({ memberIds: ['ana', 'tia'], names: { ana: 'Ana', tia: 'Tia' }, teens: ['tia'], watchers: ['mom'], parents: { tia: 'mom' }, ...over }));
  const out = (who: string, by: string, dropParent: boolean) => updateDoc(doc(db(by), 'groups/g1'), {
    memberIds: arrayRemove(who), teens: arrayRemove(who), [`names.${who}`]: deleteField(), [`parents.${who}`]: deleteField(),
    ...(dropParent ? { watchers: arrayRemove('mom') } : {}) });

  it('records which parent a teen joined with', async () => {
    await linkTia(); await seed('groups/g1', group());
    await setDoc(doc(db('mom'), 'approvals/tia_g1'), { teen: 'tia', gid: 'g1', parent: 'mom', members: ['ana'] });
    const d = db('tia'); const b = writeBatch(d);
    b.update(doc(d, 'groups/g1'), { memberIds: arrayUnion('tia'), 'names.tia': 'Tia', teens: arrayUnion('tia'), watchers: arrayUnion('mom') });
    b.delete(doc(d, 'approvals/tia_g1'));
    await assertFails(b.commit()); // without parents.tia
    await assertSucceeds(teenJoin('tia', 'mom'));
  });
  it('drops the parent from watchers when their last teen leaves, and only then', async () => {
    await linkTia(); await withTia();
    await assertFails(out('tia', 'tia', false));
    await assertSucceeds(out('tia', 'tia', true));
  });
  it('keeps the parent while a sibling is still in', async () => {
    await linkTia(); await seed('guardians/tom', { parent: 'mom', token: 't2', teenName: 'Tom' });
    await withTia({ memberIds: ['ana', 'tia', 'tom'], names: { ana: 'Ana', tia: 'Tia', tom: 'Tom' }, teens: ['tia', 'tom'], parents: { tia: 'mom', tom: 'mom' } });
    await assertFails(out('tia', 'tia', true));
    await assertSucceeds(out('tia', 'tia', false));
  });
  it('drops the parent when they take their last teen out', async () => {
    await linkTia(); await withTia();
    await assertFails(out('tia', 'mom', false));
    await assertSucceeds(out('tia', 'mom', true));
  });
  it('lets a teen find and delete their own links, requests and approvals', async () => {
    await linkTia();
    await seed('links/tk', { teen: 'tia', name: 'Tia' });
    await seed('requests/tia_g1', { teen: 'tia', gid: 'g1', parent: 'mom', teenName: 'Tia', at: new Date() });
    await seed('approvals/tia_g1', { teen: 'tia', gid: 'g1', parent: 'mom', members: ['ana'] });
    for (const c of ['links', 'requests', 'approvals']) {
      await assertSucceeds(getDocs(query(collection(db('tia'), c), where('teen', '==', 'tia'))));
      await assertFails(getDocs(query(collection(db('tom'), c), where('teen', '==', 'tia'))));
    }
    await assertSucceeds(getDocs(query(collection(db('mom'), 'approvals'), where('parent', '==', 'mom'))));
    await assertSucceeds(deleteDoc(doc(db('tia'), 'links/tk')));
  });
  it('cuts off a member whose profile is gone, so skipping the leave step gains nothing', async () => {
    await linkTia(); await withTia();
    await seed('groups/g1/messages/m1', { from: 'ana', text: 'hi', at: new Date() });
    const d = db('tia'); const b = writeBatch(d);
    b.delete(doc(d, 'guardians/tia')); b.delete(doc(d, 'profiles/tia')); b.set(doc(d, 'profileGone/tia'), {});
    await assertSucceeds(b.commit());
    await assertFails(getDocs(collection(db('tia'), 'groups/g1/messages')));
    await assertFails(addDoc(collection(db('tia'), 'groups/g1/messages'), { from: 'tia', text: 'still here', at: serverTimestamp() }));
  });
  it('keeps the parent watching if another teen has no recorded parent (older data)', async () => {
    await linkTia();
    await withTia({ memberIds: ['ana', 'tia', 'tom'], names: { ana: 'Ana', tia: 'Tia', tom: 'Tom' }, teens: ['tia', 'tom'], parents: { tia: 'mom' } });
    await assertFails(out('tia', 'tia', true));
    await assertSucceeds(out('tia', 'tia', false));
  });
  it('lets a teen remove their parent link only as part of deleting their account', async () => {
    await linkTia();
    await assertFails(deleteDoc(doc(db('tia'), 'guardians/tia')));
    const d = db('tia'); const b = writeBatch(d);
    b.delete(doc(d, 'guardians/tia')); b.delete(doc(d, 'profiles/tia')); b.set(doc(d, 'profileGone/tia'), {});
    await assertSucceeds(b.commit());
  });
});
