// Values the phone would not store (storage full, or private browsing), kept in memory until the app closes, keyed
// without the 'verse:' prefix. Shared by the storage hook (store.ts) and backup (sync.ts), so a value that only lives here
// is still backed up, and is cleared with the rest of a person's data.
export const unsaved = new Map<string, string>();
/** Whether the phone has really stored this, or it only lasts until the app closes. Ask before saying "saved". */
export const kept = (key: string) => !unsaved.has(key);
/** A stored value as it stands now, including one the phone would not store. Everything that acts on a setting reads it this way. */
export const raw = (key: string) => unsaved.get(key) ?? localStorage.getItem('verse:' + key);
export const peek = <T,>(key: string, init: T): T => { try { const s = raw(key); return s ? (JSON.parse(s) as T) : init; } catch { return init; } };
/** What to say when it isn't. */
export const FULL = "Your phone is out of space, so that only lasts until you close the app. Free up some space, then try again.";
