# Progress Log

- **2026-12-01**: Initialized GitHub Spec Kit (`agy` integration, PowerShell scripts) and ratified Constitution `v1.0.0`.
- **2026-12-01**: Completed `001-core-engine` specification, technical plan, data model, contracts, and task breakdown.
- **2026-12-01**: Implemented `pnpm` monorepo and `@invokation/engine` (`packages/engine`):
  - Pure, deterministic TypeScript engine (`"lib": ["ES2022"], "types": []` — zero DOM/Node dependencies in `src/`).
  - CSV-to-JSON pipeline generating 62 unique cards (`cards.json`) and 4 validated 38-card decks (`decks.json`), with 37 Alpha-implemented cards (`gladiators-heart-alpha`, `mages-wisdom-alpha`).
  - Verified with Vitest (`7 test files`, `20 tests` passed, including 50 seeded AI-vs-AI stress matches).
- **2026-12-01**: Completed `002-arena-ui` (`apps/client`) with Vite + PixiJS v8 + Preact + `@pixi/sound`:
  - 2.5D top-down tilted Colosseum Arena (`colosseum-arena-bg.png` full-bleed cover layout), official `MAWIIT0035.png` 4-quadrant Hero's Map, animated 2.5D d6 dice with synchronized audio, composed card faces (`CardFace.tsx` with extracted `assets/ui/` medallions/tabs), in-place card zoom, accessible `<dialog>` modals, live Bluff Mode switch, and provisional synthesized WAV SFX/BGM.
  - Verified workspace `typecheck`, Vitest (`20` engine + `6` client = `26` passing tests), `vite build`, and live GitHub Pages deployment (`https://invokation-tcg.github.io/`).
- **2026-12-02**: Completed `003-capacitor-android` (`apps/client/android` & `apps/client/src/native/capacitor-bridge.ts`):
  - Integrated Capacitor 7 (`io.invokation.tcg`, `INVOKATION TCG`) with `sensorLandscape` orientation lock, immersive fullscreen system-bar hiding (`MainActivity.java`), hardware Back-button priority chain (`native-bridge.test.ts` — `31/31` total tests passing), branded launcher icons + `#0b1118` dark splash screens, offline 93-PNG + 7-WAV bundle sync (`pnpm sync:android`), and automated GitHub Actions `.apk` pipeline (`.github/workflows/build-android-apk.yml`).
- **2026-12-03**: Completed `004-alpha-rules-ux-fixes` (Juan Manuel Rios's PC Alpha Playtest Fixes):
  - **Issue 1 (Rulebook 10.1.2: ADD)**: Added `PlayerView.searchableDeckCards` (sorted by `instanceId`, preserving draw-order secrecy), removed target/column caps in `Merchant of Corinth`, `Apprentice Mage`, `Gladiator Makarunga`, Ark-invoking Heralds, and `ACTIVATE_MAP_PATH`, and built a visual scrollable `<dialog>` card-pool picker (`SELECT_CARD_POOL`) with `CardFace` tiles and 2-step secondary option selection + step-back.
  - **Issue 2 (Rulebook 2.3 & 3.3 Table 1)**: Enabled `'ALIGNER'` cards (`Trident of Alignment`, `Between Two Rivers`, `Unicorn's Gift`, `Flipped Destiny`) across `DICE` (post-roll), `INVOCATION`, `BATTLE`, and `RESPITE`, blocked them in `END_OF_TURN` / mid-Sequence, and enumerated full discard + `±3` choices for `Trident of Alignment`.
  - **Issue 3 (Rulebook 2.4 & 13.5.1)**: Enabled all 4 Hero's Map quadrants (`q1` Warrior, `q2` Merchant, `q3` Herald, `q4` Mage), dynamic Ark unlocks, 2-Path empty-column turn rule vs 1-Path occupied limit, and `q1`–`q4` Arena badges.
  - Verified with full workspace `typecheck`, Vitest (`31` engine + `14` client = `45` passing tests including 50-match AI simulation), `vite build`, `pnpm sync:android`, and release `v0.1.1-alpha`.
