import {
  getAllCardDefinitions,
  getCardDefinition,
  type CardInstance,
  type PlayerView
} from '@invokation/engine';
import { useMemo, useState } from 'preact/hooks';
import { TUTORIAL_SCENARIOS } from '../config/tutorial-scenarios.js';
import { getMessages } from '../i18n/index.js';
import { loadCampaignProgress } from '../state/campaign-progress.js';
import {
  AMAZON_GATE_XP,
  CRAFT_CARD_ESSENCE_COST,
  MARKET_PACKS,
  PACK_COST_AUREAS,
  claimFreeStarterPack,
  craftCard,
  isPackUnlocked,
  loadProgression,
  openSealedPack,
  type PackPullEntry,
  type PlayerProgression
} from '../state/progression.js';
import { loadCompletedTutorials } from '../state/tutorial-progress.js';
import type { ClientSnapshot, MatchController } from '../state/types.js';
import { CardFace } from './CardFace.js';

interface MerchantsMarketViewProps {
  snapshot: ClientSnapshot;
  controller: MatchController;
  onBackToTitle: () => void;
}

function createPullCardContext(code: string, idx: number): { instance: CardInstance; view: PlayerView } {
  const instance: CardInstance = {
    instanceId: `market-${code}-${idx}`,
    definitionCode: code,
    ownerId: 'p1',
    commanderId: 'p1',
    attackedCountThisTurn: 0,
    wasAlphaAtBattleStart: false,
    cannotAttackThisTurn: false,
    cannotFallInBattleRemaining: 0,
    skillUsedThisTurn: false,
    skillsNegatedUntilTurnEnd: false,
    forceModifiers: [],
    attachedPowerUpIds: []
  };
  const view = {
    visibleCards: { [instance.instanceId]: instance },
    searchableDeckCards: {}
  } as unknown as PlayerView;
  return { instance, view };
}

export function MerchantsMarketView({
  snapshot,
  onBackToTitle
}: MerchantsMarketViewProps) {
  const t = getMessages(snapshot.locale);
  const [progression, setProgression] = useState<PlayerProgression>(() => loadProgression());
  const [lastPulls, setLastPulls] = useState<PackPullEntry[] | null>(null);
  const [craftSearch, setCraftSearch] = useState('');
  const campaign = loadCampaignProgress();

  const craftableCards = useMemo(() => {
    const q = craftSearch.trim().toLowerCase();
    return getAllCardDefinitions()
      .filter((card) => card.category !== 'MAP')
      .filter((card) => {
        if (!q) return true;
        return (
          card.name.toLowerCase().includes(q) ||
          (card.civilization ?? '').toLowerCase().includes(q) ||
          card.code.toLowerCase().includes(q)
        );
      })
      .slice(0, 24);
  }, [craftSearch]);

  const totalOwned = Object.values(progression.collection).reduce((sum, q) => sum + q, 0);
  const isDev = snapshot.playMode === 'DEV';
  const station0Done = loadCompletedTutorials().size >= TUTORIAL_SCENARIOS.length;
  const canClaimFreePack = !progression.freeStarterPackClaimed && (isDev || station0Done);

  const handleClaimFreePack = () => {
    const result = claimFreeStarterPack();
    if (!result.ok) return;
    setProgression(result.progression);
    setLastPulls(result.pulls);
  };

  const handleOpenPack = (packId: string) => {
    const result = openSealedPack(packId, campaign.completedEncounters);
    if (!result.ok) return;
    setProgression(result.progression);
    setLastPulls(result.pulls);
  };

  const handleCraft = (code: string) => {
    const res = craftCard(code);
    if (!res.ok) return;
    setProgression(res.progression);
  };

  return (
    <main class="menu-shell market-shell">
      <section class="menu-card market-card">
        <header class="deck-builder-top">
          <div>
            <p class="eyebrow">
              {t.marketCollectionCount}: {totalOwned}
            </p>
            <h1>{t.marketTitle}</h1>
            <p class="subtitle">{t.marketSubtitle}</p>
          </div>

          <div class="market-currency-strip">
            <span class="reward-chip is-xp">
              {progression.xp} {t.gardenXpLabel}
            </span>
            <span class="reward-chip is-aureas">
              {progression.aureas} {t.gardenAureasLabel}
            </span>
            <span class="reward-chip is-essence">
              {progression.essence} {t.gardenEssenceLabel}
            </span>
            <span class="reward-chip is-gate">
              {t.marketChampionProgress}: {Math.min(progression.xp, AMAZON_GATE_XP)}/{AMAZON_GATE_XP}{' '}
              {t.gardenXpLabel}
            </span>
            <button type="button" class="ghost-btn" onClick={onBackToTitle}>
              ← {t.backToTitle}
            </button>
          </div>
        </header>

        {canClaimFreePack && (
          <section class="market-free-starter-banner">
            <strong>🎁 {t.marketFreePackTitle}</strong>
            <button type="button" class="primary-btn" onClick={handleClaimFreePack}>
              {t.marketFreePackBtn}
            </button>
          </section>
        )}

        {lastPulls && (
          <section class="market-pulls-banner" aria-label={t.marketPackPullTitle}>
            <h3>{t.marketPackPullTitle}</h3>
            <div class="market-pulls-grid">
              {lastPulls.map((pull, idx) => {
                const ctx = createPullCardContext(pull.code, idx);
                const def = getCardDefinition(pull.code);
                return (
                  <div key={`${pull.code}-${idx}`} class="market-pull-item">
                    <CardFace
                      instance={ctx.instance}
                      view={ctx.view}
                      locale={snapshot.locale}
                      className="market-pull-face"
                    />
                    <strong>{def.name}</strong>
                    <span
                      class={`market-pull-tag ${pull.isDuplicateEssence ? 'is-dup' : 'is-new'}`}
                    >
                      {pull.isDuplicateEssence
                        ? t.marketDuplicateBadge(pull.essenceGained)
                        : `${t.marketNewCardBadge} (${pull.newOwnedCount}/3)`}
                    </span>
                  </div>
                );
              })}
            </div>
          </section>
        )}

        <div class="tutorial-cards-grid">
          {MARKET_PACKS.map((pack) => {
            const unlocked = isPackUnlocked(pack, progression.xp, campaign.completedEncounters);
            const canAfford = progression.aureas >= PACK_COST_AUREAS;
            return (
              <article
                key={pack.id}
                class={`tutorial-card market-pack-card ${unlocked ? '' : 'is-locked'}`}
              >
                <div class="tutorial-card-top">
                  <span class="tutorial-step-badge">{pack.stationLabel[snapshot.locale]}</span>
                  {!unlocked && (
                    <span class="deck-validation-pill is-invalid">
                      🔒 {t.marketLockedBadge}
                    </span>
                  )}
                </div>

                <h2>{pack.name[snapshot.locale]}</h2>
                <p class="tutorial-card-summary">{pack.description[snapshot.locale]}</p>
                {!unlocked && (
                  <p class="campaign-reward-pill">
                    {t.marketChampionGateHint(pack.requiredXp)}
                  </p>
                )}

                <div class="tutorial-card-footer">
                  <button
                    type="button"
                    class="primary-btn"
                    disabled={!unlocked || !canAfford}
                    onClick={() => handleOpenPack(pack.id)}
                  >
                    {t.marketOpenPackBtn} ({PACK_COST_AUREAS} {t.gardenAureasLabel})
                  </button>
                </div>
              </article>
            );
          })}
        </div>

        <section class="market-craft-section">
          <div class="market-craft-header">
            <h3>
              {t.marketCraftTitle} ({CRAFT_CARD_ESSENCE_COST} {t.gardenEssenceLabel})
            </h3>
            <input
              type="search"
              class="deck-builder-search"
              value={craftSearch}
              placeholder={t.deckBuilderSearchPlaceholder}
              onInput={(e) => setCraftSearch(e.currentTarget.value)}
            />
          </div>

          <ul class="market-craft-list">
            {craftableCards.map((card) => {
              const owned = progression.collection[card.code] ?? 0;
              const canCraft = owned < 3 && progression.essence >= CRAFT_CARD_ESSENCE_COST;
              return (
                <li key={card.code}>
                  <div class="market-craft-meta">
                    <strong>{card.name}</strong>
                    <small>
                      {card.civilization ?? card.category} · {owned}/3
                    </small>
                  </div>
                  <button
                    type="button"
                    class="ghost-btn"
                    disabled={!canCraft}
                    onClick={() => handleCraft(card.code)}
                  >
                    {t.marketCraftBtn}
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      </section>
    </main>
  );
}
