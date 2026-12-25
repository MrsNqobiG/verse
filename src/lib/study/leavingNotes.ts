// STU-102: which groups this phone still has to clear someone's Study things from, and for which account. One entry for each,
// so two tabs can't overwrite each other's. Ids and a time only, no names. The key is not a `verse:` one on purpose: those are
// backed up, downloaded and wiped with whoever is signed in, also by versions of the app from before this existed.
/** `at`: just before they left, so whatever is older was theirs to take along. `upTo`: something
 *  newer is there, and only they can say whether it goes too. This is the time of the newest one the question is about.
 *  `replies`: a late share went, so comments on it may still be stored. Kept until they have been told. */
export type Unfinished = { uid: string; gid: string; try: string; at: number; upTo?: number; replies?: boolean };
const KEY = 'leaving-verse:', keyOf = (uid: string, gid: string) => `${KEY}${uid}:${gid}`;
const watching = new Set<() => void>();
/** Told whenever the list changes, in this tab or another. Returns how to stop. */
export const onUnfinished = (f: () => void) => {
  const other = (e: StorageEvent) => { if (!e.key || e.key.startsWith(KEY)) f(); };
  watching.add(f); globalThis.addEventListener?.('storage', other);
  return () => { watching.delete(f); globalThis.removeEventListener?.('storage', other); };
};
const parse = (s: string | null): Unfinished | undefined => { try { const x = JSON.parse(s ?? 'null'); return x?.uid && x.gid ? x : undefined; } catch { return undefined; } };
/** False if storage is off or full. Nothing is held in memory instead: another tab couldn't see or change that. */
const put = (x: Unfinished) => {
  try { localStorage.setItem(keyOf(x.uid, x.gid), JSON.stringify(x)); } catch { return false; }
  watching.forEach((f) => f()); return true;
};

export const unfinished = (uid?: string): Unfinished[] => {
  try { return Object.keys(localStorage).filter((k) => k.startsWith(KEY)).flatMap((k) => parse(localStorage.getItem(k)) ?? []).filter((x) => !uid || x.uid === uid); } catch { return []; }
};
export const noteOf = (uid: string, gid: string) => unfinished(uid).find((x) => x.gid === gid);
export const forget = (uid: string, gid: string) => {
  try { localStorage.removeItem(keyOf(uid, gid)); } catch { /* storage off */ }
  watching.forEach((f) => f());
};
/** Each time is marked as its own try, so an older look that ends late can't tick off a newer one. Undefined if the phone
 *  can't keep it: then nobody should leave on the promise that it will be finished. */
export const remember = (uid: string, gid: string) => {
  const x: Unfinished = { uid, gid, try: crypto.randomUUID(), at: Date.now() };
  return put(x) ? x : undefined;
};
/** Back on the list if another look took it off while they were still on their way out. */
export const stillOwed = (x: Unfinished) => { if (!noteOf(x.uid, x.gid)) put(x); };
export const lateShareGoes = (x: Unfinished) => { const now = noteOf(x.uid, x.gid); if (now?.try === x.try && !now.replies) put({ ...now, replies: true }); };
/** If the phone can't keep the question, the note is still there, and the next look finds the same things and asks then. */
export const askAbout = (x: Unfinished, upTo: number) => put({ ...x, upTo });
