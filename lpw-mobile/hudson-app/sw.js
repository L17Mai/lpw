// Lets the app open without internet. The app itself is taken fresh when there is internet; the engine, which never changes for one version, is kept.
const V = '1229141144', APP = 'hudson-app-' + V, ENG = 'lpw-engine-0.21.0', FILES = ["./", "app.css", "app.js", "boot.js", "brain.js", "forms.js", "icon-192.png", "icon-512.png", "icon-round-512.png", "local.js", "manifest.json", "other.png", "privacy.html", "type/commit-mono-latin-400-normal.woff2", "type/mona-wide.woff2", "type/onest.woff2", "web.js"];
self.addEventListener('install', (e) => { self.skipWaiting(); e.waitUntil(caches.open(APP).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: 'reload' }))))) });
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((K) => Promise.all(K.filter((k) => k.startsWith('hudson-app-') && k !== APP).map((k) => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET') return;
  if (u.host === 'cdn.jsdelivr.net') { e.respondWith(caches.open(ENG).then(async (c) => (await c.match(e.request.url)) || fetch(e.request).then((r) => { if (r.ok || r.type === 'opaque') c.put(e.request.url, r.clone()).catch(() => {}); return r }))); return }
  if (u.origin !== location.origin) return;
  e.respondWith((async () => { const c = await caches.open(APP), kept = await c.match(e.request, { ignoreSearch: true });
    const net = fetch(e.request, { cache: 'no-cache' }).then((r) => { if (r.ok) c.put(u.origin + u.pathname, r.clone()).catch(() => {}); return r }); if (!kept) return net; net.catch(() => {});
    return Promise.race([net.catch(() => kept), new Promise((ok) => setTimeout(() => ok(kept), 2500))]) })());
});
