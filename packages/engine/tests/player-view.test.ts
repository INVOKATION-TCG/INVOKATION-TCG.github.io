import { describe, expect, it } from 'vitest';
import { createMatch, getDeckRecipe, getPlayerView } from '../src/index.js';

describe('US5: PlayerView Hidden-Information Sanitization', () => {
  it('never leaks opponent hand card definitions or deck card order', () => {
    const state = createMatch({
      seed: 123,
      p1Deck: getDeckRecipe('gladiators-heart-alpha'),
      p2Deck: getDeckRecipe('mages-wisdom-alpha'),
      startingPlayer: 'p1'
    });

    const p1View = getPlayerView(state, 'p1');
    const serialized = JSON.stringify(p1View);

    expect(p1View.self.hand).toHaveLength(8);
    expect(p1View.opponent.handCount).toBe(8);
    expect(p1View.opponent.deckCount).toBe(30);
    expect('hand' in p1View.opponent).toBe(false);
    expect('deck' in p1View.opponent).toBe(false);

    // Every card in p2's hand and deck must be absent from visibleCards and serialized JSON
    for (const hiddenId of [...state.players.p2.hand, ...state.players.p2.deck]) {
      expect(p1View.visibleCards[hiddenId]).toBeUndefined();
      expect(serialized).not.toContain(`"${hiddenId}"`);
    }

    // Own hand cards must be present in visibleCards
    for (const ownHandId of p1View.self.hand) {
      expect(p1View.visibleCards[ownHandId]).toBeDefined();
    }

    // Own deck cards are exposed strictly via searchableDeckCards sorted by instanceId
    const searchKeys = Object.keys(p1View.searchableDeckCards);
    expect(searchKeys).toHaveLength(state.players.p1.deck.length);
    expect(searchKeys).toEqual([...state.players.p1.deck].sort());
    for (const ownDeckId of state.players.p1.deck) {
      expect(p1View.searchableDeckCards[ownDeckId]?.definitionCode).toBe(
        state.cards[ownDeckId]?.definitionCode
      );
    }
    for (const hiddenOppId of [...state.players.p2.hand, ...state.players.p2.deck]) {
      expect(p1View.searchableDeckCards[hiddenOppId]).toBeUndefined();
    }
  });
});
