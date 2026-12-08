import { getAllCardDefinitions, getAllDeckRecipes, getCardDefinition, getDeckRecipe } from '@invokation/engine';
import { useEffect, useRef, useState } from 'preact/hooks';
import { DECK_COVER_BY_ID, getCardArtworkUrl } from '../arena/assets.js';
import { EN_MESSAGES } from '../i18n/en.js';
import type { ClientSnapshot, MatchController } from '../state/types.js';

interface DeckMenuProps {
  snapshot: ClientSnapshot;
  controller: MatchController;
}

const PLAYABLE_DECK_IDS = [
  'gladiators-heart',
  'mages-wisdom',
  'amazonica-force'
];

export function DeckMenu({ snapshot, controller }: DeckMenuProps) {
  const [inspectDeckId, setInspectDeckId] = useState<string | null>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const byId = new Map(getAllDeckRecipes().map((d) => [d.id, d]));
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
          <p class="eyebrow">FULL CATALOG · {getAllCardDefinitions().length} CARDS</p>
          <h1>{EN_MESSAGES.appTitle}</h1>
          <p class="subtitle">{EN_MESSAGES.subtitle}</p>
        </header>

        <div class="deck-columns">
          <div class="deck-group">
            <h2>{EN_MESSAGES.chooseDeck}</h2>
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
                      {EN_MESSAGES.viewDeckCards}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>

          <div class="deck-group">
            <h2>{EN_MESSAGES.aiDeckLabel}</h2>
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
                      {EN_MESSAGES.viewDeckCards}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        <footer class="menu-footer">
          <div class="menu-toggles">
            <label class="bluff-switch" title={EN_MESSAGES.accessibilityHint}>
              <input
                type="checkbox"
                {...({ switch: '' } as Record<string, unknown>)}
                class="ui-switch"
                checked={snapshot.accessibilityEnabled}
                onChange={() => controller.toggleAccessibilityMode()}
              />
              <span>{EN_MESSAGES.accessibilityLabel}</span>
            </label>

            <label class="bluff-switch" title={EN_MESSAGES.bluffHint}>
              <input
                type="checkbox"
                {...({ switch: '' } as Record<string, unknown>)}
                class="ui-switch"
                checked={snapshot.bluffEnabled}
                onChange={() => controller.toggleBluffMode()}
              />
              <span>{EN_MESSAGES.bluffLabel}</span>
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
                  {EN_MESSAGES.newMatch}
                </button>
                <button
                  type="button"
                  class="primary-btn start-btn"
                  onClick={() => controller.resumeMatch()}
                >
                  {EN_MESSAGES.resumeMatch}
                </button>
              </>
            ) : (
              <button
                type="button"
                class="primary-btn start-btn"
                onClick={() => controller.startMatch()}
              >
                {EN_MESSAGES.startMatch}
              </button>
            )}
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
                {EN_MESSAGES.close}
              </button>
            </div>
            <ul class="deck-recipe-list">
              {inspectedDeck.cards.map((entry) => {
                const def = getCardDefinition(entry.code);
                return (
                  <li key={entry.code} class="deck-recipe-row">
                    <span class="deck-recipe-qty">×{entry.quantity}</span>
                    <div class="deck-recipe-info">
                      <strong>{def.name}</strong>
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
