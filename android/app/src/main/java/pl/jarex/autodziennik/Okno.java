package pl.jarex.autodziennik;

import android.annotation.SuppressLint;
import android.content.Context;
import android.graphics.Color;
import android.net.Uri;
import android.webkit.WebSettings;
import android.webkit.WebView;
import androidx.webkit.WebSettingsCompat;
import androidx.webkit.WebViewCompat;
import androidx.webkit.WebViewFeature;
import java.util.Collections;
import org.json.JSONObject;

/** Wspólne ustawienia okna strony dla ekranu aplikacji i odświeżania w tle. */
final class Okno {
    static final String ORIGIN = "https://jarex-pl.github.io";
    static final String HOME = ORIGIN + "/auto-dziennik/";
    /** Odpowiada na wiadomość strony: true, false albo obiekt z danymi. */
    interface Bridge { Object handle(JSONObject m) throws Exception; }

    static long version(Context c) {
        try { return c.getPackageManager().getPackageInfo(c.getPackageName(), 0).versionCode; } catch (Exception e) { return 0; }
    }

    static boolean ours(Uri u) {
        return u != null && "https".equals(u.getScheme()) && "jarex-pl.github.io".equals(u.getHost()) && u.getPath() != null
            && (u.getPath() + "/").startsWith("/auto-dziennik/") && !u.getPath().endsWith(".apk");
    }

    @SuppressLint("SetJavaScriptEnabled")
    static WebView create(Context c, Bridge bridge) {
        WebView web = new WebView(c);
        web.setBackgroundColor(Color.rgb(11, 15, 20));
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        s.setSupportZoom(false);
        s.setTextZoom(Math.min(s.getTextZoom(), 115));
        s.setUserAgentString(s.getUserAgentString() + " AutoDziennikAndroid/" + version(c));
        if (WebViewFeature.isFeatureSupported(WebViewFeature.ALGORITHMIC_DARKENING)) WebSettingsCompat.setAlgorithmicDarkeningAllowed(s, false);
        // Most działa wyłącznie dla naszej strony i tylko w głównym oknie.
        if (WebViewFeature.isFeatureSupported(WebViewFeature.WEB_MESSAGE_LISTENER))
            WebViewCompat.addWebMessageListener(web, "AutoDziennikAndroid", Collections.singleton(ORIGIN), (view, message, origin, mainFrame, reply) -> {
                String here = view.getUrl();
                if (!mainFrame || here == null || !here.startsWith(HOME) || message.getData() == null) return;
                String id = "";
                Object out = false;
                try {
                    JSONObject m = new JSONObject(message.getData());
                    id = m.optString("id");
                    out = m.optString("type").equals("sync") ? sync(c, m) : bridge.handle(m);
                } catch (Exception ignored) { }
                if (out == null) return; // odpowiedź przyjdzie później
                try {
                    JSONObject r = new JSONObject().put("id", id).put("ok", !Boolean.FALSE.equals(out));
                    if (out instanceof JSONObject) r.put("data", out);
                    reply.postMessage(r.toString());
                } catch (Exception ignored) { }
            });
        return web;
    }

    /** Nowe dane ze strony: widgety, powiadomienia i odświeżanie w tle. */
    private static boolean sync(Context c, JSONObject m) throws Exception {
        Context app = c.getApplicationContext();
        Alarmy.sync(app, m.getString("data"));
        Widgety.refresh(app);
        Odswiez.plan(app, Dane.signed(app));
        return true;
    }
}
