# Data Model: Core Rules Engine & Card Data (`001-core-engine`)

## 1. Enumerations & Value Types

- **`PlayerId`**: `'p1' | 'p2'`
- **`TurnPhase`**: `'TURN_0' | 'DICE' | 'INVOCATION' | 'BATTLE' | 'RESPITE' | 'END_OF_TURN'`
- **`CardCategory`**: `'HERO' | 'POWER_UP' | 'ALIGNER' | 'MAP'`
- **`HeroType`**: `'MAG' | 'WAR' | 'GRD' | 'HRA' | 'BST' | 'FRY'`
- **`Civilization`**: `'CELT' | 'ROM' | 'AMZ' | 'NEO' | 'ATL' | 'INC' | 'MOD' | 'ARC'`
- **`SkillZone`**: `'HAND' | 'ARENA' | 'ARK'`
- **`MapPathId`**: `'WARRIOR' | 'MERCHANT' | 'HERALD' | 'MAGE'`
- **`PowerSlotIndex`**: `0 | 1`
- **`ColumnIndex`**: `0 | 1 | 2`

## 2. Static Card & Deck Definitions (`cards.json`, `decks.json`)

### `CardDefinition`
| Field | Type | Notes |
|-------|------|-------|
| `code` | `string` | Unique CSV code (e.g., `GLHEIT0001`, `MAWIEN0035`) |
| `name` | `string` | Canonical English name |
| `category` | `CardCategory` | `HERO`, `POWER_UP`, `ALIGNER`, or `MAP` |
| `text` | `string` | Canonical English card text |
| `artworkFile` | `string` | Resolved PNG filename (e.g., `MAWIIT0001.png`, `GLHEIT0001.png`) |
| `level` | `number \| null` | `1..8` for Heroes, `null` otherwise |
| `force` | `number \| null` | Base Force (`>= 0`) for Heroes, `null` otherwise |
| `heroType` | `HeroType \| null` | Normalized (`Heerald` → `HRA`) |
| `civilization` | `Civilization \| null` | Normalized civilization code |
| `hasSkill` | `boolean` | True if Hero has an active/triggered Skill |
| `skillZone` | `SkillZone \| null` | Parsed prefix (`Hand:`, `Arena:`, `Ark:`) |
| `isPermanent` | `boolean` | True for Permanent Power-ups |
| `alphaImplemented` | `boolean` | True if effect/card is playable in Alpha Stage 1 |

### `DeckRecipe`
| Field | Type | Notes |
|-------|------|-------|
| `id` | `string` | `'gladiators-heart'` \| `'mages-wisdom'` \| Alpha subset variants |
| `name` | `string` | Display name in English |
| `cards` | `{ code: string; quantity: number }[]` | Must total `38..55` cards; max 3 copies per card name |

## 3. Runtime Match Entities (`MatchState` / `G`)

### `CardInstance`
| Field | Type | Notes |
|-------|------|-------|
| `instanceId` | `string` | Deterministic unique ID (`c_001`, `c_002`, ...) |
| `definitionCode` | `string` | FK to `CardDefinition.code` |
| `ownerId` | `PlayerId` | Immutable deck owner (Section 12 of Rulebook) |
| `commanderId` | `PlayerId` | Current controller (`ownerId` unless changed in Arena/Hand) |
| `summonedThisTurn` | `boolean` | Used for rule tracking |
| `attackedCountThisTurn` | `number` | Attacks declared this Battle Phase |
| `wasAlphaAtBattleStart` | `boolean` | Snapshot at start of Battle Phase (Section 3.3.3) |
| `cannotAttackThisTurn` | `boolean` | E.g., invoked by Herald of Peace |
| `cannotFallInBattleRemaining` | `number` | E.g., Gladiator's Manica once-per-turn protection |
| `skillUsedThisTurn` | `boolean` | Enforces "Once per turn" Skills |
| `skillsNegatedUntilTurnEnd` | `boolean` | Temporary Skill negation |
| `forceModifiers` | `ForceModifier[]` | Buffs/halving active on this instance with `duration`: `'UNTIL_END_OF_TURN' \| 'WHILE_ALPHA' \| 'PERMANENT_IN_ARENA'` |
| `attachedPowerUpIds` | `string[]` | Permanent Power-ups targeting this Alpha Hero |

### `InvocationColumn`
| Field | Type | Notes |
|-------|------|-------|
| `cards` | `string[]` | Ordered stack of `CardInstance.instanceId` from bottom (lowest Lv) to top (Alpha Hero) |
| `lockedForInvocationsThisTurn` | `boolean` | E.g., Herald of Ego column lock |

**Validation Invariants**:
- Empty column (`cards.length === 0`) can only start with a `Lv1` Hero (for normal/effect Invocation).
- Non-empty column allows Invoking `Lv(topLevel + 1)`.
- `isDiscontinuous(column)`: true if levels from bottom to top do not equal `[1, 2, ..., topLevel]`.
- Victory requires a continuous column with `cards.length === 8` and top level `8`.

### `DiceState`
| Field | Type | Notes |
|-------|------|-------|
| `rolledThisTurn` | `boolean` | True after turn player rolls in Dice Phase |
| `redValue` | `number` | Effective Red Die value (can go `< 1` or `> 6`) |
| `blueValue` | `number` | Effective Blue Die value (can go `< 1` or `> 6`) |
| `redRemovedFromArea` | `boolean` | True if `redValue < 1` (cannot be flipped) |
| `blueRemovedFromArea` | `boolean` | True if `blueValue < 1` (cannot be flipped) |
| `redLimitCleared` | `boolean` | True once first Invocation of turn succeeds |
| `invocationsUsed` | `number` | Count of dice-limited Invocations performed this turn |
| `preRollAlignerPlayerId` | `PlayerId \| null` | Active pre-roll modifier if declared by challenger |

### `PowerAreaSlot`
| Field | Type | Notes |
|-------|------|-------|
| `stack` | `string[]` | Ordered `CardInstance.instanceId` bottom-to-top; top element is face-up active card |

**Stacking & Replacement Invariants (Section 13.5)**:
- Non-permanent Power-up/Aligner resolves and moves to `owner.ark` at resolution, uncovering any underlying Permanent Power-up unless negated/destroyed.
- A player may have at most 1 active Permanent Power-up in the Power Area; playing a new Permanent Power-up must cover their own existing Permanent (or an opponent's if they have none) and sends the covered Permanent to its owner's Ark upon successful resolution.

### `SequenceState`
| Field | Type | Notes |
|-------|------|-------|
| `active` | `boolean` | True while an Activation Sequence is open or resolving |
| `unrespondable` | `boolean` | True for Hero's Map Special Sequences |
| `entries` | `SequenceEntry[]` | LIFO stack of activated effects |
| `passedBy` | `PlayerId[]` | Tracks consecutive passes |

### `PriorityWindow`
| Field | Type | Notes |
|-------|------|-------|
| `kind` | `'PRE_ROLL' \| 'PHASE_TRANSITION' \| 'POST_ACTION' \| 'PRE_ATTACK' \| 'POST_FALL' \| 'TRIGGER_WINDOW' \| 'DISCARD_TO_LIMIT' \| 'NONE'` | Current decision gate |
| `holder` | `PlayerId` | Player who currently has the right to act or pass |
| `pendingAttack` | `{ attackerId: string; defenderId: string } \| null` | Held while `PRE_ATTACK` sequence resolves |
| `pendingBattleFalls` | `string[]` | Trigger context for `POST_FALL` |
| `pendingInvokedHeroId` | `string \| null` | Trigger context for invocation-reactive skills (e.g., Gladiator Lacertus) |

### `PlayerState`
| Field | Type | Notes |
|-------|------|-------|
| `id` | `PlayerId` | `'p1'` or `'p2'` |
| `deck` | `string[]` | `instanceId[]` (top = index `0`) |
| `hand` | `string[]` | `instanceId[]` |
| `ark` | `string[]` | `instanceId[]` (bottom = `0`, top = `length - 1`) |
| `columns` | `[InvocationColumn, InvocationColumn, InvocationColumn]` | 3 Invocation Columns |
| `mapUsedPaths` | `Record<MapPathId, boolean>` | Once-per-match flags |
| `mapPathsUsedThisTurn` | `number` | Max 1 (or 2 if all 3 columns empty) |
| `hasInvokedThisTurn` | `boolean` | For total turn restriction checks |
| `hasAttackedThisTurn` | `boolean` | For total turn restriction checks |
| `cannotInvokeRestOfTurn` | `boolean` | Partial or total restriction flag |
| `cannotAttackRestOfTurn` | `boolean` | Partial or total restriction flag |

### `MatchState` (`G`)
| Field | Type | Notes |
|-------|------|-------|
| `seed` | `number` | Deterministic PRNG seed |
| `rngState` | `number` | Current PRNG state (serialized for exact determinism) |
| `turnNumber` | `number` | `0` during setup, `1+` afterward |
| `turnPlayer` | `PlayerId` | Active turn player |
| `phase` | `TurnPhase` | Current phase |
| `bluffMode` | `Record<PlayerId, boolean>` | Per-player priority bluff toggle (default `true`; when `false`, auto-passes empty priority windows) |
| `players` | `Record<PlayerId, PlayerState>` | Both player states |
| `cards` | `Record<string, CardInstance>` | Master table of all 76+ card instances |
| `powerArea` | `[PowerAreaSlot, PowerAreaSlot]` | Shared 2-slot Power Area |
| `dice` | `DiceState` | Current turn dice state |
| `sequence` | `SequenceState` | Active LIFO Activation Sequence |
| `priority` | `PriorityWindow` | Current priority window / pending combat |
| `winner` | `PlayerId \| 'DRAW' \| null` | Match result (`null` while ongoing) |
| `winReason` | `string \| null` | E.g., `'LV8_COLUMN'`, `'DECK_OUT'`, `'SIMULTANEOUS_DRAW'` |
| `log` | `MatchEvent[]` | Structured event log for UI/replay/debugging |

## 4. State Transitions Overview

```text
TURN_0 (draw 8 each, roll for lowest turn order)
  └─▶ DICE (PRE_ROLL window → roll Red+Blue → draw 1 → transition window)
        └─▶ INVOCATION (Invocations, Hero Skills, Power-ups, Aligners, Hero's Map)
              └─▶ BATTLE (Identify Alphas → Declare Attack → PRE_ATTACK Sequence → Resolve Force → POST_FALL window)
                    └─▶ RESPITE (Invocations, Skills, Power-ups, Aligners, Hero's Map)
                          └─▶ END_OF_TURN (Discard >11 → expire "until end of turn" → clear dice → next turnPlayer DICE)
```
