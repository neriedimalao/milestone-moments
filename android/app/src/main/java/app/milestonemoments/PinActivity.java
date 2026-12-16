package app.milestonemoments;

import android.Manifest;
import android.app.Activity;
import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.content.ComponentName;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.provider.Settings;
import android.widget.Toast;

/**
 * Invisible screen that runs when someone taps 📌 on a countdown in the app.
 * The website sends: mmwidget://widget?id=…&t=title&e=emoji&d=targetMillis&w=wide…
 * The first time, it asks (once each) for notifications and on-time alarms, so the widget
 * can pop up "it's here!" exactly at zero. Then it updates a widget already showing that
 * countdown, or reuses a finished widget, or asks Android to add a new one.
 */
public class PinActivity extends Activity {

    private static final int ASK_NOTIFY = 1;
    private static final int ASK_ALARMS = 2;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        // If Android re-creates this screen while a permission question is open, wait for its answer.
        if (savedInstanceState == null) next();
    }

    private boolean handled;

    @Override
    public void onRequestPermissionsResult(int requestCode, String[] permissions, int[] results) {
        next();
    }

    @Override
    protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        next();
    }

    /** One step at a time: ask what's still needed (only once ever), then do the 📌, then close. */
    private void next() {
        Uri u = getIntent() == null ? null : getIntent().getData();
        boolean isPin = u != null && u.getQueryParameter("restyle") == null;

        if (isPin && Build.VERSION.SDK_INT >= 33
                && checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED
                && !WidgetEvent.askedBefore(this, "notify")) {
            requestPermissions(new String[]{Manifest.permission.POST_NOTIFICATIONS}, ASK_NOTIFY);
            return;
        }
        if (isPin && Build.VERSION.SDK_INT >= 31 && !CountdownWidget.canUseExactAlarms(this)
                && !WidgetEvent.askedBefore(this, "alarms")) {
            try {
                Toast.makeText(this, R.string.exact_alarm_ask, Toast.LENGTH_LONG).show();
                startActivityForResult(new Intent(Settings.ACTION_REQUEST_SCHEDULE_EXACT_ALARM,
                        Uri.parse("package:" + getPackageName())), ASK_ALARMS);
                return;
            } catch (Exception ignored) {
                // no such settings screen on this phone: carry on without it
            }
        }

        if (handled) return;
        handled = true;
        try {
            handle(u);
        } catch (Exception e) {
            Toast.makeText(this, R.string.pin_failed, Toast.LENGTH_LONG).show();
        }
        finish();
    }

    private void handle(Uri u) {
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
                clip(id, 40), clip(title, 60), emoji == null ? "🎉" : clip(emoji, 8),
                Long.parseLong(date), created == null ? 0 : Long.parseLong(created), theme,
                u.getQueryParameter("to"), !"0".equals(u.getQueryParameter("mv")));
        WidgetEvent.setLast(this, ev);

        ComponentName provider = new ComponentName(this, wide ? QuoteWidget.class : CountdownWidget.class);
        int[] sameSize = mgr.getAppWidgetIds(provider);

        // 1. Already on the home screen? Refresh it (both sizes, so they stay in step).
        boolean sameSizeExists = false;
        for (int wid : CountdownWidget.allIds(this)) {
            WidgetEvent cur = WidgetEvent.forWidget(this, wid);
            if (cur != null && cur.id.equals(ev.id)) WidgetEvent.setForWidget(this, wid, ev);
        }
        for (int wid : sameSize) {
            WidgetEvent cur = WidgetEvent.forWidget(this, wid);
            if (cur != null && cur.id.equals(ev.id)) sameSizeExists = true;
        }
        if (sameSizeExists) {
            refreshWidgets();
            Toast.makeText(this, R.string.pin_updated, Toast.LENGTH_SHORT).show();
            return;
        }

        // 2. A widget of this size whose countdown has finished (or is empty)? Reuse it.
        long now = System.currentTimeMillis();
        for (int wid : sameSize) {
            WidgetEvent cur = WidgetEvent.forWidget(this, wid);
            if (cur == null || cur.when <= now) {
                WidgetEvent.setForWidget(this, wid, ev);
                refreshWidgets();
                Toast.makeText(this, getString(R.string.pin_reused, ev.emoji + " " + ev.title), Toast.LENGTH_LONG).show();
                return;
            }
        }

        // 3. Otherwise ask Android to add a new widget.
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

    private void refreshWidgets() {
        CountdownWidget.refreshAll(this);
        CountdownWidget.fetchQuotesInBackground(getApplicationContext(), null);
    }

    private static String clip(String s, int max) {
        return s.length() > max ? s.substring(0, max) : s;
    }
}
