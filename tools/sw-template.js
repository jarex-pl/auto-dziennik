// Plik tworzony przez `npm run build`. Nie edytuj ręcznie.
const CACHE = 'autodziennik-__VERSION__-__HASH__';
const FILES = __FILES__;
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
