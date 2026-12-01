# Progress Log

- **2026-12-01**: Initialized GitHub Spec Kit (`agy` integration, PowerShell scripts) and ratified Constitution `v1.0.0`.
- **2026-12-01**: Completed `001-core-engine` specification, technical plan, data model, contracts, and task breakdown.
- **2026-12-01**: Implemented `pnpm` monorepo and `@invokation/engine` (`packages/engine`):
  - Pure, deterministic TypeScript engine (`"lib": ["ES2022"], "types": []` — zero DOM/Node dependencies in `src/`).
  - CSV-to-JSON pipeline generating 62 unique cards (`cards.json`) and 4 validated 38-card decks (`decks.json`), with 37 Alpha-implemented cards (`gladiators-heart-alpha`, `mages-wisdom-alpha`).
  - Verified with Vitest (`7 test files`, `20 tests` passed, including 50 seeded AI-vs-AI stress matches).
- **2026-12-01**: Implemented `002-arena-ui` (`apps/client`) with Vite + PixiJS v8 (2.5D top-down tilted Arena) + Preact mobile-landscape HUD overlay:
  - `ClientMatchController` consuming sanitized `PlayerView`, `EN_MESSAGES` i18n dictionary, `projection.ts`, `assets.ts` (clean PNGs + `Card Reverse.png` + deck covers), `CardSprite`, `ArenaScene`, `DeckMenu`, `HudOverlay` (with live Bluff Mode switch & LIFO Sequence panel), `CardInspector`, `SelectionModals`, and `MatchResultModal`.
  - Verified workspace `typecheck`, Vitest (`20` engine + `5` client tests = `25` passing), and `vite build` (`dist/` output ready).
  - Pending manual/browser verification (`T025`) in Chrome DevTools Mobile Landscape (`http://localhost:5173`).
