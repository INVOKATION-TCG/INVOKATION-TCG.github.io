# Feature Specification: Card-Art Cohesive Visual Theme (Bronze, Obsidian & Runic Emerald)

**Feature Branch**: `006-card-art-theme-restyle`

**Created**: 2026-12-07

**Status**: Implemented

**Input**: User request: "Me parece que los estilos (azul y amarillo) del juego desencajan un poco de la estetica del juego fisico de cartas, podrias actuar como diseñador y analizar los estilos que existen en el arte intrinseca del juego para luego armar un plan de re estilado en consecuencia?"

## Design Principles Derived From Physical Card Artwork

Analysis of `assets/Gladiator_s Heart Deck/` and `assets/Mage_s Wisdom Deck/` (`Card Reverse.webp`, `Deck Cover GLHE text.webp`, `deck cover_MAWI text.webp`, `GLHEIT0001.webp`, `MAWIIT0031.webp`, `example GLHE.webp`) establishes four core visual anchors:

1. **Burnished Bronze & Antique Gold** (`#d4a442`, `#f0cb72`, `#8c6220`) in place of flat web amber/yellow.
2. **Warm Obsidian & Moss-Stone Surfaces** (`#0e0c09`, `rgba(18, 15, 11, 0.94)`) in place of cool SaaS slate blue (`#0f172a`).
3. **Runic Emerald Secondary Accents** (`#2ea066`, `#39b879`, `#4ade80`) echoing the reverse card art and corner jewel inlays, replacing neon web cyan (`#38bdf8`).
4. **Classical Epigraphic Display Typography** (`Cinzel` with offline fallback `Georgia, 'Times New Roman', serif`) for headings and banners, preserving `system-ui` for compact rules/numbers readability on mobile.

## Acceptance Criteria

1. All DOM panels, modals, buttons, HUD pills, phase rail items, banners, and scrollbars use the Bronze/Obsidian/Emerald/Parchment token palette in `apps/client/src/styles/app.css`.
2. `apps/client/index.html` loads `Cinzel` (`display=swap`) with safe offline serif fallback and matching `#0e0c09` `theme-color`.
3. PixiJS Arena (`arena-scene.ts` and `card-sprite.ts`) uses runic emerald and antique bronze/gold for playable card halos, power slot drag guides, and slot frames while preserving rule-communicating colors (red/blue dice and the 4 Hero's Map quadrant colors).
4. `typecheck`, unit tests across `@invokation/engine` and `@invokation/client`, and production `vite build` pass with zero errors.
