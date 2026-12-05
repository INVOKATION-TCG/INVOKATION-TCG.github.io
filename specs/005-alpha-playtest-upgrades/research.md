# Research & Root-Cause Findings: `005-alpha-playtest-upgrades`

## 1. Merchant Path "Missing Cards" Diagnosis (`US2` Assumption Clarification)

- **Finding**: Auditing [decks.json](file:///d:/Games/INVOKATION-TCG.github.io/packages/engine/src/data/decks.json) and [cards.json](file:///d:/Games/INVOKATION-TCG.github.io/packages/engine/src/data/cards.json) proves there is **no filter bug** in `getMapEligibleTargets(..., 'MERCHANT')`:
  - `mages-wisdom-alpha` contains `11` total `POWER_UP` + `ALIGNER` cards (`2× Veto Power`, `2× Merchant of Corinth`, `2× Merchant of Manching`, `1× Harnessing Chance`, `2× Unicorn's Gift`, `1× Between Two Rivers`, `1× Trident of Alignment`).
  - In `image1.png`, the remaining 5 eligible cards (`Harnessing Chance`, `2× Merchant of Corinth`, `2× Veto Power`) displayed accurately; the other 6 copies were already in Juan's Hand/Ark.
  - The other 12 named cards (`Chaos Spellbook`, `Mist of Chaos`, `Mage's Word`, `Hero's Oracle`, `Combat Magic`, `Energy in Motion`, `Merchant's Magic`, `Merchant of Ostia`, `Merchant of Karkamis`, `Merchant of the Rubicon`, `The Paths of Destiny`, `Magic of the Result`) have `alphaImplemented: false` and belong to Stage 2 per `.specify/memory/constitution.md`.
- **UX Root Cause & Fix**: Add a **View Deck List** modal in `DeckMenu.tsx` showing the exact 38 cards of each Alpha deck, and add a **Read-Before-Confirm Large Preview** step inside `SELECT_CARD_POOL` so clicking any card in `Warrior's Path`, `Merchant Path`, `Merchant of Corinth`, or `Apprentice Mage` enlarges that `CardFace` to crisp reading size before confirming.

## 2. Hero's Map During Opponent's Turn When Holding Priority (`Rulebook 2.4`, `13.1`, `13.5.1`)

- **Problem Observed**:
  - `packages/engine/src/engine.ts` placed `ACTIVATE_MAP_PATH` below the guard `if (state.turnPlayer !== playerId || state.priority.kind !== 'NONE' || state.sequence.active)` and `getLegalMoves` similarly gated Map paths behind `state.turnPlayer === playerId && state.priority.kind === 'NONE'`.
  - Both `Rulebook 13.1` ("After each Action and at the end of each Phase, his/her challenger has priority to start a Sequence") and `Rulebook 2.4` ("can only be used during the Invocation Phase or during the Respite Phase; must be activated at the beginning of a Sequence") allow a challenger holding non-empty priority (`POST_ACTION`, `PHASE_TRANSITION`, `PRE_ATTACK`, `POST_FALL`, `TRIGGER_WINDOW`) during either player's `INVOCATION` or `RESPITE` Phase to activate a Hero's Map Path.
- **Decision**:
  - Move `ACTIVATE_MAP_PATH` above the turn-player-only guard in `engine.ts` (`applyMove`) and allow whenever `!state.sequence.active` and `isPriorityHolder`.
  - Preserve post-resolution priority semantics cleanly per Rulebook `13.5.1`:
    - If `state.priority.kind === 'PHASE_TRANSITION'`, keep `kind: 'PHASE_TRANSITION'`, keep `nextPhase: state.priority.nextPhase`, and set `holder: opponentOf(playerId)` (matching `resolveSequenceLIFO` line 222!).
    - If `state.priority.kind === 'PRE_ATTACK'`, preserve `pendingAttack` & `kind: 'PRE_ATTACK'` with `holder: opponentOf(playerId)`.
    - Otherwise (`NONE`, `POST_ACTION`, `POST_FALL`, `TRIGGER_WINDOW`), grant `kind: 'POST_ACTION'` to `opponentOf(playerId)`.
  - Update `getLegalMoves` (`engine.ts`) and `getLegalMovesForView` (`heuristic.ts`) to emit Map moves during `!view.sequence.active && (view.phase === 'INVOCATION' || view.phase === 'RESPITE')` whenever `pid` holds open or priority-window priority.

## 3. Why AI Stalled After Column Destruction (Empirical Trace Across 15 Seeds)

Running a 15-seed diagnostic script revealed three concrete bugs in `packages/engine/src/ai/heuristic.ts`:
1. **`redFix` Sign Bug (Line 430)**: `legal.find(d => d.move.type === 'ACTIVATE_POWER_AREA_CARD' && (d.move.targets?.dieTarget === 'RED' || code === 'GLHEIT0018'))` could pick `+2`/`+3` Red modifiers or `Flipped Destiny` when Red was already `1`, or apply Red modifiers randomly instead of computing which modifier minimizes `redValue` toward `1` (or brings an invoked Lv in hand into range)!
2. **Blind `DISCARD_TO_LIMIT` (Line 386)**: When holding 12+ cards after skipped turns, `getLegalMovesForView` only returned `hand.slice(0, excess)` (`legal[0]`), literally discarding `Wandering Mage (Lv1)` (Seed 1 Turns 23->25!) while keeping unplayable `Lv8`/`Lv5` cards when Columns were empty!
3. **Blind Map Dumping + Un-enumerated Recovery Skills**: AI couldn't see `Apprentice Mage` (`MAWIEN0001`, which both fetches a Lv1 Celtic Hero AND lowers Red `2 -> 1`) or `Merchant of Corinth` (`MAWIEN0025`, which fetches a Lv1 Hero when missing one), and dumped all Map Paths on Turn 1 without saving `MERCHANT` (`q2`) / `WARRIOR` (`q1`) / `HERALD` (`q3`) / `MAGE` (`q4`) strategically.

- **Decision**:
  - Score `DISCARD_TO_LIMIT` in `chooseAIMove` (protecting Lv1 Heroes when Columns are empty and protecting Red-lowering Aligners when stuck; discarding duplicate high-level bricks cleanly).
  - Add clean view-safe move descriptors in `getLegalMovesForView` for AI recovery actions (`MAWIEN0025` Merchant of Corinth when Deck Lv1s exist via `searchableDeckCards`, and `MAWIEN0001` Apprentice Mage Hand Skill) plus directional Red-fix scoring (`resultingRed < currentRed` or enabling a playable Hero in hand).
  - Never waste `HERALD`/`MAGE`/`MERCHANT` Map Paths randomly when AI already has legal invocations and doesn't need recovery; prioritize fetching `Unicorn's Gift`/`Trident` via `MERCHANT` when empty Columns & `Red > 1`.

## 4. Arena UX Upgrades (Phase Rail, Combat VFX, Column Stack & Dev Toggle)

- **Left Phase Rail + Confirmation Dialog**: Render a compact glassmorphic column at middle-left HUD (`Dice`, `Invocation`, `Battle`, `Respite`, `End of Turn`) avoiding overlap with `YOUR MAP` / `AI DECK` (`computeArenaLayout()` keeps `p1` Deck at `x≈215, y≈468` and `p2` Ark at `x≈235, y≈126`, leaving plenty of margin around left viewport edge `left: 0.7rem`, especially compact vertically!). Clicking `Next Phase` opens `CONFIRM_PHASE_ADVANCE` (`<dialog>`).
- **Attack Declaration Arrow & Defeat Explosion**:
  - In `ArenaScene.handleTick`, animate a dashed glowing cubic/quadratic curve + arrowhead along the board whenever `view.priority.kind === 'PRE_ATTACK' && view.priority.pendingAttack` is active (re-used graphics node or redrawn in a dedicated `vfxLayer`).
  - In `ClientMatchController.applyHumanOrSystemMove`, inspect Column cards before & after `applyMove` to detect when combat (`resolvePendingAttack`) or battle-fall effect sends an Alpha/Column Hero to Ark (`fallenToArkLocation`), recording `{ seq, cardId, playerId, columnIndex }` so `ArenaScene` spawns an expanding ring + radial sparks explosion animation and `SoundManager` plays `'sfx-explosion'`.
- **Column Stack Inspection**:
  - Render clickable `COL N (K)` pill badges directly above `p2` Columns (`slot.y - slot.height / 2 - 14`) and below `p1` Columns (`slot.y + slot.height / 2 + 14`) whenever `col.cards.length > 0` so taps NEVER conflict with the Alpha card hit area or `SELECT_ATTACK_TARGET`.
  - Also add `"View Column Stack (K)"` in `ZoomedCardOverlay.tsx` whenever inspecting a Hero on any Column (`findColumnForCard`).
- **Dev Mode Toggle (Reveal AI Hand)**:
  - Keep `getPlayerView` completely clean (`player-view.test.ts` strictly enforces zero `p2` leakage).
  - Add `devRevealAiHand: boolean` + `devAiHandIds: string[]` + `devAiCards: Record<string, CardInstance>` ONLY populated inside `ClientMatchController` (which owns local `matchState` in single-player VS-AI) when `devRevealAiHand === true`, and cleared cleanly when `devRevealAiHand === false` or during non-local/future PvP controllers.

## 5. Modern Web Guidance Compliance

- Previously verified `dialog` and `prevent-page-scroll-under-modal-dialog` guides apply identically to the new `CONFIRM_PHASE_ADVANCE`, enlarged card preview dialog, Deck List modal, and Dev AI Hand modal (`<dialog>` opened with `showModal()`, `aria-labelledby`, `autofocus`, `dialog:modal { overscroll-behavior: contain; }`, `dialog::backdrop { overflow: hidden; overscroll-behavior: contain; }`, never setting unconditional `display` on `dialog`).
