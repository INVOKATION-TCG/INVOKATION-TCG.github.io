import { describe, expect, it } from 'vitest';
import { applyMove, createMatch, getCardDefinition, getDeckRecipe } from '../src/index.js';
import type { MatchState } from '../src/types.js';

function setupCleanInvocation(seed = 80): MatchState {
  let state = createMatch({
    seed,
    p1Deck: getDeckRecipe('gladiators-heart'),
    p2Deck: getDeckRecipe('mages-wisdom'),
    startingPlayer: 'p1',
    bluffMode: { p1: false, p2: false }
  });
  while (state.priority.kind !== 'NONE') {
    state = applyMove(state, state.priority.holder, { type: 'PASS_PRIORITY' });
  }
  state = applyMove(state, 'p1', { type: 'ROLL_DICE' });
  while (state.priority.kind !== 'NONE') {
    state = applyMove(state, state.priority.holder, { type: 'PASS_PRIORITY' });
  }
  state = applyMove(state, 'p1', { type: 'ADVANCE_PHASE' });
  while (state.priority.kind !== 'NONE') {
    state = applyMove(state, state.priority.holder, { type: 'PASS_PRIORITY' });
  }
  return state;
}

describe('US2 & US3: Ownership vs. Command and Hero Map Special Sequences', () => {
  it('returns opponent-owned Hero commanded by p1 to p2 Ark when defeated in battle', () => {
    let state = setupCleanInvocation(81);
    const p1Warrior = Object.values(state.cards).find(
      (c) => c.ownerId === 'p1' && c.definitionCode === 'GLHEIT0006'
    )!; // 19F
    const p2Borrowed = Object.values(state.cards).find(
      (c) => c.ownerId === 'p2' && c.definitionCode === 'MAWIEN0005'
    )!; // 6F, owned by p2

    // Herald of Peace style: p1 commands p2Borrowed in p1 column 1
    state = {
      ...state,
      cards: {
        ...state.cards,
        [p2Borrowed.instanceId]: { ...p2Borrowed, ownerId: 'p2', commanderId: 'p1' }
      },
      players: {
        ...state.players,
        p1: {
          ...state.players.p1,
          columns: [
            { cards: [p1Warrior.instanceId], lockedForInvocationsThisTurn: false },
            { cards: [p2Borrowed.instanceId], lockedForInvocationsThisTurn: false },
            { cards: [], lockedForInvocationsThisTurn: false }
          ]
        }
      }
    };

    state = applyMove(state, 'p1', { type: 'ADVANCE_PHASE' }); // -> BATTLE
    while (state.priority.kind !== 'NONE') {
      state = applyMove(state, state.priority.holder, { type: 'PASS_PRIORITY' });
    }
    state = applyMove(state, 'p1', {
      type: 'DECLARE_ATTACK',
      attackerInstanceId: p1Warrior.instanceId,
      targetInstanceId: p2Borrowed.instanceId
    });
    while (state.priority.kind !== 'NONE') {
      state = applyMove(state, state.priority.holder, { type: 'PASS_PRIORITY' });
    }

    // Owned by p2 -> must go to p2 Ark, NOT p1 Ark
    expect(state.players.p2.ark).toContain(p2Borrowed.instanceId);
    expect(state.players.p1.ark).not.toContain(p2Borrowed.instanceId);
  });

  it('allows 2 Hero Map Paths per turn when all 3 columns are empty and resolves without opponent response', () => {
    let state = createMatch({
      seed: 82,
      p1Deck: getDeckRecipe('gladiators-heart'),
      p2Deck: getDeckRecipe('mages-wisdom'),
      startingPlayer: 'p1',
      bluffMode: { p1: true, p2: true }
    });
    state = applyMove(state, 'p2', { type: 'PASS_PRIORITY' });
    state = applyMove(state, 'p1', { type: 'ROLL_DICE' });
    state = applyMove(state, 'p2', { type: 'PASS_PRIORITY' });
    state = applyMove(state, 'p1', { type: 'ADVANCE_PHASE' });
    state = applyMove(state, 'p2', { type: 'PASS_PRIORITY' });

    const lv1Target = state.players.p1.deck.find(
      (id) => getCardDefinition(state.cards[id]!.definitionCode).level === 1
    )!;
    const pwrTarget = state.players.p1.deck.find((id) => {
      const cat = getCardDefinition(state.cards[id]!.definitionCode).category;
      return cat === 'POWER_UP' || cat === 'ALIGNER';
    })!;

    // 1st Map Path resolves immediately (unrespondable), then post-Map priority passes to p2
    state = applyMove(state, 'p1', {
      type: 'ACTIVATE_MAP_PATH',
      pathId: 'WARRIOR',
      targetInstanceId: lv1Target
    });
    expect(state.players.p1.hand).toContain(lv1Target);
    expect(state.players.p1.mapUsedPaths.WARRIOR).toBe(true);
    expect(state.sequence.active).toBe(false);
    expect(state.priority.holder).toBe('p2');

    // p2 passes post-Map priority -> p1 can still use 2nd Map Path since all 3 columns are empty
    state = applyMove(state, 'p2', { type: 'PASS_PRIORITY' });
    state = applyMove(state, 'p1', {
      type: 'ACTIVATE_MAP_PATH',
      pathId: 'MERCHANT',
      targetInstanceId: pwrTarget
    });
    expect(state.players.p1.hand).toContain(pwrTarget);
    expect(state.players.p1.mapPathsUsedThisTurn).toBe(2);

    // 3rd Map Path in same turn is rejected
    state = applyMove(state, 'p2', { type: 'PASS_PRIORITY' });
    expect(() =>
      applyMove(state, 'p1', { type: 'ACTIVATE_MAP_PATH', pathId: 'HERALD' })
    ).toThrow();
  });
});
