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
        String theme = u.getQueryParameter("th");
        AppWidgetManager mgr = AppWidgetManager.getInstance(this);

        // The style was changed in the app: restyle every widget to match, quietly.
        if (u.getQueryParameter("restyle") != null) {
            for (int wid : CountdownWidget.allIds(this)) {
                WidgetEvent cur = WidgetEvent.forWidget(this, wid);
                if (cur != null) WidgetEvent.setForWidget(this, wid, cur.withTheme(theme));
            }
            WidgetEvent last = WidgetEvent.last(this);
            if (last != null) WidgetEvent.setLast(this, last.withTheme(theme));
            CountdownWidget.refreshAll(this);
            return;
        }

        String id = u.getQueryParameter("id");
        String title = u.getQueryParameter("t");
        String emoji = u.getQueryParameter("e");
        String date = u.getQueryParameter("d");
        String created = u.getQueryParameter("c");
        if (id == null || title == null || date == null) return;
        boolean wide = "1".equals(u.getQueryParameter("w"));

        WidgetEvent ev = new WidgetEvent(
                clip(id, 40), clip(title, 60), emoji == null ? "\uD83C\uDF89" : clip(emoji, 8),
                Long.parseLong(date), created == null ? 0 : Long.parseLong(created), theme,
                u.getQueryParameter("to"), !"0".equals(u.getQueryParameter("mv")));
        WidgetEvent.setLast(this, ev);

        // Already on the home screen in this size? Just refresh it (and keep the other size in step).
        ComponentName provider = new ComponentName(this, wide ? QuoteWidget.class : CountdownWidget.class);
        boolean sameSizeExists = false;
        for (int wid : CountdownWidget.allIds(this)) {
            WidgetEvent cur = WidgetEvent.forWidget(this, wid);
            if (cur != null && cur.id.equals(ev.id)) WidgetEvent.setForWidget(this, wid, ev);
        }
        for (int wid : mgr.getAppWidgetIds(provider)) {
            WidgetEvent cur = WidgetEvent.forWidget(this, wid);
            if (cur != null && cur.id.equals(ev.id)) sameSizeExists = true;
        }
        if (sameSizeExists) {
            CountdownWidget.refreshAll(this);
            CountdownWidget.fetchQuotesInBackground(getApplicationContext(), null);
            Toast.makeText(this, R.string.pin_updated, Toast.LENGTH_SHORT).show();
            return;
        }

        if (Build.VERSION.SDK_INT >= 26 && mgr.isRequestPinAppWidgetSupported()) {
            Intent done = new Intent(this, CountdownWidget.class)
                    .setAction(CountdownWidget.ACTION_PINNED)
                    .putExtra(CountdownWidget.EXTRA_EVENT, ev.toJson());
            int flags = PendingIntent.FLAG_UPDATE_CURRENT;
            if (Build.VERSION.SDK_INT >= 31) flags |= PendingIntent.FLAG_MUTABLE; // Android adds the widget id
            PendingIntent callback = PendingIntent.getBroadcast(this, (ev.id + wide).hashCode(), done, flags);
            mgr.requestPinAppWidget(provider, null, callback);
        } else {
            Toast.makeText(this, R.string.pin_manual, Toast.LENGTH_LONG).show();
        }
    }

    private static String clip(String s, int max) {
        return s.length() > max ? s.substring(0, max) : s;
    }
}
