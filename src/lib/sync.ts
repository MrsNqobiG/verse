// Back up and sync: copies this device's personal Verse data to the person's own cloud backup and back.
// Only runs after sign-in AND the "Back up and sync" consent. Offline Bible text, audio links and device-only
// choices (consents, pending sign-in email) never leave the device.
import { pullBackup, pushBackup } from './cloud';

const PREFIX = 'verse:';
const DEVICE_ONLY = ['bible:', 'audio:', 'consents', 'signin-email', 'sync-meta'];
export const syncable = (fullKey: string) => fullKey.startsWith(PREFIX) && !DEVICE_ONLY.some((p) => fullKey.slice(PREFIX.length).startsWith(p));

/** The data to back up: raw stored strings keyed without the prefix. */
export function snapshot(store: Storage = localStorage): Record<string, string> {
  const out: Record<string, string> = {};
  for (const k of Object.keys(store)) if (syncable(k)) out[k.slice(PREFIX.length)] = store.getItem(k)!;
  return out;
}

/** Write a backup into this device. Returns the keys that changed. Keys only on this device are kept. */
export function apply(data: Record<string, string>, store: Storage = localStorage): string[] {
  const changed: string[] = [];
  for (const [k, v] of Object.entries(data)) {
    if (!syncable(PREFIX + k) || typeof v !== 'string') continue;
    if (store.getItem(PREFIX + k) !== v) { store.setItem(PREFIX + k, v); changed.push(k); }
  }
  return changed;
}

type Meta = { dirty?: boolean; at?: number };
const META = PREFIX + 'sync-meta';
const readMeta = (): Meta => { try { return JSON.parse(localStorage.getItem(META) || '{}'); } catch { return {}; } };
const writeMeta = (m: Meta) => { localStorage.setItem(META, JSON.stringify(m)); window.dispatchEvent(new CustomEvent('verse-sync', { detail: m })); };
export const lastSynced = () => readMeta().at;

let stop: (() => void) | null = null;

/** Start syncing for this person. Unsaved changes made offline win; otherwise the backup is pulled first. */
export async function startSync(uid: string) {
  stopSync();
  let timer: number | undefined;
  const push = async () => {
    try { await pushBackup(uid, snapshot()); writeMeta({ dirty: false, at: Date.now() }); }
    catch { /* offline: stays dirty and is pushed next time */ }
  };
  const onStore = (e: Event) => {
    const key = (e as CustomEvent).detail as string;
    if (key === '*' || !syncable(PREFIX + key)) return;
    writeMeta({ ...readMeta(), dirty: true });
    clearTimeout(timer); timer = window.setTimeout(push, 1500);
  };
  window.addEventListener('verse-store', onStore);
  stop = () => { clearTimeout(timer); window.removeEventListener('verse-store', onStore); };
  if (!readMeta().dirty) {
    try {
      const remote = await pullBackup(uid);
      if (remote) for (const k of apply(remote.data)) window.dispatchEvent(new CustomEvent('verse-store', { detail: k }));
    } catch { /* offline: carry on with local data */ }
  }
  await push();
}

export function stopSync() { stop?.(); stop = null; }
