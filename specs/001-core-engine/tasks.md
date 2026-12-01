---
description: "Actionable, dependency-ordered task list for Core Rules Engine & Card Data (001-core-engine)"
---

# Tasks: Core Rules Engine & Card Data (`001-core-engine`)

**Input**: Design documents from `/specs/001-core-engine/`
**Prerequisites**: `plan.md`, `spec.md`, `research.md`, `data-model.md`, `contracts/engine-api.ts`, `quickstart.md`

**Tests**: Vitest deterministic unit tests are REQUIRED per Constitution Principle IV (`FR-010`) and written first within each User Story phase.

**Organization**: Tasks are grouped by user story (`US1`–`US5`) from `spec.md` so each increment is independently testable.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies)
- **[Story]**: Maps task to User Story (`US1`..`US5`)
- Include exact file paths in every task description

---

## Phase 1: Setup (Monorepo & Package Infrastructure)

**Purpose**: Initialize the `pnpm` monorepo root and `@invokation/engine` pure TypeScript package without DOM dependencies.

- [X] T001 Create root monorepo workspace configuration in `package.json`, `pnpm-workspace.yaml`, and `tsconfig.base.json`
- [X] T002 Create `packages/engine/package.json` (`@invokation/engine`), `packages/engine/tsconfig.json` (`"lib": ["ES2022"]`, strictly no `"DOM"`), and `packages/engine/vitest.config.ts`
- [X] T003 [P] Install workspace devDependencies (`typescript`, `vitest`, `tsx`) via `pnpm.cmd install` and verify `pnpm.cmd --filter @invokation/engine typecheck` works

---

## Phase 2: Foundational (Core Types, PRNG, Collections & Card Catalog Pipeline)

**Purpose**: Blocking prerequisites shared across all engine stories.

**⚠️ CRITICAL**: No user story work can begin until this phase is complete.

- [X] T004 Implement public engine contracts and domain types (`MatchState`, `PlayerState`, `CardDefinition`, `CardInstance`, `InvocationColumn`, `DiceState`, `PowerAreaSlot`, `SequenceState`, `PriorityWindow`, `PlayerView`, `Move`, `ForceModifier` with `duration` scope per `data-model.md`) in `packages/engine/src/types.ts`
- [X] T005 [P] Implement seeded deterministic PRNG (`mulberry32`, `nextInt`, `rollD6`) in `packages/engine/src/core/rng.ts`
- [X] T006 [P] Implement pure `typedeck`-inspired collection utilities (`shuffleSeeded`, `drawTop`, `pushTop`, `removeById`, `moveCard`) in `packages/engine/src/core/collections.ts`
- [X] T007 Implement CSV-to-JSON card & deck generator script (`parseRawCsvs`, `Heerald` -> `HRA` normalization, `MAWIEN####` -> `MAWIIT####.png` artwork mapping, 38-card Alpha test deck builder adhering to `DeckRecipe.cards` `38..55` and `<=3` copy limit per `data-model.md`) in `packages/engine/scripts/build-cards.ts`
- [X] T008 Run `build:cards` to generate `packages/engine/src/data/cards.json` and `packages/engine/src/data/decks.json`, and implement `CardCatalog` / `validateDeckRecipe` helpers (`CardDefinition.code`, `CardDefinition.category`, `CardDefinition.alphaImplemented` per `data-model.md`) in `packages/engine/src/data/catalog.ts`

**Checkpoint**: Monorepo compiles with zero DOM libs, PRNG/collections are ready, and normalized `cards.json` / `decks.json` exist.

---

## Phase 3: User Story 1 - Turn Loop, Dice Limits, and Column Invocation to Level 8 (Priority: P1) 🎯 MVP

**Goal**: Complete Turn 0 + 5-phase turn state machine, Red/Blue dice limits (`<1`, `>6`, flip), explicit `PASS_PRIORITY` windows (bluff support), sequential Lv1→Lv8 column invocations, immediate Lv8 win, deck-out loss, simultaneous draw, and 11-card End of Turn hand limit.

**Independent Test**: Run `pnpm.cmd --filter @invokation/engine test tests/phases-and-dice.test.ts` with seeded turns proving Turn 0 setup, Red/Blue dice rules, phase transitions, Lv8 win, deck-out loss, and End of Turn discard limit.

### Tests for User Story 1

> **NOTE: Write these tests FIRST, ensure they FAIL before implementation.**

- [X] T009 [P] [US1] Write Vitest suite for Turn 0 setup, 5-phase transitions, explicit `PASS_PRIORITY` windows, 11-card hand limit, Red/Blue dice (`<1`, `>6`, flip), Lv8 immediate victory, deck-out loss, and simultaneous Draw in `packages/engine/tests/phases-and-dice.test.ts`

### Implementation for User Story 1

- [X] T010 [P] [US1] Implement dice state operations (`rollTurnDice`, `alignDie`, `flipDie`, `canSatisfyRedLimit`, `consumeInvocation`, enforcing `DiceState.redRemovedFromArea` and `DiceState.blueRemovedFromArea` per `data-model.md`) in `packages/engine/src/core/dice.ts`
- [X] T011 [P] [US1] Implement column invocation rules (`canInvokeIntoColumn`, `applyInvocation`, `checkLv8WinCondition`, enforcing `InvocationColumn.cards` and `InvocationColumn.lockedForInvocationsThisTurn` per `data-model.md`) in `packages/engine/src/core/columns.ts`
- [X] T012 [US1] Implement Turn 0 initialization, 5-phase turn state machine (`TURN_0`, `DICE`, `INVOCATION`, `BATTLE`, `RESPITE`, `END_OF_TURN`), explicit priority windows (`PriorityWindow.kind` / `PriorityWindow.holder` per `data-model.md`), and `DISCARD_CARDS` hand limit enforcement in `packages/engine/src/core/phases.ts`
- [X] T013 [US1] Wire `createMatch`, `applyMove`, and `getLegalMoves` for US1 moves (`ROLL_DICE`, `INVOKE_HERO`, `DISCARD_CARDS`, `ADVANCE_PHASE`, `PASS_PRIORITY`) in `packages/engine/src/engine.ts` and export from `packages/engine/src/index.ts`

**Checkpoint**: User Story 1 passes `phases-and-dice.test.ts` independently.

---

## Phase 4: User Story 2 - Combat, Alpha Heroes, Discontinuous Columns, and Ownership vs. Command (Priority: P1)

**Goal**: Implement Battle Phase Alpha Hero snapshot, attack declarations (including self-attacks), Force comparison & fall-in-battle resolution, `WHILE_ALPHA` / `UNTIL_END_OF_TURN` / `PERMANENT_IN_ARENA` Force modifiers, out-of-Sequence Discontinuous Column repair, and immutable `ownerId` vs. mutable `commanderId` zone returns.

**Independent Test**: Run `pnpm.cmd --filter @invokation/engine test tests/columns-and-combat.test.ts tests/ownership-and-map.test.ts` (combat + ownership parts) verifying Alpha-start-of-battle rules, Force comparison, Discontinuous Column repair, and owner Ark returns.

### Tests for User Story 2

- [X] T014 [P] [US2] Write Vitest suite for Battle Phase Alpha snapshot, equal/unequal Force combat, self-attack, newly revealed Alpha attack restriction, `WHILE_ALPHA` modifier expiration, and Discontinuous Column repair in `packages/engine/tests/columns-and-combat.test.ts`
- [X] T015 [P] [US2] Write Vitest suite for `CardInstance.ownerId` vs `CardInstance.commanderId` zone return routing (Ark, Hand, Deck) in `packages/engine/tests/ownership-and-map.test.ts`

### Implementation for User Story 2

- [X] T016 [P] [US2] Implement `ownerId` vs. `commanderId` zone routing (`sendToOwnerArk`, `returnToOwnerHand`, `shuffleToOwnerDeck`, `changeCommander`, enforcing `CardInstance.ownerId` and `CardInstance.commanderId` per `data-model.md`) in `packages/engine/src/core/ownership.ts`
- [X] T017 [P] [US2] Implement `isDiscontinuous`, `getMissingLevels`, `repairDiscontinuousColumn`, and `getEffectiveForce` (filtering `ForceModifier.duration === 'WHILE_ALPHA'` when not top of column) in `packages/engine/src/core/columns.ts`
- [X] T018 [US2] Implement Battle Phase Alpha snapshot (`CardInstance.wasAlphaAtBattleStart`), `declareAttack` (`PRE_ATTACK` priority gate), `resolvePendingAttack`, `POST_FALL` trigger window, and `cannotFallInBattleRemaining` handling in `packages/engine/src/core/combat.ts`
- [X] T019 [US2] Integrate `DECLARE_ATTACK` and `REPAIR_COLUMN` moves, legal-move generation, and Alpha-change cleanup (detaching `attachedPowerUpIds` when an Alpha leaves column top) into `packages/engine/src/engine.ts`

**Checkpoint**: User Stories 1 & 2 pass all phase, dice, column, combat, and ownership tests.

---

## Phase 5: User Story 3 - Activation Sequences (LIFO), Power Area, Aligners, and Hero's Map (Priority: P1)

**Goal**: Implement LIFO Activation Sequences with alternating priority, Non-permanent-only Sequence responses, shared 2-slot Power Area stacking/covering/replacement rules, pre-roll opponent Aligner windows, resolution-time costs (Rulebook 13.4.1), negated Skill zone behavior (Hand→Ark, Arena stays, Ark stays), and unrespondable Hero's Map Special Sequences.

**Independent Test**: Run `pnpm.cmd --filter @invokation/engine test tests/sequences-and-power-area.test.ts tests/ownership-and-map.test.ts` verifying LIFO negation, Permanent Power-up covering/replacement, pre-roll Aligners, and Hero's Map Paths.

### Tests for User Story 3

- [X] T020 [P] [US3] Write Vitest suite for LIFO Activation Sequences, alternating priority, Non-permanent-only responses, Power Area Permanent covering/replacement, pre-roll Aligners, and negated Hand/Arena/Ark Skill disposition in `packages/engine/tests/sequences-and-power-area.test.ts`
- [X] T021 [US3] Extend `packages/engine/tests/ownership-and-map.test.ts` with Hero's Map tests (4 Paths once-per-match, 1/turn vs 2/turn when 3 columns empty, unrespondable Special Sequence, Invocation/Respite restriction)

### Implementation for User Story 3

- [X] T022 [P] [US3] Implement Hero's Map rules (`canActivateMapPath`, `resolveMapPath`, tracking `PlayerState.mapUsedPaths` and `PlayerState.mapPathsUsedThisTurn` per `data-model.md`) in `packages/engine/src/core/map.ts`
- [X] T023 [US3] Implement LIFO Activation Sequences (`startSequence`, `respondToSequence`, `passSequencePriority`, `resolveSequenceLIFO`) and shared 2-slot Power Area rules (`PowerAreaSlot.stack` covering/replacement, resolution-time Ark transfer per `data-model.md`) in `packages/engine/src/core/sequences.ts`
- [X] T024 [US3] Implement total vs. partial turn restrictions (`PlayerState.hasInvokedThisTurn`, `PlayerState.hasAttackedThisTurn`, `PlayerState.cannotInvokeRestOfTurn`, `PlayerState.cannotAttackRestOfTurn` per `data-model.md`) and wire `ACTIVATE_HERO_SKILL`, `ACTIVATE_POWER_AREA_CARD`, and `ACTIVATE_MAP_PATH` in `packages/engine/src/engine.ts`

**Checkpoint**: Full Rulebook sequence/priority/map engine mechanics verified in Vitest.

---

## Phase 6: User Story 4 - Representative Alpha Card Subset & Data Pipeline (Priority: P2)

**Goal**: Implement the effect registry and all ~25 representative Alpha cards across Gladiator's Heart and Mage's Wisdom (covering Vanilla Lv1–Lv8, Hand/Arena/Trigger Skills, Ownership-changing `Herald of Peace`, `WHILE_ALPHA` `Herald of Ego`, Permanent & Non-permanent Power-ups, Negation, and Aligners) with resolution-time costs.

**Independent Test**: Run `pnpm.cmd --filter @invokation/engine test tests/alpha-cards.test.ts` verifying catalog integrity against CSVs and every implemented Alpha card's activation, targeting, resolution-time cost, and edge cases.

### Tests for User Story 4

- [X] T025 [P] [US4] Write Vitest suite validating CSV-derived `cards.json` / 38-card Alpha `decks.json` and testing every implemented Alpha Hero Skill, Power-up, and Aligner in `packages/engine/tests/alpha-cards.test.ts`

### Implementation for User Story 4

- [X] T026 [P] [US4] Create effect handler registry interface and target enumeration helpers in `packages/engine/src/cards/registry.ts`
- [X] T027 [P] [US4] Implement Alpha Hero skill handlers (`GLHEIT0010`, `GLHEIT0007`, `GLHEIT0030`, `GLHEIT0029`, `GLHEIT0022`, `GLHEIT0027`, `GLHEIT0001`, `GLHEIT0026`, `GLHEIT0024`, `MAWIEN0001`, `MAWIEN0021`, `MAWIEN0022`, `MAWIEN0023`) with resolution-time Ark/discard costs and `WHILE_ALPHA` modifiers in `packages/engine/src/cards/heroes.ts`
- [X] T028 [P] [US4] Implement Alpha Power-up handlers (`GLHEIT0002`, `GLHEIT0034`, `GLHEIT0020`, `MAWIEN0030`, `MAWIEN0025`, `MAWIEN0029`, `MAWIEN0020`) in `packages/engine/src/cards/powerups.ts`
- [X] T029 [P] [US4] Implement Alpha Aligner handlers (`MAWIEN0031`, `MAWIIT0036`, `MAWIEN0032`, `GLHEIT0018`) in `packages/engine/src/cards/aligners.ts`
- [X] T030 [US4] Register all Alpha handlers in `packages/engine/src/cards/registry.ts` and connect legal target generation and Sequence resolution in `packages/engine/src/engine.ts`

**Checkpoint**: Both 38-card Alpha decks (`gladiators-heart-alpha`, `mages-wisdom-alpha`) are 100% playable with real card effects.

---

## Phase 7: User Story 5 - Hidden-Information Projection & Heuristic AI Opponent (Priority: P2)

**Goal**: Implement `getPlayerView(state, playerId)` with zero leakage of opponent hand identities or deck order, and a view-only basic heuristic AI capable of completing full matches without illegal moves or infinite loops.

**Independent Test**: Run `pnpm.cmd --filter @invokation/engine test tests/player-view.test.ts tests/ai-simulation.test.ts` verifying hidden-state sanitization and 50 consecutive seeded AI-vs-AI matches completing cleanly.

### Tests for User Story 5

- [X] T031 [P] [US5] Write Vitest suite verifying `PlayerView` masks opponent hand IDs and deck order (`PlayerView.opponent.deckCount`, `PlayerView.opponent.handCount`, `PlayerView.visibleCards` per `data-model.md`) in `packages/engine/tests/player-view.test.ts`
- [X] T032 [P] [US5] Write Vitest stress suite running 50 seeded AI-vs-AI full matches from Turn 0 to valid `Win`/`Draw` outcome with zero illegal moves or turn loops in `packages/engine/tests/ai-simulation.test.ts`

### Implementation for User Story 5

- [X] T033 [US5] Implement `getPlayerView(state, playerId)` sanitization (`visibleCards` scoped to viewer hand, viewer deck only when searching, public Arena/Arks/Power Area) in `packages/engine/src/core/player-view.ts`
- [X] T034 [US5] Implement `chooseAIMove(view, seed)` heuristic scoring over view-derived legal moves (rolling dice, aligning when Lv1-blocked, invoking highest column progress/Lv8 win, Map fallback, advantageous Force combat, Veto/negate defense, explicit `PASS_PRIORITY`) in `packages/engine/src/ai/heuristic.ts`
- [X] T035 [US5] Export `getPlayerView`, `chooseAIMove`, `getLegalMovesForView`, and Alpha deck helpers from `packages/engine/src/index.ts`

**Checkpoint**: Engine is fully sanitized for future PvP and playable end-to-end against AI.

---

## Phase 8: Polish & Cross-Cutting Concerns

**Purpose**: Final validation of Constitution compliance, quickstart commands, and documentation alignment.

- [X] T036 [P] Verify zero DOM/browser API usage via `pnpm.cmd --filter @invokation/engine typecheck` and inspect `packages/engine/src` imports
- [X] T037 Run full `quickstart.md` validation (`build:cards`, `test`, `typecheck`) and confirm 100% pass rate with zero skipped assertions
- [X] T038 [P] Update `docs/memory/PROGRESS.md` and `docs/memory/ACTIVE_MEMORY.md` to reflect `001-core-engine` completion and readiness for `002-arena-ui`

---

## Dependencies & Execution Order

### Phase Dependencies

- **Phase 1 (Setup)**: No dependencies — start immediately.
- **Phase 2 (Foundational)**: Depends on Phase 1 — BLOCKS all User Stories.
- **Phase 3 (US1 - P1)**: Depends on Phase 2 — MVP core loop.
- **Phase 4 (US2 - P1)**: Depends on US1 (`engine.ts`, `columns.ts`, `phases.ts`).
- **Phase 5 (US3 - P1)**: Depends on US1 & US2 (uses `ownership.ts`, priority windows, `phases.ts`).
- **Phase 6 (US4 - P2)**: Depends on US1, US2, US3 (registers concrete effects onto the Sequence/Combat/Dice hooks).
- **Phase 7 (US5 - P2)**: Depends on US1–US4 (AI and `PlayerView` exercise all move types and Alpha cards).
- **Phase 8 (Polish)**: Depends on all phases complete.

### Parallel Opportunities

- Within **Phase 2**: `T005` (PRNG) and `T006` (Collections) can run in parallel after `T004`.
- Within **Phase 3**: `T009` (tests), `T010` (`dice.ts`), and `T011` (`columns.ts`) can run in parallel.
- Within **Phase 4**: `T014`, `T015` (tests) and `T016` (`ownership.ts`), `T017` (`columns.ts`) can run in parallel.
- Within **Phase 6**: `T026`, `T027` (`heroes.ts`), `T028` (`powerups.ts`), and `T029` (`aligners.ts`) can run in parallel.
- Within **Phase 7**: `T031` (`player-view.test.ts`) and `T032` (`ai-simulation.test.ts`) can run in parallel.

---

## Implementation Strategy

### MVP First (US1)
1. Complete Phase 1 + Phase 2 (`pnpm` workspace + `cards.json` pipeline).
2. Complete Phase 3 (US1) and validate `phases-and-dice.test.ts`.
3. Incrementally add US2 (Combat/Ownership) → US3 (Sequences/Power Area/Map) → US4 (Alpha Card Subset) → US5 (PlayerView + AI).
4. Run full Vitest suite and 50-match AI simulation (`quickstart.md`) before starting spec `002-arena-ui`.
