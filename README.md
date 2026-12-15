# ⏳ Milestone Moments

Countdowns for life's big moments and tiny victories, with a daily quote: inspiring for serious
events, silly for silly ones. Five looks: Simple & clean, Classic countdown, Hour clock, Wacky, and Cute critter.

## What's where

| Path | What it is |
|---|---|
| `public/` | The app itself (HTML, CSS, JS). Edit `public/quotes.js` to add your own quotes. |
| `netlify/functions/push-api.mjs` | Saves which devices want reminders (`/api/vapid`, `/api/subscribe`, `/api/unsubscribe`). |
| `netlify/functions/send-reminders.mjs` | Runs every 5 minutes and sends the daily quote and "it's here!" alerts. |
| `netlify/lib/push.mjs` | Shared helpers used by both functions. |
| `netlify.toml`, `package.json` | Netlify settings and the two libraries the server uses. |
| `public/privacy.html` | Privacy policy (required by Google Play). Put your contact email in it. |
| `store-listing/` | Google Play assets and **`PLAY-STORE-GUIDE.md`**, the step-by-step for publishing on Play. Not part of the website. |

There's nothing to configure. The push keys are created automatically on first use and kept
in your site's private Netlify Blobs storage.

## Deploy (GitHub → Netlify)

Background notifications need Netlify Functions, which **drag-and-drop deploys don't include**.
So the site needs to be deployed from a GitHub repository:

1. **Create a repository:** on github.com, click **New repository**, name it `milestone-moments`, and click **Create**.
2. **Upload the files:** on the new repo's page, click **uploading an existing file**. Drag in *everything inside*
   this folder (`public`, `netlify`, `netlify.toml`, `package.json`, `.gitignore`, `README.md`), then **Commit changes**.
   (`.gitignore` is hidden in some file browsers. The app works without it.)
3. **Connect Netlify:** in app.netlify.com, go to **Add new site → Import an existing project → GitHub**,
   pick the repo, and click **Deploy**. Netlify reads `netlify.toml`, so leave the build settings as they are.
4. Open your new `*.netlify.app` link, tap **🎨 Style**, and turn on **daily reminder**. You should
   get a "🔔 Background reminders are on" notification within a few seconds. That's how you know it's working.

To change anything later, edit the file on GitHub (pencil icon) and Netlify redeploys automatically.

## Good to know

- **iPhone / iPad:** notifications only work after **Share → Add to Home Screen**, opening the app from that icon,
  and then turning reminders on (iOS 16.4 or later).
- **Timing:** the daily quote arrives within 5 minutes of the time you pick. If the app is open when a countdown
  finishes, it celebrates instantly. If it's closed, the alert arrives within 5 minutes.
- **Privacy:** to send reminders, the server stores each subscribed device's countdown names and dates in your
  own Netlify Blobs storage. Turning reminders off deletes that device's record.
- **Free tier:** the reminder job runs ~8,600 times a month, well within Netlify's free function allowance.
- **Checking on it:** Netlify → your site → **Logs → Functions → send-reminders** shows lines like
  `reminders: 1 devices, 1 sent, 0 removed`.
