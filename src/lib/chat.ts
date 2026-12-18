// Partners (1 on 1) and Circles (up to 12): STU-100, STU-104. Teen safety: SAFE-004, LEG-004 (decision 18 Dec 2026).
// Everything here is in Firestore, never in usePersist, so chat and birth dates never land in a personal backup.
// firestore.rules enforce every safety rule; the app checks the same things only to explain them kindly.
// COST_FLAG: free-plan Firestore allows 50,000 reads a day. Threads load the last 100 messages only.
import { cloud } from './cloud';

export type Profile = { by: number; bm: number; name: string };
export type Group = { id: string; kind: 'partner' | 'circle'; name: string; church: string; owner: string; memberIds: string[]; names: Record<string, string>; teens: string[]; watchers: string[]; parents: Record<string, string> };
export type Message = { id: string; from: string; text: string; at: number; ref?: string; hidden?: boolean };
export type Sanction = { kind: 'warn' | 'suspend' | 'ban' | 'lifted'; until?: number; reason: string };
export type Guardian = { parent: string; teenName: string };
export type Request = { id: string; teen: string; gid: string; parent: string; teenName: string };

export const CAP = { partner: 2, circle: 12 } as const;

export function ageOn(p: Pick<Profile, 'by' | 'bm'>, now = new Date()) {
  return now.getFullYear() - p.by - (now.getMonth() + 1 < p.bm ? 1 : 0);
}
export const isTeen = (p: Profile) => ageOn(p) < 18;

/** SAFE-003: the same pattern the rules refuse. Phone numbers and bank account numbers are long digit runs. */
export const BLOCKED = /\d[\d .()/-]{7,}\d/;
export const blockedReason = (text: string) => BLOCKED.test(text) ? 'Numbers that look like a phone or bank account can\'t be sent in chat. It keeps everyone safe from scams.' : '';

/** A long random id. The group's id is its invite. */
export function token(n = 20) {
  const a = crypto.getRandomValues(new Uint8Array(n));
  return Array.from(a, (b) => 'abcdefghijkmnpqrstuvwxyz23456789'[b % 32]).join('');
}
export const inviteLink = (gid: string, origin = location.origin) => `${origin}/connect/partners?join=${gid}`;
export const parentLink = (t: string, origin = location.origin) => `${origin}/connect/partners?parent=${t}`;

const fs = () => Promise.all([cloud(), import('firebase/firestore')]);
const asGroup = (id: string, d: Record<string, unknown>) => ({ parents: {}, ...d, id }) as Group;

export async function getProfile(uid: string) {
  const [{ db }, f] = await fs();
  const s = await f.getDoc(f.doc(db, 'profiles', uid));
  return s.exists() ? (s.data() as Profile) : null;
}
export async function createProfile(uid: string, p: Profile) {
  const [{ db }, f] = await fs();
  await f.setDoc(f.doc(db, 'profiles', uid), p);
}

export async function getGuardian(teen: string) {
  const [{ db }, f] = await fs();
  const s = await f.getDoc(f.doc(db, 'guardians', teen));
  return s.exists() ? (s.data() as Guardian) : null;
}
export async function makeParentLink(uid: string, name: string) {
  const [{ db }, f] = await fs();
  const t = token();
  await f.setDoc(f.doc(db, 'links', t), { teen: uid, name });
  return t;
}
export async function readParentLink(t: string) {
  const [{ db }, f] = await fs();
  const s = await f.getDoc(f.doc(db, 'links', t));
  return s.exists() ? (s.data() as { teen: string; name: string }) : null;
}
export async function acceptParentLink(parent: string, t: string) {
  const link = await readParentLink(t);
  if (!link) throw new Error('gone');
  const [{ db }, f] = await fs();
  const b = f.writeBatch(db); // the link works once
  b.set(f.doc(db, 'guardians', link.teen), { parent, token: t, teenName: link.name });
  b.delete(f.doc(db, 'links', t));
  await b.commit();
  return link;
}
export async function myTeens(parent: string) {
  const [{ db }, f] = await fs();
  const s = await f.getDocs(f.query(f.collection(db, 'guardians'), f.where('parent', '==', parent)));
  return s.docs.map((d) => ({ teen: d.id, ...(d.data() as Guardian) }));
}

/** Adults start groups. Teens join them with a parent's yes (decision 18 Dec 2026). */
export async function createGroup(uid: string, me: Profile, kind: Group['kind'], name: string, church: string) {
  const [{ db }, f] = await fs();
  const id = token();
  await f.setDoc(f.doc(db, 'groups', id), {
    kind, name: name.trim(), church: church.trim(), owner: uid, memberIds: [uid], names: { [uid]: me.name },
    teens: [], watchers: [], parents: {}, at: f.serverTimestamp(),
  });
  return id;
}
export async function getGroup(gid: string) {
  const [{ db }, f] = await fs();
  const s = await f.getDoc(f.doc(db, 'groups', gid));
  return s.exists() ? asGroup(s.id, s.data()) : null;
}
export async function watchGroups(uid: string, field: 'memberIds' | 'watchers', cb: (g: Group[]) => void, fail: () => void) {
  const [{ db }, f] = await fs();
  return f.onSnapshot(f.query(f.collection(db, 'groups'), f.where(field, 'array-contains', uid)),
    (s) => cb(s.docs.map((d) => asGroup(d.id, d.data()))), fail);
}

/** Why this person can't join yet, in plain words, or '' if they can. The rules check all of it again. */
export function joinBlock(g: Group, uid: string, me: Profile, guardian: Guardian | null, approved: boolean) {
  if (g.memberIds.includes(uid)) return '';
  if (g.memberIds.length >= CAP[g.kind]) return g.kind === 'partner' ? 'This partnership already has two people.' : 'This Circle is full. Twelve is the most.';
  if (!isTeen(me)) return g.teens.length ? 'A teen is in this group, so it\'s closed to new adults. Ask whoever invited you to start a new Circle that includes you.' : '';
  if (!g.church) return 'Teens can join church groups only, and this one has no church named.';
  if (!guardian) return 'Link a parent or guardian first.';
  if (!approved) return 'Waiting for your parent or guardian to say yes.';
  return '';
}

export async function joinGroup(g: Group, uid: string, me: Profile, guardian: Guardian | null) {
  const [{ db }, f] = await fs();
  const ref = f.doc(db, 'groups', g.id);
  const base = { memberIds: f.arrayUnion(uid), [`names.${uid}`]: me.name };
  if (!isTeen(me) || !guardian) { await f.updateDoc(ref, base); return; }
  const b = f.writeBatch(db); // joining uses up the parent's yes, so a removed teen can't walk back in
  b.update(ref, { ...base, teens: f.arrayUnion(uid), watchers: f.arrayUnion(guardian.parent), [`parents.${uid}`]: guardian.parent });
  b.delete(f.doc(db, 'approvals', `${uid}_${g.id}`));
  await b.commit();
}
/** Takes one person out. A teen's parent stops watching once none of their teens is left (SAFE-004). */
async function takeOut(gid: string, who: string) {
  const [{ db }, f] = await fs();
  const g = await getGroup(gid);
  if (!g) return;
  const parent = g.parents[who];
  const others = g.teens.filter((t) => t !== who);
  const stillWatching = !!parent && (others.some((t) => g.parents[t] === parent) || others.some((t) => !(t in g.parents)));
  await f.updateDoc(f.doc(db, 'groups', gid), {
    memberIds: f.arrayRemove(who), teens: f.arrayRemove(who), [`names.${who}`]: f.deleteField(), [`parents.${who}`]: f.deleteField(),
    ...(parent && !stillWatching ? { watchers: f.arrayRemove(parent) } : {}),
  });
}
export const leaveGroup = (gid: string, uid: string) => takeOut(gid, uid);
export const removeTeen = (gid: string, teen: string) => takeOut(gid, teen);

export async function askParent(uid: string, gid: string, me: Profile, guardian: Guardian) {
  const [{ db }, f] = await fs();
  await f.setDoc(f.doc(db, 'requests', `${uid}_${gid}`), { teen: uid, gid, parent: guardian.parent, teenName: me.name, at: f.serverTimestamp() });
}
export async function isApproved(uid: string, gid: string) {
  const [{ db }, f] = await fs();
  try { return (await f.getDoc(f.doc(db, 'approvals', `${uid}_${gid}`))).exists(); } catch { return false; }
}
export async function hasAsked(uid: string, gid: string) {
  const [{ db }, f] = await fs();
  try { return (await f.getDoc(f.doc(db, 'requests', `${uid}_${gid}`))).exists(); } catch { return false; }
}
export async function watchRequests(parent: string, cb: (r: Request[]) => void, fail: () => void) {
  const [{ db }, f] = await fs();
  return f.onSnapshot(f.query(f.collection(db, 'requests'), f.where('parent', '==', parent)),
    (s) => cb(s.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Request, 'id'>) }))), fail);
}
/** The approval pins the exact members the parent saw, so nobody can slip in between yes and joining. */
export async function approve(r: Request, members: string[]) {
  const [{ db }, f] = await fs();
  await f.setDoc(f.doc(db, 'approvals', r.id), { teen: r.teen, gid: r.gid, parent: r.parent, members });
  await f.deleteDoc(f.doc(db, 'requests', r.id));
}
export async function decline(r: Request) {
  const [{ db }, f] = await fs();
  await f.deleteDoc(f.doc(db, 'requests', r.id));
}

export async function watchMessages(gid: string, cb: (m: Message[]) => void, fail: () => void) {
  const [{ db }, f] = await fs();
  const q = f.query(f.collection(db, 'groups', gid, 'messages'), f.orderBy('at', 'desc'), f.limit(100));
  return f.onSnapshot(q, (s) => cb(s.docs.map((d) => {
    const x = d.data({ serverTimestamps: 'estimate' }) as { from: string; text: string; at: { toMillis(): number }; ref?: string; hidden?: boolean };
    return { id: d.id, from: x.from, text: x.text, ref: x.ref, hidden: x.hidden, at: x.at?.toMillis?.() ?? Date.now() };
  }).reverse()), fail);
}
export async function send(gid: string, uid: string, text: string, ref?: string) {
  const [{ db }, f] = await fs();
  await f.addDoc(f.collection(db, 'groups', gid, 'messages'), { from: uid, text, at: f.serverTimestamp(), ...(ref ? { ref } : {}) });
}
export async function unsend(gid: string, mid: string) {
  const [{ db }, f] = await fs();
  await f.deleteDoc(f.doc(db, 'groups', gid, 'messages', mid));
}
export const REPORT_REASONS = ['Harassment or bullying', 'Something sexual', 'Asking to meet or move to another app', 'Scam or money', 'Hate speech', 'Violence or threats', 'Self-harm worry', 'Something else'] as const;
/** SAFE-002: the urgent queue covers child safety, violence and self-harm. Must match urgentReason() in firestore.rules. */
export const URGENT_REASONS: readonly string[] = ['Something sexual', 'Asking to meet or move to another app', 'Violence or threats', 'Self-harm worry'];
export async function report(by: string, gid: string, m: Message, reason: string) {
  const [{ db }, f] = await fs();
  const b = f.writeBatch(db); // the report, and the group opened to moderators until they close the case
  b.set(f.doc(f.collection(db, 'reports')), { by, gid, mid: m.id, about: m.from, text: m.text, reason: (REPORT_REASONS as readonly string[]).includes(reason) ? reason : 'Something else', at: f.serverTimestamp(), status: 'open', priority: URGENT_REASONS.includes(reason) ? 'urgent' : 'normal' });
  b.set(f.doc(db, 'cases', gid), { at: f.serverTimestamp(), open: true });
  await b.commit();
}
/** This person's own warning, suspension or ban, if any (SAFE-005). */
export async function mySanction(uid: string): Promise<Sanction | null> {
  const [{ db }, f] = await fs();
  try {
    const s = await f.getDoc(f.doc(db, 'sanctions', uid));
    if (!s.exists()) return null;
    const d = s.data() as { kind: Sanction['kind']; until?: { toMillis(): number }; reason: string };
    return { kind: d.kind, reason: d.reason, until: d.until?.toMillis() };
  } catch { return null; }
}
export const blocks = (s: Sanction | null, now = Date.now()) => !!s && (s.kind === 'ban' || (s.kind === 'suspend' && (s.until ?? 0) > now));

/** LEG-005: what Verse holds about this person in chat, for the "download my data" file. */
export async function exportChat(uid: string) {
  const [{ db }, f] = await fs();
  const profile = await getProfile(uid);
  const groups = (await f.getDocs(f.query(f.collection(db, 'groups'), f.where('memberIds', 'array-contains', uid)))).docs.map((d) => ({ id: d.id, name: d.data().name, kind: d.data().kind }));
  const mine = (await f.getDocs(f.query(f.collectionGroup(db, 'messages'), f.where('from', '==', uid)))).docs.map((d) => ({ group: d.ref.parent.parent?.id, text: d.data().text, ref: d.data().ref }));
  return { profile, groups, messages: mine };
}
/** LEG-005 / POPIA s.24: remove this person's chat data before the account goes. */
export async function deleteChat(uid: string) {
  // Someone who never set up chat has nothing here, and must never be blocked from deleting their account.
  if (!(await getProfile(uid).catch(() => null))) return;
  const [{ db }, f] = await fs();
  for (const d of (await f.getDocs(f.query(f.collectionGroup(db, 'messages'), f.where('from', '==', uid)))).docs) await f.deleteDoc(d.ref);
  for (const d of (await f.getDocs(f.query(f.collection(db, 'groups'), f.where('memberIds', 'array-contains', uid)))).docs) {
    if (d.data().owner === uid && d.data().memberIds.length === 1) await f.deleteDoc(d.ref); else await leaveGroup(d.id, uid);
  }
  // A parent leaving Verse takes their teens out of the groups they watch: nobody would be left to oversee them.
  const teens = await myTeens(uid);
  for (const d of (await f.getDocs(f.query(f.collection(db, 'groups'), f.where('watchers', 'array-contains', uid)))).docs) {
    for (const t of teens) if ((d.data().teens as string[]).includes(t.teen)) await removeTeen(d.id, t.teen);
  }
  for (const t of teens) await f.deleteDoc(f.doc(db, 'guardians', t.teen));
  // Links, requests and approvals, whether this person is the teen or the parent in them.
  for (const [c, field] of [['links', 'teen'], ['requests', 'teen'], ['approvals', 'teen'], ['requests', 'parent'], ['approvals', 'parent']] as const) {
    for (const d of (await f.getDocs(f.query(f.collection(db, c), f.where(field, '==', uid)))).docs) await f.deleteDoc(d.ref);
  }
  const b = f.writeBatch(db); // an empty marker stops the profile being re-made with a new birth date
  if ((await getGuardian(uid).catch(() => null))) b.delete(f.doc(db, 'guardians', uid)); // a teen's own parent link
  b.delete(f.doc(db, 'profiles', uid));
  b.set(f.doc(db, 'profileGone', uid), {});
  await b.commit();
}
