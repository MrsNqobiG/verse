import { useCallback, useEffect, useState, type SetStateAction } from 'react';
// Local-first persistence. Everything stays on the device until the user turns on sync (POPIA minimality, brief §15.1.3).
// Every hook using the same key stays in step (e.g. the You page and the shell both read 'a11y').
// A change the phone would not store (full, or private browsing) still counts until the app closes: it is kept in `unsaved`.
import { peek as read, raw, unsaved } from './pending';
import { EDITS_KEY, dated, readDates } from './edits';
import { syncable } from './sync';
// Anything stored from outside this hook (a restore, a sign-out, another account taking over, an erase) replaces the
// memory copy, so an old value can never come back over it.
let ours = false;
if (typeof window !== 'undefined') window.addEventListener?.('verse-store', (e) => { if (ours) return; const k = (e as CustomEvent).detail; if (k === '*') unsaved.clear(); else unsaved.delete(k); });
const keep = (key: string, v: string) => { try { localStorage.setItem('verse:' + key, v); unsaved.delete(key); } catch { unsaved.set(key, v); } };
/** `again`: the person asked for this save, so a value the phone turned away earlier gets another go at being stored. */
export function write(key: string, v: unknown, again = false) {
  const next = JSON.stringify(v);
  try { if (raw(key) === next && !(again && unsaved.has(key))) return; } catch { /* storage blocked: keep it in memory below */ }
  let before: string | null = null; try { before = raw(key); } catch { /* storage blocked */ }
  keep(key, next);
  // Only what someone did is dated, never a screen storing its starting value, so two phones know which is newer (edits.ts).
  if (again && before !== next && syncable('verse:' + key)) try { keep(EDITS_KEY, JSON.stringify(dated(readDates(raw(EDITS_KEY)), key, before, next))); } catch { /* storage blocked */ }
  ours = true; try { window.dispatchEvent(new CustomEvent('verse-store', { detail: key })); } finally { ours = false; }
}
export function usePersist<T>(key: string, init: T) {
  // Held with the key it came from. When the key changes, the new one's value is read before anything can be written to it:
  // otherwise one chapter's journal would be stored over the next one's.
  const [held, setHeld] = useState<{ key: string; v: T }>(() => ({ key, v: read(key, init) }));
  const now = held.key === key ? held : { key, v: read(key, init) }, v = now.v;
  if (now !== held) setHeld(now);
  useEffect(() => write(key, v), [key, v]);
  // Saved as it is set, not only after the next render: a screen that sets something and closes never gets that render.
  const set = useCallback((x: SetStateAction<T>) => {
    const next = typeof x === 'function' ? (x as (p: T) => T)(read(key, init)) : x;
    write(key, next, true); setHeld({ key, v: next });
  }, [key]);
  useEffect(() => {
    const on = (e: Event) => { if ((e as CustomEvent).detail === key || (e as CustomEvent).detail === '*') setHeld({ key, v: read(key, init) }); };
    window.addEventListener('verse-store', on); return () => window.removeEventListener('verse-store', on);
  }, [key]);
  return [v, set] as const;
}
