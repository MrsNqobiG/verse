import { useEffect, useState } from 'react';
// Local-first persistence. Everything stays on the device until the user turns on sync (POPIA minimality, brief §15.1.3).
// Every hook using the same key stays in step (e.g. the You page and the shell both read 'a11y').
const read = <T,>(key: string, init: T): T => { try { const s = localStorage.getItem('verse:' + key); return s ? (JSON.parse(s) as T) : init; } catch { return init; } };
export function usePersist<T>(key: string, init: T) {
  const [v, setV] = useState<T>(() => read(key, init));
  useEffect(() => {
    try {
      const next = JSON.stringify(v);
      if (localStorage.getItem('verse:' + key) !== next) { localStorage.setItem('verse:' + key, next); window.dispatchEvent(new CustomEvent('verse-store', { detail: key })); }
    } catch { /* quota/private mode */ }
  }, [key, v]);
  useEffect(() => {
    const on = (e: Event) => { if ((e as CustomEvent).detail === key || (e as CustomEvent).detail === '*') setV(read(key, init)); };
    window.addEventListener('verse-store', on); return () => window.removeEventListener('verse-store', on);
  }, [key]);
  return [v, setV] as const;
}
