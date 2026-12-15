import { useEffect, useState } from 'preact/hooks';
import { getAvatarAssetUrl, getStageAssetUrl } from '../arena/assets.js';
import { soundManager } from '../audio/sound-manager.js';
import { getAvatarById } from '../config/avatars.js';
import {
  STATION_1_ENCOUNTERS,
  STATION_2_ENCOUNTERS,
  STATION_3_ENCOUNTERS,
  STATION_4_ENCOUNTERS,
  STATION_5_ENCOUNTERS,
  type CampaignEncounter
} from '../config/campaign-stations.js';
import { TUTORIAL_SCENARIOS } from '../config/tutorial-scenarios.js';
import { getMessages } from '../i18n/index.js';
import { loadCampaignProgress } from '../state/campaign-progress.js';
import { loadCompletedTutorials } from '../state/tutorial-progress.js';
import { GOLDEN_ANGLE_DEG, loadProgression } from '../state/progression.js';
import type { ClientSnapshot, MatchController } from '../state/types.js';

interface TutorialHubProps {
  snapshot: ClientSnapshot;
  controller: MatchController;
  onBackToTitle: () => void;
  onOpenMarket: () => void;
}

type StoryStationTab = 0 | 1 | 2 | 3 | 4 | 5;

export function TutorialHub({ snapshot, controller, onBackToTitle, onOpenMarket }: TutorialHubProps) {
  const t = getMessages(snapshot.locale);
  const completedTutorials = loadCompletedTutorials();
  const campaignProgress = loadCampaignProgress();
  const progression = loadProgression();
  const [activeStation, setActiveStation] = useState<StoryStationTab>(() =>
    completedTutorials.size >= TUTORIAL_SCENARIOS.length ? 1 : 0
  );
  const [endScreenOpen, setEndScreenOpen] = useState(false);

  useEffect(() => {
    if (!endScreenOpen) return;
    soundManager.setMusicContext('CREDITS');
    return () => {
      soundManager.setMusicContext('HUB');
    };
  }, [endScreenOpen]);

  const completedCampaignSet = new Set(campaignProgress.completedEncounters);

  const encountersByStation: Record<Exclude<StoryStationTab, 0>, readonly CampaignEncounter[]> = {
    1: STATION_1_ENCOUNTERS,
    2: STATION_2_ENCOUNTERS,
    3: STATION_3_ENCOUNTERS,
    4: STATION_4_ENCOUNTERS,
    5: STATION_5_ENCOUNTERS
  };

  const stationEncounters: readonly CampaignEncounter[] =
    activeStation === 0 ? [] : encountersByStation[activeStation];

  const headerAvatarMap = {
    0: 'tree_guardian',
    1: 'carl',
    2: 'takeshi',
    3: 'lara',
    4: 'demian',
    5: 'tree_guardian'
  } as const;
  const headerAvatar = getAvatarById(headerAvatarMap[activeStation]);
  const lara = getAvatarById('lara');

  const stationTitle =
    activeStation === 0
      ? t.tutorialStationTitle
      : activeStation === 1
        ? t.campaignStation1Title
        : activeStation === 2
          ? t.campaignStation2Title
          : activeStation === 3
            ? t.campaignStation3Title
            : activeStation === 4
              ? t.campaignStation4Title
              : t.campaignStation5Title;

  const stationSubtitle =
    activeStation === 0
      ? t.tutorialStationSubtitle
      : activeStation === 1
        ? t.campaignStation1Subtitle
        : activeStation === 2
          ? t.campaignStation2Subtitle
          : activeStation === 3
            ? t.campaignStation3Subtitle
            : activeStation === 4
              ? t.campaignStation4Subtitle
              : t.campaignStation5Subtitle;

  const doneCount =
    activeStation === 0
      ? completedTutorials.size
      : stationEncounters.filter((enc) => completedCampaignSet.has(enc.id)).length;
  const totalCount =
    activeStation === 0 ? TUTORIAL_SCENARIOS.length : stationEncounters.length;

  const tabs: Array<{ id: StoryStationTab; label: string }> = [
    { id: 0, label: t.storyTabStation0 },
    { id: 1, label: t.storyTabStation1 },
    { id: 2, label: t.storyTabStation2 },
    { id: 3, label: t.storyTabStation3 },
    { id: 4, label: t.storyTabStation4 },
    { id: 5, label: t.storyTabStation5 }
  ];

  return (
    <main class="menu-shell tutorial-hub-shell">
      <section class="menu-card tutorial-hub-card">
        <section class="garden-hub-banner" aria-label={t.gardenTitle}>
          <img
            src={getStageAssetUrl('stage_bloom.webp')}
            alt=""
            class="garden-hub-bg"
            aria-hidden="true"
          />
          <div class="garden-hub-overlay">
            <div class="garden-guides-block">
              <div class="garden-leaves" aria-hidden="true">
                {[0, 1, 2].map((leafIdx) => (
                  <span
                    key={leafIdx}
                    class="garden-golden-leaf"
                    style={{
                      transform: `rotate(${Math.round(leafIdx * GOLDEN_ANGLE_DEG * 10) / 10}deg)`
                    }}
                  >
                    ✦
                  </span>
                ))}
              </div>
              <div>
                <p class="eyebrow">{t.gardenTitle}</p>
                <strong>{t.gardenGuidesLabel}</strong>
                <p class="garden-guides-quote">{t.gardenGuidesQuote}</p>
              </div>
            </div>

            <div class="garden-economy-actions">
              <span class="reward-chip is-xp">
                {progression.xp} {t.gardenXpLabel}
              </span>
              <span class="reward-chip is-aureas">
                {progression.aureas} {t.gardenAureasLabel}
              </span>
              <button type="button" class="primary-btn" onClick={onOpenMarket}>
                {t.gardenOpenMarketBtn}
              </button>
            </div>
          </div>
        </section>

        <div class="story-station-tabs" role="tablist" aria-label={t.modeStory}>
          {tabs.map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={activeStation === tab.id}
              class={`story-station-tab ${activeStation === tab.id ? 'is-active' : ''}`}
              onClick={() => setActiveStation(tab.id)}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <header class="tutorial-hub-header">
          <div class="tutorial-hub-guardian">
            <img
              src={getAvatarAssetUrl(headerAvatar.portraitFile)}
              alt={headerAvatar.name[snapshot.locale]}
              class="tutorial-hub-portrait"
            />
          </div>

          <div class="tutorial-hub-intro">
            <p class="eyebrow">{headerAvatar.name[snapshot.locale]}</p>
            <h1>{stationTitle}</h1>
            <p class="subtitle">{stationSubtitle}</p>
            <span class="tutorial-progress-pill">{t.tutorialProgress(doneCount, totalCount)}</span>
          </div>
        </header>

        {activeStation === 0 ? (
          <div class="tutorial-cards-grid">
            {TUTORIAL_SCENARIOS.map((scenario) => {
              const isDone = completedTutorials.has(scenario.id);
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
        ) : (
          <div class="tutorial-cards-grid">
            {stationEncounters.map((encounter) => {
              const isDone = completedCampaignSet.has(encounter.id);
              const oppAvatar = getAvatarById(encounter.opponentAvatarId);
              return (
                <article
                  key={encounter.id}
                  class={`tutorial-card campaign-encounter-card ${isDone ? 'is-completed' : ''}`}
                >
                  <div class="tutorial-card-top">
                    <div class="campaign-opponent-badge">
                      <img
                        src={getAvatarAssetUrl(oppAvatar.squareFile)}
                        alt={oppAvatar.name[snapshot.locale]}
                        class="campaign-opponent-thumb"
                      />
                      <span class="tutorial-step-badge">
                        {encounter.stationNumber}.{encounter.order}
                      </span>
                    </div>
                    {isDone && (
                      <span class="tutorial-done-badge">✓ {t.tutorialCompletedBadge}</span>
                    )}
                  </div>

                  <h2>{encounter.title[snapshot.locale]}</h2>
                  <p class="tutorial-card-summary">{encounter.loreBrief[snapshot.locale]}</p>
                  <p class="campaign-reward-pill">
                    {t.campaignRewardLabel}: {encounter.rewardLabel[snapshot.locale]}
                  </p>

                  <div class="tutorial-card-footer">
                    <button
                      type="button"
                      class={isDone ? 'ghost-btn' : 'primary-btn'}
                      onClick={() => controller.startCampaignEncounter(encounter.id)}
                    >
                      {isDone ? t.campaignRematchBtn : t.campaignChallengeBtn}
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}

        <footer class="menu-footer">
          <button type="button" class="ghost-btn" onClick={onBackToTitle}>
            ← {t.backToTitle}
          </button>

          {activeStation === 5 && (
            <button
              type="button"
              class="primary-btn"
              onClick={() => setEndScreenOpen(true)}
            >
              {t.campaignEndScreenBtn}
            </button>
          )}
        </footer>
      </section>

      {endScreenOpen && (
        <div class="campaign-end-backdrop" role="dialog" aria-modal="true" aria-label={t.campaignEndScreenTitle}>
          <div class="campaign-end-card">
            <img
              src={getStageAssetUrl('stage_end.webp')}
              alt=""
              class="campaign-end-bg"
              aria-hidden="true"
            />
            <div class="campaign-end-content">
              <img
                src={getAvatarAssetUrl(lara.portraitFile)}
                alt={lara.name[snapshot.locale]}
                class="campaign-end-lara"
              />
              <div class="campaign-end-copy">
                <p class="eyebrow">{lara.name[snapshot.locale]}</p>
                <h2>{t.campaignEndScreenTitle}</h2>
                <blockquote class="campaign-end-quote">{t.campaignEndScreenQuote}</blockquote>
                <p>{t.campaignEndScreenSub}</p>
                <button
                  type="button"
                  class="primary-btn"
                  onClick={() => setEndScreenOpen(false)}
                >
                  {t.close}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
