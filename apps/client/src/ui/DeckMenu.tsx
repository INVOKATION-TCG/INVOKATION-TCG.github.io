import { getAllCardDefinitions, getAllDeckRecipes, getCardDefinition, getDeckRecipe } from '@invokation/engine';
import { useEffect, useRef, useState } from 'preact/hooks';
import { DECK_COVER_BY_ID, getCardArtworkUrl } from '../arena/assets.js';
import {
  LOCALE_LABELS,
  SUPPORTED_LOCALES,
  getLocalizedCard,
  getMessages
} from '../i18n/index.js';
import { exitNativeApp, isNativeApp } from '../native/capacitor-bridge.js';
import type { ClientSnapshot, MatchController } from '../state/types.js';

interface DeckMenuProps {
  snapshot: ClientSnapshot;
  controller: MatchController;
}

const PLAYABLE_DECK_IDS = [
  'gladiators-heart',
  'mages-wisdom',
  'amazonica-force',
  'demian-crimson-pact',
  'kefla-atlantean-tide'
];

export function DeckMenu({ snapshot, controller }: DeckMenuProps) {
  const [inspectDeckId, setInspectDeckId] = useState<string | null>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const byId = new Map(getAllDeckRecipes().map((d) => [d.id, d]));
  const t = getMessages(snapshot.locale);
  const recipes = PLAYABLE_DECK_IDS.map((id) => byId.get(id)).filter(
    (d): d is NonNullable<typeof d> => d !== undefined
  );
  const inspectedDeck = inspectDeckId ? getDeckRecipe(inspectDeckId) : null;

  useEffect(() => {
    const el = dialogRef.current;
    if (!el) return;
    if (inspectedDeck && !el.open) {
      el.showModal();
    } else if (!inspectedDeck && el.open) {
      el.close();
    }
  }, [inspectedDeck]);

  return (
    <main class="menu-shell">
      <section class="menu-card">
        <header class="menu-header">
          <div class="menu-header-top">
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

        <div class="deck-columns">
          <div class="deck-group">
            <h2>{t.chooseDeck}</h2>
            <div class="deck-grid">
              {recipes.map((deck) => {
                const selected = snapshot.selectedPlayerDeckId === deck.id;
                const cover = DECK_COVER_BY_ID[deck.id];
                const total = deck.cards.reduce((s, c) => s + c.quantity, 0);
                return (
                  <div
                    key={deck.id}
                    class={`deck-option ${selected ? 'is-selected' : ''}`}
                  >
                    <button
                      type="button"
                      class="deck-option-main"
                      onClick={() =>
                        controller.setDeckSelection(deck.id, snapshot.selectedAiDeckId)
                      }
                    >
                      {cover && (
                        <img
                          src={getCardArtworkUrl(cover)}
                          alt={deck.name}
                          class="deck-cover"
                        />
                      )}
                      <div class="deck-meta">
                        <strong>{deck.name}</strong>
                        <span>{total} cards · {deck.cards.length} unique</span>
                      </div>
                    </button>
                    <button
                      type="button"
                      class="ghost-btn deck-view-btn"
                      onClick={() => setInspectDeckId(deck.id)}
                    >
                      {t.viewDeckCards}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>

          <div class="deck-group">
            <h2>{t.aiDeckLabel}</h2>
            <div class="deck-grid">
              {recipes.map((deck) => {
                const selected = snapshot.selectedAiDeckId === deck.id;
                const cover = DECK_COVER_BY_ID[deck.id];
                const total = deck.cards.reduce((s, c) => s + c.quantity, 0);
                return (
                  <div
                    key={`ai-${deck.id}`}
                    class={`deck-option ${selected ? 'is-selected' : ''}`}
                  >
                    <button
                      type="button"
                      class="deck-option-main"
                      onClick={() =>
                        controller.setDeckSelection(snapshot.selectedPlayerDeckId, deck.id)
                      }
                    >
                      {cover && (
                        <img
                          src={getCardArtworkUrl(cover)}
                          alt={deck.name}
                          class="deck-cover"
                        />
                      )}
                      <div class="deck-meta">
                        <strong>{deck.name}</strong>
                        <span>{total} cards · {deck.cards.length} unique</span>
                      </div>
                    </button>
                    <button
                      type="button"
                      class="ghost-btn deck-view-btn"
                      onClick={() => setInspectDeckId(deck.id)}
                    >
                      {t.viewDeckCards}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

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
            <button
              type="button"
              class="ghost-btn"
              onClick={() => {
                const raw = window.prompt(t.importReplayPrompt);
                if (!raw || !raw.trim()) return;
                const res = controller.importMatchReplay(raw);
                if (!res.ok) {
                  window.alert(`${t.importReplayError}${res.error ? `: ${res.error}` : ''}`);
                }
              }}
            >
              {t.importReplay}
            </button>
          </div>
        </footer>
      </section>

      <dialog
        ref={dialogRef}
        class="game-dialog is-card-picker"
        aria-labelledby="deck-inspector-title"
        onCancel={() => setInspectDeckId(null)}
      >
        {inspectedDeck && (
          <div class="dialog-content">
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
            <ul class="deck-recipe-list">
              {inspectedDeck.cards.map((entry) => {
                const def = getCardDefinition(entry.code);
                const localized = getLocalizedCard(entry.code, snapshot.locale);
                return (
                  <li key={entry.code} class="deck-recipe-row">
                    <span class="deck-recipe-qty">×{entry.quantity}</span>
                    <div class="deck-recipe-info">
                      <strong>{localized.name}</strong>
                      <small>
                        {def.category}
                        {def.level !== null ? ` · Lv${def.level}` : ''}
                        {def.force !== null ? ` · ${def.force}F` : ''}
                        {def.isPermanent ? ' · Permanent' : ''}
                      </small>
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>
        )}
      </dialog>
    </main>
  );
}
