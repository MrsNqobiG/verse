// One sound at a time. Whoever is about to be heard says so, and everyone else stops.
export type Who = 'podcast' | 'video' | 'reading' | 'microphone';
export const quiet = (who: Who) => { if (typeof window !== 'undefined') window.dispatchEvent?.(new CustomEvent<Who>('verse-quiet', { detail: who })); };
/** Calls back when something else starts to be heard. Returns the way to stop listening. */
export function onQuiet(me: Who, stop: (who: Who) => void): () => void {
  const on = (e: Event) => { const who = (e as CustomEvent<Who>).detail; if (who !== me) stop(who); };
  window.addEventListener('verse-quiet', on);
  return () => window.removeEventListener('verse-quiet', on);
}
