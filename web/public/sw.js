// Network first, cache as fallback: fresh data online, last good copy offline.
// Raise the version when this file changes. v1 stored a new copy on every dashboard refresh, so old caches are deleted.
const CACHE = 'agent-web-v2';
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(
  caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())
));
self.addEventListener('fetch', (e) => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== location.origin) return;
  const key = url.origin + url.pathname; // one copy per file, whatever the query string
  e.respondWith(
    fetch(req).then((res) => {
      if (res.ok) {
        const copy = res.clone();
        e.waitUntil(caches.open(CACHE).then((c) => c.put(key, copy)));
      }
      return res;
    }).catch(() => caches.match(key).then((hit) => hit || Response.error()))
  );
});
