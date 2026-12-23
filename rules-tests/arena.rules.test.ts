import { readFileSync } from 'node:fs';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { assertFails, assertSucceeds, initializeTestEnvironment, type RulesTestEnvironment } from '@firebase/rules-unit-testing';
import { collection, deleteDoc, doc, getDoc, getDocs, serverTimestamp, setDoc, updateDoc, writeBatch, type DocumentData, type Firestore } from 'firebase/firestore';

// The arena (GAM-001, GAM-008, STU-105) against the real rules engine: the app's own client code for the honest paths,
// hand-written writes for the cheating ones.
let env: RulesTestEnvironment, who = 'ana';
const db = (uid: string) => env.authenticatedContext(uid).firestore() as unknown as Firestore;
const clients = new Map<string, Firestore>();
vi.mock('../src/lib/cloud', () => ({ cloud: async () => { if (!clients.has(who)) clients.set(who, db(who)); return { db: clients.get(who) }; } }));
const A = await import('../src/lib/arena/cloud');
const { dayNo, weekId } = await import('../src/lib/arena/season');
const as = <T,>(uid: string, f: () => Promise<T>) => { who = uid; return f(); };
const Y = new Date().getFullYear();
const seed = (path: string, data: object) => env.withSecurityRulesDisabled(async (c) => { await setDoc(doc(c.firestore(), path), data); });
const patch = (path: string, data: object) => env.withSecurityRulesDisabled(async (c) => { await updateDoc(doc(c.firestore(), path), data); });
const read = async (path: string) => { let out: DocumentData | undefined; await env.withSecurityRulesDisabled(async (c) => { out = (await getDoc(doc(c.firestore(), path))).data(); }); return out; };
const h = { a: 1, b: 2, n: 33 };
const join = (uid: string, cc = 'ZA') => as(uid, () => A.createCard(uid, cc, h, true, true));
/** Nobody writes a country's points, a study total or a stranger's row directly, whatever else they have just done. */
const noForging = async (uid: string) => {
  const D = db(uid); await seed('seasons/all/rows/stranger', { h, cc: 'ZA', pts: { all: 1 } });
  await assertFails(setDoc(doc(D, 'seasons/all/lands/ZA'), { pts: { all: 99, quiz: 99 }, n: 1 }));
  await assertFails(setDoc(doc(D, `seasons/${weekId()}/study/ZA`), { min: 99, n: 1 }));
  await assertFails(deleteDoc(doc(D, 'seasons/all/rows/stranger')));
};
const ago = (hrs: number) => new Date(Date.now() - hrs * 36e5);

beforeAll(async () => { env = await initializeTestEnvironment({ projectId: 'demo-arena', firestore: { rules: readFileSync('firestore.rules', 'utf8'), host: '127.0.0.1', port: 8085 } }); });
afterAll(async () => { await env?.cleanup(); });
beforeEach(async () => {
  await env.clearFirestore();
  for (const u of ['ana', 'ben', 'cat']) await seed(`profiles/${u}`, { by: Y - 30, bm: 1, name: u });
  await seed('members/tia', { by: Y - 15, bm: 1, name: 'Tia' });
});
/** A full duel between two people through the app's own code. */
async function duel(sa: number, sb: number) {
  const a = await join('ana'), b = await join('ben', 'KE');
  const d1 = await as('ana', () => A.findDuel('ana', a, 'quiz'));
  await as('ana', () => A.sendSheet(a, d1, '0123012301', sa));
  const d2 = await as('ben', () => A.findDuel('ben', b, 'quiz'));
  await as('ben', () => A.sendSheet(b, d2, '1111111111', sb));
  return { a, b, d1, d2 };
}

describe('player cards', () => {
  it('open to 13 and up, once each, with a name from the lists', async () => {
    await assertSucceeds(join('ana')); await assertSucceeds(join('tia'));
    await assertFails(join('nobody'));
    await assertFails(join('ana')); // a second id for the same person
    const card = { pid: 'b'.repeat(20), a: 1, b: 2, n: 33, cc: 'ZA', board: true, study: true, at: serverTimestamp() };
    const B = db('ben'); const make = (over: object) => { const b = writeBatch(B); b.set(doc(B, 'arena/ben'), { ...card, ...over }); b.set(doc(B, 'arenaIds/' + ((over as { pid?: string }).pid ?? card.pid)), {}); return b.commit(); };
    await assertFails(make({ a: 20 })); await assertFails(make({ name: 'Ben' })); await assertFails(make({ cc: 'Kenya' }));
    const taken = (await read('arena/ana'))!.pid;
    await assertFails(make({ pid: taken })); // nobody can take over another player's id
  });
  it('are private, and the public board never holds an account id', async () => {
    const { a } = await duel(9, 4);
    await assertFails(getDoc(doc(db('ben'), 'arena/ana')));
    await assertFails(getDoc(doc(db('ben'), `arenaIds/${a.pid}`)));
    await as('ana', async () => A.settle('ana', a, (await A.myDuels(a))[0]));
    expect(JSON.stringify(await read(`seasons/all/rows/${a.pid}`))).not.toContain('ana');
  });
});
describe('duels', () => {
  it('pair two strangers and pay 5, 3 or 1 by the scores on record', async () => {
    const { a, b, d1, d2 } = await duel(12, 7);
    expect(d2.id).toBe(d1.id); expect(d2.seed).toBe(d1.seed);
    const ra = await as('ana', async () => A.settle('ana', a, (await A.myDuels(a))[0]));
    const rb = await as('ben', async () => A.settle('ben', b, (await A.myDuels(b))[0]));
    expect(ra).toMatchObject({ kind: 'win', mine: 12, theirs: 7, pts: 5, counted: 'counted' });
    expect(rb).toMatchObject({ kind: 'loss', pts: 1, counted: 'counted' });
    for (const s of ['all', weekId()]) {
      expect((await read(`seasons/${s}/rows/${a.pid}`))!.pts).toEqual({ all: 5, quiz: 5 });
      expect(await read(`seasons/${s}/lands/ZA`)).toEqual({ pts: { all: 5, quiz: 5 }, n: 1 });
      expect(await read(`seasons/${s}/lands/KE`)).toEqual({ pts: { all: 1, quiz: 1 }, n: 1 });
    }
    // Collecting twice changes nothing.
    expect((await as('ana', async () => A.settle('ana', a, (await A.myDuels(a))[0])))!.counted).toBe('had');
    expect((await read(`seasons/all/rows/${a.pid}`))!.pts.all).toBe(5);
    expect((await as('ana', () => A.topPlayers('all', 'quiz'))).map((r) => r.pts.quiz)).toEqual([5, 1]);
    expect((await as('ben', () => A.myRow('all', b.pid, 'all')))!.place).toBe(2);
    await noForging('ana');
  });
  it('a third person opens a new duel, and nobody plays themselves', async () => {
    const a = await join('ana');
    const d = await as('ana', () => A.findDuel('ana', a, 'quiz'));
    expect((await as('ana', () => A.findDuel('ana', a, 'quiz'))).id).toBe(d.id);
    await as('ben', async () => A.findDuel('ben', await join('ben'), 'quiz'));
    expect((await as('cat', async () => A.findDuel('cat', await join('cat'), 'quiz'))).id).not.toBe(d.id);
    const mine = await read(`duels/${d.id}`), D = db('cat'); await assertFails(updateDoc(doc(D, `duels/${d.id}`), { p: [...mine!.p, 'x'.repeat(20)] }));
  });
  it("keep a rival's answers closed until yours are in, and take each sheet once", async () => {
    const a = await join('ana'), b = await join('ben');
    const d = await as('ana', () => A.findDuel('ana', a, 'quiz')); await as('ana', () => A.sendSheet(a, d, '0'.repeat(10), 9));
    await as('ben', () => A.findDuel('ben', b, 'quiz'));
    await assertFails(as('ben', () => A.getSheet(d.id, a.pid)));
    await as('ben', () => A.sendSheet(b, d, '1'.repeat(10), 3));
    expect((await as('ben', () => A.getSheet(d.id, a.pid)))!.score).toBe(9);
    await assertFails(as('ben', () => A.sendSheet(b, d, '2'.repeat(10), 19)));
    await assertFails(updateDoc(doc(db('ben'), `duels/${d.id}/sheets/${b.pid}`), { score: 19 }));
  });
  it('refuse impossible scores and claims the scores do not support', async () => {
    const a = await join('ana'); const d = await as('ana', () => A.findDuel('ana', a, 'quiz'));
    await assertFails(as('ana', () => A.sendSheet(a, d, '0'.repeat(10), 20)));
    await env.clearFirestore(); for (const u of ['ana', 'ben']) await seed(`profiles/${u}`, { by: Y - 30, bm: 1, name: u });
    const x = await duel(2, 9), D = db('ana'), wk = writeBatch(D);
    wk.set(doc(D, `arena/ana/days/${dayNo()}`), { c: 1, m: 1, s: 0, lm: x.d1.id, lc: x.d1.id });
    wk.set(doc(D, `duels/${x.d1.id}/claims/${x.a.pid}`), { pts: 5, at: serverTimestamp() });
    await assertFails(wk.commit());
  });
  it('give the win to whoever played when the other never does, but only after a day', async () => {
    const a = await join('ana'), b = await join('ben');
    const d = await as('ana', () => A.findDuel('ana', a, 'quiz')); await as('ana', () => A.sendSheet(a, d, '0'.repeat(10), 1));
    await as('ben', () => A.findDuel('ben', b, 'quiz'));
    const now = async () => (await as('ana', () => A.myDuels(a)))[0];
    expect(A.standing(await now(), a.pid)).toBe('their-turn');
    await assertFails(as('ana', async () => A.settle('ana', a, { ...(await now()), joined: 1 }))); // a wrong clock earns nothing
    await patch(`duels/${d.id}`, { joined: ago(25) });
    await assertFails(as('ben', () => A.sendSheet(b, d, '1'.repeat(10), 9)));
    expect(await as('ana', async () => A.settle('ana', a, await now()))).toMatchObject({ kind: 'win', theirs: null, pts: 5, counted: 'counted' });
  });
  it('are closed to suspended players', async () => {
    const a = await join('ana'); await seed('sanctions/ana', { kind: 'ban', reason: 'x' });
    await assertFails(as('ana', () => A.findDuel('ana', a, 'quiz')));
  });
});
describe('duels and hidden countries (DISC-001)', () => {
  it('never hold a country, and refuse one', async () => {
    const { a, d1 } = await duel(3, 4);
    expect(JSON.stringify((await read(`duels/${d1.id}`))!.h)).not.toMatch(/cc|ZA|KE/);
    const D = db('ana'), b = writeBatch(D);
    b.set(doc(D, `arena/ana/days/${dayNo()}`), { c: 0, m: 2, s: 0, lm: 'w'.repeat(20) });
    b.set(doc(D, `duels/${'w'.repeat(20)}`), { game: 'quiz', v: d1.v, seed: 1, p: [a.pid], h: [{ ...h, cc: 'ZA' }], done: [], open: true, at: serverTimestamp() });
    await assertFails(b.commit());
  });
});
describe('head counts', () => {
  it('leaving the board and coming back is still one player', async () => {
    let a = await join('ana'); await as('ana', () => A.postSolo('ana', a, 'versle'));
    for (let i = 0; i < 2; i++) {
      a = await as('ana', () => A.saveCard('ana', a, { board: false })); a = await as('ana', () => A.saveCard('ana', a, { board: true }));
      expect(await as('ana', () => A.postSolo('ana', a, 'versle'))).toBe(true);
    }
    for (const s of ['all', weekId()]) { expect((await read(`seasons/${s}/lands/ZA`))!.n).toBe(1); await assertFails(deleteDoc(doc(db('ana'), `arena/ana/counted/${s}-ZA`))); }
  });
  it('deleting the card and joining again is still one player, on the board and in study', async () => {
    let a = await join('ana'); await as('ana', () => A.postSolo('ana', a, 'versle')); await as('ana', () => A.postStudy('ana', a, 25));
    await as('ana', () => A.deleteArena('ana')); a = await join('ana');
    await as('ana', () => A.postSolo('ana', a, 'versle')); await as('ana', () => A.postStudy('ana', a, 25));
    expect((await read('seasons/all/lands/ZA'))!.n).toBe(1); expect((await read(`seasons/${weekId()}/study/ZA`))!.n).toBe(1);
    await assertFails(deleteDoc(doc(db('ana'), `arena/ana/weeks/${weekId()}-ZA`)));
  });
  it('a finished week can be tidied away', async () => {
    await join('ana'); await seed('arena/ana/weeks/w1-ZA', {}); await seed('arena/ana/counted/w1-ZA', {});
    await assertSucceeds(deleteDoc(doc(db('ana'), 'arena/ana/weeks/w1-ZA'))); await assertSucceeds(deleteDoc(doc(db('ana'), 'arena/ana/counted/w1-ZA')));
    await assertFails(setDoc(doc(db('ana'), 'arena/ana/weeks/w1-ZA'), {})); await assertFails(setDoc(doc(db('ana'), `arena/ana/counted/${weekId()}-KE`), {}));
  });
  it('a full win with a country stays inside the access limit, for a 13 to 17 year old too', async () => {
    const t = await join('tia'), b = await join('ben', 'KE');
    const d = await as('tia', () => A.findDuel('tia', t, 'quiz')); await as('tia', () => A.sendSheet(t, d, '0'.repeat(10), 9));
    await as('ben', () => A.findDuel('ben', b, 'quiz')); await as('ben', () => A.sendSheet(b, d, '1'.repeat(10), 3));
    expect(await as('tia', async () => A.settle('tia', t, (await A.myDuels(t))[0]))).toMatchObject({ kind: 'win', counted: 'counted' });
    await noForging('tia');
  });
});
describe('boards', () => {
  it('count any finished game as one point, ten a day', async () => {
    const a = await join('ana');
    for (let i = 0; i < 10; i++) expect(await as('ana', () => A.postSolo('ana', a, 'holy-moly'))).toBe(true);
    expect(await as('ana', () => A.postSolo('ana', a, 'versle'))).toBe(false);
    expect((await read(`seasons/all/rows/${a.pid}`))!.pts).toEqual({ all: 10, holy_moly: 10 });
    expect((await read('seasons/all/lands/ZA'))!).toEqual({ pts: { all: 10, holy_moly: 10 }, n: 1 });
    await assertFails(setDoc(doc(db('ana'), `arena/ana/days/${dayNo()}`), { c: 11, m: 0, s: 0 }));
    await assertFails(setDoc(doc(db('ana'), `arena/ana/days/${dayNo()}`), { c: 0, m: 0, s: 0 }));
    await assertFails(deleteDoc(doc(db('ana'), `arena/ana/days/${dayNo()}`)));
    await assertFails(as('ana', () => A.postSolo('ana', a, 'poker')).then((x) => { if (!x) throw Object.assign(new Error('capped'), { code: 'permission-denied' }); }));
  });
  it('refuse made-up points on a row or a country', async () => {
    const a = await join('ana'), D = db('ana');
    const cheat = (row: object, land?: object) => { const b = writeBatch(D); b.set(doc(D, `arena/ana/days/${dayNo()}`), { c: 1, m: 0, s: 0, lc: 'solo-versle' });
      b.set(doc(D, 'arena/ana/counted/all-ZA'), {});
      b.set(doc(D, `seasons/all/rows/${a.pid}`), { h: { ...h, cc: 'ZA' }, cc: 'ZA', g: 'versle', src: '', at: serverTimestamp(), pts: { all: 1, versle: 1 }, ...row }); if (land) b.set(doc(D, 'seasons/all/lands/ZA'), land); return b.commit(); };
    await assertFails(cheat({ pts: { all: 999, versle: 999 } }));
    await assertFails(cheat({ g: 'poker', pts: { all: 1, poker: 1 } }));
    await assertFails(cheat({ h: { a: 5, b: 5, n: 55, cc: 'US' } }));
    await assertFails(cheat({}, { pts: { all: 500, versle: 500 }, n: 1 }));
    await assertFails(cheat({}, { pts: { all: 1, versle: 1 }, n: 900 }));
    await assertFails(setDoc(doc(D, 'seasons/all/lands/ZA'), { pts: { all: 1, versle: 1 }, n: 1 })); // a country alone, with no result behind it
    await assertSucceeds(cheat({}, { pts: { all: 1, versle: 1 }, n: 1 }));
  });
  it('opting out removes the rows and sends nothing more', async () => {
    let a = await join('ana'); await as('ana', () => A.postSolo('ana', a, 'versle'));
    a = await as('ana', () => A.saveCard('ana', a, { board: false }));
    expect(await read(`seasons/all/rows/${a.pid}`)).toBeUndefined(); expect(await read(`seasons/${weekId()}/rows/${a.pid}`)).toBeUndefined();
    expect(await as('ana', () => A.postSolo('ana', a, 'versle'))).toBe(false);
    await assertFails(as('ana', () => A.postSolo('ana', { ...a, board: true }, 'versle')));
  });
  it('a new name or a hidden country reaches old rows, and never touches the points', async () => {
    let a = await join('ana'); await as('ana', () => A.postSolo('ana', a, 'versle'));
    a = await as('ana', () => A.saveCard('ana', a, { a: 4, b: 4, n: 44, cc: '' }));
    expect(await read(`seasons/all/rows/${a.pid}`)).toMatchObject({ cc: '', h: { a: 4, b: 4, n: 44, cc: '' }, pts: { all: 1 } });
    await assertFails(updateDoc(doc(db('ana'), `seasons/all/rows/${a.pid}`), { pts: { all: 99, versle: 99 } }));
  });
  it('someone with no country scores without one', async () => {
    const a = await join('ana', ''); expect(await as('ana', () => A.postSolo('ana', a, 'versle'))).toBe(true);
    expect((await read(`seasons/all/rows/${a.pid}`))!.cc).toBe('');
    await noForging('ana');
  });
});
describe('study by country (STU-105)', () => {
  it('adds minutes to the country, counts each person once a week, and stops at four hours a day', async () => {
    const a = await join('ana'), b = await join('ben');
    for (const m of [25, 25]) await as('ana', () => A.postStudy('ana', a, m));
    await as('ben', () => A.postStudy('ben', b, 10));
    expect(await read(`seasons/${weekId()}/study/ZA`)).toEqual({ min: 60, n: 2 });
    for (let i = 0; i < 6; i++) await as('ana', () => A.postStudy('ana', a, 60));
    expect(await read(`seasons/${weekId()}/study/ZA`)).toEqual({ min: 250, n: 2 });
    await assertFails(updateDoc(doc(db('ana'), `seasons/${weekId()}/study/ZA`), { min: 9999 }));
    expect(await read(`seasons/all/rows/${a.pid}`)).toBeUndefined();
  });
  it("keeps a total closed until three people are in it, so it can't be one person's minutes", async () => {
    const a = await join('ana'), b = await join('ben'); await join('tia', 'KE');
    await as('ana', () => A.postStudy('ana', a, 25)); await as('ben', () => A.postStudy('ben', b, 25));
    const path = `seasons/${weekId()}/study/ZA`;
    await assertFails(getDoc(doc(db('tia'), path))); await assertFails(getDoc(doc(db('ana'), path))); // not even that country's own people
    await assertFails(getDocs(collection(db('tia'), `seasons/${weekId()}/study`)));
    const c = await join('cat'); await as('cat', () => A.postStudy('cat', c, 25));
    await assertSucceeds(getDoc(doc(db('tia'), path)));
    expect(await as('tia', () => A.studyLands(weekId()))).toEqual([{ cc: 'ZA', min: 75, n: 3 }]);
  });
});
describe('one result, one count', () => {
  const points = (g: string) => ({ h: { ...h, cc: 'ZA' }, cc: 'ZA', g, src: '', at: serverTimestamp(), pts: { all: 1, [g]: 1 } });
  it('one entry cannot open two duels', async () => {
    const a = await join('ana'), D = db('ana'), b = writeBatch(D);
    const d = { game: 'quiz', v: 1, seed: 1, p: [a.pid], h: [h], done: [], open: true, at: serverTimestamp() };
    b.set(doc(D, `arena/ana/days/${dayNo()}`), { c: 0, m: 1, s: 0, lm: 'A'.repeat(20) }); b.set(doc(D, `duels/${'A'.repeat(20)}`), d); b.set(doc(D, `duels/${'B'.repeat(20)}`), d);
    await assertFails(b.commit());
    const make = (id: string) => { const x = writeBatch(D); x.set(doc(D, `arena/ana/days/${dayNo()}`), { c: 0, m: 1, s: 0, lm: id }); x.set(doc(D, `duels/${id}`), d); return x.commit(); };
    await assertFails(make('solo-versle')); // it would pass for a solo result later, and be paid twice
    await assertFails(make('solo-verse_builder')); await assertSucceeds(make('A'.repeat(20)));
  });
  it('one result cannot pay for two games, or for a duel and a game', async () => {
    const { a, d1 } = await duel(12, 7), D = db('ana'), day = doc(D, `arena/ana/days/${dayNo()}`);
    await patch('arena/ana', { seasons: [weekId()] });
    const two = writeBatch(D); two.set(day, { c: 1, m: 1, s: 0, lm: d1.id, lc: 'solo-versle' });
    two.set(doc(D, `seasons/all/rows/${a.pid}`), points('versle')); two.set(doc(D, `seasons/${weekId()}/rows/${a.pid}`), points('tribes'));
    await assertFails(two.commit());
    const mix = writeBatch(D); mix.set(day, { c: 1, m: 1, s: 0, lm: d1.id, lc: d1.id });
    mix.set(doc(D, `duels/${d1.id}/claims/${a.pid}`), { pts: 5, at: serverTimestamp() }); mix.set(doc(D, `seasons/all/rows/${a.pid}`), points('versle'));
    await assertFails(mix.commit());
  });
});
describe('card changes that lost signal halfway', () => {
  it('leave a note on the card, and finishing later clears the rows', async () => {
    const a = await join('ana'); await as('ana', () => A.postSolo('ana', a, 'versle'));
    await updateDoc(doc(db('ana'), 'arena/ana'), { board: false, tidy: true }); // the phone died before the rows followed
    const c = (await as('ana', () => A.getCard('ana')))!; expect(c.tidy).toBe(true);
    await as('ana', () => A.tidyRows('ana'));
    expect(await read(`seasons/all/rows/${a.pid}`)).toBeUndefined(); expect((await read('arena/ana'))!.tidy).toBe(false);
    await noForging('ana');
  });
  it('and a hidden country is hidden later', async () => {
    const a = await join('ana'); await as('ana', () => A.postSolo('ana', a, 'versle'));
    await updateDoc(doc(db('ana'), 'arena/ana'), { cc: '', tidy: true });
    await as('ana', () => A.tidyRows('ana'));
    expect(await read(`seasons/all/rows/${a.pid}`)).toMatchObject({ cc: '', h: { cc: '' }, pts: { all: 1 } });
    await noForging('ana');
  });
});
describe('two phones, one card', () => {
  it('a rename that started before the board was left never ticks off the clean-up or relabels a row', async () => {
    const a = await join('ana'); await as('ana', () => A.postSolo('ana', a, 'versle'));
    const rename = as('ana', () => A.saveCard('ana', a, { a: 4, b: 4, n: 44 })), leave = as('ana', () => A.saveCard('ana', a, { board: false }));
    await Promise.allSettled([rename, leave]);
    const c = (await read('arena/ana'))!, rows = await Promise.all(['all', weekId()].map((s) => read(`seasons/${s}/rows/${a.pid}`)));
    expect(c.board).toBe(false); if (!c.tidy) expect(rows).toEqual([undefined, undefined]); // finished means gone
    await as('ana', () => A.tidyRows('ana')); expect(await read(`seasons/all/rows/${a.pid}`)).toBeUndefined();
    await noForging('ana');
  });
  it('a row cannot be relabelled once the board is off', async () => {
    const a = await join('ana'); await as('ana', () => A.postSolo('ana', a, 'versle'));
    await updateDoc(doc(db('ana'), 'arena/ana'), { board: false, tidy: true });
    await assertFails(updateDoc(doc(db('ana'), `seasons/all/rows/${a.pid}`), { h: { ...h, cc: 'ZA' }, cc: 'ZA' }));
  });
});
describe('changing country', () => {
  it('adds one to a country that already has players', async () => {
    const b = await join('ben', 'KE'); await as('ben', () => A.postSolo('ben', b, 'versle')); await as('ben', () => A.postStudy('ben', b, 25));
    let a = await join('ana'); await as('ana', () => A.postSolo('ana', a, 'versle')); await as('ana', () => A.postStudy('ana', a, 25));
    a = await as('ana', () => A.saveCard('ana', a, { cc: 'KE' })); await as('ana', () => A.postSolo('ana', a, 'versle')); await as('ana', () => A.postStudy('ana', a, 25));
    for (const s of ['all', weekId()]) expect((await read(`seasons/${s}/lands/KE`))!.n).toBe(2);
    expect(await read(`seasons/${weekId()}/study/KE`)).toEqual({ min: 50, n: 2 });
  });
  it('opens no small study total, by switching to it or by leaving and joining again', async () => {
    const b = await join('ben', 'KE'); await as('ben', () => A.postStudy('ben', b, 25));
    const path = `seasons/${weekId()}/study/KE`, a = await join('ana');
    await as('ana', () => A.saveCard('ana', a, { cc: 'KE' })); await assertFails(getDoc(doc(db('ana'), path)));
    await as('ana', () => A.deleteArena('ana')); await join('ana', 'KE'); await assertFails(getDoc(doc(db('ana'), path)));
  });
  it('counts the player once in each, and once again on coming back', async () => {
    let a = await join('ana');
    for (const cc of ['ZA', 'KE', 'ZA']) { a = await as('ana', () => A.saveCard('ana', a, { cc })); await as('ana', () => A.postSolo('ana', a, 'versle')); await as('ana', () => A.postStudy('ana', a, 25)); }
    for (const [cc, pts, min] of [['ZA', 2, 50], ['KE', 1, 25]] as const) {
      expect(await read(`seasons/all/lands/${cc}`)).toEqual({ pts: { all: pts, versle: pts }, n: 1 });
      expect(await read(`seasons/${weekId()}/study/${cc}`)).toEqual({ min, n: 1 });
    }
    await noForging('ana');
  });
});
describe('points still owed', () => {
  it('survive a long run of newer duels, and are ticked off once collected', async () => {
    const { a, d1 } = await duel(12, 7);
    await patch(`duels/${d1.id}`, { at: ago(20) });
    for (let i = 0; i < 13; i++) await seed(`duels/n${i}`, { game: 'quiz', v: 1, seed: i, p: [a.pid], h: [h], done: [], open: true, at: new Date() });
    const c = (await as('ana', () => A.getCard('ana')))!; expect(c.owed).toEqual([d1.id]);
    const d = (await as('ana', () => A.myDuels(c))).find((x) => x.id === d1.id)!;
    expect(await as('ana', () => A.settle('ana', c, d))).toMatchObject({ kind: 'win', counted: 'counted' });
    expect((await read('arena/ana'))!.owed).toEqual([]);
    await noForging('ana');
  });
});
describe('cleaning up without trusting the phone', () => {
  it('finds every week with a row, however wrong the clock is, and every old day', async () => {
    const a = await join('ana'); await as('ana', () => A.postSolo('ana', a, 'versle'));
    await seed('seasons/w5/rows/' + a.pid, { h: { ...h, cc: 'ZA' }, cc: 'ZA', pts: { all: 1 } }); await seed('arena/ana/days/99', { c: 1, m: 0, s: 0 });
    await patch('arena/ana', { seasons: ['w5', weekId()] });
    const real = Date.now; Date.now = () => real() - 40 * 864e5; // forty days slow
    try { await as('ana', () => A.deleteArena('ana')); } finally { Date.now = real; }
    for (const p of [`seasons/w5/rows/${a.pid}`, `seasons/${weekId()}/rows/${a.pid}`, `seasons/all/rows/${a.pid}`, 'arena/ana/days/99', 'arena/ana']) expect(await read(p), p).toBeUndefined();
  });
  it('a weekly row has to be on the list first', async () => {
    const a = await join('ana'), D = db('ana'), b = writeBatch(D);
    const row = { h: { ...h, cc: 'ZA' }, cc: 'ZA', g: 'versle', src: '', at: serverTimestamp(), pts: { all: 1, versle: 1 } };
    b.set(doc(D, `arena/ana/days/${dayNo()}`), { c: 1, m: 0, s: 0, lc: 'solo-versle' }); b.set(doc(D, `seasons/${weekId()}/rows/${a.pid}`), row);
    await assertFails(b.commit());
  });
});
describe('discreet mode on one phone (DISC-001)', () => {
  it('stops another phone putting the country back, until the person says so', async () => {
    const a = await join('ana'); const c = await as('ana', () => A.saveCard('ana', a, { cc: '', hide: true }));
    await assertFails(as('ana', () => A.saveCard('ana', a, { cc: 'KE' }))); expect((await read('arena/ana'))!.cc).toBe('');
    expect((await as('ana', () => A.saveCard('ana', c, { cc: 'KE', hide: false }))).cc).toBe('KE');
  });
});
describe('another round', () => {
  it('opens a new duel once mine is played, and uses the name as it is now', async () => {
    const a = await join('ana'), d = await as('ana', () => A.findDuel('ana', a, 'quiz')); await as('ana', () => A.sendSheet(a, d, '0'.repeat(10), 3));
    await as('ana', () => A.saveCard('ana', a, { a: 4, b: 4, n: 44 }));
    const next = await as('ana', () => A.findDuel('ana', a, 'quiz')); // still holding the old card
    expect(next.id).not.toBe(d.id); expect(next.h[0]).toEqual({ a: 4, b: 4, n: 44 });
    await assertFails(as('ana', () => A.sendSheet(a, d, '1'.repeat(10), 9)));
  });
});
describe('leaving (LEG-005)', () => {
  it('takes the card, the id and the rows', async () => {
    const a = await join('ana'); await as('ana', () => A.postSolo('ana', a, 'versle'));
    expect((await as('ana', () => A.exportArena('ana')))!.points).toEqual({ all: 1, versle: 1 });
    await as('ana', () => A.deleteArena('ana'));
    for (const p of ['arena/ana', `seasons/all/rows/${a.pid}`, `seasons/${weekId()}/rows/${a.pid}`]) expect(await read(p), p).toBeUndefined();
    await noForging('ana');
  });
  it('retires the player id, so nobody can inherit old duels and answers', async () => {
    const { a, d1 } = await duel(9, 4); await as('ana', () => A.deleteArena('ana'));
    const B = db('cat'), b = writeBatch(B);
    b.set(doc(B, 'arena/cat'), { pid: a.pid, a: 1, b: 2, n: 33, cc: 'ZA', board: true, study: true, at: serverTimestamp() }); b.set(doc(B, `arenaIds/${a.pid}`), {});
    await assertFails(b.commit()); await assertFails(deleteDoc(doc(db('ana'), `arenaIds/${a.pid}`)));
    expect(await read(`duels/${d1.id}/sheets/${a.pid}`)).toBeDefined();
  });
  it('stops points landing on the board before it takes the rows down', async () => {
    const a = await join('ana'); await as('ana', () => A.postSolo('ana', a, 'versle'));
    await updateDoc(doc(db('ana'), 'arena/ana'), { board: false, study: false, tidy: true }); // deletion's first step
    await assertFails(as('ana', () => A.postSolo('ana', a, 'versle'))); // another phone, still holding the old card
  });
});
