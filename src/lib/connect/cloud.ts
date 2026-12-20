// Global Connect on Firestore (free Spark plan, no Cloud Functions). firestore.rules enforce everything here.
// COST_FLAG: Firestore reads, one per post loaded; the wall and drops load in pages of 60, never a live listener.
// The free tier is 50,000 reads a day, so roughly 800 full wall opens a day before Blaze billing per 100,000 reads would start.
import { cloud } from '../cloud';
import { token } from '../chat';
import type { Post, Topic } from './wall';

const fs = () => Promise.all([cloud(), import('firebase/firestore')]);
const ms = (t: unknown) => (t as { toMillis?: () => number })?.toMillis?.() ?? 0;
export const PAGE = 60;

type Cursor = unknown;
const toPost = (id: string, x: Record<string, unknown>): Post => ({
  id, name: (x.name as string) ?? '', tag: x.tag as Topic, body: x.body as string, verse: x.verse as string | undefined,
  cc: (x.cc as string) ?? '', region: (x.region as string) ?? '', city: (x.city as string) ?? '', church: (x.church as string) ?? '',
  at: ms(x.at) || Date.now(), prayed: (x.prayed as number) ?? 0, lands: (x.lands as Record<string, number>) ?? {},
  answered: x.answered ? ms(x.answered) || Date.now() : undefined, update: x.update as string | undefined,
});

// ---- Prayer Wall
/** Newest first, worldwide or for one nation. Asking Firestore for the nation means a small country isn't lost behind a page of the world's posts. */
export async function loadWall(after?: Cursor, cc = ''): Promise<{ posts: Post[]; next: Cursor | null }> {
  const [{ db }, f] = await fs();
  const parts = [f.where('hidden', '==', false), ...(cc ? [f.where('cc', '==', cc)] : []), f.orderBy('at', 'desc'), ...(after ? [f.startAfter(after)] : []), f.limit(PAGE)];
  // Until the hidden + cc + at index is deployed, Firestore refuses the nation query: fall back to the world page, filtered on screen.
  const s = await f.getDocs(f.query(f.collection(db, 'wall'), ...parts)).catch((e) => {
    if (cc && (e as { code?: string }).code === 'failed-precondition') return f.getDocs(f.query(f.collection(db, 'wall'), ...parts.slice(0, 1), ...parts.slice(2)));
    throw e;
  });
  return { posts: s.docs.map((d) => toPost(d.id, d.data({ serverTimestamps: 'estimate' }))), next: s.docs.length === PAGE ? s.docs[s.docs.length - 1] : null };
}

export type NewPost = Pick<Post, 'name' | 'tag' | 'body' | 'verse' | 'cc'>;
export async function postPrayer(uid: string, p: NewPost) {
  const [{ db }, f] = await fs();
  // Country only: the wall is never searched by church, town or region (decision 20 Dec 2026).
  const id = token(20), b = f.writeBatch(db);
  const data: Record<string, unknown> = { name: p.name, tag: p.tag, body: p.body.trim(), cc: p.cc, region: '', city: '', church: '', at: f.serverTimestamp(), prayed: 0, lands: {}, hidden: false };
  if (p.verse) data.verse = p.verse;
  b.set(f.doc(db, 'wall', id), data);
  b.set(f.doc(db, 'wallOwners', id), { uid });
  await b.commit();
  return id;
}

/** "I prayed": one per person, counted with my country (or none in discreet mode). Returns false if already counted. */
export async function prayFor(uid: string, p: Pick<Post, 'id' | 'prayed'>, cc: string) {
  const [{ db }, f] = await fs();
  const mine = f.doc(db, 'wall', p.id, 'prayed', uid);
  return f.runTransaction(db, async (t) => {
    if ((await t.get(mine)).exists()) return false;
    const now = (await t.get(f.doc(db, 'wall', p.id))).data()?.prayed ?? p.prayed;
    t.set(mine, { at: f.serverTimestamp(), cc });
    t.update(f.doc(db, 'wall', p.id), cc ? { prayed: now + 1, [`lands.${cc}`]: f.increment(1) } : { prayed: now + 1 });
    return true;
  });
}
export async function havePrayed(uid: string, pid: string) {
  const [{ db }, f] = await fs();
  return (await f.getDoc(f.doc(db, 'wall', pid, 'prayed', uid))).exists();
}

/** My own posts, found through their private owner docs. */
export async function myPosts(uid: string): Promise<Post[]> {
  const [{ db }, f] = await fs();
  const owned = await f.getDocs(f.query(f.collection(db, 'wallOwners'), f.where('uid', '==', uid), f.limit(100)));
  const got = await Promise.all(owned.docs.map((d) => f.getDoc(f.doc(db, 'wall', d.id)).catch(() => null)));
  return got.filter((s) => s?.exists()).map((s) => toPost(s!.id, s!.data({ serverTimestamps: 'estimate' })!));
}
export async function markAnswered(pid: string, update: string, already: boolean) {
  const [{ db }, f] = await fs();
  await f.updateDoc(f.doc(db, 'wall', pid), already ? { update: update.trim() } : { answered: f.serverTimestamp(), update: update.trim() });
}
export async function deletePost(pid: string) {
  const [{ db }, f] = await fs();
  const b = f.writeBatch(db); b.delete(f.doc(db, 'wall', pid)); b.delete(f.doc(db, 'wallOwners', pid)); await b.commit();
}

// ---- Reports (SAFE-001). Same categories as chat, so moderators work one list of reasons.
export async function reportPost(uid: string, path: string, text: string, reason: string, urgent: boolean) {
  const [{ db }, f] = await fs();
  await f.addDoc(f.collection(db, 'postReports'), { by: uid, path, text, reason, at: f.serverTimestamp(), status: 'open', priority: urgent ? 'urgent' : 'normal' });
}

// ---- Verse Drop (CON-015)
export type Drop = { id: string; body: string; tag: Topic; at: number; replies: number };
export type Reply = { id: string; by: string; name: string; ref: string; text: string; at: number; helped: number };
export async function loadDrops(after?: Cursor): Promise<{ drops: Drop[]; next: Cursor | null }> {
  const [{ db }, f] = await fs();
  const s = await f.getDocs(f.query(f.collection(db, 'drops'), f.where('hidden', '==', false), f.orderBy('at', 'desc'), ...(after ? [f.startAfter(after)] : []), f.limit(PAGE)));
  return { drops: s.docs.map((d) => { const x = d.data({ serverTimestamps: 'estimate' }); return { id: d.id, body: x.body, tag: x.tag, at: ms(x.at) || Date.now(), replies: x.replies ?? 0 }; }), next: s.docs.length === PAGE ? s.docs[s.docs.length - 1] : null };
}
export async function postDrop(uid: string, body: string, tag: Topic) {
  const [{ db }, f] = await fs();
  const id = token(20), b = f.writeBatch(db);
  b.set(f.doc(db, 'drops', id), { body: body.trim(), tag, at: f.serverTimestamp(), replies: 0, hidden: false });
  b.set(f.doc(db, 'dropOwners', id), { uid });
  await b.commit();
  return id;
}
export async function myDropIds(uid: string) {
  const [{ db }, f] = await fs();
  return (await f.getDocs(f.query(f.collection(db, 'dropOwners'), f.where('uid', '==', uid), f.limit(100)))).docs.map((d) => d.id);
}
export async function loadReplies(did: string): Promise<Reply[]> {
  const [{ db }, f] = await fs();
  const s = await f.getDocs(f.query(f.collection(db, 'drops', did, 'replies'), f.where('hidden', '==', false), f.limit(100)));
  return s.docs.map((d) => { const x = d.data({ serverTimestamps: 'estimate' }); return { id: d.id, by: x.by, name: x.name, ref: x.ref, text: x.text, at: ms(x.at) || Date.now(), helped: x.helped ?? 0 }; })
    .sort((a, b) => b.helped - a.helped || a.at - b.at);
}
export async function reply(uid: string, name: string, did: string, ref: string, text: string) {
  const [{ db }, f] = await fs();
  const rid = token(20);
  await f.runTransaction(db, async (t) => {
    const d = await t.get(f.doc(db, 'drops', did));
    t.set(f.doc(db, 'drops', did, 'replies', rid), { by: uid, name, ref, text: text.trim(), at: f.serverTimestamp(), helped: 0, hidden: false });
    t.update(f.doc(db, 'drops', did), { replies: (d.data()?.replies ?? 0) + 1, last: rid });
  });
}
export async function markHelped(uid: string, did: string, rid: string) {
  const [{ db }, f] = await fs();
  const mine = f.doc(db, 'drops', did, 'replies', rid, 'helped', uid);
  return f.runTransaction(db, async (t) => {
    if ((await t.get(mine)).exists()) return false;
    const r = await t.get(f.doc(db, 'drops', did, 'replies', rid));
    t.set(mine, { at: f.serverTimestamp() });
    t.update(f.doc(db, 'drops', did, 'replies', rid), { helped: (r.data()?.helped ?? 0) + 1 });
    return true;
  });
}
/** How many people my replies have helped, in total (CON-060 "Your Verse Drop helped 12 people"). */
export async function helpedTotal(uid: string) {
  const [{ db }, f] = await fs();
  const s = await f.getDocs(f.query(f.collectionGroup(db, 'replies'), f.where('by', '==', uid), f.limit(200)));
  return s.docs.reduce((n, d) => n + (d.data().helped ?? 0), 0);
}

// ---- Prayer Room (CON-008)
export async function roomCounts(ids: string[]) {
  const [{ db }, f] = await fs();
  const got = await Promise.all(ids.map((id) => f.getDoc(f.doc(db, 'room', id)).catch(() => null)));
  return Object.fromEntries(ids.map((id, i) => [id, (got[i]?.data()?.n as number) ?? 0]));
}
/** Returns false when this person was already signed up for the hour (on another device, say). */
export async function joinSlot(uid: string, slot: string) {
  const [{ db }, f] = await fs();
  return f.runTransaction(db, async (t) => {
    const mine = f.doc(db, 'room', slot, 'in', uid), s = await t.get(f.doc(db, 'room', slot));
    if ((await t.get(mine)).exists()) return false;
    t.set(mine, { at: f.serverTimestamp() });
    if (s.exists()) t.update(s.ref, { n: (s.data().n ?? 0) + 1 }); else t.set(s.ref, { n: 1 });
    return true;
  });
}
export async function leaveSlot(uid: string, slot: string) {
  const [{ db }, f] = await fs();
  await f.runTransaction(db, async (t) => {
    const mine = f.doc(db, 'room', slot, 'in', uid), s = await t.get(f.doc(db, 'room', slot));
    if (!(await t.get(mine)).exists() || !s.exists()) return;
    t.delete(mine); t.update(s.ref, { n: Math.max(0, (s.data().n ?? 1) - 1) });
  });
}
