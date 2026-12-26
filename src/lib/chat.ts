// Partners (1 on 1) and Circles (up to 12): STU-100, STU-104. Adults only, 18 and up (decision 18 Dec 2026).
// Everything here is in Firestore, never in usePersist, so chat and birth dates never land in a personal backup.
// firestore.rules enforce every safety rule; the app checks the same things only to explain them kindly.
// COST_FLAG: free-plan Firestore allows 50,000 reads a day. Threads load the last 100 messages only.
import { cloud } from './cloud';

export type Profile = { by: number; bm: number; name: string };
export type Group = { id: string; kind: 'partner' | 'circle'; name: string; church: string; owner: string; memberIds: string[]; names: Record<string, string>; closing?: boolean };
export type Message = { id: string; from: string; text: string; at: number; ref?: string; hidden?: boolean; kind?: 'nudge' | 'checkin' | 'pin' };
export type Sanction = { kind: 'warn' | 'suspend' | 'ban' | 'lifted'; until?: number; reason: string };

export const CAP = { partner: 2, circle: 12 } as const;

export function ageOn(p: Pick<Profile, 'by' | 'bm'>, now = new Date()) {
  return now.getFullYear() - p.by - (now.getMonth() + 1 < p.bm ? 1 : 0);
}
/** Partner chat is for adults (decision 18 Dec 2026). firestore.rules check the same age. */
export const ADULT = 18;
export const isAdult = (p: Profile) => ageOn(p) >= ADULT;

/** SAFE-003: the same pattern the rules refuse. Phone numbers and bank account numbers are long digit runs. */
export const BLOCKED = /\d[\d .()/-]{7,}\d/;
export const blockedReason = (text: string) => BLOCKED.test(text) ? 'Numbers that look like a phone or bank account can\'t be sent in chat. It keeps everyone safe from scams.' : '';

/** A long random id. The group's id is its invite. */
export function token(n = 20) {
  const a = crypto.getRandomValues(new Uint8Array(n));
  return Array.from(a, (b) => 'abcdefghijkmnpqrstuvwxyz23456789'[b % 32]).join('');
}
export const inviteLink = (gid: string, origin = location.origin) => `${origin}/connect/partners?join=${gid}`;

const fs = () => Promise.all([cloud(), import('firebase/firestore')]);
const asGroup = (id: string, d: Record<string, unknown>) => ({ ...d, id }) as Group;

export async function getProfile(uid: string) {
  const [{ db }, f] = await fs();
  const s = await f.getDoc(f.doc(db, 'profiles', uid));
  return s.exists() ? (s.data() as Profile) : null;
}
export async function createProfile(uid: string, p: Profile) {
  const [{ db }, f] = await fs();
  await f.setDoc(f.doc(db, 'profiles', uid), p);
}

/** Adults only (decision 18 Dec 2026). */
export async function createGroup(uid: string, me: Profile, kind: Group['kind'], name: string, church: string) {
  const [{ db }, f] = await fs();
  const id = token();
  await f.setDoc(f.doc(db, 'groups', id), {
    kind, name: name.trim(), church: church.trim(), owner: uid, memberIds: [uid], names: { [uid]: me.name },
    at: f.serverTimestamp(),
  });
  return id;
}
export async function getGroup(gid: string) {
  const [{ db }, f] = await fs();
  const s = await f.getDoc(f.doc(db, 'groups', gid));
  return s.exists() ? asGroup(s.id, s.data()) : null;
}
/** One group, live. `null` once it is gone. A phone with no signal can't tell gone from out of reach, so that is a failure. */
export async function watchGroup(gid: string, cb: (g: Group | null) => void, fail: () => void) {
  const [{ db }, f] = await fs();
  // Metadata too: when the signal comes back and the group is still missing, that is the only thing that changes.
  return f.onSnapshot(f.doc(db, 'groups', gid), { includeMetadataChanges: true }, (s) => { if (s.exists()) cb(asGroup(s.id, s.data())); else if (s.metadata.fromCache) fail(); else cb(null); }, fail);
}
export async function watchGroups(uid: string, cb: (g: Group[]) => void, fail: () => void) {
  const [{ db }, f] = await fs();
  return f.onSnapshot(f.query(f.collection(db, 'groups'), f.where('memberIds', 'array-contains', uid)),
    (s) => cb(s.docs.map((d) => asGroup(d.id, d.data()))), fail);
}

/** Why this person can't join yet, in plain words, or '' if they can. The rules check all of it again. */
export function joinBlock(g: Group, uid: string) {
  if (g.memberIds.includes(uid)) return '';
  if (g.closing || !g.memberIds.length) return 'This group has closed.';
  if (g.memberIds.length >= CAP[g.kind]) return g.kind === 'partner' ? 'This partnership already has two people.' : 'This Circle is full. Twelve is the most.';
  return '';
}

export async function joinGroup(g: Group, uid: string, me: Profile) {
  const [{ db }, f] = await fs();
  await f.updateDoc(f.doc(db, 'groups', g.id), { memberIds: f.arrayUnion(uid), [`names.${uid}`]: me.name });
}
const denied = (e: unknown) => (e as { code?: string })?.code === 'permission-denied';
/** The group as the server has it now, not as this phone last saw it. No signal is an error. Null once it is gone. */
export async function freshGroup(gid: string) {
  const [{ db }, f] = await fs();
  const s = await f.getDocFromServer(f.doc(db, 'groups', gid));
  return s.exists() ? asGroup(s.id, s.data()) : null;
}
/** Works through a list a page at a time until none are left. Each removal stands on its own, so stopping half-way loses
 *  nothing and starting again simply carries on. Returns how many went. It waits for the whole page, and a lost signal
 *  counts for more than a refusal: a refusal means "this stays", and that must not hide that something wasn't tried. */
export async function clearPages<T>(page: () => Promise<T[]>, remove: (x: T) => Promise<unknown>): Promise<number> {
  for (let n = 0; ;) { const xs = await page(); if (!xs.length) return n;
    const no = (await Promise.allSettled(xs.map(remove))).flatMap((r) => r.status === 'rejected' ? [r.reason] : []);
    if (no.length) throw no.find((e) => !denied(e)) ?? no[0];
    n += xs.length;
  }
}
/** What people wrote for the group. It may be evidence, so the rules hold it back while a report is open (SAFE-002). */
const WRITTEN = ['messages', 'shared'] as const;
/** The rest of a group: chairs in the quiet room, goals, and studies with who led them. */
const REST = ['quiet', 'goals', 'studies'] as const;
/** Clears a closed group. True if the rules refused any of it: it was reported, or this person is under 18 and may not
 *  read it. That stays stored, unreadable, for an admin. Read from the server, so a phone that lost its signal never takes
 *  "nothing saved here" for "nothing left"; it stops instead, to be picked up again. COST_FLAG: a read and a delete each. */
async function clearWritten(gid: string, uid: string): Promise<boolean> {
  const [{ db }, f] = await fs();
  let kept = false;
  await (await import('./content/partyCloud')).clearParty(gid); // MED-060: ids and times, nobody's words, so it is never kept
  for (const c of [...REST, ...WRITTEN]) await clearPages(async () => (await f.getDocsFromServer(f.query(f.collection(db, 'groups', gid, c), f.limit(50)))).docs, (d) => f.deleteDoc(d.ref)).catch(async (e) => {
    if (!denied(e)) throw e;
    kept = true;
    if (c === 'quiet') await (await import('./study/togetherCloud')).clearChair(gid, uid); // mine must go, or the rules keep the group open
  });
  return kept;
}
/** The last person out: shut the door, clear what was written, then delete the group and leave the marker that stops its
 *  id being used again. True once it is gone, also if my other phone got there first. False if the group changed. */
async function closeGroup(gid: string, uid: string): Promise<boolean> {
  const [{ db }, f] = await fs();
  const ref = f.doc(db, 'groups', gid);
  const ok = (write: Promise<void>) => write.then(() => true, (e) => { if (denied(e) || e?.code === 'not-found') return false; throw e; });
  if (!(await ok(f.updateDoc(ref, { closing: true })))) return !(await freshGroup(gid));
  // The rules live since 23 Dec 2026 only know an empty marker, so that is the second try.
  for (const mark of await clearWritten(gid, uid) ? [{ left: true }, {}] : [{}]) {
    const b = f.writeBatch(db);
    b.delete(ref); b.set(f.doc(db, 'groupGone', gid), mark);
    if (await ok(b.commit())) return true;
  }
  return !(await freshGroup(gid));
}
/** Leaves while others stay, decided and done in one step on the server. False if that would leave the group empty. */
async function stepOut(gid: string, uid: string): Promise<boolean> {
  const [{ db }, f] = await fs();
  const ref = f.doc(db, 'groups', gid);
  // STU-107, STU-018: my chair in the quiet room goes and the studies I lead are handed back in the same step, so nobody
  // leaves their name behind, and a leave that is called off changes nothing.
  const { seated, led } = await (await import('./study/togetherCloud')).beforeLeaving(gid, uid);
  const party = await (await import('./content/partyCloud')).leavingParty(gid, uid); // MED-060: my seat, requests and vote, in the same step
  const go = (step: (typeof party)[number], leader: '' | 'left') => f.runTransaction(db, async (t) => {
    const s = await t.get(ref);
    if (!s.exists() || leaving(asGroup(gid, s.data()), uid) !== 'leave') return false;
    const [getUp, ...now] = await Promise.all([step?.(t), ...led.map((r) => t.get(r))] as const);
    getUp?.();
    for (const x of now) if (x.data()?.leader === uid) t.update(x.ref, { leader });
    if (seated) t.delete(f.doc(db, 'groups', gid, 'quiet', uid));
    t.update(ref, { memberIds: f.arrayRemove(uid), [`names.${uid}`]: f.deleteField() });
    return true;
  });
  // The rules live since 23 Dec 2026 only know how to end a study, so that is the second try. Each is one whole step: refused, it did nothing.
  const ways = party.flatMap((step) => (led.length ? ['left', ''] as const : ['left'] as const).map((leader) => () => go(step, leader)));
  for (const way of ways.slice(0, -1)) try { return await way(); } catch (e) { if (!denied(e) && (e as { code?: string }).code !== 'not-found') throw e; }
  return ways[ways.length - 1]();
}
/** What leaving does: the last person out closes the group for good. Null if they aren't in it. */
export const leaving = (g: Group | null, uid: string) => !g?.memberIds.includes(uid) ? null : g.memberIds.length > 1 ? 'leave' : 'close';
/** `agreed` is what the person was told would happen. If the group has changed so that something else would, nothing is
 *  done and this says 'changed', so they can be asked again. Without it, whichever applies is done (deleting an account). */
export async function leaveGroup(gid: string, uid: string, agreed?: 'leave' | 'close'): Promise<'changed' | void> {
  for (let tries = 0; ; tries++) {
    const now = leaving(await freshGroup(gid), uid);
    if (!now) return;
    if (agreed && agreed !== now) return 'changed';
    try {
      if (now === 'close' ? await closeGroup(gid, uid) : await stepOut(gid, uid)) {
        // They are out, whatever happens next. If this fails, the group can still take the study over, and deleting the account clears the id.
        if (now === 'leave') await (await import('./study/togetherCloud')).handBackLeft(gid, uid).catch(() => {});
        return;
      }
      if (tries === 3) throw Object.assign(new Error('The group kept changing.'), { code: 'aborted' });
    } catch (e) { if (!denied(e) || tries === 3) throw e; } // refused because someone came or went just now: look again
  }
}

export async function watchMessages(gid: string, cb: (m: Message[]) => void, fail: () => void, newest = 100) {
  const [{ db }, f] = await fs();
  const q = f.query(f.collection(db, 'groups', gid, 'messages'), f.orderBy('at', 'desc'), f.limit(newest));
  return f.onSnapshot(q, (s) => cb(s.docs.map((d) => {
    const x = d.data({ serverTimestamps: 'estimate' }) as { from: string; text: string; at: { toMillis(): number }; ref?: string; hidden?: boolean; kind?: Message['kind'] };
    return { id: d.id, from: x.from, text: x.text, ref: x.ref, hidden: x.hidden, kind: x.kind, at: x.at?.toMillis?.() ?? Date.now() };
  }).reverse()), fail);
}
export async function send(gid: string, uid: string, text: string, ref?: string, kind?: Message['kind']) {
  const [{ db }, f] = await fs();
  await f.addDoc(f.collection(db, 'groups', gid, 'messages'), { from: uid, text, at: f.serverTimestamp(), ...(ref ? { ref } : {}), ...(kind ? { kind } : {}) });
}

/* STU-104: nudges and the weekly check-in question.
   PIPE-001: the lines below are app copy written in-house, status draft, not yet reviewed. Sources: Verse copy voice notes. */
export const NUDGES = [
  'How\'s the reading going? No judgement, just checking.',
  'Thinking of you today. What can I pray for?',
  'Still on for this week\'s chapter?',
] as const;
export const CHECKIN_QUESTIONS = [
  'What did you read this week, and what stuck with you?',
  'Where did reading get squeezed out this week? What got in the way?',
  'What\'s one thing you\'d like prayer for this week?',
  'Did anything you read surprise you, or annoy you a little?',
  'What\'s a question you\'re still chewing on?',
  'How are you really doing? The long answer, not "fine".',
  'Where did you see God at work this week, even in something small?',
  'What\'s one thing you want to do differently next week?',
  'Who\'s been on your mind lately, and how can we pray for them?',
  'What verse would you like to remember from this week?',
  'Was there a moment this week you wanted to give up? What happened?',
  'What are you thankful for right now?',
] as const;
const WEEK = 7 * 864e5, MONDAY = Date.UTC(1970, 0, 5);
/** Same question for the whole group all week, changing on Monday (UTC). */
export const weekOf = (now = Date.now()) => Math.floor((now - MONDAY) / WEEK);
export const checkinQuestion = (now = Date.now()) => CHECKIN_QUESTIONS[weekOf(now) % CHECKIN_QUESTIONS.length];
export const weekStart = (now = Date.now()) => MONDAY + weekOf(now) * WEEK;
/** One nudge per person per group every 12 hours, so it stays friendly. */
export const NUDGE_GAP = 12 * 36e5;
export const canNudge = (msgs: Pick<Message, 'from' | 'kind' | 'at'>[], uid: string, now = Date.now()) =>
  !msgs.some((m) => m.from === uid && m.kind === 'nudge' && now - m.at < NUDGE_GAP);
export async function unsend(gid: string, mid: string) {
  const [{ db }, f] = await fs();
  await f.deleteDoc(f.doc(db, 'groups', gid, 'messages', mid));
}
export const REPORT_REASONS = ['Harassment or bullying', 'Something sexual', 'Asking to meet or move to another app', 'Scam or money', 'Hate speech', 'Violence or threats', 'Self-harm worry', 'Something else'] as const;
/** SAFE-002: the urgent queue covers child safety, violence and self-harm. Must match urgentReason() in firestore.rules. */
export const URGENT_REASONS: readonly string[] = ['Something sexual', 'Asking to meet or move to another app', 'Violence or threats', 'Self-harm worry'];
/** `coll` says where it was said: the chat, or Study together. */
export async function report(by: string, gid: string, m: Pick<Message, 'id' | 'from' | 'text' | 'ref'> & { kind?: string }, reason: string, coll: 'messages' | 'shared' = 'messages') {
  const [{ db }, f] = await fs();
  const file = (more: object) => { const b = f.writeBatch(db); // the report, and the group opened to moderators until they close the case
  b.set(f.doc(f.collection(db, 'reports')), { by, gid, mid: m.id, about: m.from, text: m.text, reason: (REPORT_REASONS as readonly string[]).includes(reason) ? reason : 'Something else', at: f.serverTimestamp(), status: 'open', priority: URGENT_REASONS.includes(reason) ? 'urgent' : 'normal', ...(coll === 'shared' ? { coll } : {}), ...more });
  b.set(f.doc(db, 'cases', gid), { at: f.serverTimestamp(), open: true });
  return b.commit(); };
  if (!m.ref) return file({});
  // What it points to is evidence too: a verse, or the video and second of a pin. The rules live since 25 Dec 2026 don't
  // take that yet, so a report they refuse goes again without it. A report must never be lost.
  await file({ ref: m.ref, ...(m.kind === 'pin' && coll === 'messages' ? { kind: 'pin' } : {}) }).catch((e) => { if (!denied(e)) throw e; return file({}); });
}
const asSanction = (x: Record<string, unknown>): Sanction => { const d = x as { kind: Sanction['kind']; until?: { toMillis(): number }; reason: string }; return { kind: d.kind, reason: d.reason, until: d.until?.toMillis() }; };
/** The same, live, so a pause that is set or lifted while a screen is open shows there. No signal before the first answer is a failure. */
export async function watchSanction(uid: string, cb: (s: Sanction | null) => void, fail: () => void) {
  const [{ db }, f] = await fs();
  let sure = false;
  return f.onSnapshot(f.doc(db, 'sanctions', uid), { includeMetadataChanges: true }, (s) => {
    if (s.exists()) cb(asSanction(s.data())); else if (!s.metadata.fromCache) { sure = true; cb(null); } else if (!sure) fail();
  }, fail);
}
/** This person's own warning, suspension or ban, if any (SAFE-005). `null` means there is none; a look-up that fails throws, so nobody mistakes one for the other. */
export async function mySanction(uid: string): Promise<Sanction | null> {
  const [{ db }, f] = await fs();
  const s = await f.getDoc(f.doc(db, 'sanctions', uid));
  return s.exists() ? asSanction(s.data()) : null;
}
export const blocks = (s: Sanction | null, now = Date.now()) => !!s && (s.kind === 'ban' || (s.kind === 'suspend' && (s.until ?? 0) > now));

/** LEG-005: what Verse holds about this person in chat, for the "download my data" file. */
export async function exportChat(uid: string) {
  const [{ db }, f] = await fs();
  const profile = await getProfile(uid);
  const groups = (await f.getDocs(f.query(f.collection(db, 'groups'), f.where('memberIds', 'array-contains', uid)))).docs.map((d) => ({ id: d.id, name: d.data().name, kind: d.data().kind }));
  const mine = (await f.getDocs(f.query(f.collectionGroup(db, 'messages'), f.where('from', '==', uid)))).docs.map((d) => ({ group: d.ref.parent.parent?.id, text: d.data().text, ref: d.data().ref }));
  return { profile, groups, messages: mine, together: await (await import('./study/togetherCloud')).exportTogether(uid), parties: await (await import('./content/partyCloud')).exportParties(groups.map((g) => g.id), uid) };
}
/** LEG-005 / POPIA s.24: remove this person's chat data before the account goes. */
export async function deleteChat(uid: string) {
  const [{ db }, f] = await fs();
  // Without a profile there is nothing here (someone who never set up chat must never be blocked from deleting their
  // account), except the last look below, if it was cut off after the profile went.
  // Only the server's word counts for that: a look-up that fails stops here, before anything is deleted, to be tried again.
  const mine = async () => (await f.getDocsFromServer(f.query(f.collection(db, 'groups'), f.where('memberIds', 'array-contains', uid)))).docs;
  const clear = async () => {
    // A close that was cut off comes first: until it is finished, my own words in a reported group are held.
    for (const d of await mine()) if (d.data().closing) await leaveGroup(d.id, uid);
    await (await import('./study/togetherCloud')).deleteTogether(uid); // shares, comments, study notes, Amens
    for (const d of (await f.getDocsFromServer(f.query(f.collectionGroup(db, 'messages'), f.where('from', '==', uid)))).docs) await f.deleteDoc(d.ref);
    for (const d of await mine()) await leaveGroup(d.id, uid); // and my part in each one's party (MED-060)
  };
  const known = (await f.getDocFromServer(f.doc(db, 'profiles', uid))).exists();
  await clear();
  if (!known) return;
  const b = f.writeBatch(db); // an empty marker stops the profile being re-made with a new birth date
  b.delete(f.doc(db, 'profiles', uid));
  b.set(f.doc(db, 'profileGone', uid), {});
  await b.commit();
  // Once more, now that nothing can be added: without a profile the rules let nobody join, post, lead or sit down at a party.
  // Until then another phone of mine could have joined a group again, or picked a study up. If this fails, so does deleting
  // the account, and trying again starts here.
  await clear();
}
