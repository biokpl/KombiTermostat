// Önbellek: uygulama dosyaları + Firebase giriş kütüphanesi (Firebase verisi önbelleğe alınmaz).
// Uygulama dosyaları hemen önbellekten gelir, arkada ağdan tazelenir (açılış ağı beklemez).
// Sürümlü Firebase kütüphanesi değişmez: bir kez indirilir, sonra hep önbellekten.
const CACHE = 'kombi-v1.10.10';
const SDK = 'https://www.gstatic.com/firebasejs/10.12.2/';
const ASSETS = ['./', './index.html', './manifest.json', './css/app.css', './icons/icon-192.png', './icons/icon-512.png', './icons/bildirim-96.png',
  './js/app.js', './js/auth.js', './js/db.js', './js/ui.js', './js/dogalgaz.js', './js/fatura.js', './js/bildirim.js', './js/firebase-config.js',
  './js/hava.js', './js/grafik.js', './js/yanma.js', './js/sahne.js', './js/gok.js', './img/kadran.webp', './img/kadran_isik.webp', './img/kadran_dugme.webp', './js/views/disari.js', './js/views/rapor.js', './js/views/pano.js', './js/views/program.js', './js/views/gaz.js', './js/views/ayarlar.js', './js/views/faturalar.js'];
self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => Promise.all([
    c.addAll(ASSETS.map((u) => new Request(u, { cache: 'reload' }))),
    c.addAll([SDK + 'firebase-app.js', SDK + 'firebase-auth.js']).catch(() => {}),
  ])).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((x) => x !== CACHE).map((x) => caches.delete(x)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET') return;
  if (e.request.url.startsWith(SDK)) {                     // değişmez kütüphane: önce önbellek
    e.respondWith(caches.match(e.request).then((c) => c || fetch(e.request).then((r) => {
      if (r.ok) { const k = r.clone(); caches.open(CACHE).then((x) => x.put(e.request, k)); }
      return r;
    })));
    return;
  }
  if (u.origin !== location.origin) return;                // veritabanı, Google girişi, yazı tanıma: tarayıcıya bırak
  const ag = fetch(e.request).then((r) => {
    if (r.ok) { const k = r.clone(); caches.open(CACHE).then((c) => c.put(e.request, k)); }
    return r;
  });
  e.respondWith(caches.match(e.request, { ignoreSearch: true }).then((c) => c || ag));
  e.waitUntil(ag.catch(() => {}));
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
