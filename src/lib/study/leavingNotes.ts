// STU-102: which groups this phone still has to clear someone's Study things from, and for which account. One entry for each,
// so two tabs can't overwrite each other's. Ids and a time only, no names. The key is not a `verse:` one on purpose: those are
// backed up, downloaded and wiped with whoever is signed in, also by versions of the app from before this existed.
/** `at`: when they left. `more`: something newer than that is there, and only they can say whether it goes too. */
export type Unfinished = { uid: string; gid: string; try: string; at: number; more?: boolean };
const KEY = 'leaving-verse:', keyOf = (uid: string, gid: string) => `${KEY}${uid}:${gid}`;
/** Storage off or full: at least until the app closes. */
const unkept = new Map<string, Unfinished>();
const watching = new Set<() => void>();
/** Told whenever the list changes in this tab. Returns how to stop. */
export const onUnfinished = (f: () => void) => { watching.add(f); return () => { watching.delete(f); }; };
const parse = (s: string | null): Unfinished | undefined => { try { const x = JSON.parse(s ?? 'null'); return x?.uid && x.gid ? x : undefined; } catch { return undefined; } };
const put = (x: Unfinished) => {
  const k = keyOf(x.uid, x.gid);
  try { localStorage.setItem(k, JSON.stringify(x)); unkept.delete(k); } catch { unkept.set(k, x); }
  watching.forEach((f) => f());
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
/** Each time is marked as its own try, so an older look that ends late can't tick off a newer one. */
export const remember = (uid: string, gid: string) => put({ uid, gid, try: crypto.randomUUID(), at: Date.now() });
export const askAbout = (x: Unfinished) => put({ ...x, more: true });
