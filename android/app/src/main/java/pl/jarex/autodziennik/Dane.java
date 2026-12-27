package pl.jarex.autodziennik;

import android.content.Context;
import android.content.SharedPreferences;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.util.Base64;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.nio.charset.StandardCharsets;
import org.json.JSONArray;
import org.json.JSONObject;

/** Ostatni stan z aplikacji: tylko w prywatnej pamięci telefonu, na potrzeby widgetów i powiadomień. */
final class Dane {
    private static JSONObject cache;

    private static File file(Context c) { return new File(c.getNoBackupFilesDir(), "stan.json"); }
    static SharedPreferences prefs(Context c) { return c.getSharedPreferences("stan", Context.MODE_PRIVATE); }

    static synchronized void save(Context c, String json) throws Exception {
        cache = new JSONObject(json);
        File tmp = new File(c.getNoBackupFilesDir(), "stan.tmp");
        try (FileOutputStream o = new FileOutputStream(tmp)) { o.write(json.getBytes(StandardCharsets.UTF_8)); }
        if (!tmp.renameTo(file(c))) throw new Exception("zapis");
    }

    static synchronized JSONObject get(Context c) {
        if (cache != null) return cache;
        try (FileInputStream in = new FileInputStream(file(c))) {
            byte[] b = new byte[(int) file(c).length()];
            int n = 0, r;
            while (n < b.length && (r = in.read(b, n, b.length - n)) > 0) n += r;
            cache = new JSONObject(new String(b, 0, n, StandardCharsets.UTF_8));
        } catch (Exception e) { cache = new JSONObject(); }
        return cache;
    }

    static JSONArray cars(Context c) { JSONArray a = get(c).optJSONArray("cars"); return a == null ? new JSONArray() : a; }
    static boolean signed(Context c) { return get(c).optBoolean("signed"); }

    static int color(Context c, String type) {
        JSONObject m = get(c).optJSONObject("colors");
        try { return android.graphics.Color.parseColor(m.getString(type)); } catch (Exception e) { return 0xFFBAC4D7; }
    }

    static Bitmap photo(JSONObject car) {
        try { byte[] b = Base64.decode(car.optString("img"), Base64.DEFAULT); return b.length == 0 ? null : BitmapFactory.decodeByteArray(b, 0, b.length); } catch (Exception e) { return null; }
    }

    /** Auto wybrane w danym widgecie: pamiętamy je po identyfikatorze, więc nowe auta nie przestawiają widgetu. */
    static int index(Context c, int widget) {
        String id = prefs(c).getString("auto" + widget, "");
        JSONArray a = cars(c);
        for (int i = 0; i < a.length(); i++) if (a.optJSONObject(i).optString("id").equals(id)) return i;
        return 0;
    }

    static int icon(String type) {
        switch (type) {
            case "fuel": return R.drawable.t_fuel;
            case "wrench": return R.drawable.t_wrench;
            case "warn": return R.drawable.t_warn;
            case "tire": return R.drawable.t_tire;
            case "shield": return R.drawable.t_shield;
            case "calendar": return R.drawable.t_calendar;
            case "parking": return R.drawable.t_parking;
            case "wash": return R.drawable.t_wash;
            default: return R.drawable.t_other;
        }
    }
}
