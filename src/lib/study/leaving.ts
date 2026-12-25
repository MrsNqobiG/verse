// STU-102: someone who leaves a group and takes their Study things along is promised that all of it is gone. The last look
// happens once they are out, so if the app closes in between, this phone remembers and finishes the job next time.
// Kept on this phone only, never in a backup: which group, and for which account.
import { notify } from '../../ui/kit';

export type Unfinished = { uid: string; gid: string; name: string; try?: string };
const KEY = 'verse:study-leaving';
const read = (): Unfinished[] => { try { const x = JSON.parse(localStorage.getItem(KEY) ?? '[]'); return Array.isArray(x) ? x : []; } catch { return []; } };
const watching = new Set<() => void>();
/** Told whenever the list changes, whoever changed it. Returns how to stop. */
export const onUnfinished = (f: () => void) => { watching.add(f); return () => { watching.delete(f); }; };
const write = (x: Unfinished[]) => {
  try { if (x.length) localStorage.setItem(KEY, JSON.stringify(x)); else localStorage.removeItem(KEY); } catch { /* storage off or full: the open screen still finishes it */ }
  watching.forEach((f) => f());
};

export const unfinished = (uid?: string) => read().filter((x) => !uid || x.uid === uid);
export const forget = (uid: string, gid: string) => write(read().filter((x) => x.uid !== uid || x.gid !== gid));
/** Each time is marked as its own try, so an older look that ends late can't tick off a newer one. */
export const remember = (u: Unfinished) => write([...read().filter((x) => x.uid !== u.uid || x.gid !== u.gid), { ...u, try: crypto.randomUUID() }]);
const tryOf = (uid: string, gid: string) => read().find((x) => x.uid === uid && x.gid === gid)?.try;

/** The last look for one group. Throws if it didn't get through, and then it stays remembered. */
export async function finish(uid: string, gid: string) {
  const mine = tryOf(uid, gid), how = await (await import('./togetherCloud')).finishLeaving(gid, uid);
  if (tryOf(uid, gid) === mine) forget(uid, gid);
  if (how === 'replies') notify("Your Study things are gone. If someone commented on a share you added in the last moments, that comment may still be stored, but it doesn't show in the feed.");
}
/** Everything this phone still has to finish for this person. */
export async function finishAll(uid: string) {
  for (const x of unfinished(uid)) await finish(uid, x.gid).catch(() => {}); // stays remembered, and the Partners screen says so
}
