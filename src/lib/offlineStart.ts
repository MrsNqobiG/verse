// The service worker only starts after the app has loaded, so on a first visit it never sees the files that loaded before it.
// Without them, someone who opens the app once and then loses signal gets a blank page. So the page hands it the list.

/** This site's own files among what the page has loaded. */
export const ownFiles = (loaded: { name: string }[], origin: string) =>
  [...new Set(loaded.map((e) => e.name).filter((u) => { try { return new URL(u).origin === origin && !u.endsWith('/sw.js'); } catch { return false; } }))];

export function startOffline() {
  if (!('serviceWorker' in navigator)) return;
  const sw = navigator.serviceWorker;
  if (!sw.controller) sw.addEventListener('controllerchange', () => sw.controller?.postMessage({ keep: ownFiles(performance.getEntriesByType('resource'), location.origin) }), { once: true });
  sw.register('/sw.js').catch(() => undefined); // private windows and some in-app browsers refuse it; the app still works online
}
