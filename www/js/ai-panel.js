// Panel sztucznej inteligencji: klucz, wybór modelu, limity, dostęp dla innych osób i historia błędów.
import * as ai from './ai.js';

const REASON = { '': ['Dostępny', '#69f1cf'], minuta: ['Limit minuty', '#ffc177'], zajety: ['Przeciążony', '#ffc177'], dzien: ['Limit doby', '#ff8b89'], brak: ['Niedostępny u Google', '#ff8b89'], wylaczony: ['Wyłączony', '#8d9bac'] };
/** Co oznacza błąd, po ludzku. Numer pochodzi od Google. */
const FAULT = { klucz: 'Google odrzucił klucz', zajete: 'Model nie odpowiedział na czas', pusta: 'Odpowiedź była niepełna', 400: 'Google nie przyjął tego pytania', 401: 'Google odrzucił klucz', 403: 'Google odrzucił klucz', 404: 'Model niedostępny dla tego klucza', 408: 'Model nie odpowiedział na czas', 429: 'Limit zapytań tego modelu był wyczerpany' };
const fault = (b) => FAULT[b.k] || (/^5/.test(b.k) ? 'Google było chwilowo przeciążone' : b.o || b.k);
const RULES = 'https://github.com/jarex-pl/auto-dziennik/blob/main/firestore.rules', CONSOLE = 'https://console.firebase.google.com/project/auto-dziennik-aec75/firestore/rules';

/** Wklejenie klucza Google. Sprawdzamy go od razu, bez zużycia limitu. */
export function keySheet(ui, after) {
  const { show, btn, esc, dlg, $, notify, ic } = ui, link = (href, text) => '<a class="ghost aslink" href="' + href + '"' + (ui.droid ? '' : ' target="_blank" rel="noopener"') + '>' + text + '</a>';
  show('Klucz Google', '<form class="stack" autocomplete="off"><p class="note">Zdjęcia rozpoznaje Gemini od Google. Potrzebny jest darmowy klucz, wklejasz go raz.</p><ol class="changes"><li>Otwórz stronę Google i zaloguj się.</li><li>Skopiuj klucz ikoną obok niego. Jeśli nie masz żadnego, wybierz „Create API key”.</li><li>Wróć tutaj, wklej klucz i sprawdź.</li></ol>' + link('https://aistudio.google.com/app/apikey', 'Otwórz stronę Google') +
    '<label class="field">Klucz<input type="password" name="klucz" autocomplete="off" spellcheck="false" maxlength="300" required></label><div class="obs"><b>Czy to jest płatne?</b>Nie, na planie „Free tier” jest tylko limit pytań. AutoDziennik nigdy nie włącza płatności. Klucza nie wysyłaj nikomu.</div>' +
    '<div class="error" id="error" role="alert"></div><div class="savebar"><button type="submit" class="btn">Sprawdź i zapisz</button></div></form>');
  const f = $('#dialog form'), b = f.querySelector('[type=submit]'), say = (t) => { $('#error').textContent = t; if (t) $('#error').scrollIntoView({ block: 'center' }); };
  f.onsubmit = async (e) => {
    e.preventDefault(); if (b.disabled) return; const key = f.elements.klucz.value.trim();
    if (key.length < 20 || /[^\x21-\x7e]/.test(key)) return say('To nie wygląda na klucz. Skopiuj go jeszcze raz w całości.');
    b.disabled = true; b.textContent = 'Sprawdzam…'; say('');
    const r = await ai.test(key); if (!f.isConnected) return;
    if (r.ok) { ai.me.own = true; await ai.save({ key }); notify('Klucz działa i jest zapisany'); after ? after() : openAi(ui); return; }
    say(r.code === 'klucz' ? 'Google odrzucił ten klucz. Skopiuj go jeszcze raz.' : ai.ERRORS[r.code] || 'Nie udało się sprawdzić klucza. Spróbuj ponownie.'); b.disabled = false; b.textContent = 'Sprawdź i zapisz';
  };
}

export async function openAi(ui) {
  const { show, btn, ic, esc, notify, dlg, $, loc } = ui, $$ = (s) => [...document.querySelectorAll('#dialog ' + s)];
  show('Sztuczna inteligencja', '<div class="empty keep">Wczytuję…</div>'); const mark = $('.sheetbody');
  await ai.load(true); await ai.counters(2500); if (!mark.isConnected) return; if (!ai.me.key) return keySheet(ui);
  const me = ai.me; let test = '', busy = false, help = false; const open = new Set();
  const bar = (label, n, max) => '<div class="meter"><span>' + label + '</span><i><u style="width:' + Math.min(100, n / max * 100) + '%"' + (n >= max ? ' class="full"' : n >= max * 0.8 ? ' class="near"' : '') + '></u></i><b>' + loc(n) + ' / ' + loc(max) + '</b></div>';
  const check = (key, label, on) => '<label class="check"><input type="checkbox" data-set="' + key + '"' + (on ? ' checked' : '') + '>' + label + '</label>';
  const select = (key, label, cur) => '<label class="field">' + label + '<span class="sel"><select data-set="' + key + '">' + me.set.modele.map((m) => '<option value="' + m.id + '"' + (m.id === cur ? ' selected' : '') + '>' + esc(m.nazwa) + '</option>').join('') + '</select>' + ic('down', 18) + '</span></label>';
  const number = (key, label, v, max) => '<label class="field">' + label + '<input type="number" inputmode="numeric" min="1" max="' + max + '" data-set="' + key + '" value="' + v + '"></label>';
  const toggle = (attr, on, label) => '<label class="switch-ui"><input type="checkbox" role="switch" ' + attr + (on ? ' checked' : '') + ' aria-label="' + esc(label) + '"><i></i></label>';
  const group = (t, html, sub = '') => '<section><h3>' + t + '</h3>' + (sub ? '<p class="caption">' + sub + '</p>' : '') + html + '</section>', name = (id) => me.set.modele.find((m) => m.id === id)?.nazwa || id;
  const model = (m, i, s) => { const [label, color] = REASON[s.why] || REASON[''];
    return '<div class="aimodel' + (m.wl ? '' : ' off') + '"><div class="row"><span class="nr">' + (i + 1) + '</span><div class="grow"><b>' + esc(m.nazwa) + '</b><small style="color:' + color + '">' + label + (s.why && s.until < Infinity ? ' do ' + new Date(s.until).toLocaleTimeString('pl-PL', { hour: '2-digit', minute: '2-digit' }) : '') + '</small></div>' + (me.own ? toggle('data-model="' + m.id + '"', m.wl, 'Włącz ' + m.nazwa) : '') + '</div>' + bar('Minuta', s.minute, m.rpm) + bar('Doba', s.day, m.rpd) +
      (me.own ? '<div class="row tools">' + btn('up-' + i, ic('down', 17), 'chip flip', 'Wyżej: ' + m.nazwa) + btn('down-' + i, ic('down', 17), 'chip', 'Niżej: ' + m.nazwa) + btn('limits-' + i, 'Limity', 'chip' + (open.has(m.id) ? ' sel' : '')) + btn('try-' + i, 'Wypróbuj', 'chip') + '</div>' + (open.has(m.id) ? '<div class="two">' + number('rpm:' + m.id, 'Zapytań na minutę', m.rpm, 10000) + number('rpd:' + m.id, 'Zapytań na dobę', m.rpd, 1000000) + '</div>' : '') : '') + '</div>'; };
  function draw() {
    const s = me.set, use = ai.usage(), total = Object.values(use).reduce((a, x) => a + x.day, 0), list = ai.errors(), people = ui.people(), top = dlg.scrollTop;
    for (const id of me.shared) if (!people.some((x) => x.uid === id)) people.push({ uid: id, name: 'Osoba bez wspólnego auta' });
    show('Sztuczna inteligencja', '<div class="stack keep aipanel"><div class="obs good">' + ic('check', 26) + '<div><b>' + (me.own ? 'Rozpoznawanie jest włączone' : 'Masz dostęp od: ' + esc(me.from)) + '</b>Dziś ' + loc(total) + ' zapytań do Google. Limity odnowią się ' + ai.when(ai.today().end) + '.</div></div>' +
      btn('test', ic('restore', 19) + 'Testuj połączenie', 'ghost') + (test ? '<div class="note" id="testout" role="status">' + test + '</div>' : '') +
      (me.own ? group('Kto ma dostęp', '<div class="panel"><div class="person"><span class="avatar">' + ic('user', 18) + '</span><div class="grow"><b>Ty</b><small>właściciel klucza</small></div></div>' + people.map((x) => '<div class="person"><span class="avatar">' + esc((x.name[0] || '?').toUpperCase()) + '</span><div class="grow"><b>' + esc(x.name) + '</b><small>' + (me.shared.includes(x.uid) ? 'może teraz korzystać' : 'bez dostępu') + '</small></div>' + toggle('data-person="' + esc(x.uid) + '"', me.shared.includes(x.uid), 'Dostęp: ' + x.name) + '</div>').join('') + '</div>' +
        (people.length ? '' : '<p class="caption">Tu pojawią się osoby, z którymi masz wspólne auto (Garaż → ⋮ → Wspólne auto).</p>') + (help || me.denied && people.length ? '<div class="obs"><b>Dostęp dla innych wymaga nowych reguł</b>Wklejasz je raz w Firebase. Dla Ciebie rozpoznawanie działa już teraz.<ol class="changes"><li>Otwórz reguły i skopiuj całość.</li><li>Otwórz Firebase, zastąp stary tekst i wybierz „Publish”.</li><li>Wróć i włącz dostęp jeszcze raz.</li></ol></div><div class="two"><a class="ghost aslink" href="' + RULES + '"' + (ui.droid ? '' : ' target="_blank" rel="noopener"') + '>Reguły</a><a class="ghost aslink" href="' + CONSOLE + '"' + (ui.droid ? '' : ' target="_blank" rel="noopener"') + '>Firebase</a></div>' : ''), 'Włączasz i wyłączasz, kiedy chcesz. Regulamin Google wymaga planu płatnego, gdy udostępniasz to innym w Unii.') : '') +
      (me.own ? group('Wybór modelu', '<div class="wrap marks">' + btn('mode-auto', 'Automatyczny', 'chip' + (s.tryb === 'auto' ? ' sel' : '')) + btn('mode-reczny', 'Ręczny', 'chip' + (s.tryb === 'reczny' ? ' sel' : '')) + '</div>' + (s.tryb === 'reczny' ? select('reczny', 'Używaj modelu', s.reczny) + check('zapasowe', 'Gdy nie odpowiada, użyj zapasowych', s.zapasowe) : '<p class="caption">AutoDziennik pyta modele po kolei z listy poniżej. Gdy jeden nie działa albo skończył mu się limit, od razu przechodzi do następnego.</p>')) : '') +
      group('Modele i limity', '<div class="panel models">' + s.modele.map((m, i) => model(m, i, use[m.id])).join('') + '</div>', 'Liczniki są <b>szacunkowe</b>: prowadzi je AutoDziennik' + (me.cloud ? ' wspólnie dla wszystkich z dostępem' : '') + '. Google nie podaje aplikacjom, ile zapytań zostało.') +
      (me.own ? group('Trudne zdjęcia', select('trudne', 'Dokładny model', s.trudne) + check('autoTrudne', 'Nieczytelne dokumenty sprawdzaj nim od razu', s.autoTrudne), 'Ten model ma mały limit, więc zwykłe pytania dostaje jako ostatni.') : '') +
      group('Historia błędów', list.length ? '<div class="panel faults">' + list.slice(0, open.has('*') ? 40 : 5).map((b) => '<div><b>' + esc(name(b.m).replace('Gemini ', '')) + (/^\d+$/.test(b.k) ? ' · ' + b.k : '') + '</b><small>' + new Date(b.t).toLocaleString('pl-PL', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) + ' · ' + esc(fault(b)) + '</small>' + (b.w ? '<small class="fine">Odpowiedział ' + esc(name(b.w).replace('Gemini ', '')) + '</small>' : b.w === '' ? '<small>Żaden model nie odpowiedział</small>' : '') + '</div>').join('') + '</div>' + (list.length > 5 && !open.has('*') ? btn('allfaults', 'Pokaż wszystkie (' + list.length + ')', 'mutebtn') : '') + (Object.values(use).some((x) => ['zajety', 'minuta', 'dzien', 'brak'].includes(x.why)) ? btn('resume', 'Zakończ przerwy modeli', 'ghost') : '') : '<p class="caption">Brak błędów.</p>', list.length ? 'Przeciążenie Google mija samo. Gdy jeden model nie odpowie, pytanie przejmuje następny.' : '') +
      group('Pamięć i klucz', (ai.kept() ? btn('kept', ic('book', 19) + 'Poprzednie odpowiedzi (' + loc(ai.kept()) + ')', 'ghost') : '') + (me.own ? btn('newkey', 'Zmień klucz', 'ghost') + btn('dropkey', 'Usuń klucz', 'ghost danger') : ''), 'To samo zdjęcie nie jest wysyłane do Google drugi raz.' + (me.own ? ' Osoba z dostępem mogłaby technicznie odczytać klucz, więc dawaj go tylko zaufanym, a w razie potrzeby zmień.' : '')) + '</div>');
    dlg.scrollTop = top; bind(use);
  }
  async function save(patch, said = 'Zapisano') { if (busy) return; busy = true; const need = !!patch.shared, ok = await ai.save(patch); busy = false; if (need && !ok) { help = me.denied; notify(me.denied ? 'Najpierw wklej nowe reguły w Firebase' : 'Brak połączenia z bazą. Spróbuj ponownie.'); } else { if (need) help = false; notify(said); } if ($('.aipanel')) draw(); }
  const setting = (x) => save({ set: { ...me.set, ...x } }), models = (f) => setting({ modele: f(me.set.modele.map((m) => ({ ...m }))) });
  function bind() {
    const on = (a, f) => { const b = $('[data-a="' + a + '"]'); if (b) b.onclick = f; };
    on('mode-auto', () => setting({ tryb: 'auto' })); on('mode-reczny', () => setting({ tryb: 'reczny' }));
    if (me.own) me.set.modele.forEach((m, i) => {
      const move = (d) => () => models((l) => { [l[i], l[i + d]] = [l[i + d], l[i]]; return l; }); on('up-' + i, move(-1)); on('down-' + i, move(1)); $('[data-a="up-' + i + '"]').disabled = !i; $('[data-a="down-' + i + '"]').disabled = i === me.set.modele.length - 1;
      on('limits-' + i, () => { open.has(m.id) ? open.delete(m.id) : open.add(m.id); draw(); });
      on('try-' + i, async () => { test = 'Pytam ' + esc(m.nazwa) + '…'; draw(); $('#testout').scrollIntoView({ block: 'center' }); const r = await ai.tryModel(m.id); test = esc(m.nazwa) + ': ' + (r.ok ? '<b>działa</b>, ' + (r.ms / 1000).toFixed(1).replace('.', ',') + ' s' : '<b>nie działa</b>. ' + esc((r.e.status ? 'Kod ' + r.e.status + '. ' : '') + (r.e.detail || ''))); if ($('.aipanel')) draw(); });
    });
    on('test', async () => { test = 'Sprawdzam klucz i modele…'; draw(); const r = await ai.test(); test = '<b>' + (r.ok ? 'Klucz działa.' : esc(ai.ERRORS[r.code] || 'Brak połączenia z Google.')) + '</b> Nie zużyto limitu.<ul class="changes">' + me.set.modele.map((m) => '<li>' + esc(m.nazwa) + ': ' + (r.models[m.id] === 200 ? 'dostępny' : r.models[m.id] === 404 ? 'niedostępny dla tego klucza' : 'błąd ' + (r.models[m.id] || 'połączenia')) + '</li>').join('') + '</ul>'; if ($('.aipanel')) draw(); });
    on('kept', () => import('./scan.js').then((m) => m.openKept(ui, null, draw))); on('resume', () => { ai.resumeAll(); draw(); }); on('allfaults', () => { open.add('*'); draw(); });
    on('newkey', () => keySheet(ui)); on('dropkey', async () => { await ai.forget(); dlg.close(); notify('Usunięto klucz'); });
    $$('[data-model]').forEach((x) => { x.onchange = () => models((l) => { l.find((m) => m.id === x.dataset.model).wl = x.checked; return l; }); });
    $$('[data-person]').forEach((x) => { x.onchange = () => save({ shared: x.checked ? [...me.shared, x.dataset.person] : me.shared.filter((u) => u !== x.dataset.person) }, x.checked ? 'Dostęp włączony' : 'Dostęp wyłączony'); });
    $$('[data-set]').forEach((x) => { x.onchange = () => {
      const [k, id] = x.dataset.set.split(':'), v = x.type === 'checkbox' ? x.checked : x.type === 'number' ? Math.round(+x.value) : x.value;
      if (x.type === 'number' && !(v >= 1 && v <= +x.max)) { notify('Wpisz liczbę od 1 do ' + loc(+x.max)); return draw(); }
      id ? models((l) => { l.find((m) => m.id === id)[k] = v; return l; }) : setting({ [k]: v });
    }; });
  }
  draw();
  // Liczniki odświeżają się same, dopóki panel jest widoczny i nikt w nim nie pisze.
  const timer = setInterval(async () => { if (!$('.aipanel')) return clearInterval(timer); if (document.hidden || busy || document.activeElement?.matches('#dialog input[type=number], #dialog select')) return; await ai.counters(); if ($('.aipanel') && !busy) draw(); }, 20000);
  dlg.addEventListener('close', () => clearInterval(timer), { once: true });
}
