import { readFileSync } from 'node:fs';
import { afterAll, beforeAll, beforeEach, describe, it } from 'vitest';
import { assertFails, assertSucceeds, initializeTestEnvironment, type RulesTestEnvironment } from '@firebase/rules-unit-testing';
import { collection, deleteDoc, doc, getDoc, getDocs, increment, query, serverTimestamp, setDoc, updateDoc, where, writeBatch, type Firestore } from 'firebase/firestore';

// Global Connect (CON-001 to CON-015, CON-008, SAFE-001, SAFE-003) against the real rules engine.
let env: RulesTestEnvironment;
const Y = new Date().getFullYear();
const db = (uid: string) => env.authenticatedContext(uid).firestore();
const seed = (path: string, data: object) => env.withSecurityRulesDisabled(async (c) => { await setDoc(doc(c.firestore(), path), data); });
const read = (path: string) => { let out: Record<string, unknown> = {}; return env.withSecurityRulesDisabled(async (c) => { out = (await getDoc(doc(c.firestore(), path))).data() ?? {}; }).then(() => out); };

beforeAll(async () => {
  env = await initializeTestEnvironment({ projectId: 'demo-verse', firestore: { rules: readFileSync('firestore.rules', 'utf8'), host: '127.0.0.1', port: 8085 } });
});
afterAll(async () => { await env?.cleanup(); });
beforeEach(async () => {
  await env.clearFirestore();
  await seed('profiles/ana', { by: Y - 30, bm: 1, name: 'Ana' });
  await seed('profiles/ben', { by: Y - 40, bm: 1, name: 'Ben' });
  await seed('profiles/tia', { by: Y - 15, bm: 1, name: 'Tia' });
  await seed('admins/mo', { role: 'moderator', name: 'Mo' });
});

const post = (over: object = {}) => ({ name: '', tag: 'Family', body: 'Please pray for my mom’s surgery', cc: 'ZA', region: '', city: '', church: '', at: serverTimestamp(), prayed: 0, lands: {}, hidden: false, ...over });
const writePost = (d: Firestore, uid: string, id: string, over: object = {}) => {
  const b = writeBatch(d); b.set(doc(d, 'wall', id), post(over)); b.set(doc(d, 'wallOwners', id), { uid }); return b.commit();
};
const seedPost = async (id = 'p1', owner = 'ana', over: object = {}) => { await seed(`wall/${id}`, { ...post(over), at: new Date() }); await seed(`wallOwners/${id}`, { uid: owner }); };
const pray = (d: Firestore, uid: string, id: string, cc: string, prayed: number) => {
  const b = writeBatch(d);
  b.set(doc(d, `wall/${id}/prayed/${uid}`), { at: serverTimestamp(), cc });
  b.update(doc(d, 'wall', id), cc ? { prayed: prayed + 1, [`lands.${cc}`]: increment(1) } : { prayed: prayed + 1 });
  return b.commit();
};

describe('prayer wall posts (CON-001)', () => {
  it('lets an adult post anonymously or under their own name', async () => {
    await assertSucceeds(writePost(db('ana'), 'ana', 'p1'));
    await assertSucceeds(writePost(db('ana'), 'ana', 'p2', { name: 'Ana', verse: 'Psalm 46:1' }));
  });
  it('keeps church, town and region off every post, so the wall is only searchable by nation (decision 20 Dec 2026)', async () => {
    await assertFails(writePost(db('ana'), 'ana', 'p1', { church: 'Grace Church' }));
    await assertFails(writePost(db('ana'), 'ana', 'p2', { city: 'Soweto' }));
    await assertFails(writePost(db('ana'), 'ana', 'p3', { region: 'Gauteng' }));
  });
  it('refuses a name that is not your own', async () => {
    await assertFails(writePost(db('ana'), 'ana', 'p1', { name: 'Ben' }));
  });
  it('lets 13 to 17 year olds post with a Connect member record (decision 20 Dec 2026)', async () => {
    await assertFails(writePost(db('kai'), 'kai', 'p1')); // no record yet
    await assertSucceeds(setDoc(doc(db('kai'), 'members/kai'), { by: Y - 14, bm: 1, name: 'Kai' }));
    await assertSucceeds(writePost(db('kai'), 'kai', 'p1'));
    // Under 18: never named
    await assertFails(writePost(db('kai'), 'kai', 'p2', { name: 'Kai' }));
  });
  it('keeps under-13s, and people with no age on record, from posting', async () => {
    await assertFails(setDoc(doc(db('lu'), 'members/lu'), { by: Y - 11, bm: 1, name: 'Lu' }));
    await assertFails(writePost(db('nobody'), 'nobody', 'p1'));
  });
  it('gives member records only to 13 to 17 year olds without a chat profile, kept private', async () => {
    await assertFails(setDoc(doc(db('zed'), 'members/zed'), { by: Y - 30, bm: 1, name: 'Zed' }));
    await assertFails(setDoc(doc(db('ana'), 'members/ana'), { by: Y - 15, bm: 1, name: 'Ana' }));
    await assertFails(setDoc(doc(db('kai'), 'members/lu'), { by: Y - 15, bm: 1, name: 'Lu' }));
    await assertSucceeds(setDoc(doc(db('kai'), 'members/kai'), { by: Y - 15, bm: 1, name: 'Kai' }));
    await assertFails(getDoc(doc(db('ben'), 'members/kai')));
    await assertFails(updateDoc(doc(db('kai'), 'members/kai'), { by: Y - 30 }));
    await assertSucceeds(updateDoc(doc(db('kai'), 'members/kai'), { name: 'K' }));
    await assertSucceeds(deleteDoc(doc(db('kai'), 'members/kai')));
  });
  it('keeps partner applications and church listings for adults', async () => {
    await seed('members/kai', { by: Y - 15, bm: 1, name: 'Kai' });
    await assertFails(setDoc(doc(db('kai'), 'churches/c1'), { name: 'Grace Church', denom: '', address: '', cc: 'ZA', city: 'Soweto', times: '', stream: '', admin: 'kai', verified: false, at: serverTimestamp() }));
  });
  it('blocks phone and bank numbers (SAFE-003)', async () => {
    await assertFails(writePost(db('ana'), 'ana', 'p1', { body: 'Call me on 082 555 1234' }));
  });
  it('refuses a post with no owner doc, or an owner doc naming someone else', async () => {
    await assertFails(setDoc(doc(db('ana'), 'wall/p1'), post()));
    const d = db('ana'); const b = writeBatch(d); b.set(doc(d, 'wall', 'p1'), post()); b.set(doc(d, 'wallOwners', 'p1'), { uid: 'ben' });
    await assertFails(b.commit());
  });
  it('refuses a post that starts with prayers already counted', async () => {
    await assertFails(writePost(db('ana'), 'ana', 'p1', { prayed: 40, lands: { ZA: 40 } }));
  });
  it('never lets someone claim an existing post', async () => {
    await seedPost('p1', 'ana');
    await env.withSecurityRulesDisabled(async (c) => { await deleteDoc(doc(c.firestore(), 'wallOwners/p1')); });
    await assertFails(setDoc(doc(db('ben'), 'wallOwners/p1'), { uid: 'ben' }));
  });
  it('keeps who wrote it private', async () => {
    await seedPost('p1', 'ana');
    await assertFails(getDoc(doc(db('ben'), 'wallOwners/p1')));
    await assertSucceeds(getDoc(doc(db('ana'), 'wallOwners/p1')));
    await assertSucceeds(getDocs(query(collection(db('ana'), 'wallOwners'), where('uid', '==', 'ana'))));
    await assertSucceeds(getDoc(doc(db('mo'), 'wallOwners/p1')));
  });
  it('shows hidden posts only to moderators and the author', async () => {
    await seedPost('p1', 'ana', { hidden: true });
    await assertFails(getDoc(doc(db('ben'), 'wall/p1')));
    await assertSucceeds(getDoc(doc(db('ana'), 'wall/p1')));
    await assertSucceeds(getDocs(query(collection(db('ben'), 'wall'), where('hidden', '==', false))));
    // My nation asks Firestore for one country (decision 21 Dec 2026)
    await assertSucceeds(getDocs(query(collection(db('ben'), 'wall'), where('hidden', '==', false), where('cc', '==', 'ZA'))));
    await assertFails(getDocs(collection(db('ben'), 'wall')));
  });
});

describe('I prayed (CON-005)', () => {
  it('counts one prayer and one country per person', async () => {
    await seedPost();
    await assertSucceeds(pray(db('ben'), 'ben', 'p1', 'KE', 0));
    const p = await read('wall/p1');
    if (p.prayed !== 1 || (p.lands as Record<string, number>).KE !== 1) throw new Error('count not stored');
    await assertFails(pray(db('ben'), 'ben', 'p1', 'KE', 1));
  });
  it('counts a prayer with no country for people in discreet mode', async () => {
    await seedPost();
    await assertSucceeds(pray(db('tia'), 'tia', 'p1', '', 0));
  });
  it('refuses a jump of more than one, or a country other than the marker', async () => {
    await seedPost();
    const d = db('ben');
    const b = writeBatch(d); b.set(doc(d, 'wall/p1/prayed/ben'), { at: serverTimestamp(), cc: 'KE' }); b.update(doc(d, 'wall/p1'), { prayed: 5, 'lands.KE': 5 });
    await assertFails(b.commit());
    const c = writeBatch(d); c.set(doc(d, 'wall/p1/prayed/ben'), { at: serverTimestamp(), cc: 'KE' }); c.update(doc(d, 'wall/p1'), { prayed: 1, 'lands.US': 1 });
    await assertFails(c.commit());
  });
  it('refuses a bare count bump with no marker', async () => {
    await seedPost();
    await assertFails(updateDoc(doc(db('ben'), 'wall/p1'), { prayed: 1 }));
  });
  it('never shows the requester who prayed', async () => {
    await seedPost();
    await pray(db('ben'), 'ben', 'p1', 'KE', 0);
    await assertFails(getDoc(doc(db('ana'), 'wall/p1/prayed/ben')));
    await assertFails(getDocs(collection(db('ana'), 'wall/p1/prayed')));
    await assertSucceeds(getDoc(doc(db('ben'), 'wall/p1/prayed/ben')));
  });
});

describe('answered and moderation (CON-007, SAFE-002)', () => {
  it('lets only the author mark it answered with an update', async () => {
    await seedPost();
    await assertFails(updateDoc(doc(db('ben'), 'wall/p1'), { answered: serverTimestamp(), update: 'Done!' }));
    await assertSucceeds(updateDoc(doc(db('ana'), 'wall/p1'), { answered: serverTimestamp(), update: 'Surgery went well. Thank you!' }));
    await assertFails(updateDoc(doc(db('ana'), 'wall/p1'), { body: 'Something else' }));
  });
  it('lets only the author delete', async () => {
    await seedPost();
    await assertFails(deleteDoc(doc(db('ben'), 'wall/p1')));
    const d = db('ana'); const b = writeBatch(d); b.delete(doc(d, 'wall/p1')); b.delete(doc(d, 'wallOwners/p1'));
    await assertSucceeds(b.commit());
  });
  it('lets a moderator hide a post only with an audit entry', async () => {
    await seedPost();
    await assertFails(updateDoc(doc(db('mo'), 'wall/p1'), { hidden: true }));
    await assertFails(updateDoc(doc(db('ben'), 'wall/p1'), { hidden: true }));
    const d = db('mo'); const b = writeBatch(d);
    b.set(doc(d, 'audit/a1'), { by: 'mo', action: 'hide', target: 'wall/p1', at: serverTimestamp() });
    b.update(doc(d, 'wall/p1'), { hidden: true, audit: 'a1' });
    await assertSucceeds(b.commit());
  });
  it('takes reports that quote the real post, and only staff read them', async () => {
    await seedPost();
    const rep = (text: string) => ({ by: 'ben', path: 'wall/p1', text, reason: 'Scam or money', at: serverTimestamp(), status: 'open', priority: 'normal' });
    await assertFails(setDoc(doc(db('ben'), 'postReports/r1'), rep('Something she never wrote')));
    await assertSucceeds(setDoc(doc(db('ben'), 'postReports/r1'), rep('Please pray for my mom’s surgery')));
    await assertFails(getDoc(doc(db('ben'), 'postReports/r1')));
    await assertSucceeds(getDoc(doc(db('mo'), 'postReports/r1')));
  });
  it('marks urgent reasons urgent', async () => {
    await seedPost();
    await assertFails(setDoc(doc(db('ben'), 'postReports/r1'), { by: 'ben', path: 'wall/p1', text: 'Please pray for my mom’s surgery', reason: 'Violence or threats', at: serverTimestamp(), status: 'open', priority: 'normal' }));
  });
});

describe('Verse Drop (CON-015)', () => {
  const drop = (over: object = {}) => ({ body: 'Starting a new job on Monday and terrified', tag: 'Work', at: serverTimestamp(), replies: 0, hidden: false, ...over });
  const seedDrop = async () => { await seed('drops/d1', { ...drop(), at: new Date() }); await seed('dropOwners/d1', { uid: 'ana' }); };
  const reply = (d: Firestore, uid: string, name: string, rid: string, ref: string, replies = 0) => {
    const b = writeBatch(d);
    b.set(doc(d, `drops/d1/replies/${rid}`), { by: uid, name, ref, text: 'You are not walking in alone.', at: serverTimestamp(), helped: 0, hidden: false });
    b.update(doc(d, 'drops/d1'), { replies: replies + 1, last: rid });
    return b.commit();
  };
  it('lets a 13 to 17 year old drop, and reply anonymously', async () => {
    await seed('members/kai', { by: Y - 15, bm: 1, name: 'Kai' });
    await seedDrop();
    await assertFails(reply(db('kai'), 'kai', 'Kai', 'r1', 'Joshua 1:9'));
    await assertSucceeds(reply(db('kai'), 'kai', '', 'r1', 'Joshua 1:9'));
    const d = db('kai'); const b = writeBatch(d); b.set(doc(d, 'drops/d2'), drop()); b.set(doc(d, 'dropOwners/d2'), { uid: 'kai' });
    await assertSucceeds(b.commit());
  });
  it('lets an adult drop anonymously', async () => {
    const d = db('ana'); const b = writeBatch(d); b.set(doc(d, 'drops/d1'), drop()); b.set(doc(d, 'dropOwners/d1'), { uid: 'ana' });
    await assertSucceeds(b.commit());
  });
  it('takes replies only with a Bible reference', async () => {
    await seedDrop();
    await assertFails(reply(db('ben'), 'ben', 'Ben', 'r1', 'be strong'));
    await assertSucceeds(reply(db('ben'), 'ben', 'Ben', 'r1', 'Joshua 1:9'));
  });
  it('refuses a reply under someone else’s name', async () => {
    await seedDrop();
    await assertFails(reply(db('ben'), 'ben', 'Ana', 'r1', 'Joshua 1:9'));
  });
  it('refuses a count bump without a new reply', async () => {
    await seedDrop();
    await assertFails(updateDoc(doc(db('ben'), 'drops/d1'), { replies: 1, last: 'ghost' }));
  });
  it('counts "this helped" once per person, never by the replier', async () => {
    await seedDrop();
    await reply(db('ben'), 'ben', 'Ben', 'r1', 'Joshua 1:9');
    const helped = (uid: string, n: number) => { const d = db(uid); const b = writeBatch(d); b.set(doc(d, `drops/d1/replies/r1/helped/${uid}`), { at: serverTimestamp() }); b.update(doc(d, 'drops/d1/replies/r1'), { helped: n }); return b.commit(); };
    await assertSucceeds(helped('ana', 1));
    await assertFails(helped('ana', 2));
    await assertFails(helped('ben', 2));
  });
  it('lets a person list only their own replies', async () => {
    await seedDrop();
    await reply(db('ben'), 'ben', 'Ben', 'r1', 'Joshua 1:9');
    const { collectionGroup } = await import('firebase/firestore');
    await assertSucceeds(getDocs(query(collectionGroup(db('ben'), 'replies'), where('by', '==', 'ben'))));
  });
});

describe('Prayer Room (CON-008)', () => {
  const join = (uid: string, slot: string, n: number, create: boolean) => {
    const d = db(uid); const b = writeBatch(d);
    b.set(doc(d, `room/${slot}/in/${uid}`), { at: serverTimestamp() });
    if (create) b.set(doc(d, `room/${slot}`), { n: 1 }); else b.update(doc(d, `room/${slot}`), { n: n + 1 });
    return b.commit();
  };
  it('counts sign-ups one at a time, once per person', async () => {
    await assertSucceeds(join('ana', '2026122014', 0, true));
    await assertSucceeds(join('ben', '2026122014', 1, false));
    await assertFails(join('ben', '2026122014', 2, false));
    await assertFails(updateDoc(doc(db('ana'), 'room/2026122014'), { n: 9 }));
  });
  it('lets a person leave their slot', async () => {
    await join('ana', '2026122014', 0, true);
    const d = db('ana'); const b = writeBatch(d); b.delete(doc(d, 'room/2026122014/in/ana')); b.update(doc(d, 'room/2026122014'), { n: 0 });
    await assertSucceeds(b.commit());
  });
  it('keeps who signed up private', async () => {
    await join('ana', '2026122014', 0, true);
    await assertFails(getDoc(doc(db('ben'), 'room/2026122014/in/ana')));
    await assertSucceeds(getDoc(doc(db('ben'), 'room/2026122014')));
  });
});

describe('Partner Network (CON-020 to CON-024)', () => {
  const app = (over: object = {}) => ({ name: 'Hope Kitchen', kind: 'npo', cc: 'ZA', region: 'Gauteng', city: 'Soweto', regNo: '123-456 NPO', pbo: '', website: 'https://example.org', email: 'hello@example.org', refs: 'Pastor at our local church and the ward councillor office', founding: true, agreed: 'draft-2026-12-20', agreedAt: serverTimestamp(), status: 'pending', at: serverTimestamp(), ...over });
  it('lets an adult apply after accepting the current agreement', async () => {
    await assertFails(setDoc(doc(db('ana'), 'orgApps/ana'), app({ agreed: 'old' })));
    await assertFails(setDoc(doc(db('tia'), 'orgApps/tia'), app()));
    await assertFails(setDoc(doc(db('ana'), 'orgApps/ben'), app()));
    await assertSucceeds(setDoc(doc(db('ana'), 'orgApps/ana'), app()));
  });
  it('keeps applications private and stops self-approval', async () => {
    await setDoc(doc(db('ana'), 'orgApps/ana'), app());
    await assertFails(getDoc(doc(db('ben'), 'orgApps/ana')));
    await assertFails(updateDoc(doc(db('ana'), 'orgApps/ana'), { status: 'approved' }));
  });
  it('lets staff approve into the public list, audited', async () => {
    await setDoc(doc(db('ana'), 'orgApps/ana'), app());
    const d = db('mo'); const org = { name: 'Hope Kitchen', kind: 'npo', cc: 'ZA', region: 'Gauteng', city: 'Soweto', website: '', status: 'active', since: serverTimestamp() };
    await assertFails(setDoc(doc(d, 'orgs/ana'), org));
    const b = writeBatch(d);
    b.set(doc(d, 'audit/a1'), { by: 'mo', action: 'approve partner', target: 'orgs/ana', at: serverTimestamp() });
    b.set(doc(d, 'orgs/ana'), { ...org, audit: 'a1' });
    b.set(doc(d, 'audit/a2'), { by: 'mo', action: 'approve partner', target: 'orgApps/ana', at: serverTimestamp() });
    b.update(doc(d, 'orgApps/ana'), { status: 'approved', reason: '', audit: 'a2' });
    await assertSucceeds(b.commit());
    await assertSucceeds(getDoc(doc(db('ben'), 'orgs/ana')));
    await assertFails(updateDoc(doc(db('ana'), 'orgs/ana'), { status: 'active' }));
  });
  it('refuses a listing with no application behind it', async () => {
    const d = db('mo'); const b = writeBatch(d);
    b.set(doc(d, 'audit/a1'), { by: 'mo', action: 'approve partner', target: 'orgs/ben', at: serverTimestamp() });
    b.set(doc(d, 'orgs/ben'), { name: 'X', kind: 'npo', cc: 'ZA', region: '', city: '', website: '', status: 'active', since: serverTimestamp(), audit: 'a1' });
    await assertFails(b.commit());
  });
  it('lets only a super admin change the Needs threshold', async () => {
    await seed('admins/sup', { role: 'super', name: 'Sup' });
    const set = (uid: string) => { const d = db(uid); const b = writeBatch(d); b.set(doc(d, 'audit/c1'), { by: uid, action: 'needs threshold', target: 'config/needs', at: serverTimestamp() }); b.set(doc(d, 'config/needs'), { min: 3, audit: 'c1' }); return b.commit(); };
    await assertFails(set('mo'));
    await assertSucceeds(set('sup'));
    await assertSucceeds(getDoc(doc(db('ben'), 'config/needs')));
  });
});

describe('Church Finder (CON-051)', () => {
  const church = (over: object = {}) => ({ name: 'Grace Church', denom: 'Baptist', address: '12 Main Road', cc: 'ZA', city: 'Soweto', times: 'Sundays 9:00', stream: '', admin: 'ana', verified: false, at: serverTimestamp(), ...over });
  it('lets an adult list their church, unverified', async () => {
    await assertFails(setDoc(doc(db('ana'), 'churches/c1'), church({ verified: true })));
    await assertFails(setDoc(doc(db('ana'), 'churches/c1'), church({ admin: 'ben' })));
    await assertSucceeds(setDoc(doc(db('ana'), 'churches/c1'), church()));
  });
  it('shows only checked listings to others', async () => {
    await setDoc(doc(db('ana'), 'churches/c1'), church());
    await assertFails(getDoc(doc(db('ben'), 'churches/c1')));
    await assertSucceeds(getDocs(query(collection(db('ben'), 'churches'), where('verified', '==', true))));
    await assertSucceeds(getDoc(doc(db('ana'), 'churches/c1')));
  });
  it('lets staff verify, and any admin edit sends it back for checking', async () => {
    await setDoc(doc(db('ana'), 'churches/c1'), church());
    const d = db('mo'); const b = writeBatch(d);
    b.set(doc(d, 'audit/a1'), { by: 'mo', action: 'verify church', target: 'churches/c1', at: serverTimestamp() });
    b.update(doc(d, 'churches/c1'), { verified: true, audit: 'a1' });
    await assertSucceeds(b.commit());
    await assertFails(updateDoc(doc(db('ana'), 'churches/c1'), { times: 'Sundays 10:00' }));
    await assertSucceeds(updateDoc(doc(db('ana'), 'churches/c1'), { times: 'Sundays 10:00', verified: false }));
    await assertFails(updateDoc(doc(db('ben'), 'churches/c1'), { times: 'x', verified: false }));
  });
});

describe('account deletion (LEG-005)', () => {
  it('lets a person remove their posts with the owner docs, their replies and their listing', async () => {
    await seedPost('p1', 'ana');
    await seed('drops/d1', { body: 'x', tag: 'Work', at: new Date(), replies: 1, hidden: false }); await seed('dropOwners/d1', { uid: 'ana' });
    await seed('drops/d2', { body: 'y', tag: 'Work', at: new Date(), replies: 1, hidden: false });
    await seed('drops/d2/replies/r1', { by: 'ana', name: 'Ana', ref: 'Joshua 1:9', text: 'Hold on.', at: new Date(), helped: 0, hidden: false });
    await seed('churches/c1', { name: 'Grace Church', admin: 'ana', verified: true });
    const d = db('ana'); const b = writeBatch(d);
    b.delete(doc(d, 'wall/p1')); b.delete(doc(d, 'wallOwners/p1')); b.delete(doc(d, 'drops/d1')); b.delete(doc(d, 'dropOwners/d1'));
    b.delete(doc(d, 'drops/d2/replies/r1')); b.delete(doc(d, 'churches/c1'));
    await assertSucceeds(b.commit());
  });
});

describe('security review fixes', () => {
  it('hides hidden replies from everyone but staff and the writer', async () => {
    await seed('drops/d1', { body: 'x', tag: 'Work', at: new Date(), replies: 1, hidden: false });
    await seed('drops/d1/replies/r1', { by: 'ben', name: 'Ben', ref: 'Joshua 1:9', text: 'Hi', at: new Date(), helped: 0, hidden: true });
    await assertFails(getDoc(doc(db('ana'), 'drops/d1/replies/r1')));
    await assertSucceeds(getDoc(doc(db('ben'), 'drops/d1/replies/r1')));
    await assertSucceeds(getDoc(doc(db('mo'), 'drops/d1/replies/r1')));
    await assertSucceeds(getDocs(query(collection(db('ana'), 'drops/d1/replies'), where('hidden', '==', false))));
  });
  it('keeps an approved application, and lets staff suspend its listing', async () => {
    await seed('orgApps/ana', { name: 'Hope', status: 'approved' });
    await seed('orgs/ana', { name: 'Hope', kind: 'npo', cc: 'ZA', region: '', city: '', website: '', status: 'active', since: new Date() });
    await assertFails(deleteDoc(doc(db('ana'), 'orgApps/ana')));
    const d = db('mo'); const b = writeBatch(d);
    b.set(doc(d, 'audit/s1'), { by: 'mo', action: 'suspend partner', target: 'orgs/ana', at: serverTimestamp() });
    b.update(doc(d, 'orgs/ana'), { status: 'suspended', audit: 's1' });
    await assertSucceeds(b.commit());
  });
});
