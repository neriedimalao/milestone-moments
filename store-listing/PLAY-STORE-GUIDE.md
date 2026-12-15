# Getting Milestone Moments onto Google Play

Your app is a web app (a "PWA"). Google Play accepts web apps wrapped in a thin Android shell
called a *Trusted Web Activity*. People install it from the Play Store like any other app, and it
opens full-screen with no browser bar. **PWABuilder** (free, made by Microsoft) does the wrapping
in your browser, so there's nothing to install.

A nice side effect: when you update the website (GitHub → Netlify), the Play Store app updates
too. You only re-upload to Play if you change the app's name, icon or package settings.

---

## Before you start

| You need | Notes |
|---|---|
| The site live on Netlify | Follow `README.md` first. Note your address, e.g. `https://milestone-moments.netlify.app` |
| Your email in the privacy policy | Edit `public/privacy.html` on GitHub and replace both `YOUR-EMAIL-HERE` with your contact email |
| A Google Play developer account | play.google.com/console · **US$25 one-time** · needs ID verification, which can take a few days |
| 12 testers (personal accounts) | New personal developer accounts must run a **closed test with at least 12 people for 14 days** before the app can go public. Friends and family with Android phones are fine. |

---

## Step 1: Check the site in PWABuilder

1. Go to **pwabuilder.com**, paste your Netlify address, and click **Start**.
2. It scores your manifest, service worker and security. The app already has what it needs:
   PNG icons, a maskable icon, screenshots, offline support and HTTPS.

## Step 2: Generate the Android package

1. Click **Package for stores → Android → Generate package**, then open **Options**:
   - **Package ID:** something unique like `app.netlify.milestonemoments.twa`.
     ⚠️ This can never be changed once published.
   - **App name:** `Milestone Moments` · **Launcher name:** `Milestones`
   - **Version code:** `1` · **Version name:** `1.0.0`
   - **Notification delegation:** **ON** (so the daily reminders work as Android notifications)
   - **Signing key:** *Create new*. Fill in your name and organization (your own name is fine).
2. Click **Download**. You get a zip containing:
   - `*.aab`: the file you upload to Google Play
   - `signing.keystore` + `signing-key-info.txt`: **🔐 back these up somewhere safe** (e.g. a
     password manager or private cloud drive). Without them you can never update the app.
     Don't put them on GitHub.
   - `assetlinks.json`: used in the next step

## Step 3: Prove the app and website belong together

This is what hides the browser address bar inside the app.

1. On GitHub, open your repository → **Add file → Create new file**.
2. Name it exactly: `public/.well-known/assetlinks.json`
3. Paste in the contents of the `assetlinks.json` from the zip and **Commit**. Netlify redeploys.
4. Check that `https://YOUR-SITE.netlify.app/.well-known/assetlinks.json` opens in a browser.

> **After your first upload to Play (Step 5)**, Google re-signs the app with its own key. In Play
> Console go to **Test and release → App integrity → App signing**, copy the **SHA-256 certificate
> fingerprint**, and add it to `assetlinks.json` alongside the one already there:
> `"sha256_cert_fingerprints": ["AA:BB:…(from PWABuilder)", "CC:DD:…(from Play)"]`.
> If the installed app shows an address bar at the top, this step is what's missing.

## Step 4: Create the app in Play Console

**Create app** → name `Milestone Moments`, App, Free. Then work through the **Dashboard** checklist:

- **Store listing:** paste the text from the section below, and upload the files from this folder:
  - App icon → `play-icon-512.png`
  - Feature graphic → `feature-graphic-1024x500.png`
  - Phone screenshots → `phone-screenshot-1.png`, `-2.png`, `-3.png`
- **Privacy policy:** `https://YOUR-SITE.netlify.app/privacy.html`
- **Ads:** No ads
- **App access:** All functionality is available without special access (there's no login)
- **Content rating:** fill in the questionnaire. Category *Utility/Productivity*; no violence,
  no user-to-user interaction, no gambling. Expect an "Everyone" / PEGI 3 rating.
- **Target audience:** 13+ (the privacy policy says it's not aimed at children under 13)
- **Data safety:** see the answers below
- **Category:** Lifestyle (or Productivity) · **Contact email:** yours

## Step 5: Closed test → production

1. **Test and release → Testing → Closed testing → Create track.** Upload the `.aab`, add your
   testers' Gmail addresses (or a Google Group), and roll out.
2. Send testers the opt-in link from that page. They install from the Play Store.
3. Keep **at least 12 testers opted in for 14 days in a row**, then click **Apply for production**
   on the Dashboard. Google asks a few questions about the test, then reviews the app (usually a few days).
4. Once approved, publish to **Production**. Your app is live on Google Play. 🎉

---

## Data safety answers

Google's form changes from time to time; these are the honest answers for how the app works today.

- **Does your app collect or share user data?** Yes, it collects (only when reminders are on). It shares nothing.
- **Data types collected:**
  - *App activity → Other user-generated content*: countdown names, dates and vibes
  - *Device or other IDs*: the push-notification subscription for the device
- **For each:** Collected, not shared · Purpose: **App functionality** · **Optional** (only if the user
  turns on reminders) · Not processed ephemerally
- **Encrypted in transit:** Yes (HTTPS)
- **Users can request deletion:** Yes. Turning reminders off deletes the data, and uninstalling stops it.

---

## Store listing text

**App name** (max 30):
> Milestone Moments: Countdown

**Short description** (max 80):
> Countdowns for life's big moments, with daily inspiring or funny quotes.

**Full description:**
> Count down to the moments that matter, and enjoy the wait.
>
> Graduation. A wedding. Moving to a new city. Or the glorious last day at work. Milestone Moments
> keeps every countdown in one place and gives you a daily dose of encouragement, or a laugh,
> to get you there.
>
> ✨ PICK THE VIBE
> • Serious: inspiring quotes for the big, meaningful moments
> • Silly: witty one-liners for the countdowns that deserve a grin
> • A bit of both: heart and humour, mixed
> • Plus classic movie lines, from "Just keep swimming" to "Hasta la vista, baby" (or turn them off)
>
> ⏱️ SHORT OR LONG
> Set a quick timer (5 minutes, 25 minutes, 1 hour…) or count down months and years to a date.
> Long countdowns show weeks and years too.
>
> 🎨 MAKE IT YOURS
> • Simple & clean: calm and easy to read
> • Classic countdown: flip-board digits, after dark
> • Hour clock: a clock face with a progress ring
> • Wacky: loud, bouncy and gloriously silly
> • Cute critter: meet Mochi, who naps when your day is far away and bounces when it's close
>
> 🔔 DAILY REMINDERS
> Get a daily quote notification at the time you choose, and an alert with confetti when a countdown finishes.
>
> 🔒 PRIVATE BY DESIGN
> No account, no ads, no tracking. Your countdowns live on your phone.

---

## What about iPhone?

- **Right now, for free:** iPhone users open your Netlify link in Safari → **Share → Add to Home
  Screen**. It installs like an app, and reminders work from iOS 16.4 on.
- **Apple App Store:** PWABuilder can also make an iOS package, but publishing needs an Apple
  Developer account (US$99/year) and a Mac with Xcode. Worth doing later if the Android version takes off.

## Sharing it before it's on Play

Anyone can install it today from your Netlify link:
- **Android (Chrome):** open the link → menu ⋮ → **Install app** (or tap the install banner)
- **iPhone (Safari):** **Share → Add to Home Screen**
