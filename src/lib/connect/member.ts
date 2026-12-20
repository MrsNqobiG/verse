// Who may post in Connect, and the person's own Connect data (LEG-005).
// Wall, Verse Drop and replies are for 13 and up (decision 20 Dec 2026). Adults use their chat profile; 13 to 17 year
// olds get a Connect-only member record, because chat stays 18+. LEGAL_REVIEW: POPIA s.35 asks for a parent's consent
// to process a child's personal information, and prayer requests can reveal religious belief (special information, s.26).
import { cloud } from '../cloud';
import { ADULT, ageOn, getProfile, type Profile } from '../chat';

export const MIN_AGE = 13;
const fs = () => Promise.all([cloud(), import('firebase/firestore')]);

/** Same shape as a chat profile: birth month and year (asked once) and a first name. */
export type Member = Profile & { adult: boolean };

export async function getMember(uid: string): Promise<Member | null> {
  const p = await getProfile(uid);
  if (p) return { ...p, adult: true };
  const [{ db }, f] = await fs();
  const s = await f.getDoc(f.doc(db, 'members', uid));
  return s.exists() ? { ...(s.data() as Profile), adult: false } : null;
}

/** Adults get a chat profile; 13 to 17 year olds a member record. The rules refuse anyone under 13. */
export async function createMember(uid: string, p: Profile): Promise<Member> {
  const [{ db }, f] = await fs();
  const adult = ageOn(p) >= ADULT;
  await f.setDoc(f.doc(db, adult ? 'profiles' : 'members', uid), p);
  return { ...p, adult };
}

/** LEG-005: what Connect holds about this person, for the "download my data" file. */
export async function exportConnect(uid: string) {
  const [{ db }, f] = await fs();
  const ids = async (coll: string) => (await f.getDocs(f.query(f.collection(db, coll), f.where('uid', '==', uid)))).docs.map((d) => d.id);
  const data = async (path: string) => { const s = await f.getDoc(f.doc(db, path)).catch(() => null); return s?.exists() ? s.data() : null; };
  const [wall, drops] = await Promise.all([ids('wallOwners'), ids('dropOwners')]);
  return {
    member: await data(`members/${uid}`),
    prayerRequests: await Promise.all(wall.map((id) => data(`wall/${id}`))),
    verseDrops: await Promise.all(drops.map((id) => data(`drops/${id}`))),
    replies: (await f.getDocs(f.query(f.collectionGroup(db, 'replies'), f.where('by', '==', uid)))).docs.map((d) => d.data()),
    partnerApplication: await data(`orgApps/${uid}`),
    churchListings: (await f.getDocs(f.query(f.collection(db, 'churches'), f.where('admin', '==', uid)))).docs.map((d) => d.data()),
  };
}

/**
 * LEG-005 / POPIA s.24: remove this person's Connect posts, replies, listings and member record before the account goes.
 * Kept: an approved partner application (the organisation's record behind its public listing, for accountability), and
 * the "I prayed" and Prayer Room markers, which hold only a time under an id that means nothing once the account is gone.
 */
export async function deleteConnect(uid: string) {
  const [{ db }, f] = await fs();
  const owned = async (coll: string) => (await f.getDocs(f.query(f.collection(db, coll), f.where('uid', '==', uid)))).docs.map((d) => d.id);
  for (const id of await owned('wallOwners')) { const b = f.writeBatch(db); b.delete(f.doc(db, 'wall', id)); b.delete(f.doc(db, 'wallOwners', id)); await b.commit(); }
  for (const id of await owned('dropOwners')) { const b = f.writeBatch(db); b.delete(f.doc(db, 'drops', id)); b.delete(f.doc(db, 'dropOwners', id)); await b.commit(); }
  for (const d of (await f.getDocs(f.query(f.collectionGroup(db, 'replies'), f.where('by', '==', uid)))).docs) await f.deleteDoc(d.ref);
  for (const d of (await f.getDocs(f.query(f.collection(db, 'churches'), f.where('admin', '==', uid)))).docs) await f.deleteDoc(d.ref);
  const app = await f.getDoc(f.doc(db, 'orgApps', uid)).catch(() => null);
  if (app?.exists() && app.data().status !== 'approved') await f.deleteDoc(app.ref);
  await f.deleteDoc(f.doc(db, 'members', uid));
}
