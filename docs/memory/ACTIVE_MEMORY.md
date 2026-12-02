# Active Memory

- **Current Milestone**: Stage 1 (Alpha Prototype) — `001-core-engine` and `002-arena-ui` completed and published to GitHub Pages (`https://invokation-tcg.github.io/`).
- **Next Feature Spec**: `003-capacitor-android` (Vite + Capacitor Android `.apk` packaging).
- **Stage 2 Backlog Note**: Complete remaining ~25 non-Alpha cards from `Gladiators Heart` and `Mages Wisdom` CSVs, final SFX/BGM replacement, deck builder, `en`/`es`/`it` localization, and story/campaign mode.
- **Key Decisions**:
  - Client deploys cleanly from `apps/client/dist` via GitHub Actions Pages workflow (`base: '/'`).
  - Native `<dialog>` (`showModal()`) and `<input type="checkbox" switch>` applied per `modern-web-guidance`.
