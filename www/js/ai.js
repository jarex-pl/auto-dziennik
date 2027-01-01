// Sztuczna inteligencja (Google Gemini): wybór modelu, limity, kolejka, ponawianie i pamięć wyników.
// Klucz zna tylko jego właściciel i osoby, którym dał dostęp; pilnują tego reguły Firebase. Plik wczytuje się dopiero przy pierwszym użyciu.
import * as store from './store.js';
import { WERSJA, zadanie, pytanie, odczytaj, poczatek } from './ai-tasks.js';

const GOOGLE = 'https://generativelanguage.googleapis.com/v1beta/models/';
export const DEFAULTS = {
  tryb: 'auto', reczny: 'gemini-3.5-flash-lite', zapasowe: true, trudne: 'gemini-3.8-flash', autoTrudne: true,
  modele: [
    { id: 'gemini-3.5-flash-lite', nazwa: 'Gemini 3.5 Flash Lite', wl: true, rpm: 15, rpd: 500 },
    { id: 'gemini-3.1-flash-lite', nazwa: 'Gemini 3.1 Flash Lite', wl: true, rpm: 15, rpd: 500 },
    { id: 'gemini-2.5-flash-lite', nazwa: 'Gemini 2.5 Flash Lite', wl: true, rpm: 10, rpd: 20 },
    { id: 'gemini-3.6-flash', nazwa: 'Gemini 3.6 Flash', wl: true, rpm: 5, rpd: 20 },
    { id: 'gemini-3.8-flash', nazwa: 'Gemini 3.8 Flash', wl: true, rpm: 5, rpd: 20 }
  ]
};
export const ERRORS = {
  dzien: 'Dzisiejszy limit pytań w Google jest wyczerpany.',
  zajete: 'Google jest teraz przeciążony i żaden model nie odpowiedział. Spróbuj za kilka minut.',
  pusta: 'Nie udało się odczytać zdjęcia. Zrób wyraźniejsze albo z bliska.',
  odrzucone: 'Google nie przyjął tego zdjęcia. Spróbuj innego.',
  klucz: 'Google odrzucił klucz. Sprawdź go w Konto → Sztuczna inteligencja.',
  platnosci: 'Google nie przyjął pytania na darmowym planie. Płatności nigdy nie włączają się same.',
  wylaczone: 'Wszystkie modele są wyłączone. Włącz je w Konto → Sztuczna inteligencja.',
  brak: 'Odpowiedzi w aplikacji nie są włączone.',
  offline: 'Brak połączenia z internetem. Spróbuj ponownie.'
};
const PAUSES = [1000, 3000, 8000], TIME = 75000;
export const speed = { k: 1 }; // testy skracają tym czekanie
const lite = (id) => id.includes('lite'), sleep = (ms) => new Promise((r) => setTimeout(r, ms)), jitter = (ms) => ms * (0.8 + Math.random() * 0.4), race = (p, ms, other = null) => Promise.race([p, sleep(ms).then(() => other)]).catch(() => other);
const get = (k, d) => { try { return JSON.parse(localStorage.getItem('autodziennik.ai-' + k)) ?? d; } catch { return d; } }, set = (k, v) => { try { v == null ? localStorage.removeItem('autodziennik.ai-' + k) : localStorage.setItem('autodziennik.ai-' + k, JSON.stringify(v)); } catch { /* brak miejsca */ } };
const localKey = () => { try { return localStorage.getItem('autodziennik.ai') || ''; } catch { return ''; } }, setLocalKey = (v) => { try { v ? localStorage.setItem('autodziennik.ai', v) : localStorage.removeItem('autodziennik.ai'); } catch { /* tryb prywatny */ } };
const fail = (code, detail = '', more = {}) => Object.assign(new Error(code), { code, detail, ...more });
export const when = (t) => { const d = new Date(t), hour = d.toLocaleTimeString('pl-PL', { hour: '2-digit', minute: '2-digit' }); return (d.toDateString() === new Date().toDateString() ? 'dziś' : d.toDateString() === new Date(Date.now() + 864e5).toDateString() ? 'jutro' : d.toLocaleDateString('pl-PL', { day: 'numeric', month: 'short' })) + ' o ' + hour; };
export const message = (e) => (ERRORS[e.code] || 'Coś poszło nie tak. Spróbuj ponownie.') + (e.code === 'dzien' && e.until < Infinity ? ' Odnowi się ' + when(e.until) + '.' : '');

// ---------- klucz, ustawienia i dostęp ----------
/** Limity Google odnawiają się o północy czasu pacyficznego, zwykle o 9:00 w Polsce. */
const LA = new Intl.DateTimeFormat('en-GB', { timeZone: 'America/Los_Angeles', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' });
export function today(t = Date.now()) { const p = Object.fromEntries(LA.formatToParts(t).map((x) => [x.type, x.value])); return { id: `${p.year}-${p.month}-${p.day}`, end: t + (86400 - (+p.hour * 3600 + +p.minute * 60 + +p.second)) * 1000 }; }
const merge = (s) => { const known = new Map(DEFAULTS.modele.map((m) => [m.id, m])), modele = []; for (const m of s?.modele || []) if (known.has(m.id)) { modele.push({ ...known.get(m.id), ...m }); known.delete(m.id); } return { ...DEFAULTS, ...s, modele: [...modele, ...known.values()] }; };

/** Skąd bierzemy klucz: własny (w bazie albo tylko w tym telefonie) lub udostępniony przez kogoś. */
export const me = { key: localKey(), own: true, owner: '', from: '', shared: [], cloud: false, denied: false, set: merge(get('ustawienia', null)) };
let loadedAt = 0, loading = null;
export function load(fresh = false) {
  if (!fresh && Date.now() - loadedAt < 60000) return Promise.resolve(me);
  return loading ??= (async () => {
    const r = await race(store.aiLoad(), 4000, { slow: true });
    if (r?.data && r.own) setLocalKey(r.data.klucz);
    if (r?.data) Object.assign(me, { key: r.data.klucz, own: r.own, owner: r.owner, from: r.own ? '' : r.data.imie || 'inna osoba', shared: r.data.osoby || [], cloud: true, denied: false, set: merge(r.data.ustawienia) });
    else { const key = localKey(); Object.assign(me, { key, own: true, owner: '', from: '', shared: [], cloud: false, denied: !!r?.denied }); if (!r?.slow) me.set = merge(get('ustawienia', null)); }
    if (!r?.slow) loadedAt = Date.now(); loading = null; return me;
  })();
}
/** Zapisuje klucz i ustawienia. Zawsze w tym telefonie; w bazie, gdy pozwalają na to reguły. Zwraca, czy zapis w bazie się udał. */
export async function save({ key = me.key, set: s = me.set, shared = me.shared } = {}) {
  if (!me.own) throw fail('brak');
  const slim = { ...s, modele: s.modele.map(({ id, wl, rpm, rpd }) => ({ id, wl, rpm, rpd })) }, r = key ? await race(store.aiSave({ klucz: key, osoby: shared, ustawienia: slim }).then(() => 'ok', (e) => (e.code === 'permission-denied' ? 'denied' : 'slow')), 6000, 'slow') : 'slow';
  setLocalKey(key); set('ustawienia', slim);
  Object.assign(me, { key, set: merge(slim), denied: r === 'denied', ...(r === 'ok' ? { cloud: true, owner: store.me().uid, shared } : {}) }); return r === 'ok';
}
export async function forget() { setLocalKey(''); if (me.own && me.cloud) await race(store.aiDelete(), 5000); Object.assign(me, { key: '', cloud: false, shared: [], owner: '' }); loadedAt = 0; }

// ---------- liczniki (szacunkowe, wspólne dla właściciela i osób z dostępem) ----------
let day = { id: '', z: {}, e: [], p: {} };
function local() { const id = today().id; let d = get('dzien', null); if (d?.id !== id) d = { id, z: {}, e: [], p: {} }; if (day.id !== id) day = { id, z: {}, e: [], p: {} }; return d; }
export async function counters(wait = 1200) { local(); if (me.cloud) { const id = today().id, d = await race(store.aiDay(me.owner, id), wait); if (d) day = { id, z: d.z || {}, e: Object.values(d.e || {}), p: d.p || {} }; } return usage(); }
const pauses = () => get('przerwy', {}), pause = (id, ms, why, streak) => set('przerwy', { ...pauses(), [id]: { until: Date.now() + ms, why, streak } }), resume = (id) => { const p = pauses(); delete p[id]; set('przerwy', p); };
export const resumeAll = () => set('przerwy', null);
function count(id) {
  const l = local(), sum = (o) => Object.values(o || {}).reduce((a, b) => a + b, 0), min = Math.floor(Date.now() / 60000), last = (o) => (o?.[min] || 0) + (o?.[min - 1] || 0);
  return { day: Math.max(sum(l.z[id]), sum(day.z[id])), minute: Math.max(last(l.z[id]), last(day.z[id])) };
}
function note(id) { const l = local(), min = Math.floor(Date.now() / 60000), add = (z) => { z[id] ??= {}; z[id][min] = (z[id][min] || 0) + 1; }; add(l.z); set('dzien', l); if (me.cloud) { add(day.z); store.aiCount(me.owner, l.id, id, min); } }
function logError(id, code, text) { const l = local(), x = { t: Date.now(), m: id, k: code, o: text.slice(0, 160) }; l.e = [...l.e, x].slice(-40); set('dzien', l); set('bledy', [...get('bledy', []), x].slice(-40)); if (me.cloud) store.aiError(me.owner, l.id, x); return x.t + x.m; }
/** Dopisuje do błędów, jak skończyło się pytanie: który model odpowiedział albo że żaden. */
function settle(keys, model) { if (keys.length) set('bledy', get('bledy', []).map((x) => (keys.includes(x.t + x.m) ? { ...x, w: model } : x))); }
export const errors = () => { const seen = new Set(); return [...get('bledy', []), ...day.e].filter((x) => !seen.has(x.t + x.m) && seen.add(x.t + x.m)).sort((a, b) => b.t - a.t).slice(0, 40); };
/** Czy model można teraz zapytać; jeśli nie, to od kiedy i dlaczego. */
function state(m, t = Date.now()) {
  const p = pauses()[m.id], c = count(m.id), out = (why, until) => ({ ok: !why, why, until, ...c });
  if (!m.wl) return out('wylaczony', Infinity); if (p?.until > t) return p.why === 'dzien' ? { ...out(p.why, p.until), day: Math.max(c.day, m.rpd) } : out(p.why, p.until);
  if (c.day >= m.rpd || day.p[m.id]) return { ...out('dzien', today(t).end), day: Math.max(c.day, m.rpd) };
  if (c.minute >= m.rpm) return out('minuta', (Math.floor(t / 60000) + 1) * 60000);
  return out('', 0);
}
export const usage = () => Object.fromEntries(me.set.modele.map((m) => [m.id, state(m)]));

// ---------- pytanie do Google ----------
function explain(status, text, after) {
  let e = {}; try { const j = JSON.parse(text); e = (Array.isArray(j) ? j[0] : j).error || {}; } catch { /* nie JSON */ }
  const msg = String(e.message || '').replace(/AIza[\w-]+|AQ\.[\w.-]+/g, '[klucz]').slice(0, 200), all = msg + JSON.stringify(e.details || ''), x = { status };
  if (status === 404) return fail('model', msg, x);
  if (status === 401 || /api.?key/i.test(all)) return fail('klucz', msg, x);
  if (status === 402 || /billing|location is not supported|FAILED_PRECONDITION/i.test(all + (e.status || ''))) return fail('platnosci', msg, x);
  if (status === 403) return fail('klucz', msg, x);
  if (status === 429) return fail(/per.?day|daily|quota_exceeded|limit: 0\b/i.test(all) ? 'dzien' : 'minuta', msg, { ...x, wait: Math.min(9e5, Math.max(Number(/"retryDelay":"([\d.]+)s"/.exec(all)?.[1] || 0), Number(after) || 0) * 1000) });
  if (status === 408 || status >= 500) return fail('zajete', msg, x);
  return fail(status === 400 && /thinking|generation_?config|unknown name/i.test(all) ? 'pole' : 'odrzucone', msg, x);
}
async function google(m, { text, images = [] }, exact, signal, onText) {
  const think = m.id.startsWith('gemini-2.5') ? { thinkingBudget: exact ? 1024 : 0 } : { thinkingLevel: exact ? 'medium' : 'low' };
  const send = async (config) => {
    const stop = new AbortController(), max = (lite(m.id) && !exact ? 15000 : 30000) * Math.max(speed.k, 0.05), end = () => stop.abort(); let timer = setTimeout(end, max); signal?.addEventListener('abort', end);
    try {
      const r = await fetch(GOOGLE + m.id + ':streamGenerateContent?alt=sse', { method: 'POST', signal: stop.signal, credentials: 'omit', referrerPolicy: 'strict-origin', headers: { 'x-goog-api-key': me.key, 'content-type': 'application/json' }, body: JSON.stringify({ contents: [{ role: 'user', parts: [{ text }, ...images.map((data) => ({ inlineData: { mimeType: 'image/jpeg', data } }))] }], ...(config ? { generationConfig: { thinkingConfig: think } } : {}) }) });
      if (!r.ok) throw explain(r.status, await r.text(), r.headers.get('retry-after'));
      const reader = r.body.pipeThrough(new TextDecoderStream()).getReader(); let rest = '', out = '';
      const line = (l) => { if (!l.startsWith('data:')) return; let j; try { j = JSON.parse(l.slice(5)); } catch { return; } for (const c of j.candidates?.[0]?.content?.parts || []) if (!c.thought && c.text) out += c.text; };
      for (;;) { const x = await reader.read(); if (x.done) break; const parts = (rest + x.value).split(/\r?\n/); rest = parts.pop(); parts.forEach(line); if (out) onText?.(out); clearTimeout(timer); timer = setTimeout(end, max); }
      line(rest); return out;
    } catch (e) {
      if (signal?.aborted) throw new DOMException('stop', 'AbortError'); if (e.code && typeof e.code === 'string') throw e;
      if (!navigator.onLine) throw fail('offline'); throw fail('zajete', stop.signal.aborted ? 'brak odpowiedzi w czasie' : 'błąd połączenia');
    } finally { clearTimeout(timer); signal?.removeEventListener('abort', end); }
  };
  try { return await send(true); } catch (e) { if (e.code !== 'pole') throw e; note(m.id); return send(false); }
}
/** Jedno pytanie: liczy je, a przy błędzie ustala, na jak długo model ma odpocząć. */
async function once(m, q, exact, signal, onText, check) {
  note(m.id);
  try { const t = await google(m, q, exact, signal, onText), r = check(t); if (!r) throw fail('pusta', 'niepełna odpowiedź'); resume(m.id); return r; }
  catch (e) {
    if (e.name === 'AbortError' || e.code === 'offline') throw e;
    const n = (pauses()[m.id]?.streak || 0) + 1; e.nr = logError(m.id, e.status ? String(e.status) : e.code, e.detail || '');
    if (e.code === 'dzien') { pause(m.id, today().end - Date.now(), 'dzien', 1); if (me.cloud) store.aiSpent(me.owner, today().id, m.id); }
    else if (e.code === 'minuta') pause(m.id, Math.max(e.wait || 0, Math.min(6e5, 15000 * 2 ** (n - 1)) * speed.k), 'minuta', n);
    else if (e.code === 'zajete') pause(m.id, jitter(Math.min(6e5, 4000 * 2 ** (n - 1))) * speed.k, 'zajety', n);
    else if (e.code === 'model') pause(m.id, 6 * 36e5, 'brak', n);
    throw e;
  }
}
/** Kolejność modeli. Dokładny model ma mały limit, więc zwykłe pytania dostaje jako ostatni. */
function order(exact) {
  const s = me.set, on = s.modele.filter((m) => m.wl);
  if (s.tryb === 'reczny') { const m = on.filter((x) => x.id === s.reczny); return s.zapasowe ? [...m, ...on.filter((x) => x.id !== s.reczny)] : m; }
  const best = on.filter((x) => x.id === s.trudne), rest = on.filter((x) => x.id !== s.trudne);
  return exact ? [...best, ...rest.filter((x) => !lite(x.id)), ...rest.filter((x) => lite(x.id))] : [...rest, ...best];
}
/** Pyta modele po kolei. Gdy wszystkie zawiodą chwilowo, czeka coraz dłużej i próbuje ponownie. */
async function askAll(models, q, exact, signal, on, check, onText, time = TIME, rounds = PAUSES.length + 1) {
  if (!models.length) throw fail('wylaczone');
  const end = Date.now() + time * Math.max(speed.k, 0.05), log = [], seen = [], skip = new Set(); let last = null;
  const lost = (code, more) => { settle(seen, ''); return fail(code, log.join(', '), { ...more, seen }); };
  for (let r = 0; r < rounds; r++) {
    for (const m of models) {
      if (Date.now() > end) break; if (skip.has(m.id) || !state(m).ok) continue;
      on({ typ: 'model', model: m.nazwa, proba: log.length + 1 });
      try { const wynik = await once(m, q, exact, signal, onText, check); settle(seen, m.id); return { model: m.id, wynik }; }
      catch (e) {
        if (e.name === 'AbortError' || e.code === 'offline') throw e;
        last = e; seen.push(e.nr); log.push(m.nazwa.replace('Gemini ', '') + ': ' + (e.status || e.detail || e.code));
        // Ponowne to samo pytanie nic nie da, a zużyje limit. Modele z małym limitem dobowym dostają przy przeciążeniu jedną próbę.
        if (['pusta', 'odrzucone', 'pole'].includes(e.code) || e.code === 'zajete' && m.rpd <= 50 && models.length > 1) skip.add(m.id);
        if (e.code === 'klucz' || e.code === 'platnosci') throw lost(e.code);
      }
    }
    const left = models.filter((m) => !skip.has(m.id)).map((m) => state(m)), soon = left.filter((s) => s.ok || !['dzien', 'wylaczony', 'brak'].includes(s.why));
    if (!soon.length) { if (skip.size) break; throw lost('dzien', { until: Math.min(...left.map((s) => s.until)) }); }
    if (r === rounds - 1) break;
    const ms = Math.max(Math.min(...soon.map((s) => s.until)) - Date.now() + 50, jitter(PAUSES[r]) * speed.k); if (Date.now() + ms > end) break;
    on({ typ: 'czekam', sekundy: Math.ceil(ms / 1000) }); await sleep(ms); if (signal?.aborted) throw new DOMException('stop', 'AbortError');
  }
  throw lost(last && ['pusta', 'odrzucone'].includes(last.code) ? last.code : 'zajete');
}

// ---------- analiza zdjęcia ----------
let queue = Promise.resolve(); // analizy z tego telefonu idą jedna po drugiej
const running = new Map();
/** Wysyła zdjęcie do analizy. on(zdarzenie) dostaje postęp. To samo zdjęcie i pytanie drugi raz: wynik z pamięci, bez zużycia limitu. */
export async function analyse(body, signal, on) {
  const ready = load(); if (!me.key) await ready; if (!me.key) throw fail('brak');
  const z = zadanie(body); if (!z) throw fail('odrzucone');
  const id = [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(JSON.stringify([WERSJA, z]))))].map((x) => x.toString(16).padStart(2, '0')).join('').slice(0, 40), name = (m) => me.set.modele.find((x) => x.id === m)?.nazwa || m;
  const out = (r, old = 0) => ({ wynik: r.wynik, model: name(r.model), dokladny: r.model === me.set.trudne, zPamieci: old });
  const kept = get('wyniki', []).find((x) => x.id === id), [, far] = await Promise.all([counters(), !kept && me.cloud ? race(store.aiResult(me.owner, id), 1200) : null]);
  if (kept || far) return out(kept || far, (kept || far).t);
  if (running.has(id)) return running.get(id);
  const job = queue.catch(() => {}).then(async () => {
    if (signal.aborted) throw new DOMException('stop', 'AbortError');
    const q = { text: pytanie(z), images: z.obrazy }, check = (t) => odczytaj(z.typ, t), part = z.typ === 'czesc' ? (t) => { const p = poczatek(t); if (p.nazwa) on({ typ: 'czesc', ...p }); } : null;
    const r = await askAll(order(z.dokladnie), q, z.dokladnie, signal, on, check, part), best = me.set.modele.find((m) => m.id === me.set.trudne);
    // Nieczytelny dokument: jedna dodatkowa próba dokładniejszym modelem, jeśli ma wolny limit.
    if (z.typ === 'dokument' && r.wynik.czytelnosc === 'slaba' && me.set.autoTrudne && me.set.tryb === 'auto' && best && r.model !== best.id && state(best).ok) {
      on({ typ: 'dokladniej', model: best.nazwa }); try { Object.assign(r, await askAll([best], q, true, signal, on, check, null, 40000, 1)); } catch (e) { if (e.name === 'AbortError') throw e; settle(e.seen || [], r.model); }
    }
    const save = { id, t: Date.now(), model: r.model, wynik: r.wynik }; set('wyniki', [{ ...save, auto: String(body.auto?.nazwa || '') }, ...get('wyniki', [])].slice(0, 40)); if (me.cloud) store.aiKeep(me.owner, save); return out(r);
  });
  queue = job; running.set(id, job); job.finally(() => running.delete(id)).catch(() => {});
  return job;
}
export const kept = () => get('wyniki', []).length;
/** Zapamiętane odpowiedzi z tego telefonu, od najnowszej. Zdjęć nie przechowujemy. */
export const keptList = () => get('wyniki', []).sort((a, b) => b.t - a.t).map((r) => ({ ...r, nazwaModelu: me.set.modele.find((m) => m.id === r.model)?.nazwa || r.model }));
export const dropKept = (id) => { set('wyniki', get('wyniki', []).filter((r) => r.id !== id)); if (me.own && me.cloud) store.aiDrop(me.owner, id); };
export const clearKept = () => { set('wyniki', null); if (me.own && me.cloud) return race(store.aiClear(), 8000); };

/** Test połączenia: sprawdza klucz i dostępność modeli. Nie zużywa limitu pytań. */
export async function test(key = me.key) {
  const models = {}; let code = '';
  await Promise.all(me.set.modele.map(async (m) => {
    try { const r = await fetch(GOOGLE + m.id, { headers: { 'x-goog-api-key': key }, signal: AbortSignal.timeout(12000), credentials: 'omit', referrerPolicy: 'strict-origin' }); models[m.id] = r.status; if (r.ok) { if (pauses()[m.id]?.why === 'brak') resume(m.id); } else { const e = explain(r.status, await r.text()); if (e.code === 'klucz' || e.code === 'platnosci') code = e.code; if (e.code === 'model') pause(m.id, 6 * 36e5, 'brak', 1); } }
    catch { models[m.id] = 0; }
  }));
  return { ok: !code && Object.values(models).includes(200), code: code || (Object.values(models).every((s) => !s) ? 'offline' : ''), models };
}
/** Próba jednego modelu: wysyła krótkie pytanie, zużywa jedno zapytanie. */
export async function tryModel(id) { const m = me.set.modele.find((x) => x.id === id), t = Date.now(); try { await once(m, { text: 'Odpowiedz jednym słowem: działa' }, false, null, null, (x) => x.trim()); return { ok: true, ms: Date.now() - t }; } catch (e) { return { ok: false, e }; } }
