// Plik tworzony przez `npm run build`. Nie edytuj ręcznie.
const CACHE = 'autodziennik-1.6.2-761e44e975';
// Plik i jego odcisk. Przy aktualizacji pobierają się tylko pliki, które naprawdę się zmieniły.
const HASHES = {
 "./": "sha256-ZuO4Pb3dUE82mJfh3BISpUN34ifDBVIvABvbfNpVbNo=",
 "fonts/inter-latin-ext.woff2": "sha256-NLnFBMq3pz43t0Y0OkSRMuVs97VIGvLLgdx03P8lyVY=",
 "fonts/inter-latin.woff2": "sha256-MQDndehhbNJhG+7PojpCY9cDdYZ4m0PwNSNqLm+9TGI=",
 "garaz.png": "sha256-cRJpQfzoNWIzcFYLZNdY+B0qqVEy+p+fff7YqZu8maA=",
 "icons/apple-touch-icon.png": "sha256-WqqQl6bJV1WTgqNb2HWhc0iN9u1j9tYaXCz+69wjuyA=",
 "icons/icon-192.png": "sha256-7PXhI6DLiq3ykNhFOfqnoZXqnECe0AaUOQIivye/D3Y=",
 "icons/icon-512.png": "sha256-EGweRYCVE5s267ptXDzyPI0Iuy+hkmuox2OWn13F5ME=",
 "icons/icon.svg": "sha256-1H23PsCqB+zcc+FT5ZPiTVswPl2I3gYD4daeDkk9HHg=",
 "icons/maskable-512.png": "sha256-EU7BXJxONLGDVRH9mKngeysd/dPXuWGNLTViKR7bvZY=",
 "js/ai-panel.js": "sha256-gU0gTORw4kAiPb9mnqbCx/NOy5Z2uG9rkMYkkjCkFtU=",
 "js/ai.js": "sha256-gsjtdprUaX0E/YFki0/GtR5IbCY/VKGb7Em0lfDll4Y=",
 "js/app.js": "sha256-6ABSbGeSBFw2v2/kyeyKdnAA+sDGcUl7Sz89VbKBuCs=",
 "js/backup.js": "sha256-beStDq5p6GWQ/uGV8c/5/dPW72A9W/yFoNBG8P+QU6g=",
 "js/config.js": "sha256-62zRUS2F8YOcBbcLhrmOn763rAYa3QNzREKOSZg96yI=",
 "js/scan.js": "sha256-OLrybFCcnkzCRfTQ06oW6EKB3083zY2PmnNsFY6Z7AI=",
 "js/store.js": "sha256-7tQzkJLG2zBLnYSbgOWJM8gjRGMZe/8MzWRdS15+1xA=",
 "js/updates.js": "sha256-afG0TdJreWvQ6RCH0Hm1RKSeUJWISS1WfgZfTfx1jAw=",
 "js/version.js": "sha256-ree54GfHTIPILgl1bquaROLryjDFRC+lyg8ldrwakmk=",
 "lib/autotable.min.js": "sha256-g92OWuKUNr09PvT0qRUSWzlRJkmUwl3gNZ0/vRBavhU=",
 "lib/fonts.js": "sha256-6sgoHlARHLeoUdaVdxN9KbPlKwKikVDzqO80larQ5qQ=",
 "lib/jspdf.umd.min.js": "sha256-5lUfzcMvCdaFOyxRJtGNAdlEfg2mGKQaEevu4PbCDVQ=",
 "lib/qr.js": "sha256-eeyG+ChWAFsciHkFz8z8++w4Icphx/1alS+qX3ePeRw=",
 "lib/report.js": "sha256-E7PdggslQoihlCdZEhf/wYschTpLzvZics10JJmEdko=",
 "manifest.webmanifest": "sha256-Yh0kSOTJY9BVWVvPw/FyiUmmI2ZtKUmNbWKzUOBbkyM=",
 "styles.css": "sha256-BMaxszEgHAEqCtPMv28S7ydD9XF3bxjGPIrhjGnIDgw=",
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
