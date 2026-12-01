# Implementation Plan: 2.5D Arena UI & 1v1 vs. AI Gameplay

**Branch**: `002-arena-ui` | **Date**: 2026-12-01 | **Spec**: [spec.md](file:///d:/Games/INVOKATION-TCG.github.io/specs/002-arena-ui/spec.md)

**Input**: Feature specification from `/specs/002-arena-ui/spec.md`

## Summary

Build `@invokation/client` (`apps/client`) as a mobile-landscape-first Vite + TypeScript application combining a **PixiJS v8** top-down tilted (2.5D) Arena canvas with a **Preact** HTML/CSS overlay for crisp English card inspection, deck selection, target prompts, LIFO Sequence display, match log, and live Bluff Mode toggling — consuming `@invokation/engine` strictly through `PlayerView` and pure move dispatch.

## Technical Context

**Language/Version**: TypeScript 5.8+ (`ES2022` + `DOM`), Vite 6.x
**Primary Dependencies**: `@invokation/engine` (`workspace:*`), `pixi.js` (`^8.13.2`), `preact` (`^10.26.0`), `@preact/preset-vite`
**Storage**: In-memory local match session (`ClientMatchController`); card PNGs served/copied from repo-root `assets/`
**Testing**: Vitest (`ClientMatchController`, selection state machine, i18n completeness, AI loop pacing) + manual/browser verification in Chrome DevTools mobile landscape emulation
**Target Platform**: Web (Desktop & Mobile Chromium WebView parity for Capacitor `003-capacitor-android`)
**Project Type**: Monorepo frontend app (`apps/client`)
**Performance Goals**: 60fps PixiJS v8 rendering, instant asset fallback, <16ms HUD re-renders on state snapshots
**Constraints**: Zero game rules duplicated in UI (`Constitution II`); English (`en`) core with `i18n` dictionary (`Constitution III`); mobile landscape primary layout with safe-area padding (`Constitution V`)
**Scale/Scope**: 2 screens (`MENU`, `MATCH`), 62 card definitions rendered dynamically from `cards.json`, 37 Alpha-playable cards in 2 selectable decks

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

- **Principle I (Pure & Deterministic Engine)**: PASS — Client imports only public APIs from `@invokation/engine`; UI operates on `PlayerView` (`humanView`) and dispatches `Move` actions.
- **Principle II (Monorepo & Strict Separation of Concerns)**: PASS — `apps/client` houses all PixiJS v8 and Preact UI; zero rule logic lives in `apps/client`.
- **Principle III (Data-Driven Cards & English Core Localization)**: PASS — Clean PNGs from `assets/` are paired dynamically with `cards.json` metadata and `src/i18n/en.ts`.
- **Principle IV (Rulebook Fidelity & Test-First Validation)**: PASS — All priority windows, bluff mode toggle, LIFO stack, Discontinuous Column repair, and 11-card discard prompts surface faithfully from the engine; controller interactions are covered by Vitest tests.
- **Principle V (Web-First Mobile Parity & Ethical Progression)**: PASS — Mobile-landscape Vite build validated in Chrome DevTools device mode before Capacitor `.apk` packaging in `003-capacitor-android`.

*Post-Design Re-Check*: Confirmed zero violations.

## Project Structure

### Documentation (this feature)

```text
specs/002-arena-ui/
├── plan.md              # This file (/speckit-plan output)
├── research.md          # Phase 0 output
├── data-model.md        # Phase 1 output
├── quickstart.md        # Phase 1 output
├── contracts/
│   └── client-controller.ts
└── tasks.md             # Phase 2 output (/speckit-tasks)
```

### Source Code (`apps/client/`)

```text
apps/client/
├── package.json
├── tsconfig.json
├── vite.config.ts               # Preact preset + static asset serving/copy from ../../assets
├── vitest.config.ts
├── index.html                   # Landscape mobile viewport + #pixi-screen + #ui-root
└── src/
    ├── main.tsx                 # Bootstrap PixiJS v8 Application + Preact root mount
    ├── styles/
    │   └── app.css              # Mobile-landscape HUD, card inspector, modals, safe-area rules
    ├── i18n/
    │   └── en.ts                # Typed English strings dictionary (ready for es/it)
    ├── state/
    │   └── match-controller.ts  # ClientMatchController (PlayerView, selection FSM, AI pacing)
    ├── arena/
    │   ├── projection.ts        # 1280x720 -> 2.5D tilted perspective math & zone hitboxes
    │   ├── assets.ts            # Artwork path resolver & Pixi Texture cache with fallback
    │   ├── card-sprite.ts       # Reusable 2.5D Pixi Card component (art, reverse, Lv/Force badges)
    │   └── arena-scene.ts       # PixiJS v8 top-down tilted Arena renderer & pointer handlers
    ├── ui/
    │   ├── App.tsx              # Root switch (Menu vs Match + Orientation notice)
    │   ├── DeckMenu.tsx         # Deck selection screen with deck cover previews
    │   ├── HudOverlay.tsx       # Top/side HUD: turn/phase, dice, Bluff toggle, actions, Sequence stack
    │   ├── CardInspector.tsx    # Detailed English card preview + Force modifiers
    │   ├── SelectionModals.tsx  # Contextual action sheet, effect targets, discard-to-11, Ark/Stack browser
    │   └── MatchResultModal.tsx # Win/Loss/Draw summary + Rematch / Menu
    └── tests/
        ├── match-controller.test.ts
        └── projection-and-i18n.test.ts
```

**Structure Decision**: Keep `apps/client` cleanly split between `src/state/` (engine bridge), `src/arena/` (PixiJS v8 2.5D canvas), and `src/ui/` (Preact HUD & modals) so neither PixiJS nor Preact directly mutates engine state.

## Complexity Tracking

No constitution violations; no exemptions required.
