// Who may use Study together: signed in, partner chat switched on, 18 and up (decision 18 Dec 2026). The rules check it all again.
import { useEffect, useState } from 'react';
import { getProfile, isAdult, type Profile } from '../../lib/chat';
import { cloudConfigured } from '../../lib/cloud';
import { CONSENT_DEFAULTS, type Consents } from '../../lib/privacy';
import { usePersist } from '../../lib/store';
import { useAccount } from '../../lib/useAccount';
import { notify } from '../../ui/kit';

export type Member = { state: 'off' | 'loading' | 'setup' | 'young' } | { state: 'ready'; uid: string };
/** 'setup' covers signing in, the consent and the age check: Partners walks people through all three. */
export function useMember(): Member {
  const user = useAccount();
  const [consents] = usePersist<Consents>('consents', CONSENT_DEFAULTS);
  const [me, setMe] = useState<Profile | null | undefined>(undefined);
  useEffect(() => {
    if (!user || !consents.chat) return;
    let live = true;
    getProfile(user.uid).then((p) => { if (live) setMe(p); }).catch(() => { if (live) setMe(null); });
    return () => { live = false; };
  }, [user, consents.chat]);
  if (!cloudConfigured()) return { state: 'off' };
  if (user === undefined) return { state: 'loading' };
  if (!user || !consents.chat) return { state: 'setup' };
  if (me === undefined) return { state: 'loading' };
  if (!me) return { state: 'setup' };
  return isAdult(me) ? { state: 'ready', uid: user.uid } : { state: 'young' };
}

/** Firestore holds a write until there's signal, which would look like nothing happened. Say so instead. */
export function offline(): boolean {
  if (navigator.onLine) return false;
  notify("You're offline, so that can't go yet. Try again when you have signal.");
  return true;
}

/** Listen while a screen is open. `null` while loading, 'err' when refused or out of reach. */
export function useWatch<T>(watch: (cb: (x: T) => void, fail: () => void) => Promise<() => void>, key: string): T | null | 'err' {
  const [v, setV] = useState<T | null | 'err'>(null);
  useEffect(() => {
    let off: (() => void) | undefined, gone = false;
    const bad = () => { if (!gone) setV('err'); };
    setV(null);
    watch((x) => { if (!gone) setV(x); }, bad).then((f) => { if (gone) f(); else off = f; }).catch(bad);
    return () => { gone = true; off?.(); };
  }, [key]);
  return v;
}
