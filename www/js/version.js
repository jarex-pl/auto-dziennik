// Numer wersji i historia aktualizacji. Nowe wydanie: dopisz wpis na górze i uruchom `npm run build`.
export const CHANGELOG = [
  { version: "1.11.0", date: "2027-01-01", changes: [
    "Sztuczna inteligencja: poprzednie odpowiedzi można otworzyć, przeczytać i zapisać do historii auta.",
    "Historia błędów po polsku. Widać, który model odpowiedział zamiast zajętego."
  ] },
  { version: "1.10.0", date: "2027-01-01", changes: [
    "Karta auta: kilka kompletów opon (letnie, zimowe, uniwersalne), każdy z własnym rozmiarem i ciśnieniem.",
    "Karta auta: firma i nazwa oleju oraz filtry oleju, paliwa, powietrza i kabinowy. Osobno oryginał i zamiennik."
  ] },
  { version: "1.9.1", date: "2027-01-01", changes: [
    "Poprawka: klawisz cofania działa tak samo na każdym telefonie. Zamyka okno, potem wraca do Garażu, a dopiero stamtąd zamyka aplikację."
  ] },
  { version: "1.9.0", date: "2027-01-01", changes: [
    "Karta auta: olej, opony, ciśnienie, kod lakieru, polisa i assistance w jednym miejscu. Stuknięcie kopiuje."
  ] },
  { version: "1.8.5", date: "2027-01-01", changes: [
    "Garaż: karta auta bez imion innych osób. Z kim dzielisz auto, sprawdzisz w menu z trzema kropkami."
  ] },
  { version: "1.8.4", date: "2027-01-01", changes: [
    "Na telefonie nazwa terminu i wpisu zajmuje całą szerokość wiersza.",
    "Przy aktualizacji widać, z której wersji na którą przechodzisz."
  ] },
  { version: "1.8.3", date: "2027-01-01", changes: [
    "Ekran auta: ostatnie wpisy i najbliższe terminy zajmują mniej miejsca.",
    "Ikona osoby przy imieniu: widać, kto dodał wpis we wspólnym aucie."
  ] },
  { version: "1.8.2", date: "2027-01-01", changes: [
    "Historia jest gęstsza: mniejsza czcionka i odstępy, więc na ekranie mieści się więcej wpisów."
  ] },
  { version: "1.8.1", date: "2027-01-01", changes: [
    "Długa nazwa i opis są widoczne w całości: pola same rosną, a opis po stuknięciu dostaje więcej miejsca.",
    "Mniejsza czcionka w polach formularzy."
  ] },
  { version: "1.8.0", date: "2027-01-01", changes: [
    "Przypomnienie możesz odłożyć, anulować albo oznaczyć jako wykonane.",
    "Naprawy mają stan: Naprawione albo Problem. Nierozwiązany problem widać na ekranie auta i w Garażu.",
    "Wykonanie można cofnąć: plan wraca z tą samą datą i opisem.",
    "Formularze podzielone na sekcje: Co, Kiedy i ile, Stan, Przypomnienie.",
    "Poprawka: opis i koszt wpisane w planie nie giną i przechodzą do wpisu."
  ] },
  { version: "1.7.2", date: "2026-12-28", changes: [
    "Przypomnienie we wpisie liczy się od terminu, który wpisałeś: wybierasz tylko, ile wcześniej, i widzisz konkretne dni.",
    "Na ekranie auta data terminu jest w drugim wierszu.",
    "Napisy nie prześwitują już pod górnym i dolnym paskiem."
  ] },
  { version: "1.7.1", date: "2026-12-28", changes: [
    "Numer VIN w danych auta. Widać go na ekranie auta, a dotknięcie go kopiuje.",
    "Niższe kafle z przebiegiem i kosztami."
  ] },
  { version: "1.7.0", date: "2026-12-28", changes: [
    "Zdjęcie paragonu, faktury lub polisy samo wypełnia wpis.",
    "Rozpoznawanie samo wybiera działający model Google, liczy limity i nie pyta drugi raz o to samo zdjęcie.",
    "Panel „Sztuczna inteligencja” w Koncie: modele, limity, historia błędów i kto ma dostęp.",
    "Garaż: rocznik przy nazwie auta i własna kolejność aut. Auto ze zbliżającym się terminem przeskakuje na początek.",
    "Krótszy kafel „Zrób zdjęcie komunikatu”, a kółko na zdjęciu ustawiasz samym palcem."
  ] },
  { version: "1.6.2", date: "2026-12-28", changes: [
    "Rozpoznawanie ze zdjęcia najpierw pyta najszybszy model Google, a gdy ten zwleka, od razu kolejne.",
    "Nazwa kontrolki lub części pojawia się na ekranie, zanim powstanie cała odpowiedź.",
    "Aplikacja startuje bez czekania na słaby internet, a okna otwierają się szybciej.",
    "Czytelniejsze numery: osobno wersja aplikacji i numer instalki."
  ] },
  { version: "1.6.1", date: "2026-12-28", changes: [
    "Kółko na zdjęciu można przesuwać palcem, powiększać i zmniejszać.",
    "Przed pytaniem wybierasz, gdzie je zadać: bez opłat w ChatGPT, Gemini, Copilot lub Google albo od razu w AutoDzienniku.",
    "Jasna informacja, kiedy Google pobiera opłaty.",
    "Nowa instalka na Androida nie ma już uprawnienia do instalowania aplikacji."
  ] },
  { version: "1.6.0", date: "2026-12-28", changes: [
    "Nowe „Co to jest?”: zrób zdjęcie kontrolki lub części, zaznacz ją palcem i sprawdź, co oznacza w Twoim modelu auta, jakie są przyczyny i czy można jechać.",
    "Wynik zapiszesz jednym dotknięciem w historii auta. Bez klucza Google możesz wysłać zdjęcie z gotowym pytaniem do innej aplikacji.",
    "Aplikacja w tle rozłącza się z serwerem, a aktualizacja pobiera tylko zmienione pliki.",
    "Własne zdjęcia aut mniej obciążają telefon."
  ] },
  { version: "1.5.1", date: "2026-12-28", changes: [
    "W terminach i powiadomieniach numer rejestracyjny jest w drugim wierszu, pod nazwą auta.",
    "W Kosztach i Historii widać pełną nazwę auta, a tablica jest pod nią.",
    "Kafle w Garażu są niższe: nazwa auta, a pod nią tablica i przebieg."
  ] },
  { version: "1.5.0", date: "2026-12-28", changes: [
    "Zdjęcia aut można oddalić i przybliżyć, a linie pomocnicze pomagają ustawić wszystkie auta w podobnej wielkości.",
    "W Garażu nazwa i tablica są pod zdjęciem i nie zasłaniają auta.",
    "Przyciski zapisu są zawsze widoczne na dole okna, a pasek z dzwonkiem na górze ekranu."
  ] },
  { version: "1.4.0", date: "2026-12-28", changes: [
    "Garaż jest ekranem startowym: wszystkie auta w jednym miejscu, a te ze zbliżającym się terminem są podświetlone.",
    "Ekran „Auto” pokazuje dane tylko wybranego auta.",
    "Dzwonek pokazuje liczbę zbliżających się terminów i otwiera listę dla wszystkich aut.",
    "Przy wpisie widać ustawione przypomnienie, a z Garażu wybierasz, którego auta dotyczy nowy wpis."
  ] },
  { version: "1.3.0", date: "2026-12-28", changes: [
    "Dzwonek we wpisie: przypomnienie ustawisz od razu przy wpisie. Data w przyszłości zapisuje się jako plan.",
    "Przebieg we wpisie jest opcjonalny.",
    "Aplikacja zawsze zaczyna od pulpitu i pokazuje auto z najbliższym terminem, a pod nim terminy pozostałych aut.",
    "Stała, niższa ramka zdjęcia. Kadr ustawiasz palcem.",
    "Po zalogowaniu wybierasz, które auta wczytać.",
    "Jasny komunikat „Masz najnowszą wersję” oraz instalowanie nowej aplikacji i dodawanie widgetów jednym przyciskiem."
  ] },
  { version: "1.2.0", date: "2026-12-27", changes: [
    "Wizyty u mechanika i w innych miejscach: data, godzina i miejsce.",
    "Powiadomienia na Androidzie, na przykład dzień i godzinę wcześniej. Na iPhonie przez kalendarz.",
    "Trzy widgety na ekran główny Androida: Auto, Terminy i Dziennik.",
    "Z terminu jednym dotknięciem powstaje wpis w historii.",
    "Numer rejestracyjny w oknie wpisu, auta na zdjęciach nie są już ściśnięte."
  ] },
  { version: "1.1.0", date: "2026-12-27", changes: [
    "Aplikacja na Androida do pobrania (plik APK).",
    "Lepsze proporcje na telefonie, własne zdjęcie auta jest większe.",
    "Tablica rejestracyjna i przyciski w prawidłowych kolorach także w przeglądarce Samsunga.",
    "Zmiana hasła w „Konto”."
  ] },
  { version: "1.0.0", date: "2026-12-27", changes: [
    "Pierwsza wersja: pulpit, historia, koszty, terminy i garaż.",
    "Logowanie i baza w Firebase, praca także bez internetu.",
    "Wspólne auta: zaproszenia kodem lub QR, zmiany widoczne na żywo.",
    "Terminy „Ważne do” i interwał oleju: 12 miesięcy lub 10 000 km.",
    "Raport PDF, tablice rejestracyjne, własne zdjęcia aut.",
    "Kosz na usunięte auta i kopia zapasowa chroniona hasłem."
  ] }
];
export const VERSION = CHANGELOG[0].version;
