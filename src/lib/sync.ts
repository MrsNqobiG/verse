// Back up and sync: copies this device's personal Verse data to the person's own cloud backup and back.
// Only runs after sign-in AND the "Back up and sync" consent. Offline Bible text, audio links and device-only
// choices (consents, pending sign-in email) never leave the device.
import { pullBackup, pushBackup } from './cloud';
import { MARK_KEYS, mergeMarks } from './scripture/marks';
import { UPGRADED, upgradeMarks } from './scripture/upgrade';
import { RECORDS_KEY, forBackup, mergeRecords } from './games/progress';
import { VIBES_KEY, mergeVibes } from './vibeKept';
import { unsaved } from './pending';

const PREFIX = 'verse:';
const DEVICE_ONLY = ['bible:', 'audio:', 'offline:', 'speech-ok', 'mic-told', 'consents', 'consent-log', 'signin-email', 'sync-meta', 'focus-run', 'focus-waiting', 'pace-samples', 'arena-joined', 'arena-release', 'usage-'];
/** Other people's names, typed into a game on this phone, and what the phone heard at church (BIB-036 says those lists stay
 *  here). Nobody named or heard agreed to a backup, so they stay on the device (LEG-001, LEG-003), but they are cleared with
 *  the rest when the person signs out or someone else takes over. Verses a person chooses to put in their own sermon notes
 *  are backed up with the notes; the sheet says so first (Live.tsx). */
const GUESTS = ['games:names', 'games:people', 'heard', 'pod-listening', 'checkins', 'checkins-told']; // and which podcasts you listen to (MED-030), and how you've been (CHK-011)
const isGuest = (fullKey: string) => GUESTS.some((g) => fullKey === PREFIX + g) || fullKey.startsWith(PREFIX + 'mood-'); // 'mood-': where older versions kept the day's feeling
export const syncable = (fullKey: string) => fullKey.startsWith(PREFIX) && !isGuest(fullKey) && !DEVICE_ONLY.some((p) => fullKey.slice(PREFIX.length).startsWith(p));

/** The data to back up: raw stored strings keyed without the prefix. A newer value the phone could not store (pending)
 *  is what gets backed up, never the older one on disk. */
export function snapshot(store: Storage = localStorage, pending: Map<string, string> = unsaved): Record<string, string> {
  const out: Record<string, string> = {};
  for (const k of Object.keys(store)) if (syncable(k)) out[k.slice(PREFIX.length)] = store.getItem(k)!;
  for (const [key, v] of pending) if (syncable(PREFIX + key)) out[key] = v;
  if (out[RECORDS_KEY] !== undefined) out[RECORDS_KEY] = forBackup(out[RECORDS_KEY]);
  return out;
}

/** Write a backup into this device. Returns the keys that changed. Keys only on this device are kept, and game progress
 *  and Bible marks are merged, so neither copy loses a streak, a badge or points. */
export function apply(data: Record<string, string>, store: Storage = localStorage): string[] {
  const changed: string[] = [];
  // Highlights, notes, bookmarks and their colours come together verse by verse, so neither phone loses one (BIB-012).
  const text = (r: Record<string, unknown>, k: string) => (typeof r[k] === 'string' ? r[k] as string : undefined);
  const both = mergeMarks(Object.fromEntries([...MARK_KEYS].map((k) => [k, store.getItem(PREFIX + k)])), Object.fromEntries([...MARK_KEYS].map((k) => [k, text(data, k)])));
  const touched = [...MARK_KEYS].some((k) => text(data, k) !== undefined);
  for (const [k, theirs] of Object.entries(touched ? { ...data, ...both } : data)) {
    if (!syncable(PREFIX + k) || typeof theirs !== 'string') continue;
    const v = k === RECORDS_KEY ? mergeRecords(store.getItem(PREFIX + k), theirs) : k === VIBES_KEY ? mergeVibes(store.getItem(PREFIX + k), theirs) : theirs;
    if (store.getItem(PREFIX + k) !== v) { store.setItem(PREFIX + k, v); changed.push(k); }
  }
  return changed;
}

/** Bring in only what two phones can both add to: Bible marks, game progress and kept vibe checks. Other settings here may be newer, so they
 *  are left alone. A value this phone has no room to store still counts, and still goes into the backup. */
export function join(data: Record<string, string>, store: Storage = localStorage, pending: Map<string, string> = unsaved): string[] {
  const mine = (k: string) => pending.get(k) ?? store.getItem(PREFIX + k);
  const theirs = (k: string) => (typeof data[k] === 'string' ? data[k] : undefined);
  const both = mergeMarks(Object.fromEntries([...MARK_KEYS].map((k) => [k, mine(k)])), Object.fromEntries([...MARK_KEYS].map((k) => [k, theirs(k)])));
  if (theirs(RECORDS_KEY) !== undefined) both[RECORDS_KEY] = mergeRecords(mine(RECORDS_KEY), data[RECORDS_KEY]);
  if (theirs(VIBES_KEY) !== undefined) both[VIBES_KEY] = mergeVibes(mine(VIBES_KEY), data[VIBES_KEY]);
  const changed: string[] = [];
  for (const [k, v] of Object.entries(both)) {
    if (mine(k) === v) continue;
    try { store.setItem(PREFIX + k, v); pending.delete(k); changed.push(k); } catch { pending.set(k, v); }
  }
  return changed;
}
/** A backup from before standard numbering, brought up to date before it is merged with anything (BIB-012). */
const current = async (data: Record<string, string>) => ({ ...data, ...await upgradeMarks(data) });
/** The same for what is already on this phone. Safe to call more than once. */
export async function upgradeDevice(store: Storage = localStorage) {
  const read = () => Object.fromEntries(['version', UPGRADED, ...MARK_KEYS].map((k) => [k, store.getItem(PREFIX + k)]));
  const was = read(), next = await upgradeMarks(was);
  // Something saved in that moment wins: leave it, and finish next time.
  if (JSON.stringify(read()) !== JSON.stringify(was)) return;
  const changed = Object.entries(next).filter(([k, v]) => store.getItem(PREFIX + k) !== v);
  try { for (const [k, v] of changed) store.setItem(PREFIX + k, v); } catch { /* no room: tried again next time */ }
  announce(changed.map(([k]) => k));
}

/** Remove this device's personal data (everything that would be backed up, and guests' names). Device-only keys stay. */
export function clearPersonal(store: Storage = localStorage, pending: Map<string, string> = unsaved): string[] {
  const mine = (k: string) => syncable(k) || isGuest(k);
  const gone = Object.keys(store).filter(mine);
  for (const k of gone) store.removeItem(k);
  // Including what only lives in memory: the next person must never be shown it (LEG-001).
  const held = [...pending.keys()].filter((k) => mine(PREFIX + k));
  for (const k of held) pending.delete(k);
  return [...new Set([...gone.map((k) => k.slice(PREFIX.length)), ...held])];
}

/** uid: whose data is on this device. dirty: changed since the last backup. at: when it was last backed up. */
type Meta = { uid?: string; dirty?: boolean; at?: number };
const META = PREFIX + 'sync-meta';
const readMeta = (): Meta => { try { return JSON.parse(localStorage.getItem(META) || '{}'); } catch { return {}; } };
const writeMeta = (m: Meta) => { localStorage.setItem(META, JSON.stringify(m)); window.dispatchEvent(new CustomEvent('verse-sync', { detail: m })); };
/** Whose data is on this phone, if anyone has signed in. */
export const deviceOwner = () => readMeta().uid;
export const lastSynced = () => readMeta().at;
const backedUp = (m: Meta) => !!m.at && !m.dirty;
const announce = (keys: string[]) => { for (const k of keys) window.dispatchEvent(new CustomEvent('verse-store', { detail: k })); };

/** Every change to personal data is tracked, with or without sync, so "backed up" is never a guess. Call once. */
let tracking = false;
export function trackChanges() {
  if (tracking) return; tracking = true;
  window.addEventListener('verse-store', (e) => {
    const key = (e as CustomEvent).detail as string;
    if (key === '*' || !syncable(PREFIX + key)) return;
    const m = readMeta(); if (!m.dirty) writeMeta({ ...m, dirty: true });
  });
}

/** What happens to the data on this device when `uid` signs in (LEG-001, LEG-003: one person's data never
 *  reaches another person's account).
 *  'merge': it is this person's, or it was made signed out after the device was last cleared.
 *  'replace': it is someone else's and safely backed up, so it can be cleared.
 *  'hold': it is someone else's and not backed up; this person must choose before going on. */
export function onSignIn(meta: Meta, uid: string): 'merge' | 'replace' | 'hold' {
  if (!meta.uid || meta.uid === uid) return 'merge';
  return backedUp(meta) ? 'replace' : 'hold';
}

/** Runs on every sign-in, whether or not sync is on. Returns false if the person chose to sign out instead. */
export async function claimDevice(uid: string, ask: (msg: string) => boolean = (m) => window.confirm(m), signOut?: () => Promise<void>): Promise<boolean> {
  const meta = readMeta();
  const plan = onSignIn(meta, uid);
  if (plan === 'hold' && !ask("This phone has another account's Verse data that hasn't been backed up. Remove it from this phone and carry on as you? Cancel signs you out and leaves it untouched.")) {
    await signOut?.(); return false;
  }
  if (plan === 'merge') writeMeta({ ...meta, uid });
  else { announce(clearPersonal()); writeMeta({ uid }); }
  return true;
}

/** After signing out: clear the person's data if it is safely backed up. Otherwise it stays, still marked as
 *  theirs, so the next person to sign in can't take it over without choosing to remove it. */
export function afterSignOut() {
  stopSync();
  const m = readMeta();
  if (m.uid && backedUp(m)) { announce(clearPersonal()); writeMeta({}); }
  // What you listened to and how you've been go whether or not there's a backup (LEG-001). Said out loud even when nothing was stored:
  // on a full phone the player holds it only in memory.
  let older: string[] = []; try { older = Object.keys(localStorage).filter((k) => k.startsWith(PREFIX + 'mood-')).map((k) => k.slice(PREFIX.length)); } catch { /* storage blocked */ }
  const always = ['pod-listening', 'checkins', 'checkins-told', ...older];
  for (const k of always) { unsaved.delete(k); try { localStorage.removeItem(PREFIX + k); } catch { /* storage blocked, so nothing is in it */ } }
  announce(always);
}

let stop: (() => void) | null = null;

/** Start syncing for this person, after claimDevice. The backup is only ever written once this device holds
 *  everything in it: either this device has backed up as this person before (so its settings are newer), or the
 *  backup has just been pulled and merged in. Bible marks and game progress another phone added since are joined in
 *  before every write, so two phones never undo each other. A failed pull never leads to a push, so an empty or new
 *  phone can't overwrite someone's backup. */
export async function startSync(uid: string) {
  stopSync();
  if (readMeta().uid !== uid) return;
  const stopped = () => { early = true; }; let early = false; stop = stopped;
  await upgradeDevice();
  const meta = readMeta();
  if (early || meta.uid !== uid) return;
  let ready = !!meta.at && !!meta.dirty;
  let timer: number | undefined, live = true, fresh = false, joining = false;
  const push = async () => {
    try { if (!ready || readMeta().uid !== uid) return;
      // COST_FLAG: one Firestore read for every write. The free plan allows 50,000 reads a day but 20,000 writes, so writes run out first.
      if (!fresh) {
        const remote = await pullBackup(uid), data = remote && await current(remote.data);
        if (!live || readMeta().uid !== uid) return;
        if (data) { joining = true; try { announce(join(data)); } finally { joining = false; } }
      }
      fresh = false;
      const sent = snapshot(); await pushBackup(uid, sent);
      if (readMeta().uid !== uid) return;
      // Something saved during the upload is not in the backup yet: stay unsaved, and send it next.
      const newer = JSON.stringify(snapshot()) !== JSON.stringify(sent);
      writeMeta({ uid, dirty: newer, at: Date.now() });
      if (newer && live) { clearTimeout(timer); timer = window.setTimeout(push, 1500); }
    }
    catch { /* offline: stays dirty and is pushed next time */ }
  };
  const onStore = (e: Event) => {
    const key = (e as CustomEvent).detail as string;
    if (joining || key === '*' || !syncable(PREFIX + key)) return;
    clearTimeout(timer); timer = window.setTimeout(push, 1500);
  };
  window.addEventListener('verse-store', onStore);
  stop = () => { live = false; clearTimeout(timer); window.removeEventListener('verse-store', onStore); };
  if (!ready) {
    try {
      const remote = await pullBackup(uid), data = remote && await current(remote.data);
      // Someone else may have signed in, or sync stopped, while this was loading: then it is not this phone's to keep.
      if (!live || readMeta().uid !== uid) return;
      if (data) announce(apply(data));
      ready = fresh = true;
    } catch { return; /* offline: try again next time sync starts; nothing is written meanwhile */ }
  }
  await push();
}

export function stopSync() { stop?.(); stop = null; }
