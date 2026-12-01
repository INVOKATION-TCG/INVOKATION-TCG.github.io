# Quickstart Validation Guide: Core Rules Engine (`001-core-engine`)

## Prerequisites
- Node.js `v24+` and `pnpm` (`v12+`)
- Repository root: `d:\Games\INVOKATION-TCG.github.io`

## 1. Install Workspace Dependencies
```powershell
pnpm.cmd install
```

## 2. Generate & Validate Card Data Catalog
Convert raw deck CSVs from `data/raw/` into normalized `packages/engine/src/data/cards.json` and `decks.json` and verify asset mapping against `assets/`:
```powershell
pnpm.cmd --filter @invokation/engine build:cards
```
Expected: Outputs summary of parsed cards for `Gladiator's Heart` and `Mage's Wisdom`, zero duplicate codes, and verified Alpha subset definitions.

## 3. Run Deterministic Unit & Simulation Test Suite
```powershell
pnpm.cmd --filter @invokation/engine test
```
Expected:
- All Rulebook tests pass (5 phases, Red/Blue dice limits & edge cases, Lv1→Lv8 victory, deck-out loss, simultaneous draw, Alpha combat, Discontinuous Column repair, LIFO Sequences, Permanent Power-up replacement/covering, Hero's Map Paths, Ownership vs. Command, 11-card hand limit).
- All Alpha subset card effect tests pass.
- `playerView` sanitization tests confirm zero leakage of opponent hand IDs or deck order.
- 50 seeded AI-vs-AI full-match stress tests complete with valid `Win`/`Draw` outcomes and zero errors.

## 4. Type-Check & Purity Check
```powershell
pnpm.cmd --filter @invokation/engine typecheck
```
Expected: Zero TypeScript errors with `"lib": ["ES2022"]` (strictly no `"DOM"` lib in `packages/engine/tsconfig.json`).
