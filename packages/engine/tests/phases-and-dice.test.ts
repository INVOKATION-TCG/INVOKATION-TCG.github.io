import { describe, expect, it } from 'vitest';
import {
  applyMove,
  createMatch,
  getDeckRecipe,
  getLegalMoves,
  getPlayerView
} from '../src/index.js';
import type { MatchState } from '../src/types.js';

function makeTestMatch(seed = 42, bluff = false): MatchState {
  return createMatch({
    seed,
    p1Deck: getDeckRecipe('gladiators-heart'),
    p2Deck: getDeckRecipe('mages-wisdom'),
    startingPlayer: 'p1',
    bluffMode: { p1: bluff, p2: bluff }
  });
}

function advanceThroughRoll(state: MatchState): MatchState {
  let s = state;
  if (s.priority.kind === 'PRE_ROLL') {
    s = applyMove(s, s.priority.holder, { type: 'PASS_PRIORITY' });
  }
  s = applyMove(s, s.turnPlayer, { type: 'ROLL_DICE' });
  if (s.priority.kind === 'POST_ACTION') {
    s = applyMove(s, s.priority.holder, { type: 'PASS_PRIORITY' });
  }
  return s;
}

describe('US1: Turn Loop, Dice Limits, Bluff Mode & Lv8 Victory', () => {
  it('sets up Turn 0 with 8 cards each and starts Turn 1 in DICE with bluffMode=true by default', () => {
    const state = createMatch({
      seed: 101,
      p1Deck: getDeckRecipe('gladiators-heart'),
      p2Deck: getDeckRecipe('mages-wisdom'),
      startingPlayer: 'p1'
    });

    expect(state.turnNumber).toBe(1);
    expect(state.turnPlayer).toBe('p1');
    expect(state.phase).toBe('DICE');
    expect(state.players.p1.hand).toHaveLength(8);
    expect(state.players.p2.hand).toHaveLength(8);
    expect(state.players.p1.deck).toHaveLength(30);
    expect(state.players.p2.deck).toHaveLength(30);
    expect(state.bluffMode).toEqual({ p1: true, p2: true });
    expect(state.priority.kind).toBe('PRE_ROLL');
    expect(state.priority.holder).toBe('p2');
  });

  it('requires explicit PASS_PRIORITY when bluffMode is enabled even with no responses, and auto-passes when disabled', () => {
    let bluffOn = makeTestMatch(7, true);
    // Strip reactive cards from p2 hand to prove pure bluff behavior
    bluffOn = {
      ...bluffOn,
      players: { ...bluffOn.players, p2: { ...bluffOn.players.p2, hand: [] } }
    };
    expect(bluffOn.priority.kind).toBe('PRE_ROLL');
    const legal = getLegalMoves(bluffOn, 'p2');
    expect(legal.some((m) => m.move.type === 'PASS_PRIORITY')).toBe(true);

    // Toggling bluff mode off when p2 has no reactive cards auto-advances immediately
    const toggled = applyMove(bluffOn, 'p2', { type: 'SET_BLUFF_MODE', enabled: false });
    expect(toggled.bluffMode.p2).toBe(false);
    expect(toggled.priority.kind).toBe('NONE');
    expect(toggled.priority.holder).toBe('p1');
  });

  it('enforces Red Die minimum level on first invocation and clears limit afterward', () => {
    let state = makeTestMatch(12, false);
    state = advanceThroughRoll(state);
    state = applyMove(state, 'p1', { type: 'ADVANCE_PHASE' });
    if (state.priority.kind !== 'NONE') state = applyMove(state, state.priority.holder, { type: 'PASS_PRIORITY' });
    expect(state.phase).toBe('INVOCATION');

    // Force controlled dice: Red=3, Blue=3 and place Lv1, Lv2, Lv3 in hand
    const p1Cards = Object.values(state.cards).filter((c) => c.ownerId === 'p1');
    const lv1 = p1Cards.find((c) => c.definitionCode === 'GLHEIT0008')!;
    const lv2 = p1Cards.find((c) => c.definitionCode === 'GLHEIT0006')!;
    const lv3 = p1Cards.find((c) => c.definitionCode === 'GLHEIT0005')!;

    state = {
      ...state,
      dice: { ...state.dice, redValue: 3, blueValue: 3, redLimitCleared: false, invocationsUsed: 0 },
      players: {
        ...state.players,
        p1: {
          ...state.players.p1,
          hand: [lv1.instanceId, lv2.instanceId, lv3.instanceId]
        }
      }
    };

    // Cannot invoke Lv1 on empty column when Red=3
    expect(() =>
      applyMove(state, 'p1', { type: 'INVOKE_HERO', cardInstanceId: lv1.instanceId, columnIndex: 0 })
    ).toThrow();

    // Put Lv2 already on column 1 so Lv3 satisfies Red>=3
    state = {
      ...state,
      players: {
        ...state.players,
        p1: {
          ...state.players.p1,
          columns: [
            { cards: [], lockedForInvocationsThisTurn: false },
            { cards: [lv2.instanceId], lockedForInvocationsThisTurn: false },
            { cards: [], lockedForInvocationsThisTurn: false }
          ],
          hand: [lv1.instanceId, lv3.instanceId]
        }
      }
    };

    state = applyMove(state, 'p1', { type: 'INVOKE_HERO', cardInstanceId: lv3.instanceId, columnIndex: 1 });
    if (state.priority.kind !== 'NONE') state = applyMove(state, state.priority.holder, { type: 'PASS_PRIORITY' });
    expect(state.dice.redLimitCleared).toBe(true);
    expect(state.dice.invocationsUsed).toBe(1);

    // Now Lv1 on empty column 0 succeeds because Red limit is cleared
    state = applyMove(state, 'p1', { type: 'INVOKE_HERO', cardInstanceId: lv1.instanceId, columnIndex: 0 });
    expect(state.players.p1.columns[0].cards).toEqual([lv1.instanceId]);
    expect(state.dice.invocationsUsed).toBe(2);
  });

  it('wins immediately on completing a continuous Lv1->Lv8 Column', () => {
    let state = makeTestMatch(22, false);
    state = advanceThroughRoll(state);
    state = applyMove(state, 'p1', { type: 'ADVANCE_PHASE' });
    if (state.priority.kind !== 'NONE') state = applyMove(state, state.priority.holder, { type: 'PASS_PRIORITY' });

    // Build Lv1..Lv7 on column 0 for p1 and Lv8 in hand
    const codes = [
      'GLHEIT0008', // 1
      'GLHEIT0006', // 2
      'GLHEIT0005', // 3
      'GLHEIT0022', // 4
      'GLHEIT0027', // 5
      'GLHEIT0001', // 6
      'GLHEIT0026', // 7
      'GLHEIT0024' // 8
    ];
    const p1Cards = Object.values(state.cards).filter((c) => c.ownerId === 'p1');
    const colIds = codes.slice(0, 7).map((code) => p1Cards.find((c) => c.definitionCode === code)!.instanceId);
    const lv8Id = p1Cards.find((c) => c.definitionCode === 'GLHEIT0024')!.instanceId;

    state = {
      ...state,
      dice: { ...state.dice, redValue: 1, blueValue: 2, redLimitCleared: false, invocationsUsed: 0 },
      players: {
        ...state.players,
        p1: {
          ...state.players.p1,
          hand: [lv8Id],
          columns: [
            { cards: colIds, lockedForInvocationsThisTurn: false },
            { cards: [], lockedForInvocationsThisTurn: false },
            { cards: [], lockedForInvocationsThisTurn: false }
          ]
        }
      }
    };

    const won = applyMove(state, 'p1', {
      type: 'INVOKE_HERO',
      cardInstanceId: lv8Id,
      columnIndex: 0
    });
    expect(won.winner).toBe('p1');
    expect(won.winReason).toBe('LV8_COLUMN');
    expect(won.priority.kind).toBe('NONE');
  });

  it('loses immediately on deck-out draw in Dice Phase and enforces 11-card hand limit at End of Turn', () => {
    let state = makeTestMatch(33, false);
    if (state.priority.kind === 'PRE_ROLL') {
      state = applyMove(state, state.priority.holder, { type: 'PASS_PRIORITY' });
    }
    // Empty p1 deck before roll
    state = {
      ...state,
      players: {
        ...state.players,
        p1: { ...state.players.p1, deck: [] }
      }
    };
    const lost = applyMove(state, 'p1', { type: 'ROLL_DICE' });
    expect(lost.winner).toBe('p2');
    expect(lost.winReason).toBe('DECK_OUT');

    // Hand limit > 11 at End of Turn
    let s2 = makeTestMatch(34, false);
    s2 = advanceThroughRoll(s2);
    s2 = applyMove(s2, 'p1', { type: 'ADVANCE_PHASE' });
    if (s2.priority.kind !== 'NONE') s2 = applyMove(s2, s2.priority.holder, { type: 'PASS_PRIORITY' }); // -> INVOCATION
    s2 = applyMove(s2, 'p1', { type: 'ADVANCE_PHASE' });
    if (s2.priority.kind !== 'NONE') s2 = applyMove(s2, s2.priority.holder, { type: 'PASS_PRIORITY' }); // -> BATTLE
    s2 = applyMove(s2, 'p1', { type: 'ADVANCE_PHASE' });
    if (s2.priority.kind !== 'NONE') s2 = applyMove(s2, s2.priority.holder, { type: 'PASS_PRIORITY' }); // -> RESPITE
    // Give p1 13 cards in hand
    const extra = s2.players.p1.deck.slice(0, 4);
    s2 = {
      ...s2,
      players: {
        ...s2.players,
        p1: {
          ...s2.players.p1,
          hand: [...s2.players.p1.hand, ...extra],
          deck: s2.players.p1.deck.slice(4)
        }
      }
    };
    s2 = applyMove(s2, 'p1', { type: 'ADVANCE_PHASE' });
    if (s2.priority.kind === 'PHASE_TRANSITION') {
      s2 = applyMove(s2, s2.priority.holder, { type: 'PASS_PRIORITY' });
    }
    expect(s2.phase).toBe('END_OF_TURN');
    expect(s2.priority.kind).toBe('DISCARD_TO_LIMIT');
    expect(s2.priority.holder).toBe('p1');

    const toDiscard = s2.players.p1.hand.slice(0, s2.players.p1.hand.length - 11);
    s2 = applyMove(s2, 'p1', { type: 'DISCARD_CARDS', cardInstanceIds: toDiscard });
    expect(s2.turnNumber).toBe(2);
    expect(s2.turnPlayer).toBe('p2');
    expect(s2.phase).toBe('DICE');
  });

  it('records valid Turn 0 openingRoll dice in MatchState and PlayerView where lowest sum goes first', () => {
    for (let seed = 1; seed <= 12; seed++) {
      const state = createMatch({
        seed,
        p1Deck: getDeckRecipe('gladiators-heart'),
        p2Deck: getDeckRecipe('mages-wisdom')
      });
      const roll = state.openingRoll;
      expect(roll).toBeDefined();
      expect(roll).not.toBeNull();
      if (!roll) continue;
      for (const die of [...roll.p1, ...roll.p2]) {
        expect(die).toBeGreaterThanOrEqual(1);
        expect(die).toBeLessThanOrEqual(6);
      }
      const p1Sum = roll.p1[0] + roll.p1[1];
      const p2Sum = roll.p2[0] + roll.p2[1];
      expect(p1Sum).not.toBe(p2Sum);
      const expectedWinner = p1Sum < p2Sum ? 'p1' : 'p2';
      expect(roll.winner).toBe(expectedWinner);
      expect(state.turnPlayer).toBe(expectedWinner);
      expect(getPlayerView(state, 'p1').openingRoll).toEqual(roll);
    }
  });

  it('supports pre-deal TURN_0 opening choice where lowest sum chooses Go First or Go Second before 8 cards are dealt (Issue #35)', () => {
    const state = createMatch({
      seed: 101,
      p1Deck: getDeckRecipe('gladiators-heart'),
      p2Deck: getDeckRecipe('mages-wisdom'),
      deferOpeningChoice: true
    });

    expect(state.phase).toBe('TURN_0');
    expect(state.turnNumber).toBe(0);
    expect(state.players.p1.hand).toHaveLength(0);
    expect(state.players.p2.hand).toHaveLength(0);
    expect(state.players.p1.deck).toHaveLength(38);
    expect(state.players.p2.deck).toHaveLength(38);

    const winner = state.openingRoll!.winner;
    const loser = winner === 'p1' ? 'p2' : 'p1';
    expect(state.turnPlayer).toBe(winner);
    expect(getLegalMoves(state, loser)).toHaveLength(0);

    const winnerMoves = getLegalMoves(state, winner);
    expect(winnerMoves).toHaveLength(2);
    expect(winnerMoves.map((m) => m.label)).toEqual(['Go First', 'Go Second']);

    // Choosing Go Second lets the loser start Turn 1 after dealing 8 cards each
    const next = applyMove(state, winner, {
      type: 'CHOOSE_FIRST_PLAYER',
      firstPlayer: loser
    });
    expect(next.phase).toBe('DICE');
    expect(next.turnNumber).toBe(1);
    expect(next.turnPlayer).toBe(loser);
    expect(next.players.p1.hand).toHaveLength(8);
    expect(next.players.p2.hand).toHaveLength(8);
    expect(next.players.p1.deck).toHaveLength(30);
    expect(next.players.p2.deck).toHaveLength(30);
  });
});
