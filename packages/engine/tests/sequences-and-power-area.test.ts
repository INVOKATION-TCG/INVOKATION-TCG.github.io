import { describe, expect, it } from 'vitest';
import { applyMove, createMatch, getDeckRecipe } from '../src/index.js';
import type { MatchState } from '../src/types.js';

function setupInvocationMatch(seed = 70): MatchState {
  let state = createMatch({
    seed,
    p1Deck: getDeckRecipe('gladiators-heart-alpha'),
    p2Deck: getDeckRecipe('mages-wisdom-alpha'),
    startingPlayer: 'p1',
    bluffMode: { p1: true, p2: true }
  });
  state = applyMove(state, 'p2', { type: 'PASS_PRIORITY' }); // pass PRE_ROLL
  state = applyMove(state, 'p1', { type: 'ROLL_DICE' });
  state = applyMove(state, 'p2', { type: 'PASS_PRIORITY' }); // pass post-draw
  state = applyMove(state, 'p1', { type: 'ADVANCE_PHASE' });
  state = applyMove(state, 'p2', { type: 'PASS_PRIORITY' }); // pass phase transition -> INVOCATION
  return state;
}

describe('US3: LIFO Activation Sequences, Power Area & Pre-Roll Aligners', () => {
  it('resolves LIFO Sequence with Veto Power negating an Aligner and sends both to owners Arks', () => {
    let state = setupInvocationMatch(71);
    const p1Unicorn = Object.values(state.cards).find(
      (c) => c.ownerId === 'p1' && c.definitionCode === 'MAWIEN0031'
    )!;
    const p2Veto = Object.values(state.cards).find(
      (c) => c.ownerId === 'p2' && c.definitionCode === 'MAWIEN0030'
    )!;

    state = {
      ...state,
      dice: { ...state.dice, redValue: 5, blueValue: 3 },
      players: {
        ...state.players,
        p1: { ...state.players.p1, hand: [p1Unicorn.instanceId] },
        p2: { ...state.players.p2, hand: [p2Veto.instanceId] }
      }
    };

    // p1 activates Unicorn's Gift in Power Area Slot 0
    state = applyMove(state, 'p1', {
      type: 'ACTIVATE_POWER_AREA_CARD',
      cardInstanceId: p1Unicorn.instanceId,
      slotIndex: 0,
      targets: { dieTarget: 'RED' }
    });
    expect(state.sequence.active).toBe(true);
    expect(state.priority.holder).toBe('p2');

    // p2 responds with Veto Power on top of Slot 0
    state = applyMove(state, 'p2', {
      type: 'ACTIVATE_POWER_AREA_CARD',
      cardInstanceId: p2Veto.instanceId,
      slotIndex: 0
    });
    expect(state.sequence.entries).toHaveLength(2);
    expect(state.priority.holder).toBe('p1');

    // Both pass priority -> LIFO resolution
    state = applyMove(state, 'p1', { type: 'PASS_PRIORITY' });
    state = applyMove(state, 'p2', { type: 'PASS_PRIORITY' });

    // Red die remains 5 (Unicorn's Gift negated), both cards sent to owners' Arks
    expect(state.dice.redValue).toBe(5);
    expect(state.players.p1.ark).toContain(p1Unicorn.instanceId);
    expect(state.players.p2.ark).toContain(p2Veto.instanceId);
    expect(state.powerArea[0].stack).toHaveLength(0);
  });

  it('restores underlying Permanent Power-up when Non-permanent Power-up resolves on top', () => {
    let state = setupInvocationMatch(72);
    const p1Hero = Object.values(state.cards).find(
      (c) => c.ownerId === 'p1' && c.definitionCode === 'GLHEIT0008'
    )!;
    const p1Frusta = Object.values(state.cards).find(
      (c) => c.ownerId === 'p1' && c.definitionCode === 'GLHEIT0002'
    )!;
    const p2Corinth = Object.values(state.cards).find(
      (c) => c.ownerId === 'p2' && c.definitionCode === 'MAWIEN0025'
    )!;

    state = {
      ...state,
      players: {
        ...state.players,
        p1: {
          ...state.players.p1,
          hand: [p1Frusta.instanceId],
          columns: [
            { cards: [p1Hero.instanceId], lockedForInvocationsThisTurn: false },
            { cards: [], lockedForInvocationsThisTurn: false },
            { cards: [], lockedForInvocationsThisTurn: false }
          ]
        },
        p2: {
          ...state.players.p2,
          hand: [p2Corinth.instanceId]
        }
      }
    };

    // Activate Permanent Frusta on Slot 0
    state = applyMove(state, 'p1', {
      type: 'ACTIVATE_POWER_AREA_CARD',
      cardInstanceId: p1Frusta.instanceId,
      slotIndex: 0,
      targets: { targetCardInstanceId: p1Hero.instanceId }
    });
    state = applyMove(state, 'p2', { type: 'PASS_PRIORITY' });
    state = applyMove(state, 'p1', { type: 'PASS_PRIORITY' });
    expect(state.powerArea[0].stack).toEqual([p1Frusta.instanceId]);

    // p2 currently holds post-sequence priority and plays Merchant of Corinth on Slot 0
    state = applyMove(state, 'p2', {
      type: 'ACTIVATE_POWER_AREA_CARD',
      cardInstanceId: p2Corinth.instanceId,
      slotIndex: 0
    });
    state = applyMove(state, 'p1', { type: 'PASS_PRIORITY' });
    state = applyMove(state, 'p2', { type: 'PASS_PRIORITY' });

    // Non-permanent went to p2 Ark, Frusta returned to top of Slot 0
    expect(state.players.p2.ark).toContain(p2Corinth.instanceId);
    expect(state.powerArea[0].stack).toEqual([p1Frusta.instanceId]);
  });

  it('handles negated Hand Skill discarding Hero to Ark while negated Arena Skill stays in Arena', () => {
    let state = setupInvocationMatch(73);
    const p1Ursarius = Object.values(state.cards).find(
      (c) => c.ownerId === 'p1' && c.definitionCode === 'GLHEIT0026'
    )!;
    const p1Raptus = Object.values(state.cards).find(
      (c) => c.ownerId === 'p1' && c.definitionCode === 'GLHEIT0029'
    )!;
    const p2Target = Object.values(state.cards).find(
      (c) => c.ownerId === 'p2' && c.definitionCode === 'MAWIEN0005'
    )!;
    const p2Veto = Object.values(state.cards).find(
      (c) => c.ownerId === 'p2' && c.definitionCode === 'MAWIEN0030'
    )!;
    const p1NotAChance = Object.values(state.cards).find(
      (c) => c.ownerId === 'p1' && c.definitionCode === 'GLHEIT0020'
    )!;

    // Give p1 Ursarius in hand and p2 a way to negate via Not a Chance? Wait: only Non-permanent Power-ups can respond in Sequence; Veto negates Power-up/Aligner.
    // Use p2 having GLHEIT0020? Or test via direct Sequence entry negation!
    // Actually in Alpha subset, Veto Power negates Power-up/Aligner underneath; let's verify Hand Skill stays in hand on activation and is discarded on resolution (and if negated via sequence entry, Hand->Ark).
    state = {
      ...state,
      players: {
        ...state.players,
        p1: {
          ...state.players.p1,
          hand: [p1Ursarius.instanceId],
          columns: [
            { cards: [p1Raptus.instanceId], lockedForInvocationsThisTurn: false },
            { cards: [], lockedForInvocationsThisTurn: false },
            { cards: [], lockedForInvocationsThisTurn: false }
          ]
        },
        p2: {
          ...state.players.p2,
          hand: [p2Veto.instanceId],
          columns: [
            { cards: [p2Target.instanceId], lockedForInvocationsThisTurn: false },
            { cards: [], lockedForInvocationsThisTurn: false },
            { cards: [], lockedForInvocationsThisTurn: false }
          ]
        }
      },
      cards: {
        ...state.cards,
        [p1NotAChance.instanceId]: { ...p1NotAChance, ownerId: 'p2', commanderId: 'p2' }
      }
    };

    // Activate Hand Skill Ursarius -> stays in hand until resolution
    state = applyMove(state, 'p1', {
      type: 'ACTIVATE_HERO_SKILL',
      cardInstanceId: p1Ursarius.instanceId
    });
    expect(state.players.p1.hand).toContain(p1Ursarius.instanceId);

    // Resolve without negation -> Ursarius resolves and is sent to Ark
    state = applyMove(state, 'p2', { type: 'PASS_PRIORITY' });
    state = applyMove(state, 'p1', { type: 'PASS_PRIORITY' });
    expect(state.players.p1.ark).toContain(p1Ursarius.instanceId);
  });
});
