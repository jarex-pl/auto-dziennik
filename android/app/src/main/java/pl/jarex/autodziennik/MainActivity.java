package pl.jarex.autodziennik;

import android.Manifest;
import android.app.Activity;
import android.appwidget.AppWidgetManager;
import android.content.ComponentName;
import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.ContentValues;
import android.content.Intent;
import android.content.pm.PackageInfo;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.net.ConnectivityManager;
import android.net.Network;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Environment;
import android.provider.MediaStore;
import android.provider.Settings;
import android.util.Base64;
import android.view.WindowInsets;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import androidx.core.content.FileProvider;
import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.URL;
import javax.net.ssl.HttpsURLConnection;
import org.json.JSONObject;

/** Okno aplikacji. Ekrany pochodzą ze strony i aktualizują się same; tu są tylko funkcje telefonu: pliki, wysyłanie, schowek. */
public class MainActivity extends Activity {
    private static final String HOME = Okno.HOME;
    private static final int PICK = 7, SHOT = 8;
    static boolean visible;
    private JSONObject route;
    private WebView web;
    private ValueCallback<Uri[]> picking;
    private Uri shot;
    private boolean failed;
    private ConnectivityManager.NetworkCallback watch;

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        if (state == null) clean(photos());
        web = Okno.create(this, this::handle);
        remember(getIntent());
        FrameLayout root = new FrameLayout(this);
        root.setBackgroundColor(Color.rgb(11, 15, 20));
        root.addView(web);
        setContentView(root);
        // Android 15 rysuje pod paskami systemu: odsuwamy treść od pasków i klawiatury.
        if (Build.VERSION.SDK_INT >= 35) root.setOnApplyWindowInsetsListener((v, in) -> {
            android.graphics.Insets b = in.getInsets(WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout() | WindowInsets.Type.ime());
            v.setPadding(b.left, b.top, b.right, b.bottom);
            return WindowInsets.CONSUMED;
        });

        web.setWebViewClient(new Client());
        web.setWebChromeClient(new Chrome());
        if (state == null || web.restoreState(state) == null) web.loadUrl(target(getIntent()));
        // Gdy pierwsze otwarcie trafi na brak internetu, spróbuj sam po powrocie sieci.
        watch = new ConnectivityManager.NetworkCallback() {
            @Override public void onAvailable(Network n) { web.postDelayed(MainActivity.this::retry, 1500); }
        };
        try { getSystemService(ConnectivityManager.class).registerDefaultNetworkCallback(watch); } catch (Exception e) { watch = null; }
    }

    /** Zdjęcie z aparatu leży w pamięci podręcznej tylko do następnego zdjęcia albo uruchomienia aplikacji. */
    private File photos() { return new File(getCacheDir(), "aparat"); }
    private static void clean(File dir) {
        File[] old = dir.listFiles();
        if (old != null) for (File f : old) f.delete();
    }

    private void retry() {
        if (!failed || isDestroyed()) return;
        failed = false;
        web.loadUrl(target(getIntent()));
    }

    private static String target(Intent i) {
        return i != null && Okno.ours(i.getData()) ? i.getDataString() : HOME;
    }

    /** Widget albo powiadomienie mówi, co otworzyć. */
    private void remember(Intent i) {
        route = null;
        if (i == null || !i.hasExtra("go") || (i.getFlags() & Intent.FLAG_ACTIVITY_LAUNCHED_FROM_HISTORY) != 0) return;
        try { route = new JSONObject().put("go", i.getStringExtra("go")).put("car", i.getStringExtra("car")).put("id", i.getStringExtra("id")); } catch (Exception ignored) { }
    }

    private Object handle(JSONObject m) throws Exception {
        String type = m.getString("type");
        if (type.equals("start")) { JSONObject r = route; route = null; return r == null ? (Object) true : r; }
        if (type.equals("pin")) return pin(m.getString("data"));
        if (type.equals("install")) { install(m.getString("data"), m.optString("id")); return null; }
        if (type.equals("perm")) return Alarmy.allowed(this);
        if (type.equals("test")) return Alarmy.show(this, "AutoDziennik", "Powiadomienia działają. Tak będzie wyglądać przypomnienie o wizycie.", "", "");
        if (type.equals("ask")) {
            if (Build.VERSION.SDK_INT >= 33 && checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED
                && (!Dane.prefs(this).getBoolean("pytano", false) || shouldShowRequestPermissionRationale(Manifest.permission.POST_NOTIFICATIONS))) {
                Dane.prefs(this).edit().putBoolean("pytano", true).apply();
                requestPermissions(new String[] { Manifest.permission.POST_NOTIFICATIONS }, 9);
            } else if (!Alarmy.allowed(this)) startActivity(new Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS).putExtra(Settings.EXTRA_APP_PACKAGE, getPackageName()));
            return true;
        }
        if (type.equals("copy")) {
            getSystemService(ClipboardManager.class).setPrimaryClip(ClipData.newPlainText("AutoDziennik", m.getString("data")));
            return true;
        }
        if (type.equals("text")) {
            startActivity(Intent.createChooser(new Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT, m.getString("data")), null));
            return true;
        }
        String name = m.getString("name").replaceAll("[^A-Za-z0-9 ._-]", "_"), mime = m.getString("mime");
        byte[] data = Base64.decode(m.getString("data"), Base64.DEFAULT);
        if (type.equals("save") && Build.VERSION.SDK_INT >= 29) {
            ContentValues v = new ContentValues();
            v.put(MediaStore.Downloads.DISPLAY_NAME, name);
            v.put(MediaStore.Downloads.MIME_TYPE, mime);
            v.put(MediaStore.Downloads.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS);
            Uri u = getContentResolver().insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, v);
            if (u == null) return false;
            try (OutputStream o = getContentResolver().openOutputStream(u)) { o.write(data); }
            return true;
        }
        if (type.equals("save") || type.equals("share")) {
            File dir = new File(getCacheDir(), "wysylka");
            clean(dir);
            dir.mkdirs();
            File f = new File(dir, name);
            try (FileOutputStream o = new FileOutputStream(f)) { o.write(data); }
            Uri u = FileProvider.getUriForFile(this, "pl.jarex.autodziennik.pliki", f);
            Intent send = new Intent(Intent.ACTION_SEND).setType(mime).putExtra(Intent.EXTRA_STREAM, u).addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
            if (m.has("text")) send.putExtra(Intent.EXTRA_TEXT, m.getString("text"));
            send.setClipData(ClipData.newRawUri(name, u));
            Intent chooser = Intent.createChooser(send, name);
            if (mime.equals("application/pdf"))
                chooser.putExtra(Intent.EXTRA_INITIAL_INTENTS, new Intent[] { new Intent(Intent.ACTION_VIEW).setDataAndType(u, mime).addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION) });
            startActivity(chooser);
            return true;
        }
        return false;
    }

    /** Prosi ekran główny o dodanie widgetu, bez szukania go na liście. */
    private boolean pin(String kind) {
        AppWidgetManager m = getSystemService(AppWidgetManager.class);
        Class<?> cls = kind.equals("terminy") ? Widgety.Terminy.class : kind.equals("dziennik") ? Widgety.Dziennik.class : Widgety.Auto.class;
        return m.isRequestPinAppWidgetSupported() && m.requestPinAppWidget(new ComponentName(this, cls), null, null);
    }

    /** Pobiera nową instalkę wyłącznie z naszej strony i uruchamia systemowy instalator. System sam sprawdza podpis. */
    private void install(String name, String id) {
        if (!name.matches("AutoDziennik-[0-9.]+\\.apk")) { web.post(() -> answer(id, false)); return; }
        new Thread(() -> {
            boolean ok = false;
            try {
                File dir = new File(getCacheDir(), "wysylka");
                dir.mkdirs();
                File f = new File(dir, name);
                HttpsURLConnection c = (HttpsURLConnection) new URL(HOME + name).openConnection();
                c.setConnectTimeout(15000);
                c.setReadTimeout(30000);
                c.setUseCaches(false);
                if (c.getResponseCode() == 200) {
                    try (InputStream in = c.getInputStream(); FileOutputStream out = new FileOutputStream(f)) { byte[] b = new byte[16384]; for (int n; (n = in.read(b)) > 0; ) out.write(b, 0, n); }
                    PackageInfo info = getPackageManager().getPackageArchiveInfo(f.getPath(), 0);
                    if (info != null && getPackageName().equals(info.packageName)) {
                        Uri u = FileProvider.getUriForFile(this, "pl.jarex.autodziennik.pliki", f);
                        startActivity(new Intent(Intent.ACTION_VIEW).setDataAndType(u, "application/vnd.android.package-archive").addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK));
                        ok = true;
                    }
                }
            } catch (Exception ignored) { }
            boolean result = ok;
            web.post(() -> answer(id, result));
        }).start();
    }
    private void answer(String id, boolean ok) {
        if (id.matches("[a-z0-9]+")) web.evaluateJavascript("window.droidAnswer&&window.droidAnswer('" + id + "'," + ok + ")", null);
    }

    private class Client extends WebViewClient {
        @Override
        public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
            if (Okno.ours(r.getUrl())) return false;
            String scheme = r.getUrl().getScheme();
            if ("https".equals(scheme) || "mailto".equals(scheme))
                try { startActivity(new Intent(Intent.ACTION_VIEW, r.getUrl())); } catch (Exception ignored) { }
            return true;
        }

        /** Po zainstalowaniu nowej instalki od razu przechodzimy na najnowszą wersję strony. */
        @Override
        public void onPageFinished(WebView v, String url) {
            long version = Okno.version(MainActivity.this);
            if (url == null || !url.startsWith(HOME) || failed || Dane.prefs(MainActivity.this).getLong("strona", 0) == version) return;
            Dane.prefs(MainActivity.this).edit().putLong("strona", version).apply();
            v.evaluateJavascript("navigator.serviceWorker&&navigator.serviceWorker.getRegistration().then(async r=>{if(!r||!navigator.serviceWorker.controller)return;const go=w=>{navigator.serviceWorker.addEventListener('controllerchange',()=>location.reload());w.postMessage('aktualizuj')};"
                + "await r.update().catch(()=>{});if(r.waiting)return go(r.waiting);const w=r.installing;if(w)w.addEventListener('statechange',()=>{if(w.state==='installed')go(w)})})", null);
        }

        @Override
        public void onReceivedError(WebView v, WebResourceRequest r, WebResourceError e) {
            if (!r.isForMainFrame()) return;
            failed = true;
            v.postDelayed(MainActivity.this::retry, 8000);
            v.loadDataWithBaseURL(null, "<!doctype html><meta name=viewport content='width=device-width'><body style='background:#0b0f14;color:#f4f8fc;font:17px sans-serif;text-align:center;padding:34vh 28px'>"
                + "<h2>Brak internetu</h2><p style='color:#a4b0bf'>Pierwsze otwarcie wymaga połączenia. Później aplikacja działa też bez internetu.</p>"
                + "<p><a href='" + HOME + "' style='display:inline-block;margin-top:14px;padding:14px 26px;border-radius:14px;background:#69f1cf;color:#05281f;font-weight:700;text-decoration:none'>Spróbuj ponownie</a></p>", "text/html", "utf-8", HOME);
        }
    }

    private class Chrome extends WebChromeClient {
        @Override
        public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> cb, FileChooserParams p) {
            if (picking != null) picking.onReceiveValue(null);
            picking = cb;
            boolean image = p.getAcceptTypes().length > 0 && p.getAcceptTypes()[0].startsWith("image");
            if (image && p.isCaptureEnabled() && shoot()) return true;
            Intent i = new Intent(Intent.ACTION_GET_CONTENT).addCategory(Intent.CATEGORY_OPENABLE).setType(image ? "image/*" : "*/*");
            try { startActivityForResult(i, PICK); } catch (Exception e) { picking = null; return false; }
            return true;
        }
    }

    /** Otwiera systemowy aparat. Aplikacja nie potrzebuje do tego własnego uprawnienia. */
    private boolean shoot() {
        try {
            File dir = photos();
            clean(dir);
            dir.mkdirs();
            shot = FileProvider.getUriForFile(this, "pl.jarex.autodziennik.pliki", new File(dir, "zdjecie-" + System.currentTimeMillis() + ".jpg"));
            Intent i = new Intent(MediaStore.ACTION_IMAGE_CAPTURE).putExtra(MediaStore.EXTRA_OUTPUT, shot).addFlags(Intent.FLAG_GRANT_WRITE_URI_PERMISSION | Intent.FLAG_GRANT_READ_URI_PERMISSION);
            i.setClipData(ClipData.newRawUri("", shot));
            startActivityForResult(i, SHOT);
            return true;
        } catch (Exception e) { return false; }
    }

    @Override
    protected void onActivityResult(int code, int result, Intent data) {
        super.onActivityResult(code, result, data);
        if (code == SHOT && picking != null) {
            File[] made = photos().listFiles();
            picking.onReceiveValue(result == RESULT_OK && made != null && made.length > 0 && made[0].length() > 0 ? new Uri[] { shot } : null);
            picking = null;
        }
        if (code != PICK || picking == null) return;
        picking.onReceiveValue(result == RESULT_OK && data != null && data.getData() != null ? new Uri[] { data.getData() } : null);
        picking = null;
    }

    @Override
    protected void onNewIntent(Intent i) {
        super.onNewIntent(i);
        remember(i);
        if (route != null) web.evaluateJavascript("!!window.autoOpen&&(window.autoOpen(" + route + "),true)", ok -> { if ("true".equals(ok)) route = null; });
        if (Okno.ours(i.getData())) web.loadUrl(i.getDataString());
    }

    @Override
    public void onBackPressed() {
        web.evaluateJavascript("!!(window.autoBack&&window.autoBack())", done -> { if (!"true".equals(done)) moveTaskToBack(true); });
    }

    @Override
    protected void onSaveInstanceState(Bundle out) {
        super.onSaveInstanceState(out);
        web.saveState(out);
    }

    @Override
    protected void onPause() { super.onPause(); visible = false; web.onPause(); }

    @Override
    protected void onResume() { super.onResume(); visible = true; web.onResume(); }

    @Override
    protected void onDestroy() {
        if (watch != null) getSystemService(ConnectivityManager.class).unregisterNetworkCallback(watch);
        web.destroy();
        super.onDestroy();
    }
}
