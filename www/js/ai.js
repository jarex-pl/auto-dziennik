// Łączność z serwerem AI. Aplikacja wysyła zdjęcie i dowód zalogowania; klucz Google zna tylko serwer.
import { AI_URL } from './config.js';
import { token } from './store.js';

export const ERRORS = {
  'limit-dnia': 'Dzisiejszy limit pytań w Google jest wyczerpany.',
  'limit-osoby': 'Twój dzienny limit pytań jest wyczerpany. Ustala go administrator.',
  zajete: 'Google jest teraz przeciążony i żaden model nie odpowiedział. Spróbuj za kilka minut.',
  pusta: 'Nie udało się odczytać zdjęcia. Zrób wyraźniejsze albo z bliska.',
  odrzucone: 'Google nie przyjął tego zdjęcia. Spróbuj innego.',
  klucz: 'Google odrzucił klucz. Administrator musi go sprawdzić.',
  platnosci: 'Google nie przyjął pytania na darmowym planie. Płatności nie są włączane automatycznie.',
  'brak-klucza': 'Serwer nie ma jeszcze klucza Google. Dodaje go administrator w Cloudflare.',
  'modele-wylaczone': 'Administrator wyłączył wszystkie modele.',
  uprawnienia: 'Administrator nie włączył Ci odpowiedzi w aplikacji.',
  kolejka: 'Zbyt wiele osób pyta naraz. Spróbuj za chwilę.',
  logowanie: 'Logowanie wygasło. Wyloguj się i zaloguj ponownie.',
  rozmiar: 'Zdjęcie jest za duże.',
  offline: 'Brak połączenia z serwerem. Sprawdź internet i spróbuj ponownie.',
  time: 'Odpowiedź trwa zbyt długo. Spróbuj ponownie za chwilę.'
};
const fail = (code, more = {}) => Object.assign(new Error(code), { code, ...more });
export const message = (e) => (ERRORS[e.code] || 'Coś poszło nie tak po stronie serwera. Spróbuj ponownie.') + (e.code === 'limit-dnia' && e.until ? ' Odnowi się ' + when(e.until) + '.' : '');
export const when = (t) => { const d = new Date(t), hour = d.toLocaleTimeString('pl-PL', { hour: '2-digit', minute: '2-digit' }); return (d.toDateString() === new Date().toDateString() ? 'dziś' : d.toDateString() === new Date(Date.now() + 864e5).toDateString() ? 'jutro' : d.toLocaleDateString('pl-PL', { day: 'numeric', month: 'short' })) + ' o ' + hour; };

export async function call(path, { method = 'GET', body, signal } = {}) {
  let r;
  try { r = await fetch(AI_URL + path, { method, signal, headers: { authorization: 'Bearer ' + await token(), ...(body ? { 'content-type': 'application/json' } : {}) }, body: body && JSON.stringify(body), credentials: 'omit', referrerPolicy: 'strict-origin' }); }
  catch (e) { throw e.name === 'AbortError' ? e : fail('offline'); }
  if (r.headers.get('content-type')?.includes('event-stream')) return r;
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw fail(j.blad || 'serwer', { data: j });
  return j;
}
/** Wysyła zdjęcie do analizy. on(zdarzenie) dostaje postęp: kolejkę, model, pierwsze słowa odpowiedzi. */
export async function analyse(body, signal, on) {
  const r = await call('/analiza', { method: 'POST', body, signal }), reader = r.body.pipeThrough(new TextDecoderStream()).getReader(); let rest = '';
  for (;;) {
    let x; try { x = await reader.read(); } catch (e) { throw e.name === 'AbortError' ? e : fail('offline'); }
    const lines = ((rest + (x.value || '')) + (x.done ? '\n' : '')).split('\n'); rest = lines.pop();
    for (const l of lines) if (l.startsWith('data:')) {
      const e = JSON.parse(l.slice(5)); if (e.typ === 'wynik') return e;
      if (e.typ === 'blad') throw fail(e.blad, { detail: e.opis, until: e.od }); on(e);
    }
    if (x.done) throw fail('offline');
  }
}
let state = null, stateAt = 0;
/** Czy ta osoba może korzystać z AI i ile pytań zostało. Pytamy najwyżej raz na minutę. */
export async function status(fresh = false) { if (fresh || !state || Date.now() - stateAt > 60000) { state = await call('/stan'); stateAt = Date.now(); } return state; }
export const forget = () => { state = null; };
