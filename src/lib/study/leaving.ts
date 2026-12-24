// STU-102: someone who leaves a group and takes their Study things along is promised that all of it is gone. The last look
// happens once they are out, so if the app closes in between, this phone remembers and finishes the job next time.
// Kept on this phone only, never in a backup: which group, and for which account.
import { notify } from '../../ui/kit';

export type Unfinished = { uid: string; gid: string; name: string };
const KEY = 'verse:study-leaving';
const read = (): Unfinished[] => { try { const x = JSON.parse(localStorage.getItem(KEY) ?? '[]'); return Array.isArray(x) ? x : []; } catch { return []; } };
const write = (x: Unfinished[]) => { try { if (x.length) localStorage.setItem(KEY, JSON.stringify(x)); else localStorage.removeItem(KEY); } catch { /* storage off or full: the open screen still finishes it */ } };

export const unfinished = (uid?: string) => read().filter((x) => !uid || x.uid === uid);
export const forget = (uid: string, gid: string) => write(read().filter((x) => x.uid !== uid || x.gid !== gid));
export const remember = (u: Unfinished) => write([...read().filter((x) => x.uid !== u.uid || x.gid !== u.gid), u]);

/** The last look for one group. Throws if it didn't get through, and then it stays remembered. */
export async function finish(uid: string, gid: string) {
  const how = await (await import('./togetherCloud')).finishLeaving(gid, uid);
  forget(uid, gid);
  if (how === 'replies') notify("Your Study things are gone. If someone commented on a share you added in the last moments, that comment may still be stored, but it doesn't show in the feed.");
}
/** Everything this phone still has to finish for this person. */
export async function finishAll(uid: string) {
  for (const x of unfinished(uid)) await finish(uid, x.gid).catch(() => {}); // stays remembered, and the Partners screen says so
}
