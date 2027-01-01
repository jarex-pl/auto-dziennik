// Testy reguł bezpieczeństwa: kto co może odczytać i zmienić.
import { before, after, beforeEach, test } from 'node:test';
import { readFileSync } from 'node:fs';
import { initializeTestEnvironment, assertFails, assertSucceeds } from '@firebase/rules-unit-testing';
import { doc, collection, getDoc, getDocs, setDoc, updateDoc, deleteDoc, query, where, serverTimestamp, Timestamp, arrayUnion, arrayRemove, deleteField } from 'firebase/firestore';
let env, ola, marek, obcy, nikt;
const CAR = 'cars/AUTO', CODE = 'ABCDEFGHJK';
const car = (o = {}) => ({ name: 'Auto', year: 2020, engine: '', plate: '', km: 10, pic: 0, y: 50, oil: null, gone: null, owner: 'ola', memberIds: ['ola', 'marek'], members: { ola: 'Ola', marek: 'Marek' }, created: serverTimestamp(), updated: serverTimestamp(), ...o });
const entry = (u, o = {}) => ({ t: 'fuel', title: 'Tankowanie', date: '2026-01-01', km: 10, cost: 100, l: 32.4, until: null, next: null, note: '', by: u, mod: u, at: serverTimestamp(), ...o });
const invite = (o = {}) => ({ cars: ['AUTO'], by: 'ola', name: 'Ola', usedBy: null, created: serverTimestamp(), exp: Timestamp.fromMillis(Date.now() + 6e8), ...o });
const admin = (fn) => env.withSecurityRulesDisabled((c) => fn(c.firestore()));
const joinAs = (db, u) => updateDoc(doc(db, CAR), { memberIds: arrayUnion(u), ['members.' + u]: u, invite: CODE, updated: serverTimestamp() });
before(async () => {
  env = await initializeTestEnvironment({ projectId: 'demo-reguly', firestore: { host: '127.0.0.1', port: 8080, rules: readFileSync('firestore.rules', 'utf8') } });
  [ola, marek, obcy] = ['ola', 'marek', 'obcy'].map((u) => env.authenticatedContext(u).firestore()); nikt = env.unauthenticatedContext().firestore();
});
after(() => env.cleanup());
beforeEach(async () => { await env.clearFirestore(); await admin(async (db) => { await setDoc(doc(db, CAR), car()); await setDoc(doc(db, CAR, 'entries/E1'), entry('ola')); }); });

test('auto czytają tylko osoby z dostępem', async () => {
  await assertSucceeds(getDoc(doc(marek, CAR))); await assertFails(getDoc(doc(obcy, CAR))); await assertFails(getDoc(doc(nikt, CAR)));
  await assertSucceeds(getDocs(query(collection(marek, 'cars'), where('memberIds', 'array-contains', 'marek')))); await assertFails(getDocs(collection(marek, 'cars')));
  await assertFails(getDocs(query(collection(obcy, 'cars'), where('memberIds', 'array-contains', 'marek'))));
});
test('wpisy: odczyt i zapis tylko dla osób z dostępem', async () => {
  await assertSucceeds(getDocs(collection(marek, CAR, 'entries'))); await assertFails(getDocs(collection(obcy, CAR, 'entries'))); await assertFails(getDocs(collection(nikt, CAR, 'entries')));
  await assertSucceeds(setDoc(doc(marek, CAR, 'entries/E2'), entry('marek'))); await assertFails(setDoc(doc(obcy, CAR, 'entries/E3'), entry('obcy')));
  await assertSucceeds(setDoc(doc(marek, CAR, 'entries/E1'), entry('ola', { mod: 'marek', cost: 5 }))); await assertFails(deleteDoc(doc(obcy, CAR, 'entries/E1'))); await assertSucceeds(deleteDoc(doc(marek, CAR, 'entries/E1')));
});
test('nie można podszyć się pod kogoś ani wpisać błędnych danych', async () => {
  await assertFails(setDoc(doc(marek, CAR, 'entries/E2'), entry('ola'))); await assertFails(setDoc(doc(marek, CAR, 'entries/E1'), entry('marek')));
  for (const o of [{ cost: -1 }, { cost: 1.5 }, { t: 'x' }, { date: 'jutro' }, { title: '' }, { note: 'x'.repeat(1001) }, { inne: 1 }]) await assertFails(setDoc(doc(marek, CAR, 'entries/E2'), entry('marek', o)));
  await assertFails(setDoc(doc(marek, CAR, 'log/L'), { uid: 'ola', name: 'Ola', what: 'x', at: serverTimestamp() })); await assertSucceeds(setDoc(doc(marek, CAR, 'log/L'), { uid: 'marek', name: 'Marek', what: 'x', at: serverTimestamp() }));
  await assertFails(updateDoc(doc(marek, CAR, 'log/L'), { what: 'y' })); await assertFails(deleteDoc(doc(marek, CAR, 'log/L'))); await assertSucceeds(deleteDoc(doc(ola, CAR, 'log/L')));
});
test('nowe auto tylko na siebie', async () => {
  const mine = car({ owner: 'obcy', memberIds: ['obcy'], members: { obcy: 'X' } });
  await assertSucceeds(setDoc(doc(obcy, 'cars/N'), mine)); await assertFails(setDoc(doc(obcy, 'cars/M'), car())); await assertFails(setDoc(doc(nikt, 'cars/M'), mine));
});
test('osoba z dostępem nie zmienia listy osób, właściciela ani kosza', async () => {
  await assertSucceeds(updateDoc(doc(marek, CAR), { km: 20, updated: serverTimestamp() })); await assertSucceeds(updateDoc(doc(marek, CAR), { 'members.marek': 'Mareczek' }));
  await assertFails(updateDoc(doc(marek, CAR), { gone: '2027-01-01' })); await assertFails(updateDoc(doc(marek, CAR), { owner: 'marek' })); await assertFails(updateDoc(doc(marek, CAR), { memberIds: arrayUnion('obcy') }));
  await assertFails(updateDoc(doc(marek, CAR), { memberIds: arrayRemove('ola') })); await assertFails(updateDoc(doc(marek, CAR), { 'members.ola': 'Zła nazwa' })); await assertFails(deleteDoc(doc(marek, CAR)));
  await assertSucceeds(updateDoc(doc(ola, CAR), { gone: '2027-01-01', updated: serverTimestamp() })); await assertSucceeds(deleteDoc(doc(ola, CAR)));
});
test('dołączenie tylko ważnym, własnym kodem od właściciela', async () => {
  await assertFails(joinAs(obcy, 'obcy'));
  await assertSucceeds(setDoc(doc(ola, 'invites', CODE), invite())); await assertFails(joinAs(obcy, 'obcy'));
  await assertFails(getDocs(collection(obcy, 'invites'))); await assertSucceeds(getDoc(doc(obcy, 'invites', CODE)));
  await assertSucceeds(updateDoc(doc(obcy, 'invites', CODE), { usedBy: 'obcy' })); await assertFails(updateDoc(doc(marek, 'invites', CODE), { usedBy: 'marek' }));
  await assertSucceeds(joinAs(obcy, 'obcy')); await assertSucceeds(getDocs(collection(obcy, CAR, 'entries')));
});
test('kod od osoby, która nie jest właścicielem, i kod przeterminowany nie działają', async () => {
  await assertFails(setDoc(doc(marek, 'invites', 'BBBBBBBBBB'), invite())); await assertFails(setDoc(doc(ola, 'invites', 'BBBBBBBBBB'), invite({ exp: Timestamp.fromMillis(Date.now() + 9e9) })));
  await assertSucceeds(setDoc(doc(marek, 'invites', CODE), invite({ by: 'marek' }))); await assertSucceeds(updateDoc(doc(obcy, 'invites', CODE), { usedBy: 'obcy' })); await assertFails(joinAs(obcy, 'obcy'));
  await admin((db) => setDoc(doc(db, 'invites', CODE), invite({ usedBy: 'obcy', exp: Timestamp.fromMillis(Date.now() - 1000) }))); await assertFails(joinAs(obcy, 'obcy'));
});
test('po odebraniu dostępu stary kod nie wpuszcza z powrotem', async () => {
  await admin((db) => setDoc(doc(db, 'invites', CODE), invite({ usedBy: 'marek' })));
  await assertSucceeds(updateDoc(doc(ola, CAR), { memberIds: arrayRemove('marek'), 'members.marek': deleteField(), kicked: serverTimestamp(), updated: serverTimestamp() }));
  await assertFails(getDoc(doc(marek, CAR))); await assertFails(getDocs(collection(marek, CAR, 'entries'))); await assertFails(joinAs(marek, 'marek'));
});
test('można zrezygnować samemu', async () => {
  await assertFails(updateDoc(doc(ola, CAR), { memberIds: arrayRemove('ola'), 'members.ola': deleteField() }));
  await assertSucceeds(updateDoc(doc(marek, CAR), { memberIds: arrayRemove('marek'), 'members.marek': deleteField(), updated: serverTimestamp() })); await assertFails(getDoc(doc(marek, CAR)));
});
test('zdjęcie: tylko JPEG i tylko dla osób z dostępem', async () => {
  const p = (u, data) => ({ data, mod: u, at: serverTimestamp() }), jpg = 'data:image/jpeg;base64,AAAA';
  await assertSucceeds(setDoc(doc(marek, CAR, 'media/photo'), p('marek', jpg))); await assertFails(setDoc(doc(obcy, CAR, 'media/photo'), p('obcy', jpg)));
  await assertFails(setDoc(doc(marek, CAR, 'media/photo'), p('marek', 'data:text/html;base64,AAAA'))); await assertFails(setDoc(doc(marek, CAR, 'media/inne'), p('marek', jpg))); await assertFails(getDoc(doc(obcy, CAR, 'media/photo')));
});
test('terminy: wizyta z godziną i powiadomieniami', async () => {
  const t = (o = {}) => ({ t: 'wrench', title: 'Wizyta', date: '2027-01-01', time: '10:30', place: 'Warsztat', notify: [1440, 60], by: 'marek', mod: 'marek', at: serverTimestamp(), ...o });
  await assertSucceeds(setDoc(doc(marek, CAR, 'terms/T'), t())); await assertFails(setDoc(doc(obcy, CAR, 'terms/T'), t({ mod: 'obcy' })));
  for (const o of [{ time: '99:99' }, { place: 'x'.repeat(101) }, { notify: 'tak' }, { obce: 1 }, { dane: 'x' }]) await assertFails(setDoc(doc(marek, CAR, 'terms/T'), t(o)));
  await assertSucceeds(setDoc(doc(marek, CAR, 'terms/T'), t({ dane: { a: 1 } })));
});
test('klucz AI: tylko właściciel i osoby z dostępem, liczniki i pamięć tak samo', async () => {
  const d = (o = {}) => ({ klucz: 'K', osoby: ['marek'], ustawienia: {}, imie: 'Ola', updated: serverTimestamp(), ...o }), w = { t: 1, model: 'm', wynik: '{}' }, id = 'a'.repeat(40);
  await assertSucceeds(getDoc(doc(ola, 'ai/ola'))); await assertSucceeds(setDoc(doc(ola, 'ai/ola'), d())); await assertFails(setDoc(doc(marek, 'ai/ola'), d())); await assertFails(setDoc(doc(ola, 'ai/ola'), d({ obce: 1 })));
  await assertSucceeds(getDoc(doc(marek, 'ai/ola'))); await assertFails(getDoc(doc(obcy, 'ai/ola'))); await assertFails(getDoc(doc(nikt, 'ai/ola'))); await assertFails(getDocs(collection(marek, 'ai')));
  await assertSucceeds(getDocs(query(collection(marek, 'ai'), where('osoby', 'array-contains', 'marek')))); await assertFails(getDocs(query(collection(obcy, 'ai'), where('osoby', 'array-contains', 'marek'))));
  for (const [db, ok] of [[ola, 1], [marek, 1], [obcy, 0], [nikt, 0]]) for (const f of [() => setDoc(doc(db, 'ai/ola/dni/2026-12-28'), { z: {} }), () => getDoc(doc(db, 'ai/ola/dni/2026-12-28')), () => setDoc(doc(db, 'ai/ola/wyniki', id), w), () => getDoc(doc(db, 'ai/ola/wyniki', id))]) await (ok ? assertSucceeds : assertFails)(f());
  await assertFails(deleteDoc(doc(marek, 'ai/ola/wyniki', id))); await assertFails(setDoc(doc(marek, 'ai/ola/wyniki', id), { ...w, wynik: 'x'.repeat(12001) }));
  await assertSucceeds(setDoc(doc(ola, 'ai/ola'), d({ osoby: [] }))); await assertFails(getDoc(doc(marek, 'ai/ola'))); await assertFails(getDoc(doc(marek, 'ai/ola/wyniki', id))); await assertFails(setDoc(doc(marek, 'ai/ola/dni/2026-12-28'), { z: {} }));
});
test('kolejność aut: każdy zapisuje swoją', async () => { await assertSucceeds(updateDoc(doc(marek, CAR), { 'dane.k_marek': 1 })); await assertSucceeds(updateDoc(doc(marek, CAR), { 'dane.karta': { olej: '5W-30' } })); await assertFails(updateDoc(doc(obcy, CAR), { 'dane.karta': { olej: 'x' } })); await assertFails(updateDoc(doc(obcy, CAR), { 'dane.k_obcy': 1 })); });
test('reszta bazy jest zamknięta', async () => { await assertFails(setDoc(doc(ola, 'inne/x'), { a: 1 })); await assertFails(getDoc(doc(ola, 'inne/x'))); });
