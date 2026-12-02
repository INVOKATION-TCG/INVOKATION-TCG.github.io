# Quickstart Validation Guide: Android Packaging & APK (`003-capacitor-android`)

## Option A — Immediate Downloadable `.apk` via GitHub Actions (No Local Android SDK Needed)
1. Push to `main` or trigger **Build Android Alpha APK** in GitHub Actions:
   ```powershell
   gh workflow run build-android-apk.yml --repo INVOKATION-TCG/INVOKATION-TCG.github.io
   ```
2. Download the compiled `invokation-alpha-debug.apk` directly:
   ```powershell
   gh run download --repo INVOKATION-TCG/INVOKATION-TCG.github.io -n invokation-alpha-debug-apk -D .\artifacts-apk
   ```
3. Drag `invokation-alpha-debug.apk` onto **LDPlayer** or send it to an Android phone and install!

## Option B — Local Build & Sync (Once Android Studio / JDK 21 + Android SDK Installed)
1. Build web client & sync assets into `apps/client/android`:
   ```powershell
   pnpm.cmd sync:android
   ```
2. Open in Android Studio:
   ```powershell
   pnpm.cmd --filter @invokation/client open:android
   ```
   Or compile the debug APK directly from CLI:
   ```powershell
   pnpm.cmd apk:debug
   ```
   Output: `apps/client/android/app/build/outputs/apk/debug/app-debug.apk`

## Verification Checklist on LDPlayer / Android Phone
- App icon shows the INVOKATION™ golden-green tree emblem and name `INVOKATION TCG`.
- Launches offline (Airplane Mode ON) directly in horizontal `sensorLandscape` immersive fullscreen without white flash.
- Hardware/gesture Back closes zoomed cards first, returns from Match to Menu second, and exits from Menu.
