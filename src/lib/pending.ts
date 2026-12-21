// Values the phone would not store (storage full, or private browsing), kept in memory until the app closes, keyed
// without the 'verse:' prefix. Shared by the storage hook (store.ts) and backup (sync.ts), so a value that only lives here
// is still backed up, and is cleared with the rest of a person's data.
export const unsaved = new Map<string, string>();
