# INVOKATION™ TCG — Staged Product Backlog

> **Last Updated:** 2026-12-08  
> **Current Status:** Internal Alpha (`v0.1.2-alpha`, all 62 cards from `Gladiator's Heart` + `Mage's Wisdom` implemented in `@invokation/engine` and Web/Android client).  
> **Source Vision:** Stage 2 Campaign, Decks & Systems Proposal + Dec 7, 2026 team sync agreements.

This backlog organizes development incrementally following the project's **Scrum** workflow:
- **Current Sprint (`Pre-Stage 2`):** Internal Alpha polish & closure before opening progression and story mode.
- **Stage 2A:** Avatars, Tree Guardian Tutorial, Deck Builder, and XP / *Aureas* progression foundation.
- **Stage 2B:** Story Mode — Act I (*The Awakening & Now or Never! Tournament*), per-deck Arenas, and Wave 1 of new decks.
- **Stage 2C:** Story Mode — Act II (*The New Season*), full cultural deck catalog, Tactical Puzzles, and Offline Roguelike Mode.
- **Stage 3+ (Future / Post-Alpha):** Authoritative Online PvP, full *play-to-progress* (zero *pay-to-win*) economy, and Google Play release.

---

## Area & Tag Legend

| Tag | Primary Scope |
| :--- | :--- |
| `[Engine]` | Pure TypeScript rules engine (`packages/engine`), cards, heuristic AI, and Vitest suite. |
| `[Client/UI]` | Preact + PixiJS v8 UI (`apps/client`), animations, HUD, dialogues, and `@pixi/sound` audio. |
| `[Assets/Art]` | WebP illustrations, Arenas, Avatars, **Visual Bible**, and graphic design. |
| `[Audio]` | 3-stage progressive music and final SFX. |
| `[L10n]` | External text strings and localization (`EN` / `ES` / `IT`). |
| `[QA/Android]` | Android APK (`io.invokation.tcg`) validation, seeded testing, and issue reporting. |

---

## Current Sprint: Pre-Stage 2 — Internal Alpha Closure & Polish

> **Goal:** Stabilize and polish the Internal Alpha to match the official *Rulebook* before building progression and campaign layers.

- [ ] **`PRE-01` [Engine][Client/UI] Opening turn-order dice roll before initial card deal**
  - **Rule (Rulebook 3.1–3.2):** Both players roll their dice and decide who goes first *before* drawing/dealing the 8 starting cards.
  - **Acceptance Criteria:** Update state machine in `@invokation/engine`, adjust Turn 0 dealing animation in `apps/client`, and cover with Vitest tests.
- [ ] **`PRE-02` [Assets/Art][Engine][Client/UI] Upload and implement Deck 3: *Amazons (`AMZ`)* — "The Golden Tide"**
  - **Scope:** Upload optimized WebP artwork to `assets/`, add CSV/definitions to `data/raw/`, implement card abilities (*Toy Soldier*, *Little Amazon*, *Toy Bazooka*, *Return from Beyond*, *Ace Golden Amazon Archer*, etc.), and add rule tests + seeded AI simulations.
- [ ] **`PRE-03` [Client/UI] Readable AI turn pacing & delays**
  - **Scope:** Add configurable pauses (`delay`) between consecutive AI actions and short on-screen callouts so players can follow every Invocation, Power-up, Aligner, or attack without instant bursts.
- [ ] **`PRE-04` [Client/UI] Trade Gothic typography standard & board visual clarity**
  - **Scope:**
    - Consolidate **Trade Gothic** for titles and descriptions **with bold removed on description text**.
    - Highlight playable cards with a **distinct glow** instead of dimming unavailable cards with shadows.
    - Replace the exhausted-path checkmark (`✓`) on the *Hero's Map* with a **cross (`✕`)** (see #1).
    - Keep column labels and deck counter hints visible to guide new players.
- [ ] **`PRE-05` [L10n] Externalize UI strings & initial AI-assisted translation (`EN` / `ES` / `IT`)**
  - **Scope:** Extract client UI copy into external localization files, generate initial AI-assisted translations, and send to Juan for terminology review.
- [ ] **`PRE-06` [Audio][Client/UI] 3-stage progressive music (internal Alpha evaluation)**
  - **Scope:** Integrate 3 dynamic music layers/tracks driven by the highest Column level on board (**Lv1–3** Foundations, **Lv4–6** Ascent, **Lv7–8** Victory Threshold) for internal Alpha testing.
- [ ] **`PRE-07` [QA/Android] Android APK (~17 MB) playtest cycle**
  - **Scope:** Validate installation, touch responsiveness, card legibility, and rules on real Android devices, logging issues via `.github/ISSUE_TEMPLATE/`.

---

## Stage 2A — Avatars, Tutorial, Deck Builder & Base Progression

> **Goal:** Evolve the standalone match prototype into a complete game loop with guided onboarding, deck customization, and visual progression.

- [ ] **`2A-01` [Client/UI][Assets/Art] Character Avatar system & real-time AI tactical callouts**
  - **Reference:** Portrait layout inspired by *Magic Arena* + character callouts/interaction inspired by *Yu-Gi-Oh! Power of Chaos*.
  - **Scope:**
    - Original character portraits (no real-world public figures) following the **Visual Bible**: free starter avatars + unlockables (Renn, Carl, Lara, Luna, Sarah, Tree Guardian, the Organization).
    - Short verbal/text speech bubbles when the AI invokes, activates the Hero's Map, responds in a Sequence, or changes phase.
- [ ] **`2A-02` [Client/UI][Engine] Station 0 — Tutorial guided by the Tree Guardian**
  - **Scope:** 4 untimed guided mini-scenarios with the player taking the role of a young apprentice:
    1. Building Columns (`Lv1` → `Lv8`) and the win condition.
    2. Blue Die (*Expansion*), Red Die (*Limit/Structure*), and Aligners.
    3. Power-ups and LIFO Sequences in the *Power Area*.
    4. Using the 4 Paths of the *Hero's Map*.
- [ ] **`2A-03` [Client/UI][Engine] Deck Builder with automatic validation & warnings**
  - **Scope:**
    - Official rules enforced automatically: **38 to 55 cards**, max **3 copies** per card name, *Hero's Map* included, and free cross-civilization mixing.
    - **Beginner-friendly warnings**: detect missing level steps (`Lv1`–`Lv8`), too few `Lv1` starters, or low Red-Die Aligner count.
    - Short text deck-code export/import for sharing decks.
- [ ] **`2A-04` [Engine][Client/UI] Tree of the Fifth Season Garden Hub, XP & *Aureas***
  - **Scope:**
    - Illustrated main Hub featuring the **Tree of the Fifth Season** (Stations 0 → 5) with **Maia and Marte** in the garden.
    - **XP** earned after every match and visual **Aureas** currency generation (3 leaves falling at the `137.5°` golden angle), without deducting XP when spent.
- [ ] **`2A-05` [Client/UI][Engine] Merchants' Market (Aureas packs & duplicate crafting)**
  - **Scope:** Redeem *Aureas* for 3-card virtual booster packs unlocked by Station + automatic conversion of excess duplicates (4th+ copy) into crafting essence so every competitive card is earnable through play.
- [ ] **`2A-06` [Assets/Art] Visual Bible integration for upcoming expansions**
  - **Scope:** Document and apply shared art-direction parameters to keep visual consistency across official and custom expansion sets.

---

## Stage 2B — Story Mode (Act I) & First Expansion Wave

> **Goal:** Deliver the first complete story arc adapted from *INVOKATION: Los Caminos del Destino*, per-deck Arenas, and the first wave of new archetypes.

- [ ] **`2B-01` [Client/UI][L10n] Narrative dialogue system with Skip button**
  - **Scope:** Pre-match and mid-match story dialogues with an immediate **Skip** button and a setting to skip previously seen scenes.
- [ ] **`2B-02` [Client/UI][Engine] Campaign Station 1 — *The Gladiator's Mirror* (Carl)**
  - **Scope:** Graduated formal practice duels against **Carl** (`Gladiator's Heart`), appearances by Renn/Luna/Sarah, unlocking Wizard/Gladiator packs and Carl's avatar.
- [ ] **`2B-03` [Client/UI][Engine] Campaign Station 2 — *Now or Never! Tournament* (Lara Costa & the Organization)**
  - **Scope:** Tournament brackets featuring the Japanese *Samurai* challenger, corporate promo duelists (*All-Terrain Tech Hero*), **Lara Costa** boss (*Amazons + Toy Soldiers*), and the nocturnal *Renn vs Carl* duel (`Lv5`-sealed column challenge).
- [ ] **`2B-04` [Assets/Art][Client/UI] Unique per-deck Arena stages (Wave 1)**
  - **Scope:** Roman Colosseum (Gladiators), Ancestral Forest Glade (Celtic Mages), and Golden Coastal Temple / *Now or Never!* Stadium (Amazons).
- [ ] **`2B-05` [Engine][Assets/Art] Deck 4 — *The Pachacútec* (`INC` · Inca Culture / Guardian Type)**
  - **Scope:** Introduces the official **`Guardian (GRD)`** Hero type and cyclic solar mechanics (*Highland Shaman*, bounce/return loops between Arena, hand, and Ark).
- [ ] **`2B-06` [Engine][Assets/Art] Deck 5 — *The Split Shadow* (`ARC` · Duality & Integration)**
  - **Scope:** Built around **White Magic & Shadow Integration** (the *Kami-Sama / Piccolo* metaphor — no black magic or curses):
    - `Lv1–Lv5`: **The Remnants** with **`Ark:`** skills that return when discarded/rejected.
    - `Lv6–Lv8`: **Eclipse Heralds** that unite a sacred `Herald` (`0F`) with its Shadow in the same Column to summon *Integrated Herald of the Eclipse* (`Lv8`, `80F`).
- [ ] **`2B-07` [Engine][Assets/Art] Deck 6 — *Tempest Fury* (`CELT` · Shapeshifter Druids)**
  - **Scope:** Dynamic in-Column Type shifting (`Mage` ↔ `Beast` Werewolf ↔ `Guardian` Werebear) per Rulebook sec. 9 + Earth & Storm Power-ups.

---

## Stage 2C — Act II (*The New Season*), Full Cultural Catalog & Replayability

> **Goal:** Continue the story beyond Chapter 15 of the novel, complete the remaining historical-mythological decks, and add high-replayability offline modes.

- [ ] **`2C-01` [Client/UI][Engine] Campaign Stations 3, 4 & 5 — Act II: *The New Season***
  - **Scope:** Post-novel continuation (Carl joining InvoKation's creative team alongside Vera Falk, the mystery between Luna and Lara Costa, corporate pushback, awakening ancestral lineages, and final integration at the Fifth Season).
- [ ] **`2C-02` [Engine][Assets/Art] Deck 7 — *Atlantean Sages* (`ATL` · Atlantis)**
  - **Scope:** Expands *Dweller of the Depths*: patient abyssal defense and **Blue Die `> 6`** expansion (Rulebook 6.4) powered by Ark accumulation.
- [ ] **`2C-03` [Engine][Assets/Art] Deck 8 — *The Strategy* (`MOD` / `NEO` · The Organization)**
  - **Scope:** Synthetic corporate prototypes, pushing the opponent's **Red Die `> 6`** (Rulebook 6.2), and **invoking seals onto Opponent's Columns** (Rulebook 13.3).
- [ ] **`2C-04` [Engine][Assets/Art] Deck 9 — *School of the Silent Mirror* (`MOD`/`ARC` · Japan)**
  - **Scope:** Samurai and Veil masters built around **active Non-Action** (redirecting excessive Force, fluid bounce-to-hand defense, and pre-roll Aligners per Rulebook 11.2.1).
- [ ] **`2C-05` [Engine][Assets/Art] Deck 10 — *Northern Forgers* (`ARC` · Norse Tradition)**
  - **Scope:** Runic Arsenal warriors turning the *max 1 Permanent Power-up* rule (Rulebook 11.2) into an engine by rotating Permanent Weapons.
- [ ] **`2C-06` [Engine][Assets/Art] Deck 11 — *Philosophers of the Aether* (`ATL` · Greece & Three Elements)**
  - **Scope:** Fire, Frost, and Lightning arcanists gaining bonus effects when responding inside **2+ link LIFO Sequences**.
- [ ] **`2C-07` [Assets/Art][Client/UI] Remaining per-deck Arena stages (Wave 2)**
  - **Scope:** *Andean Solar Terrace*, *Sunken Orichalcum Sanctuary*, *Glass Corporate Tower*, *Spiritual Sea Pier under Golden Eclipse*, *Megalithic Storm Circle / Fjord Forge*, and *Moonlit Bamboo Garden*.
- [ ] **`2C-08` [Engine][Client/UI] *Mirror Challenges* (1-to-3 Turn Deterministic Tactical Puzzles)**
  - **Scope:** Fixed-hand, fixed-dice puzzle gallery teaching advanced Sequences, self-combat, and Discontinuous Columns.
- [ ] **`2C-09` [Engine][Client/UI] Offline Roguelike Mode (*Paths of the Tree*) & JSON Replays**
  - **Scope:** 11-node branching offline run across the 4 Hero's Map paths + lightweight deterministic match replay export/playback.

---

## Stage 3+ — Post-Alpha: Online PvP & Public Launch

> **Goal:** Open the game to the public once rules, balance, campaign, and Android stability are fully validated.

- [ ] **`3-01` [Engine][Infra] Authoritative Online PvP Server reusing `@invokation/engine`**
  - **Scope:** Matchmaking, `getPlayerView` hidden-state projection, and **2-minute turn timer** with **3x acceleration after 1 minute AFK**.
- [ ] **`3-02` [Client/UI][Infra] Cosmetic Store & Ethical Monetization (Zero Pay-to-Win)**
  - **Scope:** 100% opt-in rewarded ads (post-match bonus or merchant refresh), cosmetics (Arenas, Dice sets, Golden/Foil frames), and capped *Aureas* purchases (*pay-to-progress*, never exclusive competitive power).
- [ ] **`3-03` [QA/Android] Signed `.aab` Bundle & Google Play Store Release**
- [ ] **`3-04` [L10n][Community] Novel ↔ Game Bridge (*Codex of the Paths of Destiny* & Reader Codes)**
