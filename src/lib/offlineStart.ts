// The service worker only starts after the app has loaded, so on a first visit it never sees the files that loaded before it.
// Without them, someone who opens the app once and then loses signal gets a blank page. So the page hands it the list.

/** This site's own files among what the page has loaded. */
export const ownFiles = (loaded: { name: string }[], origin: string) =>
  [...new Set(loaded.map((e) => e.name).filter((u) => { try { return new URL(u).origin === origin && !u.endsWith('/sw.js'); } catch { return false; } }))];

export function startOffline() {
  if (!('serviceWorker' in navigator)) return;
  const sw = navigator.serviceWorker;
  const keep = () => sw.controller?.postMessage({ keep: ownFiles(performance.getEntriesByType('resource'), location.origin) });
  // Whenever a worker takes over, first visit or update: the list may have gone to the one before it, which can save the files
  // but doesn't know to move the start page.
  sw.addEventListener('controllerchange', keep);
  // And when signal comes back, in case it went while the new version was being saved.
  window.addEventListener('online', keep);
  // Later visits too: a new version has new files, and the saved start page moves to it once they're all here.
  if (sw.controller) { if (document.readyState === 'complete') keep(); else window.addEventListener('load', keep, { once: true }); }
  sw.register('/sw.js').catch(() => undefined); // private windows and some in-app browsers refuse it; the app still works online
}
