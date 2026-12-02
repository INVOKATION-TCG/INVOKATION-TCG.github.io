# Progress Log

- **2026-12-01**: Initialized GitHub Spec Kit (`agy` integration, PowerShell scripts) and ratified Constitution `v1.0.0`.
- **2026-12-01**: Completed `001-core-engine` specification, technical plan, data model, contracts, and task breakdown.
- **2026-12-01**: Implemented `pnpm` monorepo and `@invokation/engine` (`packages/engine`):
  - Pure, deterministic TypeScript engine (`"lib": ["ES2022"], "types": []` — zero DOM/Node dependencies in `src/`).
  - CSV-to-JSON pipeline generating 62 unique cards (`cards.json`) and 4 validated 38-card decks (`decks.json`), with 37 Alpha-implemented cards (`gladiators-heart-alpha`, `mages-wisdom-alpha`).
  - Verified with Vitest (`7 test files`, `20 tests` passed, including 50 seeded AI-vs-AI stress matches).
- **2026-12-01**: Completed `002-arena-ui` (`apps/client`) with Vite + PixiJS v8 + Preact + `@pixi/sound`:
  - 2.5D top-down tilted Colosseum Arena (`colosseum-arena-bg.png` full-bleed cover layout), official `MAWIIT0035.png` 4-quadrant Hero's Map, animated 2.5D d6 dice with synchronized audio, composed card faces (`CardFace.tsx` with extracted `assets/ui/` medallions/tabs), in-place card zoom, accessible `<dialog>` modals, live Bluff Mode switch, and provisional synthesized WAV SFX/BGM.
  - Verified workspace `typecheck`, Vitest (`20` engine + `6` client = `26` passing tests), `vite build`, and live Chrome playtesting (`T025`).
  - Added GitHub Actions workflow (`.github/workflows/deploy-pages.yml`) for GitHub Pages deployment.
