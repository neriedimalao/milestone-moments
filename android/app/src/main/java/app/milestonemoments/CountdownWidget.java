package app.milestonemoments;

import android.Manifest;
import android.app.AlarmManager;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Build;
import android.os.SystemClock;
import android.view.View;
import android.widget.RemoteViews;

import org.json.JSONObject;

import java.io.BufferedReader;
import java.io.InputStreamReader;
import java.net.HttpURLConnection;
import java.net.URL;
import java.text.SimpleDateFormat;
import java.util.Calendar;
import java.util.Date;
import java.util.HashSet;
import java.util.Locale;
import java.util.Set;

/**
 * Home screen countdown (small), and the base for {@link QuoteWidget} (wide, with a daily quote).
 * Shows days left; in the final 24 hours a live ticking hh:mm:ss clock; at zero it celebrates.
 * Each widget is drawn in the style that was picked in the app.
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
            refreshAndFetch(c);
            return;
        }
        if (ACTION_TICK.equals(action)
                || Intent.ACTION_BOOT_COMPLETED.equals(action)
                || "android.app.action.SCHEDULE_EXACT_ALARM_PERMISSION_STATE_CHANGED".equals(action)) {
            refreshAndFetch(c); // also re-arms the alarm after a restart or a permission change
            return;
        }
        super.onReceive(c, intent);
    }

    @Override
    public void onUpdate(Context c, AppWidgetManager mgr, int[] ids) {
        refreshAndFetch(c);
    }

    @Override
    public void onDeleted(Context c, int[] ids) {
        for (int id : ids) WidgetEvent.forget(c, id);
    }

    @Override
    public void onDisabled(Context c) {
        refreshAll(c); // cancels the alarm if no widgets of either size are left
    }

    /** Redraws now, then fetches any missing quotes in the background (while this broadcast is kept alive). */
    private void refreshAndFetch(Context c) {
        refreshAll(c);
        if (needsQuotes(c)) fetchQuotesInBackground(c.getApplicationContext(), goAsync());
    }

    // ---------------------------------------------------------------- drawing

    static int[] allIds(Context c) {
        AppWidgetManager mgr = AppWidgetManager.getInstance(c);
        int[] small = mgr.getAppWidgetIds(new ComponentName(c, CountdownWidget.class));
        int[] wide = mgr.getAppWidgetIds(new ComponentName(c, QuoteWidget.class));
        int[] all = new int[small.length + wide.length];
        System.arraycopy(small, 0, all, 0, small.length);
        System.arraycopy(wide, 0, all, small.length, wide.length);
        return all;
    }

    private static Set<Integer> wideIds(Context c) {
        Set<Integer> s = new HashSet<>();
        for (int id : AppWidgetManager.getInstance(c).getAppWidgetIds(new ComponentName(c, QuoteWidget.class))) s.add(id);
        return s;
    }

    /** Redraws every widget and sets an alarm for the next time one needs to change. */
    static void refreshAll(Context c) {
        AppWidgetManager mgr = AppWidgetManager.getInstance(c);
        Set<Integer> wide = wideIds(c);
        long next = Long.MAX_VALUE;
        for (int id : allIds(c)) {
            next = Math.min(next, draw(c, mgr, id, wide.contains(id)));
        }
        if (!wide.isEmpty()) next = Math.min(next, nextMidnight() + 60_000); // a new quote each day
        schedule(c, next);
    }

    /**
     * Wakes the widget at {@code at}. Uses an exact alarm so it flips to 🎉 (and notifies) right on
     * time. On Android 12+ that needs "Alarms & reminders" access; without it Android may run the
     * alarm up to about 10 minutes late, which is the best it allows.
     */
    private static void schedule(Context c, long at) {
        PendingIntent tick = tickIntent(c);
        AlarmManager am = alarms(c);
        if (at == Long.MAX_VALUE) {
            am.cancel(tick);
        } else if (Build.VERSION.SDK_INT >= 31 && !am.canScheduleExactAlarms()) {
            am.setWindow(AlarmManager.RTC_WAKEUP, at, 60_000, tick);
        } else if (Build.VERSION.SDK_INT >= 23) {
            am.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, tick);
        } else {
            am.setExact(AlarmManager.RTC_WAKEUP, at, tick);
        }
    }

    static boolean canUseExactAlarms(Context c) {
        return Build.VERSION.SDK_INT < 31 || alarms(c).canScheduleExactAlarms();
    }

    /** Draws one widget. Returns when it next needs redrawing, or Long.MAX_VALUE. */
    private static long draw(Context c, AppWidgetManager mgr, int widgetId, boolean wide) {
        WidgetEvent ev = WidgetEvent.forWidget(c, widgetId);
        if (ev == null) {
            ev = WidgetEvent.last(c); // added from the widget list: show the latest pinned one
            if (ev != null) WidgetEvent.setForWidget(c, widgetId, ev);
        }

        String theme = ev == null ? "clean" : ev.theme;
        boolean loud = "wacky".equals(theme);
        RemoteViews v = new RemoteViews(c.getPackageName(), layoutFor(theme, wide));
        v.setOnClickPendingIntent(R.id.widget_root, openAppIntent(c));
        long next = Long.MAX_VALUE;

        if (ev == null) {
            v.setTextViewText(R.id.widget_emoji, "📌"); // pin
            v.setTextViewText(R.id.widget_title, c.getString(R.string.app_name));
            showBig(v, "—");
            v.setTextViewText(R.id.widget_label, c.getString(R.string.widget_empty));
            v.setViewVisibility(R.id.widget_progress, View.GONE);
            if (wide) {
                v.setTextViewText(R.id.widget_quote, c.getString(R.string.widget_quote_empty));
                v.setViewVisibility(R.id.widget_author, View.GONE);
            }
            mgr.updateAppWidget(widgetId, v);
            return next;
        }

        v.setTextViewText(R.id.widget_emoji, ev.emoji);
        v.setTextViewText(R.id.widget_title, ev.title);
        long now = System.currentTimeMillis();
        long left = ev.when - now;
        String label;

        if (left <= 0) {
            showBig(v, "🎉"); // party popper
            label = c.getString(R.string.widget_done);
            if (-left < DAY && WidgetEvent.firstTimeDone(c, ev)) notifyDone(c, ev);
        } else if (left >= DAY) {
            long days = left / DAY;
            showBig(v, String.valueOf(days));
            label = c.getResources().getQuantityString(R.plurals.widget_days, (int) Math.min(days, Integer.MAX_VALUE));
            next = ev.when - days * DAY + 1000; // when the day count drops
        } else if (Build.VERSION.SDK_INT >= 24) {
            // Final day: a live ticking countdown, drawn by Android itself.
            v.setViewVisibility(R.id.widget_big, View.GONE);
            v.setViewVisibility(R.id.widget_clock, View.VISIBLE);
            v.setChronometer(R.id.widget_clock, SystemClock.elapsedRealtime() + left, null, true);
            v.setChronometerCountDown(R.id.widget_clock, true);
            label = c.getString(R.string.widget_to_go);
            next = ev.when + 1000; // celebrate at zero
        } else {
            long hours = left / HOUR;
            showBig(v, hours > 0 ? String.valueOf(hours) : "<1");
            label = c.getString(R.string.widget_hours);
            next = hours > 0 ? ev.when - hours * HOUR + 1000 : ev.when + 1000;
        }
        v.setTextViewText(R.id.widget_label, loud ? label.replace("!", "") + "!!" : label);

        // How far along the wait is: a bar, or the ring in the clock style.
        long span = ev.when - ev.created;
        int progress = ev.created <= 0 || span <= 0 ? (left <= 0 ? 1000 : 0)
                : (int) Math.max(0, Math.min(1000, (now - ev.created) * 1000 / span));
        v.setViewVisibility(R.id.widget_progress, View.VISIBLE);
        v.setProgressBar(R.id.widget_progress, 1000, progress, false);

        if ("cute".equals(theme)) {
            v.setImageViewResource(R.id.widget_critter, mochiFor(left));
        }

        if (wide) {
            JSONObject q = WidgetEvent.quote(c, widgetId);
            if (q == null) {
                v.setTextViewText(R.id.widget_quote, c.getString(R.string.widget_quote_loading));
                v.setViewVisibility(R.id.widget_author, View.GONE);
            } else {
                v.setTextViewText(R.id.widget_quote, "“" + fill(q.optString("text"), ev, left) + "”");
                String author = q.optString("author");
                v.setViewVisibility(R.id.widget_author, author.isEmpty() ? View.GONE : View.VISIBLE);
                v.setTextViewText(R.id.widget_author, "— " + author);
            }
        }
        mgr.updateAppWidget(widgetId, v);
        return next;
    }

    private static int layoutFor(String theme, boolean wide) {
        switch (theme) {
            case "classic": return wide ? R.layout.widget_classic_wide : R.layout.widget_classic;
            case "clock": return wide ? R.layout.widget_clock_wide : R.layout.widget_clock;
            case "wacky": return wide ? R.layout.widget_wacky_wide : R.layout.widget_wacky;
            case "cute": return wide ? R.layout.widget_cute_wide : R.layout.widget_cute;
            default: return wide ? R.layout.widget_clean_wide : R.layout.widget_clean;
        }
    }

    /** Mochi's mood, same rules as the app: sleepy when it's far off, excited on the last day. */
    private static int mochiFor(long left) {
        if (left <= 0) return R.drawable.mochi_party;
        if (left < DAY) return R.drawable.mochi_excited;
        if (left > 60 * DAY) return R.drawable.mochi_sleepy;
        return R.drawable.mochi_happy;
    }

    private static void showBig(RemoteViews v, String text) {
        v.setViewVisibility(R.id.widget_clock, View.GONE);
        v.setChronometer(R.id.widget_clock, SystemClock.elapsedRealtime(), null, false);
        v.setViewVisibility(R.id.widget_big, View.VISIBLE);
        v.setTextViewText(R.id.widget_big, text);
    }

    // ---------------------------------------------------------------- "it's here!" notification

    private static final String CHANNEL_DONE = "countdown_done";

    /** Pops up a notification the moment a pinned countdown reaches zero. */
    private static void notifyDone(Context c, WidgetEvent ev) {
        try {
            if (Build.VERSION.SDK_INT >= 33 && c.checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS)
                    != PackageManager.PERMISSION_GRANTED) return;
            NotificationManager nm = (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE);
            Notification.Builder b;
            if (Build.VERSION.SDK_INT >= 26) {
                NotificationChannel ch = new NotificationChannel(CHANNEL_DONE,
                        c.getString(R.string.channel_done), NotificationManager.IMPORTANCE_HIGH);
                ch.setDescription(c.getString(R.string.channel_done_description));
                nm.createNotificationChannel(ch);
                b = new Notification.Builder(c, CHANNEL_DONE);
            } else {
                b = new Notification.Builder(c)
                        .setPriority(Notification.PRIORITY_HIGH)
                        .setDefaults(Notification.DEFAULT_ALL);
            }
            String[] lines = c.getResources().getStringArray(R.array.done_lines);
            String body = lines[Math.abs(ev.id.hashCode() % lines.length)];
            b.setSmallIcon(R.drawable.ic_notification)
                    .setColor(0xFF5B5BD6)
                    .setContentTitle(c.getString(R.string.done_title, ev.emoji, ev.title))
                    .setContentText(body)
                    .setStyle(new Notification.BigTextStyle().bigText(body))
                    .setCategory(Notification.CATEGORY_REMINDER)
                    .setAutoCancel(true)
                    .setContentIntent(openAppIntent(c));
            nm.notify("done-" + ev.id, 1, b.build());
        } catch (Exception ignored) {
            // a missing notification must never break the widget
        }
    }

    // ---------------------------------------------------------------- quotes

    /** Which quote a widget should show today. Changes daily, and when the countdown hits its last day or zero. */
    private static String quoteKey(WidgetEvent ev) {
        return today() + "|" + phase(ev) + "|" + ev.tone + "|" + ev.movies + "|" + ev.id;
    }

    private static String phase(WidgetEvent ev) {
        long left = ev.when - System.currentTimeMillis();
        return left <= 0 ? "done" : left < DAY ? "soon" : "regular";
    }

    private static boolean needsQuotes(Context c) {
        for (int id : wideIds(c)) {
            WidgetEvent ev = WidgetEvent.forWidget(c, id);
            if (ev == null) continue;
            JSONObject q = WidgetEvent.quote(c, id);
            if (q == null || !quoteKey(ev).equals(q.optString("key"))) return true;
        }
        return false;
    }

    /**
     * Gets today's quote for each wide widget from the website (the same quotes as the app).
     * Only the countdown's random id, the date, the vibe and the movie setting are sent; the name
     * stays on the phone. If there's no internet, yesterday's quote stays until the next try.
     */
    static void fetchQuotesInBackground(final Context app, final android.content.BroadcastReceiver.PendingResult done) {
        new Thread(() -> {
            boolean changed = false;
            try {
                for (int id : wideIds(app)) {
                    WidgetEvent ev = WidgetEvent.forWidget(app, id);
                    if (ev == null) continue;
                    String key = quoteKey(ev);
                    JSONObject have = WidgetEvent.quote(app, id);
                    if (have != null && key.equals(have.optString("key"))) continue;
                    JSONObject got = download(app, ev);
                    if (got != null) {
                        WidgetEvent.setQuote(app, id, key, got.optString("text"), got.optString("author"));
                        changed = true;
                    }
                }
                if (changed) refreshAll(app);
            } catch (Exception ignored) {
                // try again at the next update
            } finally {
                if (done != null) done.finish();
            }
        }).start();
    }

    private static JSONObject download(Context c, WidgetEvent ev) {
        HttpURLConnection conn = null;
        try {
            Uri site = Uri.parse(c.getString(R.string.launchUrl));
            String url = site.getScheme() + "://" + site.getEncodedAuthority() + "/api/quote"
                    + "?seed=" + Uri.encode(ev.id + today())
                    + "&tone=" + Uri.encode(ev.tone)
                    + "&phase=" + phase(ev)
                    + "&movies=" + (ev.movies ? "1" : "0");
            conn = (HttpURLConnection) new URL(url).openConnection();
            conn.setConnectTimeout(4000);
            conn.setReadTimeout(4000);
            if (conn.getResponseCode() != 200) return null;
            StringBuilder sb = new StringBuilder();
            try (BufferedReader r = new BufferedReader(new InputStreamReader(conn.getInputStream(), "UTF-8"))) {
                String line;
                while ((line = r.readLine()) != null) sb.append(line);
            }
            JSONObject o = new JSONObject(sb.toString());
            return o.has("text") ? o : null;
        } catch (Exception e) {
            return null;
        } finally {
            if (conn != null) conn.disconnect();
        }
    }

    /** Fills {title} and {left} on the phone, like the app does. */
    private static String fill(String text, WidgetEvent ev, long left) {
        return text.replace("{title}", ev.title).replace("{left}", humanLeft(left));
    }

    private static String humanLeft(long ms) {
        if (ms <= 0) return "no time at all";
        long s = ms / 1000, d = s / 86400, h = (s % 86400) / 3600, m = (s % 3600) / 60;
        if (d >= 1) return plural(d, "day");
        if (h >= 1) return plural(h, "hour");
        if (m >= 1) return plural(m, "minute");
        return "a few seconds";
    }

    private static String plural(long n, String w) {
        return n + " " + w + (n == 1 ? "" : "s");
    }

    private static String today() {
        return new SimpleDateFormat("yyyy-MM-dd", Locale.US).format(new Date());
    }

    private static long nextMidnight() {
        Calendar cal = Calendar.getInstance();
        cal.add(Calendar.DAY_OF_YEAR, 1);
        cal.set(Calendar.HOUR_OF_DAY, 0);
        cal.set(Calendar.MINUTE, 0);
        cal.set(Calendar.SECOND, 0);
        cal.set(Calendar.MILLISECOND, 0);
        return cal.getTimeInMillis();
    }

    // ---------------------------------------------------------------- plumbing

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
