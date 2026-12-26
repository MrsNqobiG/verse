// Optional cloud: Firebase sign-in + backup. Inert until .env.local has a project AND the person signs in and turns
// "Back up and sync" on (POPIA s.11). Loaded lazily so the app stays small and works fully offline without it.
// Data lives in Firestore africa-south1 (Johannesburg); firestore.rules let each person reach only users/{their uid}.
const cfg = {
  apiKey: import.meta.env.VITE_FB_API_KEY as string | undefined,
  authDomain: import.meta.env.VITE_FB_AUTH_DOMAIN as string | undefined,
  projectId: import.meta.env.VITE_FB_PROJECT_ID as string | undefined,
  appId: import.meta.env.VITE_FB_APP_ID as string | undefined,
};
export const cloudConfigured = () => Boolean(cfg.apiKey && cfg.projectId && cfg.appId);

let ready: Promise<{ auth: import('firebase/auth').Auth; db: import('firebase/firestore').Firestore }> | null = null;
export function cloud() {
  if (!cloudConfigured()) return Promise.reject(new Error('Cloud not set up'));
  ready ??= (async () => {
    const [{ initializeApp }, { getAuth }, { getFirestore }] = await Promise.all([import('firebase/app'), import('firebase/auth'), import('firebase/firestore')]);
    const app = initializeApp(cfg as Record<string, string>);
    const auth = getAuth(app), db = getFirestore(app);
    if (import.meta.env.DEV && import.meta.env.VITE_FB_EMULATOR === '1') {
      const [{ connectAuthEmulator, signInWithEmailAndPassword, createUserWithEmailAndPassword }, { connectFirestoreEmulator }] = await Promise.all([import('firebase/auth'), import('firebase/firestore')]);
      connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
      connectFirestoreEmulator(db, '127.0.0.1', 8085);
      // Test accounts on the local emulator only, for checking chat between people.
      Object.assign(window, { __verseTestSignIn: (email: string) => signInWithEmailAndPassword(auth, email, 'emulator-only').catch(() => createUserWithEmailAndPassword(auth, email, 'emulator-only')) });
    }
    return { auth, db };
  })();
  return ready;
}

export type CloudUser = { uid: string; email: string | null };
const EMAIL_KEY = 'verse:signin-email'; // device-only, never synced, removed once sign-in finishes

/** True when the page was opened from a sign-in email (checked without loading Firebase). */
export const looksLikeEmailLink = (href = location.href) => /[?&]mode=signIn\b/.test(href) && /[?&]oobCode=/.test(href);

export async function watchUser(cb: (u: CloudUser | null) => void) {
  const [{ auth }, { onAuthStateChanged }] = await Promise.all([cloud(), import('firebase/auth')]);
  return onAuthStateChanged(auth, (u) => cb(u ? { uid: u.uid, email: u.email } : null));
}

export async function sendEmailLink(email: string) {
  const [{ auth }, { sendSignInLinkToEmail }] = await Promise.all([cloud(), import('firebase/auth')]);
  await sendSignInLinkToEmail(auth, email, { url: `${location.origin}/you`, handleCodeInApp: true });
  localStorage.setItem(EMAIL_KEY, email);
}

/** Finish an email-link sign-in. `askEmail` is used when the link was opened on a different device.
 *  A link works once, so repeat calls (React runs start-up effects twice in development) share the first attempt. */
let finishing: Promise<boolean> | null = null;
export function finishEmailLink(askEmail: () => string | null): Promise<boolean> {
  finishing ??= finishOnce(askEmail);
  return finishing;
}
async function finishOnce(askEmail: () => string | null): Promise<boolean> {
  const [{ auth }, { isSignInWithEmailLink, signInWithEmailLink }] = await Promise.all([cloud(), import('firebase/auth')]);
  if (!isSignInWithEmailLink(auth, location.href)) return false;
  const email = localStorage.getItem(EMAIL_KEY) || askEmail();
  if (!email) return false;
  await signInWithEmailLink(auth, email, location.href);
  localStorage.removeItem(EMAIL_KEY);
  history.replaceState(null, '', location.pathname);
  return true;
}

export async function googleSignIn() {
  const [{ auth }, { GoogleAuthProvider, signInWithPopup }] = await Promise.all([cloud(), import('firebase/auth')]);
  await signInWithPopup(auth, new GoogleAuthProvider());
}

export async function signOutCloud() {
  const [{ auth }, { signOut }] = await Promise.all([cloud(), import('firebase/auth')]);
  await signOut(auth);
}

export type Backup = { data: Record<string, string>; updatedAt: number };
const backupRef = async (uid: string) => {
  const [{ db }, fs] = await Promise.all([cloud(), import('firebase/firestore')]);
  return { ref: fs.doc(db, 'users', uid, 'backup', 'main'), fs };
};

/** Write the backup, but only over the one this phone has already brought in (`seen`, null for none). If another phone has
 *  written since, nothing is written and this throws 'backup-moved'. */
export async function pushBackup(uid: string, data: Record<string, string>, seen: number | null) {
  const { ref, fs } = await backupRef(uid);
  await putBackup(fs, ref, data, seen);
}
export async function putBackup(fs: Pick<typeof import('firebase/firestore'), 'runTransaction'>, ref: import('firebase/firestore').DocumentReference, data: Record<string, string>, seen: number | null) {
  await fs.runTransaction(ref.firestore, async (t) => {
    const now = await t.get(ref), at = now.exists() ? (now.data() as { updatedAt?: number }).updatedAt ?? null : null;
    if (at !== seen) throw Object.assign(new Error('Another phone has backed up'), { code: 'backup-moved' });
    t.set(ref, { data: JSON.stringify(data), updatedAt: Math.max(Date.now(), (at ?? 0) + 1) });
  });
}

export async function pullBackup(uid: string): Promise<Backup | null> {
  const { ref, fs } = await backupRef(uid);
  const snap = await fs.getDoc(ref);
  if (!snap.exists()) return null;
  const d = snap.data() as { data: string; updatedAt: number };
  return { data: JSON.parse(d.data), updatedAt: d.updatedAt };
}

/** POPIA s.24: remove the online backup and the account itself. Throws 'auth/requires-recent-login' if the sign-in is old. */
export async function deleteCloudAccount() {
  const { auth } = await cloud();
  const u = auth.currentUser;
  if (!u) return;
  // Firebase refuses to delete an account whose sign-in is old, and it only says so at the very end. Check first, so
  // "Nothing was deleted" is true when we say it.
  const since = Date.now() - new Date(u.metadata.lastSignInTime ?? 0).getTime();
  if (since > 4 * 60_000) throw Object.assign(new Error('Sign in again first'), { code: 'auth/requires-recent-login' });
  const { ref, fs } = await backupRef(u.uid);
  try {
    await (await import('./arena/cloud')).deleteArena(u.uid); // LEG-005: player card, name and board rows
    await (await import('./connect/member')).deleteConnect(u.uid); // LEG-005: wall posts, drops, replies, listings
    await (await import('./chat')).deleteChat(u.uid); // LEG-005: messages, memberships, profile
    await fs.deleteDoc(ref);
    await u.delete();
  } catch (e) { throw Object.assign(new Error('Deletion stopped partway', { cause: e }), { code: (e as { code?: string }).code, started: true }); } // some of it is gone: the screen must say so
}
