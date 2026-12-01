# Data Model: 2.5D Arena UI & 1v1 vs. AI Gameplay (`002-arena-ui`)

## 1. UI Interaction & Selection State

### `InteractionSelectionState`
Discriminated union driving Arena highlights and Preact prompt overlays:
- `{ kind: 'IDLE' }`: Default state; tapping any card opens Card Inspector or offers legal actions.
- `{ kind: 'CHOOSE_CARD_ACTION'; cardInstanceId: string; legalMoves: LegalMoveDescriptor[] }`: Shown when a tapped card has multiple distinct legal actions (e.g., Attack vs. Activate Skill, or Red -2 vs. Blue +2).
- `{ kind: 'SELECT_COLUMN'; cardInstanceId: string; validColumns: ColumnIndex[]; mode: 'INVOKE' | 'REPAIR' }`: Highlights valid columns (`0..2`) on the 2.5D Arena for tap confirmation.
- `{ kind: 'SELECT_POWER_SLOT'; cardInstanceId: string; validSlots: PowerSlotIndex[]; pendingTargets?: EffectTargets }`: Highlights valid Power Area slots (`0 | 1`).
- `{ kind: 'SELECT_ATTACK_TARGET'; attackerInstanceId: string; validTargetIds: string[] }`: Highlights legal target Alpha Heroes in Battle Phase.
- `{ kind: 'SELECT_EFFECT_TARGET'; pendingMoveBase: Partial<Move>; options: LegalMoveDescriptor[] }`: Prompt modal or Arena highlight to choose effect target (Alpha Hero, Ark Hero, Die ±delta, or Discard card).
- `{ kind: 'DISCARD_TO_LIMIT'; requiredCount: number; selectedIds: string[] }`: Blocking modal at End of Turn when `hand.length > 11`.
- `{ kind: 'INSPECT_ZONE'; title: string; cardInstanceIds: string[] }`: Read-only stack/Ark browser modal.

## 2. Client Match Session Model

### `ClientMatchSession`
| Field | Type | Notes |
|-------|------|-------|
| `matchState` | `MatchState \| null` | Full local match state held by `ClientMatchController` (in Stage 3 replaced by WebSocket transport) |
| `humanView` | `PlayerView \| null` | Strictly sanitized `'p1'` projection consumed by PixiJS + Preact (`FR-001`) |
| `humanLegalMoves` | `LegalMoveDescriptor[]` | Legal moves computed via `getLegalMoves(matchState, 'p1')` |
| `inspectedCardId` | `string \| null` | Currently previewed card in the Card Inspector |
| `selection` | `InteractionSelectionState` | Active multi-step interaction prompt |
| `aiThinking` | `boolean` | True while AI step timer is pending |
| `eventLog` | `UiLogEntry[]` | Human-readable English match log entries |
| `selectedPlayerDeckId` | `string` | Default `'gladiators-heart-alpha'` |
| `selectedAiDeckId` | `string` | Default `'mages-wisdom-alpha'` |

## 3. 2.5D Arena Projection Coordinates

### `ArenaZoneLayout`
Computed per viewport resize inside `apps/client/src/arena/projection.ts`:
- Logical stage `1280 x 720` mapped cleanly with aspect-fit + safe margins.
- `project25D(logicalX, logicalY)` applies subtle trapezoidal perspective scale (`scale = lerp(0.78, 1.0, normalizedY)`) and X convergence toward stage center `640`.
- Explicit hitboxes for:
  - `p1.columns[0..2]` and `p2.columns[0..2]`
  - `powerArea[0..1]`
  - `p1.deck`, `p1.ark`, `p1.map` (4 clickable quadrant regions)
  - `p2.deck`, `p2.ark`, `p2.map`
  - `diceArea` (Red & Blue die faces)
  - `p1.hand[i]` (bottom tray) & `p2.hand[i]` (top face-down row)

## 4. Localization Dictionary (`src/i18n/en.ts`)

Structured typed dictionary (`LocaleMessages`) containing all UI labels, phase names, priority banners, button prompts, and log templates in English (`en`), ready for Stage 2 `es`/`it` translations.
