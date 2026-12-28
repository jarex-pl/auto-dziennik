// Testy serwera AI w prawdziwym silniku Cloudflare (workerd). Google jest udawany, więc nic nie zużywa limitu.
import { test, before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { execSync } from 'node:child_process';
import { readFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Miniflare, Response as MfResponse } from 'miniflare';

const LITE = 'gemini-3.5-flash-lite', LITE1 = 'gemini-3.1-flash-lite', LITE2 = 'gemini-2.5-flash-lite', F6 = 'gemini-3.6-flash', F8 = 'gemini-3.8-flash', STRONA = 'https://jarex-pl.github.io';
let mf, para, kluczPubliczny, kod, google = [], zachowanie, dziala = 0, szczyt = 0;
const b64 = (x) => Buffer.from(typeof x === 'string' ? x : JSON.stringify(x)).toString('base64url');
async function token(uid, zmiany = {}, naglowek = {}) {
  const t = Math.floor(Date.now() / 1000), tresc = b64({ alg: 'RS256', kid: 'k1', ...naglowek }) + '.' + b64({ iss: 'https://securetoken.google.com/auto-dziennik-aec75', aud: 'auto-dziennik-aec75', sub: uid, iat: t, exp: t + 3600, email: uid + '@example.com', name: uid, ...zmiany });
  return tresc + '.' + Buffer.from(await crypto.subtle.sign('RSASSA-PKCS1-v1_5', para.privateKey, Buffer.from(tresc))).toString('base64url');
}
const CZESC = { nazwa: 'Kontrolka oleju', co_to: 'Ostrzega o ciśnieniu.', pilnosc: 'stop', jazda: 'Nie jedź.', przyczyny: ['Mało oleju'], co_zrobic: ['Zgaś silnik'], dla_tego_modelu: '', pewnosc: 'wysoka', lepsze_zdjecie: '' };
const DOK = { czytelnosc: 'dobra', rodzaj: 'wrench', tytul: 'Wymiana oleju', data: '2026-12-01', kwota: '1 249,50 zł', przebieg: 312400, litry: 0, wazne_do: '', opis: 'Warsztat', brakuje: [], pewnosc: 'wysoka' };
const sse = (o) => { const t = '```json\n' + JSON.stringify(o) + '\n```', p = (parts) => 'data: ' + JSON.stringify({ candidates: [{ content: { parts } }] }) + '\r\n\r\n'; return new MfResponse(p([{ text: 'myśli {', thought: true }]) + p([{ text: t.slice(0, 50) }]) + p([{ text: t.slice(50) }]), { headers: { 'content-type': 'text/event-stream' } }); };
const blad = (status, message = '', details = []) => new MfResponse(JSON.stringify({ error: { code: status, message, details } }), { status });
const naDzien = () => blad(429, 'Quota exceeded', [{ '@type': 'QuotaFailure', violations: [{ quotaId: 'GenerateRequestsPerDayPerProjectPerModel-FreeTier' }] }]);
const naMinute = (s = 0.05) => blad(429, 'Quota exceeded', [{ violations: [{ quotaId: 'GenerateRequestsPerMinutePerProjectPerModel-FreeTier' }] }, { '@type': 'RetryInfo', retryDelay: s + 's' }]);

before(async () => {
  para = await crypto.subtle.generateKey({ name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' }, true, ['sign', 'verify']);
  kluczPubliczny = { ...await crypto.subtle.exportKey('jwk', para.publicKey), kid: 'k1' };
  const dir = mkdtempSync(join(tmpdir(), 'ai-')); execSync('npx wrangler deploy --dry-run --outdir ' + dir, { stdio: 'pipe', env: { ...process.env, WRANGLER_SEND_METRICS: 'false', WRANGLER_HIDE_BANNER: 'true' } }); kod = readFileSync(join(dir, 'index.js'), 'utf8');
});
beforeEach(async () => {
  await mf?.dispose(); google = []; dziala = szczyt = 0; zachowanie = () => sse(CZESC);
  mf = new Miniflare({
    modules: [{ type: 'ESModule', path: 'index.js', contents: kod }], compatibilityDate: '2026-07-01',
    bindings: { PROJEKT: 'auto-dziennik-aec75', STRONA, GEMINI_KEY: 'TAJNY-KLUCZ-123', ADMIN_EMAIL: 'Szef@example.com', TEMPO: '0.02' },
    durableObjects: { CENTRALA: { className: 'Centrala', useSQLite: true } },
    async outboundService(req) {
      const u = new URL(req.url); if (u.host === 'www.googleapis.com') return new MfResponse(JSON.stringify({ keys: [kluczPubliczny] }), { headers: { 'cache-control': 'max-age=60' } });
      assert.equal(u.host, 'generativelanguage.googleapis.com'); assert.equal(req.headers.get('x-goog-api-key'), 'TAJNY-KLUCZ-123');
      const model = /models\/([^:]+)/.exec(u.pathname)[1], w = { model, body: req.method === 'POST' ? await req.json() : null }; google.push(w); szczyt = Math.max(szczyt, ++dziala);
      try { return await zachowanie(model, google.filter((x) => x.model === model).length, w); } finally { dziala--; }
    }
  });
  await mf.ready;
});
after(() => mf?.dispose());

const wyslij = async (kto, sciezka, o = {}) => mf.dispatchFetch('https://ai.test' + sciezka, { method: o.method || (o.body ? 'POST' : 'GET'), headers: { origin: STRONA, ...(kto ? { authorization: 'Bearer ' + (kto.includes('.') ? kto : await token(kto)) } : {}), ...o.headers }, body: o.body && JSON.stringify(o.body) });
const obraz = (n = 1) => '/9j/' + Buffer.from('zdjecie-' + n + '-').toString('base64').replace(/=/g, 'A').padEnd(400, 'Q');
const zad = (n = 1, o = {}) => ({ typ: 'czesc', auto: { nazwa: 'Audi A6', rocznik: 2010, silnik: '3.0 TDI', km: 312400 }, uwagi: '', zaznaczone: false, obrazy: [obraz(n)], ...o });
const zdarzenia = async (r) => (await r.text()).split('\n').filter((l) => l.startsWith('data:')).map((l) => JSON.parse(l.slice(5)));
const analiza = async (kto, body) => { const r = await wyslij(kto, '/analiza', { body }); return r.headers.get('content-type').includes('event-stream') ? zdarzenia(r) : [{ status: r.status, ...await r.json() }]; };
const panel = async () => (await wyslij('szef', '/panel')).json(), ustaw = async (z) => { const p = await panel(), r = await wyslij('szef', '/panel', { method: 'PUT', body: { ...p.ustawienia, ...z } }); assert.equal(r.status, 200); return r.json(); };
const pytane = () => google.map((g) => g.model);

test('logowanie: bez podpisu, po terminie, z innego projektu i z obcej strony nie wejdzie', async () => {
  assert.equal((await wyslij(null, '/stan')).status, 401); assert.equal((await wyslij('a.b.c', '/stan')).status, 401);
  for (const [z, h] of [[{ exp: 1 }], [{ aud: 'inny' }], [{ iss: 'https://securetoken.google.com/inny' }], [{}, { alg: 'none' }], [{}, { kid: 'obcy' }]]) assert.equal((await wyslij(await token('szef', z, h), '/panel')).status, 401);
  const t = (await token('ktos')).split('.'); t[1] = b64({ ...JSON.parse(Buffer.from(t[1], 'base64url')), sub: 'szef', email: 'szef@example.com' }); assert.equal((await wyslij(t.join('.'), '/panel')).status, 401);
  assert.equal((await wyslij('szef', '/stan', { headers: { origin: 'https://zla.example' } })).status, 403); assert.equal((await wyslij('szef', '/stan')).headers.get('access-control-allow-origin'), STRONA);
});
test('uprawnienia: panel tylko dla administratora, analiza dla innych dopiero po włączeniu', async () => {
  assert.equal((await wyslij('szef', '/stan')).status, 200); assert.equal((await panel()).klucz, true);
  for (const [m, s] of [['GET', '/panel'], ['PUT', '/panel'], ['POST', '/test'], ['POST', '/pamiec'], ['POST', '/osoba']]) assert.equal((await wyslij('ola', s, { method: m, ...(m === 'GET' ? {} : { body: {} }) })).status, 403, s);
  assert.equal((await analiza('ola', zad()))[0].blad, 'uprawnienia'); await ustaw({ dostep: 'wszyscy' }); assert.equal((await analiza('ola', zad())).at(-1).typ, 'wynik');
  // ten sam adres e-mail na innym koncie nie daje uprawnień
  assert.equal((await wyslij(await token('obcy', { email: 'szef@example.com' }), '/panel')).status, 403);
  await wyslij('szef', '/osoba', { body: { uid: 'ola', blokada: true } }); assert.equal((await analiza('ola', zad(2)))[0].blad, 'uprawnienia');
});
test('klucz nigdy nie wychodzi z serwera', async () => {
  zachowanie = () => blad(400, 'API key not valid: TAJNY AIzaSyABCDEF123');
  const wszystko = JSON.stringify([await analiza('szef', zad()), await panel(), await (await wyslij('szef', '/test', { body: {} })).json(), await (await wyslij(null, '/')).json()]);
  assert.ok(!wszystko.includes('TAJNY-KLUCZ') && !wszystko.includes('AIzaSy')); assert.match(wszystko, /"blad":"klucz"/);
});
test('domyślnie pyta Gemini 3.5 Flash Lite i pokazuje nazwę przed końcem', async () => {
  const z = await analiza('szef', zad()); assert.deepEqual(pytane(), [LITE]); assert.deepEqual(z.map((x) => x.typ), ['model', 'czesc', 'wynik']); assert.equal(z.at(-1).wynik.nazwa, 'Kontrolka oleju'); assert.equal(z.at(-1).model, 'Gemini 3.5 Flash Lite');
  const q = google[0].body.contents[0].parts; assert.match(q[0].text, /3\.0 TDI/); assert.equal(q.length, 2);
});
test('503: od razu przechodzi do modelu zapasowego', async () => {
  zachowanie = (m) => (m === LITE ? blad(503, 'overloaded') : sse(CZESC)); const z = await analiza('szef', zad());
  assert.deepEqual(pytane(), [LITE, LITE1]); assert.equal(z.at(-1).model, 'Gemini 3.1 Flash Lite'); const p = await panel(); assert.equal(p.bledy.length, 1); assert.equal(p.bledy[0].wynik, '503');
});
test('503 wszędzie: czeka coraz dłużej, próbuje ponownie i udaje się', async () => {
  zachowanie = (m, n) => (n === 1 ? blad(503) : sse(CZESC)); const z = await analiza('szef', zad()); assert.equal(z.at(-1).typ, 'wynik'); assert.ok(z.some((x) => x.typ === 'czekam')); assert.equal(new Set(pytane().slice(0, 5)).size, 5); assert.equal(pytane().length, 6);
});
test('503 bez końca: kończy po ograniczonej liczbie prób z czytelnym błędem', async () => {
  zachowanie = () => blad(503); const z = await analiza('szef', zad()); assert.equal(z.at(-1).typ, 'blad'); assert.equal(z.at(-1).blad, 'zajete'); assert.match(z.at(-1).opis, /3\.5 Flash Lite: 503/); assert.ok(pytane().length <= 11, 'prób: ' + pytane().length); for (const m of [LITE2, F6, F8]) assert.equal(pytane().filter((x) => x === m).length, 1, 'oszczędza mały limit ' + m); assert.equal((await panel()).dzialaja, 0);
});
test('429 dzienny: model odpoczywa do odnowienia limitu, kolejne pytania go omijają', async () => {
  zachowanie = (m) => (m === LITE ? naDzien() : sse(CZESC)); await analiza('szef', zad(1)); await analiza('szef', zad(2)); assert.deepEqual(pytane(), [LITE, LITE1, LITE1]);
  const p = await panel(), m = p.modele.find((x) => x.id === LITE); assert.equal(m.powod, 'dzien'); assert.equal(m.dzien, 500); assert.ok(Math.abs(m.od - p.odnowienie) < 5000); assert.ok(p.odnowienie - p.teraz < 25 * 36e5);
});
test('429 minutowy: przechodzi dalej i wraca do modelu po przerwie', async () => {
  zachowanie = (m, n) => (m === LITE && n === 1 ? naMinute(0.4) : sse(CZESC)); await analiza('szef', zad(1)); assert.equal((await panel()).modele[0].powod, 'minuta'); await new Promise((r) => setTimeout(r, 600)); await analiza('szef', zad(2)); assert.deepEqual(pytane(), [LITE, LITE1, LITE]);
});
test('własny licznik: po wyczerpaniu limitu dnia nie pyta Google i mówi, kiedy wróci', async () => {
  const p = await panel(); await ustaw({ modele: p.ustawienia.modele.map((m) => ({ ...m, wl: m.id === LITE || m.id === LITE1, rpd: 1 })) });
  await analiza('szef', zad(1)); await analiza('szef', zad(2)); const z = await analiza('szef', zad(3)); assert.deepEqual(pytane(), [LITE, LITE1]); assert.equal(z.at(-1).blad, 'limit-dnia'); assert.ok(z.at(-1).od > Date.now());
});
test('własny licznik minutowy przełącza na następny model, zanim Google odmówi', async () => {
  const p = await panel(); await ustaw({ modele: p.ustawienia.modele.map((m) => ({ ...m, rpm: 1 })) }); await analiza('szef', zad(1)); await analiza('szef', zad(2)); assert.deepEqual(pytane(), [LITE, LITE1]); assert.equal((await panel()).modele[0].minuta, 1);
});
test('404 i brak odpowiedzi: model wycofany lub milczący nie blokuje analizy', async () => {
  zachowanie = (m) => (m === LITE ? blad(404, 'not found') : m === LITE1 ? new Promise((r) => setTimeout(() => r(blad(503)), 3000)) : sse(CZESC)); const z = await analiza('szef', zad()); assert.equal(z.at(-1).model, 'Gemini 2.5 Flash Lite'); assert.equal((await panel()).modele.find((m) => m.id === LITE).powod, 'brak');
});
test('zły klucz i wymóg płatności: przerywa od razu, bez prób na innych modelach', async () => {
  zachowanie = () => blad(400, 'API key not valid. Please pass a valid API key.'); assert.equal((await analiza('szef', zad())).at(-1).blad, 'klucz'); assert.equal(google.length, 1);
  zachowanie = () => blad(402, 'Billing required'); assert.equal((await analiza('szef', zad(2))).at(-1).blad, 'platnosci'); assert.equal(google.length, 2);
});
test('nieznane pole i niepełna odpowiedź: jedna próba na model, bez powtarzania w kółko', async () => {
  zachowanie = (m, n, w) => (w.body.generationConfig ? blad(400, 'Unknown name "thinkingLevel"') : sse(CZESC)); assert.equal((await analiza('szef', zad())).at(-1).typ, 'wynik'); assert.deepEqual(pytane(), [LITE, LITE]);
  google = []; zachowanie = () => sse({ x: 1 }); assert.equal((await analiza('szef', zad(2))).at(-1).blad, 'pusta'); assert.equal(google.length, 5);
});
test('to samo zdjęcie drugi raz: wynik z pamięci, także dla innej osoby', async () => {
  await ustaw({ dostep: 'wszyscy' }); await analiza('szef', zad()); const z = await analiza('ola', zad(1, { auto: { ...zad().auto, km: 312900 } })); assert.equal(google.length, 1); assert.equal(z.length, 1); assert.ok(z[0].zPamieci > 0); assert.equal((await panel()).pamiec.oszczedzone, 1);
  await analiza('szef', zad(1, { uwagi: 'szarpie' })); await analiza('szef', zad(1, { dokladnie: true })); assert.equal(google.length, 3); assert.equal(google[2].model, F8);
});
test('to samo pytanie w tej samej chwili: jedno zapytanie do Google', async () => {
  zachowanie = async () => { await new Promise((r) => setTimeout(r, 200)); return sse(CZESC); }; const w = await Promise.all([1, 2, 3].map(() => analiza('szef', zad()))); assert.equal(google.length, 1); assert.ok(w.every((z) => z.at(-1).typ === 'wynik'));
});
test('kolejka: najwyżej dwa pytania naraz, reszta czeka i widzi swoje miejsce', async () => {
  zachowanie = async () => { await new Promise((r) => setTimeout(r, 120)); return sse(CZESC); }; const w = await Promise.all([1, 2, 3, 4, 5].map((n) => analiza('szef', zad(n)))); assert.equal(szczyt, 2); assert.equal(google.length, 5); assert.ok(w.every((z) => z.at(-1).typ === 'wynik')); assert.ok(w.some((z) => z.some((x) => x.typ === 'kolejka' && x.miejsce === 3)));
});
test('dokument: odczytuje pola, a nieczytelny poprawia dokładnym modelem', async () => {
  zachowanie = () => sse(DOK); let z = await analiza('szef', zad(1, { typ: 'dokument' })); assert.deepEqual(z.at(-1).wynik.kwota, 1249.5); assert.equal(z.at(-1).wynik.data, '2026-12-01'); assert.deepEqual(pytane(), [LITE]);
  google = []; zachowanie = (m) => sse(m === F8 ? DOK : { ...DOK, czytelnosc: 'slaba', kwota: 0, data: '2026-13-45' }); z = await analiza('szef', zad(2, { typ: 'dokument' })); assert.deepEqual(pytane(), [LITE, F8]); assert.ok(z.some((x) => x.typ === 'dokladniej')); assert.equal(z.at(-1).model, 'Gemini 3.8 Flash'); assert.equal(z.at(-1).wynik.kwota, 1249.5);
  google = []; zachowanie = (m) => (m === F8 ? blad(503) : sse({ ...DOK, czytelnosc: 'slaba', data: '2026-13-45' })); z = await analiza('szef', zad(3, { typ: 'dokument' })); assert.equal(z.at(-1).typ, 'wynik'); assert.equal(z.at(-1).wynik.data, ''); assert.deepEqual(pytane(), [LITE, F8]);
});
test('ustawienia: kolejność, wyłączanie, tryb ręczny i zapis z dwóch paneli', async () => {
  const p = await panel(), po = (l) => l.map((id) => p.ustawienia.modele.find((m) => m.id === id)); await ustaw({ modele: po([F6, LITE, LITE1, LITE2, F8]).map((m) => ({ ...m, wl: m.id !== LITE })) }); zachowanie = (m) => (m === F6 ? blad(503) : sse(CZESC)); await analiza('szef', zad(1)); assert.deepEqual(pytane(), [F6, LITE1]);
  google = []; zachowanie = () => sse(CZESC); await ustaw({ tryb: 'reczny', reczny: LITE2, zapasowe: false }); await analiza('szef', zad(2)); assert.deepEqual(pytane(), [LITE2]);
  google = []; zachowanie = () => naDzien(); assert.equal((await analiza('szef', zad(3))).at(-1).blad, 'limit-dnia'); assert.deepEqual(pytane(), [LITE2]);
  const r = await wyslij('szef', '/panel', { method: 'PUT', body: { ...p.ustawienia, dostep: 'wszyscy' } }); assert.equal(r.status, 409); assert.equal((await panel()).ustawienia.dostep, 'admin');
});
test('limit na osobę nie dotyczy administratora', async () => {
  await ustaw({ dostep: 'wszyscy', naOsobe: 1 }); await analiza('ola', zad(1)); assert.equal((await analiza('ola', zad(2)))[0].blad, 'limit-osoby'); assert.equal((await analiza('ola', zad(1)))[0].typ, 'wynik'); for (const n of [3, 4]) assert.equal((await analiza('szef', zad(n))).at(-1).typ, 'wynik');
  const s = await (await wyslij('ola', '/stan')).json(); assert.deepEqual([s.admin, s.dostep, s.uzyte, s.limit], [false, true, 1, 1]);
});
test('test połączenia: lista modeli bez zużycia limitu, próba modelu z licznikiem', async () => {
  zachowanie = (m, n, w) => (w.body ? new MfResponse('data: {"candidates":[{"content":{"parts":[{"text":"działa"}]}}]}\n\n') : m === LITE2 ? blad(404, 'not found') : new MfResponse('{}'));
  const t = await (await wyslij('szef', '/test', { body: {} })).json(); assert.equal(t.ok, true); assert.equal(t.modele[LITE], 200); assert.equal(t.modele[LITE2], 404); assert.equal(t.panel.zapytania, 0);
  const m = await (await wyslij('szef', '/test', { body: { model: F8 } })).json(); assert.equal(m.ok, true); assert.equal(m.odpowiedz, 'działa'); assert.equal((await panel()).zapytania, 1);
});
test('złe dane nie trafiają do Google', async () => {
  for (const b of [{}, zad(1, { typ: 'inne' }), zad(1, { obrazy: [] }), zad(1, { obrazy: ['nie-jpeg'.repeat(60)] }), zad(1, { obrazy: Array(4).fill(obraz()) })]) assert.equal((await analiza('szef', b))[0].blad, 'dane'); assert.equal(google.length, 0);
});
