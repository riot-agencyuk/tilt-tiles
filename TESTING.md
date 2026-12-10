# Getting Tilt Tiles onto test phones

The game lives in `index.html`, `levels.js`, `core.js` and `app.js`. The `android/` and `ios/` folders are the phone
apps that wrap it (made with Capacitor, like Tenfold). After changing the game, run `npm run sync` to copy it into both apps.
The Capacitor tools need **Node.js 24**.

App name: **Tilt Tiles** · App ID: `com.tilttiles.game`
(Change the ID in `capacitor.config.json`, `android/app/build.gradle` and in Xcode *before* your first
store upload if you want a different one. It can never change after that.)

## What the phone apps add
- **Tilt your phone to play** (Settings → gear button): the tray leans with the phone and tilts when you tip it
  past the threshold; bring the phone back near level for the next tilt. Gentle / Normal / Quick sensitivity and
  "Set level here". iPhone asks for motion access the first time. Swipes and arrows always work too.
- **Vibration** on merges, special pieces, wins and losses (native haptics), and **sound effects**. Both can be turned off.
- Works fully offline (fonts and all 240 levels are bundled). Portrait only; iPhone only for launch (like Tenfold).
- The weekly leaderboard needs Claude's shared database, so in the app it says "coming soon". Weekly bests are still saved.

---

## Android

### A. Quick test on your own phone (free, no Google account needed)
1. On GitHub open the repository → **Actions** → **Android build** → the latest green run.
2. Under **Artifacts**, download **tilt-tiles-test-apk** and unzip it.
3. Send `app-debug.apk` to your Android phone and open it. Allow "install unknown apps" when asked.

### B. Google Play testing (needed before the public store)
1. Use your Google Play developer account (the same one as Tenfold is fine).
2. Create an upload key once, on any computer with Java:
   ```
   keytool -genkey -v -keystore tilttiles-upload.keystore -alias tilttiles -keyalg RSA -keysize 2048 -validity 10000
   ```
   **Keep this file and its passwords safe. Never commit it.**
3. In GitHub → repository **Settings → Secrets and variables → Actions**, add:
   - `ANDROID_KEYSTORE_BASE64` – the keystore as text (`base64 -w0 tilttiles-upload.keystore` on Linux, `base64 -i tilttiles-upload.keystore` on Mac)
   - `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS` (`tilttiles`), `ANDROID_KEY_PASSWORD`
4. Push any change (or run the workflow from the Actions tab). The run now also produces
   **tilt-tiles-google-play-aab** → `app-release.aab`.
5. In Play Console: create the app → **Testing → Closed testing** → create a release → upload the `.aab`.
   Add your testers' Gmail addresses and send them the opt-in link.
6. New personal accounts must run a closed test with **at least 12 testers for 14 days in a row**
   before applying for production.

---

## iPhone (needs a Mac)

1. Apple Developer Program membership (the same one as Tenfold).
2. On the Mac install **Xcode** (App Store) and **Node.js 24** (https://nodejs.org).
3. Get the code and open the iPhone project:
   ```
   git clone https://github.com/riot-agencyuk/tilt-tiles.git
   cd tilt-tiles
   npm install
   npm run ios        # copies the game in and opens Xcode
   ```
4. In Xcode select **App** (left) → **Signing & Capabilities** → choose your Team. Check the Bundle Identifier.
5. Test on your own iPhone: plug it in, pick it at the top, press ▶ (Run). Try Settings → Tilt your phone to play.
6. For TestFlight: top bar device = **Any iOS Device** → **Product → Archive** → **Distribute App** →
   **App Store Connect** → Upload.
7. In App Store Connect → your app → **TestFlight**: internal testers can install straight away;
   external testers need a quick Apple beta review first.

---

## Both stores will ask for
- A **privacy policy link**: `privacy-policy.html` in this repository, put online (for example on GitHub Pages).
- **Privacy / data safety answers**: the app collects no data (see `store/app-store-listing.md`).
- Screenshots (`store/screenshots/`), a description and an age rating (4+ / Everyone).

## Useful commands
| Command | What it does |
|---|---|
| `npm run sync` | Copy the latest game into both phone apps |
| `npm run android` | Sync and open Android Studio |
| `npm run ios` | Sync and open Xcode (Mac only) |
| `npm run simulate` | Check the rules and that every level can be solved |
| `npm run levels` | Rebuild `levels.js` after changing the level generator |
| `node tools/make-assets.js` then `npx capacitor-assets generate --iconBackgroundColor '#ffc93c' --splashBackgroundColor '#ffc93c'` | Rebuild icons and splash screens |
| `node tools/make-screenshots.js` | Rebuild the store screenshots |
