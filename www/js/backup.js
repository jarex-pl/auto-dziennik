// Kopia zapasowa do pliku: AES-256-GCM, klucz z hasła przez PBKDF2 (SHA-256).
const ROUNDS = 600000;
const b64 = (buf) => { const u = new Uint8Array(buf); let s = ''; for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode(...u.subarray(i, i + 32768)); return btoa(s); };
const raw = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
async function key(password, salt, rounds) {
  const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: rounds }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}
const ENTRY = ['id', 't', 'title', 'date', 'km', 'cost', 'l', 'until', 'next', 'note', 'dane'], TERM = ['id', 't', 'title', 'date', 'km', 'src', 'time', 'place', 'notify', 'dane'];
const only = (o, k) => Object.fromEntries(k.filter((x) => o[x] !== undefined).map((x) => [x, o[x]]));

export async function pack(cars, password) {
  const data = cars.map((c) => ({ ...only(c, ['id', 'name', 'year', 'engine', 'plate', 'vin', 'karta', 'km', 'pic', 'y', 'oil']), entries: c.entries.map((e) => only(e, ENTRY)), rem: c.rem.map((r) => only(r, TERM)) }));
  const salt = crypto.getRandomValues(new Uint8Array(16)), iv = crypto.getRandomValues(new Uint8Array(12));
  const body = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await key(password, salt, ROUNDS), new TextEncoder().encode(JSON.stringify(data)));
  return new Blob([JSON.stringify({ app: 'AutoDziennik', format: 1, rounds: ROUNDS, salt: b64(salt), iv: b64(iv), data: b64(body) })], { type: 'application/json' });
}

const text = (v, max, dflt = '') => (typeof v === 'string' ? v : dflt).slice(0, max);
const whole = (v, max) => Math.min(max, Math.max(0, Math.round(Number(v)) || 0));
const day = (v) => (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : null);
const KINDS = ['fuel', 'wrench', 'warn', 'tire', 'shield', 'calendar', 'parking', 'wash', 'other'];
const kind = (t) => (KINDS.includes(t) ? t : 'other');

/** Termin i dodatkowe dane (stan naprawy, opis planu) w postaci, którą przyjmie baza. */
const term = (r) => ({ id: text(r.id, 40), t: kind(r.t), title: text(r.title, 80) || 'Termin', ...(day(r.date) ? { date: r.date } : {}), ...(r.km > 0 ? { km: whole(r.km, 99999999) } : {}), ...(r.src ? { src: text(r.src, 40) } : {}),
  ...(/^\d\d:\d\d$/.test(r.time) ? { time: r.time } : {}), ...(r.place ? { place: text(r.place, 80) } : {}), ...(Array.isArray(r.notify) ? { notify: r.notify.slice(0, 10).map((m) => whole(m, 100000)) } : {}) });
const extra = (d) => {
  const o = {}; if (!d || typeof d !== 'object') return {};
  if (['ok', 'problem', 'dalej'].includes(d.stan)) o.stan = d.stan; if (d.prob) o.prob = text(d.prob, 200); if (d.fix) o.fix = text(d.fix, 40); if (d.opis) o.opis = text(d.opis, 800); if (d.koszt > 0) o.koszt = whole(d.koszt, 999999999);
  if (d.plan && (day(d.plan.date) || d.plan.km > 0)) o.plan = { ...term(d.plan), ...extra({ ...d.plan.dane, plan: null }) };
  return Object.keys(o).length ? { dane: o } : {};
};

export async function unpack(file, password) {
  let f, list;
  try { f = JSON.parse(await file.text()); } catch { throw new Error('file'); }
  if (f?.app !== 'AutoDziennik' || f.format !== 1 || !(f.rounds >= 100000 && f.rounds <= 5000000)) throw new Error('file');
  try {
    list = JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: raw(f.iv) }, await key(password, raw(f.salt), f.rounds), raw(f.data))));
  } catch { throw new Error('password'); }
  // Zawartość pliku porządkujemy do postaci, którą przyjmie baza.
  return list.slice(0, 50).map((c) => ({
    id: text(c.id, 40), name: text(c.name, 34) || 'Auto', year: whole(c.year, 3000), engine: text(c.engine, 26), plate: text(c.plate, 10).toUpperCase().replace(/[^A-Z0-9 ]/g, ''), vin: text(c.vin, 17).toUpperCase().replace(/[^A-Z0-9]/g, ''), karta: c.karta && typeof c.karta === 'object' ? c.karta : {},
    km: whole(c.km, 9999999), y: whole(c.y, 100), pic: typeof c.pic === 'string' && /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+(#kadr=[\d.,]+)?$/.test(c.pic) && c.pic.length < 1000000 ? c.pic : [0, 1, 2].includes(c.pic) ? c.pic : 0,
    oil: c.oil ? { m: whole(c.oil.m, 999), km: whole(c.oil.km, 9999999) } : null,
    entries: (c.entries || []).filter((e) => day(e.date)).map((e) => ({ id: text(e.id, 40), t: kind(e.t), title: text(e.title, 80) || 'Wpis', date: e.date, km: whole(e.km, 9999999), cost: whole(e.cost, 999999999),
      l: e.l > 0 && e.l < 1e7 ? Number(e.l) : null, until: day(e.until), next: e.next ? { m: whole(e.next.m, 999), km: whole(e.next.km, 9999999) } : null, note: text(e.note, 1000), ...extra(e.dane) })),
    rem: (c.rem || []).filter((r) => day(r.date) || r.km > 0).map((r) => ({ ...term(r), ...extra(r.dane) }))
  }));
}
