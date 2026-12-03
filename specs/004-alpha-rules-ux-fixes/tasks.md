---

description: "Executable action plan for resolving PC Alpha issues reported in docs/raw/Alpha PC version issues.docx"
---

# Tasks: Alpha Rules Fidelity & Search Selection Fixes

**Input**: Design documents from `/specs/004-alpha-rules-ux-fixes/`
**Prerequisites**: `plan.md` (required), `spec.md` (required for user stories), `research.md`, `data-model.md`, `contracts/deck-search-and-map.ts`, `quickstart.md`

**Tests**: Explicitly required per Constitution Principle IV (Rulebook Fidelity & Test-First Validation) — TDD Vitest specs precede implementation fixes for each user story.

**Organization**: Tasks are organized into Setup, Foundational, US1 (Visual Deck/Ark Search), US2 (All-Phase Aligners), US3 (4-Path Hero's Map), and Polish phases.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies on incomplete tasks)
- **[Story]**: User story mapping (`[US1]`, `[US2]`, `[US3]`)
- Exact workspace file paths are included in every task description.

---

## Phase 1: Setup & Baseline Verification

**Purpose**: Establish clean pre-fix test baselines and review UI guidance before touching engine or client files.

- [X] T001 Run `pnpm -r typecheck` and `pnpm -r test` across `packages/engine` and `apps/client` to confirm the baseline `20` engine tests and `11` client tests pass prior to TDD changes
- [X] T002 [P] Consult `modern-web-guidance` skill guidelines for responsive scrollable `<dialog>` card grids in `apps/client/src/ui/SelectionModals.tsx` and `apps/client/src/styles/app.css`

---

## Phase 2: Foundational Engine Visibility & Shared Target Helpers

**Purpose**: Expose `PlayerView.searchableDeckCards` safely without leaking draw order or opponent cards, and add shared multi-column hero enumeration helpers.

**⚠️ CRITICAL**: Must complete before US1/US2/US3 implementation tasks begin.

- [X] T003 Write TDD assertions verifying `PlayerView.searchableDeckCards` (`data-model.md`) contains sorted `self.deck` `CardInstance` records without exposing raw draw indices or any `opponent` hidden cards in `packages/engine/tests/player-view.test.ts`
- [X] T004 Add `searchableDeckCards: Record<string, CardInstance>` (`data-model.md` -> `PlayerView.searchableDeckCards`) to `PlayerView` in `packages/engine/src/types.ts` and populate it sorted by `instanceId` inside `getPlayerView` in `packages/engine/src/core/player-view.ts`
- [X] T005 [P] Add a shared `getLegalColumnsForHero` helper returning all valid `ColumnIndex[]` destinations in `packages/engine/src/cards/heroes.ts`

**Checkpoint**: `pnpm --filter @invokation/engine test tests/player-view.test.ts` passes with `PlayerView.searchableDeckCards` active and zero hidden-information leaks.

---

## Phase 3: User Story 1 - Full Visual Selection When Adding or Invoking Cards From Deck or Ark (Priority: P1) 🎯 MVP

**Goal**: Ensure every ADD and INVOKE-from-deck/Ark effect (`Merchant of Corinth`, `Apprentice Mage`, `Gladiator Makarunga`, `Herald of Ego`, `Herald of Light`, `Herald of Peace`, and Map Paths) enumerates 100% of eligible cards/columns and renders a visual card-pool `<dialog>` picker with 2-step secondary choices and clean cancellation.

**Independent Test**: Run `pnpm --filter @invokation/engine test tests/deck-search-and-map.test.ts` and `pnpm --filter @invokation/client test tests/match-controller.test.ts`, verifying pools with >3 eligible Lv1 Heroes, multi-column placements, and visual picker cancellation.

### Tests for User Story 1

> **NOTE: Write these tests FIRST and ensure they FAIL before implementing fixes.**

- [X] T006 [P] [US1] Write TDD rules tests verifying full un-capped target & column enumeration for `Merchant of Corinth` (`>3` Lv1 Heroes), `Apprentice Mage` (all Lv1 Celtic Heroes × `±1` Red/Blue or no-align), `Gladiator Makarunga` (all Roman Beast/Warrior Heroes × all legal columns), and Ark Heralds in `packages/engine/tests/deck-search-and-map.test.ts`
- [X] T007 [P] [US1] Write TDD controller tests verifying visual card-pool grouping, two-step card → secondary-option flow, and clean step-back/cancel in `apps/client/tests/match-controller.test.ts`

### Implementation for User Story 1

- [X] T008 [P] [US1] Remove `lv1s.slice(0, 3)` truncation on `MAWIEN0025` (`Merchant of Corinth`) in `packages/engine/src/cards/powerups.ts` so every Lv1 Hero in Deck is enumerated (`contracts/deck-search-and-map.ts`)
- [X] T009 [P] [US1] Replace `deck.find(...)` on `MAWIEN0001` (`Apprentice Mage`), early `break` on `GLHEIT0027` (`Gladiator Makarunga`), and single-column `getLegalColumnForHero` calls (`GLHEIT0022`, `MAWIEN0021`, `MAWIEN0022`) with full target + `getLegalColumnsForHero` enumeration in `packages/engine/src/cards/heroes.ts`
- [X] T010 [US1] Update `describeMoveTargets` in `packages/engine/src/engine.ts` so multi-parameter moves display distinct human-readable secondary labels alongside target card names
- [X] T011 [US1] Add `'SELECT_CARD_POOL'` and `stepBackState` on `'SELECT_EFFECT_TARGET'` (`data-model.md` -> `InteractionSelectionState`, `contracts/deck-search-and-map.ts` -> `CardPoolSelectionState`) in `apps/client/src/state/types.ts` and add visual search/step-back prompt copy in `apps/client/src/i18n/en.ts`
- [X] T012 [US1] Update `ClientMatchController` (`selectHandOrArenaCard`, `pickCardFromPool`, `cancelSelection`, `stepBackSelection`) to group multi-card search targets into `'SELECT_CARD_POOL'` (looking up cards from `humanView.searchableDeckCards` / `humanView.visibleCards` sorted by Level then Name) and transition into secondary option/slot selection in `apps/client/src/state/match-controller.ts`
- [X] T013 [US1] Render the visual card-pool grid inside `SelectionModals` (`CardFace` or full art/stat tiles + Back/Cancel controls) in `apps/client/src/ui/SelectionModals.tsx` and add responsive scrollable grid styles in `apps/client/src/styles/app.css`

**Checkpoint**: US1 is independently testable via engine + client Vitest suites and manual PC Deck search inspection.

---

## Phase 4: User Story 2 - Aligners Activatable Across All Main Game Phases Except End of Turn (Priority: P1)

**Goal**: Enable `Trident of Alignment` (`MAWIEN0032`) and all Alpha Aligners across `DICE` (post-roll, plus `PRE_ROLL`), `INVOCATION`, `BATTLE`, and `RESPITE` Phases, support choosing which hand card to discard for Trident plus Power Area Slot selection, and block Aligners strictly in `END_OF_TURN` (`Rulebook 2.3 & 3.3 Table 1`).

**Independent Test**: Run `pnpm --filter @invokation/engine test tests/aligners-phases.test.ts` verifying the full 5-phase matrix (`DICE`, `INVOCATION`, `BATTLE`, `RESPITE`, `END_OF_TURN`) for all 4 Alpha Aligners (`MAWIEN0031`, `MAWIEN0032`, `MAWIIT0036`, `GLHEIT0018`).

### Tests for User Story 2

> **NOTE: Write these tests FIRST and ensure they FAIL before implementing fixes.**

- [X] T014 [P] [US2] Write TDD phase-matrix tests covering `MAWIEN0032` (`Trident of Alignment`, including discard card choice & sole-card hand rejection), `MAWIIT0036`, `MAWIEN0031`, and `GLHEIT0018` across `DICE`, `INVOCATION`, `BATTLE`, `RESPITE`, and `END_OF_TURN` (`data-model.md` -> Aligner Phase Legality Matrix) in `packages/engine/tests/aligners-phases.test.ts`

### Implementation for User Story 2

- [X] T015 [US2] Standardize `isAlignerPhase` (`DICE`, `INVOCATION`, `BATTLE`, `RESPITE`; rejecting `END_OF_TURN` per `data-model.md`) across `MAWIEN0031`, `MAWIIT0036`, `MAWIEN0032`, and `GLHEIT0018`, and enumerate all `otherHandCards` discard targets × `{RED, BLUE} × {±3}` for `Trident of Alignment` in `packages/engine/src/cards/aligners.ts`
- [X] T016 [US2] Update `getLegalMoves` in `packages/engine/src/engine.ts` to process `'ALIGNER'` cards alongside `'POWER_UP'` when `!state.sequence.active && state.phase !== 'END_OF_TURN'` and resolve valid `PowerSlotIndex` candidates via `canPlaceInPowerAreaSlot`
- [X] T017 [US2] Align `getLegalMovesForView` in `packages/engine/src/ai/heuristic.ts` with `data-model.md` -> Aligner Phase Legality Matrix across `DICE` (post-roll), `INVOCATION`, `BATTLE`, and `RESPITE` (including `MAWIEN0032` and all `±2` directions for `MAWIIT0036`), while keeping `END_OF_TURN` Aligner-free
- [X] T018 [US2] Update `ClientMatchController` (`selectHandOrArenaCard`, `selectPowerSlot`, and multi-option Aligner dispatch) in `apps/client/src/state/match-controller.ts` so `Trident of Alignment` lets the player visually pick their discard card first, then die direction (`Red ±3` / `Blue ±3`), then Power Slot `1`/`2`

**Checkpoint**: US2 passes all phase-matrix and client flow tests; `Trident of Alignment` works cleanly during Invocation and all non-End-of-Turn phases.

---

## Phase 5: User Story 3 - Complete 4-Path Hero's Map Availability, Turn Limits, and Visual Quadrants (Priority: P1)

**Goal**: Expose and enforce all 4 Hero's Map quadrants (`q1` Warrior, `q2` Merchant, `q3` Herald, `q4` Mage) with start-of-match Deck availability, dynamic Ark unlocking, 1/turn (2/turn when all 3 Columns are empty) limit enforcement, unrespondable Special Sequence behavior (`Rulebook 2.4 & 13.5.1`), and visual card selection when tapping any highlighted quadrant.

**Independent Test**: Run Map scenarios inside `packages/engine/tests/deck-search-and-map.test.ts` and `apps/client/tests/match-controller.test.ts` testing Turn 1 `q1` + `q2` availability, `q3`/`q4` Ark unlock, empty-column 2-Path cap vs occupied-column 1-Path cap, and Map quadrant visual selector.

### Tests for User Story 3

> **NOTE: Write these tests FIRST and ensure they FAIL before implementing fixes.**

- [X] T019 [P] [US3] Extend `packages/engine/tests/deck-search-and-map.test.ts` with TDD tests for `q1` (`WARRIOR`), `q2` (`MERCHANT`), `q3` (`HERALD`), and `q4` (`MAGE`) availability at Turn 1, dynamic Ark unlocks, 2-Path empty-column rule vs post-invoke 1-Path cap, once-per-Challenge lock, and unrespondable Special Sequence (`Rulebook 13.5.1`)

### Implementation for User Story 3

- [X] T020 [P] [US3] Export canonical `ALL_MAP_PATHS` & `MAP_QUADRANT_META` (`q1`–`q4` mapping per `data-model.md` -> Hero's Map Quadrant & Path Rules and `contracts/deck-search-and-map.ts` -> `MapPathMetadata`) and ensure unrespondable resolution flag correctness in `packages/engine/src/core/map.ts`
- [X] T021 [US3] Update `getLegalMoves` in `packages/engine/src/engine.ts` and `getLegalMovesForView` in `packages/engine/src/ai/heuristic.ts` to enumerate all 4 Map Paths (`WARRIOR`, `MERCHANT`, `HERALD`, `MAGE`) with full eligible `targetInstanceId` options whenever `canActivateMapPath` and `getMapEligibleTargets` permit
- [X] T022 [US3] Update `ClientMatchController.selectMapPath` in `apps/client/src/state/match-controller.ts` to open `'SELECT_CARD_POOL'` (`data-model.md` -> `InteractionSelectionState`) showing every eligible Deck or Ark card for the tapped Path (`q1`–`q4`) instead of auto-picking on single match
- [X] T023 [US3] Refine quadrant indicators/badges (`q1`–`q4` tooltips/highlights) in `renderHeroMap` inside `apps/client/src/arena/arena-scene.ts` so players clearly distinguish unlocked, empty-pool, and consumed paths

**Checkpoint**: All 4 quadrants of The Hero's Map follow Rulebook 2.4, 10.1.2, and 13.5.1 end-to-end across engine and Arena UI.

---

## Phase 6: Polish, Cross-Cutting Verification & Release Readiness

**Purpose**: Validate the entire monorepo together, confirm zero AI/replay/mobile regressions, and run manual playtesting.

- [X] T024 Run full `pnpm -r typecheck`, `pnpm -r test` (verifying 50-match seeded AI simulation and hidden-information sanitization pass), `pnpm --filter @invokation/client build`, and `pnpm sync:android`
- [X] T025 Execute the manual PC Chrome DevTools playtest checklist in `specs/004-alpha-rules-ux-fixes/quickstart.md` covering `Merchant of Corinth`, `Apprentice Mage`, `Trident of Alignment`, and all 4 Hero's Map quadrants (`q1`–`q4`)
- [X] T026 [P] Update `docs/memory/PROGRESS.md` and `docs/memory/ACTIVE_MEMORY.md` documenting resolution of Juan's PC Alpha issues (`004-alpha-rules-ux-fixes`)

---

## Dependencies & Execution Order

- **Setup (Phase 1)** → **Foundational (Phase 2)** → **US1 (Phase 3)**, **US2 (Phase 4)**, and **US3 (Phase 5)** → **Polish (Phase 6)**.
- **US1, US2, and US3 Independence**:
  - `US2` (`engine.ts` + `aligners.ts` + `heuristic.ts`) can proceed alongside `US1` once Phase 2 finishes; only `engine.ts`, `heuristic.ts`, and `match-controller.ts` touch shared files and should be applied sequentially if worked by a single implementer.
  - `US3` builds naturally on Phase 2 `searchableDeckCards` and shares the `'SELECT_CARD_POOL'` `<dialog>` component introduced in `US1` (`T011`–`T013`).
- Within each User Story: Write TDD tests first → confirm failing assertions → implement engine fixes → update client controller/UI → re-run story verification.

## Implementation Strategy

1. **Recommended Single-Developer Sequence (MVP First)**:
   - Phase 1 → Phase 2 (`T003`–`T005`) → Phase 3 (`US1`, `T006`–`T013`) → verify `US1` → Phase 4 (`US2`, `T014`–`T018`) → verify `US2` → Phase 5 (`US3`, `T019`–`T023`) → Phase 6 (`T024`–`T026`).
2. **Parallel Opportunities**:
   - `T006` + `T007` (engine & client TDD specs for `US1`), `T008` + `T009` (`powerups.ts` & `heroes.ts`), `T014` + `T019` (independent engine TDD test files), and `T020` (`map.ts`) can be written in parallel.
