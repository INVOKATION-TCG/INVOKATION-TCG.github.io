# Implementation Plan: Alpha Rules Fidelity & Search Selection Fixes

**Branch**: `004-alpha-rules-ux-fixes` | **Date**: 2026-12-02 | **Spec**: [spec.md](file:///d:/Games/INVOKATION-TCG.github.io/specs/004-alpha-rules-ux-fixes/spec.md)

**Input**: Feature specification from `/specs/004-alpha-rules-ux-fixes/spec.md`

## Summary

Resolve all three rules-fidelity and selection UX issues detected by Juan Manuel Rios in the PC Alpha prototype (`docs/raw/Alpha PC version issues.docx`):
1. **Issue 1 — Full Visual Deck & Ark Search Selection (`Rulebook 10.1.2: ADD`)**: Expose `searchableDeckCards` safely on `PlayerView` (sorted by `instanceId`, preserving draw-order secrecy and zero opponent leaks), remove artificial enumeration caps/early breaks across `Apprentice Mage` (`MAWIEN0001`), `Merchant of Corinth` (`MAWIEN0025`), `Gladiator Makarunga` (`GLHEIT0027`), Ark-invoking Heralds (`GLHEIT0022`, `MAWIEN0021`, `MAWIEN0022`), and `The Hero's Map` (`MAWIEN0035`), and replace plain text option lists in `SelectionModals.tsx` with a responsive visual card-pool `<dialog>` selector (`CardFace`/art tiles) supporting clean 2-step secondary parameter picking.
2. **Issue 2 — Aligners Across All Non-End-of-Turn Phases (`Rulebook 2.3 & 3.3 Table 1`)**: Enable all `'ALIGNER'` cards inside `packages/engine/src/engine.ts` (`getLegalMoves`) and `packages/engine/src/ai/heuristic.ts` (`getLegalMovesForView`) during `DICE` (post-roll, plus `PRE_ROLL`), `INVOCATION`, `BATTLE`, and `RESPITE` while blocking `END_OF_TURN` and mid-Sequence responses, and enumerate full discard + ±3 die-direction targets on `Trident of Alignment` (`MAWIEN0032`).
3. **Issue 3 — Complete 4-Path Hero's Map (`q1`–`q4`, `Rulebook 2.4 & 13.5.1`)**: Enumerate all four Map Paths (`WARRIOR` `q1`, `MERCHANT` `q2`, `HERALD` `q3`, `MAGE` `q4`) dynamically based on Deck/Ark contents and empty-column 2-Path turn limits, wire visual quadrant interaction and visual target selection in `ArenaScene` + `ClientMatchController`, and ensure unrespondable Special Sequence resolution.

## Technical Context

**Language/Version**: TypeScript `5.8+` (`@invokation/engine` with `"lib": ["ES2022"], "types": []` + `@invokation/client` with Vite `6`, PixiJS `8`, Preact `10`)
**Primary Dependencies**: `@invokation/engine` (zero external runtime deps), `pixi.js`, `preact`, `@pixi/sound`, `vitest`
**Storage**: Pure in-memory JSON-serializable `MatchState` / `PlayerView` (zero persistence changes)
**Testing**: Vitest unit/simulation tests in `packages/engine/tests/` (`20` existing + new rules suites) and `apps/client/tests/` (`11` existing + new selection/controller suites), plus `pnpm -r typecheck` and manual PC Chrome DevTools playtesting
**Target Platform**: Web (`https://invokation-tcg.github.io/`) and Capacitor Android WebView (`apps/client/android`)
**Project Type**: TypeScript `pnpm` monorepo (`packages/engine` + `apps/client`)
**Performance Goals**: Instant legal-move enumeration (<5ms per move even when all ~30 Deck cards match) and smooth 60fps responsive modal opening on PC & landscape Android
**Constraints**: Must uphold Engine Purity (no DOM/Pixi in `packages/engine`), Hidden-Information Sanitization (`PlayerView` must never leak opponent Deck/Hand or unsearched raw draw order), and `modern-web-guidance` for accessible `<dialog>` UI
**Scale/Scope**: Alpha 37-card playable subset (`Gladiator's Heart` + `Mage's Wisdom`) and 4 Hero's Map quadrants (`q1`–`q4`)

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

- **Principle I (Pure & Deterministic Engine — NON-NEGOTIABLE)**: PASS — All search filtering, Aligner phase rules, and Map Path limits stay pure inside `packages/engine/`. `searchableDeckCards` stores `CardInstance` records keyed deterministically by sorted `instanceId` without revealing array draw index.
- **Principle II (Monorepo & Strict Separation of Concerns)**: PASS — `apps/client` never duplicates legality checks; it renders visual card tiles strictly from `humanView.searchableDeckCards` / `humanView.visibleCards` and `humanLegalMoves`.
- **Principle III (Data-Driven Cards & English Core Localization)**: PASS — All visual labels, stats, and card texts in `SelectionModals.tsx` derive dynamically from `getCardDefinition()` and `apps/client/src/i18n/en.ts`.
- **Principle IV (Rulebook Fidelity & Test-First Validation — NON-NEGOTIABLE)**: PASS — Directly implements Rulebook Sections `2.3`, `2.4`, `3.3 Table 1`, `10.1.2 (ADD)`, and `13.5.1`, with TDD Vitest suites written before fixes.
- **Principle V (Web-First Mobile Parity & Ethical Progression)**: PASS — Verified in Vite PC browser + automated tests first, followed by `pnpm sync:android` parity sync.

*Post-Design Re-Check*: Confirmed zero constitution violations. `getPlayerView` continues to omit `opponent.deck`, `opponent.hand`, and opponent card definitions (`player-view.test.ts` invariants preserved).

## Project Structure

### Documentation (this feature)

```text
specs/004-alpha-rules-ux-fixes/
├── plan.md                             # This implementation plan
├── research.md                         # Phase 0 root-cause analysis & design decisions
├── data-model.md                       # Phase 1 entity updates & state transitions
├── quickstart.md                       # End-to-end validation & manual PC playtest guide
├── contracts/
│   └── deck-search-and-map.ts          # TypeScript contracts shared across engine/client planning
└── tasks.md                            # Phase 2 executable task breakdown (/speckit-tasks)
```

### Source Code (repository root)

```text
packages/engine/
├── src/
│   ├── types.ts                        # Add PlayerView.searchableDeckCards
│   ├── engine.ts                       # Fix getLegalMoves for ALIGNERs, MAP paths, slot selection
│   ├── core/
│   │   ├── player-view.ts              # Populate searchableDeckCards sorted by instanceId
│   │   └── map.ts                      # Support explicit 4-path metadata/eligibility checks
│   ├── cards/
│   │   ├── aligners.ts                 # All 4 phases except END_OF_TURN + full Trident discard/dir targets
│   │   ├── heroes.ts                   # Full deck/ark target + column enumeration (Apprentice Mage, Makarunga, Heralds)
│   │   └── powerups.ts                 # Remove slice(0, 3) cap on Merchant of Corinth
│   └── ai/
│       └── heuristic.ts                # Sync getLegalMovesForView with Aligner phases, Trident & 4 Map paths
└── tests/
    ├── player-view.test.ts             # Verify searchableDeckCards excludes opponent & draw order
    ├── deck-search-and-map.test.ts     # TDD tests for US1 & US3 (all 4 Map paths, search pools >3)
    └── aligners-phases.test.ts         # TDD tests for US2 (Dice/Invocation/Battle/Respite vs End of Turn)

apps/client/
├── src/
│   ├── i18n/en.ts                      # Prompt strings for card pool search, discard choice, Map q1-q4
│   ├── state/
│   │   ├── types.ts                    # Two-step SELECT_CARD_TARGET / SELECT_EFFECT_OPTION states
│   │   └── match-controller.ts         # Visual card pool grouping, 2-step sub-choice routing, Map & Aligner flows
│   ├── arena/
│   │   └── arena-scene.ts              # Clear q1-q4 Hero's Map quadrant cues & interactive feedback
│   ├── ui/
│   │   └── SelectionModals.tsx         # Visual CardFace / art tile grid picker + step-back support
│   └── styles/app.css                  # Responsive scrollable card-picker grid styling for <dialog>
└── tests/
    └── match-controller.test.ts        # Client flow tests for full-pool search, Trident & 4 Map paths
```

**Structure Decision**: Keep all rules and target legality inside `packages/engine/` (`getLegalMoves`, `getPlayerView`, card handlers, `heuristic.ts`) and upgrade `apps/client/` purely as a presentation/selection layer so deterministic replay, AI parity, Web deploy, and Android packaging stay synchronized.

## Complexity Tracking

No constitution violations; no exemptions required.
