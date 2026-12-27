package pl.jarex.autodziennik;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.graphics.Paint;
import android.graphics.RectF;
import android.graphics.Typeface;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.view.View;
import android.widget.RemoteViews;
import androidx.core.widget.RemoteViewsCompat;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.List;
import org.json.JSONArray;
import org.json.JSONObject;

/** Trzy widgety: Auto, Terminy i Dziennik. Dane bierze z pamięci telefonu (Dane), więc działają też bez internetu. */
public class Widgety {
    private static final String KROK = "pl.jarex.autodziennik.KROK", ZAKLADKA = "pl.jarex.autodziennik.ZAKLADKA";
    private static final int RED = 0xFFFF8B89, ORANGE = 0xFFFFC177, MINT = 0xFF6DE7C6;

    public static class Auto extends Baza { @Override RemoteViews build(Context c, int id, int h) { return auto(c, id, h); } }
    public static class Terminy extends Baza { @Override RemoteViews build(Context c, int id, int h) { return terms(c, id); } }
    public static class Dziennik extends Baza { @Override RemoteViews build(Context c, int id, int h) { return diary(c, id); } }

    public abstract static class Baza extends AppWidgetProvider {
        abstract RemoteViews build(Context c, int id, int height);

        void draw(Context c, AppWidgetManager m, int id) {
            Bundle o = m.getAppWidgetOptions(id);
            m.updateAppWidget(id, build(c, id, o == null ? 0 : o.getInt(AppWidgetManager.OPTION_APPWIDGET_MAX_HEIGHT)));
        }
        @Override public void onUpdate(Context c, AppWidgetManager m, int[] ids) { for (int id : ids) draw(c, m, id); }
        @Override public void onAppWidgetOptionsChanged(Context c, AppWidgetManager m, int id, Bundle o) { draw(c, m, id); }
        @Override public void onDeleted(Context c, int[] ids) { for (int id : ids) Dane.prefs(c).edit().remove("auto" + id).remove("zakladka" + id).apply(); }
        @Override public void onReceive(Context c, Intent i) {
            int id = i.getIntExtra("widget", 0);
            if (KROK.equals(i.getAction())) {
                JSONArray a = Dane.cars(c);
                if (a.length() > 0) Dane.prefs(c).edit().putString("auto" + id, a.optJSONObject((Dane.index(c, id) + i.getIntExtra("ile", 1) + a.length()) % a.length()).optString("id")).commit();
                draw(c, AppWidgetManager.getInstance(c), id);
            } else if (ZAKLADKA.equals(i.getAction())) {
                Dane.prefs(c).edit().putInt("zakladka" + id, i.getIntExtra("ile", 0)).commit();
                draw(c, AppWidgetManager.getInstance(c), id);
            } else super.onReceive(c, i);
        }
    }

    static void refresh(Context c) {
        AppWidgetManager m = AppWidgetManager.getInstance(c);
        for (Baza b : new Baza[] { new Auto(), new Terminy(), new Dziennik() }) b.onUpdate(c, m, m.getAppWidgetIds(new ComponentName(c, b.getClass())));
    }

    // ---------- dotknięcia ----------
    static Intent open(Context c, String go, String car, String id) {
        return new Intent(c, MainActivity.class).setAction("pl.jarex.autodziennik.OTWORZ").setData(new Uri.Builder().scheme("autodziennik").authority(go).appendPath(car).appendPath(id).build())
            .putExtra("go", go).putExtra("car", car).putExtra("id", id).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP | Intent.FLAG_ACTIVITY_SINGLE_TOP);
    }
    private static PendingIntent tap(Context c, String go, String car, String id) {
        return PendingIntent.getActivity(c, 0, open(c, go, car, id), PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }
    private static PendingIntent action(Context c, Class<?> cls, String action, int widget, int n) {
        Intent i = new Intent(c, cls).setAction(action).setData(Uri.parse("autodziennik://" + widget + "/" + n)).putExtra("widget", widget).putExtra("ile", n);
        return PendingIntent.getBroadcast(c, 0, i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }
    /** Szablon dla wierszy listy; każdy wiersz dopisuje do niego, co otworzyć. */
    private static PendingIntent template(Context c) {
        Intent i = new Intent(c, MainActivity.class).setAction("pl.jarex.autodziennik.WIERSZ").addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        return PendingIntent.getActivity(c, 1, i, PendingIntent.FLAG_UPDATE_CURRENT | (Build.VERSION.SDK_INT >= 31 ? PendingIntent.FLAG_MUTABLE : 0));
    }

    // ---------- termin: ile zostało i kolor ----------
    static Object[] left(JSONObject t) {
        boolean km = t.optString("near").equals("km");
        if (km || t.optString("date").isEmpty()) {
            int k = t.optInt("kmLeft");
            return new Object[] { t.optString("kmText"), k < 0 ? RED : k <= 500 ? ORANGE : MINT };
        }
        long d;
        try { d = ChronoUnit.DAYS.between(LocalDate.now(), LocalDate.parse(t.optString("date"))); } catch (Exception e) { return new Object[] { "", MINT }; }
        String s = d == 0 ? "Dzisiaj" : d == 1 ? "Jutro" : d == -1 ? "Wczoraj" : d > 0 ? "Za " + d + " dni" : -d + " dni temu";
        return new Object[] { s, d < 0 ? RED : d <= 14 ? ORANGE : MINT };
    }

    private static boolean empty(Context c, RemoteViews v, int content) {
        boolean none = Dane.cars(c).length() == 0;
        v.setViewVisibility(content, none ? View.GONE : View.VISIBLE);
        v.setViewVisibility(R.id.pusto, none ? View.VISIBLE : View.GONE);
        if (none) {
            v.setTextViewText(R.id.pusto, Dane.signed(c) ? "Dodaj pierwsze auto w AutoDzienniku" : "Otwórz AutoDziennik i zaloguj się");
            v.setOnClickPendingIntent(android.R.id.background, tap(c, "home", "", ""));
        }
        return none;
    }
    private static void arrows(Context c, RemoteViews v, Class<?> cls, int id) {
        int s = Dane.cars(c).length() > 1 ? View.VISIBLE : View.GONE;
        v.setViewVisibility(R.id.wstecz, s);
        v.setViewVisibility(R.id.dalej, s);
        v.setOnClickPendingIntent(R.id.wstecz, action(c, cls, KROK, id, -1));
        v.setOnClickPendingIntent(R.id.dalej, action(c, cls, KROK, id, 1));
    }

    // ---------- widget Auto ----------
    static RemoteViews auto(Context c, int id, int height) {
        RemoteViews v = new RemoteViews(c.getPackageName(), R.layout.w_auto);
        if (empty(c, v, R.id.tresc)) { v.setImageViewResource(R.id.zdjecie, android.R.color.transparent); return v; }
        JSONObject car = Dane.cars(c).optJSONObject(Dane.index(c, id));
        String cid = car.optString("id"), plate = car.optString("plate");
        Bitmap b = Dane.photo(car);
        if (b != null) v.setImageViewBitmap(R.id.zdjecie, b); else v.setImageViewResource(R.id.zdjecie, android.R.color.transparent);
        v.setTextViewText(R.id.nazwa, car.optString("name"));
        v.setViewVisibility(R.id.tablica, plate.isEmpty() ? View.GONE : View.VISIBLE);
        if (!plate.isEmpty()) { v.setImageViewBitmap(R.id.tablica, plate(plate)); v.setContentDescription(R.id.tablica, plate); }
        v.setTextViewText(R.id.przebieg, car.optString("km"));
        v.setTextViewText(R.id.rok, "Koszty w " + car.optString("year"));
        v.setTextViewText(R.id.koszty, car.optString("cost"));
        JSONArray terms = car.optJSONArray("terms");
        JSONObject t = terms == null ? null : nearest(terms);
        // Niski widget: zostaje to, co najważniejsze.
        v.setViewVisibility(R.id.liczby, height > 0 && height < 128 ? View.GONE : View.VISIBLE);
        v.setViewVisibility(R.id.termin, t == null ? View.GONE : View.VISIBLE);
        if (t != null) {
            Object[] l = left(t);
            v.setImageViewResource(R.id.ikona, Dane.icon(t.optString("t")));
            v.setInt(R.id.ikona, "setColorFilter", (int) l[1]);
            v.setTextViewText(R.id.termin_nazwa, t.optString("title"));
            v.setTextViewText(R.id.termin_kiedy, (String) l[0]);
            v.setTextColor(R.id.termin_kiedy, (int) l[1]);
            v.setOnClickPendingIntent(R.id.termin, tap(c, "term", cid, t.optString("id")));
        }
        arrows(c, v, Auto.class, id);
        v.setOnClickPendingIntent(R.id.dodaj, tap(c, "add", cid, ""));
        v.setOnClickPendingIntent(android.R.id.background, tap(c, "home", cid, ""));
        return v;
    }
    private static int rank(JSONObject t) { int col = (int) left(t)[1]; return col == RED ? 0 : col == ORANGE ? 1 : 2; }
    private static JSONObject nearest(JSONArray a) {
        JSONObject best = null;
        for (int i = 0; i < a.length(); i++) { JSONObject t = a.optJSONObject(i); if (best == null || rank(t) < rank(best)) best = t; }
        return best;
    }

    // ---------- widgety z listą ----------
    private static RemoteViews row(Context c, String type, String title, String sub, String val, int valColor, int part, String go, String car, String id) {
        RemoteViews r = new RemoteViews(c.getPackageName(), R.layout.w_wiersz);
        int color = Dane.color(c, type);
        r.setInt(R.id.kolo, "setColorFilter", color);
        r.setInt(R.id.kolo, "setImageAlpha", 34);
        r.setImageViewResource(R.id.ikona, Dane.icon(type));
        r.setInt(R.id.ikona, "setColorFilter", color);
        r.setTextViewText(R.id.w_tytul, title);
        r.setTextViewText(R.id.w_opis, sub);
        r.setViewVisibility(R.id.w_opis, sub.isEmpty() ? View.GONE : View.VISIBLE);
        r.setTextViewText(R.id.w_wartosc, val);
        r.setTextColor(R.id.w_wartosc, valColor);
        r.setViewVisibility(R.id.pasek, part >= 0 ? View.VISIBLE : View.GONE);
        if (part >= 0) r.setImageViewBitmap(R.id.pasek, bar(part, color));
        r.setOnClickFillInIntent(R.id.wiersz, new Intent().putExtra("go", go).putExtra("car", car).putExtra("id", id));
        return r;
    }
    private static void list(Context c, RemoteViews v, int widget, List<RemoteViews> rows, String none) {
        RemoteViewsCompat.RemoteCollectionItems.Builder b = new RemoteViewsCompat.RemoteCollectionItems.Builder().setHasStableIds(false).setViewTypeCount(1);
        for (int i = 0; i < rows.size(); i++) b.addItem(i, rows.get(i));
        v.setPendingIntentTemplate(R.id.lista, template(c));
        RemoteViewsCompat.setRemoteAdapter(c, v, widget, R.id.lista, b.build());
        v.setViewVisibility(R.id.lista, rows.isEmpty() ? View.GONE : View.VISIBLE);
        v.setViewVisibility(R.id.pusto, rows.isEmpty() ? View.VISIBLE : View.GONE);
        if (rows.isEmpty()) v.setTextViewText(R.id.pusto, none);
    }

    static RemoteViews terms(Context c, int id) {
        RemoteViews v = new RemoteViews(c.getPackageName(), R.layout.w_terminy);
        JSONArray cars = Dane.cars(c);
        v.setOnClickPendingIntent(R.id.dodaj, tap(c, "rem", cars.length() == 0 ? "" : cars.optJSONObject(0).optString("id"), ""));
        v.setOnClickPendingIntent(R.id.tytul, tap(c, "rem", "", ""));
        if (empty(c, v, R.id.lista)) return v;
        List<Object[]> all = new ArrayList<>();
        for (int i = 0; i < cars.length(); i++) {
            JSONArray t = cars.optJSONObject(i).optJSONArray("terms");
            for (int k = 0; t != null && k < t.length(); k++) all.add(new Object[] { t.optJSONObject(k), cars.optJSONObject(i) });
        }
        all.sort((a, b) -> {
            JSONObject x = (JSONObject) a[0], y = (JSONObject) b[0];
            int r = Integer.compare(rank(x), rank(y));
            if (r != 0) return r;
            String p = x.optString("date"), q = y.optString("date");
            return p.isEmpty() ? (q.isEmpty() ? Integer.compare(x.optInt("kmLeft"), y.optInt("kmLeft")) : 1) : q.isEmpty() ? -1 : p.compareTo(q);
        });
        List<RemoteViews> rows = new ArrayList<>();
        for (Object[] o : all.subList(0, Math.min(all.size(), 40))) {
            JSONObject t = (JSONObject) o[0], car = (JSONObject) o[1];
            Object[] l = left(t);
            rows.add(row(c, t.optString("t"), t.optString("title"), (cars.length() > 1 ? car.optString("name") + " · " : "") + t.optString("sub"), (String) l[0], (int) l[1], -1, "term", car.optString("id"), t.optString("id")));
        }
        list(c, v, id, rows, "Brak zapisanych terminów");
        return v;
    }

    static RemoteViews diary(Context c, int id) {
        RemoteViews v = new RemoteViews(c.getPackageName(), R.layout.w_dziennik);
        if (empty(c, v, R.id.lista)) { v.setViewVisibility(R.id.naglowek, View.INVISIBLE); v.setViewVisibility(R.id.zakladki, View.GONE); arrows(c, v, Dziennik.class, id); v.setOnClickPendingIntent(R.id.dodaj, tap(c, "home", "", "")); return v; }
        v.setViewVisibility(R.id.naglowek, View.VISIBLE);
        v.setViewVisibility(R.id.zakladki, View.VISIBLE);
        JSONObject car = Dane.cars(c).optJSONObject(Dane.index(c, id));
        String cid = car.optString("id");
        int tab = Dane.prefs(c).getInt("zakladka" + id, 0);
        v.setTextViewText(R.id.nazwa, car.optString("name") + (car.optString("plate").isEmpty() ? "" : "  " + car.optString("plate")));
        v.setTextViewText(R.id.opis, car.optString("km") + " · " + car.optString("cost") + " w " + car.optString("year"));
        int[] tabs = { R.id.z0, R.id.z1, R.id.z2 };
        for (int i = 0; i < 3; i++) {
            v.setInt(tabs[i], "setBackgroundResource", i == tab ? R.drawable.w_zakladka : R.drawable.w_zakladka0);
            v.setTextColor(tabs[i], i == tab ? 0xFF69F1CF : 0xFFB9C3CF);
            v.setOnClickPendingIntent(tabs[i], action(c, Dziennik.class, ZAKLADKA, id, i));
        }
        arrows(c, v, Dziennik.class, id);
        v.setOnClickPendingIntent(R.id.dodaj, tap(c, tab == 2 ? "rem" : "add", cid, ""));
        v.setOnClickPendingIntent(R.id.naglowek, tap(c, tab == 0 ? "book" : tab == 1 ? "cost" : "rem", cid, ""));
        List<RemoteViews> rows = new ArrayList<>();
        JSONArray a = car.optJSONArray(tab == 0 ? "entries" : tab == 1 ? "costs" : "terms");
        for (int i = 0; a != null && i < a.length(); i++) {
            JSONObject o = a.optJSONObject(i);
            if (tab == 2) { Object[] l = left(o); rows.add(row(c, o.optString("t"), o.optString("title"), o.optString("sub"), (String) l[0], (int) l[1], -1, "term", cid, o.optString("id"))); }
            else rows.add(row(c, o.optString("t"), o.optString("title"), o.optString("sub"), o.optString("val"), 0xFFF4F8FC, tab == 1 ? o.optInt("part") : -1, tab == 0 ? "entry" : "cost", cid, o.optString("id")));
        }
        list(c, v, id, rows, tab == 0 ? "Brak wpisów" : tab == 1 ? "Brak kosztów w tym roku" : "Brak zapisanych terminów");
        return v;
    }

    // ---------- rysunki ----------
    static Bitmap bar(int part, int color) {
        Bitmap b = Bitmap.createBitmap(240, 8, Bitmap.Config.ARGB_8888);
        Canvas g = new Canvas(b);
        Paint p = new Paint(Paint.ANTI_ALIAS_FLAG);
        p.setColor(0x1FFFFFFF);
        g.drawRoundRect(0, 0, 240, 8, 4, 4, p);
        p.setColor(color);
        g.drawRoundRect(0, 0, Math.max(8, 240 * part / 1000f), 8, 4, 4, p);
        return b;
    }
    static Bitmap plate(String text) {
        Paint t = new Paint(Paint.ANTI_ALIAS_FLAG);
        t.setTypeface(Typeface.create("sans-serif-condensed", Typeface.BOLD));
        t.setTextSize(52);
        t.setLetterSpacing(.05f);
        float w = 64 + t.measureText(text) + 14;
        Bitmap b = Bitmap.createBitmap(Math.round(w), 68, Bitmap.Config.ARGB_8888);
        Canvas g = new Canvas(b);
        Paint p = new Paint(Paint.ANTI_ALIAS_FLAG);
        p.setColor(0xFF10151B);
        g.drawRoundRect(0, 0, w, 68, 11, 11, p);
        p.setColor(0xFFFBFCFA);
        g.drawRoundRect(3, 3, w - 3, 65, 9, 9, p);
        p.setColor(0xFF003F99);
        g.drawRoundRect(new RectF(3, 3, 46, 65), 9, 9, p);
        g.drawRect(30, 3, 46, 65, p);
        p.setColor(0xFFFFD21F);
        for (int i = 0; i < 12; i++) g.drawCircle(24.5f + 11 * (float) Math.sin(i * Math.PI / 6), 22 - 11 * (float) Math.cos(i * Math.PI / 6), 1.9f, p);
        p.setColor(0xFFFFFFFF);
        p.setTypeface(Typeface.DEFAULT_BOLD);
        p.setTextSize(18);
        p.setTextAlign(Paint.Align.CENTER);
        g.drawText("PL", 24.5f, 57, p);
        t.setColor(0xFF111111);
        g.drawText(text, 58, 52, t);
        return b;
    }
}
