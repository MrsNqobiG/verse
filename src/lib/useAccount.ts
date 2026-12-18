import { useEffect, useState } from 'react';
import { cloudConfigured, watchUser, type CloudUser } from './cloud';

/** The signed-in person: undefined while checking, null when signed out or the cloud isn't set up. */
export function useAccount() {
  const [user, setUser] = useState<CloudUser | null | undefined>(cloudConfigured() ? undefined : null);
  useEffect(() => {
    if (!cloudConfigured()) return;
    let off: (() => void) | undefined, gone = false;
    watchUser(setUser).then((f) => { if (gone) f(); else off = f; }).catch(() => setUser(null));
    return () => { gone = true; off?.(); };
  }, []);
  return user;
}
