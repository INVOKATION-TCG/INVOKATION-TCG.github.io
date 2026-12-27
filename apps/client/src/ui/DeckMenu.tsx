import {
  getAllCardDefinitions,
  getAllDeckRecipes,
  getCardDefinition,
  getDeckRecipe,
  type AiDifficultyProfile,
  type CardInstance,
  type DeckRecipe,
  type PlayerView
} from '@invokation/engine';
import { useEffect, useRef, useState } from 'preact/hooks';
import { soundManager } from '../audio/sound-manager.js';
import { DECK_COVER_BY_ID, getCardArtworkUrl } from '../arena/assets.js';
import {
  LOCALE_LABELS,
  SUPPORTED_LOCALES,
  getLocalizedCard,
  getMessages
} from '../i18n/index.js';
import { exitNativeApp, isNativeApp } from '../native/capacitor-bridge.js';
import { loadCampaignProgress } from '../state/campaign-progress.js';
import { loadCustomDecks, toDeckRecipe, validateDeck } from '../state/deck-builder.js';
import { loadProgression } from '../state/progression.js';
import { getUnlockedAiDeckIds, getUnlockedPlayerDeckIds } from '../state/unlocks.js';
import type { ClientSnapshot, MatchController } from '../state/types.js';
import { CardFace } from './CardFace.js';

interface DeckMenuProps {
  snapshot: ClientSnapshot;
  controller: MatchController;
  onBackToTitle?: () => void;
}

const SWIPE_THRESHOLD_PX = 36;
const TAP_SLOP_PX = 10;

function createPreviewCardContext(code: string): { instance: CardInstance; view: PlayerView } {
  const instance: CardInstance = {
    instanceId: `preview-${code}`,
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

interface DeckCarouselPanelProps {
  sideLabel: string;
  sideRole: 'player' | 'ai';
  recipes: DeckRecipe[];
  selectedDeckId: string;
  viewCardsLabel: string;
  onSelectDeck: (deckId: string) => void;
  onInspectDeck: (deckId: string) => void;
}

function DeckCarouselPanel({
  sideLabel,
  sideRole,
  recipes,
  selectedDeckId,
  viewCardsLabel,
  onSelectDeck,
  onInspectDeck
}: DeckCarouselPanelProps) {
  const currentIdx = Math.max(
    0,
    recipes.findIndex((r) => r.id === selectedDeckId)
  );
  const deck = recipes[currentIdx] ?? recipes[0];
  const [dragOffsetX, setDragOffsetX] = useState(0);
  const swipeRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    moved: boolean;
  } | null>(null);
  const suppressClickRef = useRef(false);

  if (!deck) return null;

  const cover =
    DECK_COVER_BY_ID[deck.id] ??
    (deck.cards[0] ? `${deck.cards[0].code}.webp` : DECK_COVER_BY_ID['gladiators-heart']);
  const totalCards = deck.cards.reduce((sum, entry) => sum + entry.quantity, 0);

  const cycleDeck = (delta: number) => {
    if (recipes.length <= 1) return;
    const nextIdx = (currentIdx + delta + recipes.length) % recipes.length;
    const target = recipes[nextIdx];
    if (target) onSelectDeck(target.id);
  };

  const handlePointerDown = (e: PointerEvent) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    suppressClickRef.current = false;
    swipeRef.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      moved: false
    };
  };

  const handlePointerMove = (e: PointerEvent) => {
    const state = swipeRef.current;
    if (!state || state.pointerId !== e.pointerId) return;
    const dx = e.clientX - state.startX;
    const dy = e.clientY - state.startY;
    if (Math.abs(dx) > TAP_SLOP_PX && Math.abs(dx) > Math.abs(dy)) {
      state.moved = true;
      setDragOffsetX(Math.max(-44, Math.min(44, dx * 0.45)));
    }
  };

  const finishSwipe = (e: PointerEvent) => {
    const state = swipeRef.current;
    if (!state || state.pointerId !== e.pointerId) return;
    const dx = e.clientX - state.startX;
    const dy = e.clientY - state.startY;
    swipeRef.current = null;
    setDragOffsetX(0);

    if (Math.abs(dx) >= SWIPE_THRESHOLD_PX && Math.abs(dx) > Math.abs(dy)) {
      suppressClickRef.current = true;
      cycleDeck(dx < 0 ? 1 : -1);
    } else if (state.moved) {
      suppressClickRef.current = true;
    }
  };

  const handleCancelSwipe = () => {
    swipeRef.current = null;
    setDragOffsetX(0);
  };

  return (
    <section
      class={`deck-carousel-panel is-${sideRole}`}
      aria-label={`${sideLabel}: ${deck.name}`}
    >
      <div class="deck-carousel-header">
        <h2>{sideLabel}</h2>
        <span class="deck-counter-pill">
          {currentIdx + 1} / {recipes.length}
        </span>
      </div>

      <div class="deck-carousel-stage">
        <button
          type="button"
          class="deck-nav-btn"
          aria-label={`${sideLabel} ←`}
          onClick={() => cycleDeck(-1)}
        >
          ‹
        </button>

        <div
          class="deck-swipe-viewport"
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={finishSwipe}
          onPointerCancel={handleCancelSwipe}
          onPointerLeave={handleCancelSwipe}
        >
          <button
            type="button"
            class="deck-hero-cover-btn"
            style={
              dragOffsetX !== 0
                ? { transform: `translateX(${dragOffsetX}px)` }
                : undefined
            }
            onClick={() => {
              if (suppressClickRef.current) {
                suppressClickRef.current = false;
                return;
              }
              onInspectDeck(deck.id);
            }}
          >
            {cover && (
              <img
                src={getCardArtworkUrl(cover)}
                alt={deck.name}
                class="deck-hero-cover"
                draggable={false}
              />
            )}
            <span class="deck-hero-overlay">{viewCardsLabel}</span>
          </button>
        </div>

        <button
          type="button"
          class="deck-nav-btn"
          aria-label={`${sideLabel} →`}
          onClick={() => cycleDeck(1)}
        >
          ›
        </button>
      </div>

      <div class="deck-carousel-meta">
        <strong>{deck.name}</strong>
        <span>
          {totalCards} cards · {deck.cards.length} unique
        </span>
      </div>

      <div class="deck-carousel-controls">
        <div class="deck-dots" role="tablist" aria-label={sideLabel}>
          {recipes.map((r) => {
            const isActive = r.id === deck.id;
            return (
              <button
                key={`${sideRole}-dot-${r.id}`}
                type="button"
                role="tab"
                aria-selected={isActive}
                aria-label={r.name}
                title={r.name}
                class={`deck-dot ${isActive ? 'is-active' : ''}`}
                onClick={() => onSelectDeck(r.id)}
              />
            );
          })}
        </div>
      </div>
    </section>
  );
}

export function DeckMenu({ snapshot, controller, onBackToTitle }: DeckMenuProps) {
  const [inspectDeckId, setInspectDeckId] = useState<string | null>(null);
  const [hoveredCardCode, setHoveredCardCode] = useState<string | null>(null);
  const replayFileInputRef = useRef<HTMLInputElement>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const byId = new Map(getAllDeckRecipes().map((d) => [d.id, d]));
  const t = getMessages(snapshot.locale);
  const isDev = snapshot.playMode === 'DEV';
  const campaignProgress = loadCampaignProgress();
  const progression = loadProgression();
  const unlockedPlayerIds = getUnlockedPlayerDeckIds({
    isDev,
    completedEncounters: campaignProgress.completedEncounters,
    xp: progression.xp
  });
  const unlockedAiIds = getUnlockedAiDeckIds({
    isDev,
    completedEncounters: campaignProgress.completedEncounters
  });
  const playerOfficialRecipes = unlockedPlayerIds
    .map((id) => byId.get(id))
    .filter((d): d is NonNullable<typeof d> => d !== undefined);
  const aiRecipes = unlockedAiIds
    .map((id) => byId.get(id))
    .filter((d): d is NonNullable<typeof d> => d !== undefined);
  const customRecipes = loadCustomDecks()
    .filter(
      (d) =>
        validateDeck(
          d.cards,
          isDev ? undefined : { ownedCollection: progression.collection }
        ).valid
    )
    .map(toDeckRecipe);
  const playerRecipes = [...playerOfficialRecipes, ...customRecipes];
  const allRecipesById = new Map([...playerRecipes, ...aiRecipes].map((d) => [d.id, d]));

  const effectivePlayerDeckId = playerRecipes.some((d) => d.id === snapshot.selectedPlayerDeckId)
    ? snapshot.selectedPlayerDeckId
    : playerRecipes[0]?.id ?? snapshot.selectedPlayerDeckId;
  const effectiveAiDeckId = aiRecipes.some((d) => d.id === snapshot.selectedAiDeckId)
    ? snapshot.selectedAiDeckId
    : aiRecipes[0]?.id ?? snapshot.selectedAiDeckId;

  useEffect(() => {
    if (
      effectivePlayerDeckId !== snapshot.selectedPlayerDeckId ||
      effectiveAiDeckId !== snapshot.selectedAiDeckId
    ) {
      controller.setDeckSelection(effectivePlayerDeckId, effectiveAiDeckId);
    }
  }, [
    effectivePlayerDeckId,
    effectiveAiDeckId,
    snapshot.selectedPlayerDeckId,
    snapshot.selectedAiDeckId,
    controller
  ]);
  const inspectedDeck = inspectDeckId
    ? (allRecipesById.get(inspectDeckId) ?? getDeckRecipe(inspectDeckId))
    : null;

  useEffect(() => {
    if (inspectedDeck) {
      setHoveredCardCode(inspectedDeck.cards[0]?.code ?? null);
    } else {
      setHoveredCardCode(null);
    }
  }, [inspectDeckId]);

  useEffect(() => {
    const el = dialogRef.current;
    if (!el) return;
    if (inspectedDeck && !el.open) {
      el.showModal();
    } else if (!inspectedDeck && el.open) {
      el.close();
    }
    if (!inspectedDeck) return;
    soundManager.setMusicContext('DECK_BUILDER');
    return () => {
      soundManager.setMusicContext('MENU');
    };
  }, [inspectedDeck]);

  const activePreviewCode =
    hoveredCardCode ?? inspectedDeck?.cards[0]?.code ?? null;
  const activePreviewDef = activePreviewCode
    ? getCardDefinition(activePreviewCode)
    : null;
  const activePreviewLoc = activePreviewCode
    ? getLocalizedCard(activePreviewCode, snapshot.locale)
    : null;
  const activePreviewCtx = activePreviewCode
    ? createPreviewCardContext(activePreviewCode)
    : null;

  return (
    <main class="menu-shell">
      <section class="menu-card">
        <header class="menu-header">
          <div class="menu-header-top">
            {onBackToTitle && (
              <button type="button" class="ghost-btn menu-back-title-btn" onClick={onBackToTitle}>
                ← {t.backToTitle}
              </button>
            )}
            <p class="eyebrow">FULL CATALOG · {getAllCardDefinitions().length} CARDS</p>
            <div class="menu-locale-switch" role="group" aria-label={t.languageLabel}>
              {SUPPORTED_LOCALES.map((loc) => (
                <button
                  key={loc}
                  type="button"
                  class={`ai-pacing-btn ${snapshot.locale === loc ? 'is-active' : ''}`}
                  aria-pressed={snapshot.locale === loc}
                  onClick={() => controller.setLocale(loc)}
                >
                  {LOCALE_LABELS[loc]}
                </button>
              ))}
            </div>
          </div>
          <h1>{t.appTitle}</h1>
          <p class="subtitle">{t.subtitle}</p>
        </header>

        <div class="deck-versus-stage">
          <DeckCarouselPanel
            sideLabel={t.chooseDeck}
            sideRole="player"
            recipes={playerRecipes}
            selectedDeckId={effectivePlayerDeckId}
            viewCardsLabel={t.viewDeckCards}
            onSelectDeck={(deckId) =>
              controller.setDeckSelection(deckId, effectiveAiDeckId)
            }
            onInspectDeck={(deckId) => setInspectDeckId(deckId)}
          />

          <div class="deck-vs-divider" aria-hidden="true">
            <span class="deck-vs-badge">VS</span>
          </div>

          <DeckCarouselPanel
            sideLabel={t.aiDeckLabel}
            sideRole="ai"
            recipes={aiRecipes}
            selectedDeckId={effectiveAiDeckId}
            viewCardsLabel={t.viewDeckCards}
            onSelectDeck={(deckId) =>
              controller.setDeckSelection(effectivePlayerDeckId, deckId)
            }
            onInspectDeck={(deckId) => setInspectDeckId(deckId)}
          />
        </div>

        <section class="ai-difficulty-banner" aria-label={t.aiDifficultyLabel}>
          <div class="ai-difficulty-header">
            <div class="ai-difficulty-titles">
              <strong>{t.aiDifficultyLabel}</strong>
              <small>{t.aiDifficultyHint}</small>
            </div>
            <div class="ai-pacing-group" role="group" aria-label={t.aiDifficultyLabel}>
              {(['STANDARD', 'VETERAN', 'CHAMPION'] as const).map(
                (profile: AiDifficultyProfile) => (
                  <button
                    key={profile}
                    type="button"
                    class={`ai-pacing-btn ${snapshot.aiDifficulty === profile ? 'is-active' : ''}`}
                    aria-pressed={snapshot.aiDifficulty === profile}
                    onClick={() => controller.setAiDifficulty(profile)}
                  >
                    {t.aiDifficultyOptions[profile]}
                  </button>
                )
              )}
            </div>
          </div>
          <p class="ai-difficulty-desc" role="status" aria-live="polite">
            {t.aiDifficultyDescriptions[snapshot.aiDifficulty]}
          </p>
        </section>

        <footer class="menu-footer">
          <div class="menu-toggles">
            <label class="bluff-switch" title={t.accessibilityHint}>
              <input
                type="checkbox"
                {...({ switch: '' } as Record<string, unknown>)}
                class="ui-switch"
                checked={snapshot.accessibilityEnabled}
                onChange={() => controller.toggleAccessibilityMode()}
              />
              <span>{t.accessibilityLabel}</span>
            </label>

            <label class="bluff-switch" title={t.bluffHint}>
              <input
                type="checkbox"
                {...({ switch: '' } as Record<string, unknown>)}
                class="ui-switch"
                checked={snapshot.bluffEnabled}
                onChange={() => controller.toggleBluffMode()}
              />
              <span>{t.bluffLabel}</span>
            </label>
          </div>

          <div class="menu-actions">
            {snapshot.hasActiveMatch ? (
              <>
                <button
                  type="button"
                  class="ghost-btn"
                  onClick={() => controller.startMatch()}
                >
                  {t.newMatch}
                </button>
                <button
                  type="button"
                  class="primary-btn start-btn"
                  onClick={() => controller.resumeMatch()}
                >
                  {t.resumeMatch}
                </button>
              </>
            ) : (
              <button
                type="button"
                class="primary-btn start-btn"
                onClick={() => controller.startMatch()}
              >
                {t.startMatch}
              </button>
            )}
            {isNativeApp() && (
              <button
                type="button"
                class="ghost-btn"
                onClick={() => void exitNativeApp()}
              >
                {t.exitApp}
              </button>
            )}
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
              {t.importReplay}
            </button>
          </div>
        </footer>
      </section>

      <dialog
        ref={dialogRef}
        class="game-dialog is-deck-gallery"
        aria-labelledby="deck-inspector-title"
        onCancel={() => setInspectDeckId(null)}
        onClick={(e) => {
          if (e.target === e.currentTarget) setInspectDeckId(null);
        }}
      >
        {inspectedDeck && (
          <div class="dialog-content deck-gallery-shell">
            <div class="dialog-header-row">
              <div>
                <h1 id="deck-inspector-title">{inspectedDeck.name}</h1>
                <p class="dialog-sub">
                  {inspectedDeck.cards.reduce((s, c) => s + c.quantity, 0)} cards ·{' '}
                  {inspectedDeck.cards.length} unique cards
                </p>
              </div>
              <button
                type="button"
                class="ghost-btn"
                autofocus
                onClick={() => setInspectDeckId(null)}
              >
                {t.close}
              </button>
            </div>

            <div class="deck-gallery-layout">
              <div class="deck-thumb-grid" role="list">
                {inspectedDeck.cards.map((entry) => {
                  const localized = getLocalizedCard(entry.code, snapshot.locale);
                  const previewCtx = createPreviewCardContext(entry.code);
                  const isActive = activePreviewCode === entry.code;
                  return (
                    <button
                      key={entry.code}
                      type="button"
                      class={`deck-thumb-btn ${isActive ? 'is-active' : ''}`}
                      onMouseEnter={() => setHoveredCardCode(entry.code)}
                      onFocus={() => setHoveredCardCode(entry.code)}
                      onClick={() => setHoveredCardCode(entry.code)}
                    >
                      <span class="deck-thumb-qty">×{entry.quantity}</span>
                      <div class="deck-thumb-face">
                        <CardFace
                          instance={previewCtx.instance}
                          view={previewCtx.view}
                          compact
                          locale={snapshot.locale}
                        />
                      </div>
                      <span class="deck-thumb-caption">{localized.name}</span>
                    </button>
                  );
                })}
              </div>

              {activePreviewDef && activePreviewLoc && activePreviewCtx && (
                <aside class="deck-card-preview" aria-label={activePreviewLoc.name}>
                  <div class="deck-preview-card-frame">
                    <CardFace
                      instance={activePreviewCtx.instance}
                      view={activePreviewCtx.view}
                      locale={snapshot.locale}
                    />
                  </div>
                </aside>
              )}
            </div>
          </div>
        )}
      </dialog>
    </main>
  );
}
