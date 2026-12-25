// STU-102: someone who leaves a group and takes their Study things along is promised that all of it is gone. The last look
// happens once they are out, so if the app closes in between, this phone remembers and finishes the job next time.
import { notify } from '../../ui/kit';
import { askAbout, forget, noteOf, unfinished } from './leavingNotes';

/** One at a time for each group, in every open tab. A look waits for a leave that is still going on: until that is through
 *  they are still a member, which looks the same as having come back, and the note would be dropped too early. The browser
 *  lets go by itself if the app closes. Browsers without locks just go ahead. */
export const alone = <T,>(uid: string, gid: string, f: () => Promise<T>): Promise<T> =>
  navigator.locks ? navigator.locks.request(`verse:study-leaving:${uid}:${gid}`, f) as Promise<T> : f();

/** The last look for one group. Throws if it didn't get through, and then it stays remembered. Whatever is newer than the
 *  note is never guessed about: it may be from just before they were out, or from a later time in the group that they chose
 *  to leave there. The note stays, and the Partners screen asks. `all`: they said the newer things go too. */
export async function finish(uid: string, gid: string, all = false) {
  const x = noteOf(uid, gid), how = await (await import('./togetherCloud')).finishLeaving(gid, uid, all ? undefined : x?.at);
  if (x && noteOf(uid, gid)?.try === x.try) { if (how === 'newer') askAbout(x); else forget(uid, gid); }
  if (how === 'replies') notify("Your Study things are gone. If someone commented on a share you added in the last moments, that comment may still be stored, but it doesn't show in the feed.");
  return how;
}
/** Everything this phone still has to finish for this person, except where it is waiting for their answer. */
export async function finishAll(uid: string) {
  for (const { gid } of unfinished(uid)) await alone(uid, gid, async () => {
    const x = noteOf(uid, gid); // looked up again: another look may have finished it while this one waited
    if (x && !x.more) await finish(uid, gid);
  }).catch(() => {}); // stays remembered, and the Partners screen says so
}
