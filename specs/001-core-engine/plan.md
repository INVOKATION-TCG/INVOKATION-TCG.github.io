# Implementation Plan: Core Rules Engine & Card Data

**Branch**: `001-core-engine` | **Date**: 2026-12-01 | **Spec**: [spec.md](file:///d:/Games/INVOKATION-TCG.github.io/specs/001-core-engine/spec.md)

**Input**: Feature specification from `/specs/001-core-engine/spec.md`

## Summary

Build `@invokation/engine` inside a `pnpm` monorepo as a zero-dependency, deterministic TypeScript TCG rules engine implementing the official INVOKATION™ TCG Rulebook (Part I & II). The engine adopts `boardgame.io`'s state/move/phase/playerView separation and `typedeck`-inspired collection primitives, includes a CSV-to-JSON card catalog pipeline from `data/raw/`, implements a representative Alpha subset (~25 real cards across Gladiator's Heart and Mage's Wisdom + Hero's Map), exposes a sanitized `PlayerView` + legal-move generator, provides a basic heuristic AI, and is verified end-to-end with Vitest.

## Technical Context

**Language/Version**: TypeScript 5.8+ (ES2022, strict mode, zero DOM lib in engine) on Node.js v24.19.0
**Primary Dependencies**: None at runtime in `@invokation/engine` (zero external runtime dependencies)
**Storage**: Static JSON catalogs (`cards.json`, `decks.json`) generated from `data/raw/*.csv`; match state `G` is pure serializable JSON
**Testing**: Vitest (deterministic unit tests, card lifecycle tests, `playerView` leakage tests, 50-match AI-vs-AI stress simulation)
**Target Platform**: Platform-agnostic ES module (Node.js v24+, Vite browser runtime, Android Chromium WebView via `apps/client` in `002`/`003`)
**Project Type**: Monorepo library package (`packages/engine`)
**Performance Goals**: Single move validation/application < 1ms; 50 full AI-vs-AI matches complete in < 3s in Vitest
**Constraints**: Zero DOM/Pixi/network imports (`tsconfig` excludes `DOM`); 100% deterministic given `seed`; strict Ownership vs. Command tracking
**Scale/Scope**: ~68 CSV rows normalized to `cards.json`; ~25 representative playable cards + Hero's Map in Alpha Stage 1; full 2-deck set deferred to Stage 2

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

- **Principle I (Pure & Deterministic Engine)**: PASS — `packages/engine` compiles with `"lib": ["ES2022"]` (no `DOM`), uses serialized `mulberry32` PRNG state inside `G`, and implements `getPlayerView(G, playerId)`.
- **Principle II (Monorepo & Strict Separation of Concerns)**: PASS — Initializes `pnpm-workspace.yaml` with `packages/*` and `apps/*`; engine exposes pure functions (`createMatch`, `applyMove`, `getLegalMoves`, `getPlayerView`, `chooseAIMove`).
- **Principle III (Data-Driven Cards & English Core Localization)**: PASS — CSV parser builds `cards.json` in `en`, maps clean PNG filenames from `assets/`, and keeps card metadata separate from effect handlers.
- **Principle IV (Rulebook Fidelity & Test-First Validation)**: PASS — All 5 phases, dice `<1`/`>6`/flip, Discontinuous Columns, LIFO Sequences, Power Area replacement, Hero's Map, Ownership vs. Command, and Vitest suite are explicitly planned.
- **Principle V (Web-First Mobile Parity & Ethical Progression)**: PASS — Engine provides clean contracts ready for `002-arena-ui` (Vite + Chrome DevTools Mobile) and `003-capacitor-android`.

*Post-Design Re-Check*: Confirmed zero violations; `contracts/engine-api.ts` and `data-model.md` maintain strict JSON serializability and zero UI coupling.

## Project Structure

### Documentation (this feature)

```text
specs/001-core-engine/
├── plan.md              # This file (/speckit-plan output)
├── research.md          # Phase 0 output (/speckit-plan output)
├── data-model.md        # Phase 1 output (/speckit-plan output)
├── quickstart.md        # Phase 1 output (/speckit-plan output)
├── contracts/
│   └── engine-api.ts    # Public TypeScript contracts for @invokation/engine
└── tasks.md             # Phase 2 output (/speckit-tasks command)
```

### Source Code (repository root)

```text
package.json
pnpm-workspace.yaml
tsconfig.base.json

packages/
└── engine/
    ├── package.json
    ├── tsconfig.json                # Strict TS, lib: ["ES2022"] (no DOM)
    ├── vitest.config.ts
    ├── scripts/
    │   └── build-cards.ts           # Parses data/raw/*.csv -> src/data/cards.json & decks.json
    ├── src/
    │   ├── index.ts                 # Public exports implementing InvokationEngine
    │   ├── types.ts                 # Re-exports / implements contracts/engine-api.ts
    │   ├── data/
    │   │   ├── cards.json           # Generated English card catalog
    │   │   ├── decks.json           # Prebuilt Alpha decks (38 cards each)
    │   │   └── catalog.ts           # Card lookup & deck validation helpers
    │   ├── core/
    │   │   ├── rng.ts               # Seeded mulberry32 PRNG
    │   │   ├── collections.ts       # typedeck-inspired pure Deck/Hand/Ark/Column helpers
    │   │   ├── phases.ts            # Turn 0 + 5-phase state machine & transition rules
    │   │   ├── dice.ts              # Red/Blue dice, <1, >6, flipping, invocation limits
    │   │   ├── columns.ts           # Lv1->Lv8 validation, discontinuity detection/repair
    │   │   ├── combat.ts            # Alpha snapshot, attack declaration, Force comparison
    │   │   ├── sequences.ts         # LIFO stack, priority windows, Power Area slot rules
    │   │   ├── ownership.ts         # Owner vs. Commander zone routing
    │   │   ├── map.ts               # Hero's Map 4 Paths & unrespondable Special Sequence
    │   │   └── player-view.ts       # Hidden-information projection
    │   ├── cards/
    │   │   ├── registry.ts          # CardEffectHandler registry by card code
    │   │   ├── heroes.ts            # Alpha Hero skill handlers
    │   │   ├── powerups.ts          # Alpha Power-up handlers (permanent & non-permanent)
    │   │   └── aligners.ts          # Alpha Aligner handlers
    │   ├── ai/
    │   │   └── heuristic.ts         # Basic view-only heuristic AI
    │   └── engine.ts                # createMatch, applyMove, getLegalMoves
    └── tests/
        ├── phases-and-dice.test.ts
        ├── columns-and-combat.test.ts
        ├── sequences-and-power-area.test.ts
        ├── ownership-and-map.test.ts
        ├── alpha-cards.test.ts
        ├── player-view.test.ts
        └── ai-simulation.test.ts
```

**Structure Decision**: Establish the monorepo root (`pnpm-workspace.yaml` + `tsconfig.base.json`) and build `packages/engine` first with strict no-DOM compilation so `apps/client` (`002-arena-ui`) and future `apps/server` (Stage 3) consume `@invokation/engine` directly.

## Complexity Tracking

No constitution violations; no extra complexity exemptions required.
