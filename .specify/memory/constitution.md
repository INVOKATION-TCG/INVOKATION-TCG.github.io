<!--
Sync Impact Report:
- Version change: template -> 1.0.0 (initial ratification)
- Modified principles: Replaced template placeholders with 5 core principles for INVOKATION™ TCG
- Added sections: Technical Stack & Architecture Constraints; Development Roadmap & Quality Gates
- Removed sections: None
- Follow-up TODOs: None
-->

# INVOKATION™ TCG Constitution

## Core Principles

### I. Pure & Deterministic Engine (NON-NEGOTIABLE)
The game rules engine (`packages/engine`) MUST be written in pure TypeScript with zero dependencies on DOM, browser APIs, PixiJS, audio, or network layers.
All match state (`G`) MUST be JSON-serializable, updated exclusively through pure, deterministic `moves` (using seeded PRNG for dice rolls and deck shuffling), and expose a `playerView(G, playerId)` projection that strips hidden information (opponent hand, deck order) to guarantee seamless transition to an authoritative PvP server.

### II. Monorepo & Strict Separation of Concerns
The repository MUST be structured as a monorepo from day one, separating `packages/engine` (rules state machine, phase/sequence resolution, card effect handlers, deck collections, heuristic AI) from `apps/client` (PixiJS v8 Arena renderer + HTML/CSS overlay for HUD, card inspector, menus, and target-selection modals).
Game rules MUST NEVER be duplicated in UI components; the client only dispatches moves to the engine and renders the resulting state.

### III. Data-Driven Cards & English Core Localization
Card definitions MUST live in structured data (`cards.json` derived from `data/raw/`) decoupled from effect scripts and UI presentation.
Card PNGs in `assets/` are clean artwork without baked-in text; the client MUST render card names, stats, and descriptions dynamically from data.
English (`en`) is the canonical core language for rules, glossary, and card data, with an `i18n`-ready structure to support Spanish (`es`) and Italian (`it`).

### IV. Rulebook Fidelity & Test-First Validation (NON-NEGOTIABLE)
Every mechanic in `packages/engine` MUST faithfully implement the official rulebook (`INVOKATIONTM TCG — RULEBOOK ENG 1st trans.docx`), including the 5 turn phases (Dice, Invocation, Battle, Respite, End of Turn), Red/Blue dice rules, Columns of Invocation (Lv1–Lv8, discontinuous column repair), shared 2-slot Power Area, Hero's Map, LIFO Activation Sequences, and Ownership vs. Command.
Every rule, card effect, and edge case MUST be covered by deterministic unit tests in Vitest before UI integration.

### V. Web-First Mobile Parity & Ethical Progression
The client MUST be developed and verified first in Vite + Chrome DevTools (mobile device emulation matching Android Chromium WebView), then packaged for Android via Capacitor (`.apk`/`.aab`) once the playable prototype is validated.
Progression and monetization systems (Aureas, Tree of the Fifth Season, non-invasive ads, cosmetics) MUST strictly adhere to a *pay-to-progress, never pay-to-win* philosophy aligned with the INVOKATION novel canon.

## Technical Stack & Architecture Constraints

- **Monorepo**: Workspace layout with `packages/engine` (zero-DOM TS engine + Vitest) and `apps/client` (Vite + TypeScript + PixiJS v8 + HTML/CSS overlay).
- **Rendering**: PixiJS v8 Arena using a top-down tilted 2.5D perspective from the Alpha stage onward, paired with an HTML/CSS overlay for legible card text inspection, menus, and responsive mobile controls.
- **State & Collections Pattern**: Custom lightweight engine inspired by `boardgame.io` (`G`, `moves`, `phases`, `stages`/priority windows, `playerView`) and `typedeck` (typed `Deck`, `Hand`, `Ark`, `Column` collections).
- **Audio & Packaging**: `@pixi/sound` for audio and Capacitor for Android/iOS builds in subsequent stages.

## Development Roadmap & Quality Gates

1. **Stage 1 — Alpha Prototype (Current Focus)**: Pure core engine + Vitest suite, representative minimal subset of cards from Gladiator's Heart and Mage's Wisdom, basic heuristic AI, 2.5D tilted Arena in PixiJS v8 + HTML overlay in English, tested in Vite + Chrome DevTools Mobile.
2. **Stage 2 — Vertical Slice**: Full card sets for Gladiator's Heart and Mage's Wisdom, polished art/animations/SFX, deck builder, multi-language support (`en`/`es`/`it`), campaign/story mode, and Capacitor Android `.apk` build.
3. **Stage 3 — Closed Beta & PvP Online**: Authoritative server reusing `packages/engine`, user accounts, online matchmaking, and balance telemetry with the physical TCG community.
4. **Stage 4 — Polish, Monetization & Launch**: Store/cosmetics, Aureas economy, Google Play compliance, and official release.

## Governance

This Constitution supersedes ad-hoc design or implementation shortcuts across all specs, plans, and code changes.
Amendments require explicit documentation, a semantic version bump (`MAJOR` for incompatible principle changes, `MINOR` for new principles or material expansions, `PATCH` for clarifications), and updating `Last Amended`.
All `/speckit-plan` and `/speckit-implement` workflows MUST verify compliance against Principles I–V, especially engine purity and Vitest coverage.

**Version**: 1.0.0 | **Ratified**: 2026-12-01 | **Last Amended**: 2026-12-01
