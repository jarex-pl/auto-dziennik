export class Blad extends Error { constructor(kod, opis = '', wiecej = {}) { super(kod); this.kod = kod; this.opis = opis; Object.assign(this, wiecej); } }

/** Zamienia błąd Google na decyzję: przerwać, poczekać czy przejść do innego modelu. */
export function bladGoogle(status, tresc, retryAfter) {
  let e = {}; try { const j = JSON.parse(tresc); e = (Array.isArray(j) ? j[0] : j).error || {}; } catch { /* nie JSON */ }
  const opis = String(e.message || '').replace(/AIza[\w-]+|AQ\.[\w.-]+/g, '[klucz]').slice(0, 300), wszystko = opis + JSON.stringify(e.details || ''), x = { status };
  if (status === 404) return new Blad('brak-modelu', opis, x);
  if (status === 401 || /api.?key/i.test(wszystko)) return new Blad('klucz', opis, x);
  if (status === 402 || /billing|location is not supported|FAILED_PRECONDITION/i.test(wszystko + (e.status || ''))) return new Blad('platnosci', opis, x);
  if (status === 403) return new Blad('klucz', opis, x);
  if (status === 429) {
    const za = Math.max(Number(/"retryDelay":"([\d.]+)s"/.exec(wszystko)?.[1] || 0), Number(retryAfter) || 0) * 1000;
    return new Blad(/per.?day|daily|quota_exceeded/i.test(wszystko) || /limit: 0\b/.test(wszystko) ? 'limit-dnia' : 'limit-minuty', opis, { ...x, za: Math.min(za, 9e5) });
  }
  if (status === 408 || status >= 500) return new Blad('zajete', opis, x);
  return new Blad(status === 400 && /thinking|generation_?config|unknown name/i.test(wszystko) ? 'zle-pole' : 'odrzucone', opis, x);
}
