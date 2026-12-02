# Implementation Plan: Android Native Packaging & Installable Alpha APK

**Branch**: `003-capacitor-android` | **Date**: 2026-12-01 | **Spec**: [spec.md](file:///d:/Games/INVOKATION-TCG.github.io/specs/003-capacitor-android/spec.md)

**Input**: Feature specification from `/specs/003-capacitor-android/spec.md`

## Summary

Integrate Capacitor 7 (`@capacitor/core`, `@capacitor/cli`, `@capacitor/android`, `@capacitor/app`) into `@invokation/client` (`apps/client`) following the `react-vite-capacitor` reference pattern. Scaffold and commit the native Android wrapper (`apps/client/android/`) configured with `io.invokation.tcg`, `sensorLandscape` lock, immersive fullscreen system-bar hiding, dark `#0b1118` startup theme, branded launcher icons derived from `Card Reverse.png`, and hardware Back navigation handling — backed by both local sync/Gradle scripts and an automated GitHub Actions APK build workflow so an installable `invokation-alpha-debug.apk` is ready immediately for LDPlayer and physical Android testing.

## Technical Context

**Language/Version**: TypeScript 5.8+ (`apps/client`) + Java 21 / Android Gradle 8.x (`apps/client/android`)
**Primary Dependencies**: `@capacitor/core`, `@capacitor/cli`, `@capacitor/android`, `@capacitor/app` (`^7.0.0`)
**Storage**: Offline static bundle inside `apps/client/android/app/src/main/assets/public/` (ignored in git; regenerated deterministically via `cap sync android`)
**Testing**: Vitest unit tests for `handleBackAction` priority chain + sync verification + automated Gradle `assembleDebug` in GitHub Actions CI
**Target Platform**: Android 8.0+ (API 26–35, ARM64 phones & x86_64 emulators like LDPlayer)
**Project Type**: Hybrid Capacitor Android wrapper inside monorepo frontend (`apps/client/android`)
**Performance Goals**: Cold start < 2s on modern Android / LDPlayer, 60fps WebGL PixiJS v8 rendering, 100% offline asset availability
**Constraints**: No local Java/Android SDK required to sync or obtain CI `.apk`; zero rule changes in `@invokation/engine`
**Scale/Scope**: Single Android app (`io.invokation.tcg`), debug `.apk` artifact for Stage 1 Alpha playtesting

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

- **Principle I (Pure & Deterministic Engine)**: PASS — `@invokation/engine` remains untouched with zero native/DOM imports.
- **Principle II (Monorepo & Strict Separation of Concerns)**: PASS — Capacitor lives strictly inside `apps/client/` (`src/native/` + `android/`).
- **Principle III (Data-Driven Cards & English Core Localization)**: PASS — All `cards.json`, clean PNGs, UI icons, and audio WAVs bundle offline via Vite `dist/` → `cap sync android`.
- **Principle IV (Rulebook Fidelity & Test-First Validation)**: PASS — Native Back navigation logic is unit-tested in Vitest before integration.
- **Principle V (Web-First Mobile Parity & Ethical Progression)**: PASS — Directly fulfills Principle V's Vite → Capacitor Android `.apk` milestone.

*Post-Design Re-Check*: Confirmed zero violations.

## Project Structure

### Documentation (this feature)

```text
specs/003-capacitor-android/
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/
│   └── native-bridge.ts
└── tasks.md
```

### Source Code (`apps/client/` & CI)

```text
.github/workflows/
└── build-android-apk.yml        # Compiles & uploads invokation-alpha-debug.apk on push/dispatch

apps/client/
├── capacitor.config.ts          # io.invokation.tcg, webDir: 'dist', #0b1118 background
├── scripts/
│   └── generate-android-icons.py # Generates mipmap-* icons from Card Reverse.png
├── src/
│   └── native/
│       └── capacitor-bridge.ts  # Hardware Back handler & native lifecycle hook
├── tests/
│   └── native-bridge.test.ts    # Vitest unit tests for Back navigation chain
└── android/                     # Generated Capacitor Android project (tracked, minus build/ & public/)
    └── app/src/main/
        ├── AndroidManifest.xml  # sensorLandscape + launcher config
        ├── java/io/invokation/tcg/MainActivity.java  # Immersive fullscreen system-bar hiding
        └── res/                 # Custom INVOKATION mipmap-* icons & dark #0b1118 theme
```

**Structure Decision**: Co-locate `capacitor.config.ts` and `android/` inside `apps/client/` matching `d:\Games\react-vite-capacitor`, git-ignoring `apps/client/android/app/src/main/assets/public/` and Gradle build caches so git stays lightweight while `pnpm sync:android` reproduces the exact offline bundle.

## Complexity Tracking

No constitution violations; no exemptions required.
