package pl.jarex.autodziennik;

import android.app.Activity;
import android.appwidget.AppWidgetHost;
import android.appwidget.AppWidgetHostView;
import android.appwidget.AppWidgetManager;
import android.content.ComponentName;
import android.os.Bundle;
import android.widget.LinearLayout;

/** Tylko wersja testowa: pokazuje prawdziwe widgety jeden pod drugim. */
public class Podglad extends Activity {
    private AppWidgetHost host;
    @Override protected void onCreate(Bundle b) {
        super.onCreate(b);
        LinearLayout box = new LinearLayout(this);
        box.setOrientation(LinearLayout.VERTICAL);
        float d = getResources().getDisplayMetrics().density;
        box.setPadding((int) (14 * d), (int) (50 * d), (int) (14 * d), 0);
        box.setBackgroundColor(0xFF35506B);
        setContentView(box);
        host = new AppWidgetHost(this, 77);
        host.deleteHost();
        host = new AppWidgetHost(this, 77);
        AppWidgetManager m = AppWidgetManager.getInstance(this);
        Class<?>[] kinds = { Widgety.Auto.class, Widgety.Terminy.class, Widgety.Dziennik.class };
        int[] heights = { 180, 215, 310 };
        for (int i = 0; i < 3; i++) {
            int id = host.allocateAppWidgetId();
            Bundle o = new Bundle();
            o.putInt(AppWidgetManager.OPTION_APPWIDGET_MAX_HEIGHT, heights[i]);
            if (!m.bindAppWidgetIdIfAllowed(id, new ComponentName(this, kinds[i]), o)) { android.util.Log.e("Podglad", "brak zgody"); return; }
            AppWidgetHostView v = host.createView(this, id, m.getAppWidgetInfo(id));
            v.setPadding(0, 0, 0, 0);
            LinearLayout.LayoutParams p = new LinearLayout.LayoutParams(-1, (int) (heights[i] * d));
            p.bottomMargin = (int) (12 * d);
            box.addView(v, p);
        }
        host.startListening();
        Widgety.refresh(this);
    }
}
