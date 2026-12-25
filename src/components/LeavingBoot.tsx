import { useEffect } from 'react';
import { finishAll } from '../lib/study/leaving';
import { unfinished } from '../lib/study/leavingNotes';

/** Finishes a group leave that was cut off (STU-102). Loads nothing unless there is one to finish. */
export default function LeavingBoot() {
  useEffect(() => {
    if (!unfinished().length) return;
    let off: (() => void) | undefined, gone = false;
    import('../lib/cloud').then((c) => c.cloudConfigured() ? c.watchUser((u) => { if (u) void finishAll(u.uid); }) : undefined)
      .then((f) => { if (gone) f?.(); else off = f; }).catch(() => {}); // still remembered, for next time
    return () => { gone = true; off?.(); };
  }, []);
  return null;
}
