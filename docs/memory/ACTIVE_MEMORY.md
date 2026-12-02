# Active Memory

- **Current Milestone**: **Stage 1 (Alpha Prototype) COMPLETED** (`001-core-engine` + `002-arena-ui` + `003-capacitor-android`).
  - **Live Web App**: `https://invokation-tcg.github.io/`
  - **Android Native App**: `io.invokation.tcg` (`apps/client/android/`), built automatically into `invokation-alpha-debug.apk` via `.github/workflows/build-android-apk.yml` (or locally via `pnpm apk:debug`).
- **Next Stage (Stage 2 — Vertical Slice)**:
  - Complete remaining ~25 non-Alpha cards from `Gladiators Heart` and `Mages Wisdom` CSVs.
  - Replace provisional synthesized SFX/BGM WAVs with final production audio.
  - Add deck builder, `en`/`es`/`it` localization switcher, and single-player story/campaign progression.
- **Key Decisions**:
  - Client deploys cleanly from `apps/client/dist` via GitHub Actions Pages workflow (`base: '/'`) and syncs identically to `apps/client/android/app/src/main/assets/public/` via `pnpm sync:android`.
  - Dynamic imports used for browser/native-only modules (`@pixi/sound`, `@capacitor/core`, `@capacitor/app`) so Node Vitest tests run cleanly without DOM mocks.
