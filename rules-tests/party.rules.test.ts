import { readFileSync } from 'node:fs';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { assertFails, assertSucceeds, initializeTestEnvironment, type RulesTestEnvironment } from '@firebase/rules-unit-testing';
import { Timestamp, collection, deleteDoc, deleteField, doc, getDoc, getDocs, serverTimestamp, setDoc, updateDoc, writeBatch } from 'firebase/firestore';

// Watch and listen parties (MED-060, MED-061): the rules, then the app's own code run against them.
let env: RulesTestEnvironment;
let as = 'ana';
const conns = new Map<RulesTestEnvironment, Record<string, unknown>>();
vi.mock('../src/lib/cloud', () => ({ cloud: async () => {
  if (!conns.has(env)) conns.set(env, {});
  return { db: (conns.get(env)![as] ??= env.authenticatedContext(as).firestore()), auth: {} };
} }));
const app = await import('../src/lib/content/partyCloud');
const Y = new Date().getFullYear(), G = 'groups/g1', P = `${G}/party/now`;
const db = (uid: string) => env.authenticatedContext(uid).firestore();
const seed = (path: string, data: object) => env.withSecurityRulesDisabled(async (c) => { await setDoc(doc(c.firestore(), path), data); });
const peek = async () => { let d: Record<string, any> | undefined; await env.withSecurityRulesDisabled(async (c) => { d = (await getDoc(doc(c.firestore(), P))).data(); }); return d; };
const A = 'aaaaaaaaaaa', B = 'bbbbbbbbbbb', X = 'xxxxxxxxxxx', soon = () => Timestamp.fromMillis(Date.now() + 6e5);
const fresh = (uid: string, o: object = {}) => ({ host: uid, kind: 'listen', how: 'dj', track: { kind: 'video', id: X }, n: 0, playing: false, pos: 0, at: serverTimestamp(), until: serverTimestamp(), played: [], here: { [uid]: { at: serverTimestamp() } }, asks: {}, votes: {}, began: serverTimestamp(), ...o });
const on = (o: object = {}) => seed(P, { ...fresh('ana'), at: new Date(), began: new Date(), until: soon(), here: { ana: { at: new Date() }, ben: { at: new Date() } }, ...o });
const change = (uid: string, o: object) => updateDoc(doc(db(uid), P), o);
const place = (o: object = {}) => ({ playing: true, pos: 12.5, at: serverTimestamp(), until: soon(), ...o });

beforeAll(async () => { env = await initializeTestEnvironment({ projectId: 'demo-verse', firestore: { rules: readFileSync('firestore.rules', 'utf8'), host: '127.0.0.1', port: 8085 } }); });
afterAll(async () => { await env?.cleanup(); });
beforeEach(async () => {
  as = 'ana'; app.setAhead(0);
  await env.clearFirestore();
  for (const [u, by] of [['ana', Y - 30], ['ben', Y - 40], ['cal', Y - 45], ['tia', Y - 15]] as const) await seed(`profiles/${u}`, { by, bm: 1, name: u });
  await seed(G, { kind: 'circle', name: 'C', church: '', owner: 'ana', memberIds: ['ana', 'ben', 'tia'], names: { ana: 'Ana', ben: 'Ben', tia: 'Tia' }, at: new Date() });
});

describe('starting one', () => {
  it('is for members, 18 and up, who are not paused', async () => {
    await assertFails(setDoc(doc(db('cal'), P), fresh('cal')));
    await assertFails(setDoc(doc(db('tia'), P), fresh('tia')));
    await seed('sanctions/ben', { kind: 'ban', reason: 'x', by: 'max', at: new Date() });
    await assertFails(setDoc(doc(db('ben'), P), fresh('ben')));
    await assertSucceeds(setDoc(doc(db('ana'), P), fresh('ana')));
    await assertFails(getDoc(doc(db('cal'), P)));
    await assertFails(getDoc(doc(db('tia'), P)));
  });
  it('takes YouTube ids and nothing else: no words, no extra fields, no other people', async () => {
    const no = (o: object, id = P) => assertFails(setDoc(doc(db('ana'), id), fresh('ana', o)));
    await no({ title: 'Come to my house' });
    await no({ track: { kind: 'video', id: 'not an id!!' } });
    await no({ track: { kind: 'video', id: A, note: 'hi' } });
    await no({ track: { kind: 'playlist', id: A } });
    await no({ here: { ana: { at: serverTimestamp() }, ben: { at: serverTimestamp() } } });
    await no({ host: 'ben' });
    await no({ began: new Date(0) });
    await no({ until: Timestamp.fromMillis(Date.now() + 8 * 36e5) });
    await no({}, `${G}/party/second`);
  });
  it('can\'t push out a host who is still there', async () => {
    await on();
    await assertFails(setDoc(doc(db('ben'), P), fresh('ben')));
  });
});

describe('the host', () => {
  beforeEach(() => on());
  it('alone moves the player', async () => {
    await assertSucceeds(change('ana', place()));
    await assertFails(change('ben', place()));
    await assertFails(change('ana', place({ pos: -1 })));
    await assertFails(change('ana', place({ at: new Date() })));
  });
  it('puts on each number once', async () => {
    await assertFails(change('ana', { ...place(), track: { kind: 'video', id: A } }));
    await assertFails(change('ana', { ...place(), track: { kind: 'video', id: A }, n: 2 }));
    await assertSucceeds(change('ana', { ...place(), track: { kind: 'video', id: A }, n: 1, played: [X] }));
    await assertFails(change('ana', { ...place(), track: { kind: 'video', id: B }, n: 1 }));
  });
  it('can\'t hide words in what has played, or touch what others asked for', async () => {
    await assertSucceeds(change('ana', { played: [A, B] }));
    await assertFails(change('ana', { played: ['call me on this'] }));
    await assertFails(change('ana', { 'asks.ben': [A] }));
    await assertFails(change('ana', { 'here.ben': deleteField() }));
  });
});

describe('everyone else', () => {
  beforeEach(() => on());
  it('has a seat, five requests and a vote of their own', async () => {
    await assertSucceeds(change('ben', { 'here.ben': { at: serverTimestamp(), r: 'amen' } }));
    await assertFails(change('ben', { 'here.ben': { at: serverTimestamp(), r: 'something rude' } }));
    await assertFails(change('ben', { 'here.ana': { at: serverTimestamp() } }));
    await assertSucceeds(change('ben', { 'asks.ben': [A, B] }));
    await assertFails(change('ben', { 'asks.ben': [A, 'ring me 0825'] }));
    await assertFails(change('ben', { 'asks.ben': [1, 2, 3, 4, 5, 6].map((n) => `aaaaaaaaaa${n}`) }));
    await assertFails(change('ben', { 'asks.ana': [A] }));
    await assertSucceeds(change('ben', { 'votes.ben': A }));
    await assertFails(change('ben', { 'votes.ana': A }));
    await assertFails(change('ben', { how: 'vote' }));
    await assertFails(change('cal', { 'votes.cal': A }));
  });
  it('leaves a host who has just started fifteen minutes to say where they are', async () => {
    const take = { host: 'ben', 'here.ben': { at: serverTimestamp() }, ...place({ playing: false }) }, ago = (m: number) => { const t = new Date(Date.now() - m * 6e4); return { began: t, until: t }; };
    await on(ago(14)); await assertFails(change('ben', take));
    await on(ago(16)); await assertSucceeds(change('ben', take));
  });
  it('takes over only once the host has gone', async () => {
    const take = { host: 'ben', 'here.ben': { at: serverTimestamp() }, ...place({ playing: false }) };
    await assertFails(change('ben', take));
    await assertFails(deleteDoc(doc(db('ben'), P)));
    await on({ until: new Date(Date.now() - 1000) });
    await assertFails(change('ben', { ...take, host: 'tia' }));
    await assertFails(change('ben', { ...take, 'asks.ana': [A] }));
    await on({ until: new Date(Date.now() - 1000), here: { ana: { at: new Date() } } });
    await assertFails(change('ben', { host: 'ben', ...place({ playing: false }) })); // a host without a seat would count as gone at once
    await assertFails(change('ben', { ...take, 'here.ana': deleteField() }));
    await assertSucceeds(change('ben', take));
    await assertFails(change('ana', { ...take, host: 'ana', 'here.ana': { at: serverTimestamp() } }));
    await on({ here: { ben: { at: new Date() } } });
    await assertSucceeds(setDoc(doc(db('ben'), P), fresh('ben')));
    await on({ host: 'cal', here: { cal: { at: new Date() } } });
    await assertSucceeds(deleteDoc(doc(db('ben'), P)));
  });
  it('can\'t end it for the others once they have left the group or been paused, host or not', async () => {
    await on({ host: 'cal', here: { cal: { at: new Date() } } });
    await assertFails(deleteDoc(doc(db('cal'), P)));
    await on(); await seed('sanctions/ana', { kind: 'ban', reason: 'x', by: 'max', at: new Date() });
    await assertFails(deleteDoc(doc(db('ana'), P)));
    await on({ host: 'cal' });
    await assertFails(deleteDoc(doc(db('ana'), P)));
    await assertSucceeds(deleteDoc(doc(db('ben'), P)));
  });
  it('can always get up, even after leaving the group or being paused (LEG-005)', async () => {
    await on({ here: { ana: { at: new Date() }, cal: { at: new Date() } }, asks: { cal: [A] }, votes: { cal: A } });
    await seed('sanctions/cal', { kind: 'ban', reason: 'x', by: 'max', at: new Date() });
    await assertFails(change('cal', { 'here.cal': { at: serverTimestamp() } }));
    await assertSucceeds(change('cal', { 'here.cal': deleteField(), 'asks.cal': deleteField(), 'votes.cal': deleteField() }));
  });
});

it('a pinned moment is a chat message (MED-060)', async () => {
  const msg = (kind: string) => setDoc(doc(db('ben'), `${G}/messages/${kind}`), { from: 'ben', text: 'Pinned 12:34', at: serverTimestamp(), ref: `${A}@754`, kind });
  await assertSucceeds(msg('pin'));
  await assertFails(msg('other'));
  // What a message points to is no way round the number block, and a pin points to a video and nothing else.
  const points = (id: string, o: object) => setDoc(doc(db('ben'), `${G}/messages/${id}`), { from: 'ben', text: 'Look', at: serverTimestamp(), ...o });
  await assertFails(points('p1', { ref: 'ring 082 555 1234' }));
  await assertFails(points('p2', { ref: 'come to my house', kind: 'pin' })); await assertFails(points('p3', { kind: 'pin' }));
  await assertSucceeds(points('p4', { ref: 'Psalm 119:105-112' })); await assertSucceeds(points('p5', { ref: '12345678901@754', kind: 'pin' }));
  // Reported, it keeps the video and second it offered, which must be the real ones. An older app may leave them out.
  const file = (o: object = {}) => { const d = db('ana'), b = writeBatch(d);
    b.set(doc(collection(d, 'reports')), { by: 'ana', gid: 'g1', mid: 'pin', about: 'ben', text: 'Pinned 12:34', reason: 'Something sexual', at: serverTimestamp(), status: 'open', priority: 'urgent', ...o });
    b.set(doc(d, 'cases/g1'), { at: serverTimestamp(), open: true }); return b.commit(); };
  await assertFails(file({ ref: `${B}@754` }));
  await assertSucceeds(file());
  await assertSucceeds(file({ ref: `${A}@754` }));
  // Only a real pin can be called one, so staff are never shown an ordinary message as a video.
  await assertSucceeds(points('p6', { text: 'Pinned 12:34', ref: `${A}@754` }));
  await assertFails(file({ mid: 'p6', ref: `${A}@754`, kind: 'pin' })); await assertFails(file({ ref: `${A}@754`, kind: 'nudge' }));
  as = 'ana'; await (await import('../src/lib/chat')).report('ana', 'g1', { id: 'pin', from: 'ben', text: 'Pinned 12:34', ref: `${A}@754`, kind: 'pin' }, 'Something sexual');
  let refs: unknown[] = []; await env.withSecurityRulesDisabled(async (c) => { refs = (await getDocs(collection(c.firestore(), 'reports'))).docs.map((d) => d.data().ref); });
  expect(refs.filter((r) => r === `${A}@754`)).toHaveLength(2);
  let kinds: unknown[] = []; await env.withSecurityRulesDisabled(async (c) => { kinds = (await getDocs(collection(c.firestore(), 'reports'))).docs.map((d) => d.data().kind); });
  expect(kinds.filter((k) => k === 'pin')).toHaveLength(1);
  // Any other message keeps what it points to as well.
  await (await import('../src/lib/chat')).report('ana', 'g1', { id: 'p4', from: 'ben', text: 'Look', ref: 'Psalm 119:105-112' }, 'Hate speech');
  await env.withSecurityRulesDisabled(async (c) => { refs = (await getDocs(collection(c.firestore(), 'reports'))).docs.map((d) => d.data().ref); });
  expect(refs).toContain('Psalm 119:105-112');
});

describe('the app\'s own code', () => {
  it('runs a whole party between two people', async () => {
    const me = async <T,>(uid: string, go: () => Promise<T>) => { as = uid; return go(); };
    await me('ana', () => app.startParty('g1', 'ana', { kind: 'listen', how: 'vote', track: { kind: 'video', id: X } }));
    await me('ana', async () => app.comeIn('g1', 'ana', (await app.partiesIn(['g1'])).g1));
    await me('ben', async () => app.comeIn('g1', 'ben', (await app.partiesIn(['g1'])).g1));
    await me('ben', () => app.ask('g1', 'ben', A)); await me('ben', () => app.ask('g1', 'ben', B));
    await me('ana', () => app.vote('g1', 'ana', B));
    await me('ben', () => app.react('g1', 'ben', 'amen'));
    await me('ana', () => app.tell('g1', { n: 0 }, true, 3.2, 180));
    const p = (await me('ana', () => app.partiesIn(['g1', 'nope']))).g1;
    expect([p.playing, p.pos, p.asks.ben, p.votes.ana, p.here.ben.r]).toEqual([true, 3.2, [A, B], B, 'amen']);
    await me('ana', () => app.putOn('g1', p, { kind: 'video', id: B }));
    await expect(me('ana', () => app.putOn('g1', p, { kind: 'video', id: A }))).rejects.toThrow(); // the second tap
    expect((await peek())!.played).toEqual([X]);
    await me('ana', () => app.getUp('g1', 'ana'));
    await me('ben', () => app.takeOver('g1', 'ben', 40));
    const now = (await peek())!;
    expect([now.host, now.pos, now.playing, now.here.ana, now.votes.ana]).toEqual(['ben', 40, false, undefined, undefined]);
    await me('ben', () => app.endParty('g1', { began: p.began + 1 })); // one started since: not this one
    expect(await peek()).toBeDefined();
    await me('ben', () => app.endParty('g1', p));
    expect(await peek()).toBeUndefined();
    await me('ben', () => app.getUp('g1', 'ben')); // nothing there is fine
  });
  it('starts from a phone whose clock is twenty minutes out, either way', async () => {
    for (const out of [-12e5, 12e5]) {
      app.setAhead(out); await app.startParty('g1', 'ana', { kind: 'listen', how: 'dj', track: { kind: 'video', id: X } });
      const d = (await peek())!; expect(d.until.toMillis()).toBe(d.began.toMillis());
      await env.withSecurityRulesDisabled(async (c) => { await deleteDoc(doc(c.firestore(), P)); });
    }
  });
  it('what was meant for one party or song never lands on the next (MED-060)', async () => {
    const start = () => app.startParty('g1', 'ana', { kind: 'listen', how: 'vote', track: { kind: 'video', id: X } }), now = async () => (await app.partiesIn(['g1'])).g1;
    await start(); const first = await now();
    await app.tell('g1', first, true, 5, 180); expect((await peek())!.pos).toBe(5);
    await app.endParty('g1', first); await start(); await app.ask('g1', 'ana', A);
    // The same host, the same number, another party.
    await expect(app.tell('g1', first, true, 99, 180)).rejects.toThrow(); await expect(app.putOn('g1', first, { kind: 'video', id: B })).rejects.toThrow();
    expect(await app.playNext('g1', first)).toBe(false);
    await app.getUp('g1', 'ana', first);
    for (const late of [() => app.comeIn('g1', 'ana', first), () => app.react('g1', 'ana', 'amen', first), () => app.vote('g1', 'ana', A, first), () => app.setHow('g1', 'dj', first), () => app.ask('g1', 'ana', B, first), () => app.unask('g1', 'ana', A, first), () => app.passOver('g1', A, first)])
      await expect(late()).rejects.toThrow();
    const d = (await peek())!; expect([d.pos, d.track.id, d.here.ana && 'in', d.asks.ana]).toEqual([0, X, 'in', [A]]);
    expect([d.how, d.here.ana.r, d.votes, d.played]).toEqual(['vote', undefined, {}, []]);
    // The same party, one song on.
    const second = await now(); await app.putOn('g1', second, { kind: 'video', id: B });
    await expect(app.tell('g1', second, false, 99, 180)).rejects.toThrow(); expect((await peek())!.pos).toBe(0);
    await app.react('g1', 'ana', 'amen', second); await app.vote('g1', 'ana', A, second); await app.setHow('g1', 'dj', second); expect((await peek())!.how).toBe('dj'); // the one they're for
    await app.getUp('g1', 'ana', second); expect((await peek())!.here.ana).toBeUndefined(); // still the one I was in
    // Its host has gone. Taking over is for the party that was on the screen, not an earlier one.
    as = 'ben'; await expect(app.takeOver('g1', 'ben', 40, first)).rejects.toThrow(); expect((await peek())!.host).toBe('ana');
    await expect(app.takeOver('g1', 'ben', 40, second)).rejects.toThrow(); expect((await peek())!.host).toBe('ana'); // 40 seconds into the last song, not this one
    await app.takeOver('g1', 'ben', 40, await now()); expect((await peek())!.host).toBe('ben');
  });
  it('the next one goes by the votes as they are, not as the host\'s phone last saw them (MED-061)', async () => {
    await on({ how: 'vote', asks: { ben: [A, B] }, votes: { ben: A } }); const seen = (await app.partiesIn(['g1'])).g1;
    as = 'ben'; await app.vote('g1', 'ben', B);
    as = 'ana'; expect(await app.playNext('g1', seen)).toBe(true);
    expect((await peek())!.track.id).toBe(B); expect(await app.playNext('g1', seen)).toBe(false); // once
  });
  it('someone who has just joined the group counts when the next one is picked (MED-061)', async () => {
    await on({ how: 'vote', asks: { ben: [A, B] } }); const seen = (await app.partiesIn(['g1'])).g1;
    await seed(G, { kind: 'circle', name: 'C', church: '', owner: 'ana', memberIds: ['ana', 'ben', 'cal'], names: { ana: 'Ana', ben: 'Ben', cal: 'Cal' }, at: new Date() });
    as = 'cal'; await app.vote('g1', 'cal', B); as = 'ana'; expect(await app.playNext('g1', seen)).toBe(true); expect((await peek())!.track.id).toBe(B);
  });
  it('giving back a seat I never got to use leaves what I asked for, and only in that party (MED-060)', async () => {
    await on({ asks: { ben: [A] }, votes: { ben: A } }); const p = (await app.partiesIn(['g1'])).g1; as = 'ben';
    await app.getUp('g1', 'ben', { mark: Timestamp.fromMillis(1) } as never, ['here']); expect((await peek())!.here.ben).toBeDefined();
    await app.getUp('g1', 'ben', p, ['here']); const d = (await peek())!; expect([d.here.ben, d.asks.ben, d.votes.ben]).toEqual([undefined, [A], A]);
  });
  it('a group I join from another phone while my account is going is cleared too, party and all (LEG-005)', async () => {
    const c = await import('../src/lib/study/togetherCloud'), { deleteChat } = await import('../src/lib/chat'), G2 = 'groups/g2'; let joined = false;
    // The last of my groups has been left, and my profile is about to go. Now my other phone joins one and sits down.
    const spy = vi.spyOn(c, 'handBackLeft').mockImplementation(async () => { if (joined) return; joined = true;
      await seed(G2, { kind: 'circle', name: 'D', church: '', owner: 'ben', memberIds: ['ben', 'ana'], names: { ana: 'Ana', ben: 'Ben' }, at: new Date() });
      await seed(`${G2}/party/now`, { ...fresh('ben'), at: new Date(), began: new Date(), until: soon(), here: { ben: { at: new Date() }, ana: { at: new Date() } }, asks: { ana: [A] }, votes: { ana: A } });
      await seed(`${G2}/messages/m1`, { from: 'ana', text: 'Hello', at: new Date() }); });
    try { await deleteChat('ana'); } finally { spy.mockRestore(); }
    expect(joined).toBe(true); const left: unknown[] = [];
    await env.withSecurityRulesDisabled(async (x) => { for (const p of ['profiles/ana', G2, `${G2}/party/now`, `${G2}/messages/m1`]) left.push((await getDoc(doc(x.firestore(), p))).data()); });
    expect(left[0]).toBeUndefined(); expect(left[1]).toMatchObject({ memberIds: ['ben'] }); expect(left[2]).toBeDefined(); expect(JSON.stringify(left)).not.toMatch(/"ana"|Ana/); expect(left[3]).toBeUndefined();
  });
  it('someone under 18 since correcting their birth date keeps everything if the leave is called off (LEG-005)', async () => {
    await on({ host: 'ben', asks: { ben: [A] } }); await seed('profiles/ben', { by: Y - 15, bm: 1, name: 'ben' }); as = 'ben';
    const { leaveGroup } = await import('../src/lib/chat'), before = JSON.stringify(await peek());
    expect(await app.leavingParty('g1', 'ben')).toHaveLength(3); expect(JSON.stringify(await peek())).toBe(before); // working out how changes nothing
    await leaveGroup('g1', 'ben', 'leave'); expect(JSON.stringify(await peek())).not.toContain('ben');
    await seed('profiles/ben', { by: Y - 40, bm: 1, name: 'ben' });
  });
  it('and leaves just as well as a guest, or with no party at all', async () => {
    const { leaveGroup } = await import('../src/lib/chat'), back = () => seed(G, { kind: 'circle', name: 'C', church: '', owner: 'ana', memberIds: ['ana', 'ben'], names: { ana: 'Ana', ben: 'Ben' }, at: new Date() });
    const members = async () => { let m: string[] = []; await env.withSecurityRulesDisabled(async (c) => { m = (await getDoc(doc(c.firestore(), G))).data()!.memberIds; }); return m; };
    await back(); await seed('profiles/ben', { by: Y - 15, bm: 1, name: 'ben' }); as = 'ben';
    await on({ asks: { ben: [A] }, votes: { ben: A } }); await leaveGroup('g1', 'ben', 'leave');
    expect(JSON.stringify(await peek())).not.toContain('ben'); expect((await peek())!.host).toBe('ana'); expect(await members()).toEqual(['ana']);
    await back(); await env.withSecurityRulesDisabled(async (c) => { await deleteDoc(doc(c.firestore(), P)); });
    await leaveGroup('g1', 'ben', 'leave'); expect(await members()).toEqual(['ana']);
  });
  it('sets the phone\'s clock by the server\'s', async () => {
    await on(); app.setAhead(9e9);
    await app.comeIn('g1', 'ana', (await app.partiesIn(['g1'])).g1);
    expect(Math.abs(app.serverNow() - Date.now())).toBeLessThan(3000);
  });
  it('two things taken off at once both stay off, and so does one the next song didn\'t know about', async () => {
    await on({ asks: { ben: [A, B] } });
    const before = (await app.partiesIn(['g1'])).g1;
    await Promise.all([app.passOver('g1', A), app.passOver('g1', B)]);
    expect([...(await peek())!.played].sort()).toEqual([A, B]);
    await app.putOn('g1', before, { kind: 'video', id: 'ccccccccccc' }); // from a phone that hasn't heard yet
    expect([...(await peek())!.played].sort()).toEqual([A, B, X]);
  });
  it('two of my phones asking at once keep both, five is still the most, and one taken back stays off', async () => {
    await on();
    as = 'ben'; await Promise.all([app.ask('g1', 'ben', A), app.ask('g1', 'ben', B)]);
    expect([...(await peek())!.asks.ben].sort()).toEqual([A, B]);
    await Promise.all([app.unask('g1', 'ben', A), app.unask('g1', 'ben', B)]);
    expect((await peek())!.asks.ben).toBeUndefined();
    for (const n of [1, 2, 3, 4, 5]) expect(await app.ask('g1', 'ben', `aaaaaaaaaa${n}`)).toBeUndefined();
    expect(await app.ask('g1', 'ben', A)).toBe('full'); expect(await app.ask('g1', 'ben', X)).toBe('played');
    expect((await peek())!.asks.ben).toHaveLength(5);
  });
  it('a host who leaves the group leaves no trace, and someone else can pick it up (LEG-005)', async () => {
    await on({ asks: { ana: [A] }, votes: { ana: A } });
    await assertFails(change('ana', { host: '' })); // only on the way out, with everything else of theirs
    await assertFails(change('ben', { host: '', 'here.ben': deleteField() }));
    await (await import('../src/lib/chat')).leaveGroup('g1', 'ana');
    const left = (await peek())!;
    expect(JSON.stringify(left)).not.toContain('ana'); expect(left.here.ben).toBeDefined();
    as = 'ben'; await app.takeOver('g1', 'ben', 12);
    expect((await peek())!.host).toBe('ben');
  });
  it('a host who is under 18 since correcting their birth date can leave too, just as cleanly', async () => {
    await on(); await seed('profiles/ana', { by: Y - 15, bm: 1, name: 'ana' });
    await (await import('../src/lib/chat')).leaveGroup('g1', 'ana');
    expect(JSON.stringify(await peek())).not.toContain('ana');
  });
  it('an older app can\'t leave the group and leave them in the party (LEG-005)', async () => {
    const out = (uid: string, names: object) => updateDoc(doc(db(uid), G), { memberIds: ['ana', 'ben', 'tia'].filter((u) => u !== uid), names });
    const now = { at: new Date() }, withoutBen = { ana: 'Ana', tia: 'Tia' };
    for (const o of [{}, { here: { ana: now }, asks: { ben: [A] } }, { here: { ana: now }, votes: { ben: A } }, { here: { ana: now }, host: 'ben' }]) { await on(o); await assertFails(out('ben', withoutBen)); }
    await on({ here: { ana: now } }); await assertSucceeds(out('ben', withoutBen));
  });
  it('a party the rules won\'t show me is named in my download, not left out (LEG-005)', async () => {
    await on(); as = 'ben';
    await seed('profiles/ben', { by: Y - 15, bm: 1, name: 'ben' }); // corrected their birth date
    const { parties } = await (await import('../src/lib/chat')).exportChat('ben');
    expect(parties).toEqual([{ group: 'g1', missing: expect.stringContaining('couldn\'t open') }]);
    await app.getUp('g1', 'ben'); // and leaving still clears it
    expect((await peek())!.here.ben).toBeUndefined();
  });
  it('leaving the group takes my seat with me', async () => {
    const { leaveGroup } = await import('../src/lib/chat');
    await on({ asks: { ben: [A] } }); as = 'ben';
    // With everything else of mine in the same step too: a chair in the quiet room and two studies to hand back.
    await seed(`${G}/quiet/ben`, { at: new Date(), until: soon() });
    for (const s of ['s1', 's2']) await seed(`${G}/studies/${s}`, { leader: 'ben', ref: 'Luke 19', length: '15', level: 2, step: 0, at: new Date() });
    expect(await leaveGroup('g1', 'ben', 'close')).toBe('changed'); // called off: nothing of it is done
    expect((await peek())!.asks.ben).toEqual([A]);
    await leaveGroup('g1', 'ben');
    expect([(await peek())!.here.ben, (await peek())!.asks.ben, (await peek())!.here.ana]).toEqual([undefined, undefined, expect.anything()]);
    let members: string[] = []; await env.withSecurityRulesDisabled(async (c) => { members = (await getDoc(doc(c.firestore(), G))).data()!.memberIds; });
    expect(members).toEqual(['ana', 'tia']);
    await assertFails(change('ben', { 'here.ben': { at: serverTimestamp() } }));
  });
  it('a second phone of mine sitting down while I leave doesn\'t leave my name there (LEG-005)', async () => {
    await on(); as = 'ben';
    const { leaveGroup } = await import('../src/lib/chat'), other = env.authenticatedContext('ben').firestore();
    const sit = () => updateDoc(doc(other, P), { 'here.ben': { at: serverTimestamp() } });
    const again = (async () => { for (let i = 0; i < 3; i++) await sit().catch(() => {}); })(); // a few: leaving is tried five times
    await Promise.all([leaveGroup('g1', 'ben'), again]);
    await assertFails(sit());
    expect((await peek())!.here.ben).toBeUndefined();
  });
  it('gives me my own part of it when I download my data, and nobody else\'s (LEG-005)', async () => {
    await on({ asks: { ben: [A], ana: [B] }, votes: { ben: B }, here: { ana: { at: new Date() }, ben: { at: new Date(), r: 'amen' } } }); as = 'ben';
    const { parties } = await (await import('../src/lib/chat')).exportChat('ben');
    expect(parties).toEqual([{ group: 'g1', host: false, here: { at: expect.any(String), reaction: 'amen' }, askedFor: [A], vote: B }]);
  });
  it('closing the group clears the party, whoever hosted it (LEG-005)', async () => {
    const { leaveGroup } = await import('../src/lib/chat');
    await seed(G, { kind: 'circle', name: 'C', church: '', owner: 'ana', memberIds: ['ana'], names: { ana: 'Ana' }, at: new Date() });
    await on({ host: 'ben', until: soon() }); // Ben left the group and his phone never said goodbye
    await leaveGroup('g1', 'ana');
    expect(await peek()).toBeUndefined();
  });
  it('and nobody can close a group over a party that is still there, whatever app they use', async () => {
    await seed(G, { kind: 'circle', name: 'C', church: '', owner: 'ana', memberIds: ['ana'], names: { ana: 'Ana' }, at: new Date(), closing: true });
    await on({ host: 'ben' });
    const close = () => { const d = db('ana'), b = writeBatch(d); b.delete(doc(d, G)); b.set(doc(d, 'groupGone/g1'), {}); return b.commit(); };
    await assertFails(close());
    await assertSucceeds(deleteDoc(doc(db('ana'), P)));
    await assertSucceeds(close());
  });
  it('clears it for the last person even if they are under 18', async () => {
    await seed(G, { kind: 'circle', name: 'C', church: '', owner: 'tia', memberIds: ['tia'], names: { tia: 'Tia' }, at: new Date() });
    await on({ host: 'ben' }); as = 'tia';
    await (await import('../src/lib/chat')).leaveGroup('g1', 'tia');
    expect(await peek()).toBeUndefined();
  });
  it('clears the party even when a reported group keeps what people wrote (SAFE-002)', async () => {
    const { leaveGroup } = await import('../src/lib/chat');
    await seed(G, { kind: 'circle', name: 'C', church: '', owner: 'ana', memberIds: ['ana'], names: { ana: 'Ana' }, at: new Date() });
    await seed(`${G}/messages/m1`, { from: 'ben', text: 'hello', at: new Date() }); await seed('cases/g1', { open: false });
    await on({ host: 'ben', until: soon() });
    await leaveGroup('g1', 'ana');
    let kept = false, marker: unknown; await env.withSecurityRulesDisabled(async (c) => { kept = (await getDoc(doc(c.firestore(), `${G}/messages/m1`))).exists(); marker = (await getDoc(doc(c.firestore(), 'groupGone/g1'))).data(); });
    expect(await peek()).toBeUndefined(); expect(kept).toBe(true); expect(marker).toEqual({ left: true });
  });
});

describe('a group that is closing', () => {
  const shutting = () => seed(G, { kind: 'circle', name: 'C', church: '', owner: 'ana', memberIds: ['ana'], names: { ana: 'Ana' }, at: new Date(), closing: true });
  it('starts no party and carries none on', async () => {
    await shutting();
    await assertFails(setDoc(doc(db('ana'), P), fresh('ana')));
    await on(); await assertFails(change('ana', place()));
  });
  it('lets only the last person clear one', async () => {
    await shutting(); await on({ host: 'ben' });
    await assertFails(deleteDoc(doc(db('cal'), P)));
    await assertSucceeds(deleteDoc(doc(db('ana'), P)));
  });
});

it('leaving still works where the rules for parties aren\'t live yet (LEG-005)', async () => {
  const all = readFileSync('firestore.rules', 'utf8'), from = all.indexOf('match /party/{id} {'), to = all.indexOf('// The quiet room', from);
  expect(from).toBeGreaterThan(0); expect(to).toBeGreaterThan(from);
  const old = await initializeTestEnvironment({ projectId: 'demo-verse-no-party', firestore: { rules: all.slice(0, from) + all.slice(to), host: '127.0.0.1', port: 8085 } });
  const now = env; env = old;
  try {
    for (const [u, by] of [['ana', Y - 30], ['ben', Y - 40]] as const) await seed(`profiles/${u}`, { by, bm: 1, name: u });
    await seed(G, { kind: 'circle', name: 'C', church: '', owner: 'ana', memberIds: ['ana', 'ben'], names: { ana: 'Ana', ben: 'Ben' }, at: new Date() });
    as = 'ben'; await (await import('../src/lib/chat')).leaveGroup('g1', 'ben');
    as = 'ana'; await (await import('../src/lib/chat')).leaveGroup('g1', 'ana'); // the last one out closes it
    let there = true, marker: unknown; await old.withSecurityRulesDisabled(async (c) => { there = (await getDoc(doc(c.firestore(), G))).exists(); marker = (await getDoc(doc(c.firestore(), 'groupGone/g1'))).data(); });
    expect(there).toBe(false); expect(marker).toEqual({}); // refused a party isn't "something they wrote was kept"
  } finally { env = now; await old.clearFirestore(); await old.cleanup(); } // a project of its own, left empty: a marker still here would stop another file closing its group
});
