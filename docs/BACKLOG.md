# INVOKATION™ TCG — Staged Product Backlog

> **Last Updated:** 2026-12-08  
> **Current Status:** Internal Alpha (`v0.1.2-alpha`, all 62 cards from `Gladiator's Heart` + `Mage's Wisdom` implemented in `@invokation/engine` and Web/Android client).  
> **Source Vision:** Stage 2 Proposal anchored in **Book 1** (*INVOKATION: Los Caminos del Destino*, Chapters 0–15) to grow the initial reader & player community without depending on unwritten future books.

This backlog organizes development incrementally following the project's **Scrum** workflow:
- **Current Sprint (`Pre-Stage 2`):** Internal Alpha polish & closure before opening progression and story mode.
- **Stage 2A:** Avatars, Tree Guardian Tutorial (Station 0), Deck Builder, 3-Layer Visual Bible, and XP / *Aureas* / 3-card booster foundation.
- **Stage 2B:** Story Mode Part 1 — **Book 1 Stations 1–3** (*Home Training with Carl → Now or Never! Qualifiers → Champion Lara Costa "Kaiba-style" boss & 3-card Amazon pack unlock*), Wave 1 Arenas, and **Priority #1 Expansion Deck: Egyptian Initiatic Necromancers of Balance** + Wave 1 decks.
- **Stage 2C:** Story Mode Part 2 — **Book 1 Stations 4–5** (*The Gladiator's Mirror, Guardians of the Tree's Timeless Memory & When the Tree Blooms* community endgame), remaining cultural decks, Wave 2 Arenas, Puzzles, and Offline Roguelike Mode.
- **Stage 3+ (Post-Alpha & Future Literary Expansions):** Authoritative Online PvP, ethical *play-to-progress* store, Google Play release, and future literary expansion seeds (e.g., *Sirens* & future book arcs).

---

## Area & Tag Legend

| Tag | Primary Scope |
| :--- | :--- |
| `[Engine]` | Pure TypeScript rules engine (`packages/engine`), cards, heuristic AI, and Vitest suite. |
| `[Client/UI]` | Preact + PixiJS v8 UI (`apps/client`), animations, HUD, dialogues, and `@pixi/sound` audio. |
| `[Assets/Art]` | WebP illustrations, Arenas, Avatars, **3-Layer Visual Bible**, and graphic design. |
| `[Audio]` | 3-stage progressive music and final SFX. |
| `[L10n]` | External text strings and localization (`EN` / `ES` / `IT`). |
| `[QA/Android]` | Android APK (`io.invokation.tcg`) validation, seeded testing, and issue reporting. |

---

## Current Sprint: Pre-Stage 2 — Internal Alpha Closure & Polish

> **Goal:** Stabilize and polish the Internal Alpha to match the official *Rulebook* before building progression and campaign layers.

- [ ] **`PRE-01` (`#35`) [Engine][Client/UI] Opening turn-order dice roll before initial deal & lowest-sum player choice**
  - **Rule (Rulebook 3.1–3.2):** Before dealing the 8 starting cards, both players roll their Red and Blue dice and sum them (re-rolling ties). **The player with the lowest sum chooses whether to go first or second.**
- [ ] **`PRE-02` (`#3`) [Assets/Art][Engine][Client/UI] Upload and implement Deck 3: *Amazons (`AMZ` · `Guardian`)* — "Order of Nature & The Golden Tide"**
  - **Scope:** Full champion deck tested freely in Alpha first (multicultural Guardians of Nature, `Guardian` type, natural fibers without leather, free protected wildlife, plus *Toy Soldiers* synergy); later gated behind Lara Costa's AI boss & 3-card booster progression in Story Mode.
- [ ] **`PRE-03` (`#4`) [Client/UI] Readable AI turn pacing & delays**
- [ ] **`PRE-04A` (`#1`) [Client/UI] Hero's Map exhausted paths: cross (`✕`) instead of checkmark (`✓`)**
- [ ] **`PRE-04B` (`#5`) [Client/UI] Trade Gothic typography standard & playable-card glow**
- [ ] **`PRE-05` (`#6`) [L10n] Externalize UI strings & initial AI-assisted translation (`EN` / `ES` / `IT`)**
- [ ] **`PRE-06` (`#7`) [Audio][Client/UI] 3-stage progressive music (internal Alpha evaluation)**
- [ ] **`PRE-07` (`#8`) [QA/Android] Android APK (~17 MB) playtest cycle**

---

## Stage 2A — Avatars, Station 0 Tutorial, Deck Builder & Visual Bible

> **Goal:** Evolve the standalone match prototype into a complete game loop with guided onboarding, deck customization, and gradual 3-card pack progression.

- [ ] **`2A-01` (`#9`) [Client/UI][Assets/Art] Character Avatar system & real-time AI tactical callouts**
- [ ] **`2A-02` (`#10`) [Client/UI][Engine] Station 0 — Tutorial guided by the Tree Guardian (Book 1 · Ch. 0, 3, 5, 6)**
- [ ] **`2A-03` (`#11`) [Client/UI][Engine] Deck Builder with automatic validation & beginner warnings**
- [ ] **`2A-04` (`#12`) [Engine][Client/UI] Tree of the Fifth Season Garden Hub, Spiritual Cat Guides (Maia & Marte), XP & *Aureas***
- [ ] **`2A-05` (`#13`) [Client/UI][Engine] Merchants' Market (3-card sealed packs by Station & duplicate crafting)**
  - **Scope:** Player starts with basic *Mage's Wisdom*, earning XP & *Aureas* to open 3-card Mage/Gladiator packs; **Amazon 3-card packs unlock only after reaching Station 3's high XP threshold** (preserving Lara Costa's "Seto Kaiba" champion aura).
- [ ] **`2A-06` (`#14`) [Assets/Art] 3-Layer Visual Bible Architecture & All-Ages (8–11+) Guardrails**

---

## Stage 2B — Story Mode Part 1 (Book 1 Stations 1–3: Carl & *Now or Never!* Tournament) & Priority Wave 1

> **Goal:** Deliver the first three Campaign Stations anchored strictly in **Book 1** (home training with Carl through the *Now or Never!* stadium clash against Lara Costa), Wave 1 Arenas, and **Priority #1 new deck: Egyptian Initiatic Necromancers of Balance**.

- [ ] **`2B-01` (`#15`) [Client/UI][L10n] Narrative dialogue system with Skip button**
- [ ] **`2B-02` (`#16`) [Client/UI][Engine] Campaign Station 1 — *Invisible Roots* (Book 1 · Ch. 1, 4, 9 · Carl: *Gladiatori di Cuore* vs *Barbari*)**
- [ ] **`2B-03` (`#17`) [Client/UI][Engine] Campaign Stations 2 & 3 — *Now or Never! Qualifiers & The Eighth Level vs Lara Costa* (Book 1 · Ch. 2, 7–8, 11–13)**
  - **Scope:**
    - **Station 2 (Qualifiers):** Multi-round tournament brackets against Japanese *Samurai* challenger (Ch. 2), Corporate promo duelists (*All-Terrain Tech Hero*, Ch. 7 & 11), and invited lineage specialists.
    - **Station 3 (Finals — Lara Costa):** AI-exclusive full powerhouse *Amazons + Toy Soldiers* champion boss; reaching this high-XP milestone unlocks **3-card sealed Amazon booster packs** in the Merchants' Market.
- [ ] **`2B-04` (`#18`) [Assets/Art][Client/UI] Unique per-deck Arena stages (Wave 1)**
- [ ] **`2B-05` (`#19`) [Engine][Assets/Art] Deck 4 — *The Pachacútec* (`INC` · Carl's Vintage Box, Book 1 Ch. 9 & 14)**
- [ ] **`2B-06` (`#20`) [Engine][Assets/Art] [PRIORITY #1] Deck 5 — *Guardians of the Duat & Heka* (`ARC` · Egyptian Necromancers of Balance)**
  - **Scope:** Debuts in Stage 2 as an ancestral guardian of the Tree's timeless memory (Book 1 Ch. 3 & 10) — zero dependency on unwritten future books, while serving as a natural bridge for future stories. Built on Ancient Egyptian initiatic wisdom (*Heka*, priestly *Ren* & *Sheut*, *Book of Coming Forth by Day*, *Dendera Zodiac*, Pyramid Golden Ratio, and *Anubis* as sacred mirror of Shadow Integration) under the `gold + lapis + obsidian` all-ages (8–11+) Visual Bible.
- [ ] **`2B-07` (`#21`) [Engine][Assets/Art] Deck 6 — *Tempest Fury* (`CELT` · Shapeshifter Druids)**

---

## Stage 2C — Story Mode Part 2 (Book 1 Stations 4–5: *The Gladiator's Mirror* & *When the Tree Blooms*) & Community Endgame

> **Goal:** Complete the Book 1 campaign climax (Chapters 14 & 15), awaken the Tree's ancestral memory guardians, and provide deep replayability to grow the Book 1 + Game community.

- [ ] **`2C-01` (`#22`) [Client/UI][Engine] Campaign Stations 4 & 5 — *The Gladiator's Mirror, Tree Memories & When the Tree Blooms* (Book 1 · Ch. 3, 10, 14, 15)**
  - **Scope:**
    - **Station 4 (*The Gladiator's Mirror & Tree's Timeless Memory*):** The camera-free nocturnal home duel (`Lv5`-sealed column integration challenge from Ch. 14), awakening the Tree's bridge across worlds to face ancestral memory guardians (*The Pachacútec*, *Atlantean Sages*, and *Guardians of the Duat & Heka*).
    - **Station 5 (*When the Tree Blooms — The Fifth Season*):** Sarah's prophetic flower blooms & Vera Falk's creative awakening (Ch. 15); unlocks master rematches (Carl's Secret Hybrid Deck, Master Renn, Unbound Lara), *Mirror Duel* (vs your own custom deck), and community replayability without requiring Books 2–3 to be written yet.
- [ ] **`2C-02` (`#23`) [Engine][Assets/Art] Deck 7 — *Atlantean Sages* (`ATL` · Carl's Vintage Box, Book 1 Ch. 9 & 14)**
- [ ] **`2C-03` (`#24`) [Engine][Assets/Art] Deck 8 — *The Strategy* (`MOD` / `NEO` · The Organization, Book 1 Ch. 7 & 11)**
- [ ] **`2C-04` (`#25`) [Engine][Assets/Art] Deck 9 — *School of the Silent Mirror* (`MOD`/`ARC` · Japanese Samurai, Book 1 Ch. 2)**
- [ ] **`2C-05` (`#26`) [Engine][Assets/Art] Deck 10 — *Northern Forgers* (`ARC` · Norse Tradition)**
- [ ] **`2C-06` (`#27`) [Engine][Assets/Art] Deck 11 — *Philosophers of the Aether* (`ATL` · Greece & Three Elements)**
- [ ] **`2C-07` (`#28`) [Assets/Art][Client/UI] Remaining per-deck Arena stages (Wave 2)**
- [ ] **`2C-08` (`#29`) [Engine][Client/UI] *Mirror Challenges* (1-to-3 Turn Deterministic Tactical Puzzles from Book 1 Duels)**
- [ ] **`2C-09` (`#30`) [Engine][Client/UI] Offline Roguelike Mode (*Paths of the Tree*) & Shareable JSON Replays**

---

## Stage 3+ — Post-Alpha: Online PvP, Public Launch & Future Literary Expansions

- [ ] **`3-01` (`#31`) [Engine][Infra] Authoritative Online PvP Server reusing `@invokation/engine`** (2-min turn clock, 3x after 1 min AFK)
- [ ] **`3-02` (`#32`) [Client/UI][Infra] Cosmetic Store & Ethical Monetization (Zero Pay-to-Win)**
- [ ] **`3-03` (`#33`) [QA/Android] Signed `.aab` Bundle & Google Play Store Release**
- [ ] **`3-04` (`#34`) [L10n][Community] Book 1 ↔ Game Community Bridge (*Codex of the Paths of Destiny* & Reader Codes)**
- [ ] **`3-05` (`#36`) [Engine][Assets/Art] Future Literary Expansion Seed — *Sirens of the Enchanting Song* (`ATL`/`FRY` · Reserved for Future Book Arcs)**
