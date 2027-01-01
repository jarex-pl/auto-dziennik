// Plik tworzony przez `npm run build`. Nie edytuj ręcznie.
const CACHE = 'autodziennik-1.10.0-18566d98ec';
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
 "js/ai-panel.js": "sha256-RDm+mbjSG+iqP4f0yjPeBJTLHojMnj2HQlmVHAvBEiA=",
 "js/ai-tasks.js": "sha256-i3mq0kb48o4SiDf7ooOUcd1zYFGN+4k/+3me4j6p+xg=",
 "js/ai.js": "sha256-3ovEZPvqajTt/+EvMxPiubSABTEjx+a1j/+bRuAMSRk=",
 "js/app.js": "sha256-GLheotM7+rSFbQh2bfJwe9Vjbmy+eUlja+GzkoDHxIk=",
 "js/backup.js": "sha256-LGjsV6OMUWHTedliG4AyxZ+G/EQ8cyDcrDKD+g/kZvs=",
 "js/config.js": "sha256-e/UM14SxzT8IJPvhE1cKA7SIui5HY/Yw/6B96Qqk+9o=",
 "js/scan.js": "sha256-J1ZNt6zvJcSApBLuuiTI1HlV6tDGX3dIwndCEjFcwHc=",
 "js/store.js": "sha256-gCKoRI4kGJIkcvaZscVGeLUbl2VJHnXtdSsFHxKWNA8=",
 "js/updates.js": "sha256-SKzxrzx93xat2F5eGcOm+vlWFpTgS92qRqWDzDLGTMg=",
 "js/version.js": "sha256-MkOIXPg+RVHAH3yziLgLmruVoQYNTkpJKEzBAugujp4=",
 "lib/autotable.min.js": "sha256-g92OWuKUNr09PvT0qRUSWzlRJkmUwl3gNZ0/vRBavhU=",
 "lib/fonts.js": "sha256-6sgoHlARHLeoUdaVdxN9KbPlKwKikVDzqO80larQ5qQ=",
 "lib/jspdf.umd.min.js": "sha256-5lUfzcMvCdaFOyxRJtGNAdlEfg2mGKQaEevu4PbCDVQ=",
 "lib/qr.js": "sha256-eeyG+ChWAFsciHkFz8z8++w4Icphx/1alS+qX3ePeRw=",
 "lib/report.js": "sha256-HN6vPRi0dQVPr51oVPC+mV9W7iqfUPDtjwqG4Ke/kYM=",
 "manifest.webmanifest": "sha256-Yh0kSOTJY9BVWVvPw/FyiUmmI2ZtKUmNbWKzUOBbkyM=",
 "styles.css": "sha256-j27Gsr6tLvXaNVpWUrsrN16cU7UO4UwdQz+0jR8KIb4=",
 "vendor/firebase.js": "sha256-6i5HVgQlaLba9wHNcI7w/ArloMjPnJKxCSEJRtU/ZY8="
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
