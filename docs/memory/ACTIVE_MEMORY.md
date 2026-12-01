# Active Memory

- **Current Milestone**: Stage 1 (Alpha Prototype) — Spec `001-core-engine` completed and verified.
- **Next Feature Spec**: `002-arena-ui` (PixiJS v8 2.5D tilted Arena + HTML/CSS overlay in English + 1v1 vs. Heuristic AI, validated in Vite + Chrome DevTools Mobile).
- **Stage 2 Backlog Note**: Complete remaining ~25 non-Alpha cards from `Gladiators Heart` and `Mages Wisdom` CSVs, audio (`@pixi/sound`), deck builder, `en`/`es`/`it` localization, and story/campaign mode.
- **Key Decisions**:
  - `bluffMode` defaults to `true` per player (`SET_BLUFF_MODE` move toggles in real time; when `false`, empty priority windows auto-pass while windows with real legal responses still prompt).
  - Effect costs (discards, self-Ark sends) execute at resolution time per Rulebook 13.4.1.
  - `Herald of Ego`'s `+8F` modifier uses `duration: 'WHILE_ALPHA'`.
