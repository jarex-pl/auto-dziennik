// Test całej aplikacji w przeglądarce: dwa „telefony”, lokalny emulator Firebase.
import http from 'node:http';
import { readFileSync, existsSync, statSync, mkdirSync } from 'node:fs';
import { join, extname, normalize } from 'node:path';
import { createHash } from 'node:crypto';
import assert from 'node:assert/strict';
import { chromium, devices } from 'playwright';

const FULL = process.env.BEZ_BAZY !== '1'; // BEZ_BAZY=1: sam interfejs, gdy emulator Firestore jest niedostępny
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' };
const VER = JSON.parse(readFileSync('www/version.json', 'utf8')).version;
let nextVersion = false;
let served = [];
const content = (p) => {
  let body = readFileSync(join('www', p));
  if (p === '/index.html') body = body.toString().replace("connect-src 'self'", "connect-src 'self' http://127.0.0.1:9099 http://127.0.0.1:8080");
  if (nextVersion && /(sw|js\/version)\.js$|version\.json$/.test(p)) body = body.toString().replaceAll(VER, '9.9.9');
  // Odciski w sw.js muszą pasować do plików zmienionych na potrzeby testu.
  if (p === '/sw.js') for (const [k, f] of [['./', '/index.html'], ['js/version.js', '/js/version.js']]) body = body.toString().replace(new RegExp('"' + k.replaceAll('.', '\\.') + '": "[^"]+"'), () => `"${k}": "sha256-${createHash('sha256').update(content(f)).digest('base64')}"`);
  return body;
};
http.createServer((q, s) => {
  let p = normalize(decodeURIComponent(new URL(q.url, 'http://x').pathname)); if (p.endsWith('/')) p += 'index.html';
  const f = join('www', p);
  if (!existsSync(f) || !statSync(f).isFile()) { s.writeHead(404).end(); return; }
  const body = content(p); served.push(p);
  s.writeHead(200, { 'content-type': TYPES[extname(p)] || 'application/octet-stream', 'cache-control': 'max-age=600' }).end(body);
}).listen(5000, '127.0.0.1');

mkdirSync('tests/zrzuty', { recursive: true });
const browser = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});
const URL0 = 'http://127.0.0.1:5000/', problems = [], WAIT = FULL ? 12000 : 25000;
let passed = 0; const failed = [], STOP = true;
const step = async (name, fn) => { if (STOP && failed.length > 2) return; const t = Date.now(); try { await fn(); passed++; console.log('OK   ' + name + ' (' + (Date.now() - t) + ' ms)'); } catch (e) { failed.push(name); const line = /app\.test\.mjs:\d+:\d+/.exec((e.stack || '').split('\n').filter((l) => !/at Object\.(see|gone|tap|closed)/.test(l)).join('\n'))?.[0]; const seen = await Promise.all(phones.map(async (x) => x.name + ' widzi: ' + (await x.p.evaluate(() => (document.querySelector('#head').innerText + ' / ' + document.querySelector('#main').innerText + ' / OKNO: ' + document.querySelector('#dialog').innerText + ' / ' + document.querySelector('#toast').innerText).replace(/\s+/g, ' ').slice(0, 500)).catch((x) => String(x.message).slice(0, 100))))); console.log('::error::BŁĄD ' + name + ' [' + line + ']: ' + String(e.message).split('\n').slice(0, 4).join(' | ') + ' ## ' + seen.join(' ## ') + ' ## ' + [...new Set(problems)].slice(-4).join(' || '));  for (const x of phones) await x.ctx.setOffline(false); for (const x of phones) { await x.shot('blad-' + failed.length + '-' + x.name); if (await x.p.evaluate(() => document.querySelector('#dialog').open).catch(() => false)) await x.p.evaluate(() => document.querySelector('#dialog').close()); } } };
const phones = [];
async function phone(name, url = URL0, droid = 0) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, locale: 'pl-PL', timezoneId: 'Europe/Warsaw', hasTouch: true, reducedMotion: 'reduce', acceptDownloads: true, ...(droid ? { userAgent: 'Mozilla/5.0 (Linux; Android 15) Chrome/140.0 Mobile AutoDziennikAndroid/' + droid } : {}) });
  if (droid) await ctx.addInitScript(() => { window.wyslane = []; window.AutoDziennikAndroid = { onmessage: null, postMessage(t) { const m = JSON.parse(t); window.wyslane.push(m); setTimeout(() => this.onmessage({ data: JSON.stringify({ id: m.id, ok: true }) }), 5); } }; });
  const p = await ctx.newPage(); p.setDefaultTimeout(WAIT);
  p.on('pageerror', (e) => problems.push(name + ': ' + e.message));
  p.on('console', (m) => { if (m.type() === 'error' && !/ERR_|Failed to load resource|Could not reach|WebChannel/.test(m.text())) problems.push(name + ' konsola: ' + m.text().slice(0, 300)); });
  await p.goto(url);
  const x = {
    name, ctx, p,
    tap: async (a) => { const open = await p.evaluate(() => document.querySelector('#dialog').open); await p.locator((open ? '#dialog ' : '') + `button[data-a="${a}"]:visible`).first().click(); },
    tapLike: async (a) => { const open = await p.evaluate(() => document.querySelector('#dialog').open); await p.locator((open ? '#dialog ' : '') + `button[data-a^="${a}"]:visible`).first().click(); },
    // opcje auta w Garażu: karta o danej nazwie (lub pierwsza) → działanie
    car: async (what, name) => { await p.locator('#main .carcard', name ? { hasText: name } : {}).first().locator('button[data-a^="carmenu:"]').click(); await p.locator(`#dialog button[data-a^="${what}:"]`).click(); },
    open: (name) => p.locator('#main .carcard', { hasText: name }).first().locator('.cc-main').click(),
    set: (n, v) => p.fill(`#dialog [name="${n}"]`, v),
    ok: () => p.click('#dialog button[type=submit]'),
    see: (t, s = '#main') => p.waitForFunction(([t, s]) => document.querySelector(s)?.innerText.replaceAll('\u00a0', ' ').includes(t), [t, s]),
    gone: (t, s = '#main') => p.waitForFunction(([t, s]) => !document.querySelector(s)?.innerText.replaceAll('\u00a0', ' ').includes(t), [t, s]),
    text: async (s = '#main') => (await p.innerText(s)).replaceAll('\u00a0', ' '),
    closed: () => p.waitForFunction(() => !document.querySelector('#dialog').open),
    shot: (n) => p.screenshot({ path: 'tests/zrzuty/' + n + '.png' }).catch(() => {})
  };
  phones.push(x); return x;
}
const stamp = Date.now(), mailA = `ola${stamp}@example.com`, mailB = `marek${stamp}@example.com`, PASS = 'test-haslo-123';
const plus = (n) => new Date(Date.now() + n * 864e5).toLocaleDateString('sv-SE', { timeZone: 'Europe/Warsaw' });
const CZESC = { nazwa: 'Kontrolka ciśnienia oleju', co_to: 'Ostrzega o zbyt niskim ciśnieniu <b>oleju</b>.', pilnosc: 'stop', jazda: 'Nie jedź dalej.', przyczyny: ['Niski poziom oleju: ubytek', { nazwa: 'Czujnik', opis: 'uszkodzony' }], co_zrobic: ['Wyłącz silnik'], dla_tego_modelu: 'W tym silniku sprawdź czujnik.', pewnosc: 'wysoka', lepsze_zdjecie: '' };
const DOKUMENT = { czytelnosc: 'dobra', rodzaj: 'fuel', tytul: 'Tankowanie Pb95', data: plus(-2), kwota: 254.3, przebieg: 1500, litry: 41.25, wazne_do: '', opis: 'Stacja testowa', brakuje: [], pewnosc: 'wysoka' };
const LITE = 'gemini-3.5-flash-lite', LITE1 = 'gemini-3.1-flash-lite', LITE2 = 'gemini-2.5-flash-lite', F6 = 'gemini-3.6-flash', F8 = 'gemini-3.8-flash', KEY = 'TEST-klucz-1234567890-abcdef';
/** Udawany Google: reply(model, ile razy pytany, treść) zwraca obiekt odpowiedzi, kod błędu albo [kod, treść błędu]. */
const ai = { asked: [], reply: null, now: 0, top: 0, connect: (ctx) => ctx.route('https://generativelanguage.googleapis.com/**', async (r) => {
  const q = r.request(), headers = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' }, out = (status, body, contentType = 'application/json') => r.fulfill({ status, headers, contentType, body: typeof body === 'string' ? body : JSON.stringify(body) }).catch(() => {});
  if (q.method() === 'OPTIONS') return out(204, '');
  if (q.headers()['x-goog-api-key'] !== KEY) return out(400, { error: { message: 'API key not valid. Please pass a valid API key.' } });
  const model = /models\/([^:?]+)/.exec(q.url())[1]; if (q.method() === 'GET') return model === LITE2 ? out(404, { error: { message: 'not found' } }) : out(200, {});
  const body = q.postDataJSON(); ai.asked.push({ model, body }); ai.top = Math.max(ai.top, ++ai.now); const o = await ai.reply(model, ai.asked.filter((x) => x.model === model).length, body); ai.now--;
  if (o === 'cisza') return; if (typeof o === 'number') return out(o, { error: { code: o, message: 'Błąd próbny' } }); if (Array.isArray(o)) return out(o[0], { error: { code: o[0], message: o[1], details: o[2] || [] } });
  const t = '```json\n' + JSON.stringify(o) + '\n```', part = (text, thought) => 'data: ' + JSON.stringify({ candidates: [{ content: { parts: [{ text, ...(thought ? { thought } : {}) }] } }] }) + '\r\n\r\n'; return out(200, part('myśli {', true) + part(t.slice(0, 50)) + part(t.slice(50)), 'text/event-stream');
}) };
const DAY429 = [429, 'Quota exceeded', [{ violations: [{ quotaId: 'GenerateRequestsPerDayPerProjectPerModel-FreeTier' }] }]], MIN429 = [429, 'Quota exceeded', [{ violations: [{ quotaId: 'GenerateRequestsPerMinutePerProjectPerModel-FreeTier' }] }, { retryDelay: '0.3s' }]];
const a = await phone('Ola'); let b, code;
async function signUp(x, name, mail) { await x.tap('newbase'); await x.set('name', name); await x.set('email', mail); await x.set('password', PASS); await x.ok(); }

await step('ekran startowy i nowe konto', async () => {
  await a.see('Historia, koszty i terminy'); await a.shot('start');
  await signUp(a, 'Ola', mailA); await a.see('Twój garaż jest pusty');
});
await step('dodanie auta', async () => {
  await a.tap('editcar'); await a.set('name', 'Toyota Test'); await a.set('year', '2020'); await a.set('engine', '1.5'); await a.set('km', '50000'); await a.set('plate', 'qa 777xy'); await a.ok();
  await a.see('Toyota Test', '.hero'); await a.p.waitForSelector('.hero img.plate[alt="QA 777XY"]'); await a.see('50 000');
  await a.see('Dodaj numer', '.vinbar'); await a.p.click('.vinbar'); await a.p.waitForFunction(() => document.activeElement?.name === 'vin'); await a.set('vin', 'JTDKB20U1234567'); await a.ok(); await a.see('powinien mieć 17 znaków', '#dialog'); await a.set('vin', 'JTDKO20U123456789'); await a.ok(); await a.see('nie zawiera liter', '#dialog');
  await a.set('vin', 'jtdkb20u-123 456789'); await a.ok(); await a.see('JTDKB20U123456789', '.vinbar'); await a.ctx.grantPermissions(['clipboard-read', 'clipboard-write']); await a.tap('vin'); await a.see('Skopiowano numer VIN', '#toast'); assert.equal(await a.p.evaluate(() => navigator.clipboard.readText()), 'JTDKB20U123456789'); await a.shot('vin');
});
await step('wpisy: paliwo, olej z interwałem, polisa', async () => {
  await a.tap('entryask'); await a.tap('type:fuel'); await a.set('cost', '250,50'); await a.set('l', '40'); await a.set('km', '50100'); await a.ok(); await a.see('250,50 zł');
  await a.tap('entryask'); await a.set('km', '50200'); await a.set('cost', '400'); assert.equal(await a.p.inputValue('#dialog [name=oilM]'), '12'); await a.ok(); await a.see('400 zł');
  await a.tap('entryask'); await a.tap('type:shield'); await a.set('km', '50200'); await a.set('cost', '1200'); await a.ok(); await a.see('1 200 zł');
  await a.tap('remall'); await a.see('lub 60 200 km'); await a.see('Ubezpieczenie OC'); assert.equal((await a.text()).split('Wymiana oleju').length, 2);
});
await step('wizyta z godziną, powiadomienie i wpis z terminu', async () => {
  await a.tap('remall'); await a.tap('remindask'); await a.p.waitForSelector('#dialog img.plate'); await a.set('place', 'Warsztat Testowy, Lublin'); await a.set('time', '08:15');
  assert.equal(await a.p.locator('#notifyChips .sel').count(), 2); await a.p.locator('#notifyChips button', { hasText: '2 godziny' }).click(); await a.shot('wizyta'); await a.ok(); await a.see('08:15'); await a.see('Warsztat Testowy'); await a.see('Jutro');
  await a.p.reload(); await a.tap('remall'); await a.p.locator('#main .item', { hasText: 'Wizyta u mechanika' }).click(); await a.see('Odłóż', '#dialog'); await a.shot('termin'); await a.tapLike('termedit:'); assert.equal(await a.p.locator('#notifyChips .sel').count(), 3);
  const [d] = await Promise.all([a.p.waitForEvent('download'), a.tapLike('ics:').then(() => a.p.locator('[data-a=savefile]').click({ timeout: 3000 }).catch(() => {}))]); const ics = readFileSync(await d.path(), 'utf8'); assert.match(ics, /TRIGGER:-PT120M/); assert.match(ics, /LOCATION:Warsztat Testowy\\, Lublin/); await a.p.evaluate(() => document.querySelector('#dialog').close());
  await a.p.locator('#main .item', { hasText: 'Wizyta u mechanika' }).click(); await a.tapLike('termdone:'); assert.equal(await a.p.inputValue('#dialog [name=title]'), 'Wizyta u mechanika'); await a.set('cost', '10'); await a.ok(); await a.see('Wizyta u mechanika'); await a.tap('remall'); await a.gone('Wizyta u mechanika');
  await a.tap('remindask'); await a.p.selectOption('#dialog [name=kind]', { label: 'Ubezpieczenie AC' }); assert.ok(await a.p.locator('#dialog [name=time]').count() === 0); await a.ok(); await a.see('Ubezpieczenie AC');
});
await step('własne zdjęcie auta', async () => {
  await a.tap('page:home'); await a.tap('photo'); await a.p.setInputFiles('#upload', 'www/garaz.png'); await a.p.waitForSelector('#crop:not([hidden])'); await a.ok();
  await a.p.waitForSelector('.hero .own .main'); assert.match(await a.p.getAttribute('.hero .own .main', 'style'), /--z:1;/); assert.match(await a.p.getAttribute('.hero .own .main', 'src'), /^blob:/); await a.shot('pulpit');
});
await step('kadr zdjęcia: przesuwanie i przybliżenie, stała ramka', async () => {
  const h1 = (await a.p.locator('.view').boundingBox()).height; await a.tap('photo'); await a.p.locator('#crop input').fill('1.8'); const b = await a.p.locator('.sample').boundingBox();
  await a.p.mouse.move(b.x + 200, b.y + 70); await a.p.mouse.down(); await a.p.mouse.move(b.x + 120, b.y + 50, { steps: 5 }); await a.p.mouse.up(); const st = await a.p.getAttribute('.sample .main', 'style'); assert.match(st, /--z:1\.8;/); assert.doesNotMatch(st, /--x:50;--y:50/); await a.ok();
  await a.p.waitForFunction((s) => document.querySelector('.hero .own .main')?.getAttribute('style') === s, st); assert.equal((await a.p.locator('.view').boundingBox()).height, h1);
  await a.tap('photo'); await a.tap('fit:whole'); await a.tap('zoom:-1'); const box = await a.p.locator('.sample').boundingBox(), img = await a.p.locator('.sample .main').boundingBox(); assert.ok(img.width < box.width && img.height <= box.height, JSON.stringify([img, box])); assert.equal(await a.p.locator('.sample .fill').count(), 1); await a.shot('kadr');
  const bar = await a.p.locator('#dialog .savebar').boundingBox(); assert.ok(bar.y + bar.height <= 845, 'przycisk zapisu widoczny'); await a.ok(); await a.p.waitForSelector('.hero .own .fill', { state: 'attached' });
});
await step('wpis bez przebiegu, dzwonek i plan na przyszłość', async () => {
  await a.tap('entryask'); await a.tap('type:warn'); await a.set('title', 'Żarówka'); await a.set('cost', '20'); await a.p.click('.bellbtn'); await a.p.click('#dialog2 [data-d]:nth-child(3)'); await a.p.click('#dialog2 [type=submit]'); await a.see('Przypomnimy ', '.bellbtn'); await a.see(', 09:00', '.bellbtn'); await a.ok(); await a.see('Żarówka');
  assert.ok(!/Żarówka\s+\d+ \S+ \d{4}\s*·\s*\d/.test(await a.text())); await a.tap('page:home'); await a.see('50 200'); await a.tap('remall'); await a.see('Żarówka');
  await a.tap('page:book'); await a.p.locator('#main .item', { hasText: 'Żarówka' }).click(); await a.tapLike('editentry:'); await a.p.click('.bellbtn'); await a.p.click('#dialog2 [data-r]'); await a.see('Ustaw przypomnienie', '.bellbtn'); await a.ok(); await a.tap('remall'); await a.gone('Żarówka');
  await a.tap('page:home'); await a.tap('entryask'); await a.set('title', 'Klocki hamulcowe'); await a.set('date', plus(5)); await a.see('To plan na przyszłość', '#dialog'); await a.shot('plan'); await a.ok(); await a.see('Klocki hamulcowe'); await a.see('Za 5 dni');
  await a.p.locator('#main .item', { hasText: 'Klocki' }).click(); await a.tapLike('cancel:'); await a.see('Tylko przypomnienie', '#dialog'); await a.tapLike('dropterm:'); await a.gone('Klocki');
});
await step('przypomnienie liczy się od terminu we wpisie', async () => {
  const day = (iso) => a.p.evaluate((x) => new Date(x + 'T12:00:00').toLocaleDateString('pl-PL', { day: 'numeric', month: 'short', year: 'numeric' }), iso), boxes = () => a.p.locator('#dialog2 .aheads input').evaluateAll((l) => l.filter((i) => i.checked).map((i) => +i.value)), until = plus(100);
  await a.tap('page:home'); await a.tap('entryask'); await a.tap('type:shield'); await a.set('title', 'Polisa próbna'); await a.set('cost', '1'); await a.set('until', until); await a.see('Przypomnimy 7 dni i 1 dzień wcześniej', '.bellbtn');
  await a.p.click('.bellbtn'); await a.see('Ile wcześniej przypomnieć?', '#dialog2'); await a.see('Polisa próbna', '#dialog2'); assert.equal(await a.p.locator('#dialog2 input[type=date], #dialog2 [data-d]').count(), 0); assert.deepEqual(await boxes(), [10080, 1440]); await a.see(await day(plus(93)), '#dialog2'); await a.see(await day(plus(70)), '#dialog2'); await a.shot('przypomnienie');
  await a.p.locator('#dialog2 .check', { hasText: '30 dni' }).click(); await a.p.locator('#dialog2 .check', { hasText: '1 dzień' }).click(); await a.p.click('#dialog2 [type=submit]'); await a.see('30 dni i 7 dni wcześniej', '.bellbtn'); await a.ok(); await a.see('Polisa próbna');
  await a.tap('remall'); await a.see('Polisa próbna'); assert.equal((await a.text()).split('Polisa próbna').length, 2, 'jeden termin, bez osobnego przypomnienia'); await a.p.locator('#main .item', { hasText: 'Polisa próbna' }).click(); await a.tapLike('termedit:'); assert.deepEqual(await a.p.locator('#notifyChips .sel').allInnerTexts(), ['7 dni', '30 dni']); await a.tap('close');
  await a.tap('page:book'); await a.p.locator('#main .item', { hasText: 'Polisa próbna' }).click(); await a.see('30 dni i 7 dni wcześniej', '.bellbtn'); await a.tapLike('delete:'); await a.tapLike('confirm:'); await a.gone('Polisa próbna');
});
await step('naprawa: plan, wykonanie, cofnięcie, problem i nowy termin', async () => {
  const long = 'Wymiana pompy wody razem z paskiem, warsztat na Ogrodowej, zabrać kluczyk zapasowy i dowód rejestracyjny. '.repeat(3).trim(), item = (t) => a.p.locator('#main .item', { hasText: t }).first(), day = plus(12);
  await a.tap('page:home'); await a.tap('entryask'); await a.tap('type:warn'); await a.set('title', 'Pompa wody'); await a.set('note', long); await a.set('date', day); await a.set('cost', '850'); assert.equal(await a.p.locator('#stateBox').isVisible(), false); await a.ok(); await a.see('Pompa wody');
  await item('Pompa wody').click(); await a.see(long, '#dialog'); await a.see('850 zł', '#dialog'); await a.tapLike('termdone:'); assert.equal(await a.p.inputValue('#dialog [name=note]'), long); assert.equal(await a.p.inputValue('#dialog [name=cost]'), '850'); assert.equal(await a.p.innerText('#stateBox .sel'), 'Naprawione'); await a.shot('wykonane'); await a.set('cost', '900'); await a.ok(); await a.see('Naprawione');
  await a.tap('remall'); await a.gone('Pompa wody'); await a.tap('page:book'); await item('Pompa wody').click(); await a.shot('naprawa'); await a.tapLike('undo:'); await a.tapLike('undook:'); await a.see('Pompa wody'); await a.see('Za 12 dni'); await a.tap('page:book'); await a.gone('Pompa wody');
  await a.tap('remall'); await item('Pompa wody').click(); await a.see(long, '#dialog'); await a.see('900 zł', '#dialog'); await a.tapLike('termdone:'); await a.p.click('#stateBox [data-s=problem]'); await a.ok(); await a.see('Napisz krótko', '#dialog'); await a.set('prob', 'Nadal cieknie'); await a.ok(); await a.see('Problem');
  await a.tap('page:home'); await a.see('Nadal cieknie', '.problems'); await a.shot('problem'); await a.tap('page:car'); await a.see('Problem', '.carcard'); await a.tap('page:home'); await a.tapLike('refix:'); await a.see('Nowy termin', '#dialogTitle'); await a.set('date', plus(3)); await a.ok(); await a.tap('page:home'); await a.see('Nowy termin:', '.problems');
  await a.p.reload(); await a.see('Nowy termin:', '.problems'); await a.p.locator('.problems button[data-a^="remind:"]').click(); await a.tapLike('termdone:'); await a.set('cost', '100'); await a.ok(); await a.tap('page:home'); await a.p.waitForFunction(() => !document.querySelector('.problems')); await a.tap('page:book'); assert.equal(await a.p.locator('#main .item', { hasText: 'Pompa wody' }).locator('.state.ok').count(), 2);
  await a.p.locator('#main .item', { hasText: 'Pompa wody' }).filter({ has: a.p.locator('.sum', { hasText: /^100\s/ }) }).click(); await a.tapLike('undo:'); await a.tapLike('undook:'); await a.tap('page:home'); await a.see('Nadal cieknie', '.problems'); await a.tapLike('fixed:'); await a.p.waitForFunction(() => !document.querySelector('.problems')); await a.tap('remall'); await item('Pompa wody').click(); await a.tapLike('cancel:'); await a.tapLike('dropterm:'); await a.gone('Pompa wody');
  await a.tap('page:book'); await item('Pompa wody').click(); await a.see('Wcześniej: Nadal cieknie', '#dialog'); await a.tapLike('editentry:'); await a.tapLike('delete:'); await a.tapLike('confirm:'); await a.gone('Pompa wody');
});
await step('długa nazwa i opis widoczne w całości', async () => {
  const whole = (n) => a.p.$eval(`#dialog [name="${n}"]`, (t) => [t.scrollHeight <= t.clientHeight + 1, t.offsetHeight]), name = 'Naprawa wentylatorów chłodnicy i czujnika temperatury';
  await a.tap('page:home'); await a.tap('entryask'); const one = (await whole('title'))[1]; await a.p.fill('#dialog [name=title]', ''); await a.p.locator('#dialog [name=title]').pressSequentially(name); await a.p.keyboard.press('Enter'); await a.see('Dodaj wpis', '#dialogTitle'); assert.equal(await a.p.inputValue('#dialog [name=title]'), name);
  const t = await whole('title'); assert.ok(t[0] && t[1] > one, 'nazwa w dwóch wierszach'); const before = (await whole('note'))[1]; await a.p.click('#dialog [name=note]'); assert.ok((await whole('note'))[1] > before, 'opis rośnie po stuknięciu');
  await a.set('note', 'Wentylatory pracują cały czas nawet po wyłączeniu stacyjki. '.repeat(10)); assert.ok((await whole('note'))[0], 'cały opis widoczny'); await a.shot('dlugi-opis'); await a.tap('close');
});
await step('karta auta: zapis, kopiowanie, edycja', async () => {
  await a.tap('page:home'); await a.tap('card'); await a.set('olej', '0W-20, 3,6 l'); await a.set('opony0', '205/55 R16'); await a.set('przod0', '2,3'); await a.set('tyl0', '2,1'); await a.set('tel', 'abc'); assert.equal(await a.p.$eval('#dialog [name=tel]', (i) => i.validity.patternMismatch), true); await a.set('tel', '+48 (22) 123-45-67'); assert.equal(await a.p.$eval('#dialog [name=tel]', (i) => i.validity.valid), true); await a.set('tel', '22 123 45 67'); await a.shot('karta-formularz'); await a.ok(); await a.see('Zapisano kartę auta', '#toast'); await a.gone('Olej, filtry, opony, polisa');
  await a.p.reload(); await a.see('Karta auta'); await a.tap('card'); await a.see('przód 2,3 · tył 2,1', '#dialog'); assert.equal(await a.p.getAttribute('#dialog a[href^="tel:"]', 'href'), 'tel:221234567'); await a.shot('karta');
  await a.tap('cardcopy:olej'); await a.see('Skopiowano', '#toast'); assert.equal(await a.p.evaluate(() => navigator.clipboard.readText()), '0W-20, 3,6 l');
  await a.tap('cardedit'); await a.set('opony0', ''); await a.set('polisa', 'PZU <1>'); await a.ok(); await a.closed(); await a.p.waitForTimeout(500); await a.tap('card'); await a.see('PZU <1>', '#dialog'); await a.see('przód 2,3 · tył 2,1 bar', '#dialog');
  await a.tap('cardedit'); await a.set('olejn', 'MOTUL 8100'); await a.set('olejO', '90915-YZZN2'); await a.set('kabinaZ', 'MANN CUK 1919'); await a.set('opony0', '205/55 R16'); await a.p.locator('.tyres [data-season=letnie]').click(); await a.p.click('#moreTyres'); assert.equal(await a.p.innerText('.tyres:last-child .sel'), 'Zimowe'); await a.set('opony1', '195/65 R15'); await a.set('przod1', '2,4'); await a.p.click('#moreTyres'); await a.p.locator('.tyres:last-child [data-drop]').click(); await a.shot('karta-komplety'); await a.ok(); await a.closed(); await a.p.waitForTimeout(500);
  await a.p.reload(); await a.see('Karta auta'); await a.tap('card'); for (const t of ['MOTUL 8100\n0W-20, 3,6 l', 'Filtr oleju · oryginał', '90915-YZZN2', 'Filtr kabinowy · zamiennik', 'Opony letnie', '205/55 R16', 'Opony zimowe', 'przód 2,4 bar']) await a.see(t, '#dialog'); await a.tap('cardcopy:olej'); await a.p.waitForFunction(async () => (await navigator.clipboard.readText()) === 'MOTUL 8100, 0W-20, 3,6 l'); await a.tap('cardcopy:kabinaZ'); await a.p.waitForFunction(async () => (await navigator.clipboard.readText()) === 'MANN CUK 1919');
  await a.p.evaluate(async () => { const { cleanCard } = await import('/js/store.js'); const o = cleanCard({ opony: '225/45 R17', przod: '2,5' }); if (o.kola[0].rozmiar !== '225/45 R17' || o.kola[0].przod !== '2,5' || Object.keys(cleanCard({})).length) throw Error('stara karta'); }); await a.tap('close');
  await a.tap('page:car'); await a.car('card'); await a.see('0W-20', '#dialog'); await a.tap('close');
});
await step('klawisz cofania w przeglądarce: okno, strona główna, dopiero potem wyjście', async () => {
  for (const old of [false, true]) {
    const ctx = await browser.newContext({ ...devices['Galaxy S9+'], locale: 'pl-PL' }), p = await ctx.newPage(); if (old) await ctx.addInitScript(() => { delete window.CloseWatcher; });
    const back = () => (old ? p.goBack() : p.keyboard.press('Escape')), at = (h) => p.waitForFunction((h) => document.querySelector(h) && !document.querySelector('#dialog').open, h), tap = (x) => p.locator(`button[data-a="${x}"]:visible`).first().click();
    await p.goto(URL0); await tap('newbase'); for (const [n, v] of [['name', 'Cofanie'], ['email', `cofanie${old}${stamp}@example.com`], ['password', PASS]]) await p.fill(`#dialog [name="${n}"]`, v); await p.click('#dialog [type=submit]'); await p.waitForSelector('#main button[data-a=editcar]'); await at('#main');
    await tap('editcar'); await p.fill('#dialog [name=name]', 'Auto'); await p.click('#dialog [type=submit]'); await at('#main .hero');
    assert.equal(await p.evaluate(() => 'CloseWatcher' in window), !old); assert.ok(await p.evaluate(() => matchMedia('(pointer:coarse)').matches)); const len = () => p.evaluate(() => window.history.length), n = await len();
    await tap('page:book'); await at('#query'); await tap('account'); await p.waitForSelector('#dialog[open]'); await back(); await at('#query'); await back(); await at('#main .hero'); if (!old) assert.equal(await len(), n);
    await tap('page:cost'); await p.reload(); await at('#main .hero'); await tap('page:book'); await at('#query'); await back(); await at('#main .hero'); assert.ok(p.url().startsWith(URL0)); await ctx.close();
  }
});
await step('dane zostają po zamknięciu i otwarciu', async () => { await a.tap('page:cost'); await a.p.reload(); await a.see('Toyota Test', '.hero'); await a.tap('page:book'); await a.see('1 200 zł'); });
await step('praca bez internetu', async () => {
  await a.p.waitForFunction(async () => (await navigator.serviceWorker.getRegistration())?.active && (await caches.keys()).length > 0);
  await a.p.reload(); await a.see('Toyota Test'); await a.ctx.setOffline(true); await a.p.reload(); await a.see('Toyota Test');
  await a.tap('entryask'); await a.tap('type:wash'); await a.set('cost', '35'); await a.ok(); await a.see('Mycie auta');
  await a.see('Offline', '#head');
  await a.p.reload(); await a.tap('page:book'); await a.see('Mycie auta'); await a.ctx.setOffline(false);
});
await step('raport PDF', async () => {
  await a.p.reload(); await a.see('Toyota Test'); await a.tap('page:cost'); await a.tap('report'); const [d] = await Promise.all([a.p.waitForEvent('download'), a.ok().then(() => a.p.locator('[data-a=savefile]').click({ timeout: 4000 }).catch(() => {}))]);
  const f = readFileSync(await d.path()); assert.equal(f.subarray(0, 5).toString(), '%PDF-'); assert.ok(f.length > 40000); await a.p.evaluate(() => document.querySelector('#dialog').close());
});
let copyFile;
await step('kopia zapasowa: zapis, złe hasło, wczytanie', async () => {
  await a.tap('account'); await a.shot('konto'); await a.tap('close'); await a.tap('page:book'); await a.p.locator('#main .item', { hasText: 'Żarówka' }).click(); await a.tapLike('wrong:'); await a.set('prob', 'Miga w kopii'); await a.ok(); await a.see('Miga w kopii'); await a.tap('account'); await a.tap('backup'); await a.tap('backupsave'); await a.set('p1', 'kopia-haslo'); await a.set('p2', 'kopia-haslo');
  const [d] = await Promise.all([a.p.waitForEvent('download'), a.ok().then(() => a.p.locator('[data-a=savefile]').click({ timeout: 6000 }).catch(() => {}))]);
  copyFile = 'tests/zrzuty/kopia.json'; await d.saveAs(copyFile); assert.ok(!readFileSync(copyFile, 'utf8').includes('Toyota')); await a.p.evaluate(() => document.querySelector('#dialog').close());
  await a.tap('account'); await a.tap('backup'); await a.tap('backupload'); await a.p.setInputFiles('#dialog [name=file]', copyFile); await a.set('p1', 'zle-haslo-1'); await a.ok(); await a.see('Złe hasło', '#error');
  await a.set('p1', 'kopia-haslo'); await a.ok(); await a.see('masz już to auto', '#dialog'); await a.p.check('#dialog [name=c0]'); await a.ok(); await a.closed();
  await a.p.waitForFunction(() => document.querySelectorAll('#main .carcard').length === 2);
  await a.p.locator('#main .cc-main').nth(1).click(); await a.see('Toyota Test', '.hero'); await a.p.evaluate(() => { window.drugie = document.querySelector('.dotbar .on').dataset.a; }); await a.tap('remall'); await a.see('lub 60 200 km'); await a.tap('page:book'); await a.see('Mycie auta');
  await a.tap('page:home'); await a.p.click('.hero .platebtn'); await a.set('name', 'Auto z kopii'); await a.ok(); await a.see('Auto z kopii'); await a.see('Miga w kopii', '.problems'); await a.tap('card'); await a.see('0W-20, 3,6 l', '#dialog'); await a.see('Opony zimowe', '#dialog'); await a.tap('close');
  await a.tap('page:car'); await a.open('Toyota Test'); await a.see('Toyota Test', '.hero');
});

if (FULL) {
  await step('zaproszenie kodem i dołączenie z linku', async () => {
    await a.tap('page:car'); await a.car('share', 'Toyota Test'); await a.tapLike('invite:'); await a.see('Co udostępnić?', '#dialog'); await a.p.click('#dialog button[data-a$=":one"]');
    await a.p.waitForSelector('.qr svg'); code = (await a.text('.code')).replace(/[^A-Z0-9]/g, ''); assert.equal(code.length, 10); await a.shot('zaproszenie'); await a.tap('close');
    b = await phone('Marek', URL0 + '#dolacz-' + code); await b.see('Wspólne auto', '#dialog'); await b.ok(); await b.see('Jeszcze konto', '#dialog'); await signUp(b, 'Marek', mailB);
    await b.see('Wspólne auto', '#dialog'); await b.ok(); await b.see('Toyota Test', '.hero'); await b.p.waitForSelector('.hero .own .main');
    await b.tap('page:book'); await b.see('Mycie auta'); await b.see('Ola'); await b.tap('page:car'); assert.ok(!(await b.text()).includes('Auto z kopii'));
  });
  await step('zmiany na żywo w obie strony', async () => {
    await b.tap('entryask'); await b.tap('type:warn'); await b.set('title', 'Wymiana klocków'); await b.set('cost', '777'); await b.ok(); await b.see('777 zł');
    await a.see('Marek · nowy wpis: Wymiana klocków', '#toast'); await a.tap('page:book'); await a.see('777 zł'); await a.see('Marek');
    await a.tap('entryask'); await a.tap('type:parking'); await a.set('cost', '12'); await a.ok(); await b.tap('page:book'); await b.see('Parking'); await b.shot('na-zywo');
    await a.p.locator('#main .item', { hasText: 'Wymiana klocków' }).click(); await a.tapLike('editentry:'); await a.see('Dodane przez: Marek', '#dialog'); await a.set('cost', '700'); await a.ok(); await b.see('700 zł');
    await b.tap('page:car'); await b.car('share'); await b.see('nowy wpis: Parking', '#log'); await b.tap('close');
  });
  await step('w tle bez połączenia, po powrocie zmiany innych osób', async () => {
    const hide = (x, v) => x.p.evaluate((v) => { Object.defineProperty(document, 'hidden', { value: v, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); }, v);
    await a.tap('page:book'); await hide(a, true); await a.p.waitForTimeout(66000);
    await b.tap('entryask'); await b.tap('type:wash'); await b.set('title', 'Mycie w tle'); await b.set('cost', '33'); await b.ok(); await b.see('Mycie w tle'); await a.p.waitForTimeout(4000);
    assert.ok(!(await a.text()).includes('Mycie w tle'), 'aplikacja w tle powinna być rozłączona');
    await hide(a, false); await a.tap('page:book'); await a.see('Mycie w tle');
    await a.tap('entryask'); await a.tap('type:wash'); await a.set('title', 'Mycie po powrocie'); await a.set('cost', '34'); await a.ok(); await b.tap('page:book'); await b.see('Mycie po powrocie');
  });
  await step('AI: dostęp dla wybranej osoby, wspólne liczniki i pamięć, odebranie dostępu', async () => {
    await ai.connect(a.ctx); await ai.connect(b.ctx); ai.asked.length = 0; ai.reply = () => CZESC; const aid = await a.p.evaluate(async () => (await import('/js/store.js')).me().uid);
    const open = async (x) => { await x.tap('account'); await x.tap('aikey'); }, ask = async (x) => { await x.tap('page:home'); await x.tapLike('scan:'); await x.p.setInputFiles('#gallery', 'tools/probka.jpg'); await x.tap('next'); };
    await open(b); await b.see('Klucz Google', '#dialogTitle'); await b.tap('close'); await open(a); await a.set('klucz', KEY); await a.ok(); await a.see('Kto ma dostęp', '#dialog'); await a.p.locator('#dialog .person', { hasText: 'Marek' }).locator('.switch-ui').click(); await a.see('może teraz korzystać', '#dialog'); await a.shot('ai-dostep'); await a.tap('close');
    await b.p.reload(); await b.see('Toyota Test'); await ask(b); await b.see('Dostęp od: Ola', '#dialog'); await b.tap('here'); await b.see('Kontrolka ciśnienia oleju', '#dialogTitle'); await b.tap('close'); assert.equal(await b.p.evaluate(() => localStorage.getItem('autodziennik.ai')), null);
    await ask(a); await a.tap('here'); await a.see('Wynik z pamięci', '#dialog'); assert.equal(ai.asked.length, 1); await a.tap('close'); await open(a); await a.see('Dziś 1 zapytań', '#dialog');
    await a.p.locator('#dialog .person', { hasText: 'Marek' }).locator('.switch-ui').click(); await a.see('bez dostępu', '#dialog'); await a.tap('close');
    await b.p.reload(); await b.see('Toyota Test'); await open(b); await b.see('Klucz Google', '#dialogTitle'); await b.tap('close'); assert.equal(await b.p.evaluate(async (o) => { const f = await import('/js/store.js'); return f.aiDay(o, '2026-01-01').then(() => 'otwarte', (e) => e.code); }, aid), 'permission-denied');
  });
  await step('kolejność aut zapisuje się w bazie, każda osoba ma swoją', async () => {
    const list = async (x) => { await x.tap('page:car'); return x.p.locator('.carcard .cc-top b').allInnerTexts(); }, before = await list(a), other = await b.p.evaluate(() => 0).then(() => list(b)).catch(() => []); assert.ok(before.length > 1);
    await a.tap('orderask'); const ids = await a.p.locator('#dialog .carpick b').allInnerTexts(); await a.tap(`order:${ids.length - 1}:-1`); await a.tap('orderok'); await a.p.waitForFunction(() => localStorage.getItem('autodziennik.kolejnosc-nowa') === null);
    await a.p.evaluate(() => localStorage.removeItem('autodziennik.kolejnosc')); await a.p.reload(); await a.see('Garaż'); await a.tap('orderask'); const now = await a.p.locator('#dialog .carpick b').allInnerTexts(); assert.equal(now.at(-2), ids.at(-1)); await a.tap('orderok'); assert.deepEqual(await list(b), other);
  });
  await step('kosz i przywrócenie', async () => {
    await a.tap('page:car'); await a.car('delcar', 'Toyota Test'); await a.see('zniknie też u: Marek', '#dialog'); await a.tapLike('delcarok:'); await a.see('Kosz (1)');
    await b.see('Twój garaż jest pusty'); await a.tap('trash'); await a.tapLike('restore:'); await b.see('Toyota Test'); await a.see('Toyota Test');
  });
  await step('odebranie dostępu, stary kod nie działa', async () => {
    await a.tap('page:car'); await a.car('share', 'Toyota Test'); await a.tapLike('kick:'); await a.tapLike('kickok:'); await b.see('Twój garaż jest pusty');
    await b.tap('join'); await b.set('code', code); await b.ok(); await b.p.waitForFunction(() => document.querySelector('#error')?.textContent.length > 5); await b.tap('close');
  });
  await step('usunięcie na zawsze', async () => {
    await a.tap('page:car'); await a.car('delcar', 'Auto z kopii'); await a.tapLike('delcarok:'); await a.tap('trash'); await a.tapLike('purge:'); await a.tapLike('purgeok:'); await a.closed(); await a.gone('Kosz (');
  });
}
await step('aplikacja na Androida: dane widgetów, powiadomienia, otwieranie', async () => {
  const d = await phone('Droid', URL0, 3), last = () => d.p.evaluate(() => { const m = window.wyslane.filter((x) => x.type === 'sync').at(-1); return m && JSON.parse(m.data); });
  const until = async (ok) => { for (let i = 0; i < 60; i++) { const x = await last(); if (x && ok(x)) return x; await new Promise((r) => setTimeout(r, 250)); } throw new Error('brak danych: ' + JSON.stringify(await last())?.slice(0, 300)); };
  await until((x) => x.signed === false && !x.cars.length); await signUp(d, 'Droid', `droid${stamp}@example.com`); await d.see('Twój garaż jest pusty'); await until((x) => x.signed && !x.cars.length);
  await d.tap('editcar'); await d.set('name', 'Auto Droid'); await d.set('km', '1000'); await d.set('plate', 'QD 11111'); await d.ok(); await d.see('Auto Droid', '.hero');
  await d.tap('remall'); await d.tap('remindask'); await d.set('time', '10:30'); await d.set('place', 'Warsztat'); await d.ok(); await d.see('10:30');
  await d.tap('entryask'); await d.tap('type:fuel'); await d.set('cost', '1234,50'); await d.ok(); await d.see('1 234,50 zł');
  const x = await until((v) => v.cars[0]?.entries.length === 1 && v.cars[0].terms.length === 1 && v.cars[0].alerts.length > 0), c = x.cars[0];
  assert.equal(c.cost.replaceAll('\u00a0', ' '), '1 234,50 zł'); assert.ok(c.img.length > 5000); assert.equal(c.costs[0].part, 1000); assert.match(c.terms[0].sub, /10:30 · Warsztat/);
  const visit = await d.p.evaluate((day) => new Date(day + 'T10:30:00').getTime(), c.terms[0].date), hour = c.alerts.find((k) => k.at === visit - 36e5); assert.ok(hour, JSON.stringify(c.alerts)); assert.match(hour.title, /^Za godzinę: Wizyta u mechanika$/); assert.match(hour.text, /^Auto Droid\nQD 11111 · /);
  assert.ok(await d.p.evaluate(() => window.wyslane.some((m) => m.type === 'start')));
  await d.p.evaluate((k) => window.autoOpen({ go: 'term', car: k.car, id: k.id }), { car: c.id, id: c.terms[0].id }); await d.see('Wizyta u mechanika', '#dialogTitle'); await d.shot('powiadomienie');
  // Odłożenie: termin bez zmian, jedno nowe powiadomienie, wcześniejsze wyciszone. Anulowanie samego przypomnienia zostawia termin.
  await d.tapLike('snooze:'); await d.see('Jutro rano', '#dialog'); await d.p.locator('#dialog .item', { hasText: 'Za godzinę' }).click(); await d.closed(); await d.see('Odłożone: ');
  const z = (await until((v) => v.cars[0].alerts.some((k) => k.title === 'Przypomnienie: Wizyta u mechanika'))).cars[0], odl = z.alerts.find((k) => k.title.startsWith('Przypomnienie')); assert.ok(Math.abs(odl.at - Date.now() - 36e5) < 12e4); assert.ok(z.alerts.every((k) => k.at >= odl.at)); assert.equal(z.terms[0].date, c.terms[0].date);
  await d.p.locator('#main .item', { hasText: 'Wizyta u mechanika' }).click(); await d.tapLike('cancel:'); await d.tapLike('mute:'); await until((v) => v.cars[0].terms.length === 1 && !v.cars[0].alerts.length); await d.see('Wizyta u mechanika');
  await d.p.evaluate((k) => window.autoOpen({ go: 'term', car: k.car, id: k.id }), { car: c.id, id: c.terms[0].id }); await d.see('Bez przypomnienia', '#dialog'); assert.equal(await d.p.evaluate(() => window.autoBack()), true);
  await d.p.evaluate((k) => window.autoOpen({ go: 'add', car: k, id: '' }), c.id); await d.see('Dodaj wpis', '#dialogTitle'); await d.p.evaluate(() => window.autoBack());
  await d.tap('account'); await d.see('Widgety na ekranie', '#dialog'); await d.tap('notify'); await d.see('Powiadomienia są włączone', '#dialog'); await d.tap('close');
});
await step('co to jest: zdjęcie, zaznaczenie, klucz, odpowiedź, pamięć i zapis', async () => {
  const s = await phone('Skan'); await ai.connect(s.ctx); ai.asked.length = 0; ai.reply = () => CZESC;
  await signUp(s, 'Skan', `skan${stamp}@example.com`); await s.see('Twój garaż jest pusty');
  await s.tap('editcar'); await s.set('name', 'Auto Skan'); await s.set('year', '2010'); await s.set('engine', '3.0 TDI'); await s.set('km', '1000'); await s.set('plate', 'QS 22222'); await s.ok(); await s.see('Auto Skan', '.hero');
  await s.tapLike('scan:'); await s.see('Zrób zdjęcie', '#dialog'); assert.equal(await s.p.getAttribute('#shot', 'capture'), 'environment');
  await s.p.setInputFiles('#gallery', 'tools/probka.jpg'); await s.see('Zaznacz, o co pytasz', '#dialogTitle'); await s.p.waitForFunction(() => document.querySelector('.scanpic img').naturalWidth > 0);
  const box = await s.p.locator('.scanpic').boundingBox(), at = (x, y) => [box.x + box.width * x, box.y + box.height * y], drag = async (a, b) => { await s.p.mouse.move(...at(...a)); await s.p.mouse.down(); await s.p.mouse.move(...at(...b), { steps: 6 }); await s.p.mouse.up(); };
  const mark = () => s.p.locator('.scanpic ellipse').evaluate((e) => ['cx', 'cy', 'rx', 'ry'].map((k) => +e.getAttribute(k))), near = (m, w) => assert.ok(w.every((v, i) => v == null || Math.abs(v - m[i]) < 2), m + ' zamiast ' + w);
  const m0 = await mark(); near(m0, [50, 50]); await drag([.5, .5], [.3, .4]); near(await mark(), [30, 40, m0[2], m0[3]]); // przesunięcie kółka
  await s.p.mouse.click(...at(.8, .7)); near(await mark(), [80, 70, m0[2], m0[3]]); // dotknięcie przenosi kółko
  const m1 = await mark(); assert.equal(await s.p.locator('.marks').count(), 0);
  await drag([.8 + m1[2] / 100 * .707, .7 + m1[3] / 100 * .707], [.95, .95]); const m2 = await mark(); near(m2, [80, 70]); assert.ok(m2[2] > m1[2] * 1.5, 'kropka zmienia rozmiar ' + m2);
  await drag([.8, .7], [1, 1.6]); near(await mark(), [100, 100]); await drag([.2, .3], [.5, .6]); near(await mark(), [35, 45, 15, 15]); // zakreślenie nowego miejsca
  await s.set('uwagi', 'świeci po odpaleniu'); await s.shot('skan-zaznacz'); await s.tap('next'); await s.see('Gdzie zadać pytanie?', '#dialogTitle'); await s.see('Auto Skan · 2010 · 3.0 TDI', '#dialog'); for (const n of ['Włącz odpowiedzi tutaj', 'ChatGPT', 'Gemini', 'Copilot', 'Google']) await s.see(n, '#dialog'); await s.shot('skan-wybor'); assert.equal(ai.asked.length, 0);
  // przeciążony model: serwer sam przechodzi do następnego
  await s.tap('here'); await s.see('Klucz Google', '#dialogTitle'); await s.set('klucz', 'krotki'); await s.ok(); await s.see('nie wygląda na klucz', '#dialog'); await s.set('klucz', 'ZLY-klucz-1234567890-abcdef'); await s.ok(); await s.see('Google odrzucił ten klucz', '#dialog'); await s.set('klucz', KEY); await s.ok(); await s.see('Gdzie zadać pytanie?', '#dialogTitle'); assert.equal(ai.asked.length, 0);
  ai.reply = (m) => (m === LITE ? 503 : CZESC); await s.tap('here'); await s.see('Kontrolka ciśnienia oleju', '#dialogTitle'); await s.see('<b>oleju</b>', '#dialog'); await s.see('Zatrzymaj się', '#dialog'); await s.see('Czujnik: uszkodzony', '#dialog'); await s.see('Model: Gemini 3.1 Flash Lite', '#dialog'); await s.shot('skan-wynik');
  assert.equal(ai.asked.length, 2); const parts = ai.asked[1].body.contents[0].parts; assert.equal(parts.length, 3); assert.match(parts[0].text, /Auto Skan/); assert.match(parts[0].text, /3\.0 TDI/); assert.match(parts[0].text, /"rocznik":2010/); assert.match(parts[0].text, /świeci po odpaleniu/); assert.ok(!/22222/.test(parts[0].text));
  // to samo pytanie drugi raz: z pamięci
  await s.tap('back'); await s.tap('next'); await s.tap('here'); await s.see('Wynik z pamięci', '#dialog'); assert.equal(ai.asked.length, 2);
  ai.reply = () => CZESC; await s.tap('exact'); await s.see('Model: Gemini 3.8 Flash', '#dialog'); assert.equal(ai.asked.at(-1).model, F8);
  await s.tap('back'); await s.set('uwagi', 'inne'); await s.tap('next'); ai.reply = () => 400; await s.tap('here'); await s.see('Google nie przyjął tego zdjęcia', '#dialog'); ai.reply = () => CZESC; await s.tap('retry'); await s.see('Kontrolka ciśnienia oleju', '#dialogTitle');
  await s.tap('keep'); await s.see('Dodaj wpis', '#dialogTitle'); assert.equal(await s.p.inputValue('#dialog [name=title]'), 'Kontrolka ciśnienia oleju'); await s.ok(); await s.see('Kontrolka ciśnienia oleju');
  // dokument: z formularza wpisu do gotowego wpisu, nieczytelny poprawia dokładny model
  ai.asked.length = 0; ai.reply = (m) => (m === F8 ? DOKUMENT : { ...DOKUMENT, czytelnosc: 'slaba', kwota: 0 }); await s.tap('entryask'); await s.tap('scandoc'); await s.see('Odczytaj dokument', '#dialogTitle'); await s.p.setInputFiles('#gallery', 'tools/probka.jpg'); await s.tap('read'); await s.see('Tankowanie Pb95', '#dialogTitle'); await s.see('254,30 zł', '#dialog'); await s.shot('skan-dokument'); assert.equal(ai.asked.map((x) => x.model).join().replace(LITE1, LITE), LITE + ',' + F8);
  await s.tap('keep'); await s.see('Dodaj wpis', '#dialogTitle'); assert.deepEqual(await s.p.evaluate(() => { const f = document.querySelector('#dialog form').elements; return [f.t.value, f.title.value, f.date.value, f.cost.value, f.l.value, f.km.value.replace(/\s/g, '')]; }), ['fuel', 'Tankowanie Pb95', plus(-2), '254,30', '41,25', '1500']); await s.ok(); await s.see('254,30 zł');
});
await step('AI: poprzednie odpowiedzi i historia błędów po polsku', async () => {
  const s = phones.find((x) => x.name === 'Skan'), asked = ai.asked.length, kept = () => s.p.evaluate(() => JSON.parse(localStorage.getItem('autodziennik.ai-wyniki') || '[]').length); await s.p.reload(); await s.see('Auto Skan', '.hero');
  await s.tap('account'); await s.tap('aikey'); await s.see('Google było chwilowo przeciążone', '.faults'); await s.see('Odpowiedział 3.1 Flash Lite', '.faults'); await s.p.locator('.faults').scrollIntoViewIfNeeded(); await s.shot('ai-bledy');
  const n = await kept(); assert.ok(n > 1); await s.tap('kept'); await s.see('Poprzednie odpowiedzi', '#dialogTitle'); await s.see('Auto Skan', '#dialog'); assert.equal(await s.p.locator('#dialog .panel .item').count(), n); await s.shot('ai-odpowiedzi');
  await s.p.locator('#dialog .item', { hasText: 'Kontrolka ciśnienia oleju' }).first().click(); await s.see('Zatrzymaj się', '#dialog'); await s.see('Model: Gemini', '#dialog'); assert.equal(await s.p.locator('#dialog [data-a=save]').count(), 0); await s.tap('goback'); await s.tap('goback'); await s.see('Sztuczna inteligencja', '#dialogTitle'); await s.tap('close');
  await s.tap('page:home'); await s.tapLike('scan:'); await s.tap('kept'); await s.p.locator('#dialog .item', { hasText: 'Kontrolka ciśnienia oleju' }).first().click(); await s.shot('ai-odpowiedz'); await s.tap('save'); await s.see('Dodaj wpis', '#dialogTitle'); assert.equal(await s.p.inputValue('#dialog [name=title]'), 'Kontrolka ciśnienia oleju'); await s.tap('close');
  await s.tapLike('scan:'); await s.tap('kept'); await s.tap('kept-0'); await s.tap('drop'); await s.see('Poprzednie odpowiedzi', '#dialogTitle'); assert.equal(await kept(), n - 1); await s.tap('goback'); await s.see('Co to jest?', '#dialogTitle'); await s.tap('close'); assert.equal(ai.asked.length, asked);
});
await step('AI: przełączanie modeli, limity, ponawianie, kolejka i pamięć', async () => {
  const s = phones.find((x) => x.name === 'Skan'), jpg = (n) => '/9j/' + Buffer.from('zdjecie-' + n + '-').toString('base64').replace(/=/g, 'A').padEnd(400, 'Q');
  /** Uruchamia analizy na czysto. set: zmiany ustawień, bodies: kolejne zdjęcia, naraz: wszystkie jednocześnie. */
  const run = async (reply, bodies, { set = {}, keep = false, wait = 0, together = false } = {}) => {
    ai.asked.length = 0; ai.top = ai.now = 0; ai.reply = reply;
    const out = await s.p.evaluate(async ({ bodies, set, keep, wait, together }) => {
      const m = await import('/js/ai.js'); m.speed.k = 0.02; if (!keep) { for (const k of Object.keys(localStorage)) if (/ai-(dzien|przerwy|wyniki|bledy)/.test(k)) localStorage.removeItem(k); await m.load(true); m.me.cloud = false; m.me.set = { ...m.DEFAULTS, ...set }; }
      const one = async (b) => { const ev = []; try { const r = await m.analyse({ typ: 'czesc', auto: { nazwa: 'Audi', rocznik: 2010, silnik: '3.0', km: 312400 }, uwagi: '', zaznaczone: false, ...b }, new AbortController().signal, (e) => ev.push(e)); return { ev, model: r.model, wynik: r.wynik, old: !!r.zPamieci }; } catch (e) { return { ev, code: e.code, detail: e.detail, until: e.until }; } };
      let out = []; if (together) out = await Promise.all(bodies.map(one)); else for (const b of bodies) { out.push(await one(b)); if (wait) await new Promise((r) => setTimeout(r, wait)); }
      return { out, use: m.usage(), errors: m.errors().length };
    }, { bodies, set, keep, wait, together }); return { ...out, asked: ai.asked.map((x) => x.model) };
  };
  await s.p.reload(); await s.see('Auto Skan'); // moduł bez liczników z bazy
  const z = (n, o = {}) => ({ obrazy: [jpg(n)], ...o }), D = await s.p.evaluate(async () => (await import('/js/ai.js')).DEFAULTS); let r;
  r = await run(() => CZESC, [z(1)]); assert.deepEqual(r.asked, [LITE]); assert.deepEqual(r.out[0].ev.map((e) => e.typ), ['model', 'czesc', 'czesc'].slice(0, r.out[0].ev.length)); assert.equal(r.use[LITE].day, 1); assert.equal(r.use[LITE].minute, 1);
  r = await run((m) => (m === LITE ? 503 : CZESC), [z(1)]); assert.deepEqual(r.asked, [LITE, LITE1]); assert.equal(r.out[0].model, 'Gemini 3.1 Flash Lite'); assert.equal(r.errors, 1);
  r = await run((m, n) => (n === 1 ? 503 : CZESC), [z(1)]); assert.equal(new Set(r.asked.slice(0, 5)).size, 5); assert.equal(r.asked.length, 6); assert.ok(r.out[0].wynik && r.out[0].ev.some((e) => e.typ === 'czekam'));
  r = await run(() => 503, [z(1)]); assert.equal(r.out[0].code, 'zajete'); assert.match(r.out[0].detail, /3\.5 Flash Lite: 503/); assert.ok(r.asked.length <= 11, 'prób ' + r.asked.length); for (const m of [LITE2, F6, F8]) assert.equal(r.asked.filter((x) => x === m).length, 1);
  r = await run((m) => (m === LITE ? DAY429 : CZESC), [z(1), z(2)]); assert.deepEqual(r.asked, [LITE, LITE1, LITE1]); assert.equal(r.use[LITE].why, 'dzien'); assert.equal(r.use[LITE].day, 500);
  r = await run((m, n) => (m === LITE && n === 1 ? MIN429 : CZESC), [z(1), z(2)], { wait: 600 }); assert.deepEqual(r.asked, [LITE, LITE1, LITE]);
  const two = D.modele.map((m) => ({ ...m, wl: m.id === LITE || m.id === LITE1, rpd: 1 })); r = await run(() => CZESC, [z(1), z(2), z(3)], { set: { modele: two } }); assert.deepEqual(r.asked, [LITE, LITE1]); assert.equal(r.out[2].code, 'dzien'); assert.ok(r.out[2].until > Date.now() && r.out[2].until < Date.now() + 25 * 36e5);
  r = await run(() => CZESC, [z(1), z(2)], { set: { modele: D.modele.map((m) => ({ ...m, rpm: 1 })) } }); assert.deepEqual(r.asked, [LITE, LITE1]);
  r = await run((m) => (m === LITE ? 404 : m === LITE1 ? 'cisza' : CZESC), [z(1)]); assert.equal(r.out[0].model, 'Gemini 2.5 Flash Lite'); assert.equal(r.use[LITE].why, 'brak');
  r = await run(() => [402, 'Billing required'], [z(1)]); assert.equal(r.out[0].code, 'platnosci'); assert.equal(r.asked.length, 1);
  r = await run((m, n, b) => (b.generationConfig ? [400, 'Unknown name "thinkingLevel"'] : CZESC), [z(1)]); assert.ok(r.out[0].wynik); assert.deepEqual(r.asked, [LITE, LITE]);
  r = await run(() => ({ x: 1 }), [z(1)]); assert.equal(r.out[0].code, 'pusta'); assert.equal(r.asked.length, 5);
  r = await run(() => CZESC, [z(1), z(1), z(1, { auto: { nazwa: 'Audi', rocznik: 2010, silnik: '3.0', km: 312900 } }), z(1, { uwagi: 'szarpie' }), z(1, { dokladnie: true })]); assert.deepEqual(r.out.map((x) => x.old), [false, true, true, false, false]); assert.deepEqual(r.asked, [LITE, LITE, F8]);
  r = await run(async () => { await new Promise((k) => setTimeout(k, 80)); return CZESC; }, [z(1), z(1), z(2), z(3)], { together: true }); assert.equal(r.asked.length, 3); assert.equal(ai.top, 1, 'jedno pytanie naraz'); assert.ok(r.out.every((x) => x.wynik));
  r = await run((m) => (m === F8 ? DOKUMENT : { ...DOKUMENT, czytelnosc: 'slaba', data: '2026-13-45' }), [z(1, { typ: 'dokument' })]); assert.deepEqual(r.asked, [LITE, F8]); assert.equal(r.out[0].wynik.data, DOKUMENT.data);
  r = await run((m) => (m === F8 ? 503 : { ...DOKUMENT, czytelnosc: 'slaba', data: '2026-13-45' }), [z(1, { typ: 'dokument' })]); assert.deepEqual(r.asked, [LITE, F8]); assert.equal(r.out[0].wynik.data, '');
  r = await run((m) => (m === F6 ? 503 : CZESC), [z(1)], { set: { modele: [F6, LITE, LITE1, LITE2, F8].map((id) => ({ ...D.modele.find((m) => m.id === id), wl: id !== LITE })) } }); assert.deepEqual(r.asked, [F6, LITE1]);
  r = await run(() => DAY429, [z(1)], { set: { tryb: 'reczny', reczny: LITE2, zapasowe: false } }); assert.deepEqual(r.asked, [LITE2]); assert.equal(r.out[0].code, 'dzien');
  r = await run(() => CZESC, [{ obrazy: [] }, { obrazy: ['nie-jpeg'.repeat(60)] }]); assert.ok(r.out.every((x) => x.code === 'odrzucone')); assert.equal(r.asked.length, 0);
});
await step('panel AI: modele, limity, kolejność i test połączenia', async () => {
  const s = phones.find((x) => x.name === 'Skan'); await s.p.reload(); await s.see('Auto Skan', '.hero'); await s.tap('account'); await s.tap('aikey'); await s.see('Rozpoznawanie jest włączone', '#dialog'); for (const t of ['szacunkowe', 'Kto ma dostęp', 'Gemini 2.5 Flash Lite', 'Historia błędów']) await s.see(t, '#dialog'); assert.equal(await s.p.locator('.aimodel').count(), 5); await s.shot('ai-panel');
  await s.tap('test'); await s.see('Klucz działa.', '#dialog'); await s.see('niedostępny dla tego klucza', '#dialog'); ai.reply = () => ({ t: 1 }); await s.tap('try-1'); await s.see('działa, ', '#testout');
  await s.tap('down-0'); await s.p.waitForFunction(() => document.querySelector('.aimodel .grow b').innerText.includes('3.1')); await s.tap('limits-0'); await s.p.fill('[data-set="rpd:gemini-3.1-flash-lite"]', '1'); await s.p.locator('[data-set="rpd:gemini-3.1-flash-lite"]').blur(); await s.see('/ 1', '.aimodel'); await s.see('Limit doby', '.aimodel');
  await s.p.locator('[data-model="gemini-2.5-flash-lite"]').click(); await s.see('Wyłączony', '#dialog'); await s.p.locator('.aipanel section').nth(1).scrollIntoViewIfNeeded(); await s.shot('ai-panel-2');
  await s.p.reload(); await s.see('Auto Skan', '.hero'); await s.tap('account'); await s.tap('aikey'); await s.see('Limit doby', '.aimodel'); assert.match(await s.p.locator('.aimodel .grow b').first().innerText(), /3\.1/); await s.tap('dropkey'); await s.closed(); assert.equal(await s.p.evaluate(() => localStorage.getItem('autodziennik.ai')), null);
});
await step('co to jest: aparat i wysyłka do innej aplikacji na Androidzie', async () => {
  for (const [v, camera] of [[3, 0], [5, 1]]) {
    const d = await phone('Skan' + v, URL0, v); await signUp(d, 'Skan', `skan${v}${stamp}@example.com`); await d.see('Twój garaż jest pusty'); await d.tap('editcar'); await d.set('name', 'Auto ' + v); await d.set('km', '1000'); await d.ok(); await d.see('Auto ' + v, '.hero');
    await d.tapLike('scan:'); await d.see('Wybierz z galerii', '#dialog'); assert.equal(await d.p.locator('#dialog [data-a=shot]').count(), camera);
    await d.p.evaluate(() => { Object.defineProperty(document, 'hidden', { value: true, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); }); await d.p.waitForTimeout(100);
    await d.p.setInputFiles('#gallery', 'tools/probka.jpg'); await d.see('Zaznacz, o co pytasz', '#dialogTitle'); await d.tap('next'); await d.tap('to-chatgpt');
    await d.p.waitForFunction(() => window.wyslane.some((m) => m.type === 'share')); const m = await d.p.evaluate(() => window.wyslane.find((x) => x.type === 'share')); assert.equal(m.mime, 'image/jpeg'); assert.match(m.text, /Auto/); assert.equal(m.app, 'com.openai.chatgpt'); await d.see(v < 5 ? 'Wybierz na liście: ChatGPT' : 'Pytanie jest skopiowane', '#toast'); assert.ok(m.data.length > 5000); await d.ctx.close(); phones.splice(phones.indexOf(d), 1);
  }
});
await step('kilka aut: Garaż z podświetleniem, Auto tylko z jednym autem, dzwonek ze wszystkimi', async () => {
  const k = await phone('Kilka'); await signUp(k, 'Kilka', `kilka${stamp}@example.com`); await k.see('Twój garaż jest pusty');
  for (const [i, n] of ['Pierwsze', 'Drugie', 'Trzecie'].entries()) { if (i) { await k.tap('page:car'); } await k.tap('editcar'); await k.set('name', n); await k.set('km', '100'); await k.ok(); await k.see(n, '.hero'); if (i < 2) { await k.tap('page:rem'); await k.tap('remindask'); await k.p.selectOption('#dialog [name=kind]', { label: 'Badanie techniczne' }); await k.set('date', plus(i ? 3 : 9)); await k.ok(); await k.see('Badanie'); } }
  assert.ok(!/Pierwsze|Drugie|Badanie/.test(await k.text())); await k.p.reload(); await k.see('2 auta mają zbliżające się terminy'); assert.match(await k.p.locator('.carcard').first().innerText(), /Drugie/); assert.equal(await k.p.locator('.carcard.hot').count(), 2); assert.equal(await k.text('.num'), '2'); await k.shot('garaz'); assert.match(await k.p.locator('.carcard .cc-top').first().innerText(), /20\d\d/);
  const names = () => k.p.locator('.carcard .cc-top b').allInnerTexts(); assert.deepEqual(await names(), ['Drugie', 'Pierwsze', 'Trzecie']); await k.tap('orderask'); const was = await k.p.locator('#dialog .carpick b').allInnerTexts(); await k.tap('order:2:-1'); await k.tap('order:1:-1'); await k.shot('kolejnosc'); await k.tap('orderok'); assert.deepEqual(await names(), ['Drugie', 'Pierwsze', 'Trzecie']);
  await k.p.reload(); await k.see('2 auta mają'); await k.tap('orderask'); assert.equal((await k.p.locator('#dialog .carpick b').allInnerTexts()).join() + (await k.p.evaluate(() => [localStorage.getItem('autodziennik.kolejnosc-nowa')])).join(), [was[2], was[0], was[1]].join() + '1'); await k.tap('orderok');
  await k.open('Trzecie'); await k.see('Trzecie', '.hero'); assert.ok(!/Badanie/.test(await k.text())); await k.tap('remall'); await k.see('Zbliżają się'); await k.see('Drugie'); await k.see('Pierwsze'); await k.shot('terminy-wszystkie');
  await k.tap('page:car'); await k.tap('entryask'); await k.see('Którego auta dotyczy wpis?', '#dialog'); await k.p.locator('#dialog .carpick', { hasText: 'Pierwsze' }).click(); await k.see('Pierwsze', '#dialog'); await k.tap('close'); await k.tap('remall');
  await k.p.locator('#main .item', { hasText: 'Pierwsze' }).click(); await k.see('Pierwsze', '#dialog'); await k.tap('close');
  await k.tap('page:car'); await k.tap('carspick'); await k.shot('wybor-aut'); await k.p.locator('#dialog .carpick', { hasText: 'Drugie' }).locator('input').uncheck(); await k.tap('carsok'); await k.gone('Drugie'); await k.see('Ukryte auta (1)'); await k.p.reload(); await k.see('Pierwsze'); await k.gone('Drugie');
});
await step('aktualizacja bez utraty danych', async () => {
  await a.tap('account'); await a.tap('checkupdate'); await a.see('Masz najnowszą wersję', '#dialog'); await a.shot('najnowsza'); await a.tap('close');
  nextVersion = true; served = []; await a.tap('account'); await a.tap('checkupdate'); await a.see('Jest nowa wersja: ' + VER + ' → 9.9.9', '#dialog'); await a.shot('aktualizacja'); assert.ok(served.includes('/js/version.js') && !served.some((f) => /garaz|firebase|jspdf|app\.js/.test(f)), 'pobrano: ' + served); await Promise.all([a.p.waitForEvent('load'), a.tap('update')]);
  await a.see('Zaktualizowano: ' + VER + ' → 9.9.9', '#toast'); await a.see('Toyota Test'); await a.tap('account'); await a.see('Wersja 9.9.9', '#dialog'); await a.tap('close');
});
await step('wylogowanie, złe hasło, ponowne wczytanie danych', async () => {
  await a.tap('account'); await a.tap('logoutask'); await a.p.waitForSelector('#dialog button[data-a=logout]');
  if (!FULL) { await a.tap('close'); return; }
  await a.tap('logout'); await a.see('Historia, koszty i terminy'); await a.tap('login'); await a.set('email', mailA); await a.set('password', 'zle-haslo-9'); await a.ok(); await a.see('Zły e-mail lub hasło', '#error');
  await a.set('password', PASS); await a.ok(); await a.see('Toyota Test'); await a.tap('page:book'); await a.see('1 200 zł');
});
if (FULL) await step('po zalogowaniu pytanie, które auta wczytać', async () => {
  await a.tap('page:car'); await a.tap('editcar'); await a.set('name', 'Drugie auto'); await a.ok(); await a.see('Drugie auto', '.hero'); await a.tap('account'); await a.tap('logoutask'); await a.tap('logout'); await a.see('Historia, koszty i terminy');
  await a.tap('login'); await a.set('email', mailA); await a.set('password', PASS); await a.ok(); await a.see('Które auta wczytać?', '#dialog'); await a.p.locator('#dialog .carpick', { hasText: 'Drugie auto' }).locator('input').uncheck(); await a.tap('carsok'); await a.see('Toyota Test', '.hero'); await a.tap('page:car'); await a.gone('Drugie auto');
});
if (FULL) await step('usunięcie konta', async () => {
  await a.tap('account'); await a.tap('delaccount'); await a.set('password', PASS); await a.ok(); await a.see('Historia, koszty i terminy'); await a.tap('login'); await a.set('email', mailA); await a.set('password', PASS); await a.ok(); await a.see('Zły e-mail lub hasło', '#error');
});
await browser.close();
if (problems.length) console.log('::warning::Komunikaty przeglądarki: ' + [...new Set(problems)].slice(0, 10).join(' || '));
console.log(`\nZaliczone: ${passed}, błędy: ${failed.length}`);
process.exit(failed.length ? 1 : 0);
