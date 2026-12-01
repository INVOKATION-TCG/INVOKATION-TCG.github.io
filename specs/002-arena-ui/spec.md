# Feature Specification: 2.5D Arena UI & 1v1 vs. AI Gameplay

**Feature Branch**: `002-arena-ui`
**Created**: 2026-12-01
**Status**: Draft
**Input**: Playable 1v1 vs. Heuristic AI client featuring a top-down tilted (2.5D) Arena, HTML/CSS HUD and card inspector overlay in English, configurable bluff-mode toggle, and mobile-responsive touch controls validated in Chrome DevTools Mobile.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Match Setup & Top-Down Tilted (2.5D) Arena Visualization (Priority: P1)

A player opens the application, sees a main menu in English to pick one of the two playable Alpha decks (`Gladiator's Heart` or `Mage's Wisdom`) and launch a 1v1 Challenge against the AI. Once the match starts, the player views the complete Arena in a top-down tilted 2.5D perspective: their own hand face-up at the bottom, opponent hand face-down with card count at the top, 3 Invocation Columns per player showing stacked Hero levels and the active Alpha Hero's effective Force, the shared 2-slot Power Area in the center, Red and Blue dice in the Dice Area, Deck counts, face-up Arks, and each player's 4-quadrant Hero's Map.

**Why this priority**: Without a clear visual Arena and deck-selection entry point, the core rules engine cannot be experienced or playtested by humans.

**Independent Test**: Can be fully tested by launching the app in mobile viewport emulation, starting a match with either deck, and verifying that every Arena zone, card artwork, card back, and live Force/dice/deck counters render accurately without overlapping or clipped controls.

**Acceptance Scenarios**:

1. **Given** the player opens the app, **When** they choose `Gladiator's Heart (Alpha)` or `Mage's Wisdom (Alpha)` and start a match, **Then** the Arena loads with 8 face-up cards in the player's hand, 8 face-down cards in the opponent's hand, and the active turn/phase banner displayed.
2. **Given** an ongoing match with Heroes stacked in Columns, **When** viewing the Arena in 2.5D tilted perspective, **Then** the Alpha Hero sits visibly on top of each Column with its current level and effective Force badge, while underlying Heroes remain visibly stacked underneath.
3. **Given** opponent hidden zones (hand and deck), **When** inspecting the board, **Then** opponent hand and deck cards show only the uniform INVOKATION™ card back and numeric counts.

---

### User Story 2 - Complete 1v1 Turn Flow Against Heuristic AI (Priority: P1)

A player plays a full match from Turn 1 to Victory, Defeat, or Draw against the AI. The interface clearly highlights what actions are legal in the current phase (rolling Red and Blue dice, invoking eligible Heroes into valid Columns, declaring attacks with eligible Alpha Heroes during Battle, repairing Discontinuous Columns, activating Hero's Map Paths, advancing phases, or discarding down to 11 cards at End of Turn). When a card or effect requires choosing a target (Column, Power Area slot, Alpha Hero, die Red/Blue, or card to discard/retrieve), a clear selection prompt guides the player. When it is the AI's turn or priority, the AI executes its moves automatically with brief, readable pacing and an activity log so the player can follow what happened.

**Why this priority**: Delivering the complete interactive 1v1 loop makes the Alpha prototype genuinely playable for rules validation and balance feedback.

**Independent Test**: Can be fully tested by playing a match through all 5 phases against the AI—performing invocations, dice adjustments, attacks, phase transitions, and reaching the match-end overlay with a Rematch option.

**Acceptance Scenarios**:

1. **Given** it is the player's Dice Phase before rolling, **When** the player taps the Roll Dice action, **Then** the Red and Blue dice display their rolled values, 1 card is drawn into the player's hand, and the phase status updates.
2. **Given** the player selects an eligible Hero in hand during Invocation or Respite Phase, **When** valid destination Columns exist, **Then** only legal target Columns are highlighted for tap confirmation, and tapping one invokes the Hero onto that Column.
3. **Given** the player completes a continuous Lv1→Lv8 Column (or triggers a deck-out), **When** the match ends, **Then** a Victory/Defeat/Draw summary screen appears with the win reason and actions to Rematch or Return to Menu.
4. **Given** the AI holds turn or priority, **When** the AI acts, **Then** each AI move updates the Arena state visibly and appends a human-readable entry to the match log without freezing the interface.

---

### User Story 3 - Priority Windows, LIFO Sequence Stack & Bluff Toggle (Priority: P1)

Whenever an Activation Sequence starts or a priority window opens (`PRE_ROLL`, `POST_ACTION`, `PHASE_TRANSITION`, `PRE_ATTACK`, `POST_FALL`), the player sees who holds priority, what card or action triggered the window, and the live LIFO Sequence stack (order of resolution). If the player holds priority, they can either activate a legal response or explicitly tap **Pass**. An accessible **Bluff Mode** toggle in the HUD (enabled by default, matching engine behavior) lets the player disable empty priority prompts when playing fast vs. AI, or keep Bluff Mode active to test full reaction/bluff timing.

**Why this priority**: Activation Sequences and priority windows are INVOKATION™ TCG's signature tactical mechanic; making them understandable and controllable (with optional fast-play against AI) is essential for playability.

**Independent Test**: Can be fully tested by toggling Bluff Mode ON vs. OFF during a match, starting a Sequence with a Power-up/Aligner, observing the opponent's response or pass, and watching LIFO resolution update the Arena.

**Acceptance Scenarios**:

1. **Given** Bluff Mode is ON (default) and a priority window opens for the human player with zero reactive cards, **When** the window opens, **Then** the UI displays the priority banner and a clear **Pass** button until the player taps it.
2. **Given** the player toggles Bluff Mode OFF in the HUD, **When** subsequent priority windows occur where the player has no legal reactive cards, **Then** those empty windows auto-pass smoothly without extra taps, while windows where the player *does* have a legal response still pause for player input.
3. **Given** an active LIFO Sequence with one or more cards in the Power Area, **When** viewing the HUD, **Then** the Sequence stack clearly lists each pending effect in activation/resolution order until both players pass.

---

### User Story 4 - Card Inspector, Ark & Column Stack Viewers (Priority: P2)

Because card artwork is clean without printed text, players can tap or hover any visible card (in Hand, Arena Columns, Power Area, or Ark) to open a crisp, readable English Card Inspector displaying the full artwork, card name, category, level, base vs. effective Force, type, civilization, and complete effect text. Players can also tap either player's Ark pile to browse its face-up ordered cards, or tap an Invocation Column stack to inspect all Heroes stacked beneath the Alpha Hero.

**Why this priority**: Without printed text on card PNGs, an instant, legible Card Inspector and public-zone browser are mandatory for players to read effects and verify game state.

**Independent Test**: Can be fully tested by tapping cards across Hand, Columns, Power Area, and Ark on a mobile viewport and verifying accurate English metadata, Force modifier breakdown, and non-blocking dismissal.

**Acceptance Scenarios**:

1. **Given** any visible card in Hand, Arena, or Ark, **When** the player taps/selects it (or long-presses/inspects), **Then** the Card Inspector displays its full artwork, English name, stats, effective Force, and complete card text without clipping.
2. **Given** a Column with multiple stacked Heroes or an Ark with multiple cards, **When** the player opens the stack/Ark viewer, **Then** all cards in that zone are shown in exact Rulebook order and tapping any card previews it in the Card Inspector.

---

### User Story 5 - Mobile-First Touch Layout & Chromium WebView Readiness (Priority: P2)

The entire interface is designed for mobile touchscreens first (usable in Chrome DevTools mobile device emulation without horizontal scrolling or tiny hit targets), keeping text sharp over the 2.5D Arena canvas and ensuring touch targets for cards, dice, Hero's Map quadrants, and phase controls remain comfortable on typical Android phone viewports.

**Why this priority**: The project targets Android WebView via Capacitor after web validation; catching layout or touch ergonomics issues now prevents rework in `003-capacitor-android`.

**Independent Test**: Can be fully tested by opening the running client in Chrome DevTools mobile device mode (both typical phone and tablet dimensions) and completing a full turn with touch events only.

**Acceptance Scenarios**:

1. **Given** a mobile viewport in Chrome DevTools device emulation, **When** playing a match, **Then** all interactive buttons, hand cards, columns, and modals fit within the viewport with zero horizontal overflow and readable typography.
2. **Given** a browser resize or orientation change, **When** the viewport dimensions change, **Then** the 2.5D Arena canvas and HTML overlay adapt proportionally without losing board visibility or breaking click/tap hit areas.

### Edge Cases

- What happens when the player has more than 11 cards in hand at End of Turn? A dedicated discard modal blocks turn completion until the exact number of excess cards is selected and confirmed.
- What happens when a player taps an Alpha Hero during Battle Phase, or a Hero with a Hand/Arena Skill, that has multiple legal actions (e.g., Attack vs. Activate Skill)? A contextual action sheet lets the player pick the intended action before choosing targets.
- What happens when a card artwork PNG is missing or slow to load? A clean fallback frame with card name, level, Force, and category renders immediately so gameplay is never blocked.
- What happens when a player taps "Playable Cards" vs "View-Only" during opponent's turn? Non-legal cards cannot trigger illegal moves, while still remaining inspectable via the Card Inspector.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The client MUST consume the pure rules engine (`@invokation/engine`) strictly through its sanitized `PlayerView`, `getLegalMovesForView` / legal move queries, and `applyMove` / `chooseAIMove` interfaces without duplicating any game rules in UI code.
- **FR-002**: The client MUST render the Arena in a top-down tilted (2.5D) visual perspective displaying both players' 3 Invocation Columns (with stacked level visibility and Alpha Force badges), the shared 2-slot Power Area, Dice Area (Red/Blue values including `<1` removed state and `>6` numeric badge), Deck piles, Arks, Hero's Maps, and player/opponent hands (opponent hand face-down).
- **FR-003**: The client MUST render card artwork from the clean PNG assets paired dynamically with English card names, stats, and effect descriptions from the structured card catalog.
- **FR-004**: The client MUST provide an interactive HUD and modal/prompt flows for all player decisions: Deck Selection, Roll Dice, Target/Column/Slot/Die/Discard selection, Hero's Map 4-Path activation, Phase Advance, Priority Pass, and Match End (Win/Loss/Draw + Rematch).
- **FR-005**: The client MUST display a **Bluff Mode** toggle in the match HUD (defaulting to ON for the human player) that dispatches `SET_BLUFF_MODE` to the engine so the player can switch between full reaction timing and accelerated AI play at any time.
- **FR-006**: The client MUST display a live LIFO Sequence Stack indicator whenever an Activation Sequence is active and a scrollable Match Event Log summarizing recent turns, rolls, invocations, combat, and effects.
- **FR-007**: The client MUST provide a Card Inspector panel and Ark / Column Stack viewers allowing inspection of any visible card's full English text and stats.
- **FR-008**: All UI text, menus, prompts, and card details MUST be presented in English (`en`) using structured localization keys ready for future `es` and `it` support.
- **FR-009**: The interface MUST adapt responsively to mobile viewports and touch input when tested in Chrome DevTools mobile device emulation.

### Key Entities

- **ClientMatchController**: Coordinates the local match session between the human player (`p1`) and the AI opponent (`p2`), managing `MatchState`, `PlayerView` snapshots, paced AI step execution, and UI selection states.
- **ArenaViewportState**: Visual layout and camera/projection state mapping Arena zones (Columns, Power Area, Dice, Decks, Arks, Map, Hand) to interactive 2.5D coordinates and hit targets.
- **InteractionSelectionState**: Tracks the active UI step (`IDLE`, `CARD_ACTION_CHOICE`, `SELECT_COLUMN`, `SELECT_POWER_SLOT`, `SELECT_TARGET_CARD`, `SELECT_DIE_ADJUST`, `DISCARD_EXCESS`, `INSPECT_ZONE`).

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: A human player can start a 1v1 match with either Alpha deck and play a complete game to Win/Loss/Draw against the heuristic AI with zero rule errors or stuck UI states.
- **SC-002**: 100% of implemented Alpha moves (Roll Dice, Invoke Hero, Repair Discontinuous Column, Activate Hero Skill, Activate Power-up/Aligner, Activate Hero's Map Path, Declare Attack, Discard to 11, Pass Priority, Toggle Bluff Mode) are reachable and executable via touch/click in the UI.
- **SC-003**: Toggling Bluff Mode OFF eliminates empty priority pauses in single-player turns while still pausing 100% of the time when the player holds a legal response.
- **SC-004**: Every visible card in Hand, Arena, and Ark can be inspected in under 1 tap/click to read its full English rules text and effective Force without obscuring active confirmation controls.
- **SC-005**: The application renders cleanly at 60fps target on desktop and passes layout/touch usability verification in Chrome DevTools mobile emulation with zero horizontal page overflow.

## Assumptions

- Match persistence across browser refreshes is out of scope for Stage 1 Alpha (`002-arena-ui` runs in-memory local sessions; persistent profiles/decks belong to Stage 2/3).
- Audio SFX/BGM (`@pixi/sound`) and heavy card animations are deferred to Stage 2 (Vertical Slice), though light visual highlights/transitions for clarity are included in Alpha.
- Both `Gladiator's Heart (Alpha)` and `Mage's Wisdom (Alpha)` 38-card decks from `@invokation/engine` are selectable by the player, with the opposite deck (or user's choice) assigned to the AI.
- Native Android `.apk` compilation via Capacitor is scoped to the next feature spec (`003-capacitor-android`), while `002-arena-ui` focuses on Vite + Chrome DevTools mobile WebView parity.
