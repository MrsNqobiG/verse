import { useEffect } from 'react';
import { usePersist } from '../lib/store';
import { CONSENT_DEFAULTS, type Consents } from '../lib/privacy';
import { cloudConfigured, finishEmailLink, looksLikeEmailLink, watchUser } from '../lib/cloud';
import { startSync, stopSync } from '../lib/sync';

/** Finishes email-link sign-in on any page, and runs backup while the person is signed in and has said yes. */
export default function CloudBoot() {
  const [consents] = usePersist<Consents>('consents', CONSENT_DEFAULTS);
  useEffect(() => {
    if (cloudConfigured() && looksLikeEmailLink())
      finishEmailLink(() => window.prompt('To finish signing in, type the email address the link was sent to.'))
        .catch(() => window.dispatchEvent(new CustomEvent('verse-note', { detail: 'That sign-in link has expired or was already used. Ask for a new one.' })));
  }, []);
  useEffect(() => {
    if (!cloudConfigured() || !consents.sync) { stopSync(); return; }
    let off: (() => void) | undefined, gone = false;
    watchUser((u) => (u ? startSync(u.uid) : stopSync())).then((f) => { if (gone) f(); else off = f; }).catch(() => {});
    return () => { gone = true; off?.(); stopSync(); };
  }, [consents.sync]);
  return null;
}
