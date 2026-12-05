# Quickstart & Validation Guide: Alpha Playtest Upgrades (`005-alpha-playtest-upgrades`)

## 1. Automated Verification Commands

```powershell
pnpm.cmd -r typecheck
pnpm.cmd -r test
pnpm.cmd --filter @invokation/client build
pnpm.cmd sync:android
```

## 2. Targeted Feature Verification Scenarios

1. **US1 — Opponent-Turn Hero's Map Activation**:
   - Play with `Bluff: ON`. During AI's `Invocation Phase`, wait until AI invokes a Hero or requests advancing to `Battle Phase` (`Your Priority`).
   - Verify your `YOUR MAP` `q1`/`q2`/`q3`/`q4` eligible quadrants glow and are clickable on AI's turn.
   - Click a quadrant, preview the card, confirm it enters your hand, and verify transition resumes cleanly.

2. **US2 — Preview-Before-Confirm & Alpha Deck Contents**:
   - From `Deck Menu`, click `View Deck Cards` on `Mage's Wisdom (Alpha)` to verify all 38 cards are displayed with a clear Stage 1 Alpha note.
   - Inside a match, activate `Warrior's Path`, `Merchant Path`, or `Merchant of Corinth`. Click any tile in the grid -> verify the large readable preview card opens (showing full artwork, stats, and clear rules text) -> click `Back` to return to grid -> click again and click `Confirm` to add card to hand.

3. **US3 — Left Phase Rail & Phase Confirmation Dialog**:
   - Observe the 5-step vertical rail on the left edge (`Dice` -> `Invocation` -> `Battle` -> `Respite` -> `End of Turn`).
   - Verify `Dice` cannot skip to `Invocation` before rolling dice.
   - After rolling, click highlighted `Invocation Phase` on the left rail (or `Next Phase` in dock) -> verify `"Confirm Invocation Phase?"` popup opens -> test `Cancel` vs `Confirm`.

4. **US4 — Column Stack Viewer**:
   - Build a 2+ Hero Column on `p1` or `p2`. Click the `COL N (count)` badge (outside combat and during Battle `SELECT_ATTACK_TARGET`), and also zoom an Arena Alpha Hero and click `View Column Stack`. Confirm all stacked Heroes (`Alpha` down to `Lv1`) render cleanly.

5. **US5 — Battle Declaration Arrow & Defeat Explosion**:
   - With `Bluff: ON`, declare a winning attack in `Battle Phase`. Observe the looped dashed translucent arrow between attacker and defender while `PRE_ATTACK` priority is open, then pass priority and observe the explosion visual burst + explosion sound at the defeated Hero's Column.

6. **US6 — AI Recovery & Dev Reveal AI Hand**:
   - Toggle `Dev: AI Hand` ON in the top bar -> confirm AI's top hand cards flip face-up and clicking AI's hand shows its cards (note: `player-view.test.ts` remains 100% isolated and strict).
   - Wipe AI's Columns and observe across turns: AI uses Red-lowering Aligners/Apprentice Mage/Merchant/Herald appropriately without throwing away its last Lv1 Hero during 12-card discard.
