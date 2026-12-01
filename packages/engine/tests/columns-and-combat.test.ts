import { describe, expect, it } from 'vitest';
import {
  applyMove,
  createMatch,
  getDeckRecipe,
  getEffectiveForce
} from '../src/index.js';
import type { MatchState } from '../src/types.js';

function setupBattleState(seed = 50): MatchState {
  let state = createMatch({
    seed,
    p1Deck: getDeckRecipe('gladiators-heart-alpha'),
    p2Deck: getDeckRecipe('mages-wisdom-alpha'),
    startingPlayer: 'p1',
    bluffMode: { p1: false, p2: false }
  });
  if (state.priority.kind !== 'NONE') state = applyMove(state, state.priority.holder, { type: 'PASS_PRIORITY' });
  state = applyMove(state, 'p1', { type: 'ROLL_DICE' });
  if (state.priority.kind !== 'NONE') state = applyMove(state, state.priority.holder, { type: 'PASS_PRIORITY' });
  state = applyMove(state, 'p1', { type: 'ADVANCE_PHASE' }); // INVOCATION
  if (state.priority.kind !== 'NONE') state = applyMove(state, state.priority.holder, { type: 'PASS_PRIORITY' });
  state = applyMove(state, 'p1', { type: 'ADVANCE_PHASE' }); // BATTLE
  if (state.priority.kind !== 'NONE') state = applyMove(state, state.priority.holder, { type: 'PASS_PRIORITY' });
  return state;
}

describe('US2: Combat, Alpha Heroes, Discontinuous Columns & Force Modifiers', () => {
  it('resolves unequal Force battle, sends defeated Alpha to Ark, and blocks newly revealed Alpha from attacking', () => {
    let state = setupBattleState(51);
    const p1Cards = Object.values(state.cards).filter((c) => c.ownerId === 'p1');
    const p2Cards = Object.values(state.cards).filter((c) => c.ownerId === 'p2');

    const p1Captive = p1Cards.find((c) => c.definitionCode === 'GLHEIT0006')!; // Lv2 19F
    const p1Slave = p1Cards.find((c) => c.definitionCode === 'GLHEIT0008')!; // Lv1 8F
    const p2Mage1 = p2Cards.find((c) => c.definitionCode === 'MAWIEN0005')!; // Lv1 6F
    const p2Mage2 = p2Cards.find((c) => c.definitionCode === 'MAWIEN0007')!; // Lv2 18F

    // Put p1 Lv1 -> Lv2 and p2 Lv1 -> Lv2
    state = {
      ...state,
      cards: {
        ...state.cards,
        [p1Captive.instanceId]: { ...p1Captive, wasAlphaAtBattleStart: true },
        [p2Mage2.instanceId]: { ...p2Mage2, wasAlphaAtBattleStart: false }
      },
      players: {
        ...state.players,
        p1: {
          ...state.players.p1,
          columns: [
            { cards: [p1Slave.instanceId, p1Captive.instanceId], lockedForInvocationsThisTurn: false },
            { cards: [], lockedForInvocationsThisTurn: false },
            { cards: [], lockedForInvocationsThisTurn: false }
          ]
        },
        p2: {
          ...state.players.p2,
          columns: [
            { cards: [p2Mage1.instanceId, p2Mage2.instanceId], lockedForInvocationsThisTurn: false },
            { cards: [], lockedForInvocationsThisTurn: false },
            { cards: [], lockedForInvocationsThisTurn: false }
          ]
        }
      }
    };

    // p1 (19F) attacks p2 (18F)
    state = applyMove(state, 'p1', {
      type: 'DECLARE_ATTACK',
      attackerInstanceId: p1Captive.instanceId,
      targetInstanceId: p2Mage2.instanceId
    });
    if (state.priority.kind !== 'NONE') state = applyMove(state, state.priority.holder, { type: 'PASS_PRIORITY' });
    expect(state.players.p2.ark).toContain(p2Mage2.instanceId);
    expect(state.players.p2.columns[0].cards).toEqual([p2Mage1.instanceId]);
    if (state.priority.kind !== 'NONE') state = applyMove(state, state.priority.holder, { type: 'PASS_PRIORITY' });

    // Equal Force tie: neither falls
    const p1Lion = p1Cards.find((c) => c.definitionCode === 'GLHEIT0009')!; // 9F
    const p1Slave2 = p1Cards.filter((c) => c.definitionCode === 'GLHEIT0008')[1]!; // 8F
    state = {
      ...state,
      cards: {
        ...state.cards,
        [p1Lion.instanceId]: { ...p1Lion, wasAlphaAtBattleStart: true },
        [p1Slave2.instanceId]: { ...p1Slave2, wasAlphaAtBattleStart: true }
      },
      players: {
        ...state.players,
        p1: {
          ...state.players.p1,
          columns: [
            { cards: [p1Lion.instanceId], lockedForInvocationsThisTurn: false },
            { cards: [p1Slave2.instanceId], lockedForInvocationsThisTurn: false },
            { cards: [], lockedForInvocationsThisTurn: false }
          ]
        }
      }
    };

    // Give p1Slave2 +1F so 9F vs 9F tie
    state.cards[p1Slave2.instanceId]!.forceModifiers.push({
      id: 'test-mod',
      sourceInstanceId: 'test',
      kind: 'ADD',
      value: 1,
      duration: 'UNTIL_END_OF_TURN'
    });
    state = applyMove(state, 'p1', {
      type: 'DECLARE_ATTACK',
      attackerInstanceId: p1Lion.instanceId,
      targetInstanceId: p1Slave2.instanceId
    });
    if (state.priority.kind !== 'NONE') state = applyMove(state, state.priority.holder, { type: 'PASS_PRIORITY' });
    expect(state.players.p1.columns[0].cards).toEqual([p1Lion.instanceId]);
    expect(state.players.p1.columns[1].cards).toEqual([p1Slave2.instanceId]);
  });

  it('repairs Discontinuous Columns outside a Sequence without consuming dice', () => {
    let state = setupBattleState(52);
    const p1Cards = Object.values(state.cards).filter((c) => c.ownerId === 'p1');
    const lv1 = p1Cards.find((c) => c.definitionCode === 'GLHEIT0008')!;
    const lv2 = p1Cards.find((c) => c.definitionCode === 'GLHEIT0006')!;
    const lv3 = p1Cards.find((c) => c.definitionCode === 'GLHEIT0005')!;

    state = {
      ...state,
      dice: { ...state.dice, blueValue: 0, invocationsUsed: 0 },
      players: {
        ...state.players,
        p1: {
          ...state.players.p1,
          ark: [lv2.instanceId],
          columns: [
            { cards: [lv1.instanceId, lv3.instanceId], lockedForInvocationsThisTurn: false },
            { cards: [], lockedForInvocationsThisTurn: false },
            { cards: [], lockedForInvocationsThisTurn: false }
          ]
        }
      }
    };

    state = applyMove(state, 'p1', {
      type: 'REPAIR_COLUMN',
      cardInstanceId: lv2.instanceId,
      columnIndex: 0
    });

    expect(state.players.p1.columns[0].cards).toEqual([
      lv1.instanceId,
      lv2.instanceId,
      lv3.instanceId
    ]);
    expect(state.players.p1.ark).not.toContain(lv2.instanceId);
    expect(state.dice.invocationsUsed).toBe(0);
  });

  it('expires WHILE_ALPHA modifier as soon as a Hero ceases to be Alpha', () => {
    let state = createMatch({
      seed: 55,
      p1Deck: getDeckRecipe('gladiators-heart-alpha'),
      p2Deck: getDeckRecipe('mages-wisdom-alpha'),
      startingPlayer: 'p1',
      bluffMode: { p1: false, p2: false }
    });
    if (state.priority.kind !== 'NONE') state = applyMove(state, state.priority.holder, { type: 'PASS_PRIORITY' });
    state = applyMove(state, 'p1', { type: 'ROLL_DICE' });
    if (state.priority.kind !== 'NONE') state = applyMove(state, state.priority.holder, { type: 'PASS_PRIORITY' });
    state = applyMove(state, 'p1', { type: 'ADVANCE_PHASE' }); // INVOCATION
    if (state.priority.kind !== 'NONE') state = applyMove(state, state.priority.holder, { type: 'PASS_PRIORITY' });

    const p1Cards = Object.values(state.cards).filter((c) => c.ownerId === 'p1');
    const lv1 = p1Cards.find((c) => c.definitionCode === 'GLHEIT0008')!; // 8F
    const lv2 = p1Cards.find((c) => c.definitionCode === 'GLHEIT0006')!; // 19F

    state = {
      ...state,
      dice: { ...state.dice, redValue: 1, blueValue: 3 },
      cards: {
        ...state.cards,
        [lv1.instanceId]: {
          ...lv1,
          forceModifiers: [
            {
              id: 'ego-buff',
              sourceInstanceId: 'ego',
              kind: 'ADD',
              value: 8,
              duration: 'WHILE_ALPHA'
            }
          ]
        }
      },
      players: {
        ...state.players,
        p1: {
          ...state.players.p1,
          hand: [lv2.instanceId],
          columns: [
            { cards: [lv1.instanceId], lockedForInvocationsThisTurn: false },
            { cards: [], lockedForInvocationsThisTurn: false },
            { cards: [], lockedForInvocationsThisTurn: false }
          ]
        }
      }
    };

    expect(getEffectiveForce(state, lv1.instanceId)).toBe(16);

    // Invoke lv2 on top -> lv1 is no longer Alpha -> WHILE_ALPHA expires immediately
    state = applyMove(state, 'p1', {
      type: 'INVOKE_HERO',
      cardInstanceId: lv2.instanceId,
      columnIndex: 0
    });
    expect(state.cards[lv1.instanceId]!.forceModifiers).toHaveLength(0);
    expect(getEffectiveForce(state, lv1.instanceId)).toBe(8);
  });
});
