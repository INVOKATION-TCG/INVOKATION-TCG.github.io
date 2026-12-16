import {
  getAllCardDefinitions,
  getAllDeckRecipes,
  getCardDefinition,
  getDeckRecipe,
  type CardCategory,
  type CardInstance,
  type PlayerView
} from '@invokation/engine';
import { useMemo, useRef, useState } from 'preact/hooks';
import { TUTORIAL_SCENARIOS } from '../config/tutorial-scenarios.js';
import { getLocalizedCard, getMessages } from '../i18n/index.js';
import {
  MAX_COPIES_PER_NAME,
  MAX_DECK_SIZE,
  MIN_DECK_SIZE,
  deleteCustomDeck,
  exportDeckFileJson,
  importDeckFileJson,
  loadCustomDecks,
  saveCustomDeck,
  validateDeck,
  type CustomDeck,
  type CustomDeckEntry
} from '../state/deck-builder.js';
import { loadProgression } from '../state/progression.js';
import { loadCompletedTutorials } from '../state/tutorial-progress.js';
import type { ClientSnapshot, MatchController } from '../state/types.js';
import { CardFace } from './CardFace.js';

interface DeckBuilderViewProps {
  snapshot: ClientSnapshot;
  controller: MatchController;
  onBackToTitle: () => void;
  onOpenMarket?: () => void;
  onOpenStory?: () => void;
}

type CategoryFilter = 'ALL' | 'HERO' | 'POWER_UP' | 'ALIGNER';

function createPreviewContext(code: string): { instance: CardInstance; view: PlayerView } {
  const instance: CardInstance = {
    instanceId: `builder-${code}`,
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

export function DeckBuilderView({
  snapshot,
  controller,
  onBackToTitle,
  onOpenMarket,
  onOpenStory
}: DeckBuilderViewProps) {
  const t = getMessages(snapshot.locale);
  const isDev = snapshot.playMode === 'DEV';
  const progression = loadProgression();
  const station0Completed = loadCompletedTutorials().size >= TUTORIAL_SCENARIOS.length;
  const officialPresets = useMemo(() => getAllDeckRecipes(), []);
  const catalogCards = useMemo(
    () =>
      getAllCardDefinitions()
        .filter((card) => card.category !== 'MAP')
        .sort((a, b) => {
          if (a.category !== b.category) return a.category.localeCompare(b.category);
          return (a.level ?? 99) - (b.level ?? 99) || a.name.localeCompare(b.name);
        }),
    []
  );

  const [savedDecks, setSavedDecks] = useState<CustomDeck[]>(() => loadCustomDecks());
  const [editingDeckId, setEditingDeckId] = useState<string>(() => {
    const initial = loadCustomDecks()[0];
    return initial ? initial.id : `custom-${Date.now()}`;
  });
  const [deckName, setDeckName] = useState<string>(() => {
    const initial = loadCustomDecks()[0];
    return initial ? initial.name : 'My Custom Deck';
  });
  const [entries, setEntries] = useState<CustomDeckEntry[]>(() => {
    const initial = loadCustomDecks()[0];
    if (initial) return initial.cards;
    return getDeckRecipe('mages-wisdom').cards.map((c) => ({ ...c }));
  });
  const [categoryFilter, setCategoryFilter] = useState<CategoryFilter>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [previewCode, setPreviewCode] = useState<string>(() => catalogCards[0]?.code ?? '');
  const [statusNotice, setStatusNotice] = useState<string | null>(null);
  const deckFileInputRef = useRef<HTMLInputElement | null>(null);

  const validation = useMemo(
    () =>
      validateDeck(
        entries,
        isDev ? undefined : { ownedCollection: progression.collection }
      ),
    [entries, isDev, progression.collection]
  );

  const countByName = useMemo(() => {
    const map = new Map<string, number>();
    for (const entry of entries) {
      try {
        const def = getCardDefinition(entry.code);
        const key = def.name.trim().toLowerCase();
        map.set(key, (map.get(key) ?? 0) + entry.quantity);
      } catch {
        // Ignore unknown code
      }
    }
    return map;
  }, [entries]);

  const qtyByCode = useMemo(
    () => new Map(entries.map((entry) => [entry.code, entry.quantity])),
    [entries]
  );

  const filteredCatalog = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return catalogCards.filter((card) => {
      if (categoryFilter !== 'ALL' && card.category !== (categoryFilter as CardCategory)) {
        return false;
      }
      if (!q) return true;
      const loc = getLocalizedCard(card.code, snapshot.locale);
      return (
        loc.name.toLowerCase().includes(q) ||
        loc.text.toLowerCase().includes(q) ||
        (card.civilization ?? '').toLowerCase().includes(q) ||
        card.code.toLowerCase().includes(q)
      );
    });
  }, [catalogCards, categoryFilter, searchQuery, snapshot.locale]);

  const adjustCard = (code: string, delta: number) => {
    setStatusNotice(null);
    setPreviewCode(code);
    setEntries((prev) => {
      const def = getCardDefinition(code);
      const normName = def.name.trim().toLowerCase();
      let currentNameQty = 0;
      for (const item of prev) {
        try {
          if (getCardDefinition(item.code).name.trim().toLowerCase() === normName) {
            currentNameQty += item.quantity;
          }
        } catch {
          // ignore
        }
      }
      if (delta > 0 && currentNameQty >= MAX_COPIES_PER_NAME) {
        return prev;
      }
      const next = prev.map((e) => ({ ...e }));
      const idx = next.findIndex((e) => e.code === code);
      const currentCodeQty = idx >= 0 ? next[idx]!.quantity : 0;
      const owned = progression.collection[code] ?? 0;
      if (delta > 0 && !isDev && currentCodeQty + delta > owned) {
        return prev;
      }
      if (idx < 0 && delta > 0) {
        next.push({ code, quantity: 1 });
        return next;
      }
      if (idx >= 0) {
        const updated = next[idx]!.quantity + delta;
        if (updated <= 0) {
          next.splice(idx, 1);
        } else {
          next[idx]!.quantity = updated;
        }
      }
      return next;
    });
  };

  const handleLoadPreset = (recipeId: string) => {
    if (!recipeId) return;
    const recipe = getDeckRecipe(recipeId);
    setEditingDeckId(`custom-${Date.now()}`);
    setDeckName(`${recipe.name} Custom`);
    setEntries(recipe.cards.map((c) => ({ code: c.code, quantity: c.quantity })));
    setStatusNotice(null);
  };

  const handleLoadSaved = (deckId: string) => {
    const deck = savedDecks.find((d) => d.id === deckId);
    if (!deck) return;
    setEditingDeckId(deck.id);
    setDeckName(deck.name);
    setEntries(deck.cards.map((c) => ({ ...c })));
    setStatusNotice(null);
  };

  const handleNewDeck = () => {
    setEditingDeckId(`custom-${Date.now()}`);
    setDeckName('New Custom Deck');
    setEntries([]);
    setStatusNotice(null);
  };

  const handleSave = () => {
    if (!validation.valid) return;
    const nextList = saveCustomDeck({
      id: editingDeckId,
      name: deckName,
      cards: entries,
      updatedAt: Date.now()
    });
    setSavedDecks(nextList);
    controller.setDeckSelection(editingDeckId, snapshot.selectedAiDeckId);
    setStatusNotice(t.deckBuilderSavedNotice);
  };

  const handleDelete = () => {
    const remaining = deleteCustomDeck(editingDeckId);
    setSavedDecks(remaining);
    if (snapshot.selectedPlayerDeckId === editingDeckId) {
      controller.setDeckSelection(isDev ? 'gladiators-heart' : 'mages-wisdom', snapshot.selectedAiDeckId);
    }
    handleNewDeck();
  };

  const handleExportFile = () => {
    const json = exportDeckFileJson(deckName, entries);
    try {
      const blob = new Blob([json], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      const slug = (deckName.trim() || 'custom-deck').toLowerCase().replace(/[^a-z0-9]+/g, '-');
      a.href = url;
      a.download = `invokation-deck-${slug}.json`;
      a.click();
      URL.revokeObjectURL(url);
      setStatusNotice(t.deckBuilderCodeCopied);
    } catch {
      void navigator.clipboard?.writeText?.(json).catch(() => {});
      setStatusNotice(t.deckBuilderCodeCopied);
    }
  };

  const handleImportFile = async (file: File) => {
    try {
      const raw = await file.text();
      const res = importDeckFileJson(raw);
      if (!res.ok) {
        setStatusNotice(res.error);
        return;
      }
      setEditingDeckId(`custom-${Date.now()}`);
      setDeckName(res.name);
      setEntries(res.entries);
      setStatusNotice(null);
    } catch (err) {
      setStatusNotice(err instanceof Error ? err.message : String(err));
    }
  };

  const previewCtx = previewCode ? createPreviewContext(previewCode) : null;
  const previewLoc = previewCode ? getLocalizedCard(previewCode, snapshot.locale) : null;

  if (!isDev && !station0Completed) {
    return (
      <main class="menu-shell deck-builder-shell">
        <section class="menu-card deck-builder-locked-card">
          <p class="eyebrow">{t.storyTabStation0}</p>
          <h1>{t.deckBuilderLockedTitle}</h1>
          <p class="subtitle">{t.deckBuilderLockedDesc}</p>
          <div class="deck-builder-top-actions">
            {onOpenStory && (
              <button type="button" class="primary-btn" onClick={onOpenStory}>
                {t.modeStory}
              </button>
            )}
            <button type="button" class="ghost-btn" onClick={onBackToTitle}>
              ← {t.backToTitle}
            </button>
          </div>
        </section>
      </main>
    );
  }

  return (
    <main class="menu-shell deck-builder-shell">
      <section class="menu-card deck-builder-card">
        <header class="deck-builder-top">
          <div>
            <p class="eyebrow">{t.deckBuilderMapIncluded}</p>
            <h1>{t.deckBuilderTitle}</h1>
            <p class="subtitle">{t.deckBuilderSubtitle}</p>
          </div>
          <div class="deck-builder-top-actions">
            <button type="button" class="ghost-btn" onClick={handleNewDeck}>
              {t.deckBuilderNewDeck}
            </button>
            <input
              ref={deckFileInputRef}
              type="file"
              accept=".json,application/json"
              style={{ display: 'none' }}
              onChange={(e) => {
                const file = e.currentTarget.files?.[0];
                e.currentTarget.value = '';
                if (file) void handleImportFile(file);
              }}
            />
            <button
              type="button"
              class="ghost-btn"
              onClick={() => deckFileInputRef.current?.click()}
            >
              {t.deckBuilderImportCode}
            </button>
            <button type="button" class="ghost-btn" onClick={handleExportFile}>
              {t.deckBuilderExportCode}
            </button>
            <button type="button" class="ghost-btn" onClick={onBackToTitle}>
              ← {t.backToTitle}
            </button>
          </div>
        </header>

        <div class="deck-builder-layout">
          <section class="deck-builder-catalog">
            <div class="deck-builder-filters">
              <input
                type="search"
                class="deck-builder-search"
                value={searchQuery}
                placeholder={t.deckBuilderSearchPlaceholder}
                onInput={(e) => setSearchQuery(e.currentTarget.value)}
              />
              <div class="ai-pacing-group" role="group">
                {(['ALL', 'HERO', 'POWER_UP', 'ALIGNER'] as const).map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    class={`ai-pacing-btn ${categoryFilter === cat ? 'is-active' : ''}`}
                    onClick={() => setCategoryFilter(cat)}
                  >
                    {cat === 'ALL' ? 'All' : cat === 'POWER_UP' ? 'Power' : cat}
                  </button>
                ))}
              </div>
            </div>

            <div class="deck-builder-grid">
              {filteredCatalog.map((card) => {
                const loc = getLocalizedCard(card.code, snapshot.locale);
                const qty = qtyByCode.get(card.code) ?? 0;
                const owned = isDev ? MAX_COPIES_PER_NAME : progression.collection[card.code] ?? 0;
                const nameTotal = countByName.get(card.name.trim().toLowerCase()) ?? 0;
                const atLimit = nameTotal >= MAX_COPIES_PER_NAME || (!isDev && qty >= owned);
                const ctx = createPreviewContext(card.code);
                return (
                  <div
                    key={card.code}
                    class={`deck-builder-card-tile ${previewCode === card.code ? 'is-focused' : ''} ${
                      !isDev && owned === 0 ? 'is-unowned' : ''
                    }`}
                    onMouseEnter={() => setPreviewCode(card.code)}
                    onClick={() => setPreviewCode(card.code)}
                  >
                    <CardFace
                      instance={ctx.instance}
                      view={ctx.view}
                      locale={snapshot.locale}
                      className="deck-builder-thumb-face"
                    />
                    <div class="deck-builder-tile-meta">
                      <strong>{loc.name}</strong>
                      <small>
                        {card.civilization ?? card.category}
                        {card.level !== null ? ` · Lv${card.level}` : ''}
                      </small>
                      {!isDev && (
                        <span class={`deck-owned-badge ${owned === 0 ? 'is-empty' : ''}`}>
                          {t.deckBuilderOwnedLabel}: {owned}/{MAX_COPIES_PER_NAME}
                        </span>
                      )}
                    </div>
                    <div class="deck-builder-tile-controls">
                      {!isDev && owned === 0 && onOpenMarket ? (
                        <button
                          type="button"
                          class="ghost-btn deck-market-shortcut"
                          onClick={(e) => {
                            e.stopPropagation();
                            onOpenMarket();
                          }}
                        >
                          {t.deckBuilderGetInMarket}
                        </button>
                      ) : (
                        <>
                          <button
                            type="button"
                            class="ghost-btn"
                            disabled={qty <= 0}
                            onClick={(e) => {
                              e.stopPropagation();
                              adjustCard(card.code, -1);
                            }}
                          >
                            −
                          </button>
                          <span>{qty}</span>
                          <button
                            type="button"
                            class="primary-btn"
                            disabled={atLimit}
                            onClick={(e) => {
                              e.stopPropagation();
                              adjustCard(card.code, 1);
                            }}
                          >
                            +
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          <aside class="deck-builder-sidebar">
            {previewCtx && previewLoc && (
              <div class="deck-builder-preview">
                <CardFace
                  instance={previewCtx.instance}
                  view={previewCtx.view}
                  locale={snapshot.locale}
                  className="deck-builder-preview-face"
                />
                <div class="deck-builder-preview-copy">
                  <strong>{previewLoc.name}</strong>
                  <p>{previewLoc.text}</p>
                </div>
              </div>
            )}

            <div class="deck-builder-deck-controls">
              <label class="deck-builder-field">
                <span>{t.deckBuilderNameLabel}</span>
                <input
                  type="text"
                  value={deckName}
                  maxLength={40}
                  onInput={(e) => setDeckName(e.currentTarget.value)}
                />
              </label>

              <div class="deck-builder-selects">
                <select
                  aria-label={t.deckBuilderPresetPlaceholder}
                  value=""
                  onChange={(e) => {
                    handleLoadPreset(e.currentTarget.value);
                    e.currentTarget.value = '';
                  }}
                >
                  <option value="">{t.deckBuilderPresetPlaceholder}</option>
                  {officialPresets.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>

                {savedDecks.length > 0 && (
                  <select
                    aria-label={t.deckBuilderSavedLabel}
                    value={savedDecks.some((d) => d.id === editingDeckId) ? editingDeckId : ''}
                    onChange={(e) => handleLoadSaved(e.currentTarget.value)}
                  >
                    <option value="">{t.deckBuilderSavedLabel}…</option>
                    {savedDecks.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.name}
                      </option>
                    ))}
                  </select>
                )}
              </div>

              <div class="deck-builder-status-row">
                <strong class="deck-builder-count">
                  {validation.totalCards} / {MIN_DECK_SIZE}–{MAX_DECK_SIZE}
                </strong>
                <span
                  class={`deck-validation-pill ${validation.valid ? 'is-valid' : 'is-invalid'}`}
                >
                  {validation.valid ? t.deckBuilderValidBadge : t.deckBuilderInvalidBadge}
                </span>
              </div>

              {(validation.errors.length > 0 || validation.warnings.length > 0) && (
                <ul class="deck-validation-list">
                  {validation.errors.map((err, i) => (
                    <li key={`err-${i}`} class="is-error">
                      ✕{' '}
                      {err.code === 'TOO_FEW_CARDS'
                        ? t.deckBuilderErrTooFew(err.detail ?? '')
                        : err.code === 'TOO_MANY_CARDS'
                          ? t.deckBuilderErrTooMany(err.detail ?? '')
                          : err.code === 'TOO_MANY_COPIES'
                            ? t.deckBuilderErrTooManyCopies(err.detail ?? '')
                            : err.code === 'NOT_OWNED'
                              ? t.deckBuilderErrNotOwned(err.detail ?? '')
                              : err.detail ?? err.code}
                    </li>
                  ))}
                  {validation.warnings.map((warn, i) => (
                    <li key={`warn-${i}`} class="is-warning">
                      ⚠{' '}
                      {warn.code === 'MISSING_LEVELS'
                        ? t.deckBuilderWarnMissingLevels(warn.detail ?? '')
                        : warn.code === 'LOW_LV1'
                          ? t.deckBuilderWarnLowLv1(warn.detail ?? '0')
                          : t.deckBuilderWarnNoAligners}
                    </li>
                  ))}
                </ul>
              )}

              {statusNotice && <p class="deck-builder-notice">{statusNotice}</p>}
            </div>

            <ul class="deck-builder-list">
              {entries.map((entry) => {
                const loc = getLocalizedCard(entry.code, snapshot.locale);
                const def = getCardDefinition(entry.code);
                const owned = isDev ? MAX_COPIES_PER_NAME : progression.collection[entry.code] ?? 0;
                const nameTotal = countByName.get(def.name.trim().toLowerCase()) ?? 0;
                return (
                  <li key={entry.code} onMouseEnter={() => setPreviewCode(entry.code)}>
                    <span class="deck-list-qty">{entry.quantity}×</span>
                    <span class="deck-list-name">{loc.name}</span>
                    {def.level !== null && <small>Lv{def.level}</small>}
                    <div class="deck-list-btns">
                      <button type="button" onClick={() => adjustCard(entry.code, -1)}>
                        −
                      </button>
                      <button
                        type="button"
                        disabled={nameTotal >= MAX_COPIES_PER_NAME || (!isDev && entry.quantity >= owned)}
                        onClick={() => adjustCard(entry.code, 1)}
                      >
                        +
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>

            <div class="deck-builder-save-row">
              {savedDecks.some((d) => d.id === editingDeckId) && (
                <button type="button" class="danger-btn" onClick={handleDelete}>
                  {t.deckBuilderDeleteDeck}
                </button>
              )}
              <button
                type="button"
                class="primary-btn"
                disabled={!validation.valid}
                onClick={handleSave}
              >
                {t.deckBuilderSaveDeck}
              </button>
            </div>
          </aside>
        </div>
      </section>
    </main>
  );
}
