# Active Memory

- **Current Milestone**: **Stage 1 (Alpha Prototype) COMPLETED** + playtest fix release `004-alpha-rules-ux-fixes` (`v0.1.1-alpha`).
  - **Live Web App**: `https://invokation-tcg.github.io/`
  - **Android Native App**: `io.invokation.tcg` (`apps/client/android/`), built automatically into `invokation-alpha-debug.apk` via `.github/workflows/build-android-apk.yml` (or locally via `pnpm apk:debug`).
- **Latest Fixes (`004`)**: Visual Deck/Ark card picker (`SELECT_CARD_POOL`, `PlayerView.searchableDeckCards`), Aligners in Dice/Invocation/Battle/Respite (blocked in End of Turn), full 4-quadrant Hero's Map (`q1` Warrior, `q2` Merchant, `q3` Herald, `q4` Mage). 45/45 tests passing.
- **Next Stage (Stage 2 — Vertical Slice)**:
  - Complete remaining ~25 non-Alpha cards from `Gladiators Heart` and `Mages Wisdom` CSVs.
  - Replace provisional synthesized SFX/BGM WAVs with final production audio.
  - Add deck builder, `en`/`es`/`it` localization switcher, and single-player story/campaign progression.
- **Key Decisions**:
  - Client deploys from `apps/client/dist` via GitHub Actions Pages workflow and syncs to `apps/client/android/app/src/main/assets/public/` via `pnpm sync:android`.
  - Dynamic imports used for browser/native-only modules (`@pixi/sound`, `@capacitor/core`, `@capacitor/app`) so Node Vitest tests run without DOM mocks.
  - `searchableDeckCards` is keyed by sorted `instanceId` so own-deck searches never reveal draw order; opponent deck/hand stay hidden.
