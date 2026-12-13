import { describe, expect, it } from 'vitest';
import {
  applyMove,
  chooseAIMove,
  createMatch,
  getCardDefinition,
  getDeckRecipe,
  getPlayerView
} from '../src/index.js';

const PROTOTYPE_DECK_IDS = [
  'takeshi-neo-blade',
  'kefla-atlantean-tide',
  'demian-crimson-pact'
] as const;

describe('Prototype Decks: Takeshi, Kefla, and Demian', () => {
  it('registers all 3 prototype decks with implemented cards', () => {
    for (const deckId of PROTOTYPE_DECK_IDS) {
      const recipe = getDeckRecipe(deckId);
      expect(recipe).toBeDefined();
      expect(recipe.cards.length).toBeGreaterThanOrEqual(19);
      for (const entry of recipe.cards) {
        const def = getCardDefinition(entry.code);
        expect(def.code).toBe(entry.code);
      }
    }
  });

  it('completes seeded AI matches between prototype decks and existing decks without errors', () => {
    const matchups: Array<[string, string, number]> = [
      ['takeshi-neo-blade', 'gladiators-heart', 101],
      ['kefla-atlantean-tide', 'mages-wisdom', 202],
      ['demian-crimson-pact', 'amazonica-force', 303],
      ['takeshi-neo-blade', 'kefla-atlantean-tide', 404],
      ['demian-crimson-pact', 'takeshi-neo-blade', 505]
    ];

    for (const [p1DeckId, p2DeckId, seed] of matchups) {
      let state = createMatch({
        seed,
        p1Deck: getDeckRecipe(p1DeckId),
        p2Deck: getDeckRecipe(p2DeckId),
        bluffMode: { p1: true, p2: true }
      });

      let steps = 0;
      const maxSteps = 2500;
      while (state.winner === null && steps < maxSteps) {
        const actor = state.priority.kind === 'NONE' ? state.turnPlayer : state.priority.holder;
        const move = chooseAIMove(getPlayerView(state, actor));
        state = applyMove(state, actor, move);
        steps++;
      }

      expect(state.winner, `${p1DeckId} vs ${p2DeckId} seed ${seed} timed out`).not.toBeNull();
      expect(steps).toBeLessThan(maxSteps);
    }
  });
});
