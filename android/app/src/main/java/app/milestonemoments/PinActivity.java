package app.milestonemoments;

import android.app.Activity;
import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.content.ComponentName;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.widget.Toast;

/**
 * Invisible screen that runs when someone taps 📌 on a countdown in the app.
 * The website sends: mmwidget://widget?id=…&t=title&e=emoji&d=targetMillis
 * If a widget already shows that countdown it is updated; otherwise Android
 * is asked to add a new widget to the home screen.
 */
public class PinActivity extends Activity {

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        try {
            handle(getIntent());
        } catch (Exception e) {
            Toast.makeText(this, R.string.pin_failed, Toast.LENGTH_LONG).show();
        }
        finish();
    }

    private void handle(Intent intent) {
        Uri u = intent == null ? null : intent.getData();
        if (u == null) return;
        String id = u.getQueryParameter("id");
        String title = u.getQueryParameter("t");
        String emoji = u.getQueryParameter("e");
        String date = u.getQueryParameter("d");
        if (id == null || title == null || date == null) return;

        WidgetEvent ev = new WidgetEvent(
                clip(id, 40), clip(title, 60), emoji == null ? "\uD83C\uDF89" : clip(emoji, 8), Long.parseLong(date));
        WidgetEvent.setLast(this, ev);

        AppWidgetManager mgr = AppWidgetManager.getInstance(this);
        ComponentName provider = new ComponentName(this, CountdownWidget.class);

        // Already on the home screen? Just refresh it.
        boolean updated = false;
        for (int wid : mgr.getAppWidgetIds(provider)) {
            WidgetEvent cur = WidgetEvent.forWidget(this, wid);
            if (cur != null && cur.id.equals(ev.id)) {
                WidgetEvent.setForWidget(this, wid, ev);
                updated = true;
            }
        }
        if (updated) {
            CountdownWidget.refreshAll(this);
            Toast.makeText(this, R.string.pin_updated, Toast.LENGTH_SHORT).show();
            return;
        }

        if (Build.VERSION.SDK_INT >= 26 && mgr.isRequestPinAppWidgetSupported()) {
            Intent done = new Intent(this, CountdownWidget.class)
                    .setAction(CountdownWidget.ACTION_PINNED)
                    .putExtra(CountdownWidget.EXTRA_EVENT, ev.toJson());
            int flags = PendingIntent.FLAG_UPDATE_CURRENT;
            if (Build.VERSION.SDK_INT >= 31) flags |= PendingIntent.FLAG_MUTABLE; // Android adds the widget id
            PendingIntent callback = PendingIntent.getBroadcast(this, ev.id.hashCode(), done, flags);
            mgr.requestPinAppWidget(provider, null, callback);
        } else {
            Toast.makeText(this, R.string.pin_manual, Toast.LENGTH_LONG).show();
        }
    }

    private static String clip(String s, int max) {
        return s.length() > max ? s.substring(0, max) : s;
    }
}
