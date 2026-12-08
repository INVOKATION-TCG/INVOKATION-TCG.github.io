# INVOKATION™ TCG — Staged Product Backlog

> **Last Updated:** 2026-12-08  
> **Current Status:** Internal Alpha (`v0.1.2-alpha`, all 62 cards from `Gladiator's Heart` + `Mage's Wisdom` implemented in `@invokation/engine` and Web/Android client).  
> **Source Vision:** Stage 2 Proposal (aligned with the 3-Book *INVOKATION* Literary Trilogy, Dec 7 sync & Dec 8 creative alignment).

This backlog organizes development incrementally following the project's **Scrum** workflow:
- **Current Sprint (`Pre-Stage 2`):** Internal Alpha polish & closure before opening progression and story mode.
- **Stage 2A:** Avatars, Tree Guardian Tutorial, Deck Builder, All-Ages Visual Bible (8–11+), and XP / *Aureas* foundation.
- **Stage 2B:** Story Mode — Arc I (*Book 1: Carl's Inner Journey & Now or Never!*), per-deck Arenas, and **Priority #1 Expansion Deck: Egyptian Initiatic Necromancers of Balance** (Renn's Book 2 Nemesis) + Wave 1 decks.
- **Stage 2C:** Story Mode — Arc II (*Book 2: Renn's Pro-Circuit Threshold & Shadow Integration*) & Arc III (*Book 3: Lara Costa & Siren Nemesis*), **Sirens Deck**, full cultural catalog, Puzzles, and Offline Roguelike Mode.
- **Stage 3+ (Future / Post-Alpha):** Authoritative Online PvP, full *play-to-progress* (zero *pay-to-win*) economy, and Google Play release.

---

## Area & Tag Legend

| Tag | Primary Scope |
| :--- | :--- |
| `[Engine]` | Pure TypeScript rules engine (`packages/engine`), cards, heuristic AI, and Vitest suite. |
| `[Client/UI]` | Preact + PixiJS v8 UI (`apps/client`), animations, HUD, dialogues, and `@pixi/sound` audio. |
| `[Assets/Art]` | WebP illustrations, Arenas, Avatars, **Visual Bible (8–11+ all-ages)**, and graphic design. |
| `[Audio]` | 3-stage progressive music and final SFX. |
| `[L10n]` | External text strings and localization (`EN` / `ES` / `IT`). |
| `[QA/Android]` | Android APK (`io.invokation.tcg`) validation, seeded testing, and issue reporting. |

---

## Current Sprint: Pre-Stage 2 — Internal Alpha Closure & Polish

> **Goal:** Stabilize and polish the Internal Alpha to match the official *Rulebook* before building progression and campaign layers.

- [ ] **`PRE-01` (`#35`) [Engine][Client/UI] Opening turn-order dice roll before initial deal & lowest-sum player choice**
  - **Rule (Rulebook 3.1–3.2):** Before dealing the 8 starting cards, both players roll their Red and Blue dice and sum them (re-rolling ties). **The player with the lowest sum chooses whether to go first or second.**
  - **Acceptance Criteria:** Update Turn-0 state machine in `@invokation/engine` (pre-deal roll, tie re-roll, `CHOOSE_FIRST_PLAYER` prompt + AI heuristic), adapt Turn-0 UI flow in `apps/client`, and cover with Vitest tests.
- [ ] **`PRE-02` (`#3`) [Assets/Art][Engine][Client/UI] Upload and implement Deck 3: *Amazons (`AMZ` · `Guardian`)* — "Order of Nature & The Golden Tide"**
  - **Scope:** Upload optimized WebP artwork to `assets/` (following the *Amazonas Visual Bible*: multicultural Guardians of Nature, `Guardian (GRD)` type, natural fibers without leather, free protected wildlife), add CSV/definitions to `data/raw/`, implement card abilities (*Toy Soldier*, *Little Amazon*, *Toy Bazooka*, *Return from Beyond*, *Ace Golden Amazon Archer*, etc.), and add rule tests + seeded AI simulations.
- [ ] **`PRE-03` (`#4`) [Client/UI] Readable AI turn pacing & delays**
  - **Scope:** Add configurable pauses (`delay`) between consecutive AI actions and short on-screen callouts so players can follow every Invocation, Power-up, Aligner, or attack without instant bursts.
- [ ] **`PRE-04A` (`#1`) [Client/UI] Hero's Map exhausted paths: cross (`✕`) instead of checkmark (`✓`)**
  - **Scope:** Visually block used Hero's Map quadrants with a clear cross (`✕`) on both PC and Android APK.
- [ ] **`PRE-04B` (`#5`) [Client/UI] Trade Gothic typography standard & playable-card glow**
  - **Scope:**
    - Consolidate **Trade Gothic** for titles and descriptions **with bold removed on description text**.
    - Highlight playable cards with a **distinct glow** instead of dimming unavailable cards with shadows.
    - Keep column labels and deck counter hints visible to guide new players.
- [ ] **`PRE-05` (`#6`) [L10n] Externalize UI strings & initial AI-assisted translation (`EN` / `ES` / `IT`)**
  - **Scope:** Extract client UI copy into external localization files, generate initial AI-assisted translations, and send to Juan for terminology review.
- [ ] **`PRE-06` (`#7`) [Audio][Client/UI] 3-stage progressive music (internal Alpha evaluation)**
  - **Scope:** Integrate 3 dynamic music layers/tracks driven by the highest Column level on board (**Lv1–3** Foundations, **Lv4–6** Ascent, **Lv7–8** Victory Threshold) for internal Alpha testing.
- [ ] **`PRE-07` (`#8`) [QA/Android] Android APK (~17 MB) playtest cycle**
  - **Scope:** Validate installation, touch responsiveness, card legibility, and rules on real Android devices, logging issues via `.github/ISSUE_TEMPLATE/`.

---

## Stage 2A — Avatars, Tutorial, Deck Builder & All-Ages Visual Bible

> **Goal:** Evolve the standalone match prototype into a complete game loop with guided onboarding, deck customization, and visual progression suitable for ages 8–11 and up.

- [ ] **`2A-01` (`#9`) [Client/UI][Assets/Art] Character Avatar system & real-time AI tactical callouts**
  - **Scope:** Original character portraits (Renn, Carl, Lara, Luna, Sarah, Renn's Nemesis, Lara's Siren Nemesis, Tree Guardian, the Organization — zero real-world celebrities) + verbal/text speech bubbles announcing AI moves.
- [ ] **`2A-02` (`#10`) [Client/UI][Engine] Station 0 — Tutorial guided by the Tree Guardian**
  - **Scope:** 4 untimed guided mini-scenarios with the player as a young apprentice (Columns `Lv1`–`Lv8`, Dice & Aligners, Power-ups & Sequences, Hero's Map).
- [ ] **`2A-03` (`#11`) [Client/UI][Engine] Deck Builder with automatic validation & beginner warnings**
  - **Scope:** Enforce **38–55 cards** and max **3 copies**, warn about missing level steps or low Red-Die Aligners, and support text deck-code export/import.
- [ ] **`2A-04` (`#12`) [Engine][Client/UI] Tree of the Fifth Season Garden Hub, Spiritual Cat Guides, XP & *Aureas***
  - **Scope:** Main Hub featuring the **Tree of the Fifth Season** (Stations 0 → 5) accompanied by **Maia and Marte as spiritual-world guides**, XP progression, and `137.5°` golden-angle leaf drops forming **Aureas**.
- [ ] **`2A-05` (`#13`) [Client/UI][Engine] Merchants' Market (Aureas packs & duplicate crafting)**
  - **Scope:** 3-card virtual booster packs unlocked by Station + 4th-copy essence conversion so all cards are 100% earnable through play.
- [ ] **`2A-06` (`#14`) [Assets/Art] 3-Layer Visual Bible Architecture & 8–11+ All-Ages Guardrails**
  - **Scope:** Codify the official 3-layer Visual Bible system (`1_ID VISUAL INVOKATION`: **`Premium anime-painterly fantasy TCG illustration`**, causal lighting, `1/4` Latent → `2/4` Active → `3/4` Aligner → `4/4` Power-up magic intensity grammar, Nielsen card-size readability heuristics, strict anti-AI-look rules, animal-respect ethics, and **zero gore/macabre horror** for ages 8–11+), plus author the dedicated Archetype Visual Bible & per-card briefs for Priority #1 Deck (`#20`).

---

## Stage 2B — Story Mode Arc I (Book 1: Carl) & Priority Expansion Wave 1

> **Goal:** Deliver Book 1's story campaign, per-deck Arenas, and prototype **Priority #1 new deck: Egyptian Initiatic Necromancers of Balance** (for Renn's Book 2 Nemesis) alongside Wave 1 decks.

- [ ] **`2B-01` (`#15`) [Client/UI][L10n] Narrative dialogue system with Skip button**
  - **Scope:** Pre-match and mid-match story dialogues making philosophical & shadow-integration lessons explicit for young and adult players alike, with an immediate **Skip** button.
- [ ] **`2B-02` (`#16`) [Client/UI][Engine] Campaign Station 1 — *The Gladiator's Mirror* (Book 1A · Carl: *Gladiatori di Cuore* vs *Barbari*)**
  - **Scope:** Graduated practice duels with **Carl** (`Gladiator's Heart`, highlighting the brotherhood of *Gladiatori di Cuore* protecting captive beasts vs honorless *Barbari*), appearances by Renn/Luna/Sarah, unlocking Wizard/Gladiator packs and Carl's avatar.
- [ ] **`2B-03` (`#17`) [Client/UI][Engine] Campaign Station 2 — *Now or Never! Tournament* (Book 1B · Lara Costa & Organization)**
  - **Scope:** Tournament brackets vs Japanese *Samurai* challenger and corporate promo duelists (*All-Terrain Tech Hero*), **Lara Costa** boss (*Amazons + Toy Soldiers*), and the nocturnal *Renn vs Carl* `Lv5`-seal duel.
- [ ] **`2B-04` (`#18`) [Assets/Art][Client/UI] Unique per-deck Arena stages (Wave 1)**
  - **Scope:** Roman Colosseum (Gladiators), Ancestral Forest Glade (Celtic Mages), and Living Ecosystem Jungle Sanctuary / *Now or Never!* Stadium (Amazons).
- [ ] **`2B-05` (`#19`) [Engine][Assets/Art] Deck 4 — *The Pachacútec* (`INC` · Inca Culture / Solar Cycles)**
  - **Scope:** Expands `Guardian (GRD)`, `Mage`, and `Beast` under the canonical solar palette (`gold + deep blue`) with cyclic bounce/return mechanics (*Highland Shaman*).
- [ ] **`2B-06` (`#20`) [Engine][Assets/Art] [PRIORITY #1] Deck 5 — *Guardians of the Duat & Heka* (`ARC` · Egyptian Necromancers of Balance · Renn's Book 2 Nemesis)**
  - **Scope:**
    - Dedicated Archetype Visual Bible (`anime-painterly`, canonical `gold + deep blue / lapis + obsidian` solar-starlit palette, `1/4`–`4/4` magic intensity scale, ages **8–11+** all-ages guardrail — zero gore/macabre).
    - **Narrative two-step arc:** Initially challenges Renn's beliefs with tactical sacrifices, symmetrical feather-scale judgments, and non-Herald Ark manipulation (`Ark:` skills) with high consistency; culminates in explicit **Shadow Integration** rooted in Ancient Egyptian initiatic wisdom (*Heka* sacred sound/word, priestly *Ren* true-name system & *Sheut* living shadow, *Book of Coming Forth by Day*, Pyramid Golden Ratio, and *Anubis* as sacred mirror of the heart).
- [ ] **`2B-07` (`#21`) [Engine][Assets/Art] Deck 6 — *Tempest Fury* (`CELT` · Shapeshifter Druids)**
  - **Scope:** Dynamic in-Column Type shifting (`Mage` ↔ `Beast` Werewolf ↔ `Guardian` Werebear) per Rulebook sec. 9 + Earth & Storm Power-ups, honoring free spiritual communion with forest wildlife (never taming or weaponizing animals).

---

## Stage 2C — Story Mode Arcs II & III (Books 2 & 3), Sirens & Full Catalog

> **Goal:** Bring Book 2 (Renn's Pro-Circuit threshold & Egyptian Nemesis) and Book 3 (Lara Costa & Siren Nemesis) to life alongside the remaining cultural lineages and offline modes.

- [ ] **`2C-01` (`#22`) [Client/UI][Engine] Campaign Stations 3, 4 & 5 — Arc II (Book 2: Renn) & Arc III (Book 3: Lara Costa)**
  - **Scope:**
    - **Stations 3–4 (Book 2 · Protagonist: Renn, ages 8–11):** Renn's quest to enter the adult Pro Circuit blocked by his young **Nemesis** wielding *Guardians of the Duat & Heka*, moving from frustration/discord to explicit **Shadow Integration**.
    - **Station 5 (Book 3 · Protagonist: Lara Costa):** Lara facing a younger, charismatic **Nemesis** whose **Sirens** deck captivates the crowd through song and beauty, pushing Lara toward true inner evolution.
- [ ] **`2C-02` (`#23`) [Engine][Assets/Art] Deck 7 — *Atlantean Sages* (`ATL` · Atlantis)**
  - **Scope:** Expands *Dweller of the Depths*: patient abyssal defense and **Blue Die `> 6`** expansion (Rulebook 6.4).
- [ ] **`2C-03` (`#24`) [Engine][Assets/Art] Deck 8 — *The Strategy* (`MOD` / `NEO` · The Organization)**
  - **Scope:** Synthetic corporate prototypes, opponent **Red Die `> 6`** (Rulebook 6.2), and **invoking seals onto Opponent's Columns** (Rulebook 13.3).
- [ ] **`2C-04` (`#25`) [Engine][Assets/Art] Deck 9 — *School of the Silent Mirror* (`MOD`/`ARC` · Japan)**
  - **Scope:** Samurai and Veil masters built around **active Non-Action** (redirecting excessive Force, bounce-to-hand defense, and pre-roll Aligners per Rulebook 11.2.1).
- [ ] **`2C-05` (`#26`) [Engine][Assets/Art] Deck 10 — *Northern Forgers* (`ARC` · Norse Tradition)**
  - **Scope:** Runic Arsenal warriors turning the *max 1 Permanent Power-up* rule (Rulebook 11.2) into an engine by rotating Permanent Weapons.
- [ ] **`2C-06` (`#27`) [Engine][Assets/Art] Deck 11 — *Philosophers of the Aether* (`ATL` · Greece & Three Elements)**
  - **Scope:** Fire, Frost, and Lightning arcanists gaining bonus effects when responding inside **2+ link LIFO Sequences**.
- [ ] **`2C-07` (`#28`) [Assets/Art][Client/UI] Remaining per-deck Arena stages (Wave 2)**
  - **Scope:** *Starlit Temple of Dendera* (Egypt), *Crystal Reef of the Golden Song* (Sirens), *Andean Solar Terrace*, *Sunken Orichalcum Sanctuary*, *Glass Corporate Tower*, *Megalithic Storm Circle / Fjord Forge*, and *Moonlit Bamboo Garden*.
- [ ] **`2C-08` (`#29`) [Engine][Client/UI] *Mirror Challenges* (1-to-3 Turn Deterministic Tactical Puzzles)**
- [ ] **`2C-09` (`#30`) [Engine][Client/UI] Offline Roguelike Mode (*Paths of the Tree*) & JSON Replays**
- [ ] **`2C-10` (`#36`) [Engine][Assets/Art] Deck 12 — *Sirens of the Enchanting Song* (`ATL`/`FRY` · Lara's Book 3 Nemesis)**
  - **Scope:** Mythological female beings channeling power through enchanting song and beauty; specializes in **`Change of Command`** (Rulebook 12.1 — luring/fascinating opponent Alpha Heroes) and multi-column choral dice harmony.

---

## Stage 3+ — Post-Alpha: Online PvP & Public Launch

- [ ] **`3-01` (`#31`) [Engine][Infra] Authoritative Online PvP Server reusing `@invokation/engine`** (2-min turn clock, 3x after 1 min AFK)
- [ ] **`3-02` (`#32`) [Client/UI][Infra] Cosmetic Store & Ethical Monetization (Zero Pay-to-Win)**
- [ ] **`3-03` (`#33`) [QA/Android] Signed `.aab` Bundle & Google Play Store Release**
- [ ] **`3-04` (`#34`) [L10n][Community] Trilogy ↔ Game Bridge (*Codex of the Paths of Destiny* & Reader Codes)**
