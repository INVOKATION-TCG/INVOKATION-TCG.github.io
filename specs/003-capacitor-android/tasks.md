# Tasks: Android Native Packaging & Installable Alpha APK

**Input**: Design documents from `/specs/003-capacitor-android/`
**Prerequisites**: `plan.md` (required), `spec.md` (required), `research.md`, `data-model.md`, `contracts/native-bridge.ts`, `quickstart.md`

**Tests**: Included for the native hardware Back navigation priority chain (`apps/client/tests/native-bridge.test.ts`), offline asset sync verification, and automated CI Gradle `assembleDebug`.

**Organization**: Tasks are grouped by user story so each increment can be built and verified cleanly.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies)
- **[Story]**: Which user story this task belongs to (`[US1]`, `[US2]`, `[US3]`)
- Exact repository file paths are included in descriptions

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Install Capacitor 7 dependencies in `@invokation/client` and configure repository ignore/build rules.

- [X] T001 Install `@capacitor/core`, `@capacitor/android`, `@capacitor/app`, and `@capacitor/cli` (`^7.0.0`) in `apps/client/package.json`
- [X] T002 [P] Update `.gitignore` to exclude generated Android build artifacts and synced web assets (`apps/client/android/app/src/main/assets/public/`, `apps/client/android/.gradle/`, `apps/client/android/build/`, `apps/client/android/app/build/`, `apps/client/android/local.properties`)
- [X] T003 Verify `pnpm-workspace.yaml` `allowBuilds` compatibility with `pnpm install --frozen-lockfile`

---

## Phase 2: Foundational (Capacitor Config & Native Project Scaffold)

**Purpose**: Create the Capacitor configuration and scaffold the tracked Android Studio project under `apps/client/android/`.

**⚠️ CRITICAL**: No user story work can begin until `apps/client/android/` exists.

- [X] T004 Create `apps/client/capacitor.config.ts` with `appId: 'io.invokation.tcg'`, `appName: 'INVOKATION TCG'`, `webDir: 'dist'`, and `backgroundColor: '#0b1118'`
- [X] T005 Build `@invokation/client` (`dist/`) and scaffold the native Android project in `apps/client/android/` via `cap add android`

**Checkpoint**: `apps/client/android/` exists with `io.invokation.tcg` package structure.

---

## Phase 3: User Story 1 - Install & Play Full Offline Match on Landscape Android (Priority: P1) 🎯 MVP

**Goal**: Lock the Android app to full-bleed immersive `sensorLandscape`, bundle 100% of cards/UI/audio offline, and handle hardware/gesture Back navigation safely without accidental match loss.

**Independent Test**: Run Vitest on `apps/client/tests/native-bridge.test.ts` to verify all 5 Back-button states (card zoom, dismissible modal, mandatory discard modal, active match, root menu) and verify `AndroidManifest.xml` + `MainActivity.java` immersive landscape configuration.

### Tests for User Story 1

- [X] T006 [P] [US1] Write unit tests for `handleBackAction` priority chain in `apps/client/tests/native-bridge.test.ts`

### Implementation for User Story 1

- [X] T007 [US1] Implement `handleBackAction` and dynamic `@capacitor/app` `registerNativeListeners` in `apps/client/src/native/capacitor-bridge.ts`
- [X] T008 [US1] Register `registerNativeListeners(controller)` during client startup in `apps/client/src/main.tsx`
- [X] T009 [P] [US1] Set `android:screenOrientation="sensorLandscape"` and `configChanges` on `MainActivity` in `apps/client/android/app/src/main/AndroidManifest.xml`
- [X] T010 [P] [US1] Configure immersive fullscreen system-bar hiding (`WindowCompat` + `WindowInsetsControllerCompat` with `BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE`) in `apps/client/android/app/src/main/java/io/invokation/tcg/MainActivity.java`

**Checkpoint**: Hardware Back navigation tests pass and Android shell runs in immersive landscape mode.

---

## Phase 4: User Story 2 - Reproducible Build, Sync & APK Generation Workflow (Priority: P2)

**Goal**: Provide single-command monorepo sync/build scripts (`pnpm sync:android`, `pnpm open:android`, `pnpm apk:debug`) plus an automated GitHub Actions workflow that compiles and uploads `invokation-alpha-debug.apk` on every push.

**Independent Test**: Execute `pnpm sync:android` locally to verify `apps/client/android/app/src/main/assets/public/` receives all compiled assets, and trigger `.github/workflows/build-android-apk.yml` in GitHub Actions to verify Gradle `assembleDebug` produces the `.apk` artifact.

### Implementation for User Story 2

- [X] T011 [P] [US2] Add `cap:sync` and `open:android` scripts to `apps/client/package.json` and `sync:android`, `open:android`, and `apk:debug` scripts to root `package.json`
- [X] T012 [P] [US2] Create `.github/workflows/build-android-apk.yml` to run `pnpm install --frozen-lockfile`, `pnpm sync:android`, `./gradlew assembleDebug`, and upload `invokation-alpha-debug-apk`

**Checkpoint**: Local sync and CI `.apk` pipeline are reproducible from a clean checkout.

---

## Phase 5: User Story 3 - Branded Launcher Identity & Clean Dark Startup (Priority: P3)

**Goal**: Replace stock Capacitor launcher icons with custom INVOKATION™ TCG artwork (`Card Reverse.png`) across all Android densities (`mdpi`–`xxxhdpi`) and eliminate white startup flash using `#0b1118` native theme colors.

**Independent Test**: Run `apps/client/scripts/generate-android-icons.py` and verify all `mipmap-*` PNG dimensions plus `#0b1118` background values in `res/values/`.

### Implementation for User Story 3

- [X] T013 [US3] Create and execute `apps/client/scripts/generate-android-icons.py` to generate `ic_launcher.png`, `ic_launcher_round.png`, and `ic_launcher_foreground.png` across `mipmap-mdpi` through `mipmap-xxxhdpi` from `assets/Mage_s Wisdom Deck/Card Reverse.png`
- [X] T014 [P] [US3] Configure dark `#0b1118` window and adaptive icon backgrounds in `apps/client/android/app/src/main/res/values/ic_launcher_background.xml` and `apps/client/android/app/src/main/res/values/styles.xml`

**Checkpoint**: Android launcher displays INVOKATION™ TCG emblem and opens seamlessly on dark `#0b1118` background.

---

## Phase 6: Polish & Cross-Cutting Concerns

**Purpose**: Final offline bundle audit, workspace typecheck/tests, memory doc updates, and live CI `.apk` verification.

- [X] T015 Run `pnpm sync:android` and verify offline presence of card PNGs, UI PNGs, `colosseum-arena-bg.png`, and audio `.wav` files in `apps/client/android/app/src/main/assets/public/assets/`
- [X] T016 Run `pnpm -r typecheck` and `pnpm -r test` across `@invokation/engine` and `@invokation/client`
- [X] T017 Update `docs/memory/PROGRESS.md` and `docs/memory/ACTIVE_MEMORY.md` with Stage 1 (`001` + `002` + `003`) completion details
- [X] T018 Commit, push to `origin/main`, and verify `.github/workflows/build-android-apk.yml` succeeds and publishes `invokation-alpha-debug-apk`

---

## Dependencies & Execution Order

- **Setup (Phase 1)** → **Foundational (Phase 2)** → **US1 (Phase 3)**, **US2 (Phase 4)**, and **US3 (Phase 5)** → **Polish (Phase 6)**.
- Within US1, T006 (Vitest tests) precedes T007–T008 (`capacitor-bridge.ts` + `main.tsx`), while T009 and T010 (`AndroidManifest.xml` + `MainActivity.java`) can run in parallel once T005 scaffolds `apps/client/android/`.
