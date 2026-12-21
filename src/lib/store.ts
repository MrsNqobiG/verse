import { useCallback, useEffect, useState, type SetStateAction } from 'react';
// Local-first persistence. Everything stays on the device until the user turns on sync (POPIA minimality, brief §15.1.3).
// Every hook using the same key stays in step (e.g. the You page and the shell both read 'a11y').
// A change the phone would not store (full, or private browsing) still counts until the app closes: it is kept here.
const unsaved = new Map<string, string>();
const raw = (key: string) => unsaved.get(key) ?? localStorage.getItem('verse:' + key);
if (typeof window !== 'undefined') window.addEventListener?.('verse-store', (e) => { if ((e as CustomEvent).detail === '*') unsaved.clear(); }); // everything was erased
const read = <T,>(key: string, init: T): T => { try { const s = raw(key); return s ? (JSON.parse(s) as T) : init; } catch { return init; } };
function write(key: string, v: unknown) {
  const next = JSON.stringify(v);
  try { if (raw(key) === next) return; } catch { /* storage blocked: keep it in memory below */ }
  try { localStorage.setItem('verse:' + key, next); unsaved.delete(key); } catch { unsaved.set(key, next); }
  window.dispatchEvent(new CustomEvent('verse-store', { detail: key }));
}
export function usePersist<T>(key: string, init: T) {
  const [v, setV] = useState<T>(() => read(key, init));
  useEffect(() => write(key, v), [key, v]);
  // Saved as it is set, not only after the next render: a screen that sets something and closes never gets that render.
  const set = useCallback((x: SetStateAction<T>) => {
    const next = typeof x === 'function' ? (x as (p: T) => T)(read(key, init)) : x;
    write(key, next); setV(next);
  }, [key]);
  useEffect(() => {
    const on = (e: Event) => { if ((e as CustomEvent).detail === key || (e as CustomEvent).detail === '*') setV(read(key, init)); };
    window.addEventListener('verse-store', on); return () => window.removeEventListener('verse-store', on);
  }, [key]);
  return [v, set] as const;
}
