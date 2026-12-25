// Study together on Firestore (free Spark plan, no Cloud Functions). firestore.rules enforce everything here.
// COST_FLAG: Firestore reads, 50,000 a day free. The feed listens to the newest 30 shares, and 30 more each time
// someone asks for older ones; comments load only when opened;
// a study listens to its own items; a quiet room costs one write and one read per person, with no heartbeat.
import { cloud } from '../cloud';
import { token } from '../chat';
import { LEFT, type Chair, type Goal, type GroupStudy, type Share, type Shared } from './together';
import type { Length, Level } from './session';

const fs = () => Promise.all([cloud(), import('firebase/firestore')]);
const ms = (t: unknown) => (t as { toMillis?: () => number })?.toMillis?.() ?? Date.now();
const EST = { serverTimestamps: 'estimate' } as const;
type Snap = { id: string; data: (o?: typeof EST) => Record<string, unknown> };
const toShared = (d: Snap) => { const x = d.data(EST); return { ...x, id: d.id, at: ms(x.at), ...(x.kind === 'share' ? { amens: x.amens ?? [], prayed: x.prayed ?? [] } : {}) } as unknown as Shared; };
const toStudy = (d: Snap) => { const x = d.data(EST); return { ...x, id: d.id, at: ms(x.at) } as unknown as GroupStudy; };
type Off = () => void;

// ---- Feed (STU-102) and everything written on a share or a study
export const FEED_PAGE = 30, STUDY_PAGE = 12;
export async function watchFeed(gid: string, cb: (s: Share[]) => void, fail: Off, max = FEED_PAGE): Promise<Off> {
  const [{ db }, f] = await fs();
  return f.onSnapshot(f.query(f.collection(db, 'groups', gid, 'shared'), f.where('kind', '==', 'share'), f.orderBy('at', 'desc'), f.limit(max)), (s) => cb(s.docs.map(toShared) as Share[]), fail);
}
/** Comments on one share, or the questions, notes and links of one study. Oldest first. */
export async function watchOn(gid: string, on: string, cb: (s: Shared[]) => void, fail: Off): Promise<Off> {
  const [{ db }, f] = await fs();
  return f.onSnapshot(f.query(f.collection(db, 'groups', gid, 'shared'), f.where('on', '==', on), f.limit(300)), (s) => cb(s.docs.map(toShared).sort((a, b) => a.at - b.at)), fail);
}
type New = { kind: 'share'; what: Share['what']; ref?: string; text: string } | { kind: 'comment' | 'question'; on: string; text: string } | { kind: 'note'; on: string; icon: string; text: string } | { kind: 'link'; on: string; a: string; b: string; text: string };
export async function put(gid: string, uid: string, item: New): Promise<string> {
  const [{ db }, f] = await fs();
  const id = token(20), { ref, ...rest } = item as New & { ref?: string };
  await f.setDoc(f.doc(db, 'groups', gid, 'shared', id), { ...rest, ...(ref ? { ref } : {}), text: item.text.trim(), from: uid, at: f.serverTimestamp() });
  return id;
}
/** "Amen" (STU-102) and "I prayed" (STU-104), and taking either back. */
export async function mark(gid: string, id: string, uid: string, what: 'amens' | 'prayed', on: boolean) {
  const [{ db }, f] = await fs();
  await f.updateDoc(f.doc(db, 'groups', gid, 'shared', id), { [what]: on ? f.arrayUnion(uid) : f.arrayRemove(uid) });
}
/** Take something back. A share takes the comments under it along. False if those couldn't be seen, because I've left. */
export async function takeBack(gid: string, item: Pick<Shared, 'id' | 'kind'>): Promise<boolean> {
  const [{ db }, f] = await fs();
  const all = f.collection(db, 'groups', gid, 'shared');
  let seen = true;
  // Someone who has left the group can't see the comments any more, but can still delete their own share.
  const under = item.kind === 'share' ? await f.getDocsFromServer(f.query(all, f.where('on', '==', item.id))).then((s) => s.docs).catch((e) => { if (!denied(e)) throw e; seen = false; return []; }) : [];
  // One by one, because the rules keep other people's comments once a reported group is closing. That must not stop the rest.
  for (let i = 0; i < under.length; i += 10) await Promise.all(under.slice(i, i + 10).map((d) => f.deleteDoc(d.ref).catch((e) => { if (!denied(e)) throw e; seen = false; })));
  await f.deleteDoc(f.doc(all, item.id));
  return seen;
}

// ---- Group study (STU-018)
export async function watchStudies(gid: string, cb: (s: GroupStudy[]) => void, fail: Off, max = STUDY_PAGE): Promise<Off> {
  const [{ db }, f] = await fs();
  return f.onSnapshot(f.query(f.collection(db, 'groups', gid, 'studies'), f.orderBy('at', 'desc'), f.limit(max)), (s) => cb(s.docs.map(toStudy)), fail);
}
export async function watchStudy(gid: string, sid: string, cb: (s: GroupStudy | null) => void, fail: Off): Promise<Off> {
  const [{ db }, f] = await fs();
  return f.onSnapshot(f.doc(db, 'groups', gid, 'studies', sid), (d) => cb(d.exists() ? toStudy(d) : null), fail);
}
export async function startStudy(gid: string, uid: string, o: { ref: string; length: Length; level: Level }) {
  const [{ db }, f] = await fs();
  const id = token(20);
  await f.setDoc(f.doc(db, 'groups', gid, 'studies', id), { ...o, leader: uid, step: 0, at: f.serverTimestamp() });
  return id;
}
/** The leader turns the page, or marks the note that holds the map up. */
export async function lead(gid: string, sid: string, change: { step?: number; key?: string }) {
  const [{ db }, f] = await fs();
  await f.updateDoc(f.doc(db, 'groups', gid, 'studies', sid), { ...change, at: f.serverTimestamp() });
}
export async function endStudy(gid: string, sid: string) {
  const [{ db }, f] = await fs();
  await f.updateDoc(f.doc(db, 'groups', gid, 'studies', sid), { leader: '' });
}
/** Pick up a study its leader has left (`uid`), or end it (''). */
export async function takeOver(gid: string, sid: string, uid: string) {
  const [{ db }, f] = await fs();
  await f.updateDoc(f.doc(db, 'groups', gid, 'studies', sid), { leader: uid, at: f.serverTimestamp() });
}

// ---- Group goals (STU-103)
export async function watchGoals(gid: string, cb: (g: Goal[]) => void, fail: Off): Promise<Off> {
  const [{ db }, f] = await fs();
  return f.onSnapshot(f.query(f.collection(db, 'groups', gid, 'goals'), f.limit(66)), (s) => cb(s.docs.map((d) => { const x = d.data(EST); return { book: x.book, total: x.total, read: x.read, at: ms(x.at) }; }).sort((a, b) => b.at - a.at)), fail);
}
/** Starting a book that is already going changes nothing, even from two phones at once: progress is never wiped. */
export async function startGoal(gid: string, book: string, total: number) {
  const [{ db }, f] = await fs();
  const ref = f.doc(db, 'groups', gid, 'goals', book);
  await f.runTransaction(db, async (t) => { if (!(await t.get(ref)).exists()) t.set(ref, { book, total, read: [], at: f.serverTimestamp() }); });
}
export async function tickGoal(gid: string, book: string, chapter: number, read: boolean) {
  const [{ db }, f] = await fs();
  await f.updateDoc(f.doc(db, 'groups', gid, 'goals', book), { read: read ? f.arrayUnion(chapter) : f.arrayRemove(chapter) });
}
export async function dropGoal(gid: string, book: string) {
  const [{ db }, f] = await fs();
  await f.deleteDoc(f.doc(db, 'groups', gid, 'goals', book));
}

// ---- The quiet room (STU-107)
export async function watchQuiet(gid: string, cb: (c: Chair[]) => void, fail: Off): Promise<Off> {
  const [{ db }, f] = await fs();
  return f.onSnapshot(f.collection(db, 'groups', gid, 'quiet'), (s) => cb(s.docs.map((d) => ({ uid: d.id, until: ms(d.data().until) }))), fail);
}
export async function sitDown(gid: string, uid: string, mins: number) {
  const [{ db }, f] = await fs();
  const until = Date.now() + mins * 60_000;
  await f.setDoc(f.doc(db, 'groups', gid, 'quiet', uid), { at: f.serverTimestamp(), until: f.Timestamp.fromMillis(until) });
  return until;
}
/** Get up. Also clears a chair whose time has passed. */
export async function getUp(gid: string, uid: string) {
  const [{ db }, f] = await fs();
  await f.deleteDoc(f.doc(db, 'groups', gid, 'quiet', uid));
}

// ---- Leaving, exporting and deleting (LEG-005, POPIA s.23 and s.24)
/** Until these rules are deployed the live project refuses these paths. Nothing can have been written there either, so a
 *  refusal means "nothing here", and must never stop someone leaving a group or deleting their account. Any other
 *  failure (no signal, a missing index) is still an error, because then there may be something left. Not for the quiet
 *  room: someone who may not look in there can still have a chair (see `clearChair`). */
const denied = (e: unknown) => (e as { code?: string })?.code === 'permission-denied';
const orNone = async <T,>(q: Promise<T[]>): Promise<T[]> => { try { return await q; } catch (e) { if (denied(e)) return []; throw e; } };

type Ref = import('firebase/firestore').DocumentReference;
type Save = (step: (w: { update(r: Ref, x: Record<string, unknown>): unknown; delete(r: Ref): unknown }) => void) => Promise<void>;
class BackIn extends Error {}
/** One small write. With `out`, it only goes through while that person is still out of that group: if they came back on
 *  another phone, what they do there now is theirs to keep, and an old leave must not clear it. */
async function saver(out?: { gid: string; uid: string }): Promise<Save> {
  const [{ db }, f] = await fs();
  if (!out) return async (step) => { const b = f.writeBatch(db); step(b); await b.commit(); } /* an empty one sends nothing */;
  return (step) => f.runTransaction(db, async (t) => {
    if ((await t.get(f.doc(db, 'groups', out.gid))).data()?.memberIds?.includes(out.uid)) throw new BackIn();
    step(t);
  });
}
/** Take my name off a study I lead, and let someone else pick it up. Rules from before this was added only know how to end
 *  one, and leaving must work with those too. */
async function handBack(ref: Ref, uid: string, save: Save) {
  const f = await import('firebase/firestore');
  try {
    try { await save((w) => w.update(ref, { leader: LEFT })); } catch (e) { if (!denied(e)) throw e; await save((w) => w.update(ref, { leader: '' })); }
  } catch (e) {
    // Refused, but someone may have taken it over just now, or it is gone. Then my name is off it, which is all this is for.
    if (!denied(e) && (e as { code?: string })?.code !== 'not-found') throw e;
    if ((await f.getDocsFromServer(f.query(ref.parent, f.where('leader', '==', uid)))).docs.some((d) => d.id === ref.id)) throw e;
  }
}
/** Shares go last: taking one back clears the comments under it, and one of those may be my own. */
const sharesLast = <T extends { data: () => Record<string, unknown> }>(docs: T[]) => [...docs].sort((a, b) => Number(a.data().kind === 'share') - Number(b.data().kind === 'share'));
/** Everything this person put in Study together: Amens, prayers, words, and their name on studies they lead. In one group,
 *  or in every group they were ever in. The rules allow all of it after leaving too. Reads come from the server: what the
 *  phone happens to have saved could miss something, and "all gone" has to be true. False if comments under a share of
 *  theirs couldn't be seen, and so may still be stored. `out`: they have left this group, and what was added after `until` stays. */
async function clearMine(uid: string, gid?: string, out?: { until: number; newer?: number; shareGoes?: () => void }): Promise<boolean> {
  const [{ db }, f] = await fs();
  const all = (name: 'shared' | 'studies') => gid ? f.collection(db, 'groups', gid, name) : f.collectionGroup(db, name);
  const find = (q: import('firebase/firestore').Query) => orNone(f.getDocsFromServer(q).then((s) => s.docs));
  const save = await saver(out && gid ? { gid, uid } : undefined);
  await save(() => {}); // still out? Asked before looking, so "nothing found" is also true once they're out
  let seen = true;
  const older = <T extends { data: () => Record<string, unknown> }>(docs: T[]) => !out ? docs : docs.filter((d) => { const at = ms(d.data().at); if (at > out.until) out.newer = Math.max(at, out.newer ?? 0); return at <= out.until; });
  for (const what of ['amens', 'prayed'] as const) for (const d of older(await find(f.query(all('shared'), f.where(what, 'array-contains', uid))))) await save((w) => w.update(d.ref, { [what]: f.arrayRemove(uid) }));
  for (const d of sharesLast(older(await find(f.query(all('shared'), f.where('from', '==', uid)))))) {
    if (!out) seen = await takeBack(d.ref.parent.parent!.id, { id: d.id, kind: d.data().kind }) && seen;
    else { if (d.data().kind === 'share') { seen = false; out.shareGoes?.(); } await save((w) => w.delete(d.ref)); } // from outside, the comments can't be seen
  }
  for (const d of await find(f.query(all('studies'), f.where('leader', '==', uid)))) await handBack(d.ref, uid, save);
  return seen;
}
/** For someone who wants to take it all with them, before they leave. */
export const takeAllBack = (gid: string, uid: string) => clearMine(uid, gid);
/** The last look, once they are out and nothing can be added: until then, another phone they are signed in on still could.
 *  'back' means they are in the group again, so it stopped. 'replies' means a late share went, but comments on it may be stored.
 *  A number means something added after `until` was left alone: the time of the newest. `shareGoes`: called before a late share is deleted, so a look that is cut off can still say so. Studies they lead are always handed back: nobody leads from outside. */
export async function finishLeaving(gid: string, uid: string, until = Infinity, shareGoes?: () => void): Promise<'clear' | 'replies' | 'back' | number> {
  const out: { until: number; newer?: number; shareGoes?: () => void } = { until, shareGoes };
  try { const seen = await clearMine(uid, gid, out); return out.newer ?? (seen ? 'clear' : 'replies'); } catch (e) { if (e instanceof BackIn) return 'back'; throw e; }
}
/** Once out: a study I picked up again on another phone while leaving. Nobody can lead from outside, so this is the last word. */
export async function handBackLeft(gid: string, uid: string) {
  const [{ db }, f] = await fs(), save = await saver({ gid, uid });
  for (const d of (await f.getDocsFromServer(f.query(f.collection(db, 'groups', gid, 'studies'), f.where('leader', '==', uid)))).docs) await handBack(d.ref, uid, save);
}
/** My chair in the quiet room, for whoever may not look in there. Nobody can leave while theirs is stored, and someone from
 *  before chat went adults-only may still have one. Refused only by rules from before there were chairs. In a
 *  transaction, because without a signal that fails, where a plain delete would keep the person waiting. */
export async function clearChair(gid: string, uid: string) {
  const [{ db }, f] = await fs();
  await f.runTransaction(db, async (t) => { t.delete(f.doc(db, 'groups', gid, 'quiet', uid)); }).catch((e) => { if (!denied(e)) throw e; });
}
/** What the leave itself must clear: whether I have a chair in the quiet room, and the studies I lead. Changes nothing for
 *  anyone who may use the room. */
export async function beforeLeaving(gid: string, uid: string): Promise<{ seated: boolean; led: Ref[] }> {
  const [{ db }, f] = await fs();
  const led = await orNone(f.getDocsFromServer(f.query(f.collection(db, 'groups', gid, 'studies'), f.where('leader', '==', uid))).then((s) => s.docs.map((d) => d.ref)));
  try { return { led, seated: (await f.getDocFromServer(f.doc(db, 'groups', gid, 'quiet', uid))).exists() }; }
  catch (e) { if (!denied(e)) throw e; await clearChair(gid, uid); return { led, seated: false }; } // refused is not "no chair"
}
export async function exportTogether(uid: string) {
  const [{ db }, f] = await fs();
  const all = f.collectionGroup(db, 'shared');
  const find = (q: import('firebase/firestore').Query) => orNone(f.getDocs(q).then((s) => s.docs));
  const [mine, amens, prayed] = await Promise.all([find(f.query(all, f.where('from', '==', uid))), find(f.query(all, f.where('amens', 'array-contains', uid))), find(f.query(all, f.where('prayed', 'array-contains', uid)))]);
  // My own words in full. For Amen and prayers only which share it was: the words in it are someone else's.
  return { shared: mine.map((d) => ({ group: d.ref.parent.parent?.id, kind: d.data().kind, text: d.data().text, ref: d.data().ref })), amens: amens.map((d) => d.ref.path), prayedFor: prayed.map((d) => d.ref.path) };
}
/** Everything this person put in Study together, in every group, including ones they have left. */
export const deleteTogether = (uid: string) => clearMine(uid);
