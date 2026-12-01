# Progress Log

- **2026-12-01**: Initialized GitHub Spec Kit (`agy` integration, PowerShell scripts) and ratified Constitution `v1.0.0`.
- **2026-12-01**: Completed `001-core-engine` specification, technical plan, data model, contracts, and task breakdown.
- **2026-12-01**: Implemented `pnpm` monorepo and `@invokation/engine` (`packages/engine`):
  - Pure, deterministic TypeScript engine (`"lib": ["ES2022"], "types": []` — zero DOM/Node dependencies in `src/`).
  - CSV-to-JSON pipeline generating 62 unique cards (`cards.json`) and 4 validated 38-card decks (`decks.json`), with 37 Alpha-implemented cards (`gladiators-heart-alpha`, `mages-wisdom-alpha`).
  - Rulebook-faithful 5-phase turn loop, Red/Blue dice (`<1`, `>6`, flip), Lv1–Lv8 Columns, Discontinuous Column repair, LIFO Activation Sequences, 2-slot Power Area, Hero's Map 4 Paths, Ownership vs. Command, configurable per-player `bluffMode` (default `true`), `getPlayerView` hidden-state sanitization, and basic heuristic AI.
  - Verified with Vitest (`7 test files`, `20 tests` passed, including 50 seeded AI-vs-AI stress matches).
