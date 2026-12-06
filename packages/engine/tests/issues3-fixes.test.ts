import { describe, expect, it } from 'vitest';
import {
  applyMove,
  createMatch,
  getCardDefinition,
  getDeckRecipe,
  getLegalMoves
} from '../src/index.js';
import type { MatchState } from '../src/types.js';

function flushPasses(state: MatchState): MatchState {
  let s = state;
  let guard = 0;
  while (
    s.winner === null &&
    s.priority.kind !== 'NONE' &&
    s.priority.kind !== 'TRIGGER_WINDOW' &&
    s.priority.kind !== 'DISCARD_TO_LIMIT' &&
    guard < 16
  ) {
    s = applyMove(s, s.priority.holder, { type: 'PASS_PRIORITY' });
    guard++;
  }
  return s;
}

describe('Issues 3 fixes: Surrender, Lionheart Once/Turn, Pugio Dice Enforcement, and Magnus Ippolito Choice', () => {
  it('allows a player to SURRENDER at any time, declaring opponent the winner', () => {
    const s = createMatch({
      seed: 700,
      p1Deck: getDeckRecipe('gladiators-heart'),
      p2Deck: getDeckRecipe('mages-wisdom'),
      startingPlayer: 'p1',
      bluffMode: { p1: false, p2: false }
    });
    expect(s.winner).toBeNull();
    expect(getLegalMoves(s, 'p1').some((d) => d.move.type === 'SURRENDER')).toBe(false);

    const ended = applyMove(s, 'p1', { type: 'SURRENDER' });
    expect(ended.winner).toBe('p2');
    expect(ended.winReason).toBe('SURRENDER');
  });

  it('Gladiator Lionheart states "Once per turn" and cannot align twice in the same turn', () => {
    const lionheartDef = getCardDefinition('GLHEIT0001');
    expect(lionheartDef.text).toBe('Arena: Once per turn, you can Align your blue die by ±4.');

    let s = createMatch({
      seed: 701,
      p1Deck: getDeckRecipe('gladiators-heart'),
      p2Deck: getDeckRecipe('mages-wisdom'),
      startingPlayer: 'p1',
      bluffMode: { p1: false, p2: false }
    });
    s = flushPasses(s);
    s = applyMove(s, 'p1', { type: 'ROLL_DICE' });
    s = flushPasses(s);
    s = applyMove(s, 'p1', { type: 'ADVANCE_PHASE' });
    s = flushPasses(s);

    const lion = Object.values(s.cards).find((c) => c.ownerId === 'p1' && c.definitionCode === 'GLHEIT0001')!;
    s = {
      ...s,
      dice: { ...s.dice, rolledThisTurn: true, blueValue: 2 },
      players: {
        ...s.players,
        p1: {
          ...s.players.p1,
          columns: [
            { cards: [lion.instanceId], lockedForInvocationsThisTurn: false },
            { cards: [], lockedForInvocationsThisTurn: false },
            { cards: [], lockedForInvocationsThisTurn: false }
          ]
        }
      }
    };

    s = applyMove(s, 'p1', {
      type: 'ACTIVATE_HERO_SKILL',
      cardInstanceId: lion.instanceId,
      targets: { dieTarget: 'BLUE', dieDelta: 4 }
    });
    s = flushPasses(s);
    expect(s.dice.blueValue).toBe(6);

    expect(() =>
      applyMove(s, 'p1', {
        type: 'ACTIVATE_HERO_SKILL',
        cardInstanceId: lion.instanceId,
        targets: { dieTarget: 'BLUE', dieDelta: -4 }
      })
    ).toThrow();
  });

  it("Gladiator's Pugio enforces Red/Blue Die limits during Invocation Phase but bypasses dice in Battle Phase", () => {
    let s = createMatch({
      seed: 702,
      p1Deck: getDeckRecipe('gladiators-heart'),
      p2Deck: getDeckRecipe('mages-wisdom'),
      startingPlayer: 'p1',
      bluffMode: { p1: false, p2: false }
    });
    s = flushPasses(s);
    s = applyMove(s, 'p1', { type: 'ROLL_DICE' });
    s = flushPasses(s);
    s = applyMove(s, 'p1', { type: 'ADVANCE_PHASE' });
    s = flushPasses(s);

    const p1Cards = Object.values(s.cards).filter((c) => c.ownerId === 'p1');
    const pugio = p1Cards.find((c) => c.definitionCode === 'GLHEIT0035')!;
    const lv1Rom = p1Cards.find((c) => getCardDefinition(c.definitionCode).civilization === 'ROM' && getCardDefinition(c.definitionCode).level === 1)!;
    const lv2Rom = p1Cards.find((c) => getCardDefinition(c.definitionCode).civilization === 'ROM' && getCardDefinition(c.definitionCode).level === 2)!;
    const lv3Rom = p1Cards.find((c) => getCardDefinition(c.definitionCode).civilization === 'ROM' && getCardDefinition(c.definitionCode).level === 3)!;

    // Empty columns + Red = 3 -> Pugio CANNOT invoke Lv1 on Invocation Phase
    const blockedState: MatchState = {
      ...s,
      phase: 'INVOCATION',
      dice: { ...s.dice, rolledThisTurn: true, redValue: 3, blueValue: 2, redLimitCleared: false, invocationsUsed: 0 },
      players: {
        ...s.players,
        p1: {
          ...s.players.p1,
          hand: [pugio.instanceId],
          deck: [lv1Rom.instanceId, lv2Rom.instanceId, lv3Rom.instanceId],
          columns: [
            { cards: [], lockedForInvocationsThisTurn: false },
            { cards: [], lockedForInvocationsThisTurn: false },
            { cards: [], lockedForInvocationsThisTurn: false }
          ]
        }
      }
    };

    expect(
      getLegalMoves(blockedState, 'p1').some(
        (d) => d.move.type === 'ACTIVATE_POWER_AREA_CARD' && d.move.cardInstanceId === pugio.instanceId
      )
    ).toBe(false);
    expect(() =>
      applyMove(blockedState, 'p1', {
        type: 'ACTIVATE_POWER_AREA_CARD',
        cardInstanceId: pugio.instanceId,
        slotIndex: 0,
        targets: { targetCardInstanceId: lv1Rom.instanceId, columnIndex: 0 }
      })
    ).toThrow();

    // Column with Lv1+Lv2 + Red = 3 -> Pugio CAN invoke Lv3 Roman Hero, consuming 1 Blue invocation and clearing Red limit
    const validColState: MatchState = {
      ...blockedState,
      players: {
        ...blockedState.players,
        p1: {
          ...blockedState.players.p1,
          deck: [lv3Rom.instanceId],
          columns: [
            { cards: [lv1Rom.instanceId, lv2Rom.instanceId], lockedForInvocationsThisTurn: false },
            { cards: [], lockedForInvocationsThisTurn: false },
            { cards: [], lockedForInvocationsThisTurn: false }
          ]
        }
      }
    };
    const afterCol = flushPasses(
      applyMove(validColState, 'p1', {
        type: 'ACTIVATE_POWER_AREA_CARD',
        cardInstanceId: pugio.instanceId,
        slotIndex: 0,
        targets: { targetCardInstanceId: lv3Rom.instanceId, columnIndex: 0 }
      })
    );
    expect(afterCol.players.p1.columns[0].cards).toContain(lv3Rom.instanceId);
    expect(afterCol.dice.redLimitCleared).toBe(true);
    expect(afterCol.dice.invocationsUsed).toBe(1);

    // During BATTLE phase, Pugio bypasses Red=3 and Blue=0 limits even on empty columns
    const battleState: MatchState = {
      ...blockedState,
      phase: 'BATTLE',
      dice: { ...blockedState.dice, redValue: 3, blueValue: 0, redLimitCleared: false, invocationsUsed: 0 }
    };
    const afterBattle = flushPasses(
      applyMove(battleState, 'p1', {
        type: 'ACTIVATE_POWER_AREA_CARD',
        cardInstanceId: pugio.instanceId,
        slotIndex: 0,
        targets: { targetCardInstanceId: lv1Rom.instanceId, columnIndex: 0 }
      })
    );
    expect(afterBattle.players.p1.columns[0].cards).toContain(lv1Rom.instanceId);
  });

  it('Gladiator Magnus Ippolito allows player to choose which 2 Gladiator cards to shuffle, including himself', () => {
    let s = createMatch({
      seed: 703,
      p1Deck: getDeckRecipe('gladiators-heart'),
      p2Deck: getDeckRecipe('mages-wisdom'),
      startingPlayer: 'p1',
      bluffMode: { p1: false, p2: false }
    });
    s = flushPasses(s);
    s = applyMove(s, 'p1', { type: 'ROLL_DICE' });
    s = flushPasses(s);
    s = applyMove(s, 'p1', { type: 'ADVANCE_PHASE' });
    s = flushPasses(s);

    const p1Cards = Object.values(s.cards).filter((c) => c.ownerId === 'p1');
    const ippolito = p1Cards.find((c) => c.definitionCode === 'GLHEIT0024')!;
    const gladKeep = p1Cards.find((c) => c.definitionCode === 'GLHEIT0001')!; // Gladiator Lionheart
    const gladShuffle = p1Cards.find((c) => c.definitionCode === 'GLHEIT0025')!; // Gladiator Fiamma Rudis
    const gladExtra = p1Cards.find((c) => c.definitionCode === 'GLHEIT0026')!; // Gladiator Ursarius

    const deckClean = s.players.p1.deck.filter(
      (id) => id !== ippolito.instanceId && id !== gladKeep.instanceId && id !== gladShuffle.instanceId && id !== gladExtra.instanceId
    );
    s = {
      ...s,
      players: {
        ...s.players,
        p1: {
          ...s.players.p1,
          hand: [ippolito.instanceId, gladKeep.instanceId, gladShuffle.instanceId, gladExtra.instanceId],
          deck: deckClean
        }
      }
    };

    // Legal moves enumerate multiple pairs including Ippolito himself!
    const ippolitoMoves = getLegalMoves(s, 'p1').filter(
      (d) => d.move.type === 'ACTIVATE_HERO_SKILL' && d.move.cardInstanceId === ippolito.instanceId
    );
    expect(ippolitoMoves.length).toBeGreaterThanOrEqual(6);
    expect(
      ippolitoMoves.some(
        (d) =>
          d.move.type === 'ACTIVATE_HERO_SKILL' &&
          d.move.targets?.selectedInstanceIds?.includes(ippolito.instanceId) &&
          d.move.targets?.selectedInstanceIds?.includes(gladShuffle.instanceId)
      )
    ).toBe(true);

    const after = flushPasses(
      applyMove(s, 'p1', {
        type: 'ACTIVATE_HERO_SKILL',
        cardInstanceId: ippolito.instanceId,
        targets: { selectedInstanceIds: [ippolito.instanceId, gladShuffle.instanceId] }
      })
    );

    // Kept Gladiators remain in hand; 4 - 2 + 3 = 5 cards in hand
    expect(after.players.p1.hand).toContain(gladKeep.instanceId);
    expect(after.players.p1.hand).toContain(gladExtra.instanceId);
    expect(after.players.p1.hand).toHaveLength(5);
  });
});
