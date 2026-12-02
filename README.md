# INVOKATION™ TCG

> **Language:** English | [Español](README.es.md)

**INVOKATION™ TCG** is the digital adaptation of the collectible card game **INVOKATION™ Trading Card Game**, built with a pure, deterministic TypeScript rules engine, a 2.5D PixiJS v8 + Preact Colosseum Arena client, and native Android packaging via Capacitor 7.

**Current Milestone:** **Stage 1 — Alpha Prototype** (`001-core-engine` + `002-arena-ui` + `003-capacitor-android`)

---

## Play & Download

- **Web Client (GitHub Pages):** https://invokation-tcg.github.io/
- **Android APK (`v0.1.0-alpha`):** [Download `invokation-alpha-debug.apk`](https://github.com/INVOKATION-TCG/INVOKATION-TCG.github.io/releases/download/v0.1.0-alpha/invokation-alpha-debug.apk) ([Release notes](https://github.com/INVOKATION-TCG/INVOKATION-TCG.github.io/releases/tag/v0.1.0-alpha))

---

## Implemented Features (Alpha)

- **Pure Deterministic Rules Engine (`@invokation/engine`):**
  - Zero-DOM / zero-network TypeScript core (`"lib": ["ES2022"], "types": []`) ready for offline play and future authoritative PvP servers.
  - Seeded PRNG for dice rolls and shuffling, plus `getPlayerView` hidden-information projection.
  - Full 5-phase turn loop (**Dice**, **Invocation**, **Battle**, **Respite**, **End of Turn**).
  - **Red Die** (minimum first-invocation level) and **Blue Die** (invocations per turn) mechanics.
  - Up to **3 Columns of Invocation** (`Lv1`–`Lv8`) including Discontinuous Column repair and immediate `Lv8` victory.
  - **Alpha Hero** combat, **Ownership vs. Command** zone tracking, shared **2-slot Power Area**, **Hero's Map** (`4` once-per-match Paths), and **LIFO Activation Sequences**.
  - Configurable **Bluff Mode** priority windows and a heuristic AI opponent.
- **Card Catalog & Alpha Decks:**
  - Data-driven CSV-to-JSON pipeline producing **62 unique cards** (`cards.json`) and **4 validated 38-card decks** (`decks.json`).
  - **37 playable Alpha cards** across **Gladiator's Heart** (`gladiators-heart-alpha`) and **Mage's Wisdom** (`mages-wisdom-alpha`).
- **2.5D Arena UI (`@invokation/client`):**
  - Top-down tilted Colosseum Arena rendered with **PixiJS v8** + responsive **Preact** landscape HUD and accessible `<dialog>` modals.
  - Animated 2.5D cubic d6 dice rolls, official 4-quadrant Hero's Map (`MAWIIT0035.png`), dynamic card framing over clean PNG artwork, in-place card zoom, and synthesized WAV SFX/BGM via `@pixi/sound`.
- **Android Native App (`io.invokation.tcg`):**
  - **Capacitor 7** Android wrapper locked to `sensorLandscape` with immersive fullscreen system-bar hiding.
  - 100% offline asset bundle (`93` PNG assets + `7` WAV audio files), branded launcher icons/dark `#0B1118` splash screen, hardware Back-button navigation chain, and automated GitHub Actions `.apk` builds.

---

## Repository Structure

```text
INVOKATION-TCG.github.io/
├── packages/
│   └── engine/          # Pure TypeScript rules engine, CSV builder, heuristic AI, Vitest suite
├── apps/
│   └── client/          # Vite + PixiJS v8 + Preact + @pixi/sound web app & Capacitor 7 Android wrapper
│       └── android/     # Native Android project (io.invokation.tcg)
├── assets/              # Clean card artwork PNGs, UI icons, Colosseum background, audio WAVs
├── data/raw/            # Source CSV card catalogs (Gladiator's Heart & Mage's Wisdom)
├── docs/                # Constitution, GDD, SDD, architecture & rulebook references
├── specs/               # GitHub Spec Kit specs, plans, contracts & tasks (001, 002, 003)
└── .github/workflows/   # Automated GitHub Pages deployment & Android Debug APK builds
```

---

## Tech Stack

- **Monorepo & Tooling:** `pnpm` workspaces (`pnpm@12.3.4`), TypeScript `5.8`, Vitest `3.1+`
- **Frontend & Rendering:** Vite `6`, PixiJS `8`, Preact `10`, `@pixi/sound` `6`
- **Mobile Packaging:** Capacitor `7` (`@capacitor/core`, `@capacitor/android`, `@capacitor/app`, `@capacitor/cli`)

---

## Local Development

### Prerequisites

- **Node.js** `22+` (CI uses Node `24`)
- **pnpm** `12+`
- *(Optional, for local `.apk` compilation only)* Java `21` and Android Studio / Android SDK

### Commands

```bash
# Install dependencies
pnpm install --frozen-lockfile

# Rebuild cards.json and decks.json from data/raw/*.csv
pnpm build:cards

# Start Vite dev server (open in landscape browser or mobile devtools)
pnpm --filter @invokation/client dev

# Run workspace typechecking and full Vitest suite (20 engine + 11 client tests)
pnpm typecheck
pnpm test

# Build web bundle and sync offline assets into apps/client/android/
pnpm sync:android

# Open native project in Android Studio
pnpm open:android

# Build Android debug APK locally (requires Java 21 + Android SDK)
pnpm apk:debug
```

> On Windows PowerShell where execution policies restrict `.ps1` shims, invoke `pnpm.cmd` instead of `pnpm`.

---

## Roadmap

1. **Stage 1 — Alpha Prototype (Completed):** Pure core engine + Vitest suite, 37 Alpha cards (`Gladiator's Heart` & `Mage's Wisdom`), heuristic AI, 2.5D Colosseum Arena web client, and Capacitor Android `.apk`.
2. **Stage 2 — Vertical Slice:** Complete remaining ~25 cards from both CSV sets, production SFX/BGM, deck builder, `en`/`es`/`it` localization, and story/campaign mode.
3. **Stage 3 — Closed Beta & Online PvP:** Authoritative multiplayer server reusing `@invokation/engine`, accounts, matchmaking, and telemetry.
4. **Stage 4 — Launch:** Store/cosmetics, Aureas economy (strictly *pay-to-progress, never pay-to-win*), and Google Play `.aab` release.
