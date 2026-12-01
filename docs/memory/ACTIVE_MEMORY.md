# Active Memory

- **Current Milestone**: Stage 1 (Alpha Prototype) — Spec `002-arena-ui` implemented and passing build/typecheck/tests; pending live Chrome DevTools mobile verification (`T025`).
- **Next Feature Spec**: `003-capacitor-android` (Vite + Capacitor Android `.apk` packaging once the playable web prototype is verified).
- **Stage 2 Backlog Note**: Complete remaining ~25 non-Alpha cards from `Gladiators Heart` and `Mages Wisdom` CSVs, audio (`@pixi/sound`), deck builder, `en`/`es`/`it` localization, and story/campaign mode.
- **Key Decisions**:
  - Client uses PixiJS v8 for the 2.5D tilted Arena (`1280x720` trapezoidal projection) + Preact overlay in landscape-first mobile layout.
  - Native `<dialog>` (`showModal()`) and `<input type="checkbox" switch>` applied per `modern-web-guidance`.
