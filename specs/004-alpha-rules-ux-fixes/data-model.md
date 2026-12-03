# Data Model: Alpha Rules Fidelity & Search Selection Fixes (`004-alpha-rules-ux-fixes`)

## 1. Engine View Extensions (`packages/engine/src/types.ts` & `core/player-view.ts`)

| Entity | Field | Type | Constraints / Validation Rules |
|--------|-------|------|--------------------------------|
| `PlayerView` | `searchableDeckCards` | `Record<string, CardInstance>` | Populated **exclusively** from `state.players[viewerId].deck`; keys inserted sorted lexicographically by `instanceId` so raw draw order is never exposed; NEVER contains any card owned/in-deck of `opponent`. |
| `PlayerView` | `visibleCards` | `Record<string, CardInstance>` | Continues to hold only public zones + `self.hand` (`self.hand`, `self.ark`, `opp.ark`, Columns, Power Area). |

## 2. Hero's Map Quadrant & Path Rules (`packages/engine/src/core/map.ts`)

| Quadrant | `MapPathId` | Position on `MAWIIT0035.png` | Eligible Zone & Filter | Turn Limit & Sequence Rules |
|----------|-------------|-------------------------------|------------------------|-----------------------------|
| `q1` | `'WARRIOR'` | Bottom-right (Sword & Shield) | `self.deck`: `category === 'HERO' && level !== null && level <= 4` | Once per Challenge per Path; 1 Path/turn normally, max **2** distinct Paths/turn only while all 3 `self.columns` have `cards.length === 0`; unrespondable (`sequence.unrespondable` / Rulebook `13.5.1`). |
| `q2` | `'MERCHANT'` | Bottom-left (Scales) | `self.deck`: `category === 'POWER_UP' \|\| category === 'ALIGNER'` | Unlocked at match start whenever Deck has ≥1 Power-up or Aligner. |
| `q3` | `'HERALD'` | Top-left (Ship) | `self.ark`: `category === 'HERO'` | Unavailable at match start; unlocks as soon as ≥1 Hero exists in `self.ark`. |
| `q4` | `'MAGE'` | Top-right (Tree & Book) | `self.ark`: any card (`self.ark.length > 0`) | Unavailable at match start; unlocks as soon as ≥1 card exists in `self.ark`. |

## 3. Aligner Phase Legality Matrix (`Rulebook 2.3 & 3.3 Table 1`)

| Phase / State | `ALIGNER` Allowed? | Notes |
|---------------|--------------------|-------|
| `DICE` (`!rolledThisTurn` & `priority === 'PRE_ROLL'`) | Conditional | `MAWIEN0031` (`Unicorn's Gift`) permitted pre-roll per Rulebook 2.3. |
| `DICE` (`rolledThisTurn === true`, `priority === 'NONE'`) | **Yes** | Own dice modification allowed post-roll in Dice Phase. |
| `INVOCATION` (`rolledThisTurn === true`, `priority === 'NONE'`) | **Yes** | Fixes reported `Trident of Alignment` bug; requires ≥1 other card in hand to discard. |
| `BATTLE` (`rolledThisTurn === true`, `priority === 'NONE'`) | **Yes** | Own dice modification allowed during Battle Phase (`Rulebook Table 1`). |
| `RESPITE` (`rolledThisTurn === true`, `priority === 'NONE'`) | **Yes** | Own dice modification allowed during Respite Phase (`Rulebook Table 1`). |
| `END_OF_TURN` | **No** | Strictly forbidden in End of Turn (`Rulebook Table 1`); only Non-permanent `POWER_UP` cards allowed. |
| `sequence.active === true` | **No** | Aligners cannot respond inside an already-open Activation Sequence. |

## 4. Client Selection State Extensions (`apps/client/src/state/types.ts`)

| Variant (`InteractionSelectionState.kind`) | Fields | State Transitions |
|------------------------------------------|--------|-------------------|
| `'SELECT_CARD_POOL'` | `title: string; subtitle: string; sourceZone: 'DECK' \| 'ARK' \| 'HAND'; cardInstanceIds: string[]; optionsByCardId: Record<string, LegalMoveDescriptor[]>; stepBackState?: InteractionSelectionState` | User picks `cardId`: if `optionsByCardId[cardId].length === 1` and not a free-slot `POWER_UP`/`ALIGNER`, dispatches move immediately; otherwise transitions to `'SELECT_EFFECT_TARGET'` (carrying `stepBackState` to return cleanly to the card grid) or `'SELECT_POWER_SLOT'`. Dismissible via Cancel / `Esc` / Android Back. |
| `'SELECT_EFFECT_TARGET'` | `cardInstanceId: string; title?: string; options: LegalMoveDescriptor[]; stepBackState?: InteractionSelectionState` | Presents secondary options (e.g., Red/Blue die ±1 or ±3, Column 1/2/3, or Power Slot) when >1 variant exists for the chosen card, with optional Back button to return to `stepBackState`. |
