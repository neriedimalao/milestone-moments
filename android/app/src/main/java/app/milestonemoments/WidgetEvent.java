package app.milestonemoments;

import android.content.Context;
import android.content.SharedPreferences;

import org.json.JSONObject;

/** One countdown shown on a widget, plus where widgets remember theirs. */
final class WidgetEvent {
    final String id;
    final String title;
    final String emoji;
    final long when; // target time, milliseconds since 1970

    WidgetEvent(String id, String title, String emoji, long when) {
        this.id = id;
        this.title = title;
        this.emoji = emoji;
        this.when = when;
    }

    String toJson() {
        try {
            return new JSONObject()
                    .put("id", id).put("title", title).put("emoji", emoji).put("when", when)
                    .toString();
        } catch (Exception e) {
            return null;
        }
    }

    static WidgetEvent fromJson(String json) {
        if (json == null) return null;
        try {
            JSONObject o = new JSONObject(json);
            return new WidgetEvent(o.getString("id"), o.getString("title"),
                    o.optString("emoji", "\uD83C\uDF89"), o.getLong("when"));
        } catch (Exception e) {
            return null;
        }
    }

    // ---- storage ----

    private static SharedPreferences prefs(Context c) {
        return c.getSharedPreferences("widgets", Context.MODE_PRIVATE);
    }

    /** The countdown a given widget shows, or null. */
    static WidgetEvent forWidget(Context c, int widgetId) {
        return fromJson(prefs(c).getString("w" + widgetId, null));
    }

    static void setForWidget(Context c, int widgetId, WidgetEvent ev) {
        prefs(c).edit().putString("w" + widgetId, ev.toJson()).apply();
    }

    static void forget(Context c, int widgetId) {
        prefs(c).edit().remove("w" + widgetId).apply();
    }

    /** The countdown most recently sent from the app; new widgets start with it. */
    static WidgetEvent last(Context c) {
        return fromJson(prefs(c).getString("last", null));
    }

    static void setLast(Context c, WidgetEvent ev) {
        prefs(c).edit().putString("last", ev.toJson()).apply();
    }
}
