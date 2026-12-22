import { useEffect } from 'react';
import { usePersist } from '../lib/store';
import { CONSENT_DEFAULTS, type Consents } from '../lib/privacy';
import { cloudConfigured, finishEmailLink, looksLikeEmailLink, signOutCloud, watchUser } from '../lib/cloud';
import { claimDevice, startSync, stopSync, trackChanges, upgradeDevice } from '../lib/sync';

/** Finishes email-link sign-in on any page, and runs backup while the person is signed in and has said yes. */
export default function CloudBoot() {
  const [consents] = usePersist<Consents>('consents', CONSENT_DEFAULTS);
  useEffect(() => {
    if (cloudConfigured() && looksLikeEmailLink())
      finishEmailLink(() => window.prompt('To finish signing in, type the email address the link was sent to.'))
        .catch(() => window.dispatchEvent(new CustomEvent('verse-note', { detail: 'That sign-in link has expired or was already used. Ask for a new one.' })));
  }, []);
  useEffect(() => {
    trackChanges(); void upgradeDevice();
    if (!cloudConfigured()) return;
    let off: (() => void) | undefined, gone = false;
    watchUser(async (u) => {
      if (!u) { stopSync(); return; }
      // Every sign-in claims this device's data for that person (LEG-001), sync or not.
      if (await claimDevice(u.uid, undefined, signOutCloud) && consents.sync) startSync(u.uid); else stopSync();
    }).then((f) => { if (gone) f(); else off = f; }).catch(() => {});
    return () => { gone = true; off?.(); stopSync(); };
  }, [consents.sync]);
  return null;
}
