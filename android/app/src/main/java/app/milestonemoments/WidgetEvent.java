package app.milestonemoments;

import android.content.Context;
import android.content.SharedPreferences;

import org.json.JSONObject;

/** One countdown shown on a widget, plus where widgets remember theirs. */
final class WidgetEvent {
    static final String[] THEMES = {"clean", "classic", "clock", "wacky", "cute"};

    final String id;
    final String title;
    final String emoji;
    final long when;    // target time, milliseconds since 1970
    final long created; // when the countdown started (for the progress bar); 0 if unknown
    final String theme; // one of THEMES: the style picked in the app
    final String tone;  // serious, silly or mixed: which quotes the wide widget shows
    final boolean movies; // include movie quotes

    WidgetEvent(String id, String title, String emoji, long when, long created, String theme,
                String tone, boolean movies) {
        this.id = id;
        this.title = title;
        this.emoji = emoji;
        this.when = when;
        this.created = created;
        this.theme = cleanTheme(theme);
        this.tone = "silly".equals(tone) || "mixed".equals(tone) ? tone : "serious";
        this.movies = movies;
    }

    WidgetEvent withTheme(String newTheme) {
        return new WidgetEvent(id, title, emoji, when, created, newTheme, tone, movies);
    }

    static String cleanTheme(String t) {
        for (String ok : THEMES) if (ok.equals(t)) return ok;
        return "clean";
    }

    String toJson() {
        try {
            return new JSONObject()
                    .put("id", id).put("title", title).put("emoji", emoji).put("when", when)
                    .put("created", created).put("theme", theme).put("tone", tone).put("movies", movies)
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
                    o.optString("emoji", "\uD83C\uDF89"), o.getLong("when"),
                    o.optLong("created", 0), o.optString("theme", "clean"),
                    o.optString("tone", "serious"), o.optBoolean("movies", true));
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
        prefs(c).edit().remove("w" + widgetId).remove("q" + widgetId).apply();
    }

    /** The countdown most recently sent from the app; new widgets start with it. */
    static WidgetEvent last(Context c) {
        return fromJson(prefs(c).getString("last", null));
    }

    static void setLast(Context c, WidgetEvent ev) {
        prefs(c).edit().putString("last", ev.toJson()).apply();
    }

    // ---- the wide widget's quote of the day ----

    /** Saved quote for a widget: {key, text, author}, or null. key says which day/vibe it was for. */
    static JSONObject quote(Context c, int widgetId) {
        try {
            String s = prefs(c).getString("q" + widgetId, null);
            return s == null ? null : new JSONObject(s);
        } catch (Exception e) {
            return null;
        }
    }

    static void setQuote(Context c, int widgetId, String key, String text, String author) {
        try {
            prefs(c).edit().putString("q" + widgetId,
                    new JSONObject().put("key", key).put("text", text).put("author", author).toString()).apply();
        } catch (Exception ignored) {
        }
    }
}
