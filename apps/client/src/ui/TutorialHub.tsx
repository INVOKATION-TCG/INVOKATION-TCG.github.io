import { getAvatarAssetUrl } from '../arena/assets.js';
import { getAvatarById } from '../config/avatars.js';
import { TUTORIAL_SCENARIOS } from '../config/tutorial-scenarios.js';
import { getMessages } from '../i18n/index.js';
import { loadCompletedTutorials } from '../state/tutorial-progress.js';
import type { ClientSnapshot, MatchController } from '../state/types.js';

interface TutorialHubProps {
  snapshot: ClientSnapshot;
  controller: MatchController;
  onBackToTitle: () => void;
}

export function TutorialHub({ snapshot, controller, onBackToTitle }: TutorialHubProps) {
  const t = getMessages(snapshot.locale);
  const guardian = getAvatarById('tree_guardian');
  const completed = loadCompletedTutorials();

  return (
    <main class="menu-shell tutorial-hub-shell">
      <section class="menu-card tutorial-hub-card">
        <header class="tutorial-hub-header">
          <div class="tutorial-hub-guardian">
            <img
              src={getAvatarAssetUrl(guardian.portraitFile)}
              alt={guardian.name[snapshot.locale]}
              class="tutorial-hub-portrait"
            />
          </div>

          <div class="tutorial-hub-intro">
            <p class="eyebrow">{guardian.name[snapshot.locale]}</p>
            <h1>{t.tutorialStationTitle}</h1>
            <p class="subtitle">{t.tutorialStationSubtitle}</p>
            <span class="tutorial-progress-pill">
              {t.tutorialProgress(completed.size, TUTORIAL_SCENARIOS.length)}
            </span>
          </div>
        </header>

        <div class="tutorial-cards-grid">
          {TUTORIAL_SCENARIOS.map((scenario) => {
            const isDone = completed.has(scenario.id);
            return (
              <article
                key={scenario.id}
                class={`tutorial-card ${isDone ? 'is-completed' : ''}`}
              >
                <div class="tutorial-card-top">
                  <span class="tutorial-step-badge">0{scenario.stepNumber}</span>
                  {isDone && (
                    <span class="tutorial-done-badge">✓ {t.tutorialCompletedBadge}</span>
                  )}
                </div>

                <h2>{scenario.title[snapshot.locale]}</h2>
                <p class="tutorial-card-summary">{scenario.summary[snapshot.locale]}</p>
                <p class="tutorial-card-objective">{scenario.objective[snapshot.locale]}</p>

                <div class="tutorial-card-footer">
                  <button
                    type="button"
                    class={isDone ? 'ghost-btn' : 'primary-btn'}
                    onClick={() => controller.startTutorialScenario(scenario.id)}
                  >
                    {isDone ? t.tutorialReplayBtn : t.tutorialPlayBtn}
                  </button>
                </div>
              </article>
            );
          })}
        </div>

        <footer class="menu-footer">
          <button type="button" class="ghost-btn" onClick={onBackToTitle}>
            ← {t.backToTitle}
          </button>
        </footer>
      </section>
    </main>
  );
}
