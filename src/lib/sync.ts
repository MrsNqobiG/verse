// Back up and sync: copies this device's personal Verse data to the person's own cloud backup and back.
// Only runs after sign-in AND the "Back up and sync" consent. Offline Bible text, audio links and device-only
// choices (consents, pending sign-in email) never leave the device.
import { pullBackup, pushBackup } from './cloud';
import { MARK_KEYS, mergeMarks } from './scripture/marks';
import { UPGRADED, upgradeMarks } from './scripture/upgrade';
import { RECORDS_KEY, forBackup, mergeRecords } from './games/progress';
import { EDITS_KEY, mergeEdits, onlyFor } from './edits';
import { VIBES_KEY, mergeVibes } from './vibeKept';
import { unsaved } from './pending';

const PREFIX = 'verse:';
const DEVICE_ONLY = ['bible:', 'audio:', 'offline:', 'speech-ok', 'mic-told', 'consents', 'consent-log', 'signin-email', 'sync-meta', 'focus-run', 'focus-waiting', 'pace-samples', 'arena-joined', 'arena-release', 'usage-', 'voice-ready', 'voice-natural', 'way-back'];
/** Other people's names, typed into a game on this phone, and what the phone heard at church (BIB-036 says those lists stay
 *  here). Nobody named or heard agreed to a backup, so they stay on the device (LEG-001, LEG-003), but they are cleared with
 *  the rest when the person signs out or someone else takes over. Verses a person chooses to put in their own sermon notes
 *  are backed up with the notes; the sheet says so first (Live.tsx). */
const GUESTS = ['games:names', 'games:people', 'heard', 'pod-listening']; // and which podcasts you listen to (MED-030)
const isGuest = (fullKey: string) => GUESTS.some((g) => fullKey === PREFIX + g);
export const syncable = (fullKey: string) => fullKey.startsWith(PREFIX) && !isGuest(fullKey) && !DEVICE_ONLY.some((p) => fullKey.slice(PREFIX.length).startsWith(p));

/** The data to back up: raw stored strings keyed without the prefix. A newer value the phone could not store (pending)
 *  is what gets backed up, never the older one on disk. */
export function snapshot(store: Storage = localStorage, pending: Map<string, string> = unsaved): Record<string, string> {
  const out: Record<string, string> = {};
  for (const k of Object.keys(store)) if (syncable(k)) out[k.slice(PREFIX.length)] = store.getItem(k)!;
  for (const [key, v] of pending) if (syncable(PREFIX + key)) out[key] = v;
  if (out[RECORDS_KEY] !== undefined) out[RECORDS_KEY] = forBackup(out[RECORDS_KEY]);
  if (out[EDITS_KEY] !== undefined) out[EDITS_KEY] = onlyFor(out[EDITS_KEY], (k) => syncable(PREFIX + k));
  return out;
}

/** This phone and the backup, brought together. Bible marks, game progress and kept vibe checks have their own merges; everything else goes by
 *  when it was last changed (edits.ts). `prefer` settles only what has no dates: a value from before edits were dated. */
function together(data: Record<string, string>, mine: (k: string) => string | null | undefined, prefer: 'mine' | 'theirs', here: string[]): Record<string, string> {
  const theirs = (k: string) => (typeof data[k] === 'string' ? data[k] : undefined);
  const own = (k: string) => MARK_KEYS.has(k) || k === RECORDS_KEY || k === VIBES_KEY;
  const pickOut = (keys: string[], get: (k: string) => string | null | undefined) => Object.fromEntries(keys.filter((k) => syncable(PREFIX + k) && !own(k)).flatMap((k) => { const v = get(k); return v == null ? [] : [[k, v]]; }));
  const out = mergeEdits(pickOut(here, mine), pickOut(Object.keys(data), theirs), prefer);
  // Highlights, notes, bookmarks and their colours come together verse by verse, so neither phone loses one (BIB-012).
  if ([...MARK_KEYS].some((k) => theirs(k) !== undefined)) Object.assign(out, mergeMarks(Object.fromEntries([...MARK_KEYS].map((k) => [k, mine(k)])), Object.fromEntries([...MARK_KEYS].map((k) => [k, theirs(k)]))));
  if (theirs(RECORDS_KEY) !== undefined) out[RECORDS_KEY] = mergeRecords(mine(RECORDS_KEY) ?? null, data[RECORDS_KEY]);
  if (theirs(VIBES_KEY) !== undefined) out[VIBES_KEY] = mergeVibes(mine(VIBES_KEY), data[VIBES_KEY]);
  return out;
}

/** Write a backup into this device. Returns the keys that changed. Keys only on this device are kept, and everything either
 *  copy added is kept too. Where nothing says which is newer, the backup wins. */
export function apply(data: Record<string, string>, store: Storage = localStorage, pending: Map<string, string> = unsaved): string[] { return bring(data, 'theirs', store, pending); }
/** The same before a write, on a phone with changes of its own: where nothing says which is newer, this phone wins. */
export function join(data: Record<string, string>, store: Storage = localStorage, pending: Map<string, string> = unsaved): string[] { return bring(data, 'mine', store, pending); }

/** A value this phone has no room to store still counts, and still goes into the backup. */
function bring(data: Record<string, string>, prefer: 'mine' | 'theirs', store: Storage, pending: Map<string, string>): string[] {
  const mine = (k: string) => pending.get(k) ?? store.getItem(PREFIX + k);
  const here = [...new Set([...Object.keys(store).filter((k) => k.startsWith(PREFIX)).map((k) => k.slice(PREFIX.length)), ...pending.keys()])];
  const changed: string[] = [];
  for (const [k, v] of Object.entries(together(data, mine, prefer, here))) {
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
  // What you listened to goes whether or not there's a backup (LEG-001). Said out loud even when nothing was stored:
  // on a full phone the player holds it only in memory.
  try { localStorage.removeItem(PREFIX + 'pod-listening'); } catch { /* storage blocked, so nothing is in it */ }
  announce(['pod-listening']);
}

let stop: (() => void) | null = null;

/** Start syncing for this person, after claimDevice. The backup is only ever written once this device holds
 *  everything in it: either this device has backed up as this person before (so its settings are newer), or the
 *  backup has just been pulled and merged in. Everything another phone changed since is joined in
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
  let seen: number | null = null; // the backup this phone last brought in, by when it was written
  const push = async (again = 0): Promise<void> => {
    try { if (!ready || readMeta().uid !== uid) return;
      // COST_FLAG: one Firestore read for every write. The free plan allows 50,000 reads a day but 20,000 writes, so writes run out first.
      if (!fresh) {
        const remote = await pullBackup(uid), data = remote && await current(remote.data);
        if (!live || readMeta().uid !== uid) return;
        seen = remote?.updatedAt ?? null;
        if (data) { joining = true; try { announce(join(data)); } finally { joining = false; } }
      }
      fresh = false;
      const sent = snapshot(); await pushBackup(uid, sent, seen);
      if (readMeta().uid !== uid) return;
      // Something saved during the upload is not in the backup yet: stay unsaved, and send it next.
      const newer = JSON.stringify(snapshot()) !== JSON.stringify(sent);
      writeMeta({ uid, dirty: newer, at: Date.now() });
      if (newer && live) { clearTimeout(timer); timer = window.setTimeout(() => void push(), 1500); }
    }
    catch (e) {
      // The other phone backed up between our look and our write: look again, so its changes aren't written over.
      if ((e as { code?: string })?.code === 'backup-moved' && live && again < 4) return push(again + 1);
      /* offline: stays dirty and is pushed next time */
    }
  };
  const onStore = (e: Event) => {
    const key = (e as CustomEvent).detail as string;
    if (joining || key === '*' || !syncable(PREFIX + key)) return;
    clearTimeout(timer); timer = window.setTimeout(() => void push(), 1500);
  };
  window.addEventListener('verse-store', onStore);
  stop = () => { live = false; clearTimeout(timer); window.removeEventListener('verse-store', onStore); };
  if (!ready) {
    try {
      const remote = await pullBackup(uid), data = remote && await current(remote.data);
      // Someone else may have signed in, or sync stopped, while this was loading: then it is not this phone's to keep.
      if (!live || readMeta().uid !== uid) return;
      seen = remote?.updatedAt ?? null;
      if (data) announce(apply(data));
      ready = fresh = true;
    } catch { return; /* offline: try again next time sync starts; nothing is written meanwhile */ }
  }
  await push();
}

export function stopSync() { stop?.(); stop = null; }
