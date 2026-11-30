# Mosque Finder (Android & Web)

Offline-first mosque locator, spatial analytics, walking navigation, and prayer/Qibla companion built with React, Vite, Leaflet, and Capacitor Android.

## GitHub Actions APK Builder

Every push to `main` / `master`, or any manual trigger under **Actions → Build Android APK → Run workflow**, builds an installable Android `.apk` automatically.

1. Push this repository to GitHub.
2. Open the **Actions** tab on GitHub and select **Build Android APK** (or click **Run workflow** to pick `debug`, `release`, or `both`).
3. Download **`MosqueFinder-APK`** from the workflow run's **Artifacts** section and install `MosqueFinder-debug.apk` on any Android device.

### Optional Signed Release APK
To sign release APKs automatically in GitHub Actions (and publish GitHub Releases on `v*` tags), add these repository secrets in **Settings → Secrets and variables → Actions**:
- `ANDROID_KEYSTORE_BASE64`: Base64-encoded `.jks` / `.keystore` file
- `ANDROID_KEYSTORE_PASSWORD`: Keystore password
- `ANDROID_KEY_ALIAS`: Key alias
- `ANDROID_KEY_PASSWORD`: Key password

## Local Development

```bash
npm install
npm run dev
```

To sync web assets to the Android project locally:

```bash
npm run cap:sync
```
