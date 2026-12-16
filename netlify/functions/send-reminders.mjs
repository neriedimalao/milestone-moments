// Runs every 5 minutes on Netlify. For each subscribed device it sends:
//  • the daily quote, once a day, at the time the user picked (in their own time zone)
//  • an "it's here!" alert when a countdown finishes and the app wasn't open to celebrate it
import { subscribers, setupWebPush, sendPush, localNow, dailyPayload, donePayload, DAY } from '../lib/push.mjs';

export default async () => {
  const store = subscribers();
  const { blobs } = await store.list();
  if (!blobs.length) return;
  await setupWebPush();

  const now = Date.now();
  let sent = 0, removed = 0;

  for (const { key } of blobs) {
    const rec = await store.get(key, { type: 'json' });
    if (!rec || !rec.subscription) continue;
    rec.sentDone = rec.sentDone || [];
    const local = localNow(rec.tz || 'UTC', new Date(now));
    let changed = false, gone = false;

    // Finished countdowns
    for (const ev of rec.events || []) {
      const t = Date.parse(ev.target);
      if (t > now || ev.celebrated || rec.sentDone.includes(ev.id)) continue;
      // A countdown on a home screen widget already popped up its own alert at zero.
      if (now - t < 2 * DAY && !ev.widget) {
        const r = await sendPush(rec, donePayload(ev, local.date, rec.movies !== false));
        if (r === 'gone') { gone = true; break; }
        if (r === true) sent++;
      }
      rec.sentDone.push(ev.id);
      changed = true;
    }

    // Daily quote
    if (!gone && rec.lastDaily !== local.date) {
      const [h, m] = (rec.notifyTime || '09:00').split(':').map(Number);
      if (local.minutes >= h * 60 + m) {
        const r = await sendPush(rec, dailyPayload(rec, local.date));
        if (r === 'gone') gone = true;
        else if (r === true) { rec.lastDaily = local.date; changed = true; sent++; }
      }
    }

    if (gone) { await store.delete(key); removed++; }
    else if (changed) await store.setJSON(key, rec);
  }

  console.log(`reminders: ${blobs.length} devices, ${sent} sent, ${removed} removed`);
};

export const config = { schedule: '*/5 * * * *' };
