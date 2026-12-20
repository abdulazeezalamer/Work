// تشتغل بدون نت: النت أول (عشان التحديث يوصل)، ولو ما فيه ناخذ المحفوظ
const CACHE = 'dawam-4';
const FILES = ['./', 'index.html', 'style.css', 'engine.js', 'sky.js', 'app.js', 'font.woff2', 'manifest.webmanifest', 'icon-180.png', 'icon-192.png', 'icon-512.png'];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((n) => n.startsWith('dawam-') && n !== CACHE).map((n) => caches.delete(n)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || !e.request.url.startsWith(self.registration.scope)) return;
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const saved = await cache.match(e.request, { ignoreSearch: true });
    const net = fetch(e.request).then((r) => { if (r.ok) cache.put(e.request, r.clone()); return r; });
    if (!saved) return net;
    // نت ضعيف: ما ننتظر أكثر من ثانية ونص
    return Promise.race([net.catch(() => saved), new Promise((r) => setTimeout(() => r(saved), 1500))]);
  })());
});
