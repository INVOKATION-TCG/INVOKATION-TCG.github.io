# Feature Specification: Core Rules Engine & Card Data

**Feature Branch**: `001-core-engine`
**Created**: 2026-12-01
**Status**: Draft
**Input**: Pure TypeScript rules engine for INVOKATION™ TCG following the official Rulebook, structured card data derived from raw CSVs with a minimal representative playable subset for Alpha, player-scoped hidden-information projection, and basic heuristic AI.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Turn Loop, Dice Limits, and Column Invocation to Level 8 (Priority: P1)

A match starts between two challengers with shuffled decks, 8-card starting hands (Turn 0 with no card activations), and a turn-order dice roll. From Turn 1 onward, each turn progresses through the 5 official phases (Dice, Invocation, Battle, Respite, End of Turn). During Invocation and Respite, the turn player spends available Blue Die invocations to build up to 3 Columns of Invocation sequentially from Level 1 to Level 8, respecting the Red Die minimum-level limit on the first invocation of the turn. The first challenger to complete a continuous Column from Lv1 to Lv8 wins immediately.

**Why this priority**: The dice-governed Column progression and 5-phase turn loop are the foundational core of INVOKATION™ TCG; without them no match can be played or won.

**Independent Test**: Can be fully tested by running deterministic simulated turns with seeded dice rolls and verifying legal/illegal invocations, turn transitions, hand limit enforcement (11 cards at End of Turn), deck-out loss, and immediate Lv8 victory.

**Acceptance Scenarios**:

1. **Given** Turn 0 setup with two valid decks, **When** the match initializes, **Then** each player draws 8 cards, no cards can be activated during Turn 0, and Turn 1 begins in the Dice Phase for the lowest-sum turn-order roller.
2. **Given** Turn 1 Dice Phase with Red Die = 4 and Blue Die = 3 on empty Columns, **When** the player attempts to invoke a Lv1 Hero without modifying the Red Die, **Then** the engine rejects the invocation because the first invocation must be at least Lv4.
3. **Given** a Column with Lv1 → Lv2 and Red Die = 2, Blue Die = 2, **When** the player invokes Lv3 on that Column and then Lv1 on an empty Column, **Then** the first invocation satisfies Red Die ≥ 2, the Red Die limit clears for subsequent invocations that turn, and Blue Die remaining drops to 0.
4. **Given** a continuous Column at Lv1 → ... → Lv7, **When** the player legally invokes a Lv8 Hero onto that Column, **Then** the match ends immediately in victory for that player before any post-invocation response window opens.
5. **Given** a player must draw a card at the end of Dice Phase or via an effect and their deck has fewer cards than required, **When** the draw is attempted, **Then** that player immediately loses the Challenge.

---

### User Story 2 - Combat, Alpha Heroes, Discontinuous Columns, and Ownership vs. Command (Priority: P1)

During the Battle Phase, only Heroes who were Alpha (top of a Column) at the start of the Battle Phase may declare up to one attack against any other Alpha Hero (including the player's own Alpha Heroes if desired). Force values are compared: the Hero with lower Force falls in battle and is sent to its owner's Ark, exposing the Hero beneath it as the new Alpha Hero. Cards that leave the Arena or hand return to their original owner's corresponding zone even when commanded by the opponent. If an effect removes a non-Alpha Hero from the middle of a Column, the player may repair the Discontinuous Column at any phase outside an active Sequence resolution.

**Why this priority**: Combat and Alpha Hero management are the primary interaction loop that prevents unopposed Lv8 rushes and enforces tactical defense.

**Independent Test**: Can be fully tested by setting up Columns with stacked Heroes, executing attacks across equal/unequal Force values, verifying newly revealed Alphas cannot attack that same turn (but can be attacked), testing Ownership vs. Command zone returns, and repairing Discontinuous Columns.

**Acceptance Scenarios**:

1. **Given** an Alpha Hero with Force 19 attacking an Alpha Hero with Force 13, **When** battle resolves, **Then** the Force 13 Hero falls to its owner's Ark, the Hero beneath it becomes the new Alpha Hero, and the newly revealed Alpha cannot attack during the same Battle Phase.
2. **Given** two Alpha Heroes with equal Force battling, **When** battle resolves, **Then** neither Hero falls in battle.
3. **Given** a Column with Lv1 → Lv2 → Lv4 (missing Lv3), **When** the player repairs the Discontinuous Column outside a Sequence resolution by placing a Lv3 Hero from hand or Ark, **Then** no Blue Die invocation is consumed, Red Die limit is ignored, and the Column becomes continuous again (allowing Lv8 victory once completed).
4. **Given** a player commands an opponent-owned Hero in their Column, **When** that Hero falls in battle or is destroyed, **Then** it is sent to the opponent's (owner's) Ark rather than the commander's Ark.

---

### User Story 3 - Activation Sequences (LIFO), Power Area, Aligners, and Hero's Map (Priority: P1)

Players can start Activation Sequences with Hero Skills, Power-ups, or Aligners when they hold priority, and respond to open Sequences exclusively with Non-permanent Power-ups. Priority alternates starting with the challenger whenever a new effect is added, and effects resolve in reverse activation order (LIFO). The shared 2-slot Power Area tracks Permanent and Non-permanent Power-ups (including replacement and temporary covering rules). Aligners modify dice values (including below 1 or above 6, and flipping d6 faces). Each player's Hero's Map provides 4 once-per-match Paths that start unrespondable Special Sequences during Invocation or Respite Phases.

**Why this priority**: Activation Sequences, dice manipulation, and the shared Power Area define the tactical depth and "Yu-Gi-Oh!-like" interaction windows of INVOKATION™ TCG.

**Independent Test**: Can be fully tested by building multi-link Sequences (e.g., Aligner negated by Veto Power, Permanent Power-up temporarily covered by Non-permanent Power-up), testing pre-roll opponent Aligner declarations, and activating Hero's Map Paths.

**Acceptance Scenarios**:

1. **Given** Player 1 activates an Aligner in a Power Area slot and Player 2 responds on top of it with "Veto Power", **When** both players pass priority, **Then** "Veto Power" resolves first, negates the Aligner, and both non-permanent cards are sent to their owners' Arks without modifying the dice.
2. **Given** Player 1 has an active Permanent Power-up in Slot 1 and Player 2 plays a Non-permanent Power-up on top of Slot 1 without destroying/negating it, **When** the Non-permanent Power-up finishes resolving, **Then** it is sent to the Ark and Player 1's Permanent Power-up becomes the top face-up card in Slot 1 again.
3. **Given** Player 1 is about to roll dice in Dice Phase, **When** Player 2 holds priority before the roll and declares an Aligner capable of modifying an opponent's die, **Then** the Aligner activates before the roll and applies its modification immediately after the dice are rolled.
4. **Given** a Red Die is modified below 1, **When** evaluating invocation limits, **Then** it acts as no limit (equivalent to 1), is removed from the Dice Area, and cannot be flipped.
5. **Given** a player activates a Hero's Map Path during Invocation Phase while all 3 Columns are empty, **When** the Special Sequence resolves, **Then** the opponent cannot respond to or negate the Map Path, and the player may use up to 2 Map Paths that turn.

---

### User Story 4 - Representative Alpha Card Subset & Data Pipeline (Priority: P2)

Card definitions are loaded from structured English data derived from the raw deck spreadsheets (`Gladiator's Heart` and `Mage's Wisdom`), keeping card metadata cleanly separated from effect logic and clean artwork references. For the Alpha prototype, a minimal representative subset of cards across both decks (covering Vanilla Heroes, Arena/Hand/Ark Skill Heroes, Permanent and Non-permanent Power-ups including negation and combat/invocation buffs, and Aligners) is fully playable with accurate effects.

**Why this priority**: Having a clean data pipeline plus a playable representative subset validates every card category and effect hook in the engine without blocking Alpha delivery on all ~70 unique cards.

**Independent Test**: Can be fully tested by validating the generated card catalog against raw CSV entries and running unit tests for every implemented card in the Alpha subset.

**Acceptance Scenarios**:

1. **Given** the raw CSV files for Gladiator's Heart and Mage's Wisdom, **When** the card catalog is generated/validated, **Then** every card has a unique code, category, level, force, type, civilization, quantity, and English text matching the source spreadsheets.
2. **Given** the Alpha playable subset from both decks, **When** each card is played in its legal phase/zone, **Then** its effect executes accurately within the Sequence and Rulebook rules.

---

### User Story 5 - Hidden-Information Projection & Heuristic AI Opponent (Priority: P2)

The engine provides a sanitized player view that hides the opponent's hand contents and deck card order while exposing public information (hand count, Arks, Columns, Power Area, Dice Area, Map usage). A deterministic, rule-compliant basic heuristic AI opponent can play full matches against a human player by choosing legal moves using only its own sanitized player view.

**Why this priority**: Sanitizing hidden state from day one guarantees PvP readiness in Stage 3, and the heuristic AI enables solo Alpha playtesting in Stage 1.

**Independent Test**: Can be fully tested by inspecting `playerView` outputs for hidden-card leakage and running automated AI-vs-AI matches to completion without illegal moves or infinite loops.

**Acceptance Scenarios**:

1. **Given** an active match state, **When** requesting the view for Player 1, **Then** Player 2's hand cards are masked (only count is visible) and Player 2's deck order is hidden, while public zones remain visible.
2. **Given** an AI-controlled player receiving only its sanitized player view, **When** it is the AI's turn or priority window, **Then** the AI selects a legal move (rolling dice, using Aligners when blocked at Lv1, invoking highest legal column progress, attacking when Force advantage exists, or passing priority) and completes full matches without deadlocks.

---

### Edge Cases

- What happens when both players simultaneously satisfy a Win Condition or Loss Condition? The Challenge ends in a Draw.
- What happens when a Hero Skill activated from Hand is negated? That Hero is discarded to its owner's Ark (whereas a negated Arena Skill leaves the Hero in the Arena, and a negated Ark Skill leaves it in the Ark).
- What happens when a player has more than 11 cards in hand at End of Turn? The player must discard down to 11 cards before the turn passes.
- What happens when a Permanent Power-up targets an Alpha Hero and that Alpha Hero leaves the top of its Column? All Permanent Power-ups targeting it are sent to their owners' Arks.
- What happens when a player already invoked or attacked this turn and tries to activate an effect with a total turn restriction (e.g., "If you do, you cannot Invoke this turn")? The activation is illegal; partial restrictions ("no further Invocations this turn") remain legal.
- What happens when an effect modifies a die above 6? The effective value (> 6) applies to invocation limits/counts, and flipping is disallowed while outside 1–6.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The engine MUST represent the complete match state in a JSON-serializable structure updated exclusively through pure, deterministic state transitions using seeded randomness for deck shuffling and dice rolls.
- **FR-002**: The engine MUST enforce all 5 turn phases (`Turn 0` setup, `Dice`, `Invocation`, `Battle`, `Respite`, `End of Turn`) and restrict card activations, invocations, and attacks according to the official Rulebook phase matrix.
- **FR-003**: The engine MUST enforce Red Die (minimum level of first invocation, cleared after first successful invocation) and Blue Die (maximum invocations per turn, excluding Battle-Phase-only and opponent-turn effect invocations) rules, including values `< 1` and `> 6` and die flipping.
- **FR-004**: The engine MUST manage 3 Columns of Invocation per player with consecutive Lv1→Lv8 progression, Alpha Hero designation (only start-of-Battle Alphas can attack; newly revealed Alphas can be attacked but cannot attack that turn), immediate Lv8 victory, and out-of-Sequence Discontinuous Column repair.
- **FR-005**: The engine MUST implement LIFO Activation Sequences with alternating challenger priority, restricting Sequence responses to Non-permanent Power-ups, handling Hero's Map unrespondable Special Sequences (1 per turn, or 2 if all 3 Columns are empty), and enforcing the 2-slot shared Power Area stacking/replacement rules.
- **FR-006**: The engine MUST track card `ownerId` (immutable) separately from `commanderId` (mutable) so zone departures return cards to their owner's Ark, Hand, or Deck.
- **FR-007**: The system MUST provide a structured English card catalog derived from the raw CSV files (`Gladiator's Heart` and `Mage's Wisdom`) and implement a minimal representative playable subset of cards across Heroes (vanilla + Hand/Arena/Ark skills), Power-ups (permanent + non-permanent + negation), and Aligners for Alpha testing.
- **FR-008**: The engine MUST expose a player-scoped view projection that strips hidden opponent hand identities and deck order, plus a legal-action query API.
- **FR-009**: The engine MUST include a basic heuristic AI that operates solely on the player-scoped view to play complete 1v1 matches without illegal moves or infinite loops.
- **FR-010**: Every rulebook mechanic, edge case, and Alpha card effect MUST be verified by deterministic automated unit tests.

### Key Entities

- **MatchState (`G`)**: Complete serializable state of a duel, including turn number, active player, current phase, priority holder, active Sequence stack, dice state, Power Area slots, per-player state, and match outcome.
- **PlayerState**: Per-player zones (`deck`, `hand`, `ark`, 3 `columns`, `heroMap` path usage), invocation counter, turn restrictions, and attack tracking.
- **CardDefinition**: Static data for a card (`code`, `category`, `name`, `text`, `type`, `level`, `civilization`, `force`, `hasSkill`, `isPermanent`).
- **CardInstance**: Runtime instance of a card in a match (`instanceId`, `definitionCode`, `ownerId`, `commanderId`, `negated`, `targetRef`).
- **SequenceEntry**: An activated effect waiting in the LIFO stack (`sourceCardInstanceId`, `activatingPlayerId`, `effectType`, `targets`, `negated`).

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: 100% of core Rulebook mechanics (5 phases, Red/Blue dice limits & `<1`/`>6`/flip edge cases, Lv1→Lv8 win, deck-out loss, draw, battle resolution, Discontinuous Columns, LIFO Sequences, Power Area replacement, Hero's Map, Ownership vs. Command, 11-card hand limit) pass deterministic automated tests with zero skipped assertions.
- **SC-002**: All cards in the Alpha representative subset execute their full lifecycle (activation conditions, targeting, Sequence interaction, resolution, Ark/zone transitions) with 100% test pass rate.
- **SC-003**: Automated AI-vs-AI stress simulations complete 50 consecutive full matches from Turn 0 to a valid Win/Loss/Draw outcome with zero illegal-move errors or infinite loops.
- **SC-004**: Player-scoped view projections leak zero hidden cards (opponent hand card definitions and deck card order are 100% absent from the projected state).
- **SC-005**: The rules engine runs completely standalone in a non-browser environment with zero references to rendering, audio, or DOM APIs.

## Assumptions

- The raw CSV files in `data/raw/` (`Cards atributes.xlsx - Gladiators Heart.csv` and `Cards atributes.xlsx - Mages Wisdom.csv`) are the authoritative source for card attributes and English text in Stage 1.
- Completing the full ~70 unique cards across both decks is deferred to Stage 2 (Vertical Slice), while Stage 1 validates the engine with a representative playable subset (~12–16 unique cards covering all mechanics).
- Deck construction validation enforces the 38–55 card limit and max 3 copies per card name; prebuilt 38-card Alpha test decks adjust copy counts (≤3 per card name) within the representative Alpha card subset to comply with official deck size rules.
- Priority windows always require explicit `PASS_PRIORITY` confirmation (never auto-skipped when empty) to preserve bluffing windows from Alpha onward.
- Effect costs such as discards or sending the activating card to the Ark occur at resolution time (skipped if negated).
- English (`en`) is the only active language in Stage 1, with text keys structured for future `es` and `it` localization.
