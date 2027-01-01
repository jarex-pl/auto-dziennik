// Aktualizacje: nowa wersja pobiera się w tle i czeka na zgodę. Dane są w bazie, więc aktualizacja ich nie rusza.
import { VERSION } from './version.js';
let reg = null, notice = () => {}, reloading = false;
const newer = (a, b) => { const x = a.split('.').map(Number), y = b.split('.').map(Number); for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] > y[i]; return false; };

/** Numer i instalka z serwera, zawsze świeże. */
const remote = async () => { const j = await (await fetch('version.json?t=' + Date.now(), { cache: 'no-store' })).json(); updates.next = j.version; updates.apk = j.apk || 0; return j.version; };

export const updates = {
  ready: false, next: '', prompt: null, apk: 0,
  async start(onReady) {
    notice = onReady;
    addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); updates.prompt = e; });
    addEventListener('appinstalled', () => { updates.prompt = null; });
    if (!('serviceWorker' in navigator)) return;
    navigator.serviceWorker.addEventListener('controllerchange', () => { if (reloading) location.reload(); });
    try { reg = await navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }); } catch { return; }
    const found = () => { if (reg.waiting && navigator.serviceWorker.controller && !updates.ready) { updates.ready = true; remote().catch(() => {}).finally(notice); } };
    found();
    reg.addEventListener('updatefound', () => reg.installing?.addEventListener('statechange', found));
    let last = Date.now();
    document.addEventListener('visibilitychange', () => { if (!document.hidden && Date.now() - last > 3600000) { last = Date.now(); reg.update().catch(() => {}); } });
  },
  /** Zwraca 'latest', 'pending' albo 'offline'. */
  async check() {
    let v;
    try { v = await remote(); } catch { return 'offline'; }
    if (!reg) return newer(v, VERSION) ? 'pending' : 'latest';
    try { await reg.update(); } catch { return 'offline'; }
    if (reg.installing) await new Promise((ok) => { const w = reg.installing; w.addEventListener('statechange', () => { if (w.state !== 'installing') ok(); }); setTimeout(ok, 20000); });
    if (reg.waiting && navigator.serviceWorker.controller) { updates.ready = true; return 'ready'; }
    return newer(v, VERSION) ? 'pending' : 'latest';
  },
  apply() {
    if (!reg?.waiting) return location.reload();
    reloading = true;
    reg.waiting.postMessage('aktualizuj');
    setTimeout(() => location.reload(), 4000);
  }
};
