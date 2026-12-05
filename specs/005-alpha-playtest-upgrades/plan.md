# Implementation Plan: Alpha Playtest Upgrades

**Branch**: `005-alpha-playtest-upgrades` | **Date**: 2026-12-05 | **Spec**: [spec.md](file:///d:/Games/INVOKATION-TCG.github.io/specs/005-alpha-playtest-upgrades/spec.md)

**Input**: Feature specification from `/specs/005-alpha-playtest-upgrades/spec.md`

## Summary

Deliver the second round of PC Alpha upgrades and fixes reported by Juan Manuel Rios (`docs/raw/Issues 2_ Alpha PC prototype.docx`):
1. **Priority-Scoped Hero's Map (`Rulebook 2.4`, `13.1`, `13.5.1`)**: Lift the turn-player-only restriction on `ACTIVATE_MAP_PATH` in `packages/engine/src/engine.ts` and `packages/engine/src/ai/heuristic.ts` so whichever player holds priority (`NONE`, `POST_ACTION`, `PHASE_TRANSITION`, `PRE_ATTACK`, `POST_FALL`, `TRIGGER_WINDOW`) during `INVOCATION` or `RESPITE` (without an open Sequence) can initiate a Hero's Map Special Sequence on either turn and pass return priority accurately within that window.
2. **Large Read-Before-Confirm Card Preview & Alpha Deck Viewer**: Upgrade `SELECT_CARD_POOL` in `apps/client` so clicking any searched card first opens a large legible card preview step (`CONFIRM_POOL_CARD` / preview state inside `SelectionModals.tsx` + `MatchController`) with explicit `Confirm` / `Back` controls before mutating match state; plus add a `"View Deck Cards"` modal in `DeckMenu.tsx` showing exact card quantities inside each 38-card Alpha deck and clarifying Stage 2 deferred cards.
3. **Left-Side 5-Phase Rail & Advance Confirmation Dialog**: Add a compact vertical 5-phase rail (`Dice` -> `Invocation` -> `Battle` -> `Respite` -> `End of Turn`) on the left side of `HudOverlay.tsx` highlighting the current phase, making the next phase clickable when legal, and opening a `"Confirm <Next Phase>?"` confirmation dialog before dispatching `ADVANCE_PHASE`.
4. **Full Column Stack Viewer (Own & Opponent Columns)**: Add clickable `COL N (count)` stack triggers on both `p1` and `p2` Columns in `arena-scene.ts` (never covered by the Alpha card overlay and usable even during `SELECT_ATTACK_TARGET`) plus a `View Column Stack` button inside `ZoomedCardOverlay.tsx` so players can inspect every stacked Hero (`Alpha -> Lv1`).
5. **Battle VFX & Explosion SFX**: Render a looped translucent/dashed targeting arrow in `ArenaScene` (`arena-scene.ts`) whenever `view.priority.kind === 'PRE_ATTACK' && view.priority.pendingAttack !== null`, synthesize `assets/audio/sfx-explosion.wav`, register `'sfx-explosion'` in `sound-manager.ts`, and trigger an explosion shockwave animation + sound at the defeated Hero's Column when combat destroys a Hero.
6. **AI Post-Wipe Recovery Fix & Dev Opponent-Hand Toggle**: Fix `chooseAIMove` in `packages/engine/src/ai/heuristic.ts` (directional Red-die fixing, Lv1 + Red-aligner preservation on `DISCARD_TO_LIMIT`, smarter empty-column recovery with `Apprentice Mage` / `Merchant of Corinth` / Map Paths), and add an opt-in client-only `"Dev: AI Hand"` toggle in `HudOverlay.tsx` / `ClientSnapshot` / `ArenaScene` that never weakens `getPlayerView` hidden-information tests.
7. **Full Stage 2 62-Card Catalog & Corner Version Stamp**: Implement all 25 remaining Stage 2 cards plus `Gladiator's Manica` Ark trigger across `packages/engine`, rebuild `cards.json` (`alphaImplemented: true` on all 62 cards), enable full `gladiators-heart` & `mages-wisdom` decks in `DeckMenu.tsx` + `MatchController`, and render a tiny corner build badge (`v0.1.2-alpha · 2026-12-05`).

## Technical Context

**Language/Version**: TypeScript `5.8+` (`@invokation/engine` pure `ES2022`, `"types": []` + `@invokation/client` Vite `6` / PixiJS `8` / Preact `10`)
**Primary Dependencies**: `@invokation/engine` (zero external runtime deps), `pixi.js`, `preact`, `@pixi/sound`, `vitest`
**Storage**: Pure in-memory `MatchState` & `PlayerView`; static audio file `assets/audio/sfx-explosion.wav`
**Testing**: Vitest TDD unit & 50-match stress suites in `packages/engine/tests/` and `apps/client/tests/`, `pnpm -r typecheck`, `vite build`, `pnpm sync:android`, and CI workflows (Pages + APK)
**Target Platform**: Web (`https://invokation-tcg.github.io/`) and Capacitor Android WebView (`apps/client/android`)
**Project Type**: `pnpm` monorepo (`packages/engine` + `apps/client`)
**Performance Goals**: Smooth 60fps PixiJS ticker animation for the looped attack arrow and defeat explosion burst without per-frame texture allocations
**Constraints**: Zero DOM/Pixi dependencies in `packages/engine/src/`; strict `getPlayerView` opponent privacy (`player-view.test.ts` must continue passing with 0 opponent hand/deck leaks); accessible `<dialog>` compliance via `modern-web-guidance`
**Scale/Scope**: Alpha Playtest UI/UX + Rules Priority + AI Recovery + Complete 62-Card Catalog (`Stage 2`) across `packages/engine` and `apps/client`

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

- **Principle I (Pure & Deterministic Engine — NON-NEGOTIABLE)**: PASS — Opponent-turn Map activation logic and AI recovery heuristics remain 100% pure inside `packages/engine`. `getPlayerView` continues stripping `opponent.hand` and `opponent.deck`. The local `Dev: Reveal AI Hand` inspection exposes read-only local VS-AI cards exclusively through `ClientMatchController` when `devRevealAiHand === true`.
- **Principle II (Monorepo & Strict Separation of Concerns)**: PASS — Engine owns Map priority legality and post-Map priority return state; `apps/client` owns the left phase rail, phase confirmation modal, search preview popup, Column stack buttons, PixiJS battle arrow/explosion VFX, and Dev debug toggle.
- **Principle III (Data-Driven Cards & English Core Localization)**: PASS — All phase labels, confirmation copy, Alpha deck lists, and enlarged preview `CardFace` text derive from `cards.json`/`decks.json` and `apps/client/src/i18n/en.ts`.
- **Principle IV (Rulebook Fidelity & Test-First Validation — NON-NEGOTIABLE)**: PASS — Explicitly implements Rulebook Sections `2.4`, `13.1`, and `13.5.1` priority rules for Hero's Map with TDD Vitest coverage prior to implementation.
- **Principle V (Web-First Mobile Parity & Ethical Progression)**: PASS — Validated across typecheck, Vitest, Vite PC bundle, GitHub Pages, and synced to Android Capacitor APK.

*Post-Design Re-Check*: Confirmed zero violations; `player-view.test.ts` and `ai-simulation.test.ts` constraints remain strictly protected.

## Project Structure

### Documentation (this feature)

```text
specs/005-alpha-playtest-upgrades/
├── plan.md                             # This implementation plan
├── research.md                         # Phase 0 root-cause analysis (including Merchant Path diagnosis & AI recovery trace)
├── data-model.md                       # Phase 1 state machines & entity schemas
├── quickstart.md                       # Validation & playtest checklist
├── contracts/
│   └── playtest-upgrades.ts            # TypeScript interface contracts
└── tasks.md                            # Phase 2 TDD & implementation tasks (/speckit-tasks)
```

### Source Code (repository root)

```text
assets/
└── audio/
    └── sfx-explosion.wav               # New synthesized battle-defeat explosion sound effect

packages/engine/
├── scripts/build-cards.ts              # Mark all 62 cards alphaImplemented: true
├── src/
│   ├── types.ts                        # PendingPromptState, RESOLVE_PENDING_PROMPT, ACTIVATE_ARK_ALIGNER, cannotBeAttackedThisTurn
│   ├── engine.ts                       # Priority-scoped ACTIVATE_MAP_PATH + TRIGGER_WINDOW prompts + Stage 2 effect dispatch
│   ├── core/                           # columns.ts, combat.ts, phases.ts, ownership.ts Stage 2 hooks
│   ├── cards/                          # heroes.ts, powerups.ts, aligners.ts implementing all 25 Stage 2 effects
│   └── ai/heuristic.ts                 # Opponent-turn Map moves + smart AI recovery, Red-die directionality & Stage 2 move gen
├── tests/
│   ├── deck-search-and-map.test.ts     # US1 tests: Hero's Map on opponent's turn during POST_ACTION & PHASE_TRANSITION
│   ├── stage2-cards.test.ts            # US7 tests: All 25 newly implemented Stage 2 cards + Manica Ark trigger
│   └── ai-recovery.test.ts             # US6 tests: AI Red-die sign fix, Lv1 discard preservation & empty-column recovery

apps/client/
├── src/
│   ├── config/version.ts               # Build stamp constant ('v0.1.2-alpha', '2026-12-05')
│   ├── i18n/en.ts                      # Copy for phase rail, confirm dialog, preview modal, deck list, stack button, multi-shuffle & dev toggle
│   ├── audio/sound-manager.ts          # Register 'sfx-explosion'
│   ├── state/
│   │   ├── types.ts                    # previewCardId, CONFIRM_PHASE_ADVANCE, SELECT_MULTI_CARDS, devRevealAiHand, devAiHand
│   │   └── match-controller.ts         # Search card preview/confirm, phase confirm dialog, multi-select shuffle, prompt actions, explosion tracking
│   ├── arena/
│   │   └── arena-scene.ts              # Clickable Column Stack badges (p1/p2), looped PRE_ATTACK dashed arrow, defeat explosion VFX & Dev AI hand face-up
│   ├── ui/
│   │   ├── App.tsx                     # Root tiny corner version + release date stamp
│   │   ├── DeckMenu.tsx                # Unlock gladiators-heart & mages-wisdom + "View Deck Cards" modal
│   │   ├── HudOverlay.tsx              # Left 5-phase tracker rail + clickable Next Phase + "Dev: AI Hand" toggle
│   │   ├── SelectionModals.tsx         # Large CardFace preview popup + Confirm Phase modal + Multi-select shuffle + Dev AI Hand modal
│   │   └── ZoomedCardOverlay.tsx       # "View Column Stack (N)" button when zooming an occupied Column Hero
│   └── styles/app.css                  # Left phase rail, Column preview dialog, larger preview CardFace, tiny corner version badge
└── tests/
    └── match-controller.test.ts        # Tests for search card preview/Back/Confirm, phase confirmation, Map priority & Dev AI hand
```

**Structure Decision**: Reuse native `<dialog>` top-layer modals (`SelectionModals.tsx`) and existing PixiJS scene layers (`ArenaScene`) rather than inventing custom focus traps, keeping layout clutter-free across both 1280×720 PC viewports and landscape Android screens.

## Complexity Tracking

No constitution violations; no exemptions required.
