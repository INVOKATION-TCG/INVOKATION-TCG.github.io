# Phase 0 Research: Android Native Packaging & Installable Alpha APK (`003-capacitor-android`)

## 1. Capacitor Version & Monorepo Placement
- **Decision**: Install `@capacitor/core@^7.0.0`, `@capacitor/cli@^7.0.0`, `@capacitor/android@^7.0.0`, and `@capacitor/app@^7.0.0` inside `apps/client` (`@invokation/client`), keeping `capacitor.config.ts` and the generated `android/` native project at `apps/client/android/`.
- **Rationale**: Mirrors the reference `d:\Games\react-vite-capacitor` layout (`webDir: 'dist'`, `open:android`, `sync:android`), uses Capacitor 7's modern Android API 35 / Gradle 8.11 / Java 21 defaults, and serves `dist/` from Capacitor's local `https://localhost` scheme so root-relative `/assets/cards/*` and `/assets/audio/*` URLs work offline with zero path rewrites.
- **Alternatives considered**: Placing `android/` at monorepo root (rejected: couples root to client `dist/` paths), Cordova (deprecated).

## 2. Landscape Lock, Immersive Mode & Zero White Flash
- **Decision**:
  1. Set `android:screenOrientation="sensorLandscape"` on `MainActivity` inside `apps/client/android/app/src/main/AndroidManifest.xml`.
  2. Configure `backgroundColor: '#0b1118'` in `apps/client/capacitor.config.ts` and dark window background `#0b1118` in `res/values/styles.xml`.
  3. Override `onCreate` / `onWindowFocusChanged` in `MainActivity.java` using `WindowCompat` + `WindowInsetsControllerCompat` (`BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE`) to hide status and navigation bars for full-bleed Colosseum Arena immersion.
- **Rationale**: Prevents accidental portrait rotation on phones/LDPlayer and eliminates system bars overlapping the player's hand tray.

## 3. Android Hardware / Gesture Back Button Handling
- **Decision**: Create `apps/client/src/native/capacitor-bridge.ts` using dynamic import of `@capacitor/app` (so Node/Vitest tests stay 100% DOM/native-free):
  - Back while `inspectedCardId !== null` → closes in-place card zoom.
  - Back while cancelable `selection` is active → cancels selection.
  - Back while `screen === 'MATCH'` → returns to `DeckMenu`.
  - Back while `screen === 'MENU'` → calls `App.exitApp()`.
- **Rationale**: Matches Android gamer expectations and prevents accidental app exits when trying to dismiss a zoomed card.

## 4. Branded Launcher Icons (`Card Reverse.png` → Android `mipmap-*`)
- **Decision**: Generate all Android launcher icon densities (`mdpi` 48px, `hdpi` 72px, `xhdpi` 96px, `xxhdpi` 144px, `xxxhdpi` 192px, plus `108dp` adaptive foregrounds) from `assets/Mage_s Wisdom Deck/Card Reverse.png` via a deterministic Python Pillow script (`apps/client/scripts/generate-android-icons.py`), with `#0b1118` background in `res/values/ic_launcher_background.xml`.
- **Rationale**: Zero external CLI dependencies, crisp mystical tree emblem on the home screen.

## 5. Dual APK Build Strategy (Local Gradle + GitHub Actions CI Artifact)
- **Decision**:
  - Local environment check showed `java` and `ANDROID_HOME` are not yet installed on this Windows PC (as planned by the user).
  - `cap add android` and `cap sync android` run purely on Node.js, so we scaffold and commit the complete `apps/client/android/` project now, add local npm scripts (`sync:android`, `open:android`, `apk:debug`), **and** add `.github/workflows/build-android-apk.yml` using GitHub's pre-installed Java 21 + Android SDK on `ubuntu-latest` to build and upload `invokation-alpha-debug.apk` automatically!
- **Rationale**: Gives the user an immediate, downloadable `.apk` for LDPlayer and their friend's phone right away from GitHub Actions, while keeping local Android Studio / SDK 1-click ready whenever they install it.
