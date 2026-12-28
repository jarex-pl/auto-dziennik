// Serwer AI AutoDziennika (Cloudflare Workers, plan darmowy).
// Jedyne miejsce, które zna klucz Google. Sprawdza logowanie, pilnuje limitów, prowadzi kolejkę i wybiera model.
import { DurableObject } from 'cloudflare:workers';
import { Blad, bladGoogle } from './bledy.js';
import { WERSJA, zadanie, pytanie, odczytaj, poczatek } from './zadania.js';

const GOOGLE = 'https://generativelanguage.googleapis.com/v1beta/models/';
const KLUCZE_LOGOWANIA = 'https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com';
const MAX_ROZMIAR = 4_000_000;

// ---------- wejście: logowanie i zgoda na stronę ----------
let jwks = { do: 0, klucze: new Map() };
const b64 = (s) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
async function kluczLogowania(kid) {
  if (!jwks.klucze.has(kid) || jwks.do < Date.now()) {
    const r = await fetch(KLUCZE_LOGOWANIA); if (!r.ok) throw new Error('jwks');
    const wiek = Number(/max-age=(\d+)/.exec(r.headers.get('cache-control') || '')?.[1] || 3600), klucze = new Map();
    for (const k of (await r.json()).keys) klucze.set(k.kid, await crypto.subtle.importKey('jwk', k, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['verify']));
    jwks = { do: Date.now() + wiek * 1000, klucze };
  }
  return jwks.klucze.get(kid);
}
/** Sprawdza podpis i ważność logowania Firebase. Zwraca osobę albo null. */
async function osoba(naglowek, projekt) {
  const m = /^Bearer ([\w-]+)\.([\w-]+)\.([\w-]+)$/.exec(naglowek || ''); if (!m) return null;
  let h, p; try { h = JSON.parse(new TextDecoder().decode(b64(m[1]))); p = JSON.parse(new TextDecoder().decode(b64(m[2]))); } catch { return null; }
  const teraz = Date.now() / 1000;
  if (h.alg !== 'RS256' || !h.kid || p.aud !== projekt || p.iss !== 'https://securetoken.google.com/' + projekt || !p.sub || !(p.exp > teraz) || !(p.iat <= teraz + 300)) return null;
  const klucz = await kluczLogowania(h.kid); if (!klucz) return null;
  if (!await crypto.subtle.verify('RSASSA-PKCS1-v1_5', klucz, b64(m[3]), new TextEncoder().encode(m[1] + '.' + m[2]))) return null;
  return { uid: p.sub, email: String(p.email || '').toLowerCase(), imie: String(p.name || '').slice(0, 40) };
}
const json = (d, status = 200) => new Response(JSON.stringify(d), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' } });

export default {
  async fetch(req, env) {
    const url = new URL(req.url), origin = req.headers.get('origin') || '', dozwolone = env.STRONA.split(',').includes(origin);
    const cors = (r) => { const o = new Response(r.body, r); if (dozwolone) o.headers.set('access-control-allow-origin', origin); o.headers.set('vary', 'origin'); o.headers.set('x-content-type-options', 'nosniff'); return o; };
    if (req.method === 'OPTIONS') return cors(new Response(null, { status: dozwolone ? 204 : 403, headers: { 'access-control-allow-methods': 'GET, POST, PUT', 'access-control-allow-headers': 'authorization, content-type', 'access-control-max-age': '86400' } }));
    if (url.pathname === '/') return cors(json({ serwer: 'AutoDziennik AI', klucz: !!env.GEMINI_KEY, administrator: !!env.ADMIN_EMAIL }));
    if (origin && !dozwolone) return json({ blad: 'strona' }, 403);
    let kto; try { kto = await osoba(req.headers.get('authorization'), env.PROJEKT); } catch { return cors(json({ blad: 'logowanie-niedostepne' }, 503)); }
    if (!kto) return cors(json({ blad: 'logowanie' }, 401));
    if (Number(req.headers.get('content-length') || 0) > MAX_ROZMIAR) return cors(json({ blad: 'rozmiar' }, 413));
    const centrala = env.CENTRALA.get(env.CENTRALA.idFromName('glowna'), { locationHint: 'weur' });
    return cors(await centrala.fetch('https://centrala' + url.pathname, { method: req.method, body: req.body, headers: { 'x-kto': encodeURIComponent(JSON.stringify(kto)) } }));
  }
};

// ---------- centrala: jedna wspólna dla wszystkich użytkowników ----------
const DOMYSLNE = {
  rev: 1, tryb: 'auto', reczny: 'gemini-3.5-flash-lite', zapasowe: true, trudne: 'gemini-3.8-flash', autoTrudne: true, dostep: 'admin', naOsobe: 20, pamietaj: 30,
  modele: [
    { id: 'gemini-3.5-flash-lite', nazwa: 'Gemini 3.5 Flash Lite', wl: true, rpm: 15, rpd: 500 },
    { id: 'gemini-3.1-flash-lite', nazwa: 'Gemini 3.1 Flash Lite', wl: true, rpm: 15, rpd: 500 },
    { id: 'gemini-2.5-flash-lite', nazwa: 'Gemini 2.5 Flash Lite', wl: true, rpm: 10, rpd: 20 },
    { id: 'gemini-3.6-flash', nazwa: 'Gemini 3.6 Flash', wl: true, rpm: 5, rpd: 20 },
    { id: 'gemini-3.8-flash', nazwa: 'Gemini 3.8 Flash', wl: true, rpm: 5, rpd: 20 }
  ]
};
const NARAZ = 2, MAX_KOLEJKA = 25, RUNDY = [1000, 3000, 8000];
const lekki = (id) => id.includes('lite');
const czekaj = (ms) => new Promise((r) => setTimeout(r, ms));
const losowo = (ms) => ms * (0.8 + Math.random() * 0.4);
const LA = new Intl.DateTimeFormat('en-GB', { timeZone: 'America/Los_Angeles', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' });
/** Dzień limitów Google: zmienia się o północy czasu pacyficznego (zwykle 9:00 w Polsce). */
function dzien(t = Date.now()) {
  const p = Object.fromEntries(LA.formatToParts(t).map((x) => [x.type, x.value]));
  return { id: `${p.year}-${p.month}-${p.day}`, koniec: t + (86400 - (+p.hour * 3600 + +p.minute * 60 + +p.second)) * 1000 };
}

export class Centrala extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.sql = ctx.storage.sql; this.tempo = Number(env.TEMPO || 1);
    this.kolejka = []; this.dzialaja = 0; this.wToku = new Map();
    this.sql.exec(`
      CREATE TABLE IF NOT EXISTS ustawienia(k TEXT PRIMARY KEY, v TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS zapytania(id INTEGER PRIMARY KEY, kiedy INTEGER NOT NULL, dzien TEXT NOT NULL, model TEXT NOT NULL, zadanie TEXT NOT NULL, uid TEXT NOT NULL, wynik TEXT NOT NULL, opis TEXT NOT NULL DEFAULT '', ms INTEGER NOT NULL DEFAULT 0);
      CREATE INDEX IF NOT EXISTS zapytania_dzien ON zapytania(dzien, model);
      CREATE TABLE IF NOT EXISTS przerwy(model TEXT PRIMARY KEY, od INTEGER NOT NULL, do INTEGER NOT NULL, powod TEXT NOT NULL, seria INTEGER NOT NULL);
      CREATE TABLE IF NOT EXISTS wyniki(klucz TEXT PRIMARY KEY, kiedy INTEGER NOT NULL, model TEXT NOT NULL, wynik TEXT NOT NULL, uzyto INTEGER NOT NULL DEFAULT 0);
      CREATE TABLE IF NOT EXISTS osoby(uid TEXT PRIMARY KEY, email TEXT NOT NULL, imie TEXT NOT NULL, blokada INTEGER NOT NULL DEFAULT 0, kiedy INTEGER NOT NULL);`);
    const u = this.wczytaj('ustawienia'); this.u = u ? { ...DOMYSLNE, ...u } : structuredClone(DOMYSLNE);
    // Zapytania przerwane restartem serwera i tak zużyły limit, więc zostają w liczniku.
    this.sql.exec("UPDATE zapytania SET wynik='przerwane' WHERE wynik='trwa'");
    ctx.blockConcurrencyWhile(async () => { if (!await ctx.storage.getAlarm()) await ctx.storage.setAlarm(Date.now() + 864e5); });
  }
  wczytaj(k) { const r = this.sql.exec('SELECT v FROM ustawienia WHERE k=?', k).toArray()[0]; return r ? JSON.parse(r.v) : null; }
  zapisz(k, v) { this.sql.exec('INSERT INTO ustawienia(k,v) VALUES(?,?) ON CONFLICT(k) DO UPDATE SET v=excluded.v', k, JSON.stringify(v)); }
  jeden(q, ...a) { return this.sql.exec(q, ...a).toArray()[0]; }

  /** Raz dziennie sprzątanie starych liczników i wyników. */
  async alarm() {
    this.sql.exec('DELETE FROM zapytania WHERE kiedy<?', Date.now() - 14 * 864e5);
    this.sql.exec('DELETE FROM wyniki WHERE kiedy<?', Date.now() - this.u.pamietaj * 864e5);
    await this.ctx.storage.setAlarm(Date.now() + 864e5);
  }

  async fetch(req) {
    const sciezka = new URL(req.url).pathname, kto = JSON.parse(decodeURIComponent(req.headers.get('x-kto'))), cialo = async () => { try { return await req.json(); } catch { return null; } };
    const admin = this.czyAdmin(kto), o = this.jeden('SELECT blokada FROM osoby WHERE uid=?', kto.uid);
    if (sciezka === '/stan' && req.method === 'GET') return json(this.stan(kto, admin, o?.blokada));
    if (sciezka === '/analiza' && req.method === 'POST') {
      this.sql.exec('INSERT INTO osoby(uid,email,imie,kiedy) VALUES(?,?,?,?) ON CONFLICT(uid) DO UPDATE SET email=excluded.email, imie=excluded.imie, kiedy=excluded.kiedy', kto.uid, kto.email, kto.imie, Date.now());
      return this.analiza(await cialo(), kto, admin, o?.blokada);
    }
    if (!admin) return json({ blad: 'uprawnienia' }, 403);
    if (sciezka === '/panel' && req.method === 'GET') return json(this.panel());
    if (sciezka === '/panel' && req.method === 'PUT') return this.zmien(await cialo());
    if (sciezka === '/test' && req.method === 'POST') return this.test(await cialo());
    if (sciezka === '/pamiec' && req.method === 'POST') { this.sql.exec('DELETE FROM wyniki'); return json(this.panel()); }
    if (sciezka === '/przerwy' && req.method === 'POST') { this.sql.exec('DELETE FROM przerwy'); return json(this.panel()); }
    if (sciezka === '/osoba' && req.method === 'POST') { const b = await cialo(); this.sql.exec('UPDATE osoby SET blokada=? WHERE uid=?', b?.blokada ? 1 : 0, String(b?.uid || '')); return json(this.panel()); }
    return json({ blad: 'adres' }, 404);
  }
  /** Administrator to konto o adresie ADMIN_EMAIL. Przy pierwszym użyciu zapamiętujemy jego identyfikator, żeby nikt nie podszył się adresem. */
  czyAdmin(kto) {
    const email = String(this.env.ADMIN_EMAIL || '').trim().toLowerCase(); if (!email || kto.email !== email) return false;
    const a = this.wczytaj('admin'); if (a?.email === email) return a.uid === kto.uid;
    this.zapisz('admin', { email, uid: kto.uid }); return true;
  }

  // ---------- limity ----------
  uzycie(id, teraz = Date.now()) {
    const d = dzien(teraz), m = this.sql.exec('SELECT kiedy FROM zapytania WHERE model=? AND kiedy>? ORDER BY kiedy', id, teraz - 60000).toArray();
    return { minuta: m.length, wolneOd: m.length ? m[0].kiedy + 60000 : 0, dzien: this.jeden('SELECT count(*) n FROM zapytania WHERE dzien=? AND model=?', d.id, id).n };
  }
  /** Czy model można teraz zapytać; jeśli nie, to od kiedy i dlaczego. */
  dostepny(m, teraz = Date.now()) {
    const p = this.jeden('SELECT do, powod, seria FROM przerwy WHERE model=?', m.id), z = this.uzycie(m.id, teraz);
    if (!m.wl) return { ok: false, powod: 'wylaczony', od: Infinity, ...z };
    if (p && p.do > teraz) return { ok: false, powod: p.powod, od: p.do, ...z, ...(p.powod === 'dzien' ? { dzien: Math.max(z.dzien, m.rpd) } : {}) };
    if (z.dzien >= m.rpd) return { ok: false, powod: 'dzien', od: dzien(teraz).koniec, ...z };
    if (z.minuta >= m.rpm) return { ok: false, powod: 'minuta', od: z.wolneOd, ...z };
    return { ok: true, powod: '', od: 0, ...z };
  }
  /** Kolejność modeli dla zadania. Dokładny model oszczędzamy na trudne zdjęcia. */
  kolejnosc(trudne) {
    const wl = this.u.modele.filter((m) => m.wl);
    if (this.u.tryb === 'reczny') { const m = wl.filter((x) => x.id === this.u.reczny); return this.u.zapasowe ? [...m, ...wl.filter((x) => x.id !== this.u.reczny)] : m; }
    const dokladny = wl.filter((x) => x.id === this.u.trudne), reszta = wl.filter((x) => x.id !== this.u.trudne);
    return trudne ? [...dokladny, ...reszta.filter((x) => !lekki(x.id)), ...reszta.filter((x) => lekki(x.id))] : [...reszta, ...dokladny];
  }
  przerwa(id, ms, powod, seria) { const t = Date.now(); this.sql.exec('INSERT INTO przerwy(model,od,do,powod,seria) VALUES(?,?,?,?,?) ON CONFLICT(model) DO UPDATE SET od=excluded.od, do=excluded.do, powod=excluded.powod, seria=excluded.seria', id, t, Math.round(t + ms), powod, seria); }

  // ---------- zadania i kolejka ----------
  async analiza(b, kto, admin, blokada) {
    const z = zadanie(b); if (!z) return json({ blad: 'dane' }, 400);
    if (!this.env.GEMINI_KEY) return json({ blad: 'brak-klucza' }, 503);
    if (blokada || !admin && this.u.dostep !== 'wszyscy') return json({ blad: 'uprawnienia' }, 403);
    const skrot = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(JSON.stringify([WERSJA, z]))), klucz = [...new Uint8Array(skrot)].map((x) => x.toString(16).padStart(2, '0')).join('');
    const { readable, writable } = new TransformStream(), pisarz = writable.getWriter(), enc = new TextEncoder();
    let otwarte = true; const wyslij = (d) => { if (otwarte) pisarz.write(enc.encode(typeof d === 'string' ? d : 'data: ' + JSON.stringify(d) + '\n\n')).catch(() => { otwarte = false; }); };
    const zamknij = () => { if (otwarte) { otwarte = false; pisarz.close().catch(() => {}); } }, odp = new Response(readable, { headers: { 'content-type': 'text/event-stream', 'cache-control': 'no-store' } });
    // To samo zdjęcie i pytanie: wynik z pamięci, bez zużycia limitu.
    const gotowe = this.jeden('SELECT kiedy, model, wynik FROM wyniki WHERE klucz=? AND kiedy>?', klucz, Date.now() - this.u.pamietaj * 864e5);
    if (gotowe) { this.sql.exec('UPDATE wyniki SET uzyto=uzyto+1 WHERE klucz=?', klucz); wyslij({ typ: 'wynik', wynik: JSON.parse(gotowe.wynik), model: this.nazwa(gotowe.model), dokladny: gotowe.model === this.u.trudne, zPamieci: gotowe.kiedy }); zamknij(); return odp; }
    const sluchacz = { wyslij, zamknij, get otwarty() { return otwarte; } };
    // To samo pytanie już trwa (drugie kliknięcie, drugi telefon): dołącz do niego.
    const trwa = this.wToku.get(klucz); if (trwa) { trwa.sluchacze.add(sluchacz); if (trwa.ostatnie) wyslij(trwa.ostatnie); return odp; }
    if (!admin && this.jeden('SELECT count(DISTINCT zadanie) n FROM zapytania WHERE dzien=? AND uid=?', dzien().id, kto.uid).n + this.kolejka.filter((j) => j.uid === kto.uid).length >= this.u.naOsobe) return json({ blad: 'limit-osoby', limit: this.u.naOsobe }, 429);
    if (this.kolejka.length >= MAX_KOLEJKA) return json({ blad: 'kolejka' }, 503);
    const praca = { id: crypto.randomUUID(), klucz, z, uid: kto.uid, sluchacze: new Set([sluchacz]), ostatnie: null, start: Date.now() };
    praca.mow = (d) => { praca.ostatnie = d; for (const s of praca.sluchacze) s.wyslij(d); };
    this.wToku.set(klucz, praca); this.kolejka.push(praca); this.dalej(); return odp;
  }
  dalej() {
    while (this.dzialaja < NARAZ && this.kolejka.length) {
      const p = this.kolejka.shift();
      if (![...p.sluchacze].some((s) => s.otwarty)) { this.wToku.delete(p.klucz); continue; } // wszyscy zrezygnowali: nie zużywamy limitu
      this.dzialaja++;
      const bicie = setInterval(() => { for (const s of p.sluchacze) s.wyslij(': \n\n'); }, 10000);
      this.wykonaj(p).then((w) => p.mow({ typ: 'wynik', ...w }), (e) => p.mow({ typ: 'blad', blad: e.kod || 'serwer', opis: e.kod ? e.opis : '', od: Number.isFinite(e.od) ? e.od : 0 }))
        .finally(() => { clearInterval(bicie); this.wToku.delete(p.klucz); this.dzialaja--; for (const s of p.sluchacze) s.zamknij(); this.dalej(); });
    }
    this.kolejka.forEach((p, i) => p.mow({ typ: 'kolejka', miejsce: i + 1 }));
  }
  async wykonaj(p) {
    const w = await this.popros(p, this.kolejnosc(p.z.dokladnie), p.z.dokladnie, 75000);
    // Nieczytelny dokument: jedna dodatkowa próba dokładniejszym modelem, jeśli ma wolny limit.
    const d = this.u.modele.find((m) => m.id === this.u.trudne);
    if (p.z.typ === 'dokument' && w.wynik.czytelnosc === 'slaba' && this.u.autoTrudne && this.u.tryb === 'auto' && d && w.model !== d.id && this.dostepny(d).ok) {
      p.mow({ typ: 'dokladniej', model: d.nazwa });
      try { Object.assign(w, await this.popros(p, [d], true, 40000, 1)); } catch { /* zostaje pierwszy odczyt */ }
    }
    this.sql.exec('INSERT OR REPLACE INTO wyniki(klucz,kiedy,model,wynik) VALUES(?,?,?,?)', p.klucz, Date.now(), w.model, JSON.stringify(w.wynik));
    return { wynik: w.wynik, model: this.nazwa(w.model), dokladny: w.model === this.u.trudne, zPamieci: 0 };
  }
  nazwa(id) { return this.u.modele.find((m) => m.id === id)?.nazwa || id; }

  /** Próbuje modeli po kolei. Gdy wszystkie zawiodą chwilowo, czeka coraz dłużej i próbuje ponownie. */
  async popros(p, modele, trudne, ileCzasu, rundy = RUNDY.length + 1) {
    const koniec = Date.now() + ileCzasu * Math.max(this.tempo, 0.05), opisy = [], pomin = new Set(); let ostatni = null;
    if (!modele.length) throw new Blad('modele-wylaczone');
    for (let runda = 0; runda < rundy; runda++) {
      for (const m of modele) {
        if (Date.now() > koniec) break; if (pomin.has(m.id)) continue;
        const akt = this.u.modele.find((x) => x.id === m.id); if (!akt || !this.dostepny(akt).ok) continue;
        p.mow({ typ: 'model', model: m.nazwa, proba: opisy.length + 1 });
        try { return { model: m.id, wynik: await this.zapytaj(m, p, trudne, koniec) }; }
        catch (e) {
          if (!(e instanceof Blad)) throw e;
          ostatni = e; opisy.push(m.nazwa.replace('Gemini ', '') + ': ' + (e.status || e.opis || e.kod));
          // Ponowne to samo pytanie nic nie da, a zużyje limit. Modele z małym limitem dobowym dostają przy przeciążeniu tylko jedną próbę.
          if (['pusta', 'odrzucone', 'zle-pole'].includes(e.kod) || e.kod === 'zajete' && akt.rpd <= 50 && modele.length > 1) pomin.add(m.id);
          if (e.kod === 'klucz' || e.kod === 'platnosci') { e.opis = opisy.join(', '); throw e; }
        }
      }
      if (modele.every((m) => pomin.has(m.id))) break;
      const stany = modele.filter((m) => !pomin.has(m.id)).map((m) => this.dostepny(this.u.modele.find((x) => x.id === m.id) || { ...m, wl: false })), chwilowe = stany.filter((s) => s.ok || !['dzien', 'wylaczony', 'brak'].includes(s.powod));
      if (!chwilowe.length && pomin.size) break;
      if (!chwilowe.length) throw new Blad('limit-dnia', opisy.join(', '), { od: Math.min(...stany.map((s) => s.od)) });
      if (runda === rundy - 1) break;
      const ms = Math.max(Math.min(...chwilowe.map((s) => s.od)) - Date.now() + 50, losowo(RUNDY[runda]) * this.tempo);
      if (Date.now() + ms > koniec) break;
      p.mow({ typ: 'czekam', sekundy: Math.ceil(ms / 1000) }); await czekaj(ms);
    }
    throw new Blad(ostatni && ['pusta', 'odrzucone'].includes(ostatni.kod) ? ostatni.kod : 'zajete', opisy.join(', '));
  }

  /** Jedno zapytanie do Google: liczy je, mierzy czas i zapamiętuje wynik lub błąd. */
  async zapytaj(m, p, trudne, koniec) {
    const t0 = Date.now(), id = this.jeden("INSERT INTO zapytania(kiedy,dzien,model,zadanie,uid,wynik) VALUES(?,?,?,?,?,'trwa') RETURNING id", t0, dzien(t0).id, m.id, p.id, p.uid).id;
    const zapisz = (wynik, opis = '') => this.sql.exec('UPDATE zapytania SET wynik=?, opis=?, ms=? WHERE id=?', wynik, opis.slice(0, 300), Date.now() - t0, id);
    try {
      const t = await this.google(m, p.z ? { tekst: pytanie(p.z), obrazy: p.z.obrazy } : p, trudne, koniec, p.z?.typ === 'czesc' ? (t) => { const c = poczatek(t); if (c.nazwa) p.mow({ typ: 'czesc', ...c }); } : null);
      const w = p.z ? odczytaj(p.z.typ, t) : t; if (!w) throw new Blad('pusta', 'niepełna odpowiedź');
      zapisz('ok'); this.sql.exec('DELETE FROM przerwy WHERE model=?', m.id); return w;
    } catch (e) {
      const b = e instanceof Blad ? e : new Blad('zajete', 'błąd połączenia'), seria = (this.jeden('SELECT seria FROM przerwy WHERE model=?', m.id)?.seria || 0) + 1;
      zapisz(b.status ? String(b.status) : b.kod, b.opis);
      if (b.kod === 'limit-dnia') this.przerwa(m.id, dzien().koniec - Date.now(), 'dzien', 1);
      else if (b.kod === 'limit-minuty') this.przerwa(m.id, Math.max(b.za || 0, Math.min(6e5, 15000 * 2 ** (seria - 1)) * this.tempo), 'minuta', seria);
      else if (b.kod === 'zajete') this.przerwa(m.id, losowo(Math.min(6e5, 4000 * 2 ** (seria - 1))) * this.tempo, 'zajety', seria);
      else if (b.kod === 'brak-modelu') this.przerwa(m.id, 6 * 36e5, 'brak', seria);
      throw b;
    }
  }
  async google(m, { tekst, obrazy = [] }, trudne, koniec, naZywo) {
    const mysli = m.id.startsWith('gemini-2.5') ? { thinkingBudget: trudne ? 1024 : 0 } : { thinkingLevel: trudne ? 'medium' : 'low' };
    const wyslij = async (zUstawieniami) => {
      const stop = new AbortController(), limit = (lekki(m.id) && !trudne ? 15000 : 30000) * Math.max(this.tempo, 0.05); let zegar = setTimeout(() => stop.abort(), Math.max(100, Math.min(limit, koniec - Date.now())));
      try {
        const r = await fetch(GOOGLE + m.id + ':streamGenerateContent?alt=sse', { method: 'POST', signal: stop.signal, headers: { 'x-goog-api-key': this.env.GEMINI_KEY, 'content-type': 'application/json' },
          body: JSON.stringify({ contents: [{ role: 'user', parts: [{ text: tekst }, ...obrazy.map((data) => ({ inlineData: { mimeType: 'image/jpeg', data } }))] }], ...(zUstawieniami ? { generationConfig: { thinkingConfig: mysli } } : {}) }) });
        if (!r.ok) throw bladGoogle(r.status, await r.text(), r.headers.get('retry-after'));
        let reszta = '', out = ''; const dec = new TextDecoder(), linia = (l) => { if (!l.startsWith('data:')) return; let j; try { j = JSON.parse(l.slice(5)); } catch { return; } for (const c of j.candidates?.[0]?.content?.parts || []) if (!c.thought && c.text) out += c.text; };
        for await (const kawalek of r.body) {
          const l = (reszta + dec.decode(kawalek, { stream: true })).split(/\r?\n/); reszta = l.pop(); l.forEach(linia); if (out) naZywo?.(out);
          clearTimeout(zegar); zegar = setTimeout(() => stop.abort(), limit); // odpowiedź płynie: liczymy czas od ostatniego kawałka
        }
        linia(reszta); return out;
      } catch (e) { if (e instanceof Blad) throw e; throw new Blad('zajete', stop.signal.aborted ? 'brak odpowiedzi w czasie' : 'błąd połączenia'); } finally { clearTimeout(zegar); }
    };
    try { return await wyslij(true); } catch (e) { if (e.kod !== 'zle-pole') throw e; return wyslij(false); }
  }

  // ---------- aplikacja i panel ----------
  stan(kto, admin, blokada) {
    const d = dzien(), uzyte = this.jeden('SELECT count(DISTINCT zadanie) n FROM zapytania WHERE dzien=? AND uid=?', d.id, kto.uid).n;
    return { gotowy: !!this.env.GEMINI_KEY, admin, dostep: !blokada && (admin || this.u.dostep === 'wszyscy'), uzyte, limit: admin ? 0 : this.u.naOsobe, wolne: this.u.modele.some((m) => { const s = this.dostepny(m); return s.ok || s.powod === 'minuta' || s.powod === 'zajety'; }), odnowienie: d.koniec };
  }
  panel() {
    const d = dzien(), t = Date.now();
    return {
      klucz: !!this.env.GEMINI_KEY, teraz: t, odnowienie: d.koniec, ustawienia: this.u, kolejka: this.kolejka.length, dzialaja: this.dzialaja,
      modele: this.u.modele.map((m) => { const s = this.dostepny(m, t), o = this.jeden("SELECT kiedy, ms FROM zapytania WHERE model=? AND wynik='ok' ORDER BY kiedy DESC LIMIT 1", m.id); return { id: m.id, ok: s.ok, powod: s.powod, od: Number.isFinite(s.od) ? s.od : 0, minuta: s.minuta, dzien: s.dzien, ostatnio: o?.kiedy || 0, ms: o?.ms || 0 }; }),
      analizy: this.jeden("SELECT count(DISTINCT zadanie) n FROM zapytania WHERE dzien=?", d.id).n, zapytania: this.jeden('SELECT count(*) n FROM zapytania WHERE dzien=?', d.id).n,
      pamiec: this.jeden('SELECT count(*) ile, coalesce(sum(uzyto),0) oszczedzone FROM wyniki'),
      bledy: this.sql.exec("SELECT kiedy, model, wynik, opis FROM zapytania WHERE wynik NOT IN ('ok','trwa') ORDER BY kiedy DESC LIMIT 40").toArray(),
      osoby: this.sql.exec('SELECT o.uid, o.email, o.imie, o.blokada, (SELECT count(DISTINCT zadanie) FROM zapytania z WHERE z.uid=o.uid AND z.dzien=?) dzis FROM osoby o ORDER BY o.kiedy DESC LIMIT 50', d.id).toArray().map((o) => ({ ...o, admin: o.uid === this.wczytaj('admin')?.uid }))
    };
  }
  /** Zapis ustawień. rev pilnuje, żeby dwa otwarte panele nie nadpisały sobie zmian. */
  zmien(b) {
    if (!b || b.rev !== this.u.rev) return json({ blad: 'zmienione', panel: this.panel() }, 409);
    const n = (v, min, max, d) => (Number.isInteger(v) && v >= min && v <= max ? v : d), stare = new Map(this.u.modele.map((m) => [m.id, m])), modele = [];
    for (const m of Array.isArray(b.modele) ? b.modele : []) { const s = stare.get(m?.id); if (!s) continue; stare.delete(m.id); modele.push({ ...s, wl: !!m.wl, rpm: n(m.rpm, 1, 10000, s.rpm), rpd: n(m.rpd, 1, 1000000, s.rpd) }); }
    modele.push(...stare.values()); const jest = (id, d) => (modele.some((m) => m.id === id) ? id : d);
    this.u = { rev: this.u.rev + 1, tryb: b.tryb === 'reczny' ? 'reczny' : 'auto', reczny: jest(b.reczny, this.u.reczny), zapasowe: !!b.zapasowe, trudne: jest(b.trudne, this.u.trudne), autoTrudne: !!b.autoTrudne, dostep: b.dostep === 'wszyscy' ? 'wszyscy' : 'admin', naOsobe: n(b.naOsobe, 1, 1000, this.u.naOsobe), pamietaj: n(b.pamietaj, 1, 365, this.u.pamietaj), modele };
    this.zapisz('ustawienia', this.u); return json(this.panel());
  }
  /** Test połączenia. Bez modelu: sprawdza klucz i listę modeli, nie zużywa limitu. Z modelem: wysyła jedno krótkie pytanie. */
  async test(b) {
    if (!this.env.GEMINI_KEY) return json({ ok: false, blad: 'brak-klucza' });
    const t0 = Date.now();
    if (b?.model) {
      const m = this.u.modele.find((x) => x.id === b.model); if (!m) return json({ blad: 'dane' }, 400);
      try { const t = await this.zapytaj(m, { id: crypto.randomUUID(), uid: 'test', tekst: 'Odpowiedz jednym słowem: działa', mow() {} }, false, Date.now() + 30000); return json({ ok: true, ms: Date.now() - t0, odpowiedz: t.slice(0, 60) }); }
      catch (e) { return json({ ok: false, blad: e.kod, status: e.status || 0, opis: e.opis, ms: Date.now() - t0 }); }
    }
    const modele = {}; let blad = '';
    await Promise.all(this.u.modele.map(async (m) => {
      try { const r = await fetch(GOOGLE + m.id, { headers: { 'x-goog-api-key': this.env.GEMINI_KEY }, signal: AbortSignal.timeout(12000) }), t = await r.text(); modele[m.id] = r.status; if (!r.ok) { const e = bladGoogle(r.status, t); if (e.kod === 'klucz') blad = 'klucz'; if (e.kod === 'brak-modelu') this.przerwa(m.id, 6 * 36e5, 'brak', 1); } else this.sql.exec("DELETE FROM przerwy WHERE model=? AND powod='brak'", m.id); }
      catch { modele[m.id] = 0; blad ||= 'polaczenie'; }
    }));
    return json({ ok: !blad && Object.values(modele).some((s) => s === 200), blad, modele, ms: Date.now() - t0, panel: this.panel() });
  }
}
