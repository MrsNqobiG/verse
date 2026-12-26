// One sound at a time. Whoever is about to be heard says so, and everyone else stops.
export type Who = 'podcast' | 'video' | 'reading' | 'microphone';
export const quiet = (who: Who) => { if (typeof window !== 'undefined') window.dispatchEvent?.(new CustomEvent<Who>('verse-quiet', { detail: who })); };
/** Calls back when something else starts to be heard. Returns the way to stop listening. */
export function onQuiet(me: Who, stop: (who: Who) => void): () => void {
  const on = (e: Event) => { const who = (e as CustomEvent<Who>).detail; if (who !== me) stop(who); };
  window.addEventListener('verse-quiet', on);
  return () => window.removeEventListener('verse-quiet', on);
}

// What can be heard right now, so voice control never takes the app's own voices for a person's (ACC-003).
type Source = { readonly paused: boolean };
const sources = new Map<string, Source>();
/** Notes something that makes sound. Each place holds one, so a new recording takes over from the last. */
export const sounds = <T extends Source>(place: string, it: T): T => { sources.set(place, it); return it; };
/** True while the app is reading, playing a recording or playing a video. Podcasts switch voice control off instead. */
export const appSounding = () => [...sources.values()].some((s) => !s.paused) || (typeof speechSynthesis !== 'undefined' && speechSynthesis.speaking);
