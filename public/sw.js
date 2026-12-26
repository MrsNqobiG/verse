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
  e.waitUntil(caches.open(VERSION).then((c) => Promise.all(urls.map((u) => save(c, u))).then(() => freshShell(c))));
});
const get = (u, how = {}) => fetch(u, { ...how, signal: AbortSignal.timeout?.(30000) }).catch(() => null); // never held up for good by a dead line
async function save(c, u) {
  if (await c.match(u, SAME)) return;
  const res = await get(u);
  if (res?.ok) await c.put(u, res).catch(() => undefined); // cut off half-way through the file: next time, then
}
// The page that opens with no signal follows the app: without this, an old install keeps opening the version it began with.
// The new page is put by first, then the files it starts from. It takes over once they're all here, or it would open to
// nothing. If signal goes half-way, what is put by is picked up again next time, and opens with no signal if it's complete.
// It stays put by after it takes over: without locks another worker may have just put a newer one there, and clearing the place
// would lose that. Offline the one put by is looked at first, so the newest complete one opens.
const NEXT = '/index.next.html';
async function whole(c) {
  const next = await c.match(NEXT); if (!next) return null;
  const needs = [...(await next.clone().text()).matchAll(/(?:src|href)="(\/[^"]+)"/g)].map((m) => m[1]);
  return { next, needs, ready: (await Promise.all(needs.map((u) => c.match(u, SAME)))).every(Boolean) };
}
// One at a time, across an old worker and a new one too: two at once could finish in the wrong order and bring back an older page.
let turn = Promise.resolve();
const inTurn = (f) => (self.navigator?.locks ? self.navigator.locks.request('verse-shell', f) : (turn = turn.then(f, f)));
// When the server sent it. Without locks an old worker and a new one can overlap, so a page never replaces one sent after it.
const sent = (r) => Date.parse(r?.headers?.get('date') ?? '') || 0;
const settle = async (c) => { const now = await whole(c); if (now?.ready) await c.put('/index.html', now.next); };
const freshShell = (c) => inTurn(async () => {
  await settle(c); // one that is all here is kept before the next is fetched: if signal goes, that's the one that opens
  const res = await get('/index.html', { cache: 'no-cache' }), have = Math.max(sent(await c.match(NEXT)), sent(await c.match('/index.html')));
  if (res?.ok && !(sent(res) && sent(res) < have)) await c.put(NEXT, res).catch(() => undefined);
  await Promise.all(((await whole(c))?.needs ?? []).map((u) => save(c, u)));
  await settle(c);
});
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  if (req.mode === 'navigate') {
    e.respondWith(fetch(req).catch(async () => {
      const c = await caches.open(VERSION), now = await whole(c);
      return now?.ready ? now.next : c.match('/index.html');
    }));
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
