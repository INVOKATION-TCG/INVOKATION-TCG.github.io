# Feature Specification: Alpha Rules Fidelity & Search Selection Fixes

**Feature Branch**: `004-alpha-rules-ux-fixes`

**Created**: 2026-12-02

**Status**: Draft

**Input**: User description: "Resolve the three gameplay and rules-fidelity issues detected by Juan Manuel Rios in the PC Alpha prototype: (1) full visual deck and Ark search selection for ADD/INVOKE effects per Rulebook 10.1.2, (2) full-phase Aligner activation across Dice, Invocation, Battle, and Respite phases per Rulebook 2.3 and Table 1, and (3) complete 4-Path Hero's Map availability and turn-limit behavior per Rulebook 2.4 and 13.5.1."

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Full Visual Selection When Adding or Invoking Cards From Deck or Ark (Priority: P1)

When a player activates any card effect or Hero's Map Path that searches their Deck or Ark to add cards to their hand or invoke Heroes into their Arena, the game presents all matching cards in that zone visually (showing card art, name, level, force, and traits) so the player can inspect and choose the exact card they want—never silently auto-picking the first match or truncating the list to a few items.

**Why this priority**: Players reported being unable to pick their desired Level 1 Hero or target card with Apprentice Mage, Merchant of Corinth, and The Hero's Map, breaking core strategic agency required by Rulebook Section 10.1.2 (ADD).

**Independent Test**: Start a match with known cards remaining in the player's Deck and Ark, trigger each search/invoke effect (Hero's Map Paths, Apprentice Mage, Merchant of Corinth, Gladiator Makarunga, and Ark-invoking Heralds), and confirm every eligible card is displayed for selection and the exact chosen card moves to the target zone while the Deck is reshuffled afterward.

**Acceptance Scenarios**:

1. **Given** a player activates Merchant of Corinth with 6 Level 1 Heroes remaining in their Deck, **When** the selection prompt opens, **Then** all 6 eligible Level 1 Heroes appear visually with their artwork, names, and stats so the player can choose any of them.
2. **Given** a player activates Apprentice Mage from hand while multiple distinct Level 1 Celtic Heroes remain in their Deck, **When** choosing the search target and optional die alignment, **Then** every eligible Level 1 Celtic Hero in the Deck is selectable and the player can also choose which die and direction (±1) to align (or skip alignment if dice have not been rolled or alignment is declined).
3. **Given** Gladiator Makarunga defeats an enemy Hero in Battle and multiple Roman Beast or Warrior Heroes remain in the player's Deck with valid destination Columns, **When** the Battle fall trigger is activated, **Then** the player can choose any eligible Roman Beast/Warrior Hero in the Deck and any legal destination Column for that Hero.
4. **Given** a player searches their Deck and selects a card, **When** the effect finishes resolving, **Then** only the chosen card enters their hand or Arena, the remaining Deck is reshuffled, and the opponent never gains knowledge of unchosen Deck cards.

---

### User Story 2 - Aligners Activatable Across All Main Game Phases Except End of Turn (Priority: P1)

When a player holds an Aligner card (such as Trident of Alignment, Between Two Rivers, Flipped Destiny, or Unicorn's Gift) and holds priority to modify their dice, they can activate that Aligner during any phase except End of Turn—specifically Dice Phase (after rolling), Invocation Phase, Battle Phase, and Respite Phase—and choose any required discard card and die modification direction.

**Why this priority**: Testers were blocked from activating Trident of Alignment during the Invocation Phase even when it is legal per Rulebook Section 2.3 and Section 3.3 Table 1, preventing players from correcting restrictive dice rolls after entering the Invocation Phase.

**Independent Test**: Place each Aligner in hand (along with another card in hand when a discard cost is required) during Dice (post-roll), Invocation, Battle, Respite, and End of Turn phases, and verify legal activation and full effect resolution in the first four phases while confirming Aligners remain blocked during End of Turn.

**Acceptance Scenarios**:

1. **Given** a player is in the Invocation Phase after rolling dice and holds Trident of Alignment plus at least one other card in hand, **When** they tap or select Trident of Alignment, **Then** they can activate it, pick which card to discard upon resolution, choose Red or Blue die ±3, and place it into an eligible Power Area slot.
2. **Given** a player holds any Aligner (Trident of Alignment, Between Two Rivers, Flipped Destiny, or Unicorn's Gift) after rolling during Dice, Invocation, Battle, or Respite Phases with open priority, **When** checking available actions, **Then** the Aligner is playable in all four phases.
3. **Given** a player enters the End of Turn Phase while holding an Aligner, **When** checking available actions, **Then** Aligners cannot be activated during End of Turn, while Power-ups remain permitted per Table 1.
4. **Given** a player holds Trident of Alignment as the only card in their hand, **When** checking activation legality, **Then** Trident of Alignment cannot be activated because no other card is available to satisfy its discard requirement.

---

### User Story 3 - Complete 4-Path Hero's Map Availability, Turn Limits, and Visual Quadrants (Priority: P1)

All four Hero's Map Paths faithfully follow their official quadrants (`q1` Warrior's Path bottom-right, `q2` Merchant Path bottom-left, `q3` Herald Path top-left, `q4` Mage Path top-right), dynamic unlock conditions, per-turn limits, and Challenge-wide once-per-Path limits so players can search their Deck from Turn 1 via Warrior (`q1`) and Merchant (`q2`) and recover cards from their Ark via Herald (`q3`) and Mage (`q4`) as soon as eligible cards reach the Ark.

**Why this priority**: Merchant Path (`q2`) and Mage Path (`q4`) were completely missing from the playable Map choices at match start and mid-game, leaving half of The Hero's Map unusable despite Rulebook Sections 2.4 and 13.5.1.

**Independent Test**: Start a Challenge on Turn 1 with empty Columns and empty Ark, verify `q1` (Warrior) and `q2` (Merchant) are active while `q3` (Herald) and `q4` (Mage) are locked; trigger both `q1` and `q2` in one turn while Columns remain empty; then send a Hero and a Power-up to the Ark on a later turn and verify `q3` unlocks for Heroes and `q4` unlocks for any Ark card while limiting usage to 1 Path per turn once any Column is occupied.

**Acceptance Scenarios**:

1. **Given** a match has just reached Turn 1 with empty Columns and an empty Ark, **When** the turn player inspects their Hero's Map during Invocation or Respite Phase with open priority, **Then** Warrior's Path (`q1`: Lv4 or lower Hero from Deck) and Merchant Path (`q2`: Power-up or Aligner from Deck) are both selectable, whereas Herald Path (`q3`) and Mage Path (`q4`) are unavailable.
2. **Given** all 3 of the player's Invocation Columns are empty at the start of their Invocation Phase, **When** they activate one Map Path (e.g., `q2` Merchant Path), **Then** they remain eligible to activate a second distinct unused Map Path (`q1` Warrior's Path) during that same turn as long as all 3 Columns are still empty.
3. **Given** the player has at least one Hero or Power-up in one of their Invocation Columns, **When** they activate one Map Path during that turn, **Then** they cannot activate another Map Path for the remainder of that turn (limit of 1 per turn).
4. **Given** at least one card enters the player's Ark (such as a Power-up resolving or a Hero falling in battle), **When** the player later holds open priority in Invocation or Respite Phase, **Then** Mage Path (`q4`) is unlocked for any card in the Ark, and Herald Path (`q3`) is unlocked whenever at least one Hero is in the Ark.
5. **Given** a Map Path effect begins resolving, **Then** the opponent cannot negate or respond to that Map Path in the same Sequence (Rulebook 13.5.1) and the quadrant stays marked used for the rest of the Challenge.

---

### Edge Cases

- What happens when a player's Deck contains zero cards matching a search condition (e.g., all Lv4 or lower Heroes are gone when considering `q1` Warrior's Path, or zero Power-ups/Aligners remain when considering `q2` Merchant Path)? That Path or card effect must cleanly report itself unavailable rather than offering an empty or non-functional prompt.
- What happens when a player's Deck contains multiple copies of the same card (e.g., three copies of Chained Slave)? The visual picker shows each available copy individually (or clearly labeled available instances) and removes/transfers the exact chosen instance without affecting remaining copies.
- What happens when a player uses 1 Map Path with empty Columns, then invokes a Hero into Column 1, and attempts to use a 2nd Map Path in the same turn? Because all 3 Columns are no longer empty (`Rulebook 2.4`), the 2nd Map Path is no longer permitted that turn.
- What happens when Power Area Slot 1 is occupied by an existing Permanent Power-up controlled by the opponent or player and the player activates Trident of Alignment? Both non-blocked Power Area placement rules apply smoothly and the player can place the Aligner into an available slot cleanly.
- What happens when a player opens a search picker dialog on a smaller laptop or mobile screen with 10+ matching cards in their Deck? All matching cards remain reachable via clean scrolling and legible tiles without overflowing or clipping off-screen.
- What happens if a player opens a search card picker or a two-step option picker (e.g., Apprentice Mage pick Hero → pick die ±1) and changes their mind? They can step back or cancel cleanly before confirming the move, without consuming the card or altering match state.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: Every player-visible view during an active match MUST allow the owning player to inspect and choose from the full set of their own Deck cards when an ADD or INVOKE-from-deck effect is activated, while continuing to conceal raw Deck draw order and all hidden opponent Deck and hand cards.
- **FR-002**: Whenever a card effect searches a player's Deck or Ark to add card(s) to hand (`Rulebook 10.1.2: ADD`) or invoke a Hero into the Arena, every eligible card matching the rule criteria MUST be enumerated—no fixed upper cap (such as taking only the first 1 or 3 matches) is allowed.
- **FR-003**: Merchant of Corinth MUST enumerate all Level 1 Heroes currently in the activating player's Deck.
- **FR-004**: Apprentice Mage MUST enumerate all Level 1 Celtic Heroes currently in the activating player's Deck and allow choosing any legal ±1 Red/Blue die alignment (or no die alignment if unrolled or declined).
- **FR-005**: Gladiator Makarunga MUST enumerate all eligible Roman Beast-type or Warrior-type Heroes currently in the activating player's Deck together with every legal destination Column.
- **FR-006**: Ark-invoking Hero Skills (Herald of Ego, Herald of Light, Herald of Peace) MUST enumerate all eligible Heroes in the target Ark together with every legal destination Column.
- **FR-007**: The client card-selection prompt MUST render eligible Deck, Ark, and discard/hand candidates visually (artwork, card name, level, force/category indicators) so players can distinguish identical levels/categories and pick their exact card, and MUST support cancelling before execution.
- **FR-008**: Multi-step card selections (such as choosing a target card in Deck/Ark followed by a die alignment, destination Column, or discard card) MUST allow choosing each parameter cleanly rather than pre-selecting arbitrary defaults.
- **FR-009**: Aligners (including Trident of Alignment, Between Two Rivers, Flipped Destiny, and Unicorn's Gift) MUST be activatable in Dice (after rolling), Invocation, Battle, and Respite Phases when modifying the player's own dice and no Sequence is already active (`Rulebook 2.3` and `3.3 Table 1`).
- **FR-010**: All Aligners MUST be blocked during End of Turn (`Rulebook 3.3 Table 1`).
- **FR-011**: Trident of Alignment MUST require at least one other card in the player's hand and allow the player to choose which card from hand to discard when resolving its effect, alongside any legal ±3 Red or Blue die alignment.
- **FR-012**: All four Hero's Map Paths MUST be tracked and offered according to their official quadrant roles (`Rulebook 2.4`): `q1` Warrior's Path (Lv4 or lower Hero from Deck), `q2` Merchant Path (Power-up or Aligner from Deck), `q3` Herald Path (Hero from Ark), and `q4` Mage Path (any card from Ark).
- **FR-013**: Map Paths MUST enforce dynamic zone eligibility (only offering Paths with at least 1 matching card in Deck or Ark), the once-per-Challenge limit per Path, the 1-Path-per-turn rule (expanding to 2 Paths per turn only while all 3 Invocation Columns are empty), and unrespondable Special Sequence resolution (`Rulebook 13.5.1`).
- **FR-014**: The Hero's Map interaction on the Arena MUST visually distinguish available, unavailable, and already-used quadrants aligned with `q1` (bottom-right), `q2` (bottom-left), `q3` (top-left), and `q4` (top-right), and open the visual card-pool selector when a valid quadrant is tapped.

### Key Entities

- **Searchable Player Deck Pool**: Unordered collection of cards currently remaining in a player's own Deck exposed strictly to that player for lawful Deck search and Invoke-from-deck effects, without leaking draw sequence or opponent hidden cards.
- **Multi-Step Effect Target Choice**: Player decision flow separating primary card selection (e.g., which card in Deck/Ark/Hand to search or discard) from secondary resolution options (die target/delta, destination Column, or Power Area slot).
- **Aligner Activation Window**: Rulebook phase/sequence predicate allowing Aligners in `DICE` (post-roll, plus pre-roll declaration where applicable), `INVOCATION`, `BATTLE`, and `RESPITE`, and forbidding them in `END_OF_TURN` and mid-Sequence responses.
- **Hero's Map Quadrant State**: Metadata mapping `q1` (`WARRIOR`), `q2` (`MERCHANT`), `q3` (`HERALD`), and `q4` (`MAGE`) to visual quadrants, per-Challenge consumed flags, per-turn counter, and dynamic empty-column 2-Path eligibility.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: 100% of ADD and INVOKE-from-deck card effects (Merchant of Corinth, Apprentice Mage, Gladiator Makarunga, and all 4 Hero's Map Paths) present every matching card in the player's Deck/Ark for selection, verified with deterministic automated tests covering pools larger than 3 cards.
- **SC-002**: 100% of Alpha Aligners (including Trident of Alignment, Between Two Rivers, Flipped Destiny, and Unicorn's Gift) pass automated phase-matrix tests confirming legal activation in Dice (post-roll), Invocation, Battle, and Respite Phases and rejection in End of Turn.
- **SC-003**: 100% of Hero's Map availability rules pass automated tests: `q1` and `q2` available on Turn 1 with empty Ark, `q3` unlocked exclusively when an Ark Hero exists, `q4` unlocked whenever any card is in the Ark, up to 2 distinct Paths permitted per turn only while all 3 Columns are empty, and unrespondable resolution.
- **SC-004**: 100% of existing automated engine and client tests—including hidden-information sanitization (zero opponent hand/deck leaks) and the 50-match full AI-vs-AI simulation—continue to pass with zero regressions.
- **SC-005**: Players in a desktop or landscape mobile match can complete a full visual Deck/Ark card search (including scrolling and cancelling cleanly) in under 5 seconds without misclicking or losing match state.
- **SC-006**: Every card reported by Juan Manuel Rios in the Alpha PC test notes (Merchant of Corinth, Apprentice Mage, Trident of Alignment, and all 4 quadrants of The Hero's Map) succeeds during end-to-end PC browser playtesting.

## Assumptions

- Only existing Alpha-implemented cards and Hero's Map effects are in scope for this fix release; the remaining ~25 non-Alpha Stage 2 cards remain deferred to Stage 2.
- The current rule interpretation of `Rulebook 2.4` ("EXCEPT If all three of their Invocation Columns are empty, in which case the player can use up to two Paths in the same turn") requires all 3 Columns to still be empty at the moment each of the two Paths is activated.
- Sorting displayed Deck search candidates deterministically (e.g., by Level then card Name rather than actual Deck array index) guarantees players see every eligible card cleanly without inferring their next draw order.
- Automated AI opponent heuristics do not gain unfair card-counting beyond what a player can legally see in their own Deck/Ark when resolving their own search effects, and `PlayerView` never reveals opponent cards.
