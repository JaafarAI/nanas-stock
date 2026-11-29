# Nana's Stock

An iPhone app for tracking the food stock in a home kitchen by scanning barcodes.
Built with Expo (SDK 58), React Native and TypeScript. All data stays on the phone:
no server, no account, no cloud.

**Contents**

1. [Develop: run it on your iPhone with Expo Go](#1-develop-run-it-on-your-iphone-with-expo-go-from-windows)
2. [Install the real app on an iPhone (free Apple ID)](#2-install-the-real-app-on-an-iphone-free-apple-id)
3. [Every 7 days: refresh the app](#3-every-7-days-refresh-the-app)
4. [Install a new version](#4-install-a-new-version)
5. [Backups: please read](#5-backups-please-read)
6. [Later: TestFlight with a paid Apple Developer account](#6-later-testflight-with-a-paid-apple-developer-account)
7. [App icon](#7-app-icon) · [Checks](#8-checks) · [Project structure](#9-project-structure)

---

## 1. Develop: run it on your iPhone with Expo Go (from Windows)

You need: this folder, Node.js 24 (or 22.13+), and the free **Expo Go** app from the
App Store on your iPhone. The PC and the iPhone must be on the **same Wi-Fi**.

1. Open a terminal (PowerShell) in this folder.
2. The first time only, install the packages:
   ```powershell
   npm install
   ```
3. Start the development server:
   ```powershell
   npm start
   ```
   A QR code appears in the terminal.
4. On the iPhone, open the normal **Camera** app, point it at the QR code and tap
   the "Open in Expo Go" banner. The app loads in a few seconds.
5. Leave the terminal running. When you save a code file on the PC, the app on the
   phone updates by itself. To stop the server, press `Ctrl+C` in the terminal.

**If the phone can't connect** (it spins, then says it can't reach the server):

- Windows may have shown a firewall pop-up for "Node.js" the first time. Allow it
  for **private networks**.
- Make sure your Wi-Fi is set to *Private* in Windows (Settings → Network & internet → Wi-Fi → your network).
- Or use a tunnel, which works through any network (slightly slower):
  ```powershell
  npm run start:tunnel
  ```

**Useful keys** in the terminal while the server runs: `r` reloads the app,
`j` opens the debugger, `?` shows all keys. On the phone, **shake** it to open
the developer menu.

**Expo Go only supports the newest Expo SDK.** If the App Store updates Expo Go to a
newer SDK and the project stops loading, upgrade the project with:
```powershell
npx expo install expo@latest --fix
```

In Expo Go you see a **Developer** section in Settings (sample data, erase all
data). It never appears in the real app.

---

## 2. Install the real app on an iPhone (free Apple ID)

The real app is built on a Mac in GitHub's cloud (you don't need a Mac), then
installed from your Windows PC with **Sideloadly**, signed with a free Apple ID.
A free Apple ID has limits: the app works for **7 days** at a time (see section 3),
and at most 3 such apps can be on one iPhone.

### 2a. Put the code on GitHub (once)

1. Make a free account on [github.com](https://github.com).
2. Click **+** (top right) → **New repository**. Name: `nanas-stock`.
   Choose **Public**: the Mac builds are then free and unlimited. (With *Private*,
   GitHub's free plan only covers about 7 iPhone builds a month.) The code contains
   no personal data apart from the bundle identifier. Don't add a README or
   .gitignore there; the project already has them. Click **Create repository**.
3. In PowerShell, in this folder (replace `YOUR-NAME` with your GitHub user name):
   ```powershell
   git add -A
   ```
   ```powershell
   git commit -m "Nana's Stock"
   ```
   ```powershell
   git branch -M main
   ```
   ```powershell
   git remote add origin https://github.com/YOUR-NAME/nanas-stock.git
   ```
   ```powershell
   git push -u origin main
   ```
   The first push opens a browser window to sign in to GitHub.

After changing code later: `git add -A`, `git commit -m "what you changed"`, `git push`.

### 2b. Build the .ipa on GitHub

1. On GitHub, open your repository → **Actions** tab. If it asks, click
   **I understand my workflows, go ahead and enable them**.
2. Click **Build iPhone app (.ipa)** on the left → **Run workflow** → **Run workflow**.
3. Wait about 15–25 minutes. First it runs the checks (type check, lint, tests); if
   those fail, it stops before the Mac build. A green tick means it worked.
4. Open the finished run. At the bottom, under **Artifacts**, download
   **NanasStock-ipa-build-N**. It's a .zip: right-click → **Extract All**. Inside is
   `NanasStock-build-N.ipa`, the app.

Downloads are kept for 30 days. The build number (N) goes up with every run.

### 2c. Prepare Windows (once)

Sideloadly needs Apple's **website versions** of iTunes and iCloud, not the Microsoft
Store versions.

1. If iTunes or iCloud came from the Microsoft Store, uninstall them first
   (Settings → Apps).
2. Install iTunes and iCloud using the download links on [sideloadly.io](https://sideloadly.io/).
3. Install **Sideloadly** from [sideloadly.io](https://sideloadly.io/).

### 2d. Install on the iPhone

1. Connect the iPhone to the PC with a cable. Unlock it and tap **Trust** (enter the
   passcode) when it asks whether to trust this computer.
2. Open **Sideloadly**. Your iPhone should appear at the top.
3. Enter an **Apple ID** email. A free Apple ID is enough; using your own is easiest,
   because you'll be the one refreshing the app.
4. Drag the `.ipa` onto the IPA icon in Sideloadly and click **Start**. Enter the
   Apple ID password and the two-factor code when Sideloadly asks.
5. **Don't change the bundle ID** (leave Sideloadly's "Change Bundle ID" option off).
   The app must always keep `com.jaafarkadim.nanasstock`, otherwise iOS sees it as a
   different app and the stock data isn't there.

### 2e. On the iPhone (the first time)

1. **Developer Mode** (needed for sideloaded apps on iOS 16 and later):
   Settings → **Privacy & Security** → **Developer Mode** (near the bottom) → on →
   **Restart**. After the restart, tap **Turn On** and enter the passcode.
   (The switch only appears after you've tried to install a sideloaded app once.)
2. **Trust the app's developer:** Settings → **General** → **VPN & Device Management**
   → your Apple ID under *Developer App* → **Trust**.
3. Open **Nana's Stock** and allow the camera when it asks.

### Alternative: AltStore

[AltStore](https://altstore.io) works too. You install **AltServer** on the PC (it also
needs the website versions of iTunes and iCloud) and the **AltStore** app on the
iPhone, then open the `.ipa` in AltStore. Follow the instructions on altstore.io.
AltStore can refresh the app in the background (section 3).

---

## 3. Every 7 days: refresh the app

With a free Apple ID the app **stops opening after 7 days**. Her data is **not lost**:
it comes back as soon as the app is refreshed. **Never delete the app** to fix this:
deleting the app deletes all her data.

Choose one way:

- **Automatically with Sideloadly:** Sideloadly can refresh apps in the background
  before they expire. The PC must be on with Sideloadly running, and the iPhone must
  be connected by cable or reachable over Wi-Fi. For Wi-Fi, connect the iPhone by cable
  once, open iTunes, select the iPhone and tick **Sync with this iPhone over Wi-Fi**.
  See the Sideloadly FAQ on [sideloadly.io](https://sideloadly.io/) for the details.
- **By hand:** before the 7 days are up, connect the iPhone and install the same
  `.ipa` again with Sideloadly (same Apple ID, same bundle ID). Her data stays.
  Setting a weekly reminder helps.
- **With AltStore:** turn on *Background Refresh* in AltStore; it refreshes while
  AltServer runs on the PC on the same Wi-Fi.

Limits of a free Apple ID: 3 sideloaded apps per iPhone, and at most 10 new
"App IDs" per 7 days. Refreshing the same app doesn't use new App IDs.

---

## 4. Install a new version

1. Push your code changes to GitHub (`git add -A`, `git commit -m "…"`, `git push`).
2. Make a backup in the app first, to be safe (Settings → **Make a Backup**).
3. Run the workflow again (section 2b) and install the new `.ipa` with Sideloadly,
   with the **same Apple ID**, over the existing app. Don't delete the old app.

Her data stays. If the new version changes the database, the app upgrades it by
itself on the first start, and keeps a copy of the old database just before doing so.

---

## 5. Backups: please read

Everything is stored **only on that iPhone**. If the app is deleted, or the phone is
lost or reset, the stock is gone, unless there is a backup.

- **Make a backup:** Settings → **Make a Backup** → save it in **Files** (iCloud Drive
  is best, because it's off the phone) or send it to yourself. It's one file with all
  items, barcodes, categories, settings and photos.
- **Restore:** Settings → **Restore from Backup…** → pick the file. The app checks the
  whole file first and shows what's in it. Only after **Replace My Data** does it
  replace everything. A damaged or wrong file is refused and nothing changes.
- Settings shows when the last backup was made.

---

## 6. Later: TestFlight with a paid Apple Developer account

With a paid Apple Developer account (99 USD per year) the app no longer expires
every 7 days. Your mom installs it with Apple's **TestFlight** app, and each build
works for 90 days. The build happens on Expo's servers ("EAS Build"), so you still
don't need a Mac.

1. Join the [Apple Developer Program](https://developer.apple.com/programs/).
2. Make a free account on [expo.dev](https://expo.dev). The free plan includes a
   limited number of builds per month; see expo.dev/pricing.
3. In this folder:
   ```powershell
   npx eas-cli@latest login
   ```
   ```powershell
   npx eas-cli@latest build:configure
   ```
   ```powershell
   npx eas-cli@latest build --platform ios --profile production
   ```
   It asks to sign in with your Apple Developer account and creates the certificates
   for you. Keep the bundle identifier `com.jaafarkadim.nanasstock`.
4. Send the build to App Store Connect:
   ```powershell
   npx eas-cli@latest submit --platform ios
   ```
5. In [App Store Connect](https://appstoreconnect.apple.com) → your app → **TestFlight**,
   add your mom's Apple ID email as a tester. She installs **TestFlight** from the
   App Store and accepts the invite.

**Moving her from the sideloaded app to TestFlight:** first make a backup (section 5)
and save it in iCloud Drive. If TestFlight won't install over the sideloaded app,
delete the sideloaded app, install from TestFlight, and restore the backup.

---

## 7. App icon

`assets/images/icon.png` is the app icon: a **1024×1024 PNG without transparency**
(iOS rounds the corners itself). It was made from the icon pack's artwork
(`assets/source/icon-original.png`) with `scripts/prepare-icon.ps1`, which crops the
artwork's white border so it doesn't show as a frame on the home screen.
`assets/images/splash-icon.png` is shown while the app starts. Both only appear in the
real app build, not in Expo Go.

---

## 8. Checks

```powershell
npm test
npm run typecheck
npm run lint
```

`npm test` runs the Jest tests in `tests/` on Windows. The database tests use
sql.js (SQLite in WebAssembly), so they run the app's real SQL and migrations
without a phone. The same checks run on GitHub before every iPhone build.

---

## 9. Project structure

```
src/
  app/              Screens. Every file is a screen (Expo Router); _layout.tsx files set up navigation.
    _layout.tsx       Root: translations, database, light/dark theme, and the sheets that slide up over the tabs
    (tabs)/           The bottom tab bar and one folder per tab
      (home)/           Home tab (the start screen)
      stock/            Stock tab (+ filter.tsx: the Filter & Sort sheet)
      low/              Running low tab
      settings/         Settings tab (+ categories.tsx, language.tsx)
    scanner/          The full-screen scanner (camera.tsx) and its sheets: known.tsx ("Add how many?"),
                      unknown.tsx ("New item or one I already have?"), new.tsx ("What is this?"), link.tsx (pick existing item)
    new-item.tsx      The "New Item" sheet
    edit-item/[id].tsx  The "Edit Item" sheet
  screens/          Screens used by more than one route (item detail, item form)
  actions/          Actions with their dialogs: −1, "Remove…", Delete (itemActions), backup and restore (backupActions)
  dev/              Sample data for testing; only reachable from Settings → Developer while developing
  feedback/         Vibration (haptics) and the short message banner (toast)
  scanner/          Scanner helpers: result messages, passing a scanned barcode back to the item form
  state/            Small shared state: the Stock list's filters and sort order, the language choice
  services/         Work with files on the phone: photos.ts saves (shrunk to 1024 px), shows and deletes item photos;
                    backupFiles.ts makes a backup file (with photos) and restores one
  components/       Reusable building blocks (grouped list section, list rows, item list with swipe actions, stepper…)
  logic/            Pure rules, no database or screens: stock maths, barcodes, scan decisions, scan gate (debounce),
                    search/filter/sort, backup file checks
  db/               Everything that touches the database
    migrations.ts     The schema and its versions. Never edit a shipped migration; add a new one.
    itemsRepo.ts      Items and their barcodes: create, edit, delete, add/remove stock
    categoriesRepo.ts Categories: create, rename, delete (items move to Uncategorized)
    scanActions.ts    What Scan to Add / Scan to Remove do with a scanned barcode
    backupRepo.ts     Read all data for a backup; replace all data from a backup
    sql.ts            The small database interface the code uses (expo-sqlite on the phone, sql.js in tests)
    expoSqlite.ts     expo-sqlite behind that interface, with a queue so transactions can't be interrupted
    DatabaseProvider.tsx  Opens + upgrades the database at startup; useDatabase() for screens
  hooks/            useDbQuery: load data and reload automatically when it changes
  i18n/             Translations: en.ts is the master copy, nl.ts must have the same keys
  navigation/       Shared header settings
  theme/            iOS system colors and text sizes
  types.ts          The Item / Category shapes
tests/              Jest tests (npm test); tests/helpers/testDb.ts makes a fresh test database
locales/            iOS-level texts (app name, permission pop-ups) per language. Only used in a real build, not in Expo Go.
scripts/            prepare-icon.ps1: makes the app icon from artwork with a white border
.github/workflows/  ios-unsigned.yml: builds the unsigned .ipa on GitHub (section 2b)
app.json            App name, bundle identifier, permissions, plugins
```
