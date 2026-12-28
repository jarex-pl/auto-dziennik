// Panel AI: dla administratora ustawienia wspólne dla wszystkich, dla pozostałych osób krótki stan.
// Wczytuje się dopiero po otwarciu. Wszystkie dane i uprawnienia sprawdza serwer.
import * as ai from './ai.js';

const REASON = { '': ['Dostępny', '#69f1cf'], minuta: ['Limit minuty', '#ffc177'], zajety: ['Przeciążony', '#ffc177'], dzien: ['Limit doby', '#ff8b89'], brak: ['Niedostępny u Google', '#ff8b89'], wylaczony: ['Wyłączony', '#8d9bac'] };
const FAULT = { przerwane: 'przerwane restartem serwera', klucz: 'klucz odrzucony', zajete: 'brak odpowiedzi', pusta: 'niepełna odpowiedź' };

export async function openAi(ui) {
  const { show, btn, ic, esc, notify, dlg, $, loc } = ui, $$ = (s) => [...document.querySelectorAll('#dialog ' + s)];
  let p = null, timer = 0, sending = false, test = '', open = new Set();
  show('Sztuczna inteligencja', '<div class="empty keep">Wczytuję…</div>');
  const mark = $('.sheetbody');
  let st; try { st = await ai.status(true); if (st.admin) p = await ai.call('/panel'); } catch (e) { if (mark.isConnected) show('Sztuczna inteligencja', '<div class="stack keep"><div class="obs"><b>Serwer AI nie odpowiada</b>' + esc(ai.message(e)) + '</div>' + btn('aikey', 'Spróbuj ponownie') + '</div>'); return; }
  if (!mark.isConnected) return;
  if (!st.admin) return show('Sztuczna inteligencja', '<div class="stack keep"><div class="obs' + (st.dostep && st.gotowy ? ' good' : '') + '">' + (st.dostep && st.gotowy ? ic('check', 26) : '') + '<div><b>' + (!st.gotowy ? 'Jeszcze nie działa' : st.dostep ? 'Możesz korzystać z AI' : 'Brak dostępu') + '</b>' + esc(!st.gotowy ? ai.ERRORS['brak-klucza'] : st.dostep ? 'Dziś: ' + st.uzyte + ' z ' + st.limit + ' pytań. Limit odnowi się ' + ai.when(st.odnowienie) + '.' : ai.ERRORS.uprawnienia) + '</div></div><p class="caption">Rozpoznaje kontrolki i części oraz odczytuje paragony, faktury i polisy. Zdjęcie trafia do Google tylko po naciśnięciu przycisku.</p>' + btn('account', 'Gotowe', 'ghost') + '</div>');

  const S = () => p.ustawienia, name = (id) => S().modele.find((m) => m.id === id)?.nazwa || id;
  const bar = (label, n, max) => '<div class="meter"><span>' + label + '</span><i><u style="width:' + Math.min(100, n / max * 100) + '%"' + (n >= max ? ' class="full"' : n >= max * 0.8 ? ' class="near"' : '') + '></u></i><b>' + loc(n) + ' / ' + loc(max) + '</b></div>';
  const chips = (act, list, cur) => '<div class="wrap marks">' + list.map(([v, t]) => btn(act + '-' + v, t, 'chip' + (v === cur ? ' sel' : ''))).join('') + '</div>';
  const check = (key, label, on) => '<label class="check"><input type="checkbox" data-set="' + key + '"' + (on ? ' checked' : '') + '>' + label + '</label>';
  const select = (key, label, cur) => '<label class="field">' + label + '<span class="sel"><select data-set="' + key + '">' + S().modele.map((m) => '<option value="' + m.id + '"' + (m.id === cur ? ' selected' : '') + '>' + esc(m.nazwa) + '</option>').join('') + '</select>' + ic('down', 18) + '</span></label>';
  const number = (key, label, v, max) => '<label class="field">' + label + '<input type="number" inputmode="numeric" min="1" max="' + max + '" data-set="' + key + '" value="' + v + '"></label>';
  const time = (t) => new Date(t).toLocaleString('pl-PL', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

  const model = (m, i) => {
    const s = p.modele.find((x) => x.id === m.id), [label, color] = REASON[s.powod] || REASON[''];
    return '<div class="aimodel' + (m.wl ? '' : ' off') + '"><div class="row"><span class="nr">' + (i + 1) + '</span><div class="grow"><b>' + esc(m.nazwa) + '</b><small style="color:' + color + '">' + label + (s.od && s.powod && s.powod !== 'wylaczony' ? ' do ' + new Date(s.od).toLocaleTimeString('pl-PL', { hour: '2-digit', minute: '2-digit' }) : '') + (s.ok && s.ostatnio ? ' · ostatnio ' + (s.ms / 1000).toFixed(1).replace('.', ',') + ' s' : '') + '</small></div><label class="switch-ui"><input type="checkbox" role="switch" data-model="' + m.id + '"' + (m.wl ? ' checked' : '') + ' aria-label="Włącz ' + esc(m.nazwa) + '"><i></i></label></div>' +
      bar('Minuta', s.minuta, m.rpm) + bar('Doba', s.dzien, m.rpd) + '<div class="row tools">' + btn('up-' + i, ic('down', 17), 'chip flip', 'Wyżej: ' + m.nazwa) + btn('down-' + i, ic('down', 17), 'chip', 'Niżej: ' + m.nazwa) + btn('limits-' + i, 'Limity', 'chip' + (open.has(m.id) ? ' sel' : '')) + btn('try-' + i, 'Wypróbuj', 'chip') + '</div>' +
      (open.has(m.id) ? '<div class="two">' + number('rpm:' + m.id, 'Zapytań na minutę', m.rpm, 10000) + number('rpd:' + m.id, 'Zapytań na dobę', m.rpd, 1000000) + '</div>' : '') + '</div>';
  };
  function draw() {
    const s = S(), top = dlg.scrollTop, group = (t, html, sub = '') => '<section><h3>' + t + '</h3>' + (sub ? '<p class="caption">' + sub + '</p>' : '') + html + '</section>';
    show('Sztuczna inteligencja', '<div class="stack keep aipanel">' +
      '<div class="obs' + (p.klucz ? ' good' : '') + '">' + (p.klucz ? ic('check', 26) : '') + '<div><b>' + (p.klucz ? 'Serwer działa' : 'Brakuje klucza Google') + '</b>' + (p.klucz ? 'Dziś ' + loc(p.analizy) + ' analiz, ' + loc(p.zapytania) + ' zapytań do Google.' + (p.kolejka + p.dzialaja ? ' W toku: ' + p.dzialaja + ', w kolejce: ' + p.kolejka + '.' : '') + ' Limity odnowią się ' + ai.when(p.odnowienie) + '.' : 'Dodaj sekret GEMINI_KEY w Cloudflare. Klucza nie da się wpisać ani odczytać w aplikacji.') + '</div></div>' +
      btn('test', ic('restore', 19) + 'Testuj połączenie', 'ghost') + (test ? '<div class="note" id="testout" role="status">' + test + '</div>' : '') +
      group('Wybór modelu', chips('mode', [['auto', 'Automatyczny'], ['reczny', 'Ręczny']], s.tryb) + (s.tryb === 'reczny' ? select('reczny', 'Używaj modelu', s.reczny) + check('zapasowe', 'Gdy nie odpowiada, użyj zapasowych', s.zapasowe) : '<p class="caption">AutoDziennik pyta modele po kolei z listy poniżej. Gdy jeden nie działa albo skończył mu się limit, od razu przechodzi do następnego.</p>')) +
      group('Modele i kolejność', '<div class="panel models">' + s.modele.map(model).join('') + '</div>', 'Liczniki są <b>szacunkowe</b>: liczy je AutoDziennik dla wszystkich użytkowników razem. Google nie podaje aplikacjom, ile zapytań zostało.') +
      group('Trudne zdjęcia', select('trudne', 'Dokładny model', s.trudne) + check('autoTrudne', 'Nieczytelne dokumenty sprawdzaj nim od razu', s.autoTrudne), 'Ten model ma mały limit, więc zwykłe pytania dostaje jako ostatni.') +
      group('Kto może korzystać', chips('access', [['admin', 'Tylko ja'], ['wszyscy', 'Wszyscy']], s.dostep) + (s.dostep === 'wszyscy' ? number('naOsobe', 'Pytań na osobę dziennie', s.naOsobe, 1000) : '') + '<p class="caption">Regulamin Google wymaga planu płatnego, gdy aplikację z Gemini udostępnia się innym osobom w Unii. AutoDziennik nigdy nie włącza płatności sam.</p>' +
        (p.osoby.length ? '<div class="panel">' + p.osoby.map((o, i) => '<div class="person"><span class="avatar">' + esc((o.imie || o.email || '?')[0].toUpperCase()) + '</span><div class="grow"><b>' + esc(o.imie || o.email) + '</b><small>' + esc(o.email) + ' · dziś ' + o.dzis + '</small></div>' + (o.admin ? '<small>administrator</small>' : btn('block-' + i, o.blokada ? 'Odblokuj' : 'Zablokuj', 'chip' + (o.blokada ? ' sel' : ''))) + '</div>').join('') + '</div>' : '')) +
      group('Pamięć wyników', '<div class="two">' + number('pamietaj', 'Pamiętaj przez (dni)', s.pamietaj, 365) + '<div class="field">Wyczyść pamięć' + btn('clear', 'Usuń ' + loc(p.pamiec.ile), 'ghost') + '</div></div>', 'To samo zdjęcie nie jest wysyłane do Google drugi raz. Zapisane wyniki: ' + loc(p.pamiec.ile) + ', oszczędzone zapytania: ' + loc(p.pamiec.oszczedzone) + '.') +
      group('Historia błędów', p.bledy.length ? '<div class="panel faults">' + p.bledy.slice(0, open.has('*') ? 40 : 6).map((b) => '<div><b>' + esc(name(b.model).replace('Gemini ', '')) + ' · ' + esc(FAULT[b.wynik] || b.wynik) + '</b><small>' + time(b.kiedy) + (b.opis ? ' · ' + esc(b.opis.slice(0, 140)) : '') + '</small></div>').join('') + '</div>' + (p.bledy.length > 6 && !open.has('*') ? btn('allfaults', 'Pokaż wszystkie (' + p.bledy.length + ')', 'mutebtn') : '') + (p.modele.some((m) => ['zajety', 'minuta', 'dzien', 'brak'].includes(m.powod)) ? btn('resume', 'Zakończ przerwy modeli', 'ghost') : '') : '<p class="caption">Brak błędów w ostatnich 14 dniach.</p>') +
      '</div>');
    dlg.scrollTop = top; bind();
  }
  const update = (n) => { p = n; draw(); };
  /** Zapisuje na serwerze. Zmiana działa od razu u wszystkich. */
  async function save(patch) {
    if (sending) return; sending = true;
    try { p = await ai.call('/panel', { method: 'PUT', body: { ...S(), ...patch } }); ai.forget(); notify('Zapisano dla wszystkich'); }
    catch (e) { if (e.data?.panel) { p = e.data.panel; notify('Ustawienia zmieniono w innym oknie. Wczytałem aktualne.'); } else notify(ai.message(e)); }
    finally { sending = false; if (dlg.open && $('.aipanel')) draw(); }
  }
  const models = (f) => save({ modele: f(S().modele.map((m) => ({ ...m }))) });
  const act = async (path, body) => { try { update(await ai.call(path, { method: 'POST', body })); } catch (e) { notify(ai.message(e)); } };
  function bind() {
    const on = (a, f) => { const b = $('[data-a="' + a + '"]'); if (b) b.onclick = f; };
    on('mode-auto', () => save({ tryb: 'auto' })); on('mode-reczny', () => save({ tryb: 'reczny' })); on('access-admin', () => save({ dostep: 'admin' })); on('access-wszyscy', () => save({ dostep: 'wszyscy' }));
    S().modele.forEach((m, i) => {
      const move = (d) => () => models((l) => { [l[i], l[i + d]] = [l[i + d], l[i]]; return l; });
      on('up-' + i, move(-1)); on('down-' + i, move(1)); $('[data-a="up-' + i + '"]').disabled = !i; $('[data-a="down-' + i + '"]').disabled = i === S().modele.length - 1;
      on('limits-' + i, () => { open.has(m.id) ? open.delete(m.id) : open.add(m.id); draw(); });
      on('try-' + i, async () => { test = 'Pytam ' + esc(m.nazwa) + '…'; draw(); $('#testout').scrollIntoView({ block: 'center' }); let r; try { r = await ai.call('/test', { method: 'POST', body: { model: m.id } }); } catch (e) { r = { opis: ai.message(e) }; } test = esc(m.nazwa) + ': ' + (r.ok ? '<b>działa</b>, ' + (r.ms / 1000).toFixed(1).replace('.', ',') + ' s' : '<b>nie działa</b>. ' + esc((r.status ? 'Kod ' + r.status + '. ' : '') + (r.opis || r.blad || ''))); try { p = await ai.call('/panel'); } catch { /* zostają poprzednie liczniki */ } if ($('.aipanel')) draw(); });
    });
    on('test', async () => { test = 'Sprawdzam klucz i modele…'; draw(); try { const r = await ai.call('/test', { method: 'POST', body: {} }); if (r.panel) p = r.panel; test = r.blad === 'brak-klucza' ? ai.ERRORS['brak-klucza'] : r.blad === 'klucz' ? '<b>Google odrzucił klucz.</b> Wklej poprawny w Cloudflare.' : '<b>' + (r.ok ? 'Klucz działa.' : 'Brak połączenia z Google.') + '</b> Nie zużyto limitu.<ul class="changes">' + S().modele.map((m) => '<li>' + esc(m.nazwa) + ': ' + (r.modele[m.id] === 200 ? 'dostępny' : r.modele[m.id] === 404 ? 'niedostępny dla tego projektu' : 'błąd ' + (r.modele[m.id] || 'połączenia')) + '</li>').join('') + '</ul>'; } catch (e) { test = esc(ai.message(e)); } if ($('.aipanel')) draw(); });
    on('clear', () => act('/pamiec', {})); on('resume', () => act('/przerwy', {})); on('allfaults', () => { open.add('*'); draw(); });
    p.osoby.forEach((o, i) => on('block-' + i, () => act('/osoba', { uid: o.uid, blokada: !o.blokada })));
    $$('[data-model]').forEach((x) => { x.onchange = () => models((l) => { l.find((m) => m.id === x.dataset.model).wl = x.checked; return l; }); });
    $$('[data-set]').forEach((x) => { x.onchange = () => {
      const [k, id] = x.dataset.set.split(':'), v = x.type === 'checkbox' ? x.checked : x.type === 'number' ? Math.round(+x.value) : x.value;
      if (x.type === 'number' && !(v >= 1 && v <= +x.max)) { notify('Wpisz liczbę od 1 do ' + loc(+x.max)); return draw(); }
      id ? models((l) => { l.find((m) => m.id === id)[k] = v; return l; }) : save({ [k]: v });
    }; });
  }
  draw();
  // Liczniki odświeżają się same, dopóki panel jest widoczny i nikt w nim nie pisze.
  timer = setInterval(async () => { if (!$('.aipanel')) return clearInterval(timer); if (document.hidden || sending || document.activeElement?.matches('#dialog input[type=number], #dialog select')) return; try { const n = await ai.call('/panel'); if ($('.aipanel') && !sending) update(n); } catch { /* następna próba za chwilę */ } }, 15000);
  dlg.addEventListener('close', () => clearInterval(timer), { once: true });
}
