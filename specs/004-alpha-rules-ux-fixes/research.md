# Research & Root-Cause Analysis: `004-alpha-rules-ux-fixes`

## 1. Visual Deck/Ark Search & Hidden-Information Security (`US1`)

- **Problem Observed**:
  - `getPlayerView(state, viewerId)` in `packages/engine/src/core/player-view.ts` populates `visibleCards` only from `self.hand`, `self.ark`, `opp.ark`, `columns`, and `powerArea`. Cards remaining in `self.deck` are omitted from `visibleCards`, making it impossible for `apps/client` to look up `definitionCode` and render card artwork/names/stats during Deck searches (`Rulebook 10.1.2: ADD`).
  - Engine target enumerators artificially truncate or short-circuit matches:
    - `MAWIEN0001` (`Apprentice Mage` in `packages/engine/src/cards/heroes.ts`) calls `deck.find(...)`, returning only the first Lv1 Celtic Hero and only two die alignments (`RED -1`, `BLUE +1`).
    - `MAWIEN0025` (`Merchant of Corinth` in `packages/engine/src/cards/powerups.ts`) calls `lv1s.slice(0, 3)`, hiding the 4th+ Level 1 Heroes in the Deck.
    - `GLHEIT0027` (`Gladiator Makarunga` in `packages/engine/src/cards/heroes.ts`) breaks after the first Deck match and stops on the first legal Column.
    - Ark-invoking Heralds (`GLHEIT0022`, `MAWIEN0021`, `MAWIEN0022`) also call `getLegalColumnForHero(...)`, limiting placement to only the lowest valid Column index instead of letting the player choose any legal Column.
    - `engine.ts` (`getLegalMoves`) never enumerates per-card targets for `ACTIVATE_MAP_PATH`.

- **Decision**:
  - Extend `PlayerView` (`packages/engine/src/types.ts`) with `searchableDeckCards: Record<string, CardInstance>`, populated inside `getPlayerView` exclusively from `self.deck` entries inserted in sorted `instanceId` order (deterministic, independent of `self.deck` array order so draw sequence stays unexposed to inspection tools).
  - Return **all** matching card targets (and all legal columns / optional die alignments) in engine `enumerateTargets` and Map enumeration, with UI sorting cards by `level` ascending, then `name` ascending, then `instanceId`.
  - Add a two-step visual card-pool selection flow in `apps/client` (`SELECT_CARD_POOL` → `CHOOSE_CARD_ACTION` / `SELECT_EFFECT_TARGET`) using accessible `<dialog>` tiles so tapping `Merchant of Corinth`, `Apprentice Mage`, or a Hero's Map quadrant opens a visual grid of all eligible cards rather than cramped duplicate text buttons.

- **Alternatives Considered**:
  - *Alternative A — Put `self.deck` directly into `visibleCards`*: Rejected because mixing searchable Deck cards with board/Ark/hand `visibleCards` blurs public/hand zone semantics and could tempt accidental rendering outside search modals. Keeping `searchableDeckCards` explicit preserves strict boundary clarity.
  - *Alternative B — Add a bespoke `SEARCH_DECK` engine move type outside `ACTIVATE_*`*: Rejected because `EffectTargets.targetCardInstanceId` and `ACTIVATE_MAP_PATH.targetInstanceId` already validate exact card selection cleanly through `applyMove` without complicating `SequenceEntry` LIFO serialization.

## 2. Aligner Phase Legality & Power Area Slot Selection (`US2`)

- **Problem Observed**:
  - `packages/engine/src/engine.ts` line 703 (`getLegalMoves`) skips `'ALIGNER'` completely (`if (def.category !== 'POWER_UP' || !def.alphaImplemented) continue;`), making `Trident of Alignment` (`MAWIEN0032`) completely unplayable except via `heuristic.ts` — and `packages/engine/src/ai/heuristic.ts` lines 183–235 omitted `MAWIEN0032` altogether, restricted the other 3 Aligners strictly to `INVOCATION` / `RESPITE` (excluding post-roll `DICE` and `BATTLE` phases), and omitted `RED +2` / `BLUE -2` options on `Between Two Rivers` (`MAWIIT0036`).
  - `MAWIEN0032` (`Trident of Alignment` in `packages/engine/src/cards/aligners.ts`) hardcoded `otherHandCards[0]` instead of letting the player choose which card to discard upon resolution (`Rulebook 13.4.1`).
  - `engine.ts` line 710 defaulted `slotIndex` to `0`, risking errors if Slot 0 was constrained or giving inaccurate legality checks.

- **Decision**:
  - Allow `'ALIGNER'` cards inside `engine.ts` (`getLegalMoves`) whenever `state.phase !== 'END_OF_TURN'` and `!state.sequence.active`, validating slot availability via `canPlaceInPowerAreaSlot` (checking Slot 0 and Slot 1).
  - Standardize `isAlignerPhase(state.phase)` in `aligners.ts` and `heuristic.ts` so `DICE` (post-roll, plus `PRE_ROLL` for `MAWIEN0031`), `INVOCATION`, `BATTLE`, and `RESPITE` all permit Aligners per Rulebook `2.3` and `3.3 Table 1`, while `END_OF_TURN` strictly rejects them.
  - Enumerate all distinct `{ dieTarget, dieDelta, discardInstanceIds: [discardId] }` combinations for `MAWIEN0032` in the engine, and expose a 2-step UI picker (Pick card to discard visually → Pick die direction `Red ±3` / `Blue ±3` → Pick Power Slot `1` or `2`).

- **Alternatives Considered**:
  - *Alternative A — Auto-discard a random card on Trident of Alignment*: Rejected because choosing which card to discard from hand is a meaningful tactical decision (`Rulebook 10.1.2` / `13.4.1`).

## 3. Complete 4-Path Hero's Map Enumeration & Turn Limit (`US3`)

- **Problem Observed**:
  - `packages/engine/src/ai/heuristic.ts` lines 240–253 only generated `WARRIOR` (without checking if Lv≤4 Heroes exist in Deck) and `HERALD`, completely omitting `MERCHANT` (`q2`: Power-up or Aligner from Deck) and `MAGE` (`q4`: any card from Ark).
  - `packages/engine/src/engine.ts` (`getLegalMoves`) did not enumerate individual `ACTIVATE_MAP_PATH` moves with `targetInstanceId` from `getMapEligibleTargets`.
  - `apps/client/src/state/match-controller.ts` (`selectMapPath`) immediately dispatched `mapMoves[0]` without opening a visual picker whenever `mapMoves.length === 1`.

- **Decision**:
  - Export `ALL_MAP_PATHS: readonly MapPathId[] = ['WARRIOR', 'MERCHANT', 'HERALD', 'MAGE']` in `packages/engine/src/core/map.ts` with canonical quadrant metadata (`q1` bottom-right `WARRIOR`, `q2` bottom-left `MERCHANT`, `q3` top-left `HERALD`, `q4` top-right `MAGE`).
  - Enumerate per-target `{ type: 'ACTIVATE_MAP_PATH', pathId, targetInstanceId }` in `engine.ts` for all 4 Paths gated strictly by `canActivateMapPath` and `getMapEligibleTargets(...).length > 0`.
  - In `heuristic.ts` (`getLegalMovesForView`), emit `MERCHANT` and `MAGE` alongside `WARRIOR` and `HERALD` (checking both `self.deck` for `WARRIOR`/`MERCHANT` and `self.ark` for `HERALD`/`MAGE` so neither human nor AI is offered empty/dead paths).
  - Update `ClientMatchController.selectMapPath` to ALWAYS open the visual card-pool selector (showing every matching card in Deck or Ark), even when only 1 matching card exists, so players explicitly confirm which card they add before clicking or can inspect/cancel cleanly.
