---

description: "Executable action plan for resolving Juan Manuel Rios's feedback in docs/raw/Issues 2_ Alpha PC prototype.docx"
---

# Tasks: Alpha Playtest Upgrades (`005-alpha-playtest-upgrades`)

**Input**: Design documents from `/specs/005-alpha-playtest-upgrades/`
**Prerequisites**: `plan.md` (required), `spec.md` (required for user stories), `research.md`, `data-model.md`, `contracts/playtest-upgrades.ts`, `quickstart.md`

**Tests**: Explicitly required per Constitution Principle IV (Rulebook Fidelity & Test-First Validation) — TDD Vitest specs precede implementation fixes.

**Organization**: Organized by Setup, Foundational contracts, User Stories `US1`–`US6` in priority order, and Polish/Release.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies on incomplete tasks)
- **[Story]**: User story mapping (`[US1]`..`[US6]`)
- Exact workspace file paths are included in every task description.

---

## Phase 1: Setup & Baseline Verification

**Purpose**: Confirm clean post-`004` baseline and generate audio asset needed for battle defeat feedback.

- [X] T001 Run `pnpm -r typecheck` and `pnpm -r test` (`31` engine + `14` client tests) to confirm clean baseline prior to `005` edits
- [X] T002 [P] Synthesize provisional battle explosion sound `assets/audio/sfx-explosion.wav` and register `'sfx-explosion'` inside `apps/client/src/audio/sound-manager.ts`

---

## Phase 2: Foundational State & Localization Contracts

**Purpose**: Add shared client state types, controller method signatures, and English UI copy needed across `US2`, `US3`, `US5`, and `US6`.

**⚠️ CRITICAL**: Complete before client UI/controller implementation tasks (`US2`–`US6`).

- [X] T003 Add `previewCardId?: string` on `'SELECT_CARD_POOL'`, `'CONFIRM_PHASE_ADVANCE'` (`data-model.md` -> `InteractionSelectionState`), `'DEV_AI_HAND'`, `pendingExplosion`, `devRevealAiHand`, `devAiHandIds`, `devAiCards` (`data-model.md` -> `ClientSnapshot`) and `PlaytestControllerActions` methods in `apps/client/src/state/types.ts`
- [X] T004 [P] Add UI labels for phase confirmation dialogs (`confirmPhaseAdvance`), large preview controls (`confirmSelection`, `chooseOptions`), Alpha Deck list viewer, `View Column Stack`, and `Dev: AI Hand` toggle in `apps/client/src/i18n/en.ts`

---

## Phase 3: User Story 1 - Hero's Map Sequences on Opponent's Turn When Holding Priority (Priority: P1) 🎯 MVP

**Goal**: Permit `ACTIVATE_MAP_PATH` during either player's `INVOCATION` or `RESPITE` Phase whenever the player holds Sequence-initiating priority (`Rulebook 2.4`, `13.1`, `13.5.1`).

**Independent Test**: Run `pnpm --filter @invokation/engine test tests/deck-search-and-map.test.ts` verifying challenger Map activation on opponent's turn during `POST_ACTION` and `PHASE_TRANSITION` priority windows plus accurate post-Map return priority.

### Tests for User Story 1

> **NOTE: Write these tests FIRST and ensure they FAIL before implementing fixes.**

- [X] T005 [P] [US1] Add TDD rules tests covering `ACTIVATE_MAP_PATH` by the non-turn player during `POST_ACTION` and `PHASE_TRANSITION` in `INVOCATION` / `RESPITE` (and rejection in `DICE` / `BATTLE` / `END_OF_TURN` / active Sequences) per `data-model.md` -> Engine Priority Rules Extension in `packages/engine/tests/deck-search-and-map.test.ts`

### Implementation for User Story 1

- [X] T006 [US1] Move `ACTIVATE_MAP_PATH` above the turn-player-only guard in `applyMove` (preserving `PHASE_TRANSITION.nextPhase` and `PRE_ATTACK.pendingAttack` post-resolution per `data-model.md`) and relax `getLegalMoves` Map guard to `!state.sequence.active && isHolder` in `packages/engine/src/engine.ts`
- [X] T007 [US1] Update `getLegalMovesForView` in `packages/engine/src/ai/heuristic.ts` to emit own eligible `ACTIVATE_MAP_PATH` moves when `pid === view.priority.holder && !view.sequence.active` during `INVOCATION` or `RESPITE` (including priority windows on opponent's turn)
- [X] T008 [US1] Add controller unit test verifying human player can open and resolve Hero's Map (`YOUR MAP`) when holding priority on AI's turn in `apps/client/tests/match-controller.test.ts`

**Checkpoint**: Opponent-turn Map Priority (`Rulebook 13.1` & `13.5.1`) verified in engine and client tests.

---

## Phase 4: User Story 2 - Large Read-Before-Confirm Card Preview & Alpha Deck Viewer (Priority: P1)

**Goal**: Ensure tapping any candidate card inside `Warrior's Path`, `Merchant Path`, or Deck/Ark search modals opens an enlarged legible `CardFace` preview with `Back` and `Confirm` before applying state changes, and provide a Deck List viewer on the Menu clarifying the 38-card Alpha subset.

**Independent Test**: Click a card inside `SELECT_CARD_POOL` -> verify `previewCardId` opens a zoomed readable preview without mutating hand/deck -> test `Back` and `Confirm` (`apps/client/tests/match-controller.test.ts`); inspect Deck List modal in `DeckMenu.tsx`.

### Tests for User Story 2

- [X] T009 [P] [US2] Add TDD controller tests for `previewPoolCard` (`previewCardId` per `data-model.md`), `Back` preservation of deck/hand, and `confirmPoolCardPreview` execution in `apps/client/tests/match-controller.test.ts`

### Implementation for User Story 2

- [X] T010 [US2] Implement `previewPoolCard(cardInstanceId | null)` and `confirmPoolCardPreview()` in `apps/client/src/state/match-controller.ts`, clearing `previewCardId` on `stepBackSelection` / cancel
- [X] T011 [US2] Render the enlarged readable `CardFace` preview view (`sel.previewCardId`) inside `SELECT_CARD_POOL` with explicit `Confirm` (or `Next: Options →`) and `Back` buttons in `apps/client/src/ui/SelectionModals.tsx` and enlarged modal styling in `apps/client/src/styles/app.css`
- [X] T012 [P] [US2] Add a `"View Deck Cards"` `<dialog>` preview in `apps/client/src/ui/DeckMenu.tsx` listing all 38 cards in `gladiators-heart-alpha` / `mages-wisdom-alpha` with copy counts and a clear Stage 1 Alpha scope note (`FR-004`)

**Checkpoint**: Players can comfortably read every searched card in large view before confirming and inspect Alpha deck recipes from the menu.

---

## Phase 5: User Story 3 - Left-Side 5-Phase Rail & Phase Confirmation Dialog (Priority: P1)

**Goal**: Display all 5 turn phases on the left side of the HUD with highlighted active phase, clickable upcoming phase when legal, and a confirmation popup (`"Confirm Battle Phase?"`) preventing accidental phase advances.

**Independent Test**: Test `requestPhaseAdvance`, `cancelSelection`, and `confirmPhaseAdvance` in `apps/client/tests/match-controller.test.ts` plus verify left phase rail buttons reflect `DICE` roll gating.

### Tests for User Story 3

- [X] T013 [P] [US3] Add TDD controller tests for `requestPhaseAdvance` -> `CONFIRM_PHASE_ADVANCE` (`data-model.md`), cancelling without advancing, and `confirmPhaseAdvance` dispatching `ADVANCE_PHASE` in `apps/client/tests/match-controller.test.ts`

### Implementation for User Story 3

- [X] T014 [US3] Implement `requestPhaseAdvance(targetPhase?)` and `confirmPhaseAdvance()` inside `apps/client/src/state/match-controller.ts`
- [X] T015 [US3] Add the vertical 5-phase rail (`Dice` -> `Invocation` -> `Battle` -> `Respite` -> `End of Turn`) highlighting current/next phase on the left side of `apps/client/src/ui/HudOverlay.tsx`, route both next-phase click and dock `Next Phase` button through `controller.requestPhaseAdvance()`, and render `CONFIRM_PHASE_ADVANCE` modal in `apps/client/src/ui/SelectionModals.tsx` + left-rail CSS in `apps/client/src/styles/app.css`

**Checkpoint**: Left phase rail clearly guides turn flow and blocks accidental phase clicks behind an accessible confirmation dialog.

---

## Phase 6: User Story 4 - Full Column Stack Inspection on Own & Opponent Columns (Priority: P2)

**Goal**: Allow players to view every Hero stacked beneath an Alpha Hero on both `p1` and `p2` Columns at any time—including mid-Battle attack targeting—without accidentally firing an attack.

### Implementation for User Story 4

- [X] T016 [P] [US4] Render clickable `COL N (count)` stack trigger pills on occupied `p1` and `p2` Columns in `apps/client/src/arena/arena-scene.ts` opening `openZoneInspector("... Column N Stack", [...])` even when Alpha card covers slot or during `SELECT_ATTACK_TARGET`
- [X] T017 [P] [US4] Add a `"View Column Stack (N)"` button inside `apps/client/src/ui/ZoomedCardOverlay.tsx` whenever zooming an Arena Hero inside an occupied Column

**Checkpoint**: All stacked Heroes (`Alpha -> Lv1`) on own and opponent Columns are inspectable in 1 click without triggering combat.

---

## Phase 7: User Story 5 - Battle Attack Declaration Arrow & Defeat Explosion VFX/SFX (Priority: P2)

**Goal**: Render a continuous looped translucent dashed attack arrow while `PRE_ATTACK` priority is active and trigger an explosion visual effect + `sfx-explosion` audio at defeated Columns when Heroes fall in battle.

### Implementation for User Story 5

- [X] T018 [US5] Track battle-fall Column locations between snapshots (`ClientSnapshot.pendingExplosion` per `data-model.md`) and play `soundManager.play('sfx-explosion')` inside `apps/client/src/state/match-controller.ts`
- [X] T019 [US5] Render a 60fps looped dashed translucent targeting arrow for `view.priority.kind === 'PRE_ATTACK' && view.priority.pendingAttack` and animated explosion shockwave/sparks for `pendingExplosion` in `apps/client/src/arena/arena-scene.ts`

**Checkpoint**: Combat declaration targets and battle defeats have unmistakable visual + audio feedback.

---

## Phase 8: User Story 6 - AI Post-Wipe Recovery Fix & Developer Opponent-Hand Toggle (Priority: P2)

**Goal**: Eliminate AI dead-end recovery blunders (fixing Red-die directionality, protecting Lv1 starters + Red Aligners on `DISCARD_TO_LIMIT`, enabling AI use of recovery skills/Map wisely), and provide a local opt-in `Dev: AI Hand` viewer without breaking `getPlayerView` security.

**Independent Test**: Run `packages/engine/tests/ai-recovery.test.ts` verifying Red-fix sign selection, smart 12-card discard, and AI recovery from empty Columns, alongside `player-view.test.ts` (0 opponent leaks) and client `match-controller.test.ts` Dev toggle tests.

### Tests for User Story 6

> **NOTE: Write these tests FIRST and ensure they FAIL before implementing fixes.**

- [X] T020 [P] [US6] Write TDD tests verifying AI directional Red-die fixes, preservation of Lv1 Heroes & Red Aligners during `DISCARD_TO_LIMIT`, and empty-column recovery with `Apprentice Mage` / `Merchant of Corinth` / `HERALD` Map in `packages/engine/tests/ai-recovery.test.ts`
- [X] T021 [P] [US6] Add client TDD tests verifying `devRevealAiHand` (`data-model.md` -> `ClientSnapshot`) defaults to `false` with empty `devAiHandIds`, reveals AI cards only when toggled ON, and leaves `humanView.opponent` untouched in `apps/client/tests/match-controller.test.ts`

### Implementation for User Story 6

- [X] T022 [US6] Fix `chooseAIMove` & `getLegalMovesForView` in `packages/engine/src/ai/heuristic.ts` (directional Red Aligner scoring minimizing Red toward `1`, smart `DISCARD_TO_LIMIT` scoring keeping Lv1/Red-aligner cards, recovery via `MAWIEN0025`/`MAWIEN0001`/`HERALD`/`MAGE` Map when Columns empty, and avoiding blindly wasting Map Paths on Turn 1 when invocations already exist)
- [X] T023 [US6] Implement `toggleDevRevealAiHand()` & `openDevAiHandModal()` in `apps/client/src/state/match-controller.ts`, render AI hand face-up when `snapshot.devRevealAiHand === true` in `apps/client/src/arena/arena-scene.ts`, and wire the discreet `Dev: AI Hand` button in `apps/client/src/ui/HudOverlay.tsx` + `DEV_AI_HAND` inspector dialog in `apps/client/src/ui/SelectionModals.tsx`

**Checkpoint**: AI recovers smoothly after Column wipes, `player-view.test.ts` remains 100% private, and testers can inspect AI's hand live in local Dev mode.

---

## Phase 9: User Story 7 - Full 62-Card Catalog, Stage 2 Effects & Version Corner Badge (Priority: P1)

**Goal**: Implement all remaining 25 Stage 2 cards + `Gladiator's Manica` Ark trigger across `@invokation/engine`, regenerate `cards.json` (`alphaImplemented: true` on all 62 cards), enable full 38-card decks `gladiators-heart` & `mages-wisdom` in `@invokation/client`, and render a tiny version + release date stamp (`v0.1.2-alpha · 2026-12-05`) in a corner.

### Tests for User Story 7

- [X] T027 [P] [US7] Add comprehensive unit tests covering all 25 remaining Stage 2 cards and `Gladiator's Manica` Ark trigger in `packages/engine/tests/stage2-cards.test.ts` and extend `packages/engine/tests/ai-simulation.test.ts` to verify 50 full-deck `gladiators-heart` vs `mages-wisdom` matches

### Implementation for User Story 7

- [X] T028 [US7] Extend `MatchState`, `Move`, `PendingTriggerPrompt`, and `EffectTargets` for Stage 2 prompts and Ark Aligners in `packages/engine/src/types.ts`
- [X] T029 [US7] Implement `discardCardByEffect` (`Merchant of the Rubicon`), `Gladiator's Manica` Ark trigger (`ownership.ts`), `combat.ts` (`Dweller of the Depths`, `Fiamma Rudis`, `Parma Shield`), and `columns.ts`/`phases.ts` Stage 2 counters (`Mage's Word`, `Energy in Motion`)
- [X] T030 [US7] Implement remaining 25 Stage 2 Hero, Power-up, and Aligner card effects across `packages/engine/src/cards/{heroes,powerups,aligners}.ts` and trigger/prompt dispatch inside `packages/engine/src/engine.ts`
- [X] T031 [US7] Update `packages/engine/scripts/build-cards.ts` to mark all 62 cards `alphaImplemented: true`, run `pnpm build:cards` to regenerate `cards.json`/`decks.json`, and add Stage 2 legal move generation to `packages/engine/src/ai/heuristic.ts`
- [X] T032 [P] [US7] Unlock `'gladiators-heart'` and `'mages-wisdom'` as default playable decks in `apps/client/src/ui/DeckMenu.tsx` and `apps/client/src/state/match-controller.ts`, and wire multi-select shuffle (`SELECT_MULTI_CARDS`), prompt resolution, and Ark Aligner actions in `apps/client/src/ui/SelectionModals.tsx`
- [X] T033 [P] [US7] Create `apps/client/src/config/version.ts` (`v0.1.2-alpha`, `2026-12-05`) and render a tiny discreet corner version/date badge in `apps/client/src/ui/App.tsx` + `apps/client/src/styles/app.css`

---

## Phase 10: Polish, Verification & Deployment

**Purpose**: Full verification across engine, client, Android bundle, documentation, CI/CD Pages, and APK Release.

- [X] T024 Run `pnpm -r typecheck`, `pnpm -r test` (all unit tests + seeded AI simulation + `player-view` security invariants), `pnpm --filter @invokation/client build`, and `pnpm sync:android`
- [X] T025 [P] Update `docs/memory/PROGRESS.md` and `docs/memory/ACTIVE_MEMORY.md` with `005-alpha-playtest-upgrades` & Stage 2 summary
- [X] T026 Commit, push to `origin/main`, verify GitHub Pages + Android APK CI workflows succeed, download updated `.apk`, and publish GitHub Release `v0.1.2-alpha`

---

## Dependencies & Execution Order

- **Setup (Phase 1)** + **Foundational (Phase 2)** -> **`US1`..`US7`** -> **Polish (Phase 10)**.
- `US1` (engine priority Map) and `US7` (`packages/engine` Stage 2 cards) share `engine.ts` & `heuristic.ts`; implement `US1` + `US7` cleanly together in `@invokation/engine` before finalizing client `US2`–`US7`.
- `US2` (`previewCardId` in `SELECT_CARD_POOL`) builds directly on `004`'s `SELECT_CARD_POOL`.
- `US6` (`heuristic.ts` AI recovery) can start alongside or right after `US1` Map priority updates (`T007`).
