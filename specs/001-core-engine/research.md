# Phase 0 Research: Core Rules Engine & Card Data (`001-core-engine`)

## 1. Monorepo Package Manager & Workspace Layout
- **Decision**: Use `pnpm` workspaces (`pnpm-workspace.yaml`) with `packages/engine` (`@invokation/engine`) and `apps/client` (`@invokation/client`, scaffolded in `002-arena-ui`).
- **Rationale**: `pnpm` v12.3.4 is installed locally, handles monorepo workspace linking (`workspace:*`) cleanly on Windows without duplicate `node_modules`, and prepares Stage 3 (`apps/server`) to depend directly on `@invokation/engine`.
- **Alternatives considered**: `npm workspaces` (works, slightly slower symlink/hoisting semantics on Windows), single-package `src/` (rejected by Constitution Principle II).

## 2. Custom Pure Engine vs. `boardgame.io` Dependency
- **Decision**: Build a custom zero-dependency pure TypeScript engine inside `packages/engine` adopting `boardgame.io`'s architectural model (`G` JSON-serializable state, pure `moves`, `phases`, priority/sequence `stages`, `playerView`, seeded PRNG `mulberry32`) + `typedeck`-inspired collection helpers (`drawTop`, `shuffleSeeded`, `removeById`, `pushTop`).
- **Rationale**: `boardgame.io` bundles client transport, Svelte/React assumptions, and turn-order rigidity that conflicts with INVOKATION™ TCG's mid-phase priority handoffs, pre-roll Aligner windows, and LIFO Activation Sequences with a shared 2-slot Power Area. A custom pure engine is ~10x smaller, runs identically in Vitest, browser, and Node WebSocket server, and enforces strict immutability.
- **Alternatives considered**: Using `boardgame.io` directly (rejected: awkward nested `activePlayers` stages for LIFO Power Area slot stacking and pre-roll opponent Aligner windows).

## 3. Card Data Pipeline & Asset Mapping (`data/raw/` → `cards.json`)
- **Decision**: Create a build/validation script (`packages/engine/scripts/build-cards.ts`) that parses the two CSVs in `data/raw/` into normalized JSON (`packages/engine/data/cards.json` and `packages/engine/data/decks.json`), fixing known source discrepancies and mapping artwork filenames cleanly.
- **Findings from inspecting `data/raw/` and `assets/`**:
  - `Gladiators Heart.csv` has 35 rows totaling 38 deck cards (plus `MAWIEN0035` Hero's Map marked `THIS IS NOT A CARD`).
  - `Mages Wisdom.csv` has 33 rows totaling 38 deck cards (plus `MAWIEN0035` Hero's Map).
  - Source CSV contains minor typos to normalize at import time: `"Heerald (HRA)"` → type `HRA`, `"each timer"` / minor punctuation preserved in text or normalized cleanly, and `MAWIEN####` codes map to `MAWIIT####.png` artwork files inside `assets/Mage_s Wisdom Deck/` (e.g., `MAWIEN0001` → `MAWIIT0001.png`) when no `MAWIEN####.png` exists.
  - All PNGs in `assets/` are clean artwork without baked-in text, so card UI renders text dynamically from `cards.json` (`en`).
- **Alternatives considered**: Hand-maintaining JSON without CSV parsing (rejected: error-prone and violates single source of truth from `data/raw/`).

## 4. Minimal Representative Alpha Card Subset
- **Decision**: Normalize **all** ~60 unique cards from both CSVs into `cards.json` (data layer), while implementing **effect scripts and playable Alpha test decks (38 cards each)** for a representative subset of **20 unique cards** covering every Rulebook mechanic:
  - **Vanilla Heroes (Lv1–Lv8 progression for both decks)**:
    - *Gladiator's Heart*: `GLHEIT0008` (Chained Slave, Lv1, 8F), `GLHEIT0009` (Lion Cub, Lv1, 9F), `GLHEIT0006` (Captive Beasts, Lv2, 19F), `GLHEIT0005` (The Gladiator and the Tiger, Lv3, 24F) + scaled Lv4–Lv8 vanilla/playable bridge or subset heroes so Lv8 win condition is reachable. *(Note: in Gladiator's Heart CSV, Lv4–Lv8 Heroes all have Skills; we will implement a clean Lv4–Lv8 chain using real Gladiator/Mage heroes so both Alpha decks can legally reach Lv8!)*
    - *Mage's Wisdom*: `MAWIEN0005` (Wandering Mage, Lv1, 6F), `MAWIEN0006` (Fairy of the Glade, Lv1, 7F), `MAWIEN0007` (Mage of the Veiled Path, Lv2, 18F), `MAWIEN0011` (Druid of the Mist, Lv4, 38F), `MAWIEN0012` (Sage of the Ancient Runes, Lv6, 57F), `MAWIEN0013` (Druid of the Ancestral Forest, Lv8, 80F).
  - **Skill Heroes (Hand, Arena, Ark/Battle Triggers, Ownership vs Command)**:
    - `GLHEIT0010` Dungeon Serpent (Lv1, 3F, Arena: on fall in battle, destroy attacker)
    - `GLHEIT0007` Short Sword Recruit (Lv2, 13F, Arena: on fall in battle, draw 1)
    - `GLHEIT0030` Gladiator Lacertus (Lv2, 10F, Arena: when opponent invokes, send self to Ark to destroy invoked Hero)
    - `GLHEIT0029` Gladiator Raptus (Lv3, 20F, Arena: once per turn halve an Alpha Hero's Force until End of Turn)
    - `GLHEIT0022` Herald of Ego (Lv4, 0F, Arena: invoke from own Ark with +8F, lock column invocations this turn)
    - `GLHEIT0027` Gladiator Makarunga (Lv5, 43F, Arena: on defeat Hero in battle, invoke Roman Beast/Warrior from deck)
    - `GLHEIT0001` Gladiator Lionheart (Lv6, 56F, Arena: align Blue Die ±4)
    - `GLHEIT0026` Gladiator Ursarius (Lv7, 64F, Hand: discard to double Force of all own Alphas until End of Turn)
    - `GLHEIT0024` Gladiator Magnus Ippolito (Lv8, 76F, Hand: once per turn reveal, shuffle 2 Gladiators, draw 3)
    - `MAWIEN0001` Apprentice Mage (Lv3, 22F, Hand: once per turn add Lv1 Celtic Hero from deck + align ±1)
    - `MAWIEN0021` Herald of Light (Lv3, 0F, Arena: invoke from own Ark, total restriction: cannot attack this turn)
    - `MAWIEN0022` Herald of Peace (Lv5, 0F, Arena: invoke Hero from Challenger's Ark to own Column — exercises Ownership vs Command!)
    - `MAWIEN0023` Herald of Chaos (Lv7, 0F, Arena: add 2 Heroes from own Ark, 1 to own hand and 1 to Challenger's hand)
  - **Power-ups (Permanent, Non-permanent, Negation, Total vs Partial Restrictions)**:
    - `GLHEIT0002` Gladiator's Frusta (Permanent: +5F and 2 attacks/Battle Phase to Roman Hero)
    - `GLHEIT0034` Gladiator's Manica (Permanent: once/turn Roman Hero cannot fall in battle; on sent to Ark draw 1 then discard 1)
    - `GLHEIT0020` Not a Chance (Non-permanent: negate & destroy card in Arena; total restriction: cannot Invoke this turn)
    - `MAWIEN0030` Veto Power (Non-permanent: negate Power-up or Aligner underneath in Power Area)
    - `MAWIEN0025` Merchant of Corinth (Non-permanent: add Lv1 Hero from deck to hand)
    - `MAWIEN0029` Merchant of Manching (Non-permanent: draw 2, Challenger draws 1)
    - `MAWIEN0020` Harnessing Chance (Permanent: if all own Alphas have no Skill, Challenger cannot declare attacks)
  - **Aligners (Pre-roll opponent declaration, `<1`, `>6`, Flipping)**:
    - `MAWIEN0031` Unicorn's Gift (Set a Red Die to 1)
    - `MAWIIT0036` Between Two Rivers (Align a die ±2)
    - `MAWIEN0032` Trident of Alignment (Discard 1, Align a die ±3)
    - `GLHEIT0018` Flipped Destiny (Flip Red and Blue dice to opposite faces)
  - **Hero's Map**:
    - `MAWIEN0035` The Hero's Map (all 4 Paths: Warrior, Merchant, Herald, Mage).
- **Rationale**: Implementing these ~25 real cards gives both Alpha decks a complete Lv1→Lv8 curve using actual cards from `data/raw/` while exercising every rulebook edge case (Hand/Arena/Trigger skills, Ownership vs Command via Herald of Peace, total vs partial restrictions via Not a Chance / Herald of Light, Permanent covering/replacement, Veto Power LIFO negation, die flipping and `<1`/`>6` clamping). Remaining ~40 cards are flagged `alphaImplemented: false` in the registry and scheduled for Stage 2.

## 5. Priority & Activation Sequence State Machine
- **Decision**: Model priority and LIFO Sequences explicitly inside `MatchState.priority` and `MatchState.sequence` rather than implicit callbacks.
- **Flow**:
  1. When `sequence` is empty, `priorityPlayerId` holds the right to perform an Action or pass phase/window.
  2. When a player performs an Action that grants a reaction window (e.g., Phase End, Invocation, Attack Declaration, Fall in Battle, or Pre-Roll Dice Window), `pendingWindow` opens with `priorityPlayerId` assigned to the challenger.
  3. **Explicit Priority Windows (Bluff Support)**: Priority windows NEVER auto-pass even when the priority holder has zero legal responses; the engine always requires an explicit `PASS_PRIORITY` move so pure bluffing is supported from Alpha onward.
  4. **Resolution-Time Costs (Rulebook 13.4.1)**: Card discards and self-Ark costs (e.g., `Gladiator Lacertus`, `Trident of Alignment`) are executed during **resolution** (only if the effect is not negated), not at activation time.
  5. **Force Modifier Scopes**: Modifiers track explicit duration (`UNTIL_END_OF_TURN`, `WHILE_ALPHA` for effects like `Herald of Ego`'s +8F, or `PERMANENT_IN_ARENA`).
  6. When a player activates a Skill, Power-up, or Aligner, a `SequenceEntry` is pushed onto `sequence.stack`, and `priorityPlayerId` switches to the other player (`passedPlayers = []`).
  7. If a player passes while `sequence` is non-empty, they are added to `passedPlayers`; once both pass consecutively, `sequence` enters `resolving` state and pops/resolves from top (last activated) to bottom (first activated).
  8. Hero's Map Path activations set `sequence.unrespondable = true` and resolve immediately without challenger response, then grant normal post-Sequence priority to the challenger.
- **Rationale**: Explicit finite-state priority makes async human prompts (in `002-arena-ui`) and PvP WebSocket turns (in Stage 3) trivial because the engine pauses deterministically at every decision point and returns the exact `LegalMoveDescriptor[]` for `priorityPlayerId`.

## 6. Heuristic AI Strategy
- **Decision**: Implement `chooseAIMove(view: PlayerView, seed?: number): Move` as a pure, stateless scorer over `getLegalMoves(view)`:
  1. During Dice Phase pre-roll window: pass unless holding an offensive Aligner when opponent has high columns (keep simple for Alpha).
  2. During Invocation Phase: if Red Die blocks Lv1 on empty columns and AI holds `Unicorn's Gift` / `Between Two Rivers` / `Flipped Destiny` that fixes it, play Aligner; otherwise use Hero's Map if stuck without Lv1/next level; otherwise invoke the Hero that advances the highest-level Column (especially Lv8 winning move!).
  3. During Battle Phase: attack only when `attacker.effectiveForce > defender.effectiveForce` (or if defender has lower Force and destroys a higher-level column threat), never self-attack unless advantageous.
  4. During Sequence response window: play `Veto Power` / `Not a Chance` only against opponent effects when available, otherwise `PASS_PRIORITY` immediately to prevent infinite loops.
  5. Always falls back to `PASS_PRIORITY` / `ADVANCE_PHASE` / `DISCARD_TO_LIMIT` so every match terminates cleanly.
