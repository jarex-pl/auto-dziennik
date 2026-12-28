// Plik tworzony przez `npm run build`. Nie edytuj ręcznie.
const CACHE = 'autodziennik-1.6.0-9ee2139039';
// Plik i jego odcisk. Przy aktualizacji pobierają się tylko pliki, które naprawdę się zmieniły.
const HASHES = {
 "./": "sha256-W6jknm91sIBx2gyfEzCR2Q0gQ68unK2nqXAIpcAnIv0=",
 "fonts/inter-latin-ext.woff2": "sha256-NLnFBMq3pz43t0Y0OkSRMuVs97VIGvLLgdx03P8lyVY=",
 "fonts/inter-latin.woff2": "sha256-MQDndehhbNJhG+7PojpCY9cDdYZ4m0PwNSNqLm+9TGI=",
 "garaz.png": "sha256-cRJpQfzoNWIzcFYLZNdY+B0qqVEy+p+fff7YqZu8maA=",
 "icons/apple-touch-icon.png": "sha256-WqqQl6bJV1WTgqNb2HWhc0iN9u1j9tYaXCz+69wjuyA=",
 "icons/icon-192.png": "sha256-7PXhI6DLiq3ykNhFOfqnoZXqnECe0AaUOQIivye/D3Y=",
 "icons/icon-512.png": "sha256-EGweRYCVE5s267ptXDzyPI0Iuy+hkmuox2OWn13F5ME=",
 "icons/icon.svg": "sha256-1H23PsCqB+zcc+FT5ZPiTVswPl2I3gYD4daeDkk9HHg=",
 "icons/maskable-512.png": "sha256-EU7BXJxONLGDVRH9mKngeysd/dPXuWGNLTViKR7bvZY=",
 "js/app.js": "sha256-UaHPH6pz/PZlU0b3MYt/qpDPTDqoPv0h0A4XJ52piw0=",
 "js/backup.js": "sha256-beStDq5p6GWQ/uGV8c/5/dPW72A9W/yFoNBG8P+QU6g=",
 "js/config.js": "sha256-Sr5yx0azqYfk8rcOy8K3uTF29I1h7C/PUbUg3Xm5LUA=",
 "js/scan.js": "sha256-goVpQx3XgnuWHXCsVYS+vIGNMyiFIiZQgtJ9qt9u1+0=",
 "js/store.js": "sha256-HYvLDWSTgw7j3285wSMjFSpCnN977HSqvp6fHjpQuME=",
 "js/updates.js": "sha256-afG0TdJreWvQ6RCH0Hm1RKSeUJWISS1WfgZfTfx1jAw=",
 "js/version.js": "sha256-AsA+njuSvCVAyyN/SuHNt+QnKZrF8J6qKQ80t4REjHQ=",
 "lib/autotable.min.js": "sha256-g92OWuKUNr09PvT0qRUSWzlRJkmUwl3gNZ0/vRBavhU=",
 "lib/fonts.js": "sha256-6sgoHlARHLeoUdaVdxN9KbPlKwKikVDzqO80larQ5qQ=",
 "lib/jspdf.umd.min.js": "sha256-5lUfzcMvCdaFOyxRJtGNAdlEfg2mGKQaEevu4PbCDVQ=",
 "lib/qr.js": "sha256-eeyG+ChWAFsciHkFz8z8++w4Icphx/1alS+qX3ePeRw=",
 "lib/report.js": "sha256-E7PdggslQoihlCdZEhf/wYschTpLzvZics10JJmEdko=",
 "manifest.webmanifest": "sha256-Yh0kSOTJY9BVWVvPw/FyiUmmI2ZtKUmNbWKzUOBbkyM=",
 "styles.css": "sha256-54nXoW8nmHs2Wth/W/ifk85m88MySMmUlV8sj+/XKfI=",
 "vendor/firebase.js": "sha256-ezR2TyFM/BSvIaWoI7f3Ld8ltUSHBtbHFN2er/7Mi50="
};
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
