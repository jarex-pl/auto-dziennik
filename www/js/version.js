// Numer wersji i historia aktualizacji. Nowe wydanie: dopisz wpis na górze i uruchom `npm run build`.
export const CHANGELOG = [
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
