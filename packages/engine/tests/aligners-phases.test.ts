import { describe, expect, it } from 'vitest';
import { applyMove, createMatch, getDeckRecipe, getLegalMoves } from '../src/index.js';
import type { MatchState, TurnPhase } from '../src/types.js';

function createRolledStateAtPhase(phase: TurnPhase, seed = 500): MatchState {
  let state = createMatch({
    seed,
    p1Deck: getDeckRecipe('mages-wisdom-alpha'),
    p2Deck: getDeckRecipe('gladiators-heart-alpha'),
    startingPlayer: 'p1',
    bluffMode: { p1: false, p2: false }
  });
  if (state.priority.kind !== 'NONE') {
    state = applyMove(state, state.priority.holder, { type: 'PASS_PRIORITY' });
  }
  state = applyMove(state, 'p1', { type: 'ROLL_DICE' });
  if (state.priority.kind !== 'NONE') {
    state = applyMove(state, state.priority.holder, { type: 'PASS_PRIORITY' });
  }

  const trident = Object.values(state.cards).find(
    (c) => c.ownerId === 'p1' && c.definitionCode === 'MAWIEN0032'
  )!;
  const rivers = Object.values(state.cards).find(
    (c) => c.ownerId === 'p1' && c.definitionCode === 'MAWIIT0036'
  )!;
  const unicorn = Object.values(state.cards).find(
    (c) => c.ownerId === 'p1' && c.definitionCode === 'MAWIEN0031'
  )!;
  const flip = { ...unicorn, instanceId: 'c_999', definitionCode: 'GLHEIT0018' };
  const fodderA = Object.values(state.cards).find(
    (c) => c.ownerId === 'p1' && c.definitionCode === 'MAWIEN0005'
  )!;
  const fodderB = Object.values(state.cards).find(
    (c) => c.ownerId === 'p1' && c.definitionCode === 'MAWIEN0025'
  )!;

  return {
    ...state,
    phase,
    dice: {
      ...state.dice,
      rolledThisTurn: true,
      redValue: 5,
      blueValue: 2,
      redRemovedFromArea: false,
      blueRemovedFromArea: false
    },
    cards: {
      ...state.cards,
      [flip.instanceId]: flip
    },
    players: {
      ...state.players,
      p1: {
        ...state.players.p1,
        hand: [
          trident.instanceId,
          rivers.instanceId,
          unicorn.instanceId,
          flip.instanceId,
          fodderA.instanceId,
          fodderB.instanceId
        ]
      }
    }
  };
}

describe('US2: Aligners Across All Non-End-of-Turn Phases (Rulebook 2.3 & 3.3 Table 1)', () => {
  it('allows Trident of Alignment and all Aligners in DICE (post-roll), INVOCATION, BATTLE, and RESPITE, and blocks them in END_OF_TURN', () => {
    const allowedPhases: TurnPhase[] = ['DICE', 'INVOCATION', 'BATTLE', 'RESPITE'];
    const alignerCodes = ['MAWIEN0032', 'MAWIIT0036', 'MAWIEN0031', 'GLHEIT0018'];

    for (const phase of allowedPhases) {
      const state = createRolledStateAtPhase(phase);
      const legal = getLegalMoves(state, 'p1');
      for (const code of alignerCodes) {
        const card = Object.values(state.cards).find((c) => c.ownerId === 'p1' && c.definitionCode === code)!;
        const found = legal.some(
          (d) => d.move.type === 'ACTIVATE_POWER_AREA_CARD' && d.move.cardInstanceId === card.instanceId
        );
        expect(found, `Expected ${code} to be activatable in ${phase}`).toBe(true);
      }
    }

    const endState = createRolledStateAtPhase('END_OF_TURN');
    const endLegal = getLegalMoves(endState, 'p1');
    for (const code of alignerCodes) {
      const card = Object.values(endState.cards).find((c) => c.ownerId === 'p1' && c.definitionCode === code)!;
      expect(
        endLegal.some((d) => d.move.type === 'ACTIVATE_POWER_AREA_CARD' && d.move.cardInstanceId === card.instanceId),
        `Expected ${code} to be blocked in END_OF_TURN`
      ).toBe(false);
      expect(() =>
        applyMove(endState, 'p1', { type: 'ACTIVATE_POWER_AREA_CARD', cardInstanceId: card.instanceId, slotIndex: 0 })
      ).toThrow();
    }
  });

  it('requires another hand card for Trident of Alignment and enumerates every discard candidate x ±3 Red/Blue', () => {
    let state = createRolledStateAtPhase('INVOCATION', 501);
    const trident = Object.values(state.cards).find(
      (c) => c.ownerId === 'p1' && c.definitionCode === 'MAWIEN0032'
    )!;
    const fodderA = Object.values(state.cards).find(
      (c) => c.ownerId === 'p1' && c.definitionCode === 'MAWIEN0005'
    )!;
    const fodderB = Object.values(state.cards).find(
      (c) => c.ownerId === 'p1' && c.definitionCode === 'MAWIEN0025'
    )!;

    // 1. Sole card in hand -> NOT legal
    const soleState: MatchState = {
      ...state,
      players: { ...state.players, p1: { ...state.players.p1, hand: [trident.instanceId] } }
    };
    expect(
      getLegalMoves(soleState, 'p1').some(
        (d) => d.move.type === 'ACTIVATE_POWER_AREA_CARD' && d.move.cardInstanceId === trident.instanceId
      )
    ).toBe(false);

    // 2. With 2 fodder cards in hand -> 2 * 4 = 8 distinct moves, able to discard fodderB specifically
    state = {
      ...state,
      players: {
        ...state.players,
        p1: { ...state.players.p1, hand: [trident.instanceId, fodderA.instanceId, fodderB.instanceId] }
      }
    };
    const tridentMoves = getLegalMoves(state, 'p1').filter(
      (d) => d.move.type === 'ACTIVATE_POWER_AREA_CARD' && d.move.cardInstanceId === trident.instanceId
    );
    expect(tridentMoves).toHaveLength(8);

    const pickBMinusRed = tridentMoves.find(
      (d) =>
        d.move.type === 'ACTIVATE_POWER_AREA_CARD' &&
        d.move.targets?.discardInstanceIds?.[0] === fodderB.instanceId &&
        d.move.targets?.dieTarget === 'RED' &&
        d.move.targets?.dieDelta === -3
    )!;
    expect(pickBMinusRed).toBeDefined();

    state = applyMove(state, 'p1', pickBMinusRed.move);
    while (state.sequence.active) {
      state = applyMove(state, state.priority.holder, { type: 'PASS_PRIORITY' });
    }
    expect(state.players.p1.ark).toContain(fodderB.instanceId);
    expect(state.players.p1.hand).toContain(fodderA.instanceId);
    expect(state.dice.redValue).toBe(2);
  });

  it('exposes all 4 die directions (±2 Red/Blue) for Between Two Rivers', () => {
    const state = createRolledStateAtPhase('INVOCATION', 502);
    const rivers = Object.values(state.cards).find(
      (c) => c.ownerId === 'p1' && c.definitionCode === 'MAWIIT0036'
    )!;
    const moves = getLegalMoves(state, 'p1').filter(
      (d) => d.move.type === 'ACTIVATE_POWER_AREA_CARD' && d.move.cardInstanceId === rivers.instanceId
    );
    expect(moves).toHaveLength(4);
  });
});
