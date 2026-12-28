// Sprawdza na wirtualnym telefonie funkcje APK (zapis pliku, schowek, wybór zdjęcia, przycisk Wstecz) przez podgląd WebView wersji testowej.
import { execSync } from 'node:child_process';
const sh = (c) => { try { return execSync('adb ' + c, { stdio: ['ignore', 'pipe', 'pipe'] }).toString().trim(); } catch (e) { return 'BŁĄD: ' + String(e.stderr || e.message).trim().slice(0, 200); } }, wait = (ms) => new Promise((r) => setTimeout(r, ms));
const pid = sh('shell pidof pl.jarex.autodziennik'); sh(`forward tcp:9333 localabstract:webview_devtools_remote_${pid}`);
const page = (await (await fetch('http://127.0.0.1:9333/json')).json()).find((x) => x.url.includes('auto-dziennik'));
const ws = new WebSocket(page.webSocketDebuggerUrl); await new Promise((r) => (ws.onopen = r));
let n = 0; const waiting = new Map(); ws.onmessage = (e) => { const m = JSON.parse(e.data); waiting.get(m.id)?.(m); };
const js = (expression, userGesture = true) => new Promise((ok) => { const id = ++n; waiting.set(id, (m) => ok(m.result?.exceptionDetails ? 'WYJĄTEK ' + JSON.stringify(m.result.exceptionDetails).slice(0, 300) : m.result?.result?.value)); ws.send(JSON.stringify({ id, method: 'Runtime.evaluate', params: { expression, awaitPromise: true, returnByValue: true, userGesture } })); });
const send = (m) => js(`new Promise(ok=>{const p=AutoDziennikAndroid.onmessage;AutoDziennikAndroid.onmessage=e=>{AutoDziennikAndroid.onmessage=p;ok(e.data)};AutoDziennikAndroid.postMessage(JSON.stringify(${JSON.stringify(m)}));setTimeout(()=>ok('brak odpowiedzi'),9000)})`);
const out = {};
out.przegladarka = await js('navigator.userAgent.slice(-60)'); out.wersja = await js("fetch('version.json').then(r=>r.text())");
out.zapis = await send({ id: 'a', type: 'save', name: 'Raport-test.pdf', mime: 'application/pdf', data: Buffer.from('%PDF-1.4 test '.repeat(20000)).toString('base64') });
out.plik = sh('shell ls -l /sdcard/Download');
out.schowek = await send({ id: 'b', type: 'copy', data: 'test' });
out.nieznane = await send({ id: 'c', type: 'inne' });
out.wsteczZOknem = await js("document.querySelector('[data-a=login]').click(),String([document.querySelector('#dialog').open,autoBack(),document.querySelector('#dialog').open])");
await js("(()=>{const i=document.createElement('input');i.type='file';i.accept='image/jpeg,image/png';document.body.append(i);i.click()})()"); await wait(4000);
out.oknoWyboru = sh('shell dumpsys activity activities').split('\n').find((l) => /topResumedActivity|ResumedActivity/.test(l))?.trim(); sh('shell input keyevent 4'); await wait(1500);
for (let i = 0; i < 6 && /photopicker/i.test(sh('shell dumpsys activity activities').split('\n').find((l) => /topResumedActivity/.test(l)) || ''); i++) { sh('shell input keyevent 4'); await wait(2000); }
await js("(()=>{const i=document.createElement('input');i.id='aparat';i.type='file';i.accept='image/*';i.setAttribute('capture','environment');document.body.append(i);i.click()})()"); await wait(7000);
out.aparat = sh('shell dumpsys activity activities').split('\n').find((l) => /topResumedActivity/.test(l))?.trim();
const press = (re) => { sh('shell uiautomator dump /sdcard/c.xml'); const m = [...sh('shell cat /sdcard/c.xml').matchAll(/<node [^>]*>/g)].map((k) => k[0]).find((k) => re.test(k)), b = m && /bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"/.exec(m); if (b) sh(`shell input tap ${(+b[1] + +b[3]) / 2} ${(+b[2] + +b[4]) / 2}`); return !!b; };
for (let i = 0; i < 3 && press(/text="(NEXT|Next|While using the app|WHILE USING THE APP|Deny|Don.t allow|OK)"/); i++) await wait(2500);
sh('shell screencap -p /sdcard/w5.png'); sh('pull /sdcard/w5.png out/10-aparat.png');
out.migawka = press(/content-desc="(Shutter|Take photo|Shutter button)"|shutter_button/i); await wait(6000); out.zatwierdz = press(/content-desc="Done"|done_button|text="OK"/i); await wait(5000);
out.zdjecie = await js("(()=>{const f=document.querySelector('#aparat').files[0];return f?f.name+' '+f.type+' '+f.size:'brak'})()");
out.zdjecieDekodowane = await js("(async()=>{const f=document.querySelector('#aparat').files[0];if(!f)return 'brak';const i=new Image();i.src=URL.createObjectURL(f);await i.decode();return i.naturalWidth+'x'+i.naturalHeight})()");
if (/camera/i.test(sh('shell dumpsys activity activities').split('\n').find((l) => /topResumedActivity/.test(l)) || '')) { sh('shell input keyevent 4'); await wait(1500); }
out.wyslij = await send({ id: 'd', type: 'share', name: 'Raport-test.pdf', mime: 'application/pdf', data: 'JVBERi0xLjQ=', text: 'Pytanie próbne' }); await wait(2500);
out.oknoWysylania = sh('shell dumpsys activity activities').split('\n').find((l) => /topResumedActivity|ResumedActivity/.test(l))?.trim();
sh('shell input keyevent 4'); await wait(1500);
// dane przykładowe: widgety i powiadomienia
const { readFileSync } = await import('node:fs'); const image = readFileSync('tools/probka.jpg').toString('base64');
const day = (n) => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10), colors = { fuel: '#70e7c7', wrench: '#7fb7ff', warn: '#ff9fb2', tire: '#bd9bfa', shield: '#ffbc79', calendar: '#7fdee9', parking: '#ead67a', wash: '#a9df76', other: '#bac4d7' };
const soon = Date.now() + 45000;
const car = (id, name, plate, img) => ({ id, name, plate, km: '312 400 km', year: '2026', cost: '3 815,40 zł', img,
  terms: [{ id: 'T1' + id, t: 'wrench', title: 'Wizyta u mechanika', sub: 'jutro, 10:30 · Warsztat Kowalski', date: day(1), near: 'date', kmLeft: 0, kmText: '' }, { id: 'T2' + id, t: 'shield', title: 'Ubezpieczenie OC', sub: 'Ważne do 8 stycznia 2027', date: day(12), near: 'date', kmLeft: 0, kmText: '' }, { id: 'T3' + id, t: 'calendar', title: 'Badanie techniczne', sub: 'Ważne do 13 lutego 2027', date: day(48), near: 'date', kmLeft: 0, kmText: '' }, { id: 'T4' + id, t: 'wrench', title: 'Wymiana oleju', sub: 'Do 13 gru 2027 lub 321 820 km', date: day(350), near: 'km', kmLeft: 9420, kmText: 'Za 9 420 km' }],
  entries: [['fuel', 'Tankowanie', '25 gru 2026 · 312 400 km', '204,12 zł'], ['wrench', 'Wymiana oleju i filtrów', '13 gru 2026 · 311 820 km · Anna', '649 zł'], ['tire', 'Zmiana opon na zimowe', '19 lis 2026 · 310 990 km', '180 zł'], ['fuel', 'Tankowanie', '3 lis 2026 · 310 380 km', '246,89 zł'], ['warn', 'Klocki hamulcowe', '20 paź 2026 · 309 500 km', '720 zł']].map(([t, title, sub, val], i) => ({ id: 'E' + i, t, title, sub, val })),
  costs: [['shield', 'Polisa', '1 890 zł', 495], ['wrench', 'Serwis', '929 zł', 243], ['fuel', 'Paliwo', '667,40 zł', 175], ['tire', 'Opony', '180 zł', 47]].map(([t, title, val, part]) => ({ t, title, val, part })),
  alerts: id === 'A' ? [{ at: soon, term: 'T1A', title: 'Jutro: Wizyta u mechanika', text: name + '\n' + plate + ' · 10:30 · Warsztat Kowalski' }] : [] });
sh('shell pm grant pl.jarex.autodziennik android.permission.POST_NOTIFICATIONS');
out.dane = await send({ id: 'e', type: 'sync', data: JSON.stringify({ signed: true, colors, cars: [car('A', 'Audi A6 Allroad', 'QA 08868', image), car('B', 'Toyota Yaris Cross', 'QB 67890', image)] }) });
out.alarm = sh('shell dumpsys alarm').split('\n').filter((l) => /autodziennik/.test(l)).slice(0, 4);
out.odswiezanie = sh('shell dumpsys jobscheduler').split('\n').filter((l) => /autodziennik.*Odswiez/.test(l)).slice(0, 2);
out.zgoda = await send({ id: 'f', type: 'perm' });
sh('shell appwidget grantbind --package pl.jarex.autodziennik --user 0'); sh('shell am start -W -n pl.jarex.autodziennik/.Podglad'); await wait(5000); sh('shell screencap -p /sdcard/w1.png'); sh('pull /sdcard/w1.png out/6-widgety.png');
const tap = async (text, desc) => { sh('shell uiautomator dump /sdcard/u.xml'); const x = sh('shell cat /sdcard/u.xml'); const all = [...x.matchAll(/<node [^>]*>/g)].map((m) => m[0]).filter((n) => (desc ? n.includes(`content-desc="${text}"`) : n.includes(`text="${text}"`))); const n = all.at(-1); if (!n) return 'brak: ' + text; const [, a, b, c, d] = /bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"/.exec(n).map(Number); sh(`shell input tap ${(a + c) >> 1} ${(b + d) >> 1}`); await wait(2500); return 'ok'; };
out.zakladka = await tap('Koszty'); out.nastepne = await tap('Następne auto', true); sh('shell screencap -p /sdcard/w2.png'); sh('pull /sdcard/w2.png out/7-widgety.png');
await wait(Math.max(0, soon + 8000 - Date.now()));
out.powiadomienie = sh('shell dumpsys notification --noredact').split('\n').filter((l) => /android\.title=|android\.text=/.test(l) && /Wizyta|Audi/.test(l)).slice(0, 3);
sh('shell cmd statusbar expand-notifications'); await wait(2500); sh('shell screencap -p /sdcard/w3.png'); sh('pull /sdcard/w3.png out/8-powiadomienie.png'); sh('shell cmd statusbar collapse'); await wait(1000);
out.wierszListy = await tap('Ubezpieczenie OC'); await wait(1500); out.poDotknieciu = sh('shell dumpsys activity activities').split('\n').find((l) => /topResumedActivity/.test(l))?.trim();
sh('shell am start -W -n pl.jarex.autodziennik/.MainActivity'); await wait(3000);
out.dodajWidget = await send({ id: 'g', type: 'pin', data: 'auto' }).catch((e) => String(e)); await wait(3000); sh('shell screencap -p /sdcard/w4.png'); sh('pull /sdcard/w4.png out/9-dodaj.png'); sh('shell input keyevent 4'); await wait(1500);
out.uprawnienia = sh('shell dumpsys package pl.jarex.autodziennik').split('\n').filter((l) => /^\s+android\.permission\.[A-Z_]+$/.test(l)).map((l) => l.trim().slice(19)).join(' ');
out.wskazana = await send({ id: 'h', type: 'share', name: 'pytanie.jpg', mime: 'image/jpeg', data: image, text: 'Pytanie próbne', app: 'com.google.android.googlequicksearchbox' }); await wait(4000); out.wskazanaOkno = sh('shell dumpsys activity activities').split('\n').find((l) => /topResumedActivity/.test(l))?.trim(); sh('shell input keyevent 4'); await wait(1500);
out.brak = await send({ id: 'i', type: 'share', name: 'pytanie.jpg', mime: 'image/jpeg', data: image, text: 'Pytanie próbne', app: 'com.openai.chatgpt' }); await wait(3000); out.brakOkno = sh('shell dumpsys activity activities').split('\n').find((l) => /topResumedActivity/.test(l))?.trim(); sh('shell input keyevent 4'); await wait(1500);
out.praca = sh('shell cmd jobscheduler run -f pl.jarex.autodziennik 1'); await wait(9000); out.wTle = sh('shell dumpsys jobscheduler').split('\n').filter((l) => /RUNNABLE|Executing|Running for/i.test(l) || /autodziennik.*Odswiez/.test(l)).slice(0, 5); await wait(36000); out.poPracy = sh('shell dumpsys jobscheduler').split('\n').filter((l) => /autodziennik/.test(l) && /(START|STOP)/.test(l)).slice(-4); out.bledy = sh('logcat -d').split('\n').filter((l) => /FATAL EXCEPTION|AndroidRuntime: (java|Caused)/.test(l)).slice(-5);
console.log(JSON.stringify(out, null, 1)); process.exit(0);
