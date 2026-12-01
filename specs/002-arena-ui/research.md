# Phase 0 Research: 2.5D Arena UI & 1v1 vs. AI Gameplay (`002-arena-ui`)

## 1. Hybrid Rendering Stack: PixiJS v8 + Preact Overlay
- **Decision**: Use **PixiJS v8** (`pixi.js@^8.13.2`) for the interactive 2.5D Arena canvas (`#pixi-screen`) and **Preact** (`preact@^10.26.0` + `@preact/preset-vite`) for the HTML/CSS HUD overlay (`#ui-root`).
- **Rationale**:
  - PixiJS v8 delivers crisp 60fps WebGL/WebGPU rendering for tilted 2.5D columns, stacked Hero cards, card backs, dice area, and hover/selection highlights.
  - Preact adds ~4 KB gzipped while providing declarative state-driven UI for the Deck Selector, Turn/Phase Banner, Bluff Mode toggle, LIFO Sequence Stack viewer, Card Inspector, Ark/Column Stack modals, Target/Discard prompts, and Match Log — keeping long English card text accessible and sharp on high-DPI mobile screens.
  - `#ui-root` uses `pointer-events: none` with `pointer-events: auto` only on active HUD panels/modals so pointer/touch events pass cleanly to the PixiJS Arena canvas.
- **Alternatives considered**: 100% PixiJS UI (rejected: poor ergonomics for scrollable text, card inspector, and mobile accessibility), full React (rejected: heavier bundle than Preact for an identical component model).

## 2. Top-Down Tilted (2.5D) Perspective in PixiJS v8
- **Decision**: Implement a responsive virtual coordinate space (`1280x720` landscape logical stage scaled to viewport) with a **2.5D perspective projection helper**:
  - Rows deeper toward the opponent side (`y` closer to top) scale progressively (`scale ~ 0.78` at opponent row → `1.0` at player row) and converge horizontally toward the center vanishing X axis, creating a clean top-down tilted Arena table without blurring card artwork.
  - Stacked Heroes in each **Invocation Column** render bottom-to-top with a vertical + depth offset so underlying level cards peek cleanly beneath the Alpha Hero, topped by a high-contrast Level (`LvX`) and effective Force (`F`) badge.
  - The **Power Area** occupies 2 prominent center slots between both players' columns, displaying stacked cards and active Permanent Power-ups.
  - The **Player Hand** renders in a clean, slightly fanned horizontal tray along the bottom edge (2D crisp overlay/Pixi hybrid or bottom Pixi tray) so cards are effortless to tap/read on mobile touchscreens.
- **Alternatives considered**: 3D CSS transforms over DOM cards (rejected: inconsistent hit-testing and WebView compositing bugs on Android), full Three.js (rejected: unnecessary bundle weight and violates Constitution stack).

## 3. Clean Artwork Asset Loading (`assets/` → Vite)
- **Decision**: Add a lightweight Vite plugin / `sync:assets` step in `apps/client/vite.config.ts` that serves and copies PNG artwork from repository-root `assets/` (`Gladiator_s Heart Deck/` and `Mage_s Wisdom Deck/`) into `/assets/cards/<filename>` (including `Card Reverse.png` and deck covers).
- **Rationale**: Avoids duplicating ~75 MB of PNGs inside `apps/client/public/` while keeping asset URLs identical in Vite dev (`http://localhost:5173`), Vite production build (`dist/`), and future Capacitor (`003-capacitor-android`).
- **Fallback**: `TextureCache` renders a clean vector card frame (showing name, category color, level, and Force) if any texture is still loading or missing.

## 4. Mobile Landscape-First Ergonomics & Chrome DevTools Parity
- **Decision**: Design all HUD bars, hitboxes, and modals for **mobile landscape** (`>= 640x360` CSS px, typical phones `844x390` / `915x412`), enforcing:
  - `100dvh` / `100vw` viewport lock with `overflow: hidden` and `touch-action: none` on the PixiJS canvas.
  - `env(safe-area-inset-*)` padding so notched phones never clip HUD controls.
  - Minimum `40x40` CSS px tap targets for Phase Advance, Roll Dice, Pass Priority, Bluff Toggle, Hero's Map quadrants, and Ark/Deck inspection buttons.
  - Friendly **Rotate to Landscape** prompt overlay when `window.innerHeight > window.innerWidth * 1.05` (with a dismissible "Continue in Portrait" fallback for quick desktop debugging).

## 5. Turn Pacing, Bluff Mode Toggle & Target Selection Flow
- **Decision**: Implement `ClientMatchController` as a pure-TS reactive store wrapping `@invokation/engine`:
  - Subscribes UI components and PixiJS `ArenaScene` to `PlayerView` updates.
  - When `view.priority.holder === 'p2'` (AI), schedules the next `chooseAIMove(aiView)` step after a `420ms` readable delay (cancellable on unmount/rematch), logging each action in plain English.
  - Exposes a **Bluff Mode** pill in the top HUD (`Bluff: ON` by default, calling `applyMove(state, 'p1', { type: 'SET_BLUFF_MODE', enabled })`) so the human player can toggle between full reaction timing and accelerated AI turns at any time.
  - Multi-step moves (e.g., `INVOKE_HERO` → choose Column; `ACTIVATE_POWER_AREA_CARD` → choose Slot + Target Hero/Die/Discard) drive an explicit `InteractionSelectionState` machine that highlights only legal targets on the 2.5D Arena.
