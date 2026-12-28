// „Co to jest?” i odczyt dokumentów: zdjęcie, zaznaczenie palcem i odpowiedź dla konkretnego auta.
// Ten plik wczytuje się dopiero po otwarciu tej funkcji. Zdjęcie opuszcza telefon wyłącznie po naciśnięciu przycisku.
import { AI_URL } from './config.js';
import * as ai from './ai.js';

const GIVE_UP = 100000;
const LEVEL = {
  stop: ['Zatrzymaj się', '#ff8b89'],
  serwis: ['Jedź ostrożnie do warsztatu', '#ffc177'],
  uwaga: ['Sprawdź w najbliższym czasie', '#ead67a'],
  info: ['Nic pilnego', '#69f1cf']
};
const SURE = { wysoka: 'Rozpoznanie pewne', srednia: 'Rozpoznanie prawdopodobne', niska: 'Rozpoznanie niepewne' };
// Aplikacje, do których można przenieść pytanie: nazwa, opis, strona, nazwa pakietu na Androidzie.
const APPS = {
  chatgpt: ['ChatGPT', 'Zdjęcie i pytanie', 'https://chatgpt.com/', 'com.openai.chatgpt'],
  gemini: ['Gemini', 'Zdjęcie i pytanie', 'https://gemini.google.com/app', 'com.google.android.apps.bard'],
  copilot: ['Copilot', 'Zdjęcie i pytanie', 'https://copilot.microsoft.com/', 'com.microsoft.copilot'],
  google: ['Google', 'Wyszukiwanie zdjęciem', 'https://lens.google.com/', 'com.google.android.googlequicksearchbox']
};
/** Otwiera funkcję. ui: narzędzia z app.js. doc: od razu odczyt dokumentu. */
export function openScan(ui, car, doc = false) {
  const { show, btn, ic, esc, notify, dlg, $, row } = ui;
  let pic = null, mark = null, note = '', busy = null, st = null;
  if (AI_URL) ai.status().then((s) => { st = s; }).catch(() => {});
  const drop = () => { if (pic) URL.revokeObjectURL(pic.url); pic = null; };
  // Zamknięcie okna przerywa pobieranie i zwalnia pamięć.
  dlg.addEventListener('close', () => { busy?.abort(); drop(); }, { once: true });

  const old = ui.droid && ui.droidVersion < 4;
  function start() {
    show(doc ? 'Odczytaj dokument' : 'Co to jest?', '<div class="stack keep">' + (AI_URL ? '<div class="wrap marks">' + btn('kind-part', 'Kontrolka lub część', 'chip' + (doc ? '' : ' sel')) + btn('kind-doc', 'Dokument', 'chip' + (doc ? ' sel' : '')) + '</div>' : '') + '<p class="note">' + (doc ? 'Zrób zdjęcie paragonu, faktury, polisy albo zaświadczenia z badania. Z odczytanych danych powstanie gotowy wpis.' : 'Zrób zdjęcie kontrolki, części albo komunikatu. Potem zaznacz palcem, o co pytasz.') + '</p>' +
      (old ? '' : btn('shot', ic('camera', 20) + 'Zrób zdjęcie')) + btn('gallery', ic('photo', 20) + 'Wybierz z galerii', old ? 'btn' : 'ghost') +
      '<input id="shot" type="file" accept="image/*" capture="environment" hidden><input id="gallery" type="file" accept="image/*" hidden><div class="error" id="error" role="alert"></div>' +
      '<p class="caption">' + (old ? 'Żeby robić zdjęcie prosto stąd, zainstaluj nową aplikację: Konto → Sprawdź aktualizacje. Na razie zrób zdjęcie aparatem i wybierz je z galerii.' : doc ? 'Połóż dokument płasko, w dobrym świetle i zmieść go w całości.' : 'Zatrzymaj auto, zanim zrobisz zdjęcie.') + '</p></div>', car.name, car);
    if (AI_URL) { $('[data-a=kind-part]').onclick = () => { doc = false; start(); }; $('[data-a=kind-doc]').onclick = () => { doc = true; start(); }; }
    for (const k of ['shot', 'gallery']) {
      const b = $('[data-a=' + k + ']'), i = $('#' + k);
      if (b) b.onclick = () => i.click();
      i.onchange = async () => {
        const f = i.files[0]; if (!f) return;
        $('#error').textContent = ''; b.disabled = true;
        try { const p = await load(f); if (!i.isConnected) return URL.revokeObjectURL(p.url); drop(); pic = p; mark = doc ? null : ring0(); doc ? document_() : marking(); }
        catch { if (i.isConnected) { $('#error').textContent = 'Nie udało się odczytać zdjęcia. Spróbuj innego.'; b.disabled = false; } }
      };
    }
  }

  /** Kółko na środku zdjęcia, gotowe do przesunięcia. */
  const ring0 = () => { const r = Math.max(pic.w, pic.h) * 0.07; return { x: 0.5, y: 0.5, rx: r / pic.w, ry: r / pic.h }; };
  const ring = () => (mark ? '<ellipse cx="' + mark.x * 100 + '" cy="' + mark.y * 100 + '" rx="' + mark.rx * 100 + '" ry="' + mark.ry * 100 + '"/>' : '');
  const view = (cls = '') => '<div class="scanpic ' + cls + '"><img alt="Twoje zdjęcie" src="' + pic.url + '" width="' + pic.w + '" height="' + pic.h + '"><svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">' + ring() + '</svg></div>';

  function marking() {
    show('Zaznacz, o co pytasz', '<div class="stack keep"><p class="caption">Przesuń kółko palcem na kontrolkę lub część. Kropka zmienia jego rozmiar. Możesz też zakreślić nowe miejsce.</p>' + view() +
      '<div class="wrap marks">' + btn('less', ic('minus', 18) + 'Mniejsze', 'chip') + btn('more', ic('plus', 18) + 'Większe', 'chip') + btn('nomark', '', 'chip') + '</div>' +
      '<label class="field">Co się dzieje? (opcjonalnie)<input name="uwagi" maxlength="200" placeholder="np. zapaliła się podczas jazdy" value="' + esc(note) + '"></label>' +
      '<div class="savebar">' + btn('again', ic('camera', 21), 'ghost', 'Inne zdjęcie') + btn('next', 'Dalej') + '</div></div>', car.name, car);
    const box = $('.scanpic'), svg = $('.scanpic svg'), input = $('[name=uwagi]'), dot = document.createElement('i');
    dot.className = 'grip'; box.append(dot);
    const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), long = Math.max(pic.w, pic.h);
    const fit = () => { mark.rx = clamp(mark.rx, long * 0.02 / pic.w, 0.5); mark.ry = clamp(mark.ry, long * 0.02 / pic.h, 0.5); mark.x = clamp(mark.x, 0, 1); mark.y = clamp(mark.y, 0, 1); };
    const draw = () => {
      svg.innerHTML = ring(); dot.hidden = !mark; $('[data-a=nomark]').textContent = mark ? 'Usuń' : 'Dodaj kółko';
      for (const k of ['less', 'more']) $('[data-a=' + k + ']').disabled = !mark;
      if (mark) { dot.style.left = clamp(mark.x + mark.rx * 0.707, 0, 1) * 100 + '%'; dot.style.top = clamp(mark.y + mark.ry * 0.707, 0, 1) * 100 + '%'; }
    };
    const at = (e) => { const r = box.getBoundingClientRect(); return [clamp((e.clientX - r.left) / r.width, 0, 1), clamp((e.clientY - r.top) / r.height, 0, 1), r]; };
    let mode = '', path = [], from = null;
    box.onpointerdown = (e) => {
      if (mode) return; box.setPointerCapture(e.pointerId);
      const [x, y, r] = at(e), near = (a, b, px) => Math.hypot((x - a) * r.width, (y - b) * r.height) < px;
      // Małe kółko też da się złapać palcem: obszar dotyku ma co najmniej 26 pikseli.
      const inside = mark && Math.hypot((x - mark.x) * r.width / Math.max(26, mark.rx * r.width), (y - mark.y) * r.height / Math.max(26, mark.ry * r.height)) <= 1, small = mark && Math.min(mark.rx * r.width, mark.ry * r.height) < 30;
      const grip = mark && near(parseFloat(dot.style.left) / 100, parseFloat(dot.style.top) / 100, small ? 14 : 24);
      mode = grip ? 'size' : inside ? 'move' : 'draw'; from = { x, y, m: mark && { ...mark } }; path = [[x, y]]; box.classList.toggle('moving', mode === 'move');
    };
    box.onpointermove = (e) => {
      if (!mode) return; const [x, y] = at(e);
      if (mode === 'move') { mark.x = from.m.x + x - from.x; mark.y = from.m.y + y - from.y; fit(); draw(); }
      else if (mode === 'size') { mark.rx = Math.abs(x - mark.x) / 0.707; mark.ry = Math.abs(y - mark.y) / 0.707; fit(); draw(); }
      else { path.push([x, y]); dot.hidden = true; svg.innerHTML = '<polyline points="' + path.map(([a, b]) => (a * 100).toFixed(1) + ',' + (b * 100).toFixed(1)).join(' ') + '"/>'; }
    };
    box.onpointercancel = () => { if (mode) mark = from.m; mode = ''; box.classList.remove('moving'); draw(); };
    box.onpointerup = () => {
      if (mode === 'draw') {
        const xs = path.map((p) => p[0]), ys = path.map((p) => p[1]), [x1, x2, y1, y2] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
        if ((x2 - x1) * pic.w < long * 0.03 && (y2 - y1) * pic.h < long * 0.03) mark = { ...(mark || ring0()), x: x1, y: y1 }; // dotknięcie przenosi kółko
        else mark = { x: (x1 + x2) / 2, y: (y1 + y2) / 2, rx: (x2 - x1) / 2, ry: (y2 - y1) / 2 };
        fit();
      }
      mode = ''; box.classList.remove('moving'); draw();
    };
    const scale = (k) => () => { mark.rx *= k; mark.ry *= k; fit(); draw(); };
    $('[data-a=less]').onclick = scale(0.8); $('[data-a=more]').onclick = scale(1.25);
    $('[data-a=nomark]').onclick = () => { mark = mark ? null : ring0(); draw(); };
    input.oninput = () => { note = input.value.trim(); };
    $('[data-a=again]').onclick = start; $('[data-a=next]').onclick = () => choose();
    draw();
  }

  /** Podgląd dokumentu przed wysłaniem. */
  function document_(message = '', detail = '') {
    show('Odczytaj dokument', '<div class="stack keep">' + view('small doc') + (message ? '<div class="error" id="error" role="alert">' + esc(message) + (detail ? '<small>' + esc(detail.slice(0, 220)) + '</small>' : '') + '</div>' : '<div id="error" hidden></div>') +
      '<p class="caption">Po naciśnięciu „Odczytaj” zdjęcie trafi przez serwer AutoDziennika do Google. Zakryj numery kart i PESEL, jeśli są widoczne.</p><div class="savebar">' + btn('again', ic('camera', 21), 'ghost', 'Inne zdjęcie') + btn('read', 'Odczytaj') + '</div></div>', car.name, car);
    $('[data-a=again]').onclick = start; $('[data-a=read]').onclick = () => run();
  }

  /** Przed każdym pytaniem użytkownik sam wybiera: odpowiedź tutaj albo w innej aplikacji. */
  function choose(message = '', detail = '') {
    const can = AI_URL && (!st || st.dostep && st.gotowy), sub = !st ? 'Zwykle kilka sekund' : !st.gotowy ? ai.ERRORS['brak-klucza'] : !st.dostep ? ai.ERRORS.uprawnienia : !st.wolne ? 'Dzisiejszy limit Google jest wyczerpany. Odnowi się ' + ai.when(st.odnowienie) + '.' : st.limit ? 'Dziś: ' + st.uzyte + ' z ' + st.limit + ' pytań' : 'Bez opłat, zwykle kilka sekund';
    show('Gdzie zadać pytanie?', '<div class="stack keep">' + (message ? '<div class="error" id="error" role="alert">' + esc(message) + (detail ? '<small>Odpowiedzi Google: ' + esc(detail.slice(0, 220)) + '</small>' : '') + '</div>' + (can ? btn('retry', 'Spróbuj ponownie tutaj') : '') : '<div id="error" hidden></div>') +
      (AI_URL ? '<div><h3>Tutaj, w AutoDzienniku</h3><div class="panel">' + row('here', 'scan', 'Sprawdź tutaj', esc(sub)) + '</div></div>' : '') +
      '<div><h3>W innej aplikacji</h3><p class="caption">Przeniesiemy zdjęcie i gotowe pytanie. Wystarczą bezpłatne wersje.</p><div class="panel">' + Object.entries(APPS).map(([k, [n, sub]]) => row('to-' + k, 'out', n, sub)).join('') + (ui.droid || navigator.share ? row('to-any', 'users', 'Inna aplikacja', 'Wybierz z listy telefonu') : '') + '</div></div>' +
      btn('back', 'Wróć do zaznaczania', 'ghost') + '</div>', car.name, car);
    $('[data-a=back]').onclick = marking; if ($('[data-a=retry]')) $('[data-a=retry]').onclick = () => run();
    if (AI_URL) { $('[data-a=here]').disabled = !can; $('[data-a=here]').onclick = () => run(); }
    for (const k of [...Object.keys(APPS), 'any']) { const b = $('[data-a=to-' + k + ']'); if (b) b.onclick = async () => { b.disabled = true; try { await elsewhere(APPS[k]); } catch { notify('Nie udało się przenieść pytania. Spróbuj ponownie.'); } finally { b.disabled = false; } }; }
  }

  const back = (...a) => (doc ? document_(...a) : choose(...a));
  async function run(exact = false) {
    if (!navigator.onLine) return back(ai.ERRORS.offline);
    const ctl = new AbortController(); busy = ctl;
    show(doc ? 'Odczytuję…' : 'Sprawdzam…', '<div class="stack keep">' + view('busy') + '<div class="note center" role="status" id="live">Wysyłam zdjęcie…</div>' + btn('stop', 'Przerwij', 'ghost') + '</div>', car.name, car);
    $('[data-a=stop]').onclick = () => { ctl.abort(); back(); };
    let late = false, named = false; const live = $('#live'), timer = setTimeout(() => { late = true; ctl.abort(); }, GIVE_UP), say = (t) => { if (!named) live.textContent = t; };
    const progress = (e) => {
      if (e.typ === 'czesc') { named = true; live.innerHTML = '<h3>' + esc(e.nazwa) + '</h3>' + esc(e.coTo) + '<small>Kończę odpowiedź…</small>'; return; }
      if (e.typ === 'model') { named = false; say(e.proba > 1 ? 'Poprzedni model nie odpowiedział. Pytam ' + e.model + '…' : 'Analizuje ' + e.model + '…'); }
      else if (e.typ === 'kolejka') say('Czekasz w kolejce, miejsce ' + e.miejsce + '…');
      else if (e.typ === 'czekam') { named = false; say('Modele są zajęte. Ponowna próba za ' + e.sekundy + ' s…'); }
      else if (e.typ === 'dokladniej') say('Zdjęcie jest mało czytelne. Sprawdza je dokładniejszy ' + e.model + '…');
    };
    try {
      const images = doc ? [await jpeg(pic, 1600, 0.8)] : [await jpeg(pic, 960, 0.74, mark)]; if (mark) images.push(await jpeg(pic, 640, 0.84, null, mark));
      const r = await ai.analyse({ typ: doc ? 'dokument' : 'czesc', auto: { nazwa: car.name, rocznik: car.year, silnik: car.engine, km: ui.km }, uwagi: doc ? '' : note, zaznaczone: !!mark, dokladnie: exact, obrazy: images }, ctl.signal, progress);
      if (busy !== ctl || ctl.signal.aborted) return;
      if (st?.limit && !r.zPamieci) st.uzyte++; doc ? docResult(r, exact) : result(r, exact);
    } catch (e) {
      if (busy !== ctl || (ctl.signal.aborted && !late) || !dlg.open) return;
      ai.forget(); back(late ? ai.ERRORS.time : ai.message(e), late ? '' : e.detail);
    } finally { clearTimeout(timer); if (busy === ctl) busy = null; }
  }
  const source = (r) => '<p class="caption">' + (r.zPamieci ? 'Wynik z pamięci z ' + new Date(r.zPamieci).toLocaleDateString('pl-PL', { day: 'numeric', month: 'long' }) + ', bez zużycia limitu. ' : '') + 'Model: ' + esc(r.model) + '.</p>';

  function result(r, exact) {
    const a = r.wynik, [label, color] = LEVEL[a.pilnosc], part = (title, html) => (html ? '<div><h3>' + title + '</h3>' + html + '</div>' : ''), p = (t) => (t ? '<p class="note">' + esc(t) + '</p>' : ''), l = (tag, x) => (x.length ? '<' + tag + ' class="changes">' + x.map((t) => '<li>' + esc(t) + '</li>').join('') + '</' + tag + '>' : '');
    show(esc(a.nazwa), '<div class="stack keep scanres">' + view('small') + '<div class="obs level" style="--c:' + color + '"><b>' + label + '</b>' + esc(a.jazda) + '</div>' +
      part('Co to jest', p(a.coTo)) + part('Możliwe przyczyny', l('ol', a.przyczyny)) + part('Co zrobić', l('ol', a.kroki)) + part('W tym aucie', p(a.model)) +
      '<div class="obs"><b>' + SURE[a.pewnosc] + '</b>' + (a.zdjecie ? esc(a.zdjecie) + ' ' : '') + 'To podpowiedź automatu i może się mylić. Potwierdź ją w instrukcji auta albo u mechanika.</div>' + source(r) +
      (exact || r.dokladny ? '' : btn('exact', ic('scan', 20) + 'Sprawdź dokładniej', 'ghost')) + btn('back', 'Zmień zaznaczenie lub dopytaj', 'ghost') + '<div class="savebar">' + btn('again', ic('camera', 21), 'ghost', 'Inne zdjęcie') + btn('keep', 'Zapisz do historii') + '</div></div>', car.name, car);
    if ($('[data-a=exact]')) $('[data-a=exact]').onclick = () => run(true);
    $('[data-a=back]').onclick = () => marking(); $('[data-a=again]').onclick = start;
    $('[data-a=keep]').onclick = () => {
      const text = [a.coTo, label + '. ' + a.jazda, a.przyczyny.length ? 'Możliwe przyczyny: ' + a.przyczyny.join('; ') : '', a.kroki.length ? 'Co zrobić: ' + a.kroki.join('; ') : ''].filter(Boolean).join('\n');
      ui.save({ t: 'warn', title: a.nazwa.slice(0, 60), note: text.length > 800 ? text.slice(0, 797) + '…' : text, cost: '0' });
    };
  }

  /** Odczytane pola. Trafiają do formularza wpisu, więc przed zapisem można wszystko poprawić. */
  function docResult(r, exact) {
    const a = r.wynik, f = (n, v) => '<div class="docrow"><span>' + n + '</span>' + (v ? '<b>' + esc(v) + '</b>' : '<i>nie odczytano</i>') + '</div>', until = ['shield', 'calendar', 'parking'].includes(a.rodzaj);
    const poor = a.czytelnosc === 'slaba' || a.pewnosc === 'niska';
    show(esc(a.tytul || 'Odczytany dokument'), '<div class="stack keep scanres">' + view('small doc') + (poor ? '<div class="obs level" style="--c:#ffc177"><b>Zdjęcie jest mało czytelne</b>Porównaj odczyt z dokumentem.' + (a.brakuje.length ? ' Brakuje: ' + esc(a.brakuje.join(', ')) + '.' : '') + '</div>' : '') +
      '<div class="panel docs">' + f('Rodzaj', ui.types[a.rodzaj][0]) + f('Data', a.data && ui.dt(a.data)) + f('Kwota', a.kwota && ui.money(Math.round(a.kwota * 100))) + (a.przebieg ? f('Przebieg', ui.loc(a.przebieg) + ' km') : '') + (a.litry ? f('Ilość', ui.loc(a.litry, 2) + ' l') : '') + (until ? f('Ważne do', a.wazneDo && ui.dt(a.wazneDo)) : '') + (a.opis ? '<p class="caption">' + esc(a.opis) + '</p>' : '') + '</div>' + source(r) +
      (exact || r.dokladny ? '' : btn('exact', ic('scan', 20) + 'Odczytaj dokładniej', 'ghost')) + '<div class="savebar">' + btn('again', ic('camera', 21), 'ghost', 'Inne zdjęcie') + btn('keep', 'Sprawdź i dodaj wpis') + '</div></div>', car.name, car);
    if ($('[data-a=exact]')) $('[data-a=exact]').onclick = () => run(true); $('[data-a=again]').onclick = start;
    $('[data-a=keep]').onclick = () => ui.save({ t: a.rodzaj, title: a.tytul, note: a.opis, date: a.data, cost: a.kwota ? ui.loc(a.kwota, 2) : '', km: a.przebieg ? ui.loc(a.przebieg) : '', l: a.rodzaj === 'fuel' && a.litry ? String(a.litry).replace('.', ',') : '', until: until ? a.wazneDo : '' });
  }

  /** Zdjęcie z zaznaczeniem i gotowe pytanie trafiają do wybranej aplikacji. */
  async function elsewhere(app) {
    const text = 'Auto: ' + car.name + ', rocznik ' + car.year + (car.engine ? ', silnik ' + car.engine : '') + ', przebieg ' + ui.km + ' km. ' + (mark ? 'Na zdjęciu zaznaczyłem element różową elipsą.' : 'Rozpoznaj element na zdjęciu.') + (note ? ' Objawy: ' + note + '.' : '') + ' Napisz po polsku, co to jest i do czego służy, jakie są typowe przyczyny ściśle dla tego modelu, czy mogę jechać i co zrobić. Jeśli czegoś nie jesteś pewien, powiedz to.';
    const data = await jpeg(pic, 1600, 0.82, mark), name = 'AutoDziennik-pytanie.jpg', list = app && !(ui.droid && ui.droidVersion > 4) ? 'Wybierz na liście: ' + app[0] + '. ' : '';
    if (ui.droid) {
      await ui.toDroid({ type: 'copy', data: text });
      const ok = await ui.toDroid({ type: 'share', name, mime: 'image/jpeg', data, text, ...(app ? { app: app[3] } : {}) });
      notify(ok ? list + 'Pytanie jest skopiowane. Jeśli się nie pojawi, wklej je.' : 'Nie udało się przenieść pytania'); return;
    }
    const file = new File([Uint8Array.from(atob(data), (c) => c.charCodeAt(0))], name, { type: 'image/jpeg' });
    let copied = true; try { await navigator.clipboard.writeText(text); } catch { copied = false; }
    try { if (navigator.canShare?.({ files: [file] }) && matchMedia('(pointer:coarse)').matches) { notify(list + (copied ? 'Pytanie jest skopiowane.' : '')); return void await navigator.share({ files: [file], text }); } } catch (e) { if (e.name === 'AbortError') return; }
    const a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60000);
    show(app ? app[0] : 'Pytanie gotowe', '<div class="stack keep"><ol class="changes"><li>Zdjęcie jest w folderze Pobrane: ' + name + '.</li><li>' + (copied ? 'Pytanie jest skopiowane.' : 'Skopiuj pytanie poniżej.') + '</li><li>Dodaj zdjęcie i wklej pytanie.</li></ol><label class="field">Pytanie<textarea readonly rows="5">' + esc(text) + '</textarea></label>' + (app ? '<a class="btn aslink" href="' + app[2] + '" target="_blank" rel="noopener">Otwórz ' + app[0] + '</a>' : '') + btn('back', 'Wróć', 'ghost') + '</div>', car.name, car);
    $('[data-a=back]').onclick = () => choose();
  }
  start();
}

// ---------- zdjęcia ----------
const encode = (cv, q) => new Promise((ok, no) => cv.toBlob((b) => (b ? ok(b) : no(Error('jpeg'))), 'image/jpeg', q));
function canvas(w, h) { const cv = document.createElement('canvas'); cv.width = Math.max(1, Math.round(w)); cv.height = Math.max(1, Math.round(h)); return cv; }
/** Od razu zmniejsza zdjęcie z aparatu, żeby telefon nie trzymał w pamięci pełnego pliku. Znika też miejsce wykonania. */
async function load(file) {
  const src = URL.createObjectURL(file);
  try {
    const im = new Image(); im.src = src; await im.decode();
    const k = Math.min(1, 2400 / Math.max(im.naturalWidth, im.naturalHeight)), cv = canvas(im.naturalWidth * k, im.naturalHeight * k);
    cv.getContext('2d').drawImage(im, 0, 0, cv.width, cv.height);
    const out = { url: URL.createObjectURL(await encode(cv, 0.88)), w: cv.width, h: cv.height };
    cv.width = cv.height = 0; return out;
  } finally { URL.revokeObjectURL(src); }
}
/** JPEG w base64: całość (opcjonalnie z zaznaczeniem) albo powiększony wycinek wokół zaznaczenia. */
async function jpeg(pic, side, quality, mark, cut) {
  const im = new Image(); im.src = pic.url; await im.decode();
  let x = 0, y = 0, w = pic.w, h = pic.h;
  if (cut) {
    const half = Math.max(cut.rx * pic.w, cut.ry * pic.h) * 1.7, min = Math.max(pic.w, pic.h) * 0.05, r = Math.max(half, min);
    w = Math.min(pic.w, r * 2); h = Math.min(pic.h, r * 2);
    x = Math.min(pic.w - w, Math.max(0, cut.x * pic.w - w / 2)); y = Math.min(pic.h - h, Math.max(0, cut.y * pic.h - h / 2));
  }
  const k = Math.min(cut ? 2 : 1, side / Math.max(w, h)), cv = canvas(w * k, h * k), g = cv.getContext('2d');
  g.imageSmoothingQuality = 'high'; g.drawImage(im, x, y, w, h, 0, 0, cv.width, cv.height);
  if (mark) { g.strokeStyle = '#ff2fa8'; g.lineWidth = Math.max(3, side / 220); g.beginPath(); g.ellipse(mark.x * cv.width, mark.y * cv.height, mark.rx * cv.width, mark.ry * cv.height, 0, 0, Math.PI * 2); g.stroke(); }
  const blob = await encode(cv, quality); cv.width = cv.height = 0;
  return new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result.split(',')[1]); r.onerror = no; r.readAsDataURL(blob); });
}
