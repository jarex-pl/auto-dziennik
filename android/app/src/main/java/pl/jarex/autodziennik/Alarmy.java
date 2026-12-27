package pl.jarex.autodziennik;

import android.Manifest;
import android.app.AlarmManager;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.os.Build;
import org.json.JSONArray;
import org.json.JSONObject;

/** Powiadomienia o wizytach i terminach. Zawsze ustawiony jest jeden alarm: na najbliższe powiadomienie. */
public class Alarmy extends BroadcastReceiver {
    private static final String CHANNEL = "terminy", LAST = "ostatnie";

    @Override
    public void onReceive(Context c, Intent i) {
        run(c);
        Widgety.refresh(c);
    }

    static boolean allowed(Context c) {
        return (Build.VERSION.SDK_INT < 33 || c.checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) == PackageManager.PERMISSION_GRANTED)
            && c.getSystemService(NotificationManager.class).areNotificationsEnabled();
    }

    /** Zapisuje nowy stan: najpierw wysyła to, co było zaległe, potem planuje od teraz. */
    static void sync(Context c, String json) throws Exception {
        run(c);
        Dane.save(c, json);
        Dane.prefs(c).edit().putLong(LAST, System.currentTimeMillis()).apply();
        plan(c);
    }

    static synchronized void run(Context c) {
        long now = System.currentTimeMillis(), last = Dane.prefs(c).getLong(LAST, now);
        // Po długim wyłączeniu telefonu nie zasypujemy starymi powiadomieniami.
        last = Math.max(last, now - 12 * 3600_000L);
        JSONArray cars = Dane.cars(c);
        for (int i = 0; i < cars.length(); i++) {
            JSONObject car = cars.optJSONObject(i);
            JSONArray a = car.optJSONArray("alerts");
            for (int k = 0; a != null && k < a.length(); k++) {
                JSONObject x = a.optJSONObject(k);
                long at = x.optLong("at");
                if (at > last && at <= now) show(c, x.optString("title"), x.optString("text"), car.optString("id"), x.optString("term"));
            }
        }
        Dane.prefs(c).edit().putLong(LAST, now).apply();
        plan(c);
    }

    private static void plan(Context c) {
        long now = System.currentTimeMillis(), next = Long.MAX_VALUE;
        JSONArray cars = Dane.cars(c);
        for (int i = 0; i < cars.length(); i++) {
            JSONArray a = cars.optJSONObject(i).optJSONArray("alerts");
            for (int k = 0; a != null && k < a.length(); k++) { long at = a.optJSONObject(k).optLong("at"); if (at > now && at < next) next = at; }
        }
        AlarmManager m = c.getSystemService(AlarmManager.class);
        PendingIntent p = PendingIntent.getBroadcast(c, 0, new Intent(c, Alarmy.class).setAction("pl.jarex.autodziennik.ALARM"), PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        if (next == Long.MAX_VALUE) { m.cancel(p); return; }
        try {
            if (Build.VERSION.SDK_INT < 31 || m.canScheduleExactAlarms()) m.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, next, p);
            else m.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, next, p);
        } catch (SecurityException e) { m.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, next, p); }
    }

    static boolean show(Context c, String title, String text, String car, String term) {
        if (!allowed(c)) return false;
        NotificationManager m = c.getSystemService(NotificationManager.class);
        NotificationChannel ch = new NotificationChannel(CHANNEL, "Wizyty i terminy", NotificationManager.IMPORTANCE_HIGH);
        ch.setDescription("Przypomnienia o wizytach, ubezpieczeniu i badaniach");
        m.createNotificationChannel(ch);
        PendingIntent tap = PendingIntent.getActivity(c, 0, Widgety.open(c, term.isEmpty() ? "home" : "term", car, term), PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        m.notify(term.hashCode(), new Notification.Builder(c, CHANNEL).setSmallIcon(R.drawable.t_calendar).setColor(0xFF14A88A).setContentTitle(title).setContentText(text)
            .setStyle(new Notification.BigTextStyle().bigText(text)).setContentIntent(tap).setAutoCancel(true).setCategory(Notification.CATEGORY_REMINDER).build());
        return true;
    }
}
