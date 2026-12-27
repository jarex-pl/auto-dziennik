// Plik tworzony przez `npm run build`. Nie edytuj ręcznie.
const CACHE = 'autodziennik-1.3.0-95d39f0f3a';
const FILES = [
 "./",
 "fonts/inter-latin-ext.woff2",
 "fonts/inter-latin.woff2",
 "garaz.png",
 "icons/apple-touch-icon.png",
 "icons/icon-192.png",
 "icons/icon-512.png",
 "icons/icon.svg",
 "icons/maskable-512.png",
 "js/app.js",
 "js/backup.js",
 "js/config.js",
 "js/store.js",
 "js/updates.js",
 "js/version.js",
 "lib/autotable.min.js",
 "lib/fonts.js",
 "lib/jspdf.umd.min.js",
 "lib/qr.js",
 "lib/report.js",
 "manifest.webmanifest",
 "styles.css",
 "vendor/firebase.js"
];
self.addEventListener('install', (e) => e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: 'reload' }))))));
self.addEventListener('message', (e) => { if (e.data === 'aktualizuj') self.skipWaiting(); });
self.addEventListener('activate', (e) => e.waitUntil(caches.keys()
  .then((keys) => Promise.all(keys.filter((k) => k.startsWith('autodziennik-') && k !== CACHE).map((k) => caches.delete(k))))
  .then(() => self.clients.claim())));
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin || /\/version\.json$|\.apk$/.test(url.pathname)) return;
  // Cała aplikacja zawsze z jednej wersji: z pamięci, a sieć tylko dla plików spoza listy.
  const key = e.request.mode === 'navigate' ? './' : e.request;
  e.respondWith(caches.open(CACHE).then(async (c) => {
    const hit = await c.match(key, { ignoreSearch: true });
    // Inna strona pod tym samym adresem mogła wyczyścić pamięć: wtedy uzupełnij ją od nowa.
    if (!hit && key === './') e.waitUntil(c.addAll(FILES).catch(() => {}));
    return hit || fetch(e.request);
  }));
});
