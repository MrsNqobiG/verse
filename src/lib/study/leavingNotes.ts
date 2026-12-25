// STU-102: which groups this phone still has to clear someone's Study things from, and for which account. One entry for each,
// so two tabs can't overwrite each other's. Ids and a time only, no names. The key is not a `verse:` one on purpose: those are
// backed up, downloaded and wiped with whoever is signed in, also by versions of the app from before this existed.
/** `at`: just before they left, so whatever is older was theirs to take along. `more`: something newer than that is there, and only they can say whether it goes too. */
export type Unfinished = { uid: string; gid: string; try: string; at: number; more?: boolean };
const KEY = 'leaving-verse:', keyOf = (uid: string, gid: string) => `${KEY}${uid}:${gid}`;
/** Storage off or full: at least until the app closes. */
const unkept = new Map<string, Unfinished>();
const watching = new Set<() => void>();
/** Told whenever the list changes, in this tab or another. Returns how to stop. */
export const onUnfinished = (f: () => void) => {
  const other = (e: StorageEvent) => { if (!e.key || e.key.startsWith(KEY)) f(); };
  watching.add(f); globalThis.addEventListener?.('storage', other);
  return () => { watching.delete(f); globalThis.removeEventListener?.('storage', other); };
};
const parse = (s: string | null): Unfinished | undefined => { try { const x = JSON.parse(s ?? 'null'); return x?.uid && x.gid ? x : undefined; } catch { return undefined; } };
const put = (x: Unfinished) => {
  const k = keyOf(x.uid, x.gid); let kept = true;
  try { localStorage.setItem(k, JSON.stringify(x)); unkept.delete(k); } catch { unkept.set(k, x); kept = false; }
  watching.forEach((f) => f());
  return kept;
};

export const unfinished = (uid?: string): Unfinished[] => {
  const all = new Map(unkept);
  try { for (const k of Object.keys(localStorage)) if (k.startsWith(KEY) && !all.has(k)) { const x = parse(localStorage.getItem(k)); if (x) all.set(k, x); } } catch { /* storage off */ }
  return [...all.values()].filter((x) => !uid || x.uid === uid);
};
export const noteOf = (uid: string, gid: string) => unfinished(uid).find((x) => x.gid === gid);
export const forget = (uid: string, gid: string) => {
  unkept.delete(keyOf(uid, gid)); try { localStorage.removeItem(keyOf(uid, gid)); } catch { /* storage off */ }
  watching.forEach((f) => f());
};
/** Each time is marked as its own try, so an older look that ends late can't tick off a newer one. Undefined if the phone
 *  can't keep it: then nobody should leave on the promise that it will be finished. */
export const remember = (uid: string, gid: string) => {
  const x: Unfinished = { uid, gid, try: crypto.randomUUID(), at: Date.now() };
  if (put(x)) return x;
  unkept.delete(keyOf(uid, gid)); watching.forEach((f) => f()); return undefined;
};
/** Back on the list if another look took it off while they were still on their way out. */
export const stillOwed = (x: Unfinished) => { if (!noteOf(x.uid, x.gid)) put(x); };
export const askAbout = (x: Unfinished) => put({ ...x, more: true });
