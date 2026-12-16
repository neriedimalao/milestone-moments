// Shared helpers for the push-notification functions.
import { createHash } from 'node:crypto';
import webpush from 'web-push';
import { getStore } from '@netlify/blobs';
import '../../public/quotes.js'; // sets globalThis.QUOTES (same quotes as the app)

const QUOTES = globalThis.QUOTES;
const MOVIE_QUOTES = globalThis.MOVIE_QUOTES;
export const DAY = 86400000;

/* ---------- Storage (Netlify Blobs, private to your site) ---------- */
export const subscribers = () => getStore('push-subscribers');
const config = () => getStore('push-config');

/* VAPID keys identify this server to the browsers' push services.
   They are created automatically on first use and kept in Netlify Blobs,
   so there is nothing to configure. To use your own keys instead, set the
   VAPID_PUBLIC_KEY and VAPID_PRIVATE_KEY environment variables in Netlify. */
export async function vapidKeys() {
  const env = process.env;
  if (env.VAPID_PUBLIC_KEY && env.VAPID_PRIVATE_KEY) {
    return { publicKey: env.VAPID_PUBLIC_KEY, privateKey: env.VAPID_PRIVATE_KEY };
  }
  let keys = await config().get('vapid', { type: 'json' });
  if (!keys) {
    keys = webpush.generateVAPIDKeys();
    await config().setJSON('vapid', keys);
  }
  return keys;
}

export async function setupWebPush() {
  const { publicKey, privateKey } = await vapidKeys();
  const site = process.env.URL && process.env.URL.startsWith('https://') ? process.env.URL : null;
  const subject = process.env.VAPID_SUBJECT || site || 'mailto:reminders@example.com';
  webpush.setVapidDetails(subject, publicKey, privateKey);
}

/** Returns true when sent, 'gone' when the subscription is dead (delete it), false on other errors. */
export async function sendPush(record, payload) {
  try {
    await webpush.sendNotification(record.subscription, JSON.stringify(payload), { TTL: 12 * 3600, urgency: 'normal' });
    return true;
  } catch (err) {
    if (err && (err.statusCode === 404 || err.statusCode === 410)) return 'gone';
    console.error('push failed', err && err.statusCode, err && err.body);
    return false;
  }
}

/* ---------- Validation ---------- */
const PUSH_HOSTS = ['fcm.googleapis.com', 'android.googleapis.com', 'push.apple.com', 'push.services.mozilla.com', 'notify.windows.com'];
export function cleanSubscription(s) {
  if (!s || typeof s.endpoint !== 'string' || !s.keys) return null;
  let url;
  try { url = new URL(s.endpoint); } catch { return null; }
  if (url.protocol !== 'https:') return null;
  if (!PUSH_HOSTS.some((h) => url.hostname === h || url.hostname.endsWith('.' + h))) return null;
  const { p256dh, auth } = s.keys;
  if (typeof p256dh !== 'string' || typeof auth !== 'string' || p256dh.length > 200 || auth.length > 100) return null;
  return { endpoint: s.endpoint, keys: { p256dh, auth } };
}
export function cleanEvents(list) {
  if (!Array.isArray(list)) return [];
  return list.slice(0, 100)
    .filter((e) => e && e.id && !Number.isNaN(Date.parse(e.target)))
    .map((e) => ({
      id: String(e.id).slice(0, 40),
      title: String(e.title || 'Countdown').slice(0, 80),
      emoji: String(e.emoji || '🎉').slice(0, 8),
      tone: ['silly', 'mixed'].includes(e.tone) ? e.tone : 'serious',
      target: new Date(e.target).toISOString(),
      celebrated: !!e.celebrated,
      widget: !!e.widget, // on an Android home screen widget, which sends its own "it's here!"
    }));
}
export const keyFor = (endpoint) => createHash('sha256').update(endpoint).digest('hex');
export const cleanTime = (t) => (/^([01]\d|2[0-3]):[0-5]\d$/.test(t) ? t : '09:00');
export function cleanTz(tz) {
  try { new Intl.DateTimeFormat('en', { timeZone: tz }); return String(tz); } catch { return 'UTC'; }
}

/* ---------- Time & quotes (mirrors the app) ---------- */
export function localNow(tz, now = new Date()) {
  const f = new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
  const p = Object.fromEntries(f.formatToParts(now).map((x) => [x.type, x.value]));
  return { date: `${p.year}-${p.month}-${p.day}`, minutes: Number(p.hour) * 60 + Number(p.minute) };
}
const hash = (str) => { let h = 2166136261; for (const ch of str) { h ^= ch.codePointAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };
const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
function humanLeft(ms) {
  if (ms <= 0) return 'no time at all';
  const s = Math.floor(ms / 1000), d = Math.floor(s / 86400), h = Math.floor((s % 86400) / 3600), m = Math.floor((s % 3600) / 60);
  if (d >= 1) return plural(d, 'day');
  if (h >= 1) return plural(h, 'hour');
  if (m >= 1) return plural(m, 'minute');
  return 'a few seconds';
}
const fill = (text, ev) => text.replaceAll('{title}', ev.title).replaceAll('{left}', humanLeft(Date.parse(ev.target) - Date.now()));
/** Picks a quote template. phase: 'done' (it's here), 'soon' (under a day) or anything else. */
export function quoteTemplate(seed, tone, phase, movies = true) {
  let pool = [];
  const tones = tone === 'mixed' ? ['serious', 'silly'] : [tone === 'silly' ? 'silly' : 'serious'];
  for (const src of movies && MOVIE_QUOTES ? [QUOTES, MOVIE_QUOTES] : [QUOTES]) {
    for (const t of tones) {
      if (phase === 'done') pool = pool.concat(src.done[t]);
      else if (phase === 'soon') pool = pool.concat(src.soon[t], src[t]);
      else pool = pool.concat(src[t]);
    }
  }
  const [text, author] = pool[hash(seed) % pool.length];
  return { text, author: author || '' };
}
function pickQuote(ev, dateKey, movies = true) {
  const ms = Date.parse(ev.target) - Date.now();
  const phase = ms <= 0 ? 'done' : ms < DAY ? 'soon' : 'regular';
  const q = quoteTemplate(ev.id + dateKey, ev.tone, phase, movies);
  return fill(q.text, ev) + (q.author ? ` — ${q.author}` : '');
}

export function dailyPayload(record, dateKey) {
  const upcoming = record.events
    .filter((e) => Date.parse(e.target) > Date.now())
    .sort((a, b) => Date.parse(a.target) - Date.parse(b.target));
  if (!upcoming.length) {
    return { title: '⏳ Milestone Moments', body: 'No countdowns running. What are you looking forward to next?', tag: 'mm-daily' };
  }
  const ev = upcoming[0];
  const more = upcoming.length > 1 ? `\n+ ${plural(upcoming.length - 1, 'more countdown')}` : '';
  return {
    title: `${ev.emoji} ${humanLeft(Date.parse(ev.target) - Date.now())} until ${ev.title}`,
    body: pickQuote(ev, dateKey, record.movies !== false) + more,
    tag: 'mm-daily',
  };
}

export function donePayload(ev, dateKey, movies = true) {
  return { title: `${ev.emoji} ${ev.title} — it's here!`, body: pickQuote(ev, dateKey, movies), tag: `mm-done-${ev.id}` };
}

export const json = (data, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });
