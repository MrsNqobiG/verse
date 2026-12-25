// Offline-first service worker. App shell is cached on install; the Bible corpus and
// seed data are cached on first use (stale-while-revalidate) so reading works offline.
const VERSION = 'verse-v1';
// Our files are the same whoever asks, so a saved copy counts even if the server says "Vary: Origin" and the asking differs.
const SAME = { ignoreVary: true };
const SHELL = ['/manifest.webmanifest', '/icon.svg'];
self.addEventListener('install', (e) => {
  // An update leaves the saved start page alone until the new one can really open: losing signal now mustn't leave them with nothing.
  e.waitUntil(caches.open(VERSION).then(async (c) => {
    await c.addAll(SHELL);
    if (await c.match('/index.html')) await freshShell(c); else await c.add('/index.html');
  }).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(
    // Only old app-shell caches go; downloaded Bibles (verse-bible-*) are the reader's and stay.
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k.startsWith('verse-v') && k !== VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});
// What the page loaded before this worker was running (src/lib/offlineStart.ts), so one visit is enough to work offline.
self.addEventListener('message', (e) => {
  const urls = Array.isArray(e.data?.keep) ? e.data.keep.filter((u) => new URL(u, location.origin).origin === location.origin) : [];
  e.waitUntil(caches.open(VERSION).then((c) => Promise.all(urls.map(async (u) => {
    if (await c.match(u, SAME)) return;
    const res = await fetch(u).catch(() => null);
    if (res?.ok) await c.put(u, res);
  })).then(() => freshShell(c))));
});
// The page that opens with no signal follows the app: without this, an old install keeps opening the version it began with.
// Only once every file that page starts from is saved, or it would open to nothing.
async function freshShell(c) {
  const res = await fetch('/index.html', { cache: 'no-cache' }).catch(() => null); if (!res?.ok) return;
  const needs = [...(await res.clone().text()).matchAll(/(?:src|href)="(\/[^"]+)"/g)].map((m) => m[1]);
  if ((await Promise.all(needs.map((u) => c.match(u, SAME)))).every(Boolean)) await c.put('/index.html', res);
}
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  if (req.mode === 'navigate') {
    e.respondWith(fetch(req).catch(() => caches.match('/index.html')));
    return;
  }
  e.respondWith(
    caches.open(VERSION).then(async (cache) => {
      const hit = await cache.match(req, SAME);
      const net = fetch(req).then((res) => { if (res.ok) cache.put(req, res.clone()); return res; }).catch(() => hit);
      return hit || net;
    }),
  );
});
