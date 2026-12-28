# Serwer AI AutoDziennika

Mały serwer (Cloudflare Workers, plan darmowy) między aplikacją a Google Gemini. Jako jedyny zna klucz Google.

- sprawdza logowanie Firebase i uprawnienia; panel jest tylko dla administratora,
- wybiera model, przełącza na zapasowe przy 404, 429, 503 i braku odpowiedzi, ponawia z rosnącą przerwą,
- liczy zapytania wspólnie dla wszystkich, prowadzi kolejkę (2 naraz) i pamięta wyniki,
- nigdy nie włącza płatności.

## Uruchomienie w Cloudflare
1. Workers & Pages → Create → połącz GitHub → repozytorium `auto-dziennik`.
2. Nazwa: `auto-dziennik-ai`. Katalog główny (Root directory / Path): `serwer`. Deploy command: `npx wrangler deploy`.
3. Settings → Variables and Secrets → dodaj dwa wpisy typu **Secret**: `GEMINI_KEY` (klucz z Google AI Studio) i `ADMIN_EMAIL` (e-mail konta administratora w AutoDzienniku).
4. Adres `https://auto-dziennik-ai.….workers.dev` wpisz w `www/js/config.js` (`AI_URL`) i w `connect-src` w `www/index.html`.

## Pliki
`index.js` serwer i centrala (Durable Object), `zadania.js` treść pytań i sprawdzanie odpowiedzi, `bledy.js` znaczenie błędów Google, `testy.mjs` testy (`npm test`).
