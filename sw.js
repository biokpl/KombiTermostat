// Çevrimdışı önbellek: yalnız uygulama dosyaları (Firebase verisi önbelleğe alınmaz).
// Kod dosyaları önce ağdan (güncel sürüm), ağ yoksa önbellekten.
const CACHE = 'kombi-v1.1.1';
const ASSETS = ['./', './index.html', './manifest.json', './css/app.css', './icons/icon-192.png', './icons/icon-512.png', './icons/bildirim-96.png',
  './js/app.js', './js/auth.js', './js/db.js', './js/ui.js', './js/dogalgaz.js', './js/fatura.js', './js/bildirim.js', './js/firebase-config.js',
  './js/views/pano.js', './js/views/program.js', './js/views/gaz.js', './js/views/ayarlar.js', './js/views/faturalar.js'];
self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(ASSETS.map((u) => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((x) => x !== CACHE).map((x) => caches.delete(x)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;   // Firebase, Google girişi, yazı tanıma: tarayıcıya bırak
  e.respondWith(fetch(e.request).then((r) => {
    if (r.ok) { const k = r.clone(); caches.open(CACHE).then((c) => c.put(e.request, k)); }
    return r;
  }).catch(() => caches.match(e.request, { ignoreSearch: true })));
});

// Bildirim: kombi ünitesi gönderir {b: başlık, m: metin, acil}
self.addEventListener('push', (e) => {
  let d = {}; try { d = e.data.json(); } catch { /* boş */ }
  e.waitUntil(self.registration.showNotification(d.b || 'Kombi Termostat', { body: d.m || '', icon: './icons/icon-192.png', badge: './icons/bildirim-96.png', tag: d.b, renotify: true, requireInteraction: !!d.acil }));
});
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((l) => l.length ? l[0].focus() : self.clients.openWindow('./index.html')));
});
