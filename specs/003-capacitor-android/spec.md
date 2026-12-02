# Feature Specification: Android Native Packaging & Installable Alpha APK

**Feature Branch**: `003-capacitor-android`
**Created**: 2026-12-01
**Status**: Draft
**Input**: Package the playable INVOKATION™ TCG Alpha web client as an offline-capable native Android application locked to landscape fullscreen, ready to install and test as an `.apk` on LDPlayer and physical Android phones.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Offline-Capable Landscape Android Application (Priority: P1)

A playtester installs the INVOKATION™ TCG Alpha `.apk` on an Android phone or LDPlayer emulator and launches it from the home screen using a branded game icon. The app opens directly into landscape orientation in immersive full-screen mode (without browser address bars or system status bars clipping the Arena), loads all card artwork, UI medallions, Colosseum background, and sound effects locally with zero internet requirement, and lets the tester play full 1v1 matches against the AI.

**Why this priority**: Delivering a standalone installable `.apk` for LDPlayer and physical Android devices completes the Stage 1 Alpha Prototype goal agreed with the game's creator.

**Independent Test**: Can be fully tested by installing the generated debug `.apk` onto LDPlayer or an Android phone in airplane/offline mode, launching from the launcher icon, verifying automatic landscape lock, and playing a complete match with audio and card zoom.

**Acceptance Scenarios**:

1. **Given** an Android device or LDPlayer emulator with the Alpha `.apk` installed, **When** the user taps the `INVOKATION TCG` launcher icon while offline, **Then** the game boots directly into the Deck Menu in landscape orientation with all artwork and audio assets bundled locally.
2. **Given** the user rotates the phone while in a match, **When** holding the device in either horizontal orientation, **Then** the app stays locked to landscape (`sensorLandscape`) and never collapses into portrait mode.
3. **Given** the user taps the Android hardware/gesture Back action while a card zoom or non-blocking modal is open, **When** Back is triggered, **Then** the active zoom/modal dismisses cleanly instead of immediately force-closing the match.

---

### User Story 2 - One-Command Sync & Automated Installable APK Pipeline (Priority: P1)

The developer can synchronize web client changes into the native Android project with a single workspace command, open or build locally once Android Studio / SDK is installed, and also download a ready-to-install debug `.apk` produced automatically by continuous integration without needing a local Android SDK setup first.

**Why this priority**: Since local Java/Android SDK is not yet installed on the development machine, providing both local sync scripts and automated CI `.apk` builds unblocks immediate testing on LDPlayer and the co-creator's phone while keeping local Android Studio workflows ready.

**Independent Test**: Can be fully tested by running the sync command locally to verify bundled assets inside the Android project directory and triggering the automated build workflow to produce a downloadable `.apk` artifact.

**Acceptance Scenarios**:

1. **Given** a fresh change in the web client, **When** the developer runs the Android sync command, **Then** the web bundle and all card/UI/audio assets are copied into the native Android project without manual file copying.
2. **Given** a push to the repository (or manual workflow trigger), **When** the Android build pipeline runs, **Then** it compiles a valid installable `invokation-alpha-debug.apk` artifact ready to download and sideload onto LDPlayer or an Android phone.

---

### User Story 3 - Branded Launcher Icon & Splash Presentation (Priority: P2)

Instead of a generic placeholder robot icon, the Android app displays a custom INVOKATION™ TCG launcher icon (standard and adaptive round/foreground variants) derived from the official game artwork, and transitions cleanly from launch into the dark Arena theme without a harsh white flash.

**Why this priority**: First impressions during playtesting with the creator and physical TCG community matter; avoiding white WebView flashes and generic icons makes the Alpha feel like a real mobile game.

**Independent Test**: Can be fully tested by checking the Android launcher home screen icon and observing app cold-start into the dark `#0b1118` background.

**Acceptance Scenarios**:

1. **Given** the `.apk` is installed on Android, **When** viewing the device home screen or app drawer, **Then** the app displays the custom INVOKATION™ TCG icon and title `INVOKATION TCG`.
2. **Given** cold-starting the app on Android, **When** the native activity initializes the WebView, **Then** the window background is dark (`#0b1118`) with no white startup flash.

### Edge Cases

- What happens when asset paths use root-absolute URLs (`/assets/cards/...`) inside a native WebView? The native bridge serves bundled web assets from a virtual local origin (`https://localhost`), ensuring root-relative paths and ES modules resolve identically to web hosting without CORS or `file://` errors.
- What happens when audio playback starts on mobile WebView? Tapping `Enter the Arena` provides the required user gesture to unlock WebAudio playback seamlessly on Android Chromium WebView.
- What happens if the user presses Android Back on the main Deck Menu? Standard Android back navigation exits or backgrounds the app cleanly, whereas pressing Back during a match with an open overlay closes the overlay first.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The client workspace MUST include a configured native Android wrapper project (`io.invokation.tcg`, app name `INVOKATION TCG`) that bundles the compiled web application and 100% of required card, UI, background, and audio assets for offline execution.
- **FR-002**: The Android activity MUST enforce `sensorLandscape` screen orientation and immersive full-screen presentation with a dark (`#0b1118`) window/WebView background.
- **FR-003**: The client MUST handle the Android hardware/system Back event so open card zooms or dismissible modals close before exiting a match.
- **FR-004**: Custom Android launcher icons (`mipmap-*` adaptive and legacy icons) MUST be generated from official INVOKATION™ artwork rather than default template icons.
- **FR-005**: The repository MUST provide deterministic scripts for syncing web builds to Android, opening Android Studio locally, and building debug APKs locally once Android SDK is installed.
- **FR-006**: The repository MUST include an automated CI workflow that compiles and uploads a sideload-ready `invokation-alpha-debug.apk` artifact so the team can install on LDPlayer and physical Android phones immediately even before installing Android SDK locally.

### Key Entities

- **AndroidPackagingConfig**: Application identifier (`io.invokation.tcg`), display name (`INVOKATION TCG`), bundled web directory (`dist`), local origin scheme, and orientation/immersive theme settings.
- **ApkBuildArtifact**: Signed debug Android package (`app-debug.apk` / `invokation-alpha-debug.apk`) installable on Android 8.0+ devices and x86_64/ARM emulators such as LDPlayer.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: 100% of compiled web client files, 62+ card/UI PNGs, Colosseum background, and 7 audio WAV files sync cleanly into the Android native asset bundle via a single command with zero missing files.
- **SC-002**: An installable `.apk` builds end-to-end with zero compilation errors and can be downloaded directly from CI (or built locally via Gradle) for immediate sideloading.
- **SC-003**: On Android / LDPlayer, the app launches offline in landscape mode with zero white screen flash, displays the branded INVOKATION™ icon, and runs full 1v1 AI matches with working touch controls and audio.

## Assumptions

- Package identifier defaults to `io.invokation.tcg` and display name to `INVOKATION TCG` (aligned with `INVOKATION-TCG.github.io`).
- Stage 1 targets sideloadable debug `.apk` distribution for LDPlayer and direct friend/creator testing; Play Store `.aab` production keystore signing belongs to Stage 4 (Launch).
- Minimum supported Android version follows modern WebView standards (Android 8.0 / API 26+, shipped by Capacitor 6/7 defaults), compatible with LDPlayer 9 and current Android phones.
