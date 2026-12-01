# Quickstart Validation Guide: 2.5D Arena UI (`002-arena-ui`)

## Prerequisites
- `@invokation/engine` built/passing (`pnpm.cmd --filter @invokation/engine test`)
- Repository root: `d:\Games\INVOKATION-TCG.github.io`

## 1. Install Client Dependencies
```powershell
pnpm.cmd install
```

## 2. Type-Check & Unit Tests (Controller + i18n)
```powershell
pnpm.cmd --filter @invokation/client typecheck
pnpm.cmd --filter @invokation/client test
```
Expected:
- Zero TypeScript errors across `apps/client` and `@invokation/engine`.
- Controller tests confirm deck selection, move dispatching, bluff-mode toggling, multi-step column/target selection, discard-to-11 flow, and AI turn pacing without leaking hidden opponent state.

## 3. Production Build Check
```powershell
pnpm.cmd --filter @invokation/client build
```
Expected: Clean Vite bundle output in `apps/client/dist/` including bundled card artwork assets.

## 4. Interactive Chrome DevTools Mobile Verification
1. Start the dev server:
   ```powershell
   pnpm.cmd --filter @invokation/client dev
   ```
2. Open Chrome at `http://localhost:5173`, open DevTools (`F12`), toggle **Device Toolbar** (`Ctrl+Shift+M`), and select a mobile landscape viewport (e.g. `844 x 390` or `915 x 412` Landscape).
3. Verify:
   - Deck selector lets you start a match with `Gladiator's Heart (Alpha)` or `Mage's Wisdom (Alpha)`.
   - 2.5D tilted Arena renders all 6 Columns, 2 Power Area slots, Red/Blue dice, Decks, Arks, Hero's Maps, and Hand without horizontal overflow.
   - Card Inspector opens cleanly on tap showing artwork + English stats/text.
   - Toggling **Bluff: ON / OFF** works live during play.
   - A full turn loop (Roll Dice → Invoke → Battle → Respite → End of Turn) executes cleanly against the AI.
