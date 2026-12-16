# The Google Play app (with home screen widgets)

This folder is the Android app that goes on Google Play. It opens your Netlify
site full-screen, just like the PWABuilder package. It also adds a **home screen
countdown widget**, which a website alone can't do.

**How it works for people using the app:** they tap **📌** on a countdown and
Android asks "Add widget?". The widget shows the days left. In the final 24 hours
it becomes a live ticking clock, and at zero it shows 🎉. Tapping the widget opens
the app. If they edit a countdown, tapping 📌 again updates its widget.
After tapping 📌 they choose **Small** (just the countdown) or **Wide** (countdown plus a
quote of the day, fetched from the site's `/api/quote`). Both sizes use the style picked in 🎨,
and change when the style changes. Widgets can also be added the usual way (long-press the home screen → Widgets);
they show the countdown most recently pinned.

You don't need Android Studio. GitHub builds the app for you.

## One-time setup

**1. Get your signing key and Package ID from PWABuilder.**
Follow steps 1–3 of [../store-listing/PLAY-STORE-GUIDE.md](../store-listing/PLAY-STORE-GUIDE.md).
Keep the downloaded zip. You need `signing.keystore` and `signing-key-info.txt` from it.
(If you already uploaded a PWABuilder build to Play, use that same key. That's important.)

**2. Fill in two lines** at the top of [app/build.gradle](app/build.gradle):

```groovy
def PACKAGE_ID = 'app.netlify.your_site.twa'   // the Package ID from PWABuilder
def SITE_HOST  = 'your-site.netlify.app'        // your Netlify address
```

**3. Add four secrets to GitHub.** Open your repository → **Settings → Secrets and
variables → Actions → New repository secret**, and add:

| Name | What to paste |
|---|---|
| `ANDROID_KEYSTORE_BASE64` | your `signing.keystore` file as text (see below) |
| `ANDROID_KEYSTORE_PASSWORD` | "Key store password" from `signing-key-info.txt` |
| `ANDROID_KEY_ALIAS` | "Key alias" from `signing-key-info.txt` |
| `ANDROID_KEY_PASSWORD` | "Key password" from `signing-key-info.txt` |

To turn the keystore into text, open PowerShell in the folder with `signing.keystore`
and run this. It copies the text to your clipboard:

```powershell
[Convert]::ToBase64String([IO.File]::ReadAllBytes("$PWD\signing.keystore")) | Set-Clipboard
```

Secrets stay private. Never upload the keystore file itself to GitHub.

## Building

Upload this project to GitHub (including the `android` and `.github` folders).
Every change inside `android/` starts a build. You can also start one yourself:
**Actions** tab → **Build Android app** → **Run workflow**.

When it finishes (about 5 minutes), open the run and download
**milestone-moments-android** from the bottom of the page. Inside:

- `app-release.aab` — upload this to the Play Console.
- `app-release.apk` — install this straight onto an Android phone to try it first.

Each build gets a higher version number automatically, so Play accepts it as an update.

Website changes (anything in `public/`) don't need a new Android build. The app
always shows the live site. Rebuild only when something in `android/` changes.
