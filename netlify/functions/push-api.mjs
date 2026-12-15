// HTTP API the app talks to:
//   GET  /api/vapid        → { publicKey }            (needed to subscribe)
//   POST /api/subscribe    → save/refresh a device's subscription + countdowns
//   POST /api/unsubscribe  → forget a device
import {
  subscribers, vapidKeys, setupWebPush, sendPush, json,
  cleanSubscription, cleanEvents, cleanTime, cleanTz, keyFor,
} from '../lib/push.mjs';

export default async (req) => {
  const route = new URL(req.url).pathname.replace(/^\/api\//, '');

  if (route === 'vapid') {
    const { publicKey } = await vapidKeys();
    return json({ publicKey });
  }

  if (req.method !== 'POST') return json({ error: 'Use POST' }, 405);
  let body;
  try { body = await req.json(); } catch { return json({ error: 'Invalid JSON' }, 400); }

  if (route === 'subscribe') {
    const subscription = cleanSubscription(body.subscription);
    if (!subscription) return json({ error: 'Invalid subscription' }, 400);
    const store = subscribers();
    const key = keyFor(subscription.endpoint);
    const prev = (await store.get(key, { type: 'json' })) || {};
    const events = cleanEvents(body.events);
    const record = {
      subscription,
      notifyTime: cleanTime(body.notifyTime),
      movies: body.movies !== false,
      tz: cleanTz(body.tz),
      events,
      lastDaily: prev.lastDaily || '',
      sentDone: (prev.sentDone || []).filter((id) => events.some((e) => e.id === id)),
      updated: Date.now(),
    };
    await store.setJSON(key, record);

    if (body.test) {
      await setupWebPush();
      const sent = await sendPush(record, {
        title: '🔔 Background reminders are on',
        body: `You'll get a daily quote at ${record.notifyTime}, even when the app is closed.`,
        tag: 'mm-test',
      });
      return json({ ok: true, testSent: sent === true });
    }
    return json({ ok: true });
  }

  if (route === 'unsubscribe') {
    if (typeof body.endpoint === 'string') await subscribers().delete(keyFor(body.endpoint));
    return json({ ok: true });
  }

  return json({ error: 'Not found' }, 404);
};

export const config = { path: ['/api/vapid', '/api/subscribe', '/api/unsubscribe'] };
