# Active Memory

- **Current Milestone**: **Full 62-Card Playable Release (`005-alpha-playtest-upgrades`, `v0.1.2-alpha`) COMPLETED**
  - **Live Web App**: `https://invokation-tcg.github.io/`
  - **Android Native App**: `io.invokation.tcg` (`apps/client/android/`), built automatically into `invokation-alpha-debug.apk` via `.github/workflows/build-android-apk.yml` (or locally via `pnpm apk:debug`).
- **Latest Release (`005` + Stage 2 cards, `v0.1.2-alpha`)**: All 62 cards (`Gladiator's Heart` + `Mage's Wisdom` full official decks only; deprecated `-alpha` decks removed, `56/56` tests passing incl. 100 seeded AI sims), opponent-turn Hero's Map priority, Read-before-Confirm card preview + Deck recipe viewer, left 5-phase rail + phase confirmation modal, Column Stack viewers, `PRE_ATTACK` animated arrow + defeat explosion VFX/SFX (`sfx-explosion.wav`), AI post-wipe recovery fix, opt-in local `Dev: AI Hand`, and corner build/date badge (`v0.1.2-alpha · 2026-12-05`).
- **Next Stage (Post-Alpha Polish & Progression)**:
  - Replace provisional synthesized SFX/BGM WAVs with final mastered audio.
  - Add custom deck builder, `en`/`es`/`it` localization switcher, and single-player story/campaign progression.
- **Key Decisions**:
  - Client deploys from `apps/client/dist` via GitHub Actions Pages workflow and syncs to `apps/client/android/app/src/main/assets/public/` via `pnpm sync:android`.
  - Dynamic imports used for browser/native-only modules (`@pixi/sound`, `@capacitor/core`, `@capacitor/app`) so Node Vitest tests run without DOM mocks.
  - `searchableDeckCards` is keyed by sorted `instanceId` so own-deck searches never reveal draw order; opponent deck/hand stay hidden.
