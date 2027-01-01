// Dane aplikacji: logowanie i baza Firestore. Interfejs (app.js) nie zna Firebase, rozmawia tylko z tym plikiem.
import * as fb from '../vendor/firebase.js';
import { firebaseConfig } from './config.js';

const ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const random = (n, abc) => {
  let out = '';
  while (out.length < n) for (const b of crypto.getRandomValues(new Uint8Array(n * 2))) if (b < 256 - 256 % abc.length && out.length < n) out += abc[b % abc.length];
  return out;
};
export const newId = () => random(20, 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789');
const ENTRY = ['t', 'title', 'date', 'km', 'cost', 'l', 'until', 'next', 'note', 'dane'];
const TERM = ['t', 'title', 'date', 'km', 'src', 'time', 'place', 'notify', 'dane'];
/** Pola „Karty auta” z największą długością. Filtry: O to numer oryginału, Z to zamiennik. */
const CARD = { olejn: 60, olej: 60, lakier: 40, olejO: 60, olejZ: 60, paliwaO: 60, paliwaZ: 60, powietrzaO: 60, powietrzaZ: 60, kabinaO: 60, kabinaZ: 60, polisa: 60, tel: 24, uwagi: 500 };
const cut = (v, max) => (typeof v === 'string' ? v.trim().slice(0, max) : ''), filled = (o) => Object.fromEntries(Object.entries(o).filter(([, v]) => v));
/** Komplety opon. Karta z wersji 1.9.0 miała jeden komplet w osobnych polach. */
const tyreSets = (k) => (Array.isArray(k?.kola) ? k.kola : [{ rozmiar: k?.opony, przod: k?.przod, tyl: k?.tyl }]).slice(0, 6)
  .map((w) => filled({ rodzaj: ['letnie', 'zimowe', 'uniwersalne'].includes(w?.rodzaj) ? w.rodzaj : '', rozmiar: cut(w?.rozmiar, 60), model: cut(w?.model, 60), przod: cut(w?.przod, 12), tyl: cut(w?.tyl, 12) }))
  .filter((w) => w.rozmiar || w.model || w.przod || w.tyl);
export const cleanCard = (k) => { const o = filled(Object.fromEntries(Object.entries(CARD).map(([n, max]) => [n, cut(k?.[n], max)]))), kola = tyreSets(k); return kola.length ? { ...o, kola } : o; };
const only = (o, keys) => Object.fromEntries(keys.filter((k) => o[k] !== undefined).map((k) => [k, o[k]]));
const same = (a, b, keys) => JSON.stringify(only(a, keys)) === JSON.stringify(only(b, keys));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const online = (promise, ms = 12000) => Promise.race([promise, sleep(ms).then(() => { throw Object.assign(new Error('offline'), { code: 'offline' }); })]);

const app = fb.initializeApp(firebaseConfig);
// Firebase przy starcie potwierdza logowanie przez internet i dopiero potem pokazuje dane. Przy słabym zasięgu trwa to wiele sekund,
// więc czekamy najwyżej chwilę, a potem działamy na zapisanym logowaniu. Dostępu do danych i tak pilnuje serwer.
const realFetch = window.fetch;
window.fetch = (url, options) => /^https?:\/\/[^/]*(\/identitytoolkit\.googleapis\.com|identitytoolkit\.googleapis\.com|\/securetoken\.googleapis\.com|securetoken\.googleapis\.com)\/v1\/(accounts:lookup|token)/.test(String(url))
  ? Promise.race([realFetch(url, options), new Promise((_, no) => setTimeout(() => no(new TypeError('wolna sieć')), 700))]) : realFetch(url, options);
const auth = fb.initializeAuth(app, { persistence: [fb.indexedDBLocalPersistence, fb.browserLocalPersistence] });
auth.authStateReady().finally(() => { window.fetch = realFetch; });
const settings = { experimentalAutoDetectLongPolling: true };
let db;
try { db = fb.initializeFirestore(app, { ...settings, localCache: fb.persistentLocalCache({ tabManager: fb.persistentMultipleTabManager() }) }); }
catch { db = fb.initializeFirestore(app, settings); }
// Testy na własnym komputerze używają lokalnego emulatora, nigdy prawdziwej bazy.
if (/^(localhost|127\.0\.0\.1)$/.test(location.hostname)) {
  fb.connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
  fb.connectFirestoreEmulator(db, '127.0.0.1', 8080);
}

const carRef = (id) => fb.doc(db, 'cars', id);
const sub = (id, name) => fb.collection(db, 'cars', id, name);
const photoRef = (id) => fb.doc(db, 'cars', id, 'media', 'photo');

const live = new Map(); // id auta -> { data, entries, terms, photo, stop }
let stopCars = null, loaded = false, handlers = {}, timer = 0;

export const me = () => auth.currentUser && { uid: auth.currentUser.uid, name: auth.currentUser.displayName || 'Ja', email: auth.currentUser.email };

export function start(h) {
  handlers = h;
  fb.onAuthStateChanged(auth, (user) => {
    stopAll();
    handlers.auth(!!user);
    if (user) watchCars(user.uid);
  });
  // Aplikacja w tle nie trzyma połączenia z serwerem: rozłącza się po minucie, gdy wszystko jest już wysłane.
  // Po powrocie łączy się od nowa i od razu pokazuje zmiany innych osób.
  let hiddenAt = 0, off = false, rest = 0;
  const sleepNow = async () => {
    if (!document.hidden || off || !auth.currentUser) return;
    const sent = await synced();
    if (!document.hidden || off) return;
    if (!sent) { rest = setTimeout(sleepNow, 60000); return; }
    off = true; fb.disableNetwork(db).catch(() => {});
  };
  document.addEventListener('visibilitychange', async () => {
    clearTimeout(rest);
    if (document.hidden) { hiddenAt = Date.now(); rest = setTimeout(sleepNow, 60000); return; }
    const long = hiddenAt && Date.now() - hiddenAt > 120000 && navigator.onLine && auth.currentUser;
    if (!off && long) try { await fb.disableNetwork(db); } catch { /* brak połączenia */ }
    if (off || long) { off = false; fb.enableNetwork(db).catch(() => {}); }
  });
}

function stopAll() {
  stopCars?.(); stopCars = null; loaded = false;
  for (const id of [...live.keys()]) drop(id);
}
function drop(id) { live.get(id)?.stop(); live.delete(id); }

function watchCars(uid) {
  const giveUp = setTimeout(() => { loaded = true; push(); }, 9000);
  stopCars = fb.onSnapshot(fb.query(fb.collection(db, 'cars'), fb.where('memberIds', 'array-contains', uid)), { includeMetadataChanges: true }, (snap) => {
    const ids = new Set();
    snap.forEach((d) => {
      ids.add(d.id);
      if (!live.has(d.id)) watchCar(d.id);
      live.get(d.id).data = d.data({ serverTimestamps: 'estimate' });
    });
    for (const id of [...live.keys()]) if (!ids.has(id)) drop(id);
    if (!snap.empty || !snap.metadata.fromCache || !navigator.onLine) { loaded = true; clearTimeout(giveUp); }
    push();
  }, (e) => { clearTimeout(giveUp); loaded = true; push(); handlers.error(e); });
}

function watchCar(id) {
  const c = { data: null, entries: null, terms: null, photo: null, stop: null }, stops = [];
  let closed = false;
  c.stop = () => { closed = true; stops.forEach((f) => f()); };
  live.set(id, c);
  const listen = (ref, options, use) => {
    let delay = 800;
    const go = () => {
      if (closed) return;
      let stop = () => {};
      stop = fb.onSnapshot(ref, options, (s) => { delay = 800; use(s); push(); }, () => {
        // Auto dopiero się zapisuje albo dostęp właśnie wygasł: spróbuj ponownie, dopóki auto jest na liście.
        if (!closed) setTimeout(go, delay = Math.min(delay * 2, 30000));
      });
      stops.push(() => stop());
    };
    go();
  };
  let synced = false;
  listen(sub(id, 'entries'), { includeMetadataChanges: true }, (s) => {
    if (synced) for (const ch of s.docChanges()) {
      const e = ch.doc.data();
      if (ch.type !== 'removed' && !ch.doc.metadata.hasPendingWrites && e.mod && e.mod !== auth.currentUser?.uid)
        handlers.change({ carId: id, uid: e.mod, title: e.title, cost: e.cost, added: ch.type === 'added' });
    }
    if (!s.metadata.fromCache) synced = true;
    c.entries = s.docs.map((d) => { const e = d.data({ serverTimestamps: 'estimate' }); return { ...e, id: d.id, at: e.at?.toMillis?.() ?? 0 }; });
  });
  listen(sub(id, 'terms'), {}, (s) => { c.terms = s.docs.map((d) => ({ ...d.data(), id: d.id })); });
  listen(photoRef(id), {}, (s) => { c.photo = s.exists() ? s.data().data : null; });
}

function push() {
  clearTimeout(timer);
  timer = setTimeout(() => {
    const uid = auth.currentUser?.uid;
    if (!uid) return;
    const all = [...live].filter(([, c]) => c.data).map(([id, { data: d, entries, terms, photo }]) => ({
      id, pos: d.dane?.['k_' + uid] ?? null, vin: typeof d.dane?.vin === 'string' ? d.dane.vin : '', karta: cleanCard(d.dane?.karta), name: d.name, year: d.year, engine: d.engine || '', plate: d.plate || '', km: d.km || 0, y: d.y ?? 50,
      pic: d.pic === 'own' ? (photo ?? '') : d.pic ?? 0, own: d.pic === 'own', oil: d.oil || null, gone: d.gone || null,
      created: d.created?.toMillis?.() ?? Date.now(), entries: entries || [], rem: terms || [], ready: !!entries && !!terms,
      people: d.memberIds.map((u) => ({ uid: u, name: d.members?.[u] || 'Osoba', owner: u === d.owner, me: u === uid }))
    })).sort((a, b) => a.created - b.created || a.id.localeCompare(b.id));
    handlers.data({ loaded, cars: all.filter((c) => !c.gone), trash: all.filter((c) => c.gone && c.people.some((p) => p.me && p.owner)) });
  }, 25);
}

const stamp = () => ({ mod: auth.currentUser.uid, at: fb.serverTimestamp() });
const track = (promise) => { promise.catch((e) => handlers.error(e)); };
function addLog(batch, carId, what) {
  const u = me();
  batch.set(fb.doc(sub(carId, 'log')), { uid: u.uid, name: u.name, what: what.slice(0, 160), at: fb.serverTimestamp() });
}

/** Zapisuje różnicę między starym a nowym stanem auta (wpisy, terminy, przebieg, interwał oleju). Działa też bez internetu. */
export function commit(old, now, what) {
  const batch = fb.writeBatch(db), uid = auth.currentUser.uid;
  const diff = (a, b, name, keys) => {
    const before = new Map(a.map((x) => [x.id, x]));
    for (const x of b) {
      const o = before.get(x.id); before.delete(x.id);
      if (!o || !same(o, x, keys)) batch.set(fb.doc(sub(now.id, name), x.id), { ...only(x, keys), by: o?.by || uid, ...stamp() });
    }
    for (const id of before.keys()) batch.delete(fb.doc(sub(now.id, name), id));
  };
  diff(old.entries, now.entries, 'entries', ENTRY);
  diff(old.rem, now.rem, 'terms', TERM);
  const patch = {};
  if (old.km !== now.km) patch.km = now.km;
  if (JSON.stringify(old.oil) !== JSON.stringify(now.oil)) patch.oil = now.oil;
  if (Object.keys(patch).length) batch.update(carRef(now.id), { ...patch, updated: fb.serverTimestamp() });
  addLog(batch, now.id, what);
  track(batch.commit());
}

/** Tworzy lub zmienia auto. photo: nowe zdjęcie (data URL) albo undefined, gdy bez zmian. */
export function saveCar(id, fields, photo) {
  const u = me(), isNew = !id;
  id ||= newId();
  if (isNew) track(fb.setDoc(carRef(id), { oil: null, gone: null, ...fields, owner: u.uid, memberIds: [u.uid], members: { [u.uid]: u.name }, created: fb.serverTimestamp(), updated: fb.serverTimestamp() }));
  const batch = fb.writeBatch(db);
  if (!isNew) batch.update(carRef(id), { ...fields, updated: fb.serverTimestamp() });
  if (photo) batch.set(photoRef(id), { data: photo, ...stamp() });
  addLog(batch, id, isNew ? 'dodane auto' : photo ? 'nowe zdjęcie auta' : 'zmiana danych auta');
  track(batch.commit());
  return id;
}
export const setGone = (id, date) => track(fb.updateDoc(carRef(id), { gone: date, updated: fb.serverTimestamp() }));
/** Numer VIN. Osobny zapis, żeby ewentualny problem z nim nie wstrzymał zmiany pozostałych danych auta. */
export const saveVin = (id, vin) => fb.updateDoc(carRef(id), { 'dane.vin': vin });
export const saveCard = (id, k) => fb.updateDoc(carRef(id), { 'dane.karta': cleanCard(k) });
/** Kolejność aut tej osoby. Zapis przy aucie, więc jest taka sama na wszystkich jej urządzeniach i nie zmienia kolejności u innych. */
export const setOrder = (ids) => { const batch = fb.writeBatch(db); ids.forEach((id, i) => batch.update(carRef(id), { ['dane.k_' + auth.currentUser.uid]: i })); return batch.commit(); };
export const leave = (id, uid = auth.currentUser.uid) => track(fb.updateDoc(carRef(id), { memberIds: fb.arrayRemove(uid), ['members.' + uid]: fb.deleteField(), ...(uid === auth.currentUser.uid ? {} : { kicked: fb.serverTimestamp() }), updated: fb.serverTimestamp() }));

/** Usuwa auto na zawsze razem ze wszystkimi wpisami. Wymaga internetu. */
export async function purge(id) {
  for (const name of ['entries', 'terms', 'media', 'log']) {
    const docs = (await online(fb.getDocsFromServer(sub(id, name)))).docs;
    for (let i = 0; i < docs.length; i += 300) {
      const batch = fb.writeBatch(db);
      docs.slice(i, i + 300).forEach((d) => batch.delete(d.ref));
      await online(batch.commit());
    }
  }
  await online(fb.deleteDoc(carRef(id)));
}
export async function history(id) {
  const s = await online(fb.getDocs(fb.query(sub(id, 'log'), fb.orderBy('at', 'desc'), fb.limit(12))), 6000);
  return s.docs.map((d) => { const x = d.data({ serverTimestamps: 'estimate' }); return { name: x.name, what: x.what, me: x.uid === auth.currentUser?.uid, at: x.at?.toDate?.() ?? new Date() }; });
}

/** Zaproszenie: jednorazowy kod ważny 7 dni. */
export async function invite(ids) {
  const code = random(10, ALPHABET);
  await online(fb.setDoc(fb.doc(db, 'invites', code), { cars: ids.slice(0, 20), by: auth.currentUser.uid, name: me().name, usedBy: null, created: fb.serverTimestamp(), exp: fb.Timestamp.fromMillis(Date.now() + 7 * 864e5) }));
  return code;
}
export async function join(code) {
  const u = me(), ref = fb.doc(db, 'invites', code), fail = (c) => { throw Object.assign(new Error(c), { code: c }); };
  const s = await online(fb.getDoc(ref));
  if (!s.exists()) fail('no-code');
  const d = s.data();
  if (d.by === u.uid) fail('own-code');
  if (d.exp.toMillis() < Date.now()) fail('old-code');
  if (d.usedBy && d.usedBy !== u.uid) fail('used-code');
  if (!d.usedBy) await online(fb.updateDoc(ref, { usedBy: u.uid }));
  const done = [];
  for (const id of d.cars) {
    if (live.has(id)) { done.push(id); continue; }
    try {
      await online(fb.updateDoc(carRef(id), { memberIds: fb.arrayUnion(u.uid), ['members.' + u.uid]: u.name, invite: code, updated: fb.serverTimestamp() }));
      done.push(id);
    } catch (e) { if (e.code === 'offline') throw e; /* auto usunięte w międzyczasie */ }
  }
  if (!done.length) fail('no-code');
  return { ids: done, from: d.name };
}

// ---------- konto ----------
export async function register(name, email, password) {
  const { user } = await fb.createUserWithEmailAndPassword(auth, email, password);
  await fb.updateProfile(user, { displayName: name });
}
export const login = (email, password) => fb.signInWithEmailAndPassword(auth, email, password);
export const resetPassword = (email) => { auth.languageCode = 'pl'; return fb.sendPasswordResetEmail(auth, email); };
export async function rename(name) {
  await online(fb.updateProfile(auth.currentUser, { displayName: name }));
  for (const [id, c] of live) if (c.data) track(fb.updateDoc(carRef(id), { ['members.' + auth.currentUser.uid]: name }));
}
/** Czy wszystko, co wpisano, dotarło już na serwer? */
export const synced = () => Promise.race([fb.waitForPendingWrites(db).then(() => true), sleep(2500).then(() => false)]);
export async function logout() {
  stopAll();
  await fb.signOut(auth);
  try { await fb.terminate(db); await fb.clearIndexedDbPersistence(db); } catch { /* inna karta nadal otwarta */ }
}
export async function deleteAccount(password) {
  const user = auth.currentUser;
  await online(fb.reauthenticateWithCredential(user, fb.EmailAuthProvider.credential(user.email, password)));
  for (const [id, c] of [...live]) {
    if (c.data.owner === user.uid) await purge(id);
    else await online(fb.updateDoc(carRef(id), { memberIds: fb.arrayRemove(user.uid), ['members.' + user.uid]: fb.deleteField() }));
  }
  await Promise.race([aiDelete().catch(() => {}), sleep(5000)]);
  stopAll();
  await online(fb.deleteUser(user));
  try { await fb.terminate(db); await fb.clearIndexedDbPersistence(db); } catch { /* inna karta nadal otwarta */ }
}

// ---------- sztuczna inteligencja: klucz, dostęp i wspólne liczniki ----------
const aiRef = (owner, ...path) => fb.doc(db, 'ai', owner, ...path), quiet = (p) => p.catch(() => {});
/** Własny klucz albo klucz osoby, która dała dostęp. Zawsze prosto z serwera, żeby odebrany dostęp przestał działać od razu. */
export async function aiLoad() {
  const uid = auth.currentUser.uid;
  try {
    const own = await fb.getDocFromServer(aiRef(uid)); if (own.exists()) return { own: true, owner: uid, data: own.data() };
    const s = await fb.getDocsFromServer(fb.query(fb.collection(db, 'ai'), fb.where('osoby', 'array-contains', uid), fb.limit(1))); return s.empty ? {} : { own: false, owner: s.docs[0].id, data: s.docs[0].data() };
  } catch (e) { return e.code === 'permission-denied' ? { denied: true } : { slow: true }; }
}
export const aiSave = (d) => fb.setDoc(aiRef(auth.currentUser.uid), { ...d, imie: me().name, updated: fb.serverTimestamp() });
export async function aiClear(names = ['wyniki']) { const uid = auth.currentUser.uid; for (const n of names) for (let s; (s = await fb.getDocsFromServer(fb.query(fb.collection(db, 'ai', uid, n), fb.limit(200)))).size;) { const b = fb.writeBatch(db); s.docs.forEach((d) => b.delete(d.ref)); await b.commit(); } }
export async function aiDelete() { await aiClear(['wyniki', 'dni']); await fb.deleteDoc(aiRef(auth.currentUser.uid)); }
export const aiDay = async (owner, day) => (await fb.getDocFromServer(aiRef(owner, 'dni', day))).data() || {};
export const aiCount = (owner, day, model, minute) => quiet(fb.setDoc(aiRef(owner, 'dni', day), { z: { [model]: { [minute]: fb.increment(1) } } }, { merge: true }));
export const aiError = (owner, day, x) => quiet(fb.setDoc(aiRef(owner, 'dni', day), { e: { [x.t + '-' + x.m.replace(/\W/g, '')]: x } }, { merge: true }));
export const aiSpent = (owner, day, model) => quiet(fb.setDoc(aiRef(owner, 'dni', day), { p: { [model]: true } }, { merge: true }));
export const aiResult = async (owner, id) => { const d = (await fb.getDocFromServer(aiRef(owner, 'wyniki', id))).data(); return d && { t: d.t, model: d.model, wynik: JSON.parse(d.wynik) }; };
export const aiDrop = (owner, id) => quiet(fb.deleteDoc(aiRef(owner, 'wyniki', id)));
export const aiKeep = (owner, r) => quiet(fb.setDoc(aiRef(owner, 'wyniki', r.id), { t: r.t, model: r.model, wynik: JSON.stringify(r.wynik) }));

/** Wczytuje auta z kopii jako nowe auta. Niczego nie nadpisuje. */
export function importCars(list) {
  for (const c of list) {
    const own = typeof c.pic === 'string', id = saveCar(null, { name: c.name, year: c.year, engine: c.engine, plate: c.plate, km: c.km, pic: own ? 'own' : c.pic, y: c.y }, own ? c.pic : undefined);
    if (c.vin) saveVin(id, c.vin).catch(() => {});
    if (Object.keys(c.karta || {}).length) saveCard(id, c.karta).catch(() => {});
    const map = new Map(c.entries.map((e) => [e.id, newId()]));
    const empty = { id, km: c.km, oil: null, entries: [], rem: [] };
    const terms = new Map(c.rem.map((r) => [r.id, newId()])), fix = (x) => { if (!x.dane) return x; const d = { ...x.dane }; if (d.fix) { d.fix = map.get(d.fix); if (!d.fix) delete d.fix; } if (d.plan) d.plan = { ...d.plan, id: newId(), src: undefined }; return { ...x, dane: JSON.parse(JSON.stringify(d)) }; };
    const entries = c.entries.map((e) => fix({ ...e, id: map.get(e.id), by: undefined }));
    for (let i = 0; i < entries.length; i += 200) commit(empty, { ...empty, entries: entries.slice(i, i + 200) }, 'wczytano kopię zapasową');
    commit(empty, { ...empty, oil: c.oil || null, rem: c.rem.map((r) => fix({ ...r, id: terms.get(r.id), ...(r.src ? { src: r.src.startsWith('w:') ? 'w:' + (map.get(r.src.slice(2)) || newId()) : map.get(r.src) } : {}) })) }, 'wczytano terminy z kopii');
  }
}
