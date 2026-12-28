// Plik tworzony przez `npm run build`. Nie edytuj ręcznie.
const CACHE = 'autodziennik-__VERSION__-__HASH__';
// Plik i jego odcisk. Przy aktualizacji pobierają się tylko pliki, które naprawdę się zmieniły.
const HASHES = __FILES__;
const FILES = Object.keys(HASHES), LIST = './__spis';
async function fill() {
  const now = await caches.open(CACHE), before = [];
  for (const k of await caches.keys()) if (k.startsWith('autodziennik-') && k !== CACHE) {
    const c = await caches.open(k), list = await c.match(LIST);
    if (list) before.push([c, await list.json()]);
  }
  await Promise.all(FILES.map(async (f) => {
    for (const [c, list] of before) if (list[f] === HASHES[f]) { const r = await c.match(f); if (r) return now.put(f, r); }
    // Odcisk pilnuje, żeby nie zapisać starej ani uszkodzonej kopii pliku.
    const r = await fetch(new Request(f, { cache: 'reload', integrity: HASHES[f] }));
    if (!r.ok) throw new Error(f);
    return now.put(f, r);
  }));
  await now.put(LIST, new Response(JSON.stringify(HASHES)));
}
self.addEventListener('install', (e) => e.waitUntil(fill()));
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
    if (!hit && key === './') e.waitUntil(fill().catch(() => {}));
    return hit || fetch(e.request);
  }));
});
