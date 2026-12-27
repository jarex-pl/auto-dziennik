# AutoDziennik

Dziennik samochodu: historia, koszty i terminy, wspólnie na kilku telefonach.

**Aplikacja:** https://jarex-pl.github.io/auto-dziennik/

**Android (APK):** https://github.com/jarex-pl/auto-dziennik/raw/main/www/AutoDziennik-1.3.apk

![Kod QR aplikacji](docs/kod-qr.png)

## Jak to działa
- `www/` – aplikacja (HTML, CSS, JavaScript). GitHub Pages publikuje ten folder.
- Dane i logowanie: Firebase, projekt `auto-dziennik-aec75` (Firestore i Authentication).
- `firestore.rules` – reguły bezpieczeństwa. Po zmianie wklej je w Firebase → Firestore → Rules → Publish.
- `.github/workflows/wydanie.yml` – po każdej zmianie testuje reguły i całą aplikację. Strona aktualizuje się tylko wtedy, gdy testy przejdą.

## Aplikacja na Androida
`android/` to małe okno, które wczytuje stronę z `www/`, więc nowe wersje strony pojawiają się w niej same. Nową instalkę wydaje się tylko po zmianie w `android/`:
1. Zwiększ `APK_VERSION` w `www/js/config.js`.
2. Wyślij zmiany do gałęzi `apk-budowa`. GitHub zbuduje niepodpisany plik i odłoży go w gałęzi `apk-robocze`.
3. Podpisz go tym samym kluczem co wcześniej (`apksigner`) i zapisz jako `www/AutoDziennik-<wersja>.apk` (nowa nazwa za każdym razem, ta sama w `APK_URL`). Klucza nie wolno dodawać do repozytorium.

## Nowa wersja
1. Dopisz wpis na górze listy w `www/js/version.js` (np. 1.0.1).
2. Uruchom `npm ci` i `npm run build`.
3. Wyślij zmiany do gałęzi `main`.

Telefony pobiorą nową wersję w tle i zapytają o zgodę. Dane są w bazie, więc aktualizacja ich nie zmienia. Adresu strony, nazw ikon i konfiguracji Firebase nie wolno zmieniać.

Czcionka Inter: licencja SIL OFL.
