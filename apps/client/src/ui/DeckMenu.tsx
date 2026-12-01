import { getAllDeckRecipes } from '@invokation/engine';
import { DECK_COVER_BY_ID, getCardArtworkUrl } from '../arena/assets.js';
import { EN_MESSAGES } from '../i18n/en.js';
import type { ClientSnapshot, MatchController } from '../state/types.js';

interface DeckMenuProps {
  snapshot: ClientSnapshot;
  controller: MatchController;
}

const PLAYABLE_ALPHA_DECKS = ['gladiators-heart-alpha', 'mages-wisdom-alpha'];

export function DeckMenu({ snapshot, controller }: DeckMenuProps) {
  const recipes = getAllDeckRecipes().filter((d) => PLAYABLE_ALPHA_DECKS.includes(d.id));

  return (
    <main class="menu-shell">
      <section class="menu-card">
        <header class="menu-header">
          <p class="eyebrow">ALPHA PROTOTYPE · STAGE 1</p>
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
                  <button
                    key={deck.id}
                    type="button"
                    class={`deck-option ${selected ? 'is-selected' : ''}`}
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
                      <span>{total} cards</span>
                    </div>
                  </button>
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
                  <button
                    key={`ai-${deck.id}`}
                    type="button"
                    class={`deck-option ${selected ? 'is-selected' : ''}`}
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
                      <span>{total} cards</span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        <footer class="menu-footer">
          <label class="bluff-switch">
            <input
              type="checkbox"
              {...({ switch: '' } as Record<string, unknown>)}
              checked={snapshot.bluffEnabled}
              onChange={() => controller.toggleBluffMode()}
            />
            <span>
              {EN_MESSAGES.bluffLabel}: {snapshot.bluffEnabled ? EN_MESSAGES.bluffOn : EN_MESSAGES.bluffOff}
            </span>
          </label>

          <button
            type="button"
            class="primary-btn start-btn"
            onClick={() => controller.startMatch()}
          >
            {EN_MESSAGES.startMatch}
          </button>
        </footer>
      </section>
    </main>
  );
}
