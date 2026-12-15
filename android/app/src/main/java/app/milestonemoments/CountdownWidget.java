package app.milestonemoments;

import android.app.AlarmManager;
import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.os.Build;
import android.os.SystemClock;
import android.view.View;
import android.widget.RemoteViews;

/**
 * Home screen countdown. Shows days left; in the final 24 hours it switches to
 * a live ticking hh:mm:ss clock, and at zero it celebrates.
 */
public class CountdownWidget extends AppWidgetProvider {

    static final String ACTION_PINNED = "app.milestonemoments.WIDGET_PINNED";
    static final String ACTION_TICK = "app.milestonemoments.WIDGET_TICK";
    static final String EXTRA_EVENT = "event";

    private static final long HOUR = 3_600_000L;
    private static final long DAY = 24 * HOUR;

    @Override
    public void onReceive(Context c, Intent intent) {
        String action = intent.getAction();
        if (ACTION_PINNED.equals(action)) {
            int wid = intent.getIntExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, AppWidgetManager.INVALID_APPWIDGET_ID);
            WidgetEvent ev = WidgetEvent.fromJson(intent.getStringExtra(EXTRA_EVENT));
            if (wid != AppWidgetManager.INVALID_APPWIDGET_ID && ev != null) {
                WidgetEvent.setForWidget(c, wid, ev);
            }
            refreshAll(c);
            return;
        }
        if (ACTION_TICK.equals(action)) {
            refreshAll(c);
            return;
        }
        super.onReceive(c, intent);
    }

    @Override
    public void onUpdate(Context c, AppWidgetManager mgr, int[] ids) {
        refreshAll(c);
    }

    @Override
    public void onDeleted(Context c, int[] ids) {
        for (int id : ids) WidgetEvent.forget(c, id);
    }

    @Override
    public void onDisabled(Context c) {
        alarms(c).cancel(tickIntent(c));
    }

    /** Redraws every widget and sets an alarm for the next time one needs to change. */
    static void refreshAll(Context c) {
        AppWidgetManager mgr = AppWidgetManager.getInstance(c);
        int[] ids = mgr.getAppWidgetIds(new ComponentName(c, CountdownWidget.class));
        long next = Long.MAX_VALUE;
        for (int id : ids) {
            next = Math.min(next, draw(c, mgr, id));
        }
        PendingIntent tick = tickIntent(c);
        AlarmManager am = alarms(c);
        if (next == Long.MAX_VALUE) {
            am.cancel(tick);
        } else if (Build.VERSION.SDK_INT >= 23) {
            am.setAndAllowWhileIdle(AlarmManager.RTC, next, tick);
        } else {
            am.set(AlarmManager.RTC, next, tick);
        }
    }

    /** Draws one widget. Returns when it next needs redrawing, or Long.MAX_VALUE. */
    private static long draw(Context c, AppWidgetManager mgr, int widgetId) {
        WidgetEvent ev = WidgetEvent.forWidget(c, widgetId);
        if (ev == null) {
            ev = WidgetEvent.last(c); // added from the widget list: show the latest 📌
            if (ev != null) WidgetEvent.setForWidget(c, widgetId, ev);
        }

        RemoteViews v = new RemoteViews(c.getPackageName(), R.layout.widget_countdown);
        v.setOnClickPendingIntent(R.id.widget_root, openAppIntent(c));
        long next = Long.MAX_VALUE;

        if (ev == null) {
            v.setTextViewText(R.id.widget_title, c.getString(R.string.app_name));
            showBig(v, "📌"); // 📌
            v.setTextViewText(R.id.widget_label, c.getString(R.string.widget_empty));
        } else {
            v.setTextViewText(R.id.widget_title, ev.emoji + "  " + ev.title);
            long now = System.currentTimeMillis();
            long left = ev.when - now;

            if (left <= 0) {
                showBig(v, "🎉"); // 🎉
                v.setTextViewText(R.id.widget_label, c.getString(R.string.widget_done));
            } else if (left >= DAY) {
                long days = left / DAY;
                showBig(v, String.valueOf(days));
                v.setTextViewText(R.id.widget_label, c.getResources()
                        .getQuantityString(R.plurals.widget_days, (int) Math.min(days, Integer.MAX_VALUE)));
                next = ev.when - days * DAY + 1000; // when the day count drops
            } else if (Build.VERSION.SDK_INT >= 24) {
                // Final day: a live ticking countdown, drawn by Android itself.
                v.setViewVisibility(R.id.widget_big, View.GONE);
                v.setViewVisibility(R.id.widget_clock, View.VISIBLE);
                v.setChronometer(R.id.widget_clock, SystemClock.elapsedRealtime() + left, null, true);
                v.setChronometerCountDown(R.id.widget_clock, true);
                v.setTextViewText(R.id.widget_label, c.getString(R.string.widget_to_go));
                next = ev.when + 1000; // celebrate at zero
            } else {
                long hours = left / HOUR;
                showBig(v, hours > 0 ? String.valueOf(hours) : "<1");
                v.setTextViewText(R.id.widget_label, c.getString(R.string.widget_hours));
                next = hours > 0 ? ev.when - hours * HOUR + 1000 : ev.when + 1000;
            }
        }
        mgr.updateAppWidget(widgetId, v);
        return next;
    }

    private static void showBig(RemoteViews v, String text) {
        v.setViewVisibility(R.id.widget_clock, View.GONE);
        v.setChronometer(R.id.widget_clock, SystemClock.elapsedRealtime(), null, false);
        v.setViewVisibility(R.id.widget_big, View.VISIBLE);
        v.setTextViewText(R.id.widget_big, text);
    }

    private static PendingIntent openAppIntent(Context c) {
        Intent open = c.getPackageManager().getLaunchIntentForPackage(c.getPackageName());
        if (open == null) open = new Intent();
        return PendingIntent.getActivity(c, 0, open, PendingIntent.FLAG_UPDATE_CURRENT | immutable());
    }

    private static PendingIntent tickIntent(Context c) {
        Intent tick = new Intent(c, CountdownWidget.class).setAction(ACTION_TICK);
        return PendingIntent.getBroadcast(c, 1, tick, PendingIntent.FLAG_UPDATE_CURRENT | immutable());
    }

    private static int immutable() {
        return Build.VERSION.SDK_INT >= 23 ? PendingIntent.FLAG_IMMUTABLE : 0;
    }

    private static AlarmManager alarms(Context c) {
        return (AlarmManager) c.getSystemService(Context.ALARM_SERVICE);
    }
}
