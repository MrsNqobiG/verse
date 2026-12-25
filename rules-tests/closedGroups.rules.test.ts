import { readFileSync } from 'node:fs';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { assertFails, assertSucceeds, initializeTestEnvironment, type RulesTestEnvironment } from '@firebase/rules-unit-testing';
import { deleteApp, initializeApp } from 'firebase/app';
import { arrayRemove, arrayUnion, collection, connectFirestoreEmulator, deleteDoc, deleteField, disableNetwork, doc, enableNetwork, getDoc, getDocs, getFirestore, serverTimestamp, setDoc, updateDoc, writeBatch, type Firestore } from 'firebase/firestore';

// A closed group stays closed (STU-100, LEG-005, SAFE-002): its id is never used again and what people wrote in it goes.
let env: RulesTestEnvironment;
let as = 'ana';
// One connection per person, reused like the app's own cloud() does.
const conns = new Map<RulesTestEnvironment, Record<string, Firestore>>();
const db = (uid: string) => { if (!conns.has(env)) conns.set(env, {}); return (conns.get(env)![uid] ??= env.authenticatedContext(uid).firestore() as unknown as Firestore); };
// `meanwhile` runs each time the app asks for its connection, so a test can slip in what another phone does at that moment.
let meanwhile: (() => Promise<void>) | undefined;
vi.mock('../src/lib/cloud', () => ({ cloud: async () => { await meanwhile?.(); return { db: db(as), auth: {} }; } }));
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
  as = 'ana'; meanwhile = undefined; await env.clearFirestore(); await people();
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
  it('the marker may say something was left behind, and nothing else', async () => {
    await updateDoc(doc(db('ana'), G), { closing: true });
    const end = (mark: object) => { const b = writeBatch(db('ana')); b.delete(doc(db('ana'), G)); b.set(doc(db('ana'), 'groupGone/g1'), mark); return b.commit(); };
    for (const no of [{ left: false }, { left: 'ben' }, { left: true, by: 'ana' }]) await assertFails(end(no));
    await assertSucceeds(end({ left: true }));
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
  it('is the only way out for the last person, so a group is never left empty', async () => {
    const out = (uid: string) => updateDoc(doc(db(uid), G), { memberIds: arrayRemove(uid), [`names.${uid}`]: deleteField() });
    await assertFails(out('ana'));
    await closing('ana'); await assertFails(out('ana'));
    await seed(G, group({ memberIds: ['ana', 'ben'], names: { ana: 'Ana', ben: 'Ben' } }));
    await assertSucceeds(out('ben')); await assertFails(out('ana')); // two at once: the second one has to close it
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
  it('waits while a report is open, and staff can never do it (SAFE-002)', async () => {
    await seed('cases/g1', { at: new Date(), open: true });
    await assertFails(wipe('max')); // the group is still there
    await updateDoc(doc(db('ana'), G), { closing: true });
    await assertFails(wipe('ana')); await assertFails(wipe('max'));
    await shut('ana');
    await assertFails(wipe('ana')); await assertFails(wipe('cal'));
    await assertSucceeds(getDocs(collection(db('max'), M)));
    await assertFails(wipe('max')); // there may be a report about them that they can't see
    await seed('cases/g1', { at: new Date(), open: false });
    await assertFails(wipe('ana')); await assertFails(wipe('max')); await assertFails(getDocs(collection(db('max'), M)));
  });
  it('never happens once anything there was reported: a closed case can\'t prove no other report is open (SAFE-002)', async () => {
    await seed('cases/g1', { at: new Date(), open: false });
    await updateDoc(doc(db('ana'), G), { closing: true });
    await assertFails(wipe('ana'));
  });
  it('holds my own words too while I close a reported group, and at no other time', async () => {
    await seed('cases/g1', { at: new Date(), open: true });
    await seed(`${M}/a2`, { from: 'ana', text: 'x', at: new Date() }); await seed(`${G}/shared/a3`, { from: 'ana', text: 'x', kind: 'share', what: 'insight', at: new Date() });
    await assertSucceeds(deleteDoc(doc(db('ana'), `${M}/a2`))); // everyday "delete my message" is as it was
    await updateDoc(doc(db('ana'), G), { closing: true });
    await assertFails(deleteDoc(doc(db('ana'), `${M}/a1`))); await assertFails(deleteDoc(doc(db('ana'), `${G}/shared/a3`)));
    await shut('ana');
    await assertSucceeds(deleteDoc(doc(db('ana'), `${M}/a1`))); await assertSucceeds(deleteDoc(doc(db('ana'), `${G}/shared/a3`)));
  });
  it('a report always comes with its case, so nothing reported is ever cleared', async () => {
    await seed(G, group({ memberIds: ['ana', 'ben'], names: { ana: 'Ana', ben: 'Ben' } }));
    const r = { by: 'ana', gid: 'g1', mid: 'b1', about: 'ben', text: 'private to the group', reason: 'Something else', at: serverTimestamp(), status: 'open', priority: 'normal' };
    await assertFails(setDoc(doc(db('ana'), 'reports/r1'), r));
    await assertSucceeds((await import('../src/lib/chat')).report('ana', 'g1', { id: 'b1', from: 'ben', text: 'private to the group' }, 'Something else'));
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
  it('two people leaving at the same moment never leave it empty, whenever the other one goes', async () => {
    let met = 0;
    for (let step = 1; step <= 8; step++) {
      await env.clearFirestore(); await people();
      await seed(G, group({ memberIds: ['ana', 'ben'], names: { ana: 'Ana', ben: 'Ben' } })); await seed(`${M}/b1`, { from: 'ben', text: 'x', at: new Date() });
      let n = 0;
      meanwhile = async () => { if (++n !== step) return; met++; await updateDoc(doc(db('ben'), G), { memberIds: arrayRemove('ben'), 'names.ben': deleteField() }).catch(() => {}); };
      await (await chat()).leaveGroup('g1', 'ana'); meanwhile = undefined;
      const g = await peek(G);
      if (g) expect(g.memberIds, `at step ${step}`).toEqual(['ben']); else expect(await left(), `at step ${step}`).toEqual([]);
    }
    expect(met).toBeGreaterThan(1);
  });
  it('does only what the person agreed to, even if the group changes as they tap', async () => {
    const { leaveGroup } = await chat();
    expect(await leaveGroup('g1', 'ana', 'leave')).toBe('changed'); // they were told their messages stay, but they are the last one
    expect(await peek(G)).toMatchObject({ memberIds: ['ana'] }); expect(await peek(G)).not.toHaveProperty('closing'); expect(await left()).toEqual(['a1', 'b1']);
    await seed(G, group({ memberIds: ['ana', 'ben'], names: { ana: 'Ana', ben: 'Ben' } }));
    expect(await leaveGroup('g1', 'ana', 'close')).toBe('changed'); // someone joined after they were asked
    expect(await peek(G)).toMatchObject({ memberIds: ['ana', 'ben'] });
    expect(await leaveGroup('g1', 'ana', 'leave')).toBeUndefined(); expect(await peek(G)).toMatchObject({ memberIds: ['ben'] });
  });
  it('losing the signal while clearing leaves it closing, never "finished"', async () => {
    const { leaveGroup } = await chat(), d = db('ana');
    meanwhile = async () => { if ((await peek(G))?.closing) { meanwhile = undefined; await disableNetwork(d); } };
    try { await expect(leaveGroup('g1', 'ana')).rejects.toThrow(); } finally { meanwhile = undefined; await enableNetwork(d); }
    expect(await peek(G)).toMatchObject({ closing: true }); expect(await peek('groupGone/g1')).toBeUndefined();
    await leaveGroup('g1', 'ana'); expect(await left()).toEqual([]); expect(await peek('groupGone/g1')).toEqual({});
  });
  it('my other phone finishing first is not an error, before or during', async () => {
    const { leaveGroup, deleteChat } = await chat();
    const finish = () => env.withSecurityRulesDisabled(async (x) => { const f = x.firestore(); await deleteDoc(doc(f, `${M}/a1`)); await deleteDoc(doc(f, `${M}/b1`)); await deleteDoc(doc(f, G)); await setDoc(doc(f, 'groupGone/g1'), {}); });
    for (let step = 1; step <= 4; step++) {
      await env.clearFirestore(); await people(); await seed(G, group()); await seed(`${M}/a1`, { from: 'ana', text: 'x', at: new Date() }); await seed(`${M}/b1`, { from: 'ben', text: 'x', at: new Date() });
      let n = 0; meanwhile = async () => { if (++n === step) await finish(); };
      await leaveGroup('g1', 'ana'); meanwhile = undefined;
      expect(await peek(G)).toBeUndefined();
    }
    await seed(G, group()); await updateDoc(doc(db('ana'), G), { closing: true }).catch(() => {});
    meanwhile = async () => { if ((await peek(G))?.closing) { meanwhile = undefined; await finish(); } };
    await deleteChat('ana'); expect(await peek('profiles/ana')).toBeUndefined();
  });
  it('picks up a close that was cut off half-way', async () => {
    await updateDoc(doc(db('ana'), G), { closing: true }); await deleteDoc(doc(db('ana'), `${M}/a1`));
    await (await chat()).leaveGroup('g1', 'ana');
    expect(await left()).toEqual([]); expect(await peek('groupGone/g1')).toEqual({});
  });
  it('an account can still go when its reported group was cut off while closing', async () => {
    await seed('cases/g1', { at: new Date(), open: true }); await seed(`${G}/shared/a3`, { from: 'ana', text: 'x', kind: 'share', what: 'insight', at: new Date() });
    await updateDoc(doc(db('ana'), G), { closing: true });
    await (await chat()).deleteChat('ana');
    expect(await peek('profiles/ana')).toBeUndefined(); expect(await peek(G)).toBeUndefined(); expect(await left()).toEqual(['b1']); expect(await left(`${G}/shared`)).toEqual([]);
  });
  it('someone who already left can delete their account while the last person is still closing (LEG-005)', async () => {
    await seed('cases/g1', { at: new Date(), open: false }); await seed(`${G}/shared/b2`, { from: 'ben', text: 'x', kind: 'share', what: 'insight', at: new Date() });
    await updateDoc(doc(db('ana'), G), { closing: true });
    as = 'ben'; await (await chat()).deleteChat('ben');
    expect(await peek('profiles/ben')).toBeUndefined(); expect(await left()).toEqual(['a1']); expect(await left(`${G}/shared`)).toEqual([]);
    await assertFails(deleteDoc(doc(db('ana'), `${M}/a1`))); // the one closing it still waits
  });
  it('someone who already left can\'t delete other people\'s comments while a reported group closes (SAFE-002)', async () => {
    const at = new Date(), C = `${G}/shared/a2`;
    await seed('cases/g1', { at, open: false }); await seed(`${G}/shared/b2`, { from: 'ben', text: 'x', kind: 'share', what: 'insight', at });
    await seed(C, { from: 'cal', text: 'evidence', kind: 'comment', on: 'b2', at }); await updateDoc(doc(db('ana'), G), { closing: true });
    await assertFails(deleteDoc(doc(db('ben'), C)));
    await shut('ana'); await assertFails(deleteDoc(doc(db('ben'), C))); // nor once the group is gone
    await assertSucceeds(deleteDoc(doc(db('ben'), `${G}/shared/b2`))); expect(await left(`${G}/shared`)).toEqual(['a2']);
  });
  it('comments on my share are still mine to clear in an open group, reported or not (STU-102)', async () => {
    const at = new Date(); await seed(G, group({ memberIds: ['ana', 'ben'], names: { ana: 'Ana', ben: 'Ben' } })); await seed('cases/g1', { at, open: true });
    await seed(`${G}/shared/b2`, { from: 'ben', text: 'x', kind: 'share', what: 'insight', at });
    for (const from of ['ana', 'ben']) { await seed(`${G}/shared/${from}c`, { from, text: 'x', kind: 'comment', on: 'b2', at }); await assertSucceeds(deleteDoc(doc(db('ben'), `${G}/shared/${from}c`))); }
  });
  it('a moderator who already left can delete their account, and the comments that must stay do (LEG-005, SAFE-002)', async () => {
    const at = new Date(); await seed('cases/g1', { at, open: true }); // the open case lets them see the comments under their share
    await seed(`${G}/shared/m1`, { from: 'max', text: 'x', kind: 'share', what: 'insight', at });
    await seed(`${G}/shared/c1`, { from: 'cal', text: 'evidence', kind: 'comment', on: 'm1', at }); await seed(`${G}/shared/m2`, { from: 'max', text: 'x', kind: 'comment', on: 'm1', at });
    await updateDoc(doc(db('ana'), G), { closing: true });
    as = 'max'; await (await chat()).deleteChat('max');
    expect(await peek('profiles/max')).toBeUndefined(); expect(await left(`${G}/shared`)).toEqual(['c1']);
  });
  it('clearing a chair without a signal fails instead of waiting', async () => {
    const { clearChair } = await import('../src/lib/study/togetherCloud'), app = initializeApp({ projectId: 'demo-verse' }, 'lost'), lost = getFirestore(app);
    connectFirestoreEmulator(lost, '127.0.0.1', 9); db('tia'); conns.get(env)!.lost = lost; as = 'lost'; // nothing answers there
    try { await expect(clearChair('g1', 'lost')).rejects.toMatchObject({ code: 'unavailable' }); } finally { delete conns.get(env)!.lost; await deleteApp(app); }
  }, 60_000);
  it('a chair from before chat went adults-only never keeps someone in (STU-107, LEG-005)', async () => {
    const chair = { at: new Date(), until: new Date() }, names = { ana: 'Ana', tia: 'Tia' };
    await seed(G, group({ memberIds: ['ana', 'tia'], names })); await seed(`${G}/quiet/tia`, chair);
    await seed('groups/g2', group({ owner: 'tia', memberIds: ['tia'], names: { tia: 'Tia' } })); await seed('groups/g2/quiet/tia', chair);
    as = 'tia'; await (await chat()).deleteChat('tia');
    expect((await peek(G))?.memberIds).toEqual(['ana']); expect(await peek('groups/g2')).toBeUndefined(); expect(await peek('profiles/tia')).toBeUndefined();
    expect(await left(`${G}/quiet`)).toEqual([]); expect(await left('groups/g2/quiet')).toEqual([]);
  });
  it('hands back any number of studies in one leave (STU-018)', async () => {
    await seed(G, group({ memberIds: ['ana', 'ben'], names: { ana: 'Ana', ben: 'Ben' } }));
    for (let i = 0; i < 60; i++) await seed(`${G}/studies/t${i}`, { leader: 'ana', ref: 'Luke 19', length: '15', level: 2, step: 0, at: new Date() });
    await (await chat()).leaveGroup('g1', 'ana', 'leave');
    expect((await peek(G))?.memberIds).toEqual(['ben']);
    for (let i = 0; i < 60; i++) expect((await peek(`${G}/studies/t${i}`))?.leader).toBe('left');
  }, 30_000);
  it('a leave that is called off changes nothing in Study either (STU-018)', async () => {
    const T = `${G}/studies/t1`, two = { memberIds: ['ana', 'ben'], names: { ana: 'Ana', ben: 'Ben' } };
    await seed(G, group(two)); await seed(T, { leader: 'ana', ref: 'Luke 19', length: '15', level: 2, step: 0, at: new Date() });
    const { leaveGroup } = await chat(), c = await import('../src/lib/study/togetherCloud'), real = c.beforeLeaving;
    const spy = vi.spyOn(c, 'beforeLeaving').mockImplementation(async (...a) => { const r = await real(...a); await seed(G, group()); return r; }); // Ben goes first
    try { expect(await leaveGroup('g1', 'ana', 'leave')).toBe('changed'); } finally { spy.mockRestore(); }
    expect((await peek(T))?.leader).toBe('ana'); expect((await peek(G))?.memberIds).toEqual(['ana']);
    await seed(G, group(two)); await leaveGroup('g1', 'ana', 'leave');
    expect((await peek(T))?.leader).toBe('left'); expect((await peek(G))?.memberIds).toEqual(['ben']);
  });
  it('leaving a reported group keeps everyone\'s words, mine too, and says so on the marker', async () => {
    await seed('cases/g1', { at: new Date(), open: true });
    await (await chat()).leaveGroup('g1', 'ana');
    expect(await peek(G)).toBeUndefined(); expect(await left()).toEqual(['a1', 'b1']); expect(await peek('groupGone/g1')).toEqual({ left: true });
  });
  it('deleting an account closes the groups only that person is in', async () => {
    await (await chat()).deleteChat('ana');
    expect(await left()).toEqual([]); expect(await peek(G)).toBeUndefined(); expect(await peek('groupGone/g1')).toEqual({}); expect(await peek('profiles/ana')).toBeUndefined();
  });
  it('keeps what a live report needs, and nobody can read it once the case is closed', async () => {
    await seed('cases/g1', { at: new Date(), open: true });
    await seed('reports/r1', { by: 'ana', gid: 'g1', mid: 'b1', about: 'ben', text: 'private to the group', reason: 'Something else', at: new Date(), status: 'open', priority: 'normal' });
    await (await chat()).deleteChat('ana');
    expect(await peek(G)).toBeUndefined(); expect(await left()).toEqual(['b1']);
    as = 'max'; const m = await import('../src/lib/moderation');
    expect((await m.context('g1')).map((x) => x.text)).toEqual(['private to the group']);
    await m.closeCase('max', 'g1');
    expect(await left()).toEqual(['b1']); await assertFails(getDocs(collection(db('max'), M)));
    expect((await peek('cases/g1'))?.open).toBe(false);
    expect((await peek('reports/r1'))?.text).toBe('private to the group'); // the report keeps its own copy
  });
  it('someone from before chat went adults-only can still delete their account', async () => {
    await seed(G, group({ owner: 'tia', memberIds: ['tia'], names: { tia: 'Tia' } }));
    as = 'tia'; await (await chat()).deleteChat('tia');
    expect(await peek(G)).toBeUndefined(); expect(await peek('groupGone/g1')).toEqual({ left: true }); expect(await left()).toEqual(['a1', 'b1']); // they may not read it, so it can't be cleared: noted for an admin
    expect(await peek('profiles/tia')).toBeUndefined();
  });
  it('works with the rules that are live today, until these are deployed', async () => {
    const now = env;
    // Live since 23 Dec 2026 (main 0083a70). Of those rules, only these three parts matter to what the app writes here.
    let old = readFileSync('firestore.rules', 'utf8');
    for (const [from, to] of [[' && n().memberIds.size() > 0 // the last person closes it instead', ''], [" || request.resource.data == {'left': true})", ')'], ["s().leader in ['', 'left']", "s().leader == ''"]]) {
      expect(old.split(from)).toHaveLength(2); old = old.replace(from, () => to);
    }
    env = await start(process.env.LIVE_RULES ? readFileSync(process.env.LIVE_RULES, 'utf8') : old, 'demo-verse-old'); // LIVE_RULES: try the real file
    try {
      await people(); const { leaveGroup, deleteChat } = await chat();
      await seed(G, group({ memberIds: ['ben'], names: { ben: 'Ben' } })); await seed(`${M}/a1`, { from: 'ana', text: 'x', at: new Date() });
      as = 'ben'; await leaveGroup('g1', 'ben'); expect(await peek(G)).toBeUndefined(); expect(await left()).toEqual([]);
      await seed('groups/g2', group()); await seed('groups/g2/messages/x', { from: 'ben', text: 'x', at: new Date() }); await seed('cases/g2', { at: new Date(), open: true });
      as = 'ana'; await deleteChat('ana'); expect(await peek('groups/g2')).toBeUndefined(); expect(await left('groups/g2/messages')).toEqual(['x']); expect(await peek('profiles/ana')).toBeUndefined();
      as = 'ben'; await seed('groups/g4', group({ memberIds: ['ana', 'ben'], names: { ana: 'Ana', ben: 'Ben' } })); await seed('groups/g4/studies/t1', { leader: 'ben', ref: 'Luke 19', length: '15', level: 2, step: 0, at: new Date() });
      await leaveGroup('g4', 'ben', 'leave'); expect((await peek('groups/g4'))?.memberIds).toEqual(['ana']); expect((await peek('groups/g4/studies/t1'))?.leader).toBe(''); // those rules only know how to end one
      await seed('groups/g3', group({ owner: 'tia', memberIds: ['tia'], names: { tia: 'Tia' } }));
      as = 'tia'; await deleteChat('tia'); expect(await peek('groups/g3')).toBeUndefined(); expect(await peek('profiles/tia')).toBeUndefined();
    } finally { await env.clearFirestore(); await env.cleanup(); env = now; }
  });
});
