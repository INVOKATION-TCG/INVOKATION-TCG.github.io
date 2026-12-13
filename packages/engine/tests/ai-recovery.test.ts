import { describe, expect, it } from 'vitest';
import {
  applyMove,
  chooseAIMove,
  createMatch,
  getCardDefinition,
  getDeckRecipe,
  getLegalMovesForView,
  getPlayerView
} from '../src/index.js';
import type { MatchState } from '../src/types.js';

describe('US6: AI Post-Wipe Recovery, Red-Die Directionality & Smart Discard', () => {
  it('never picks Red-increasing Flipped Destiny or Red+2 when Red=2, and picks strict Red reduction when Red>=4', () => {
    let s = createMatch({
      seed: 310,
      p1Deck: getDeckRecipe('gladiators-heart'),
      p2Deck: getDeckRecipe('mages-wisdom'),
      startingPlayer: 'p2',
      bluffMode: { p1: false, p2: true }
    });
    const flip = Object.values(s.cards).find((c) => c.ownerId === 'p2' && c.definitionCode === 'GLHEIT0018')
      ?? Object.values(s.cards).find((c) => c.ownerId === 'p2')!;
    const lv1Mage = Object.values(s.cards).find((c) => c.ownerId === 'p2' && c.definitionCode === 'MAWIEN0005')!;
    const flipCard = Object.values(s.cards).find((c) => c.definitionCode === 'GLHEIT0018')!;
    const rivers = Object.values(s.cards).find((c) => c.ownerId === 'p2' && c.definitionCode === 'MAWIIT0036')!;

    // Scenario A: p2 rolled Red=2, has Between Two Rivers & Flipped Destiny (as owner p2), NO Lv1 in hand, empty cols
    s = {
      ...s,
      phase: 'INVOCATION',
      priority: { kind: 'NONE', holder: 'p2', pendingAttack: null, pendingFallIds: [], pendingInvokedHeroId: null },
      dice: { ...s.dice, rolledThisTurn: true, redValue: 2, blueValue: 3, redLimitCleared: false, invocationsUsed: 0 },
      cards: {
        ...s.cards,
        [flipCard.instanceId]: { ...flipCard, ownerId: 'p2', commanderId: 'p2' }
      },
      players: {
        ...s.players,
        p2: {
          ...s.players.p2,
          hand: [flipCard.instanceId, rivers.instanceId],
          columns: [
            { cards: [], lockedForInvocationsThisTurn: false },
            { cards: [], lockedForInvocationsThisTurn: false },
            { cards: [], lockedForInvocationsThisTurn: false }
          ]
        }
      }
    };

    const moveA = chooseAIMove(getPlayerView(s, 'p2'));
    // Must NEVER choose GLHEIT0018 (would flip Red 2 -> 5!) or Between Two Rivers Red +2!
    if (moveA.type === 'ACTIVATE_POWER_AREA_CARD') {
      expect(s.cards[moveA.cardInstanceId]!.definitionCode).not.toBe('GLHEIT0018');
      if (moveA.targets?.dieTarget === 'RED') {
        expect(moveA.targets.dieDelta).toBeLessThan(0);
      }
    }

    // Scenario B: p2 rolled Red=5, has Between Two Rivers + Unicorn's Gift -> must lower Red to 1!
    const unicorn = Object.values(s.cards).find((c) => c.ownerId === 'p2' && c.definitionCode === 'MAWIEN0031')!;
    const sb: MatchState = {
      ...s,
      dice: { ...s.dice, redValue: 5, blueValue: 2 },
      players: {
        ...s.players,
        p2: {
          ...s.players.p2,
          hand: [rivers.instanceId, unicorn.instanceId, lv1Mage.instanceId]
        }
      }
    };
    const moveB = chooseAIMove(getPlayerView(sb, 'p2'));
    expect(moveB.type).toBe('ACTIVATE_POWER_AREA_CARD');
    if (moveB.type === 'ACTIVATE_POWER_AREA_CARD') {
      expect(['MAWIEN0031', 'MAWIIT0036']).toContain(sb.cards[moveB.cardInstanceId]!.definitionCode);
      if (sb.cards[moveB.cardInstanceId]!.definitionCode === 'MAWIIT0036') {
        expect(moveB.targets?.dieTarget).toBe('RED');
        expect(moveB.targets?.dieDelta).toBe(-2);
      }
    }
    expect(flip).toBeDefined();
  });

  it('preserves Lv1 starter Heroes and Red-lowering Aligners during End-of-Turn DISCARD_TO_LIMIT', () => {
    let s = createMatch({
      seed: 311,
      p1Deck: getDeckRecipe('gladiators-heart'),
      p2Deck: getDeckRecipe('mages-wisdom'),
      startingPlayer: 'p2',
      bluffMode: { p1: false, p2: true }
    });
    const p2Cards = Object.values(s.cards).filter((c) => c.ownerId === 'p2');
    const lv1 = p2Cards.find((c) => getCardDefinition(c.definitionCode).level === 1)!;
    const unicorn = p2Cards.find((c) => c.definitionCode === 'MAWIEN0031')!;
    const highBrick = p2Cards.filter((c) => (getCardDefinition(c.definitionCode).level ?? 0) >= 6);
    const filler = p2Cards.filter(
      (c) => c.instanceId !== lv1.instanceId && c.instanceId !== unicorn.instanceId
    );
    const thirteenCards = [
      highBrick[0]!.instanceId,
      highBrick[1]!.instanceId,
      lv1.instanceId,
      unicorn.instanceId,
      ...filler
        .filter((c) => c.instanceId !== highBrick[0]!.instanceId && c.instanceId !== highBrick[1]!.instanceId)
        .slice(0, 9)
        .map((c) => c.instanceId)
    ];
    expect(thirteenCards).toHaveLength(13);

    s = {
      ...s,
      phase: 'END_OF_TURN',
      priority: { kind: 'DISCARD_TO_LIMIT', holder: 'p2', pendingAttack: null, pendingFallIds: [], pendingInvokedHeroId: null },
      players: {
        ...s.players,
        p2: {
          ...s.players.p2,
          hand: thirteenCards,
          columns: [
            { cards: [], lockedForInvocationsThisTurn: false },
            { cards: [], lockedForInvocationsThisTurn: false },
            { cards: [], lockedForInvocationsThisTurn: false }
          ]
        }
      }
    };

    const move = chooseAIMove(getPlayerView(s, 'p2'));
    expect(move.type).toBe('DISCARD_CARDS');
    if (move.type === 'DISCARD_CARDS') {
      expect(move.cardInstanceIds).toHaveLength(2);
      expect(move.cardInstanceIds).not.toContain(lv1.instanceId);
      expect(move.cardInstanceIds).not.toContain(unicorn.instanceId);
    }
  });

  it('recovers from empty Columns using Apprentice Mage Skill, Merchant of Corinth, or Warrior Map', () => {
    let s = createMatch({
      seed: 312,
      p1Deck: getDeckRecipe('gladiators-heart'),
      p2Deck: getDeckRecipe('mages-wisdom'),
      startingPlayer: 'p2',
      bluffMode: { p1: false, p2: true }
    });
    const corinth = Object.values(s.cards).find((c) => c.ownerId === 'p2' && c.definitionCode === 'MAWIEN0025')!;
    const lv8 = Object.values(s.cards).find((c) => c.ownerId === 'p2' && c.definitionCode === 'MAWIEN0013')!;
    s = {
      ...s,
      phase: 'INVOCATION',
      priority: { kind: 'NONE', holder: 'p2', pendingAttack: null, pendingFallIds: [], pendingInvokedHeroId: null },
      dice: { ...s.dice, rolledThisTurn: true, redValue: 1, blueValue: 3, redLimitCleared: false, invocationsUsed: 0 },
      players: {
        ...s.players,
        p2: {
          ...s.players.p2,
          hand: [corinth.instanceId, lv8.instanceId],
          columns: [
            { cards: [], lockedForInvocationsThisTurn: false },
            { cards: [], lockedForInvocationsThisTurn: false },
            { cards: [], lockedForInvocationsThisTurn: false }
          ]
        }
      }
    };

    const moveWithCorinth = chooseAIMove(getPlayerView(s, 'p2'));
    expect(moveWithCorinth.type).toBe('ACTIVATE_POWER_AREA_CARD');

    // Without Corinth, falls back cleanly to smart WARRIOR Map targeting a Lv1 Hero
    const sNoCorinth: MatchState = {
      ...s,
      players: { ...s.players, p2: { ...s.players.p2, hand: [lv8.instanceId] } }
    };
    const mapMove = chooseAIMove(getPlayerView(sNoCorinth, 'p2'));
    expect(mapMove.type).toBe('ACTIVATE_MAP_PATH');
    if (mapMove.type === 'ACTIVATE_MAP_PATH') {
      expect(mapMove.pathId).toBe('WARRIOR');
      expect(getCardDefinition(sNoCorinth.cards[mapMove.targetInstanceId!]!.definitionCode).level).toBe(1);
    }
  });

  it('proactively activates Apprentice Mage Hand Skill on Turn 1 even when holding invokable Heroes', () => {
    let s = createMatch({
      seed: 313,
      p1Deck: getDeckRecipe('gladiators-heart'),
      p2Deck: getDeckRecipe('mages-wisdom'),
      startingPlayer: 'p2',
      bluffMode: { p1: false, p2: true }
    });
    const apprentice = Object.values(s.cards).find((c) => c.ownerId === 'p2' && c.definitionCode === 'MAWIEN0001')!;
    const lv1 = Object.values(s.cards).find((c) => c.ownerId === 'p2' && c.definitionCode === 'MAWIEN0005')!;
    s = {
      ...s,
      turnNumber: 1,
      phase: 'INVOCATION',
      priority: { kind: 'NONE', holder: 'p2', pendingAttack: null, pendingFallIds: [], pendingInvokedHeroId: null },
      dice: { ...s.dice, rolledThisTurn: true, redValue: 2, blueValue: 2, redLimitCleared: false, invocationsUsed: 0 },
      players: {
        ...s.players,
        p2: {
          ...s.players.p2,
          hand: [apprentice.instanceId, lv1.instanceId],
          columns: [
            { cards: [], lockedForInvocationsThisTurn: false },
            { cards: [], lockedForInvocationsThisTurn: false },
            { cards: [], lockedForInvocationsThisTurn: false }
          ]
        }
      }
    };

    const moveRed = chooseAIMove(getPlayerView(s, 'p2'));
    expect(moveRed.type).toBe('ACTIVATE_HERO_SKILL');
    if (moveRed.type === 'ACTIVATE_HERO_SKILL') {
      expect(moveRed.cardInstanceId).toBe(apprentice.instanceId);
      expect(moveRed.targets?.dieTarget).toBe('RED');
      expect(moveRed.targets?.dieDelta).toBe(-1);
    }

    // When Red is already 1, chooses Blue +1
    const sRed1: MatchState = {
      ...s,
      dice: { ...s.dice, redValue: 1, blueValue: 2 }
    };
    const moveBlue = chooseAIMove(getPlayerView(sRed1, 'p2'));
    expect(moveBlue.type).toBe('ACTIVATE_HERO_SKILL');
    if (moveBlue.type === 'ACTIVATE_HERO_SKILL') {
      expect(moveBlue.cardInstanceId).toBe(apprentice.instanceId);
      expect(moveBlue.targets?.dieTarget).toBe('BLUE');
      expect(moveBlue.targets?.dieDelta).toBe(1);
    }
  });

  it('does not stall in Battle Phase when opponent controls Harnessing Chance with skill-less Alpha Heroes (#42)', () => {
    let s = createMatch({
      seed: 314,
      p1Deck: getDeckRecipe('mages-wisdom'),
      p2Deck: getDeckRecipe('gladiators-heart'),
      startingPlayer: 'p2',
      bluffMode: { p1: false, p2: true }
    });
    const harnessing = Object.values(s.cards).find((c) => c.ownerId === 'p1' && c.definitionCode === 'MAWIEN0020')!;
    const p1Skillless = Object.values(s.cards).find(
      (c) => c.ownerId === 'p1' && getCardDefinition(c.definitionCode).category === 'HERO' && !getCardDefinition(c.definitionCode).hasSkill
    )!;
    const p2Attacker = Object.values(s.cards).find(
      (c) => c.ownerId === 'p2' && getCardDefinition(c.definitionCode).category === 'HERO'
    )!;

    s = {
      ...s,
      turnNumber: 2,
      phase: 'BATTLE',
      priority: { kind: 'NONE', holder: 'p2', pendingAttack: null, pendingFallIds: [], pendingInvokedHeroId: null },
      powerArea: [
        { stack: [harnessing.instanceId] },
        { stack: [] }
      ],
      cards: {
        ...s.cards,
        [harnessing.instanceId]: { ...harnessing, ownerId: 'p1', commanderId: 'p1' },
        [p1Skillless.instanceId]: { ...p1Skillless, ownerId: 'p1', commanderId: 'p1' },
        [p2Attacker.instanceId]: {
          ...p2Attacker,
          ownerId: 'p2',
          commanderId: 'p2',
          wasAlphaAtBattleStart: true,
          attackedCountThisTurn: 0
        }
      },
      players: {
        ...s.players,
        p1: {
          ...s.players.p1,
          columns: [
            { cards: [p1Skillless.instanceId], lockedForInvocationsThisTurn: false },
            { cards: [], lockedForInvocationsThisTurn: false },
            { cards: [], lockedForInvocationsThisTurn: false }
          ]
        },
        p2: {
          ...s.players.p2,
          columns: [
            { cards: [p2Attacker.instanceId], lockedForInvocationsThisTurn: false },
            { cards: [], lockedForInvocationsThisTurn: false },
            { cards: [], lockedForInvocationsThisTurn: false }
          ]
        }
      }
    };

    const view = getPlayerView(s, 'p2');
    const legalMoves = getLegalMovesForView(view);
    expect(legalMoves.some((m) => m.move.type === 'DECLARE_ATTACK')).toBe(false);

    const chosen = chooseAIMove(view);
    expect(chosen.type).not.toBe('DECLARE_ATTACK');
    const nextState = applyMove(s, 'p2', chosen);
    expect(nextState).toBeDefined();
  });
});
