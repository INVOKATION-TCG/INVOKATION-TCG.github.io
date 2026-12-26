import { describe, expect, it } from 'vitest';
import {
  applyMove,
  chooseAIMove,
  createMatch,
  getDeckRecipe,
  getPlayerView
} from '../src/index.js';

describe('US5: Heuristic AI Full-Match Stress Simulation', () => {
  it('completes 50 seeded AI-vs-AI matches from Turn 0 to valid Win/Draw with zero illegal moves or loops', () => {
    const p1Deck = getDeckRecipe('gladiators-heart');
    const p2Deck = getDeckRecipe('mages-wisdom');

    for (let seed = 1; seed <= 50; seed++) {
      let state = createMatch({
        seed,
        p1Deck,
        p2Deck,
        bluffMode: { p1: true, p2: true }
      });

      let steps = 0;
      const maxSteps = 2500;
      while (state.winner === null && steps < maxSteps) {
        const actor =
          state.priority.kind === 'NONE' ? state.turnPlayer : state.priority.holder;
        const view = getPlayerView(state, actor);
        const move = chooseAIMove(view);
        state = applyMove(state, actor, move);
        steps++;
      }

      expect(state.winner, `Seed ${seed} timed out after ${steps} moves`).not.toBeNull();
      expect(['p1', 'p2', 'DRAW']).toContain(state.winner);
    }
  }, 30_000);

  it('completes 50 seeded AI-vs-AI matches with full 62-card official decks (gladiators-heart vs mages-wisdom) with zero loops', () => {
    const p1Deck = getDeckRecipe('gladiators-heart');
    const p2Deck = getDeckRecipe('mages-wisdom');

    for (let seed = 1001; seed <= 1050; seed++) {
      let state = createMatch({
        seed,
        p1Deck,
        p2Deck,
        bluffMode: { p1: true, p2: true }
      });

      let steps = 0;
      const maxSteps = 2500;
      while (state.winner === null && steps < maxSteps) {
        const actor =
          state.priority.kind === 'NONE' ? state.turnPlayer : state.priority.holder;
        const view = getPlayerView(state, actor);
        const move = chooseAIMove(view);
        state = applyMove(state, actor, move);
        steps++;
      }

      expect(state.winner, `Full-deck seed ${seed} timed out after ${steps} moves`).not.toBeNull();
      expect(['p1', 'p2', 'DRAW']).toContain(state.winner);
    }
  }, 30_000);
});
