---
description: "Actionable, dependency-ordered task list for 2.5D Arena UI & 1v1 vs. AI Gameplay (002-arena-ui)"
---

# Tasks: 2.5D Arena UI & 1v1 vs. AI Gameplay (`002-arena-ui`)

**Input**: Design documents from `/specs/002-arena-ui/`
**Prerequisites**: `plan.md`, `spec.md`, `research.md`, `data-model.md`, `contracts/client-controller.ts`, `quickstart.md`

**Tests**: Vitest unit tests verify `ClientMatchController`, 2.5D projection math, and English `i18n` completeness alongside live Chrome DevTools mobile-landscape validation.

**Organization**: Tasks are grouped by user story (`US1`–`US5`) from `spec.md`.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies)
- **[Story]**: Maps task to User Story (`US1`..`US5`)

---

## Phase 1: Setup (`apps/client` Package & Build Pipeline)

**Purpose**: Initialize `@invokation/client` with Vite, PixiJS v8, Preact, TypeScript, and root `assets/` serving/bundling.

- [X] T001 Create `apps/client/package.json` (`@invokation/client`, `@invokation/engine: workspace:*`, `pixi.js`, `preact`, `@preact/preset-vite`, `vite`), `apps/client/tsconfig.json`, and `apps/client/vitest.config.ts`
- [X] T002 Configure `apps/client/vite.config.ts` with Preact preset and a static/build asset plugin mapping repo-root `assets/` (`Gladiator_s Heart Deck` & `Mage_s Wisdom Deck`) to `/assets/cards/`
- [X] T003 Create `apps/client/index.html` with mobile-landscape viewport meta tags (`viewport-fit=cover`), `#pixi-screen` canvas, and `#ui-root` Preact mount
- [X] T004 Install workspace dependencies via `pnpm.cmd install` and verify `pnpm.cmd --filter @invokation/client typecheck`

---

## Phase 2: Foundational (i18n, 2.5D Projection, Asset Loader & Client Controller)

**Purpose**: Core client modules blocking all UI stories.

**⚠️ CRITICAL**: No user story work can begin until this phase is complete.

- [X] T005 [P] Create typed English localization dictionary (`LocaleMessages`) covering menus, phases, priority prompts, Hero's Map paths, and log templates in `apps/client/src/i18n/en.ts`
- [X] T006 [P] Implement 2.5D top-down tilted perspective projection math (`project25D`, `ArenaZoneLayout` for 3 columns/player, 2 Power Area slots, dice, decks, arks, Hero's Map, and hand tray per `data-model.md`) in `apps/client/src/arena/projection.ts`
- [X] T007 [P] Implement card artwork URL resolver and PixiJS v8 `Texture` cache with clean vector fallback (`Card Reverse.png` + deck covers + card art) in `apps/client/src/arena/assets.ts`
- [X] T008 Implement `ClientMatchController` (`ClientSnapshot`, `InteractionSelectionState` FSM, `PlayerView` consumption, and cancellable AI step pacing per `contracts/client-controller.ts`) in `apps/client/src/state/match-controller.ts`
- [X] T009 [P] Write Vitest suites for `ClientMatchController`, 2.5D projection bounds, and `i18n` dictionary in `apps/client/tests/match-controller.test.ts` and `apps/client/tests/projection-and-i18n.test.ts`

**Checkpoint**: Foundation passes Vitest and typecheck cleanly.

---

## Phase 3: User Story 1 - Match Setup & 2.5D Arena Visualization (Priority: P1) 🎯 MVP

**Goal**: Main Deck Selection menu and live PixiJS v8 2.5D tilted Arena rendering all rulebook zones, stacked Hero columns with Force badges, opponent card backs, and dice/deck counters.

**Independent Test**: Start Vite dev server, select either Alpha deck in `DeckMenu`, and verify all Arena zones render cleanly in 2.5D perspective with zero overlapping hitboxes.

### Implementation for User Story 1

- [X] T010 [P] [US1] Implement reusable PixiJS v8 `CardSprite` component (2.5D card frame, clean PNG art or `Card Reverse.png`, Lv badge, effective Force badge, highlight ring, tap handler) in `apps/client/src/arena/card-sprite.ts`
- [X] T011 [US1] Implement `ArenaScene` in `apps/client/src/arena/arena-scene.ts` rendering 2.5D Arena mat, 6 Invocation Columns (stacked Heroes with depth offset), 2 shared Power Area slots, Dice Area (handling `<1` removed & `>6` numeric badge), Decks, Arks, Hero's Map 4 quadrants, and Player/Opponent Hands
- [X] T012 [P] [US1] Implement Preact `DeckMenu` screen with `Gladiator's Heart (Alpha)` / `Mage's Wisdom (Alpha)` deck covers and Start Match action in `apps/client/src/ui/DeckMenu.tsx`
- [X] T013 [US1] Wire `App.tsx` and `main.tsx` bootstrapping PixiJS v8 `Application` (`#pixi-screen`) and mounting Preact (`#ui-root`) subscribed to `ClientMatchController` in `apps/client/src/ui/App.tsx` and `apps/client/src/main.tsx`

**Checkpoint**: User Story 1 boots into Deck Menu and renders a live 2.5D match Arena.

---

## Phase 4: User Story 2 - Complete 1v1 Turn Flow Against Heuristic AI (Priority: P1)

**Goal**: Complete interactive 1v1 loop from Turn 1 to Victory/Defeat/Draw against the heuristic AI, including legal action highlights, multi-step target/column/slot/die/discard prompts, AI turn pacing, match log, and Rematch flow.

**Independent Test**: Play a full match from Turn 1 through Dice, Invocation, Battle, Respite, End of Turn, and Match Result screen in Chrome DevTools Mobile.

### Implementation for User Story 2

- [X] T014 [US2] Implement interactive pointer handlers in `apps/client/src/arena/arena-scene.ts` for tapping Hand cards, Columns (Invoke/Repair highlights), Power Area slots, Alpha Heroes (Attack targets), and Hero's Map quadrants
- [X] T015 [P] [US2] Implement contextual Preact selection prompts (`CHOOSE_CARD_ACTION`, `SELECT_EFFECT_TARGET`, `DISCARD_TO_LIMIT` blocking modal for `>11` cards) in `apps/client/src/ui/SelectionModals.tsx`
- [X] T016 [P] [US2] Implement `MatchResultModal` (Win / Loss / Draw banner, `winReason`, Rematch, and Return to Menu) in `apps/client/src/ui/MatchResultModal.tsx`
- [X] T017 [US2] Wire `HudOverlay` action controls (Roll Dice, Advance Phase, Match Log drawer, AI Thinking status) in `apps/client/src/ui/HudOverlay.tsx` and verify `ClientMatchController` handles all Alpha target flows in `apps/client/src/state/match-controller.ts`

**Checkpoint**: Full 1v1 match playable from start to finish against AI.

---

## Phase 5: User Story 3 - Priority Windows, LIFO Sequence Stack & Bluff Toggle (Priority: P1)

**Goal**: Clear priority-holder banner, live LIFO Sequence Stack viewer, Pass Priority button, and live Bluff Mode ON/OFF toggle (`SET_BLUFF_MODE`).

**Independent Test**: Toggle Bluff Mode ON vs. OFF mid-match and observe explicit Pass Priority prompts vs. accelerated empty-window auto-pass; trigger a Sequence and verify LIFO stack order display.

### Implementation for User Story 3

- [X] T018 [US3] Add Priority Banner (`PRE_ROLL`, `POST_ACTION`, `PHASE_TRANSITION`, `PRE_ATTACK`, `POST_FALL`), explicit **Pass Priority** button, **Bluff: ON / OFF** toggle pill, and live **LIFO Sequence Stack** panel to `apps/client/src/ui/HudOverlay.tsx`
- [X] T019 [US3] Extend `apps/client/tests/match-controller.test.ts` to verify Bluff Mode toggling (`SET_BLUFF_MODE`), priority pass flow, and Sequence stack display state

**Checkpoint**: Priority, Bluff toggle, and LIFO Sequence visibility fully functional.

---

## Phase 6: User Story 4 - Card Inspector, Ark & Column Stack Viewers (Priority: P2)

**Goal**: Tap any visible card to inspect full artwork, English stats, Force modifiers, and complete card text; tap Arks or Columns to browse stacked cards in exact rulebook order.

**Independent Test**: Tap cards in Hand, Columns, Power Area, and Arks to verify legible English text and non-blocking dismissal.

### Implementation for User Story 4

- [X] T020 [P] [US4] Implement `CardInspector` overlay panel displaying full PNG artwork (with vector fallback), name, category, level, base vs. effective Force, type, civilization, and complete English card text in `apps/client/src/ui/CardInspector.tsx`
- [X] T021 [US4] Add Ark & Column Stack browser modal to `apps/client/src/ui/SelectionModals.tsx` and wire Ark/Column long-press or inspect button triggers in `apps/client/src/arena/arena-scene.ts`

**Checkpoint**: Players can inspect every visible card and public pile cleanly.

---

## Phase 7: User Story 5 - Mobile Landscape-First Layout & Chromium Readiness (Priority: P2)

**Goal**: Responsive mobile-landscape styling (`100dvh`, safe-area insets, >=40px tap targets, zero horizontal overflow) and portrait rotation notice.

**Independent Test**: Launch `pnpm.cmd --filter @invokation/client dev` and test in Chrome DevTools Device Toolbar (`844x390` Landscape and Portrait).

### Implementation for User Story 5

- [X] T022 [US5] Implement mobile-landscape-first stylesheet (`100dvh`, `touch-action: none` on canvas, `env(safe-area-inset-*)`, responsive HUD grid, readable modals) in `apps/client/src/styles/app.css`
- [X] T023 [US5] Add Portrait Orientation notice overlay (with dismissible debug fallback) in `apps/client/src/ui/App.tsx`

---

## Phase 8: Polish & Cross-Cutting Validation

**Purpose**: Final build, typecheck, Vitest verification, and live Chrome DevTools inspection.

- [X] T024 Run `pnpm.cmd --filter @invokation/client typecheck`, `pnpm.cmd --filter @invokation/client test`, and `pnpm.cmd --filter @invokation/client build`
- [X] T025 [P] Verify running app in Chrome DevTools Mobile Landscape mode and update `docs/memory/PROGRESS.md` & `docs/memory/ACTIVE_MEMORY.md`

---

## Dependencies & Execution Order

- **Phase 1 (Setup)** → **Phase 2 (Foundational)** → **Phase 3 (US1 MVP)** → **Phase 4 (US2)** + **Phase 5 (US3)** → **Phase 6 (US4)** + **Phase 7 (US5)** → **Phase 8 (Polish)**.
- Within Phase 2: `T005` (`en.ts`), `T006` (`projection.ts`), `T007` (`assets.ts`) run in parallel before `T008` (`match-controller.ts`).
