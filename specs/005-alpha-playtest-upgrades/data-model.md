# Data Model: Alpha Playtest Upgrades (`005-alpha-playtest-upgrades`)

## 1. Engine Priority Rules Extension (`packages/engine/src/engine.ts`)

| Action | Allowed `phase` | Allowed `priority.kind` | Allowed `turnPlayer` | Post-Resolution `priority` |
|--------|-----------------|-------------------------|----------------------|----------------------------|
| `ACTIVATE_MAP_PATH` | `'INVOCATION' \| 'RESPITE'` | `'NONE' \| 'POST_ACTION' \| 'PHASE_TRANSITION' \| 'PRE_ATTACK' \| 'POST_FALL' \| 'TRIGGER_WINDOW'` (with `sequence.active === false` & `holder === playerId`) | **Either player** (`'p1'` or `'p2'`) | Preserves `'PHASE_TRANSITION'` (`nextPhase`) or `'PRE_ATTACK'` (`pendingAttack`) with `holder: opponentOf(playerId)`; otherwise `'POST_ACTION'` for `opponentOf(playerId)`. |

## 2. Client Selection State Extensions (`apps/client/src/state/types.ts`)

| Variant / Field | Type | Validation / Transitions |
|-----------------|------|--------------------------|
| `'SELECT_CARD_POOL'`. `previewCardId` | `string \| undefined` | Optional ID of currently enlarged card inside the pool. Clicking a card tile sets `previewCardId` (if unset) to open the large readable `CardFace` preview step; clicking `Back` clears `previewCardId` back to the grid; clicking `Confirm` calls `confirmPoolCardPreview()` which delegates to `pickCardFromPool(previewCardId)`. |
| `'CONFIRM_PHASE_ADVANCE'` | `{ kind: 'CONFIRM_PHASE_ADVANCE'; nextPhase: TurnPhase; promptText: string }` | Opened by left Phase Rail next-phase button or dock `Next Phase` button whenever `ADVANCE_PHASE` is legal for `p1`. Clicking `Confirm` clears modal and dispatches `{ type: 'ADVANCE_PHASE' }`; clicking `Cancel` / `Esc` returns to `'IDLE'` without mutating engine state. |
| `'DEV_AI_HAND'` | `{ kind: 'DEV_AI_HAND' }` | Optional dismissible inspector dialog opened in VS-AI local mode when `devRevealAiHand === true` and tester clicks AI hand or Dev inspect control. |
| `ClientSnapshot.pendingExplosion` | `{ seq: number; targets: Array<{ playerId: PlayerId; columnIndex: ColumnIndex; cardInstanceId: string }> } \| null` | Emitted when combat / battle fall destroys Hero(es) from a Column into Ark between moves; triggers Arena explosion animation + `sfx-explosion`. |
| `ClientSnapshot.devRevealAiHand` | `boolean` | Defaults `false` (unless `?dev=1` query param present). When `false`, `devAiHandIds` is `[]` and `devAiCards` is `{}`. |
| `ClientSnapshot.devAiHandIds` / `devAiCards` | `string[]` / `Record<string, CardInstance>` | Local VS-AI debug mirror populated strictly while `devRevealAiHand === true`; NEVER present in `PlayerView` (`humanView`). |
| `'SELECT_MULTI_CARDS'` | `{ kind: 'SELECT_MULTI_CARDS'; minCount: number; maxCount: number; selectedIds: string[]; title: string; subtitle: string; cardInstanceId: string; zone: 'HAND' }` | Multi-select hand picker for `Merchant of Acalan` (`GLHEIT0038`) shuffling selected cards back into Deck and drawing the same count. |

## 3. Stage 2 Engine State & Trigger Prompts (`packages/engine/src/types.ts`)

| Entity / Field | Type | Purpose |
|----------------|------|---------|
| `CardInstance.cannotBeAttackedThisTurn` | `boolean \| undefined` | Set by `Parma Shield` (`GLHEIT0037`); cleared at End of Turn (`phases.ts`). |
| `EffectTargets.setValue` / `EffectTargets.cardInstanceIds` | `number \| undefined` / `string[] \| undefined` | `setValue` lets `Magic of the Result` (`MAWIEN0034`) set target die to exact value; `cardInstanceIds` carries chosen cards for `Merchant of Acalan` (`GLHEIT0038`). |
| `MatchState.pendingPrompts` | `PendingTriggerPrompt[]` | Serialized FIFO queue for reactive optional/required prompts (`GLHEIT0028` Adarma, `GLHEIT0004` Resilience, `GLHEIT0034` Manica Ark discard, `MAWIEN0015` Mage's Word, `MAWIEN0028` Ostia post-draw discard, `MAWIEN0014` Triskelion remaining invokes). Processed during `PriorityWindowKind = 'TRIGGER_WINDOW'`. |
| `Move`: `'RESOLVE_PENDING_PROMPT'` | `{ type: 'RESOLVE_PENDING_PROMPT'; cardInstanceId?: string; columnIndex?: ColumnIndex }` | Picks target Hero/Card or Column for head of `pendingPrompts`; `PASS_PRIORITY` declines optional prompts cleanly. |
| `Move`: `'ACTIVATE_ARK_ALIGNER'` | `{ type: 'ACTIVATE_ARK_ALIGNER'; cardInstanceId: string; discardInstanceId: string }` | Returns `The Paths of Destiny` (`MAWIEN0033`) from Ark to Hand by discarding 1 card. |
| `nextTurnFlags` additions | `magesWordUsedThisTurnByPlayer`, `opponentInvokedCountByPlayer`, `energyInMotionActiveByPlayer`, `manicaDrawCount` / turn-scoped Skill blockers | Tracks `Mage's Word` (`MAWIEN0015`), `Energy in Motion` (`MAWIEN0019`), `Fiamma Rudis` (`GLHEIT0025`), `Mist of Chaos` (`MAWIEN0016`), `Gladiator's Sica` (`GLHEIT0036`), and `Gladiator's Net` (`GLHEIT0003`). |
