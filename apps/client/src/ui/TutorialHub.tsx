import { useEffect, useRef, useState } from 'preact/hooks';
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
import {
  MIRROR_CHALLENGES,
  type MirrorChallengeId
} from '../config/mirror-challenges.js';
import type { RoguelikeNodeType } from '../config/roguelike-run.js';
import {
  ADVANCED_TUTORIAL_SCENARIOS,
  CORE_TUTORIAL_SCENARIOS,
  TUTORIAL_SCENARIOS,
  areCoreTutorialsCompleted
} from '../config/tutorial-scenarios.js';
import { getMessages } from '../i18n/index.js';
import { loadCampaignProgress } from '../state/campaign-progress.js';
import { loadSolvedMirrorChallenges } from '../state/mirror-progress.js';
import {
  getAvailableNextNodeIds,
  loadRoguelikeRun,
  startNewRoguelikeRun
} from '../state/roguelike-progress.js';
import { loadCompletedTutorials } from '../state/tutorial-progress.js';
import { GOLDEN_ANGLE_DEG, PACK_COST_AUREAS, loadProgression } from '../state/progression.js';
import { isStationUnlocked } from '../state/unlocks.js';
import type { ClientSnapshot, MatchController } from '../state/types.js';
import { AnimatedAssetBackdrop } from './AnimatedAssetBackdrop.js';

interface TutorialHubProps {
  snapshot: ClientSnapshot;
  controller: MatchController;
  onBackToTitle: () => void;
  onOpenMarket: () => void;
}

type StoryStationTab = 0 | 1 | 2 | 3 | 4 | 5 | 'MIRROR' | 'ROGUELIKE';

export function TutorialHub({ snapshot, controller, onBackToTitle, onOpenMarket }: TutorialHubProps) {
  const t = getMessages(snapshot.locale);
  const completedTutorials = loadCompletedTutorials();
  const campaignProgress = loadCampaignProgress();
  const solvedMirrors = loadSolvedMirrorChallenges();
  const progression = loadProgression();
  const [, setRoguelikeRev] = useState(0);
  const roguelikeRun = loadRoguelikeRun();
  const roguelikeAvailableSet = new Set(getAvailableNextNodeIds(roguelikeRun));
  const roguelikeCompletedSet = new Set(roguelikeRun.completedNodeIds);
  const replayFileInputRef = useRef<HTMLInputElement | null>(null);
  const [activeStation, setActiveStation] = useState<StoryStationTab>(() =>
    areCoreTutorialsCompleted(completedTutorials) ? 1 : 0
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

  const encountersByStation: Record<
    Exclude<StoryStationTab, 0 | 'MIRROR' | 'ROGUELIKE'>,
    readonly CampaignEncounter[]
  > = {
    1: STATION_1_ENCOUNTERS,
    2: STATION_2_ENCOUNTERS,
    3: STATION_3_ENCOUNTERS,
    4: STATION_4_ENCOUNTERS,
    5: STATION_5_ENCOUNTERS
  };

  const stationEncounters: readonly CampaignEncounter[] =
    activeStation === 0 || activeStation === 'MIRROR' || activeStation === 'ROGUELIKE'
      ? []
      : encountersByStation[activeStation];

  const headerAvatarMap = {
    0: 'tree_guardian',
    1: 'carl',
    2: 'takeshi',
    3: 'lara',
    4: 'demian',
    5: 'tree_guardian',
    MIRROR: 'demian',
    ROGUELIKE: 'lara'
  } as const;
  const headerAvatar = getAvatarById(headerAvatarMap[activeStation]);
  const lara = getAvatarById('lara');

  const stationTitle =
    activeStation === 0
      ? t.tutorialStationTitle
      : activeStation === 'MIRROR'
        ? t.mirrorHubTitle
        : activeStation === 'ROGUELIKE'
          ? t.roguelikeHubTitle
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
      : activeStation === 'MIRROR'
        ? t.mirrorHubSubtitle
        : activeStation === 'ROGUELIKE'
          ? t.roguelikeHubSubtitle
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
      : activeStation === 'MIRROR'
        ? solvedMirrors.size
        : activeStation === 'ROGUELIKE'
          ? roguelikeRun.completedNodeIds.length
          : stationEncounters.filter((enc) => completedCampaignSet.has(enc.id)).length;
  const totalCount =
    activeStation === 0
      ? TUTORIAL_SCENARIOS.length
      : activeStation === 'MIRROR'
        ? MIRROR_CHALLENGES.length
        : activeStation === 'ROGUELIKE'
          ? roguelikeRun.nodes.length
          : stationEncounters.length;

  const nodeTypeLabels: Record<RoguelikeNodeType, string> = {
    DUEL: t.roguelikeNodeDuel,
    ELITE: t.roguelikeNodeElite,
    SANCTUARY: t.roguelikeNodeSanctuary,
    BOSS: t.roguelikeNodeBoss
  };

  const isDev = snapshot.playMode === 'DEV';
  const unlockCtx = {
    isDev,
    completedTutorialCount: completedTutorials.size,
    completedTutorials,
    completedEncounters: campaignProgress.completedEncounters
  };
  const tabs: Array<{ id: StoryStationTab; label: string; unlocked: boolean }> = [
    { id: 0, label: t.storyTabStation0, unlocked: isStationUnlocked(0, unlockCtx) },
    { id: 1, label: t.storyTabStation1, unlocked: isStationUnlocked(1, unlockCtx) },
    { id: 2, label: t.storyTabStation2, unlocked: isStationUnlocked(2, unlockCtx) },
    { id: 3, label: t.storyTabStation3, unlocked: isStationUnlocked(3, unlockCtx) },
    { id: 4, label: t.storyTabStation4, unlocked: isStationUnlocked(4, unlockCtx) },
    { id: 5, label: t.storyTabStation5, unlocked: isStationUnlocked(5, unlockCtx) },
    { id: 'MIRROR', label: t.storyTabMirror, unlocked: isStationUnlocked('MIRROR', unlockCtx) },
    { id: 'ROGUELIKE', label: t.storyTabRoguelike, unlocked: isStationUnlocked('ROGUELIKE', unlockCtx) }
  ];

  useEffect(() => {
    const activeTab = tabs.find((entry) => entry.id === activeStation);
    if (activeTab && !activeTab.unlocked) {
      setActiveStation(0);
    }
  }, [activeStation, isDev, completedTutorials.size, campaignProgress.completedEncounters.length]);

  return (
    <main class="menu-shell tutorial-hub-shell">
      <section class="menu-card tutorial-hub-card">
        <section class="garden-hub-banner" aria-label={t.gardenTitle}>
          <AnimatedAssetBackdrop
            staticSrc={getStageAssetUrl('stage_bloom.webp')}
            targetAsset="stage_bloom.webp"
            className="garden-hub-bg"
            enabled={snapshot.animationsEnabled}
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
              <span class="reward-chip is-gate">
                {t.gardenNextPackProgress}: {Math.min(progression.aureas, PACK_COST_AUREAS)}/
                {PACK_COST_AUREAS}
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
              disabled={!tab.unlocked}
              title={!tab.unlocked ? t.storyTabLockedHint : undefined}
              class={`story-station-tab ${activeStation === tab.id ? 'is-active' : ''} ${
                !tab.unlocked ? 'is-locked' : ''
              }`}
              onClick={() => tab.unlocked && setActiveStation(tab.id)}
            >
              {!tab.unlocked ? `🔒 ${tab.label}` : tab.label}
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
          <div class="tutorial-tier-sections">
            <section class="tutorial-tier-block">
              <div class="tutorial-tier-heading">
                <h3>{t.tutorialCoreSectionTitle}</h3>
                <p>{t.tutorialCoreSectionSubtitle}</p>
              </div>
              <div class="tutorial-cards-grid">
                {CORE_TUTORIAL_SCENARIOS.map((scenario) => {
                  const isDone = completedTutorials.has(scenario.id);
                  return (
                    <article
                      key={scenario.id}
                      class={`tutorial-card ${isDone ? 'is-completed' : ''}`}
                    >
                      <div class="tutorial-card-top">
                        <span class="tutorial-step-badge">
                          {String(scenario.stepNumber).padStart(2, '0')}
                        </span>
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
            </section>

            <section class="tutorial-tier-block is-advanced">
              <div class="tutorial-tier-heading">
                <h3>{t.tutorialAdvSectionTitle}</h3>
                <p>{t.tutorialAdvSectionSubtitle}</p>
              </div>
              <div class="tutorial-cards-grid">
                {ADVANCED_TUTORIAL_SCENARIOS.map((scenario) => {
                  const isDone = completedTutorials.has(scenario.id);
                  return (
                    <article
                      key={scenario.id}
                      class={`tutorial-card is-advanced-tier ${isDone ? 'is-completed' : ''}`}
                    >
                      <div class="tutorial-card-top">
                        <span class="tutorial-step-badge">
                          {String(scenario.stepNumber).padStart(2, '0')}
                        </span>
                        {isDone ? (
                          <span class="tutorial-done-badge">✓ {t.tutorialCompletedBadge}</span>
                        ) : (
                          <span class="tutorial-bonus-badge">{t.tutorialAdvBonusBadge}</span>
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
            </section>
          </div>
        ) : activeStation === 'MIRROR' ? (
          <div class="tutorial-cards-grid">
            {MIRROR_CHALLENGES.map((challenge) => {
              const isDone = solvedMirrors.has(challenge.id);
              return (
                <article
                  key={challenge.id}
                  class={`tutorial-card ${isDone ? 'is-completed' : ''}`}
                >
                  <div class="tutorial-card-top">
                    <span class="tutorial-step-badge">M{challenge.stepNumber}</span>
                    {isDone && (
                      <span class="tutorial-done-badge">✓ {t.tutorialCompletedBadge}</span>
                    )}
                  </div>

                  <h2>{challenge.title[snapshot.locale]}</h2>
                  <p class="tutorial-card-summary">{challenge.summary[snapshot.locale]}</p>
                  <p class="tutorial-card-objective">{challenge.objective[snapshot.locale]}</p>

                  <div class="tutorial-card-footer">
                    <button
                      type="button"
                      class={isDone ? 'ghost-btn' : 'primary-btn'}
                      onClick={() => controller.startMirrorChallenge(challenge.id as MirrorChallengeId)}
                    >
                      {isDone ? t.tutorialReplayBtn : t.mirrorPlayBtn}
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        ) : activeStation === 'ROGUELIKE' ? (
          <section class="roguelike-board" aria-label={t.roguelikeHubTitle}>
            <div class="roguelike-toolbar">
              <div class="roguelike-stats">
                <span class={`roguelike-status-pill is-${roguelikeRun.status.toLowerCase()}`}>
                  {roguelikeRun.status === 'WON'
                    ? t.roguelikeStatusWon
                    : roguelikeRun.status === 'LOST'
                      ? t.roguelikeStatusLost
                      : t.roguelikeStatusActive}
                </span>
                <span class="tutorial-progress-pill">
                  {t.roguelikeWinsLabel}: {roguelikeRun.wins} · {t.roguelikeBestLabel}:{' '}
                  {roguelikeRun.bestWins}
                </span>
              </div>

              <div class="roguelike-toolbar-actions">
                <input
                  ref={replayFileInputRef}
                  type="file"
                  accept=".json,application/json"
                  style={{ display: 'none' }}
                  onChange={async (e) => {
                    const file = e.currentTarget.files?.[0];
                    e.currentTarget.value = '';
                    if (!file) return;
                    try {
                      const raw = await file.text();
                      const res = controller.importMatchReplay(raw);
                      if (!res.ok) {
                        window.alert(`${t.importReplayError}${res.error ? `: ${res.error}` : ''}`);
                      }
                    } catch (err) {
                      window.alert(
                        `${t.importReplayError}: ${err instanceof Error ? err.message : String(err)}`
                      );
                    }
                  }}
                />
                <button
                  type="button"
                  class="ghost-btn"
                  onClick={() => replayFileInputRef.current?.click()}
                >
                  {t.roguelikeLoadReplayBtn}
                </button>
                <button
                  type="button"
                  class="primary-btn"
                  onClick={() => {
                    startNewRoguelikeRun();
                    setRoguelikeRev((rev) => rev + 1);
                  }}
                >
                  {t.roguelikeNewRunBtn}
                </button>
              </div>
            </div>

            <div class="roguelike-tiers">
              {[1, 2, 3, 4, 5, 6].map((tierNum) => {
                const tierNodes = roguelikeRun.nodes.filter((n) => n.tier === tierNum);
                return (
                  <div key={tierNum} class="roguelike-tier-row">
                    <span class="roguelike-tier-label">
                      {t.roguelikeTierLabel} {tierNum}
                    </span>
                    <div class="roguelike-tier-nodes">
                      {tierNodes.map((node) => {
                        const isDone = roguelikeCompletedSet.has(node.id);
                        const isAvailable = roguelikeAvailableSet.has(node.id);
                        const oppAvatar = node.opponentAvatarId
                          ? getAvatarById(node.opponentAvatarId)
                          : null;
                        return (
                          <article
                            key={node.id}
                            class={`tutorial-card roguelike-node-card is-path-${node.path.toLowerCase()} ${
                              isDone ? 'is-completed' : isAvailable ? 'is-available' : 'is-locked'
                            }`}
                          >
                            <div class="tutorial-card-top">
                              <div class="campaign-opponent-badge">
                                {oppAvatar && (
                                  <img
                                    src={getAvatarAssetUrl(oppAvatar.squareFile)}
                                    alt={oppAvatar.name[snapshot.locale]}
                                    class="campaign-opponent-thumb"
                                  />
                                )}
                                <span class="tutorial-step-badge">
                                  {t.mapPaths[node.path].title} · {nodeTypeLabels[node.type]}
                                </span>
                              </div>
                              {isDone && (
                                <span class="tutorial-done-badge">✓ {t.tutorialCompletedBadge}</span>
                              )}
                            </div>

                            <h2>{node.title[snapshot.locale]}</h2>
                            <p class="tutorial-card-summary">{node.description[snapshot.locale]}</p>
                            <p class="campaign-reward-pill">
                              +{node.rewardAureas} {t.gardenAureasLabel} · +{node.rewardXp}{' '}
                              {t.gardenXpLabel}
                            </p>

                            <div class="tutorial-card-footer">
                              <button
                                type="button"
                                class={isAvailable ? 'primary-btn' : 'ghost-btn'}
                                disabled={!isAvailable}
                                onClick={() => {
                                  controller.startRoguelikeNode(node.id);
                                  setRoguelikeRev((rev) => rev + 1);
                                }}
                              >
                                {isDone
                                  ? `✓ ${t.tutorialCompletedBadge}`
                                  : isAvailable
                                    ? node.type === 'SANCTUARY'
                                      ? t.roguelikeSanctuaryBtn
                                      : t.roguelikeStartNodeBtn
                                    : t.roguelikeLockedNodeLabel}
                              </button>
                            </div>
                          </article>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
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
            <AnimatedAssetBackdrop
              staticSrc={getStageAssetUrl('stage_end.webp')}
              targetAsset="stage_end.webp"
              className="campaign-end-bg"
              enabled={snapshot.animationsEnabled}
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
