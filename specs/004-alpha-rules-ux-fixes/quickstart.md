# Quickstart & Validation Guide: Alpha Rules Fidelity & Search Selection (`004-alpha-rules-ux-fixes`)

## 1. Prerequisites

- Node.js `22+` and `pnpm@12+` installed (on Windows PowerShell use `pnpm.cmd`).
- Workspace dependencies installed (`pnpm.cmd install --frozen-lockfile`).

## 2. Automated Verification Commands

Run after implementing fixes (`packages/engine` + `apps/client`):

```powershell
# Typecheck all packages
pnpm.cmd -r typecheck

# Run full engine + client Vitest suites (including new US1/US2/US3 suites & 50-match stress test)
pnpm.cmd -r test

# Run targeted rule suites individually during TDD
pnpm.cmd --filter @invokation/engine test tests/deck-search-and-map.test.ts tests/aligners-phases.test.ts tests/player-view.test.ts
pnpm.cmd --filter @invokation/client test tests/match-controller.test.ts

# Build production web client and sync Capacitor Android bundle
pnpm.cmd --filter @invokation/client build
pnpm.cmd sync:android
```

Expected outcomes:
- Zero TypeScript errors across `@invokation/engine` (strict `ES2022`, `types: []`) and `@invokation/client`.
- Zero hidden-information leaks in `player-view.test.ts` (`opponent` deck/hand never exposed).
- `100%` pass rate across all Vitest suites.

## 3. Manual PC Browser Playtest Checklist

Start the local client with `pnpm.cmd --filter @invokation/client dev` and open in landscape desktop Chrome:

1. **Issue 3 — Hero's Map (`q1`–`q4`) on Turn 1**:
   - Start `Mage's Wisdom` vs `Gladiator's Heart`, roll dice, advance to `Invocation Phase`.
   - Verify **both `q1` (Warrior, bottom-right) and `q2` (Merchant, bottom-left)** are highlighted and clickable on `YOUR MAP`, while **`q3` (Herald) and `q4` (Mage)** remain dim/unavailable while Ark is empty.
   - Click `q2` (Merchant Path): confirm **every** Power-up & Aligner remaining in your Deck is visible as a card tile; pick e.g. `Trident of Alignment`.
   - While all 3 Columns are still empty, verify `q1` (Warrior's Path) is STILL highlighted and usable as your 2nd Map Path in the same turn; click `q1`, verify **all** Lv4-or-lower Heroes in your Deck appear visually (not truncated), and add one.
   - Next turn after invoking a Hero into Column 1, send cards to Ark (by resolving a Power-up or losing combat) and confirm `q3` (when a Hero is in Ark) and `q4` (when any card is in Ark) dynamically unlock with the `1 Path/turn` cap enforced.

2. **Issue 1 — Full Deck Visual Search (`Merchant of Corinth` & `Apprentice Mage`)**:
   - Activate `Merchant of Corinth`: verify all Level 1 Heroes remaining in Deck (>3 when multiple copies exist) render visually in the `<dialog>` grid; pick the exact card desired.
   - Activate `Apprentice Mage` from hand: verify every Level 1 Celtic Hero remaining in Deck is shown visually, pick one, and verify clean selection of Red/Blue ±1 die alignment (plus Back/Cancel behavior).

3. **Issue 2 — Aligners in Dice, Invocation, Battle, and Respite Phases**:
   - Hold `Trident of Alignment` plus at least 1 other card in hand.
   - After rolling in `Dice Phase`, tap `Trident of Alignment`: confirm activation option is available.
   - Advance to `Invocation Phase`: confirm `Trident of Alignment`, `Between Two Rivers`, `Flipped Destiny`, and `Unicorn's Gift` can be activated, allowing discard-card choice, Red/Blue ±3 choice, and Power Slot selection.
   - Advance to `Battle Phase` and `Respite Phase`: confirm Aligners remain activatable.
   - Verify Aligners cannot be activated during `End of Turn`.
