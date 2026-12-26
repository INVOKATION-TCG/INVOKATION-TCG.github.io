import {
  getAllCardDefinitions,
  getCardDefinition,
  type CardInstance,
  type Civilization,
  type PlayerView
} from '@invokation/engine';
import { useMemo, useState } from 'preact/hooks';
import { TUTORIAL_SCENARIOS } from '../config/tutorial-scenarios.js';
import { getLocalizedCard, getMessages } from '../i18n/index.js';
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
  const [craftCivFilter, setCraftCivFilter] = useState<'ALL' | Civilization>('ALL');
  const [craftLevelFilter, setCraftLevelFilter] = useState<'ALL' | number>('ALL');
  const campaign = loadCampaignProgress();

  const allCraftablePool = useMemo(
    () => getAllCardDefinitions().filter((card) => card.category !== 'MAP'),
    []
  );

  const availableCivs = useMemo(() => {
    const set = new Set<Civilization>();
    for (const card of allCraftablePool) {
      if (card.civilization) set.add(card.civilization);
    }
    return Array.from(set).sort();
  }, [allCraftablePool]);

  const availableLevels = useMemo(() => {
    const set = new Set<number>();
    for (const card of allCraftablePool) {
      if (card.level !== null) set.add(card.level);
    }
    return Array.from(set).sort((a, b) => a - b);
  }, [allCraftablePool]);

  const craftableCards = useMemo(() => {
    const q = craftSearch.trim().toLowerCase();
    return allCraftablePool
      .filter((card) => {
        if (craftCivFilter !== 'ALL' && card.civilization !== craftCivFilter) return false;
        if (craftLevelFilter !== 'ALL' && card.level !== craftLevelFilter) return false;
        if (!q) return true;
        const loc = getLocalizedCard(card.code, snapshot.locale);
        const civLabel = card.civilization ? t.civilizations[card.civilization].toLowerCase() : '';
        return (
          loc.name.toLowerCase().includes(q) ||
          card.name.toLowerCase().includes(q) ||
          (card.civilization ?? '').toLowerCase().includes(q) ||
          civLabel.includes(q) ||
          card.code.toLowerCase().includes(q)
        );
      })
      .slice(0, 24);
  }, [allCraftablePool, craftCivFilter, craftLevelFilter, craftSearch, snapshot.locale, t]);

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
                const loc = getLocalizedCard(def.code, snapshot.locale);
                return (
                  <div key={`${pull.code}-${idx}`} class="market-pull-item">
                    <CardFace
                      instance={ctx.instance}
                      view={ctx.view}
                      locale={snapshot.locale}
                      className="market-pull-face"
                    />
                    <strong>{loc.name}</strong>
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
            <div class="market-craft-controls">
              <input
                type="search"
                class="deck-builder-search"
                value={craftSearch}
                placeholder={t.deckBuilderSearchPlaceholder}
                onInput={(e) => setCraftSearch(e.currentTarget.value)}
              />
              <select
                class="deck-builder-filter-select"
                aria-label={t.deckFilterCivAria}
                value={craftCivFilter}
                onChange={(e) => setCraftCivFilter(e.currentTarget.value as 'ALL' | Civilization)}
              >
                <option value="ALL">{t.deckFilterCivAll}</option>
                {availableCivs.map((civ) => (
                  <option key={civ} value={civ}>
                    {civ} · {t.civilizations[civ]}
                  </option>
                ))}
              </select>
              <select
                class="deck-builder-filter-select"
                aria-label={t.deckFilterLevelAria}
                value={craftLevelFilter === 'ALL' ? 'ALL' : String(craftLevelFilter)}
                onChange={(e) => {
                  const raw = e.currentTarget.value;
                  setCraftLevelFilter(raw === 'ALL' ? 'ALL' : Number(raw));
                }}
              >
                <option value="ALL">{t.deckFilterLevelAll}</option>
                {availableLevels.map((lv) => (
                  <option key={lv} value={String(lv)}>
                    {t.deckFilterLevelOption(lv)}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <ul class="market-craft-list">
            {craftableCards.map((card) => {
              const owned = progression.collection[card.code] ?? 0;
              const canCraft = owned < 3 && progression.essence >= CRAFT_CARD_ESSENCE_COST;
              const loc = getLocalizedCard(card.code, snapshot.locale);
              return (
                <li key={card.code}>
                  <div class="market-craft-meta">
                    <strong>{loc.name}</strong>
                    <small>
                      {card.civilization ? t.civilizations[card.civilization] : card.category}
                      {card.level !== null ? ` · ${t.deckFilterLevelOption(card.level)}` : ''} · {owned}/3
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
