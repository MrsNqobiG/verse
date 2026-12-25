// STU-102: someone who leaves a group and takes their Study things along is promised that all of it is gone. The last look
// happens once they are out, so if the app closes in between, this phone remembers and finishes the job next time.
// Kept on this phone only, never in a backup: which group, and for which account.
import { notify } from '../../ui/kit';

export type Unfinished = { uid: string; gid: string; name: string; try?: string; at?: number };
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
/** Each time is marked as its own try, so an older look that ends late can't tick off a newer one, and with when it was. */
export const remember = (u: Unfinished) => write([...read().filter((x) => x.uid !== u.uid || x.gid !== u.gid), { ...u, try: crypto.randomUUID(), at: Date.now() }]);
const tryOf = (uid: string, gid: string) => read().find((x) => x.uid === uid && x.gid === gid)?.try;

/** One at a time for each group, in every open tab. A look waits for a leave that is still going on: until that is through
 *  they are still a member, which looks the same as having come back, and the note would be dropped too early. The browser
 *  lets go by itself if the app closes. Browsers without locks just go ahead. */
export const alone = <T,>(uid: string, gid: string, f: () => Promise<T>): Promise<T> =>
  navigator.locks ? navigator.locks.request(`verse:study-leaving:${uid}:${gid}`, f) as Promise<T> : f();

/** The last look for one group. Throws if it didn't get through, and then it stays remembered. `until`: leave what was added later. */
export async function finish(uid: string, gid: string, until?: number) {
  const mine = tryOf(uid, gid), how = await (await import('./togetherCloud')).finishLeaving(gid, uid, until);
  if (tryOf(uid, gid) === mine) forget(uid, gid);
  if (how === 'replies') notify("Your Study things are gone. If someone commented on a share you added in the last moments, that comment may still be stored, but it doesn't show in the feed.");
  if (how === 'newer') notify('Your Study things from before you left are gone. Anything you added after that was left alone.');
}
/** Room for a phone whose clock is a little off. */
const SLACK = 10 * 60_000;
/** Everything this phone still has to finish for this person. */
export async function finishAll(uid: string) {
  for (const { gid } of unfinished(uid)) await alone(uid, gid, async () => {
    const x = unfinished(uid).find((u) => u.gid === gid); // looked up again: another look may have finished it while this one waited
    // They may have come back on another phone since, and left again without deleting. What they added then is theirs to keep.
    if (x) await finish(uid, gid, x.at && x.at + SLACK);
  }).catch(() => {}); // stays remembered, and the Partners screen says so
}
