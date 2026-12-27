package pl.jarex.autodziennik;

import android.app.job.JobInfo;
import android.app.job.JobParameters;
import android.app.job.JobScheduler;
import android.app.job.JobService;
import android.content.ComponentName;
import android.content.Context;
import android.os.Handler;
import android.os.Looper;
import android.webkit.WebView;

/** Co kilka godzin po cichu wczytuje dane, żeby widgety i powiadomienia znały też zmiany wprowadzone przez inne osoby. */
public class Odswiez extends JobService {
    private static final int ID = 1;
    private final Handler handler = new Handler(Looper.getMainLooper());
    private WebView web;

    static void plan(Context c, boolean on) {
        JobScheduler s = c.getSystemService(JobScheduler.class);
        if (!on) { s.cancel(ID); return; }
        if (s.getPendingJob(ID) != null) return;
        s.schedule(new JobInfo.Builder(ID, new ComponentName(c, Odswiez.class)).setRequiredNetworkType(JobInfo.NETWORK_TYPE_ANY).setPeriodic(2 * 3600_000L).setPersisted(true).build());
    }

    @Override
    public boolean onStartJob(JobParameters p) {
        Alarmy.run(getApplicationContext());
        Widgety.refresh(getApplicationContext());
        if (MainActivity.visible || !Dane.signed(this)) return false;
        try {
            web = Okno.create(getApplicationContext(), m -> false);
            web.loadUrl(Okno.HOME);
        } catch (Exception e) { return false; }
        // Strona sama przekazuje dane mostem; dajemy jej czas na pobranie nowości z serwera.
        handler.postDelayed(() -> { close(); jobFinished(p, false); }, 40_000);
        return true;
    }

    @Override
    public boolean onStopJob(JobParameters p) { handler.removeCallbacksAndMessages(null); close(); return false; }

    private void close() { if (web != null) { web.destroy(); web = null; } }
}
