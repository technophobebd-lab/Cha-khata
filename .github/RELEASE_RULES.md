# ChaKhata Permanent Release & APK Signing Rules

To guarantee that every future ChaKhata APK (`v3.2.0` -> `v3.3.0` -> `v4.0.0+`) installs cleanly **over** the previous version without `"App not installed as package conflicts with an existing package"`, every build must follow these four rules.

---

## 1. Never Change the Android Package ID
- `applicationId` in `android/app/build.gradle` and `appId` in `capacitor.config.json` are permanently locked to:
  ```text
  com.chakhata.ledger
  ```
- Changing this ID creates a separate app or breaks upgrades.

---

## 2. Single Version Source of Truth (`package.json`)
- Update `"version"` in `package.json` (for example `"3.2.0"` -> `"3.3.0"`), and keep `APP_VERSION` in `src/config/appRelease.ts` matching it.
- `android/app/build.gradle` automatically reads `package.json` so:
  - `versionName` becomes `"3.2.0"`
  - `versionCode` defaults to `320` (`major*100 + minor*10 + patch`) locally, and in CI becomes `BASE_CODE + GITHUB_RUN_NUMBER` so every build's `versionCode` strictly increases.
  - The signed output file is automatically named `ChaKhata-v3.2.0.apk`.

---

## 3. Consistent Release Keystore (Required Once in GitHub Secrets)
Release builds **must** be signed with the exact same `.jks` keystore on every release. If secrets are missing, CI intentionally fails loudly rather than signing with a random debug key.

### One-Time Keystore Creation (Run Once on Any PC / Termux)
```bash
keytool -genkeypair -v \
  -keystore chakhata-release.jks \
  -alias chakhata \
  -keyalg RSA -keysize 2048 -validity 10000
```
Encode the keystore to single-line Base64:
```bash
base64 -w 0 chakhata-release.jks
```
Keep `chakhata-release.jks` backed up safely in Google Drive / a password manager (never commit it to Git).

### Add 4 GitHub Repository Secrets
In GitHub -> **Settings** -> **Secrets and variables** -> **Actions** -> **New repository secret**:
1. `KEYSTORE_BASE64` — Base64 string of `chakhata-release.jks`
2. `KEYSTORE_PASSWORD` — Keystore password you chose
3. `KEY_ALIAS` — `chakhata`
4. `KEY_PASSWORD` — Key password (same as keystore password if unchanged)

> Note: When moving from an older debug-signed build to your first release-signed build, export a `.json` backup to Google Drive first, uninstall the old debug APK once, install the release-signed `ChaKhata-v3.2.0.apk`, and restore your `.json` backup. Every upgrade after that installs smoothly in place.

---

## 4. Standard Release Steps
1. Bump `"version"` in `package.json` and `APP_VERSION` in `src/config/appRelease.ts` (and `vite.config.ts` description if desired).
2. Run `npm run build && npx cap sync android`.
3. Commit and push to `main`.
4. Push matching tag `git tag vX.Y.Z && git push origin vX.Y.Z` (or run **Build & Release ChaKhata APK** via **Actions -> Run workflow**).
5. CI builds `ChaKhata-vX.Y.Z.apk` and attaches it to GitHub Releases under `vX.Y.Z`, which ChaKhata's in-app **Check for Updates**, **Download APK**, **Copy APK Link**, and **Share App Link** automatically resolve.
