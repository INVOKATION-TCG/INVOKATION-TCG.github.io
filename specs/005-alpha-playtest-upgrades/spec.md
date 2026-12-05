# Feature Specification: Alpha Playtest Upgrades — Priority Map, Phase Rail, Confirm Popups, Combat VFX, Column Stacks & AI Recovery

**Feature Branch**: `005-alpha-playtest-upgrades`

**Created**: 2026-12-05

**Status**: Draft

**Input**: User description: "Resolve all issues and feature upgrades reported by Juan Manuel Rios in docs/raw/Issues 2_ Alpha PC prototype.docx: (1) initiating Hero's Map Sequences during the opponent's turn when holding priority per Rulebook 13.1 & 13.5.1, (2) clickable card enlargement/read-before-confirm preview popup for Warrior's Path, Merchant Path, and Deck/Ark search modals plus Deck list transparency, (3) vertical 5-phase rail on the left with highlighted active phase, clickable next phase, and misclick confirmation dialog, (4) full Column stack viewer for both own and opponent Columns including mid-Battle attack targets, (5) looped dashed translucent attack arrow during Battle attack declaration and explosion VFX + SFX on Battle defeat, (6) AI post-wipe recovery heuristic fixes plus an optional developer toggle to inspect AI's hand, (7) implement all remaining 25 Stage 2 cards and full 38-card official decks, and (8) render a tiny version + release date badge in a corner (`v0.1.2-alpha · 2026-12-05`)."

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Initiating Hero's Map Sequences During Opponent's Turn on Priority (Priority: P1)

When the active challenger holds priority to start a Sequence during the opponent's Invocation Phase or Respite Phase (for example, immediately after the opponent invokes a Hero, resolves an effect, or requests advancing to the next Phase per Rulebook Section 13.1), the challenger can legally activate an unused quadrant on their own Hero's Map (`q1` Warrior, `q2` Merchant, `q3` Herald, or `q4` Mage) respecting their per-turn limit and unrespondable Special Sequence rules (`Rulebook 2.4` and `13.5.1`).

**Why this priority**: Rulebook Sections `2.4`, `13.1`, and `13.5.1` explicitly permit Hero's Map activations during the opponent's turn whenever a player holds priority at the start of a new Sequence during Invocation or Respite Phases; currently the game restricts Map activations strictly to the turn player's open priority.

**Independent Test**: Simulate an AI/opponent turn entering Invocation or Respite with open response/transition priority held by the player (`Bluff Mode: ON` or post-action), activate an eligible Map quadrant during the opponent's turn, verify the chosen card enters hand, verify opponents still cannot negate/respond in Sequence, and verify priority then passes cleanly back to the opponent inside that window.

**Acceptance Scenarios**:

1. **Given** it is the opponent's Invocation Phase and the human player receives priority after an opponent action or at Phase transition with no active Sequence open, **When** the human player checks their Hero's Map, **Then** all eligible unused Map quadrants highlight and can be activated.
2. **Given** the player activates a Map Path during the opponent's Respite Phase while holding priority, **When** the Map Path resolves, **Then** the chosen card is added to the player's hand without opening a negatable response window, and priority passes to the opponent to respond or continue the phase transition.
3. **Given** it is the opponent's Dice Phase, Battle Phase, or End of Turn, or a Sequence is already active, **When** the player holds priority, **Then** Hero's Map Paths remain locked per Rulebook Section `2.4`.

---

### User Story 2 - Preview-and-Read Popup Before Confirming Deck/Ark Search Choices & Deck Contents Transparency (Priority: P1)

When choosing a card from Deck or Ark search results (including `Warrior's Path`, `Merchant Path`, `Herald Path`, `Mage Path`, `Merchant of Corinth`, `Apprentice Mage`, and similar selectors), clicking a card opens a larger, clearly readable card preview displaying its full artwork, stats, and effect text with explicit `Confirm` / `Back` controls instead of silently executing the move on first click. Players can also view the complete list of cards inside the selected Alpha preset deck before starting or inspecting the match so it is obvious which cards exist in the Stage 1 Alpha subset versus Stage 2.

**Why this priority**: Juan reported that grid tiles inside Warrior's Path and Merchant Path were too small to read comfortably and added the card immediately on first tap, and also noted confusion about Stage 2 vs already-drawn Power-ups/Aligners missing from `Merchant Path`.

**Independent Test**: Trigger `Warrior's Path`, `Merchant Path`, and `Apprentice Mage`, click any candidate card in the search grid, confirm a large crisp preview opens with readable rules text, press `Back` to return to the pool unchanged, then re-open and press `Confirm` to complete the selection. Also open the Alpha Deck List preview from the Deck Menu and confirm all 38 cards are listed cleanly.

**Acceptance Scenarios**:

1. **Given** a search modal (`Warrior's Path`, `Merchant Path`, `Herald Path`, `Mage Path`, `Merchant of Corinth`, or `Apprentice Mage`) is open, **When** the player clicks any candidate card, **Then** a large legible card-preview step appears before the card is added/selected, showing full stats and readable rules text.
2. **Given** the player is viewing the large preview popup of a searched card, **When** they click `Back` (or cancel), **Then** they return to the full card pool without modifying hand or deck state.
3. **Given** the player is viewing the large preview popup of a searched card, **When** they click `Confirm` (or `Continue` if secondary options like die alignment or column choice remain), **Then** the card selection proceeds cleanly to completion.
4. **Given** a player is on the Deck Menu, **When** they inspect an Alpha deck's card list, **Then** they can see every card and copy count included in that 38-card Alpha deck alongside a clear note indicating Stage 2 cards are not yet in the Alpha deck.

---

### User Story 3 - Left-Side 5-Phase Tracker Rail, Interactive Next Phase & Phase Confirmation Dialog (Priority: P1)

During any match, a vertical Phase Tracker on the left edge of the Arena displays all five turn phases in order (`Dice Phase`, `Invocation Phase`, `Battle Phase`, `Respite Phase`, `End of Turn`), highlights the currently active phase, highlights which upcoming phase is next available, allows the turn player to click either the highlighted Next Phase in the rail or the `Next Phase` button, and opens a confirmation modal (e.g., `"Confirm Battle Phase?"` / `"Proceed to Battle Phase?"`) to prevent accidental phase skips.

**Why this priority**: Testers requested clear at-a-glance phase visibility matching competitive TCG digital clients and explicit confirmation before advancing phases so a single misclick never forfeits invocations or battle attacks, while preserving Rulebook `13.1` opponent priority windows before transition completion.

**Independent Test**: Play from Dice Phase through End of Turn, confirming the left phase rail updates active highlight at each step, verifying clicking the upcoming phase (either on the left rail or via the action dock button) displays the phase-specific confirmation popup, verifying cancelling leaves the phase unchanged, and verifying confirming initiates the Rulebook `13.1` phase-transition window cleanly.

**Acceptance Scenarios**:

1. **Given** a match is active in any turn phase (`Dice`, `Invocation`, `Battle`, `Respite`, or `End of Turn`), **When** viewing the Arena screen, **Then** all 5 phases are listed on the left edge with the current phase highlighted and the upcoming transition clearly indicated.
2. **Given** the turn player can advance from the Invocation Phase (`priority` open, after Dice Phase roll), **When** the player clicks `Battle Phase` in the left phase rail or clicks the `Next Phase` button, **Then** a confirmation dialog asks `"Confirm Battle Phase?"` before sending the transition.
3. **Given** the confirmation dialog is open, **When** the player cancels, **Then** the match stays in the current phase with zero priority or turn changes; when they confirm, the opponent receives Phase Transition priority per Rulebook `13.1`.
4. **Given** the turn player has NOT yet rolled dice in `Dice Phase`, or it is the opponent's turn/priority, **When** inspecting the left phase rail, **Then** the next phase item is non-interactive until legal to advance.

---

### User Story 4 - Full Column Stack Inspection for Own and Opponent Columns (Priority: P2)

Clicking a dedicated Column stack trigger or the `View Column Stack` option on any occupied Column (whether owned by the player or opponent, at any time—including while selecting an attack target in Battle Phase) displays all Heroes stacked in that Column in order from the top Alpha Hero down to the base Level 1 Hero, with interactive card enlargement for each Hero.

**Why this priority**: Currently the top Alpha Hero covers the Column slot hit area, making it impossible to see Heroes underneath an Alpha (especially when inspecting an opponent target Column before committing an attack or verifying stacked levels).

**Independent Test**: Build multi-Hero Columns (`Lv1 → Lv2 → Lv3`) on both player and AI sides, click the Column stack control on an occupied AI Column (both in idle priority and mid-`DECLARE_ATTACK` targeting) and on own Column, and confirm all stacked Heroes (`Lv3`, `Lv2`, `Lv1`) render clearly inside the stack inspector modal without triggering an unintended attack.

**Acceptance Scenarios**:

1. **Given** a Column contains two or more stacked Heroes (`Lv1`..`LvN`), **When** the player clicks the Column stack badge (or clicks `View Column Stack` inside a zoomed Arena card), **Then** a modal opens showing every Hero in that Column ordered from top Alpha Hero down to base Level 1 Hero.
2. **Given** the player is in the Battle Phase choosing an attack target against an enemy Column, **When** they click that enemy Column's stack badge, **Then** they inspect every hidden Hero beneath that enemy Alpha Hero without declaring the attack until they explicitly tap the Alpha target.

---

### User Story 5 - Attack Declaration Targeting Arrow & Battle Defeat Explosion Animation/Audio (Priority: P2)

When an Alpha Hero declares an attack and enters the Pre-Attack Sequence window, an animated translucent dashed targeting arrow loops smoothly from the attacking Alpha Hero to the targeted defender Hero until the attack resolves or is cancelled. Whenever a Hero falls in Battle, a visual explosion effect (shockwave and particle burst) plays at that Hero's Column together with an explosion sound effect.

**Why this priority**: Makes Battle Phase timing crystal clear—visually showing which two Heroes are about to clash during the pre-attack Sequence window and giving unmistakable kinetic/audio feedback when combat destroys a Hero.

**Independent Test**: Enter Battle Phase, declare an attack with a stronger Alpha Hero against a weaker enemy Alpha Hero, pause in `PRE_ATTACK` priority (`Bluff Mode: ON`) to confirm the looped translucent dashed arrow animates between attacker and defender, then pass priority to resolve combat and confirm the defeat explosion animation and explosion audio fire on the fallen Hero's Column.

**Acceptance Scenarios**:

1. **Given** either player declares an attack and the match pauses in the Pre-Attack window, **When** rendering the Arena, **Then** an animated looped translucent dashed arrow connects the attacking Hero to the defender Hero on the board.
2. **Given** combat resolves and an Alpha Hero falls to the Ark in battle, **When** the fall event triggers, **Then** an explosion visual effect plays at the defeated Hero's Column position accompanied by the explosion sound effect (respecting mute state).

---

### User Story 6 - AI Recovery Intelligence After Column Wipe & Developer Opponent-Hand Debug Viewer (Priority: P2)

The AI opponent recovers intelligently when its Columns are destroyed—preserving low-level starter Heroes and Red-lowering Aligners during end-of-turn hand-limit discards, activating helpful search/alignment tools (`Apprentice Mage` Skill, `Merchant of Corinth`, `MERCHANT` Map for Red Aligners, and strictly Red-decreasing Aligner directions) instead of skipping 5+ turns passively—while a dedicated Developer debug toggle lets testers inspect the AI opponent's current hand cards cleanly during local VS-AI sessions.

**Why this priority**: Juan observed the AI failing to invoke for 5+ consecutive turns after a Column wipe and had no way to see whether the AI held unplayable high-level cards or missed a legal recovery play.

**Independent Test**: Run automated AI recovery simulations starting from empty AI Columns with mixed high/low hands, Red > 1 rolls, and 12-card discard decisions—verifying AI never raises Red when blocked, never discards its last Lv1 starter Hero when Columns are empty, and utilizes `Merchant of Corinth`, `Apprentice Mage`, and `HERO MAP` effectively—plus verify the Developer AI Hand Reveal toggle displays AI's hidden hand only when explicitly enabled in local play.

**Acceptance Scenarios**:

1. **Given** AI's Columns are all empty, it rolled a high Red Die (`Red > 1`), and holds a Red-lowering Aligner (`Unicorn's Gift`, `Trident of Alignment`, `Between Two Rivers`) or `Apprentice Mage` (when `Red === 2`), **When** evaluating its Invocation move, **Then** AI selects a move that lowers Red toward `1` (never a move that increases Red or flips `Red = 1` to `6`), invokes an available Lv1 Hero, or uses `Merchant of Corinth` / `HERALD` / `MAGE` paths constructively.
2. **Given** AI ends a turn with 12+ cards in hand (`DISCARD_TO_LIMIT`) while its Columns are empty or sparse, **When** choosing which cards to discard, **Then** AI discards redundant high-level / duplicate copies first while preserving Lv1–Lv2 starter Heroes and Red-lowering Aligners.
3. **Given** a local VS-AI match in the client, **When** a developer enables the `Dev: Reveal AI Hand` debug toggle, **Then** the opponent's hand cards become inspectable on the Arena and in a read-only hand drawer; when toggled OFF (default), AI hand cards remain completely face-down and hidden.

---

### User Story 7 - Full 62-Card Catalog & Official Preset Decks (Priority: P1)

All remaining 25 cards from `Gladiator's Heart` and `Mage's Wisdom` (`GLHEIT0003`, `0004`, `0011`, `0014`, `0023`, `0025`, `0028`, `0032`, `0035`, `0036`, `0037`, `0038`; `MAWIEN0002`, `0014`, `0015`, `0016`, `0017`, `0018`, `0019`, `0024`, `0026`, `0027`, `0028`, `0033`, `0034`)—plus `Gladiator's Manica` (`GLHEIT0034`) Ark draw/discard trigger—are faithfully implemented per `cards.csv` and official Rulebook sections, bringing the entire 62-card catalog to `alphaImplemented: true` and unlocking the full official 38-card decks `gladiators-heart` and `mages-wisdom` in the Deck Menu and AI matches.

**Why this priority**: Including all remaining cards resolves Juan's confusion about missing Merchant/Spell/Gladiator cards in `Merchant Path` and `Warrior's Path` completely, giving playtesters the authentic complete decks in `v0.1.2-alpha`.

**Independent Test**: Build `cards.json` confirming zero `alphaImplemented: false` entries, play both `gladiators-heart` and `mages-wisdom`, run dedicated Vitest specs for all 25 newly implemented card effects + `GLHEIT0034` Ark trigger, and execute 50 seeded full-deck AI vs AI simulations without invariant errors.

**Acceptance Scenarios**:

1. **Given** `gladiators-heart` and `mages-wisdom` are selectable in the Deck Menu and set as default VS-AI decks, **When** a player inspects `"View Deck Cards"` or activates `Merchant Path` / `Warrior's Path`, **Then** all 16 Merchant/Spell cards and all Gladiator traps/weapons are present and legally playable.
2. **Given** any of the 25 newly implemented Hero Skills, Power-ups, Aligners, or `Gladiator's Manica` triggers (`POST_FALL`, `PRE_ATTACK`, Hand/Ark triggers, permanent turn effects, multi-shuffle `Merchant of Acalan`), **When** activated per rule conditions, **Then** the engine enforces every targeting, Sequence, cost-at-resolution (`13.4.1`), and state cleanup rule accurately.

---

### Edge Cases

- What happens if a player activates a Hero's Map Path during the **opponent's** Invocation Phase just as the opponent declares Phase Transition (`Invocation -> Battle`), leaving all 3 player Columns empty? The player can use a Map Path, priority returns to the turn player inside that `PHASE_TRANSITION` window, and after passing, the Battle Phase begins (or the challenger could even activate a 2nd Map Path if another priority window opens before Battle Phase actually starts).
- What happens if all eligible cards in a `Warrior's Path` or `Merchant Path` pool have the same card name (e.g., multiple copies of `Merchant of Corinth`)? Clicking any tile opens the large readable preview card and displays `Confirm Selection`; cancelling returns cleanly without modifying state.
- What happens when `Merchant of Corinth`, `Apprentice Mage`, `Herald of Ego`, or `Gladiator Makarunga` triggers a 2-step choice (pick card in preview -> pick die alignment or Column)? The preview dialog lets the player inspect the card full-size and then either click `Confirm` (1-step) or `Choose Options ->` (2-step) without extra redundant clicks.
- What happens when `Dice Phase` has not rolled dice yet and the player clicks `Invocation Phase` in the left Phase Rail? The button stays disabled with no confirmation popup because dice must be rolled first.
- What happens when two Heroes with **equal Force** battle and neither falls, or when `Gladiator's Manica` prevents a Hero from falling? No defeat explosion plays because zero Heroes fell in Battle (`fallIds.length === 0`).
- What happens when a player opens the **Column Stack** popup during Battle targeting for a single-card Column vs a 7-card Column? All stacked Heroes (`Top Alpha` -> `Lv1`) appear clearly sorted from top Alpha down, and clicking any card inside enlarges it cleanly for reading without firing an attack.
- What happens when `Dev: Reveal AI Hand` is OFF in standard matches vs unit tests verifying `PlayerView` privacy? Engine `getPlayerView(state, 'p1')` MUST continue stripping `opponent.hand` and `opponent.deck` in `player-view.test.ts` with ZERO privacy regressions; the Dev AI Hand inspector operates purely via an explicit client dev flag on local single-player VS-AI matches.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The rules engine MUST permit `ACTIVATE_MAP_PATH` whenever the player holds priority (`priority.kind === 'NONE'` as turn player OR non-empty priority such as `POST_ACTION`, `PHASE_TRANSITION`, `PRE_ATTACK`, `POST_FALL`, `TRIGGER_WINDOW` as either player), no Sequence is active, the current phase is `INVOCATION` or `RESPITE`, and Hero's Map turn/Challenge/zone eligibility rules are satisfied (`Rulebook 2.4`, `13.1`, `13.5.1`).
- **FR-002**: After resolving a Hero's Map Special Sequence during an open priority window (such as `PHASE_TRANSITION` or `POST_ACTION`), priority MUST pass to the opponent within the appropriate window so no phase transition is lost or skipped (`Rulebook 13.5.1`).
- **FR-003**: Clicking any card inside a visual search/pool selector (`SELECT_CARD_POOL` for Warrior's Path, Merchant Path, Herald Path, Mage Path, Merchant of Corinth, Apprentice Mage, Makarunga, Heralds, or Trident discard) MUST first present a large, easily readable card preview showing full artwork, stats, and rules text with explicit `Confirm` (or `Next: Options`) and `Back` actions before applying any game-state mutation.
- **FR-004**: The Deck Selection screen MUST include an accessible Alpha Deck List viewer displaying every card and copy quantity contained in the selected 38-card Alpha deck (`gladiators-heart-alpha` / `mages-wisdom-alpha`) and noting clearly which Stage 2 cards are excluded from Stage 1 Alpha decks.
- **FR-005**: The Match HUD MUST display a vertical 5-phase rail on the left listing `Dice Phase`, `Invocation Phase`, `Battle Phase`, `Respite Phase`, and `End of Turn` in order, highlighting the active phase and indicating when the next phase can be entered.
- **FR-006**: Clicking either the clickable Next Phase entry in the left phase rail or the `Next Phase` dock button MUST open a confirmation dialog (e.g., `"Confirm Battle Phase?"`) before executing the phase transition (`ADVANCE_PHASE`).
- **FR-007**: Occupied Invocation Columns for both players MUST provide a direct clickable Column Stack trigger (`COL N (count)`) accessible even when an Alpha Hero covers the card slot and even while choosing an attack target, plus a `View Column Stack` control inside Arena card zoom, displaying all Heroes in that Column ordered from top Alpha down to base level.
- **FR-008**: While `priority.kind === 'PRE_ATTACK'` with a pending attack target, the Arena renderer MUST display a continuous looped translucent/dashed animated arrow pointing from the attacking Alpha Hero to the defending Alpha Hero.
- **FR-009**: Whenever one or more Heroes fall in battle, the Arena renderer MUST trigger an explosion visual effect at the fallen Hero's Column coordinates synchronized with an explosion audio effect (`sfx-explosion.wav`, honoring global mute settings).
- **FR-010**: The heuristic AI MUST evaluate Red-die fixing directionally (only selecting Red modifiers that reduce Red toward `1` when blocked, never raising Red or flipping `Red === 1`), preserve low-level starter Heroes and Red-lowering Aligners when discarding down to 11 cards at End of Turn, and leverage `Merchant of Corinth`, `Apprentice Mage`, and Hero's Map paths constructively rather than burning all Map Paths unconditionally on Turn 1.
- **FR-011**: The client MUST provide an opt-in Developer `Show AI Hand` debug toggle during local VS-AI play (disabled by default) that reveals AI hand card faces/details on demand without altering `getPlayerView` hidden-information guarantees used by tests and future PvP synchronization.
- **FR-012**: The engine MUST implement all 62 cards across `Gladiator's Heart` and `Mage's Wisdom` (including all 25 previously deferred Stage 2 cards and `GLHEIT0034` Ark draw/discard trigger), mark all 62 cards `alphaImplemented: true` in `cards.json`, and enable full official decks (`gladiators-heart` & `mages-wisdom`) in the client Deck Menu.
- **FR-013**: The client UI MUST display a discreet, ultra-compact corner version and release date stamp (`v0.1.2-alpha · 2026-12-05`) anchored safely without obstructing gameplay controls or touch targets.

### Key Entities

- **Priority-Scoped Map Sequence**: Rule state allowing `ACTIVATE_MAP_PATH` on either player's turn during `INVOCATION` or `RESPITE` whenever the acting player holds Sequence-initiation priority, preserving post-resolution `PHASE_TRANSITION` / `POST_ACTION` return priority.
- **Search Card Preview Step**: Intermediate UI selection state holding the inspected candidate card inside `SELECT_CARD_POOL` so players enlarge and read the card before executing `pickCardFromPool`.
- **Phase Tracker & Confirmation State**: Left-hand UI representation of the 5 turn phases paired with a confirmation prompt state holding the pending target phase label before dispatching `ADVANCE_PHASE`.
- **Combat VFX & SFX Events**: Transient visual arrow (`pendingAttack`) and defeat explosion (`fallEvent`) metadata tracked by the Arena scene for smooth 60fps animation.
- **Local Developer Debug Overlay State**: Client-only boolean flag enabling VS-AI hand inspection from local debug snapshot without modifying sanitized `PlayerView` engine projections.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Automated engine tests confirm a non-turn player holding priority in opponent's `INVOCATION` or `RESPITE` Phase (`POST_ACTION` and `PHASE_TRANSITION`) can activate eligible Hero's Map Paths (`q1`–`q4`) and that priority returns accurately per Rulebook `13.5.1`.
- **SC-002**: Automated client tests confirm selecting a card inside `SELECT_CARD_POOL` opens a read-before-confirm preview (`INSPECT_POOL_CARD` / preview step) where `Back` restores the pool cleanly and `Confirm` completes the selection without unintended 1-click moves.
- **SC-003**: Left phase rail accurately tracks all 5 turn phases across full turn cycles, and advancing phase via either left rail or dock requires explicit confirmation dialog approval before `ADVANCE_PHASE` runs.
- **SC-004**: Clicking any occupied Column's stack badge (`p1` or `p2`) opens the complete Alpha-to-Lv1 Hero list even during `SELECT_ATTACK_TARGET` without accidentally firing an attack.
- **SC-005**: AI empty-column recovery diagnostic across 50 simulated matches achieves significant reduction in avoidable dead-hand skips (zero `Red`-increasing blunder moves and zero discarding sole Lv1 Heroes when Columns are empty), with all existing 50-match stress tests completing within normal bounds.
- **SC-006**: 100% of `pnpm -r typecheck`, `pnpm -r test` (zero `player-view` opponent leaks), production Vite build, GitHub Pages deploy, and Capacitor Android APK build succeed cleanly.

## Assumptions

- **Merchant Path Deck Composition (`image1.png`)**: Verification of [decks.json](file:///d:/Games/INVOKATION-TCG.github.io/packages/engine/src/data/decks.json) and [cards.json](file:///d:/Games/INVOKATION-TCG.github.io/packages/engine/src/data/cards.json) originally explained why 12 Stage 2 cards were excluded from `mages-wisdom-alpha`. With US7 implementing all 25 remaining Stage 2 cards in this release (`v0.1.2-alpha`), both full official 38-card decks (`gladiators-heart` & `mages-wisdom`) are now playable directly alongside the `-alpha` presets.
- Engine `getPlayerView` hidden-information sanitization (`packages/engine/src/core/player-view.ts`) MUST remain strict so future PvP security guarantees are never weakened; the optional `Dev: Reveal AI Hand` viewer reads from the local VS-AI controller only when the local user explicitly enables Developer mode.
- The synthesized explosion audio effect (`sfx-explosion.wav`) is a provisional procedural WAV for Stage 1 Alpha, to be replaced with final mastered audio alongside other SFX/BGM in Stage 2.
