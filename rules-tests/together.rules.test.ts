import { readFileSync } from 'node:fs';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { assertFails, assertSucceeds, initializeTestEnvironment, type RulesTestEnvironment } from '@firebase/rules-unit-testing';
import { Timestamp, arrayRemove, arrayUnion, collection, collectionGroup, deleteDoc, deleteField, disableNetwork, doc, enableNetwork, getDoc, getDocs, orderBy, query, serverTimestamp, setDoc, updateDoc, where, writeBatch } from 'firebase/firestore';

// Study together (STU-018, STU-032, STU-102 to STU-104, STU-107): the rules, then the app's own client code run against them.
let env: RulesTestEnvironment;
let as = 'ana';
// One connection per person, reused like the app's own cloud() does.
const conns = new Map<RulesTestEnvironment, Record<string, unknown>>();
vi.mock('../src/lib/cloud', () => ({ cloud: async () => {
  if (!conns.has(env)) conns.set(env, {});
  return { db: (conns.get(env)![as] ??= env.authenticatedContext(as).firestore()), auth: {} };
} }));
const Y = new Date().getFullYear();
const db = (uid: string) => env.authenticatedContext(uid).firestore();
const seed = (path: string, data: object) => env.withSecurityRulesDisabled(async (c) => { await setDoc(doc(c.firestore(), path), data); });
const peek = async (path: string) => { let d: Record<string, unknown> | undefined; await env.withSecurityRulesDisabled(async (c) => { d = (await getDoc(doc(c.firestore(), path))).data(); }); return d; };
const G = 'groups/g1', S = `${G}/shared`;
const hour = 36e5;

beforeAll(async () => { env = await initializeTestEnvironment({ projectId: 'demo-verse', firestore: { rules: readFileSync('firestore.rules', 'utf8'), host: '127.0.0.1', port: 8085 } }); });
afterAll(async () => { await env?.cleanup(); });
beforeEach(async () => {
  as = 'ana';
  await env.clearFirestore();
  for (const [u, by] of [['ana', Y - 30], ['ben', Y - 40], ['cal', Y - 45], ['max', Y - 35], ['tia', Y - 15]] as const) await seed(`profiles/${u}`, { by, bm: 1, name: u });
  await seed('admins/max', { role: 'moderator', name: 'Max' });
  await seed(G, { kind: 'circle', name: 'C', church: '', owner: 'ana', memberIds: ['ana', 'ben', 'tia'], names: { ana: 'Ana', ben: 'Ben', tia: 'Tia' }, at: new Date() });
  await seed(`${S}/s1`, { from: 'ana', text: 'Joseph wept', kind: 'share', what: 'insight', at: new Date() });
  await seed(`${G}/studies/t1`, { leader: 'ana', ref: 'Luke 19', length: '15', level: 2, step: 0, at: new Date() });
});
const put = (uid: string, id: string, over: object) => setDoc(doc(db(uid), `${S}/${id}`), { from: uid, at: serverTimestamp(), ...over });
const share = { kind: 'share', what: 'study', ref: 'Romans 8', text: 'Studied Romans 8 · 25 min · mapped 12 connections' };

describe('the feed (STU-102)', () => {
  it('takes one picked item from a member, and nothing hidden inside it', async () => {
    await assertSucceeds(put('ana', 'a1', share));
    await assertFails(put('ana', 'a2', { ...share, mins: 25 }));
    await assertFails(put('ana', 'a3', { ...share, amens: ['ben'] }));
    await assertFails(put('ana', 'a4', { ...share, what: 'log' }));
    await assertFails(put('ana', 'a5', { ...share, from: 'ben' }));
    await assertFails(put('ana', 'a6', { ...share, text: 'x'.repeat(3001) }));
    await assertFails(put('ana', 'a7', { ...share, text: 'call me on 082 555 1234' }));
    await assertFails(put('ana', 'a8', { ...share, ref: '082 555 1234' }));
  });
  it('is for members, 18 and up, who are not paused', async () => {
    await assertFails(put('cal', 'c1', share));
    await assertFails(put('tia', 't1', share));
    await assertFails(getDocs(collection(db('cal'), S)));
    await assertFails(getDocs(collection(db('tia'), S)));
    await assertSucceeds(getDocs(query(collection(db('ben'), S), where('kind', '==', 'share'), orderBy('at', 'desc'))));
    await seed('sanctions/ben', { kind: 'ban', reason: 'x', by: 'max', at: new Date() });
    await assertFails(put('ben', 'b1', share));
    await assertFails(updateDoc(doc(db('ben'), `${S}/s1`), { amens: arrayUnion('ben') }));
  });
  it('nobody edits a share, not even its writer', async () => {
    await assertFails(updateDoc(doc(db('ana'), `${S}/s1`), { text: 'changed' }));
    await assertFails(updateDoc(doc(db('ben'), `${S}/s1`), { text: 'changed' }));
  });
  it('Amen and "I prayed" are mine alone to give and take back (STU-104)', async () => {
    const s = doc(db('ben'), `${S}/s1`);
    await assertSucceeds(updateDoc(s, { amens: arrayUnion('ben') }));
    await assertSucceeds(updateDoc(s, { prayed: arrayUnion('ben') }));
    await assertFails(updateDoc(s, { amens: arrayUnion('ana') }));
    await assertFails(updateDoc(s, { amens: ['ben', 'ben'] }));
    await assertFails(updateDoc(doc(db('ana'), `${S}/s1`), { amens: [] }));
    await assertFails(updateDoc(doc(db('cal'), `${S}/s1`), { amens: arrayUnion('cal') }));
    await assertSucceeds(updateDoc(s, { amens: arrayRemove('ben') }));
  });
  it('comments sit on a share that is really there', async () => {
    await assertSucceeds(put('ben', 'c1', { kind: 'comment', on: 's1', text: 'Same here' }));
    await assertFails(put('ben', 'c2', { kind: 'comment', on: 'nope', text: 'x' }));
    await assertFails(put('ben', 'c3', { kind: 'comment', on: 'c1', text: 'x' }));
    await assertFails(put('ben', 'c4', { kind: 'comment', on: 's1', text: 'acc 6201234567' }));
    await seed(`${S}/s2`, { from: 'ana', text: '', kind: 'share', what: 'insight', at: new Date(), hidden: true });
    await assertFails(put('ben', 'c5', { kind: 'comment', on: 's2', text: 'x' }));
  });
  it('I delete my own; the sharer can clear comments under their share', async () => {
    await seed(`${S}/c1`, { from: 'ben', text: 'hi', kind: 'comment', on: 's1', at: new Date() });
    await assertFails(deleteDoc(doc(db('ben'), `${S}/s1`)));
    await assertFails(deleteDoc(doc(db('tia'), `${S}/c1`)));
    await assertSucceeds(deleteDoc(doc(db('ana'), `${S}/c1`)));
    await assertSucceeds(deleteDoc(doc(db('ana'), `${S}/s1`)));
  });
});

describe('group study (STU-018)', () => {
  const t = (uid: string) => doc(db(uid), `${G}/studies/t1`);
  it('a member starts one as its leader', async () => {
    const s = { leader: 'ben', ref: '1 Samuel 3', length: '5', level: 1, step: 0, at: serverTimestamp() };
    await assertSucceeds(setDoc(doc(db('ben'), `${G}/studies/n1`), s));
    await assertFails(setDoc(doc(db('ben'), `${G}/studies/n2`), { ...s, leader: 'ana' }));
    await assertFails(setDoc(doc(db('ben'), `${G}/studies/n3`), { ...s, ref: 'whatever I like' }));
    await assertFails(setDoc(doc(db('ben'), `${G}/studies/n4`), { ...s, step: 3 }));
    await assertFails(setDoc(doc(db('cal'), `${G}/studies/n5`), { ...s, leader: 'cal' }));
  });
  it('only the leader sets the pace', async () => {
    await assertSucceeds(updateDoc(t('ana'), { step: 1, at: serverTimestamp() }));
    await assertFails(updateDoc(t('ben'), { step: 2, at: serverTimestamp() }));
    await assertFails(updateDoc(t('ben'), { leader: 'ben', at: serverTimestamp() }));
    await assertFails(updateDoc(t('ben'), { leader: '', at: serverTimestamp() }));
    await assertFails(updateDoc(t('ana'), { ref: 'John 3', at: serverTimestamp() }));
    await assertFails(updateDoc(t('ana'), { leader: 'ben' }));
    await assertSucceeds(updateDoc(t('ana'), { leader: '' }));
  });
  it('a leader who leaves hands it over without ending it', async () => {
    await assertFails(updateDoc(t('ben'), { leader: 'left' }));
    await assertSucceeds(updateDoc(t('ana'), { leader: 'left' }));
    await assertSucceeds(put('ben', 'q1', { kind: 'question', on: 't1', text: 'Still going?' }));
    await assertFails(updateDoc(t('cal'), { leader: 'cal', at: serverTimestamp() }));
    await assertSucceeds(updateDoc(t('ben'), { leader: 'ben', at: serverTimestamp() }));
  });
  it('anyone can pick it up when the leader has gone or gone quiet', async () => {
    await seed(`${G}/studies/t1`, { leader: 'cal', ref: 'Luke 19', length: '15', level: 2, step: 4, at: new Date() });
    await assertSucceeds(updateDoc(t('ben'), { leader: 'ben', at: serverTimestamp() }));
    await seed(`${G}/studies/t1`, { leader: 'ana', ref: 'Luke 19', length: '15', level: 2, step: 4, at: new Date(Date.now() - 7 * hour) });
    await assertFails(updateDoc(t('ben'), { leader: 'cal', at: serverTimestamp() }));
    await assertFails(updateDoc(t('cal'), { leader: 'cal', at: serverTimestamp() }));
    await assertSucceeds(updateDoc(t('ben'), { leader: '', at: serverTimestamp() }));
    await assertFails(updateDoc(t('ben'), { leader: 'ben', at: serverTimestamp() }));
  });
  it('takes questions, notes and links while it runs, and not after', async () => {
    await assertSucceeds(put('ben', 'q1', { kind: 'question', on: 't1', text: 'Why a tree?' }));
    await assertSucceeds(put('ben', 'n1', { kind: 'note', on: 't1', text: 'Zacchaeus', icon: 'person' }));
    await assertSucceeds(put('ana', 'n2', { kind: 'note', on: 't1', text: 'The crowd', icon: 'person' }));
    await assertSucceeds(put('ana', 'l1', { kind: 'link', on: 't1', a: 'n1', b: 'n2', text: 'in his way' }));
    await assertFails(put('ana', 'l2', { kind: 'link', on: 't1', a: 'n1', b: 'n1', text: 'x' }));
    await assertFails(put('ana', 'l3', { kind: 'link', on: 't1', a: 'n1', b: 'q1', text: 'x' }));
    await assertFails(put('ben', 'n3', { kind: 'note', on: 't1', text: 'x', icon: 'skull' }));
    await assertFails(put('ben', 'q2', { kind: 'question', on: 'nope', text: 'x' }));
    await assertFails(put('cal', 'q3', { kind: 'question', on: 't1', text: 'x' }));
    await updateDoc(t('ana'), { leader: '' });
    await assertFails(put('ben', 'q4', { kind: 'question', on: 't1', text: 'too late' }));
    await assertSucceeds(getDocs(query(collection(db('ben'), S), where('on', '==', 't1'))));
  });
});

describe('group goals (STU-103)', () => {
  const g = (uid: string) => doc(db(uid), `${G}/goals/Mark`);
  const mark = { book: 'Mark', total: 16, read: [], at: serverTimestamp() };
  it('holds chapters and never a name (STU-105)', async () => {
    await assertSucceeds(setDoc(g('ana'), mark));
    await assertFails(setDoc(doc(db('ana'), `${G}/goals/Luke`), { ...mark, book: 'Luke', by: 'ana' }));
    await assertFails(setDoc(doc(db('ana'), `${G}/goals/Luke`), mark));
    await assertFails(setDoc(doc(db('cal'), `${G}/goals/Luke`), { ...mark, book: 'Luke' }));
    await assertFails(updateDoc(g('ana'), { read: ['ana'] }));
  });
  it('moves one chapter at a time, inside the book', async () => {
    await setDoc(g('ana'), mark);
    await assertSucceeds(updateDoc(g('ana'), { read: arrayUnion(3) }));
    await assertSucceeds(updateDoc(g('ben'), { read: arrayUnion(1) }));
    await assertSucceeds(updateDoc(g('ben'), { read: arrayUnion(1) })); // the same tap from two phones
    await assertFails(updateDoc(g('ben'), { read: arrayUnion(17) }));
    await assertFails(updateDoc(g('ben'), { read: arrayUnion(4, 5) }));
    await assertFails(updateDoc(g('ben'), { read: [] }));
    await assertFails(updateDoc(g('ben'), { total: 2 }));
    await assertSucceeds(updateDoc(g('ana'), { read: arrayRemove(1) }));
    await assertFails(updateDoc(g('cal'), { read: arrayUnion(6) }));
    await assertFails(deleteDoc(g('cal')));
    await assertSucceeds(deleteDoc(g('ben')));
  });
});

describe('the quiet room (STU-107)', () => {
  const q = (uid: string, who = uid) => doc(db(uid), `${G}/quiet/${who}`);
  const until = (mins: number) => Timestamp.fromMillis(Date.now() + mins * 60_000);
  it('I take my own chair, for two hours at most', async () => {
    await assertSucceeds(setDoc(q('ana'), { at: serverTimestamp(), until: until(25) }));
    await assertFails(setDoc(q('ana', 'ben'), { at: serverTimestamp(), until: until(25) }));
    await assertFails(setDoc(q('ben'), { at: serverTimestamp(), until: until(200) }));
    await assertFails(setDoc(q('ben'), { at: serverTimestamp(), until: until(-1) }));
    await assertFails(setDoc(q('ben'), { at: serverTimestamp(), until: until(25), mins: 25 }));
    await assertFails(setDoc(q('cal'), { at: serverTimestamp(), until: until(25) }));
    await assertSucceeds(getDocs(collection(db('ben'), `${G}/quiet`)));
    await assertFails(getDocs(collection(db('cal'), `${G}/quiet`)));
  });
  it('others can clear a chair only once its time is up', async () => {
    await seed(`${G}/quiet/ana`, { at: new Date(), until: until(10) });
    await assertFails(deleteDoc(q('ben', 'ana')));
    await seed(`${G}/quiet/ana`, { at: new Date(), until: until(-10) });
    await assertSucceeds(deleteDoc(q('ben', 'ana')));
  });
  it('leaving the group takes my chair with me', async () => {
    await seed(`${G}/quiet/ben`, { at: new Date(), until: until(10) });
    const d = db('ben'), go = { memberIds: arrayRemove('ben'), 'names.ben': deleteField() };
    await assertFails(updateDoc(doc(d, G), go));
    const b = writeBatch(d); b.delete(doc(d, `${G}/quiet/ben`)); b.update(doc(d, G), go);
    await assertSucceeds(b.commit());
  });
});

describe('reports and removal (SAFE-001, SAFE-002)', () => {
  const report = (over: object = {}) => ({ by: 'ben', gid: 'g1', mid: 's1', coll: 'shared', about: 'ana', text: 'Joseph wept', reason: 'Something else', at: serverTimestamp(), status: 'open', priority: 'normal', ...over });
  const staff = async (path: string, data: object, rid = 'r1') => {
    const d = db('max'), b = writeBatch(d), a = doc(collection(d, 'audit'));
    b.set(a, { by: 'max', action: 'test', target: path, at: serverTimestamp(), report: rid }); b.update(doc(d, path), { ...data, audit: a.id });
    return b.commit();
  };
  it('a report quotes the real item from the right place', async () => {
    await seed('cases/g1', { at: new Date(), open: true });
    await assertSucceeds(setDoc(doc(db('ben'), 'reports/r1'), report()));
    await assertFails(setDoc(doc(db('ben'), 'reports/r2'), report({ text: 'made up' })));
    await assertFails(setDoc(doc(db('ben'), 'reports/r3'), report({ coll: 'messages' })));
    await assertFails(setDoc(doc(db('ben'), 'reports/r4'), report({ coll: 'studies' })));
    await assertFails(setDoc(doc(db('cal'), 'reports/r5'), report({ by: 'cal' })));
  });
  it('staff see and remove only what a report opens, and restore only what was there', async () => {
    await assertFails(getDocs(collection(db('max'), S)));
    await assertFails(staff(`${S}/s1`, { hidden: true, text: '' }));
    await seed('reports/r1', { ...report(), at: new Date() }); await seed('cases/g1', { at: new Date(), open: true });
    await seed('reports/r2', { ...report(), coll: 'messages', at: new Date() });
    await assertSucceeds(getDocs(collection(db('max'), S)));
    await assertSucceeds(staff(`${S}/s1`, { hidden: true, text: '' }));
    await assertFails(updateDoc(doc(db('ben'), `${S}/s1`), { amens: arrayUnion('ben') }));
    await assertFails(staff(`${S}/s1`, { hidden: false, text: 'edited' }));
    await assertFails(staff(`${S}/s1`, { hidden: false, text: 'Joseph wept' }, 'r2'));
    await assertSucceeds(staff(`${S}/s1`, { hidden: false, text: 'Joseph wept' }));
    await assertFails(getDocs(collection(db('max'), `${G}/quiet`)));
  });
});

describe('the app\'s own code against these rules', () => {
  const load = () => import('../src/lib/study/togetherCloud');
  const next = <T,>(watch: (cb: (x: T) => void, fail: () => void) => Promise<() => void>) => new Promise<T>((res, rej) => { let off: (() => void) | undefined; watch((x) => { res(x); off?.(); }, () => rej(new Error('refused'))).then((o) => { off = o; }, rej); });
  it('shares, says Amen, prays, comments and takes it all back', async () => {
    const c = await load();
    const id = await c.put('g1', 'ana', { kind: 'share', what: 'insight', ref: '', text: ' He ran. ' });
    expect(await peek(`${S}/${id}`)).toMatchObject({ from: 'ana', text: 'He ran.', what: 'insight' });
    expect(await peek(`${S}/${id}`)).not.toHaveProperty('ref');
    as = 'ben';
    await c.mark('g1', id, 'ben', 'amens', true); await c.mark('g1', id, 'ben', 'prayed', true);
    const cid = await c.put('g1', 'ben', { kind: 'comment', on: id, text: 'Yes' });
    const feed = await next<{ id: string; amens: string[]; prayed: string[] }[]>((cb, no) => c.watchFeed('g1', cb, no));
    expect(feed.find((x) => x.id === id)).toMatchObject({ amens: ['ben'], prayed: ['ben'] });
    expect((await next<{ id: string }[]>((cb, no) => c.watchOn('g1', id, cb, no))).map((x) => x.id)).toEqual([cid]);
    await c.mark('g1', id, 'ben', 'amens', false);
    expect((await peek(`${S}/${id}`))?.amens).toEqual([]);
    as = 'ana'; await c.takeBack('g1', { id, kind: 'share' });
    expect(await peek(`${S}/${id}`)).toBeUndefined(); expect(await peek(`${S}/${cid}`)).toBeUndefined();
  });
  it('leads a study, hands it over and ends it', async () => {
    const c = await load();
    const sid = await c.startStudy('g1', 'ana', { ref: 'Luke 19', length: '15', level: 2 });
    const n = await c.put('g1', 'ana', { kind: 'note', on: sid, icon: 'person', text: 'Zacchaeus' });
    await c.lead('g1', sid, { step: 2 }); await c.lead('g1', sid, { key: n });
    expect(await next((cb, no) => c.watchStudy('g1', sid, cb, no))).toMatchObject({ step: 2, key: n, leader: 'ana' });
    expect((await next<{ id: string }[]>((cb, no) => c.watchStudies('g1', cb, no))).map((s) => s.id)).toContain(sid);
    await seed(`${G}/studies/${sid}`, { ...(await peek(`${G}/studies/${sid}`)), at: new Date(Date.now() - 7 * hour) });
    as = 'ben'; await c.takeOver('g1', sid, 'ben'); await c.endStudy('g1', sid);
    expect((await peek(`${G}/studies/${sid}`))?.leader).toBe('');
  });
  it('starting a goal twice keeps what was read', async () => {
    const c = await load();
    await c.startGoal('g1', 'Mark', 16); await c.tickGoal('g1', 'Mark', 1, true); await c.startGoal('g1', 'Mark', 16);
    await c.tickGoal('g1', 'Mark', 2, true); await c.tickGoal('g1', 'Mark', 1, false);
    expect(await next((cb, no) => c.watchGoals('g1', cb, no))).toMatchObject([{ book: 'Mark', total: 16, read: [2] }]);
    await c.dropGoal('g1', 'Mark'); expect(await peek(`${G}/goals/Mark`)).toBeUndefined();
  });
  it('sits down and gets up', async () => {
    const c = await load();
    const until = await c.sitDown('g1', 'ana', 25);
    expect(await next((cb, no) => c.watchQuiet('g1', cb, no))).toEqual([{ uid: 'ana', until }]);
    await c.getUp('g1', 'ana'); expect(await peek(`${G}/quiet/ana`)).toBeUndefined();
  });
  it('reports a share through the same door as chat', async () => {
    as = 'ben';
    await (await import('../src/lib/chat')).report('ben', 'g1', { id: 's1', from: 'ana', text: 'Joseph wept' }, 'Something else', 'shared');
    expect((await peek('cases/g1'))?.open).toBe(true);
  });
  it('staff remove and restore it from the report, even when it is old', async () => {
    as = 'ben';
    await (await import('../src/lib/chat')).report('ben', 'g1', { id: 's1', from: 'ana', text: 'Joseph wept' }, 'Something else', 'shared');
    for (let i = 0; i < 41; i++) await seed(`${S}/later${i}`, { from: 'ben', text: 'later', kind: 'comment', on: 's1', at: new Date(Date.now() + 1000 + i) });
    as = 'max';
    const m = await import('../src/lib/moderation');
    let r: import('../src/lib/moderation').Report | undefined;
    await env.withSecurityRulesDisabled(async (x) => { const d = (await getDocs(collection(x.firestore(), 'reports'))).docs[0]; r = { ...d.data(), id: d.id } as typeof r; });
    expect(r).toMatchObject({ coll: 'shared', mid: 's1' });
    expect((await m.context('g1', 'shared', 's1')).filter((x) => x.id === 's1')).toMatchObject([{ text: 'Joseph wept' }]);
    await m.setHidden('max', r!, true); expect(await peek(`${S}/s1`)).toMatchObject({ hidden: true, text: '' });
    await m.setHidden('max', r!, false); expect(await peek(`${S}/s1`)).toMatchObject({ hidden: false, text: 'Joseph wept' });
  });
  it('posts to the Prayer Wall with no name and no country, with or without a verse (STU-032)', async () => {
    const { postPrayer } = await import('../src/lib/connect/cloud');
    const a = await postPrayer('ana', { name: '', tag: 'Faith', body: 'Still here.', verse: undefined, cc: '' });
    const b = await postPrayer('ana', { name: '', tag: 'Faith', body: 'Still here.', verse: 'Psalm 13:5', cc: '' });
    expect(await peek(`wall/${a}`)).toMatchObject({ name: '', cc: '', city: '', church: '' }); expect(await peek(`wall/${a}`)).not.toHaveProperty('verse');
    expect((await peek(`wall/${b}`))?.verse).toBe('Psalm 13:5');
    expect(JSON.stringify([await peek(`wall/${a}`), await peek(`wall/${b}`)])).not.toMatch(/ana/i);
  });
  it('leaving clears my chair and hands back my study', async () => {
    const c = await load();
    await c.sitDown('g1', 'ana', 25);
    expect(await c.beforeLeaving('g1', 'ana')).toMatchObject({ seated: true, led: [{ path: `${G}/studies/t1` }] }); expect((await peek(`${G}/studies/t1`))?.leader).toBe('ana'); // only looks
    await (await import('../src/lib/chat')).leaveGroup('g1', 'ana');
    expect(await peek(`${G}/quiet/ana`)).toBeUndefined(); expect((await peek(`${G}/studies/t1`))?.leader).toBe('left');
    expect((await peek(G))?.memberIds).toEqual(['ben', 'tia']);
    as = 'ben'; await c.takeOver('g1', 't1', 'ben'); expect((await peek(`${G}/studies/t1`))?.leader).toBe('ben');
  });
  it('takes everything I wrote along before I leave, and nothing of anyone else\'s (STU-102)', async () => {
    const c = await load();
    await seed(`${S}/c1`, { from: 'ben', text: 'hi', kind: 'comment', on: 's1', at: new Date() });
    await seed(`${S}/c2`, { from: 'ana', text: 'me', kind: 'comment', on: 's1', at: new Date() });
    await seed(`${S}/b1`, { from: 'ben', text: 'Ben', kind: 'share', what: 'insight', at: new Date() });
    await seed(`${S}/n1`, { from: 'ana', text: 'A note', kind: 'note', icon: 'person', on: 't1', at: new Date() });
    await seed(`${S}/b1`, { from: 'ben', text: 'Ben', kind: 'share', what: 'insight', at: new Date(), amens: ['ana', 'tia'], prayed: ['ana'] });
    await seed('groups/g2/shared/x1', { from: 'ana', text: 'Elsewhere', kind: 'share', what: 'insight', at: new Date() });
    await c.takeAllBack('g1', 'ana');
    for (const id of ['s1', 'c1', 'c2', 'n1']) expect(await peek(`${S}/${id}`), id).toBeUndefined();
    expect(await peek(`${S}/b1`)).toMatchObject({ amens: ['tia'], prayed: [] });
    expect(await peek('groups/g2/shared/x1')).toBeDefined();
  });
  it('once I am out, still clears what another phone added while I was leaving', async () => {
    const c = await load();
    await c.takeAllBack('g1', 'ana');
    await assertSucceeds(put('ana', 'late', { kind: 'share', what: 'journal', text: 'From my other phone' }));
    await seed(`${G}/studies/t2`, { leader: 'ana', ref: 'Mark 1', length: '15', level: 2, step: 0, at: new Date() });
    await (await import('../src/lib/chat')).leaveGroup('g1', 'ana');
    await assertFails(put('ana', 'later', { kind: 'share', what: 'journal', text: 'Too late' }));
    await seed(`${S}/lateC`, { from: 'ben', text: 'Quick reply', kind: 'comment', on: 'late', at: new Date() });
    await seed(`${S}/b9`, { from: 'ben', text: 'Ben', kind: 'share', what: 'insight', at: new Date(), amens: ['ana', 'ben'], prayed: [] });
    expect(await c.finishLeaving('g1', 'ana')).toBe('replies'); // Ben's reply can't be seen from outside, and it says so
    expect(await peek(`${S}/late`)).toBeUndefined(); expect((await peek(`${S}/b9`))?.amens).toEqual(['ben']);
    expect(await c.finishLeaving('g1', 'ana')).toBe('clear');
    // Picked up again on that other phone in the last moment before the leave went through.
    await seed(`${G}/studies/t2`, { leader: 'ana', ref: 'Mark 1', length: '15', level: 2, step: 0, at: new Date() });
    await c.handBackLeft('g1', 'ana');
    expect((await peek(`${G}/studies/t2`))?.leader).toBe('left');
  });
  it('an old leave never touches what I add after coming back', async () => {
    const c = await load();
    await (await import('../src/lib/chat')).leaveGroup('g1', 'ana');
    await env.withSecurityRulesDisabled(async (x) => { await updateDoc(doc(x.firestore(), G), { memberIds: arrayUnion('ana') }); });
    await assertSucceeds(put('ana', 'back', { kind: 'share', what: 'journal', text: 'Good to be back' }));
    expect(await c.finishLeaving('g1', 'ana')).toBe('back'); expect(await peek(`${S}/back`)).toBeDefined();
  });
  it('and not after I leave a second time and choose to let it stay', async () => {
    const c = await load(), chat = await import('../src/lib/chat'), first = Date.now() - 3_600_000;
    await seed(`${S}/before`, { from: 'ana', text: 'Mine', kind: 'share', what: 'insight', at: new Date(first - 1000), amens: [], prayed: [] });
    await assertSucceeds(put('ana', 'stays', { kind: 'share', what: 'journal', text: 'This may stay' })); await chat.leaveGroup('g1', 'ana');
    await c.finishLeaving('g1', 'ana', first); expect(await peek(`${S}/before`)).toBeUndefined(); expect(await peek(`${S}/stays`)).toBeDefined();
    const upTo = await c.finishLeaving('g1', 'ana', first); expect(upTo).toBe((await peek(`${S}/stays`))!.at.toMillis());
    await assertFails(put('ana', 'again', { kind: 'share', what: 'journal', text: 'From outside' }));
    await seed(`${S}/after`, { from: 'ana', text: 'Later still', kind: 'share', what: 'insight', at: new Date(Number(upTo) + 60_000), amens: [], prayed: [] });
    expect(await c.finishLeaving('g1', 'ana', Number(upTo))).toBeTypeOf('number'); expect(await peek(`${S}/stays`)).toBeUndefined(); // gone once I say so
    expect(await peek(`${S}/after`)).toBeDefined(); // but not what came after the question
  });
  it('shows a pause as it is set and lifted, and no signal is not "all clear" (SAFE-005)', async () => {
    const chat = await import('../src/lib/chat'), { db: mine } = await (await import('../src/lib/cloud')).cloud(), seen: string[] = [];
    await disableNetwork(mine);
    const off = await chat.watchSanction('ana', (x) => seen.push(x?.kind ?? 'none'), () => seen.push('no signal'));
    const last = (what: string) => vi.waitFor(() => expect(seen[seen.length - 1]).toBe(what), { timeout: 10000 });
    try { await last('no signal'); } finally { await enableNetwork(mine); }
    await last('none');
    await seed('sanctions/ana', { kind: 'ban', reason: 'x', by: 'max', at: new Date() }); await last('ban');
    await seed('sanctions/ana', { kind: 'lifted', reason: '', by: 'max', at: new Date() }); await last('lifted');
    off();
  });
  it('deleting an account clears a study picked up again on another phone, or stops (LEG-005)', async () => {
    const c = await load(), chat = await import('../src/lib/chat'), real = c.handBackLeft;
    // Another phone takes it back just before the leave, and the leave's own hand-back doesn't get through.
    const spy = vi.spyOn(c, 'handBackLeft').mockImplementation(async () => { await seed(`${G}/studies/t1`, { leader: 'ana', ref: 'Luke 19', length: '15', level: 2, step: 0, at: new Date() }); throw new Error('offline'); });
    try { await chat.deleteChat('ana'); } finally { spy.mockRestore(); }
    expect(spy).toBeDefined(); expect(c.handBackLeft).toBe(real);
    expect((await peek(`${G}/studies/t1`))?.leader).toBe('left'); expect(await peek('profiles/ana')).toBeUndefined();
  });
  it('the last look of an account deletion comes after the profile, and can be tried again (LEG-005)', async () => {
    const c = await load(), chat = await import('../src/lib/chat'), real = c.deleteTogether; let runs = 0;
    const spy = vi.spyOn(c, 'deleteTogether').mockImplementation(async (u) => { if (++runs === 2) throw new Error('offline'); return real(u); });
    try {
      await expect(chat.deleteChat('ana')).rejects.toThrow('offline');
      expect(await peek('profiles/ana')).toBeUndefined();
      const claim = { leader: 'ana', at: serverTimestamp() }; // my other phone, too late
      await assertFails(updateDoc(doc(db('ana'), `${G}/studies/t1`), claim)); await assertFails(chat.joinGroup({ id: 'g1' } as never, 'ana', { name: 'Ana' } as never));
      await seed(`${G}/studies/t1`, { leader: 'ana', ref: 'Luke 19', length: '15', level: 2, step: 0, at: new Date() }); // claimed just before
      await chat.deleteChat('ana');
    } finally { spy.mockRestore(); }
    expect((await peek(`${G}/studies/t1`))?.leader).toBe('left');
  });
  it('no signal is not "never used chat": deleting stops before anything goes, and works for someone who never did (LEG-005)', async () => {
    const chat = await import('../src/lib/chat'), { db: mine } = await (await import('../src/lib/cloud')).cloud();
    await seed(`${G}/messages/m1`, { from: 'ana', text: 'hi', at: new Date() });
    await disableNetwork(mine);
    try { await expect(chat.deleteChat('ana')).rejects.toThrow(/offline|server/i); } finally { await enableNetwork(mine); }
    expect(await peek('profiles/ana')).toBeDefined(); expect(await peek(`${G}/messages/m1`)).toBeDefined(); expect(await peek(`${S}/s1`)).toBeDefined();
    as = 'zoe'; await chat.deleteChat('zoe'); expect(await peek('profileGone/zoe')).toBeUndefined();
  });
  it('someone taking my study over at that moment does not stop the clean-up', async () => {
    const c = await load(), f = await import('firebase/firestore'), { db: mine } = await (await import('../src/lib/cloud')).cloud();
    // Writes, in order: the empty first one, then my hand-back. Ben's takeover lands between reading my list and that hand-back.
    const proto = Object.getPrototypeOf(f.writeBatch(mine)), real = proto.commit; let n = 0;
    await seed(`${S}/s1`, { from: 'ben', text: 'not mine', kind: 'share', what: 'insight', at: new Date() });
    const spy = vi.spyOn(proto, 'commit').mockImplementation(async function (this: unknown) { if (++n === 2) await seed(`${G}/studies/t1`, { leader: 'ben', ref: 'Luke 19', length: '15', level: 2, step: 0, at: new Date() }); return real.call(this); });
    try { await c.deleteTogether('ana'); } finally { spy.mockRestore(); }
    expect(n).toBe(3); // refused twice, as "left" and as ended, and that is fine
    expect((await peek(`${G}/studies/t1`))?.leader).toBe('ben');
  });
  it('reaches studies older than the first page', async () => {
    const c = await load();
    await seed(`${G}/studies/t1`, { leader: '', ref: 'Luke 19', length: '15', level: 2, step: 0, at: new Date(Date.now() - 9 * hour) });
    for (let i = 0; i < c.STUDY_PAGE; i++) await seed(`${G}/studies/later${i}`, { leader: '', ref: 'Mark 1', length: '15', level: 2, step: 0, at: new Date(Date.now() - hour + i) });
    const list = async (size: number, max?: number) => {
      let ids: string[] = [];
      const off = await c.watchStudies('g1', (x) => { ids = x.map((y) => y.id); }, () => { ids = ['refused']; }, max);
      try { await vi.waitFor(() => expect(ids).toHaveLength(size), { timeout: 8000 }); } finally { off(); }
      return ids;
    };
    expect(await list(c.STUDY_PAGE)).not.toContain('t1');
    expect(await list(c.STUDY_PAGE + 1, c.STUDY_PAGE * 2)).toContain('t1');
  });
  it('never says "all gone" from what the phone has saved', async () => {
    const c = await load(), { db: mine } = await (await import('../src/lib/cloud')).cloud();
    await getDocs(collection(mine, S)); // now the phone has a copy
    await disableNetwork(mine);
    try { await expect(c.takeAllBack('g1', 'ana')).rejects.toThrow(); } finally { await enableNetwork(mine); }
    expect(await peek(`${S}/s1`)).toBeDefined();
  });
  it('tells no signal from a group that is gone, once the signal is back', async () => {
    const chat = await import('../src/lib/chat'), { db: mine } = await (await import('../src/lib/cloud')).cloud(), seen: string[] = [];
    await disableNetwork(mine);
    const off = await chat.watchGroup('nope', (x) => seen.push(x ? 'there' : 'gone'), () => seen.push('no signal'));
    try { await vi.waitFor(() => expect(seen).toEqual(['no signal'])); } finally { await enableNetwork(mine); }
    await vi.waitFor(() => expect(seen[seen.length - 1]).toBe('gone'), { timeout: 10000 });
    off();
  });
  it('reaches shares older than the first page', async () => {
    const c = await load();
    for (let i = 0; i < c.FEED_PAGE; i++) await seed(`${S}/later${i}`, { from: 'ben', text: 'later', kind: 'share', what: 'insight', at: new Date(Date.now() + 1000 + i) });
    // A listener may hand over what the phone already has first, then the full list. Wait for the full one.
    const list = async (size: number, max?: number) => {
      let ids: string[] = [];
      const off = await c.watchFeed('g1', (x) => { ids = x.map((y) => y.id); }, () => { ids = ['refused']; }, max);
      try { await vi.waitFor(() => expect(ids).toHaveLength(size), { timeout: 8000 }); } finally { off(); }
      return ids;
    };
    expect(await list(c.FEED_PAGE)).not.toContain('s1');
    expect(await list(c.FEED_PAGE + 1, c.FEED_PAGE * 2)).toContain('s1');
  });
  it('sees people join while it is open, and says when the group is gone', async () => {
    const chat = await import('../src/lib/chat'), seen: (string[] | null)[] = [];
    const off = await chat.watchGroup('g1', (x) => seen.push(x && x.memberIds), () => seen.push(['failed']));
    await vi.waitFor(() => expect(seen[seen.length - 1]).toEqual(['ana', 'ben', 'tia']));
    await env.withSecurityRulesDisabled(async (x) => { await updateDoc(doc(x.firestore(), G), { memberIds: arrayUnion('cal') }); });
    await vi.waitFor(() => expect(seen[seen.length - 1]).toContain('cal'));
    await env.withSecurityRulesDisabled(async (x) => { await deleteDoc(doc(x.firestore(), G)); });
    await vi.waitFor(() => expect(seen[seen.length - 1]).toBeNull());
    off();
  });
  it('still hands back a study under the rules from before "left" was allowed', async () => {
    const old = readFileSync('firestore.rules', 'utf8').replace("s().leader in ['', 'left']", "s().leader == ''");
    expect(old).not.toContain("'left']");
    const now = env;
    env = await initializeTestEnvironment({ projectId: 'demo-verse-end', firestore: { rules: old, host: '127.0.0.1', port: 8085 } });
    try {
      await seed('profiles/ana', { by: Y - 30, bm: 1, name: 'ana' });
      await seed(G, { kind: 'circle', name: 'C', church: '', owner: 'ana', memberIds: ['ana', 'ben'], names: { ana: 'Ana', ben: 'Ben' }, at: new Date() });
      await seed(`${G}/studies/t1`, { leader: 'ana', ref: 'Luke 19', length: '15', level: 2, step: 0, at: new Date() });
      await (await import('../src/lib/chat')).leaveGroup('g1', 'ana');
      expect((await peek(`${G}/studies/t1`))?.leader).toBe(''); expect((await peek(G))?.memberIds).toEqual(['ben']);
    } finally { await env.clearFirestore(); await env.cleanup(); env = now; }
  });
  it('exports my words, and only a pointer to other people\'s', async () => {
    const c = await load();
    await seed(`${S}/b1`, { from: 'ben', text: 'private to Ben', kind: 'share', what: 'journal', at: new Date(), amens: ['ana'] });
    const out = await c.exportTogether('ana');
    expect(out.shared).toMatchObject([{ group: 'g1', text: 'Joseph wept' }]); expect(out.amens).toEqual([`${S}/b1`]);
    expect(JSON.stringify(out)).not.toContain('private to Ben');
    expect((await (await import('../src/lib/chat')).exportChat('ana')).together).toEqual(out);
  });
  it('deleting an account leaves nothing of mine, even in groups I left or that are gone (LEG-005)', async () => {
    const c = await load();
    await c.sitDown('g1', 'ana', 25);
    await seed(`${S}/c1`, { from: 'ben', text: 'hi', kind: 'comment', on: 's1', at: new Date() });
    await seed(`${S}/b1`, { from: 'ben', text: 'Ben', kind: 'share', what: 'insight', at: new Date(), amens: ['ben', 'ana'], prayed: ['ana'] });
    await seed('groups/g2', { kind: 'circle', name: 'Left', church: '', owner: 'ben', memberIds: ['ben'], names: { ben: 'Ben' }, at: new Date() });
    await seed('groups/g2/shared/old', { from: 'ana', text: 'old', kind: 'share', what: 'insight', at: new Date() });
    await seed('groups/g2/shared/b2', { from: 'ben', text: 'Ben', kind: 'share', what: 'insight', at: new Date(), prayed: ['ana'], hidden: true });
    await seed('groups/g2/studies/t2', { leader: 'ana', ref: 'Luke 19', length: '15', level: 2, step: 0, at: new Date() });
    await seed('groups/gone/shared/x', { from: 'ana', text: 'orphan', kind: 'question', on: 'z', at: new Date() });
    await seed(`${S}/own`, { from: 'ana', text: 'me again', kind: 'comment', on: 's1', at: new Date() }); // my comment on my own share
    await seed('groups/g3', { kind: 'partner', name: 'Alone', church: '', owner: 'ana', memberIds: ['ana'], names: { ana: 'Ana' }, at: new Date() });
    await c.sitDown('g3', 'ana', 25); // a chair in a group that goes with me
    await seed('sanctions/ana', { kind: 'ban', reason: 'x', by: 'max', at: new Date() });
    await (await import('../src/lib/chat')).deleteChat('ana');
    let left = '';
    await env.withSecurityRulesDisabled(async (x) => { for (const n of ['shared', 'studies', 'quiet', 'groups']) for (const d of (await getDocs(collectionGroup(x.firestore(), n))).docs) left += `${d.ref.path} ${JSON.stringify(d.data())}\n`; });
    left = left.replaceAll('"owner":"ana",', ''); // the group's own record of who started it, older than this feature
    expect(left).not.toMatch(/"ana"|quiet\/ana/); expect(left).toContain('"Ben"');
    expect(await peek('profiles/ana')).toBeUndefined();
  });
  it('a closed group takes everything in Study together with it, unless a report is open', async () => {
    const fill = async () => {
      await seed(G, { kind: 'circle', name: 'C', church: '', owner: 'cal', memberIds: ['ana'], names: { ana: 'Ana' }, at: new Date() }); // the others have left
      await seed(`${S}/b1`, { from: 'ben', text: 'from Ben', kind: 'share', what: 'journal', at: new Date() });
      await seed(`${S}/c1`, { from: 'ben', text: 'x', kind: 'comment', on: 'gone', at: new Date() });
      await seed(`${G}/goals/Mark`, { book: 'Mark', total: 16, read: [1], at: new Date() });
      await seed(`${G}/studies/t2`, { leader: 'ben', ref: 'Luke 19', length: '15', level: 2, step: 0, at: new Date() });
      await seed(`${G}/quiet/ben`, { at: new Date(), until: Timestamp.fromMillis(Date.now() + hour) });
    };
    const left = async () => { const out: string[] = []; await env.withSecurityRulesDisabled(async (x) => { for (const n of ['shared', 'studies', 'goals', 'quiet']) for (const d of (await getDocs(collection(x.firestore(), `${G}/${n}`))).docs) out.push(`${n}/${d.id}`); }); return out; };
    const chat = await import('../src/lib/chat');
    await fill();
    for (const p of [`${S}/b1`, `${G}/studies/t2`, `${G}/quiet/ben`]) await assertFails(deleteDoc(doc(db('ana'), p))); // alone, but not closing it
    await chat.leaveGroup('g1', 'ana');
    expect(await left()).toEqual([]); expect(await peek('groupGone/g1')).toEqual({});
    await assertFails(setDoc(doc(db('ben'), G), { kind: 'circle', name: 'C', church: '', owner: 'ben', memberIds: ['ben'], names: { ben: 'ben' }, at: serverTimestamp() }));

    await env.clearFirestore();
    for (const u of ['ana', 'ben', 'max']) await seed(`profiles/${u}`, { by: Y - 30, bm: 1, name: u });
    await seed('admins/max', { role: 'moderator', name: 'Max' });
    await fill(); await seed('cases/g1', { at: new Date(), open: true });
    await chat.leaveGroup('g1', 'ana');
    expect(await left()).toEqual(['shared/b1', 'shared/c1']);
    await assertFails(getDocs(collection(db('ana'), S)));
    as = 'max'; const m = await import('../src/lib/moderation');
    expect((await m.context('g1', 'shared')).map((x) => x.text)).toContain('from Ben');
    await assertFails(deleteDoc(doc(db('max'), `${S}/b1`))); // staff never clear evidence
    await m.closeCase('max', 'g1'); await assertFails(getDocs(collection(db('max'), S))); expect(await left()).toEqual(['shared/b1', 'shared/c1']);
  });
  it('nothing new goes into a group that is closing', async () => {
    await seed(G, { kind: 'circle', name: 'C', church: '', owner: 'ana', memberIds: ['ana'], names: { ana: 'Ana' }, at: new Date(), closing: true });
    await assertFails(put('ana', 'n1', share));
    await assertFails(setDoc(doc(db('ana'), `${G}/goals/Mark`), { book: 'Mark', total: 16, read: [], at: serverTimestamp() }));
    await assertFails(setDoc(doc(db('ana'), `${G}/quiet/ana`), { at: serverTimestamp(), until: Timestamp.fromMillis(Date.now() + 6e5) }));
  });
  it('nobody can search for someone else\'s things', async () => {
    await assertFails(getDocs(query(collectionGroup(db('ben'), 'shared'), where('from', '==', 'ana'))));
    await assertFails(getDocs(query(collectionGroup(db('ben'), 'shared'), where('amens', 'array-contains', 'ana'))));
    await assertFails(getDocs(query(collectionGroup(db('ben'), 'studies'), where('leader', '==', 'ana'))));
  });
  it('before the rules are deployed, leaving and deleting still work', async () => {
    const old = readFileSync('firestore.rules', 'utf8').replace(/match \/(shared|studies|goals|quiet)\/\{/g, 'match /not_yet_$1/{').replace(/\/\{path=\*\*\}\/(shared|studies)\//g, '/{path=**}/not_yet_$1/');
    const now = env;
    env = await initializeTestEnvironment({ projectId: 'demo-verse-old', firestore: { rules: old, host: '127.0.0.1', port: 8085 } });
    try {
      for (const u of ['ana', 'ben']) await seed(`profiles/${u}`, { by: Y - 30, bm: 1, name: u });
      await seed(G, { kind: 'circle', name: 'C', church: '', owner: 'ana', memberIds: ['ana', 'ben'], names: { ana: 'Ana', ben: 'Ben' }, at: new Date() });
      const chat = await import('../src/lib/chat');
      as = 'ben'; await chat.leaveGroup('g1', 'ben'); expect((await peek(G))?.memberIds).toEqual(['ana']);
      as = 'ana'; await chat.deleteChat('ana'); expect(await peek('profiles/ana')).toBeUndefined();
    } finally { await env.clearFirestore(); await env.cleanup(); env = now; }
  });
});
