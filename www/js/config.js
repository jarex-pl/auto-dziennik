// Publiczna konfiguracja projektu Firebase (to nie jest hasło – dostępu do danych pilnują logowanie i firestore.rules).
export const firebaseConfig = {
  apiKey: "AIzaSyBV8toG9feNwDl92XXoScvlXeAsfC3aXzU",
  authDomain: "auto-dziennik-aec75.firebaseapp.com",
  projectId: "auto-dziennik-aec75",
  storageBucket: "auto-dziennik-aec75.firebasestorage.app",
  messagingSenderId: "465656816339",
  appId: "1:465656816339:web:caaf59abdedf4f6587aa26"
};
// Stały adres aplikacji. Prowadzi do niego kod QR, więc nie wolno go zmieniać.
export const APP_URL = "https://jarex-pl.github.io/auto-dziennik/";
// Plik instalacyjny na Androida.
export const APK_URL = "https://github.com/jarex-pl/auto-dziennik/raw/main/www/AutoDziennik-instalka-5.apk";
// Numer najnowszej instalki (versionCode). Zwiększ tylko wtedy, gdy zmienia się folder android/.
export const APK_VERSION = 5;
// Adres serwera AI (Cloudflare). To nie jest tajemnica: klucz Google zna tylko serwer. Pusty = funkcja ukryta.
// Ten sam adres musi być w www/index.html, w polityce connect-src (pilnuje tego npm run build).
export const AI_URL = "";
