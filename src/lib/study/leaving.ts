// STU-102: someone who leaves a group and takes their Study things along is promised that all of it is gone. The last look
// happens once they are out, so if the app closes in between, this phone remembers and finishes the job next time.
import { notify } from '../../ui/kit';
import { askAbout, forget, lateShareGoes, noteOf, unfinished, type Unfinished } from './leavingNotes';

/** One at a time for each group, in every open tab. A look waits for a leave that is still going on: until that is through
 *  they are still a member, which looks the same as having come back, and the note would be dropped too early. The browser
 *  lets go by itself if the app closes. Browsers from before locks (2022) take turns within the tab. */
export function alone<T>(uid: string, gid: string, f: () => Promise<T>): Promise<T> {
  const k = `verse:study-leaving:${uid}:${gid}`;
  if (navigator.locks) return navigator.locks.request(k, f) as Promise<T>;
  const mine = (turns.get(k) ?? Promise.resolve()).then(f); turns.set(k, mine.catch(() => {})); return mine;
}
const turns = new Map<string, Promise<unknown>>();

/** The last look for one group. Throws if it didn't get through, and then it stays remembered. Whatever is newer than the
 *  note is never guessed about: it may be from just before they were out, or from a later time in the group that they chose
 *  to leave there. The note stays, and the Partners screen asks. `upTo`: they said the newer things go too, up to this time. */
export async function finish(uid: string, gid: string, upTo?: number) {
  const x = noteOf(uid, gid); if (!x) return 'clear'; // another look has finished it
  const how = await (await import('./togetherCloud')).finishLeaving(gid, uid, upTo ?? x.at, () => lateShareGoes(x));
  const now = noteOf(uid, gid), replies = how === 'replies' || (how === 'clear' && now?.replies); // also from a look that was cut off
  if (now?.try === x.try) {
    if (typeof how !== 'number') forget(uid, gid);
    else if (!askAbout(now, how)) notify("There's something newer of yours in a group you left, but your phone is out of space, so we can't ask you about it yet. Free up some space, then tap Check again in Partners.");
  }
  if (replies) notify("Your Study things are gone. If someone commented on a share you added in the last moments, that comment may still be stored, but it doesn't show in the feed.");
  return how;
}
/** What they said about the newer things: they go too, or stay. That is the things the question was
 *  about, never what came after it. Only counts for the note they were looking at: another tab may
 *  have dealt with it, or there may be a new leave. False then, and nothing is touched. */
export const answer = (x: Unfinished, all: boolean) => alone(x.uid, x.gid, async () => {
  const now = noteOf(x.uid, x.gid); if (now?.try !== x.try || !now.upTo || now.upTo !== x.upTo) return false;
  if (all) return finish(x.uid, x.gid, now.upTo);
  forget(x.uid, x.gid); return 'kept' as const;
});
/** Everything this phone still has to finish for this person, except where it is waiting for their answer. */
export async function finishAll(uid: string) {
  for (const { gid } of unfinished(uid)) await alone(uid, gid, async () => {
    const x = noteOf(uid, gid); // looked up again: another look may have finished it while this one waited
    if (x && !x.upTo) await finish(uid, gid);
  }).catch(() => {}); // stays remembered, and the Partners screen says so
}
