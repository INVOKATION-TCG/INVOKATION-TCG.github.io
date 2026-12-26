import { describe, expect, it } from 'vitest';
import {
  applyMove,
  chooseAIMove,
  createMatch,
  getCardDefinition,
  getDeckRecipe,
  getPlayerView
} from '../src/index.js';
import type { CardInstance, MatchState, PlayerId } from '../src/types.js';

function spawnCard(
  state: MatchState,
  code: string,
  ownerId: PlayerId,
  zone: 'HAND' | 'ARK' | 'COL0' | 'COL1' | 'COL2'
): [MatchState, string] {
  const id = `ai2_${state.nextIdSeq}`;
  const inst: CardInstance = {
    instanceId: id,
    definitionCode: code,
    ownerId,
    commanderId: ownerId,
    attackedCountThisTurn: 0,
    wasAlphaAtBattleStart: true,
    cannotAttackThisTurn: false,
    cannotFallInBattleRemaining: 0,
    skillUsedThisTurn: false,
    skillsNegatedUntilTurnEnd: false,
    forceModifiers: [],
    attachedPowerUpIds: []
  };
  const cards = { ...state.cards, [id]: inst };
  const p = state.players[ownerId];
  let nextP = p;
  if (zone === 'HAND') {
    nextP = { ...p, hand: [...p.hand, id] };
  } else if (zone === 'ARK') {
    nextP = { ...p, ark: [...p.ark, id] };
  } else {
    const colIdx = zone === 'COL0' ? 0 : zone === 'COL1' ? 1 : 2;
    const cols = [...p.columns] as typeof p.columns;
    cols[colIdx] = { ...cols[colIdx], cards: [...cols[colIdx].cards, id] };
    nextP = { ...p, columns: cols };
  }
  return [
    {
      ...state,
      nextIdSeq: state.nextIdSeq + 1,
      cards,
      players: { ...state.players, [ownerId]: nextP }
    },
    id
  ];
}

describe('AI 2.0 Planner: Ladder Awareness, Map Recovery, Blue-Die Combos & Threats', () => {
  it('recovers a Lv8 Hero from Ark via HERALD Map path to win immediately by LV8_COLUMN', () => {
    let s = createMatch({
      seed: 501,
      p1Deck: getDeckRecipe('gladiators-heart'),
      p2Deck: getDeckRecipe('mages-wisdom'),
      startingPlayer: 'p1',
      bluffMode: { p1: false, p2: false }
    });
    const lvCodes = [
      'GLHEIT0008', // Lv1
      'GLHEIT0006', // Lv2
      'GLHEIT0005', // Lv3
      'GLHEIT0022', // Lv4
      'GLHEIT0027', // Lv5
      'GLHEIT0001', // Lv6
      'GLHEIT0026' // Lv7
    ];
    s = {
      ...s,
      turnNumber: 6,
      phase: 'INVOCATION',
      priority: { kind: 'NONE', holder: 'p1', pendingAttack: null, pendingFallIds: [], pendingInvokedHeroId: null },
      dice: { ...s.dice, rolledThisTurn: true, redValue: 1, blueValue: 2, redLimitCleared: false, invocationsUsed: 0 },
      players: {
        ...s.players,
        p1: {
          ...s.players.p1,
          hand: [],
          ark: [],
          columns: [
            { cards: [], lockedForInvocationsThisTurn: false },
            { cards: [], lockedForInvocationsThisTurn: false },
            { cards: [], lockedForInvocationsThisTurn: false }
          ],
          mapUsedPaths: { WARRIOR: true, MERCHANT: true, HERALD: false, MAGE: true },
          mapPathsUsedThisTurn: 0
        }
      }
    };
    for (const code of lvCodes) {
      [s] = spawnCard(s, code, 'p1', 'COL0');
    }
    let lv8Id: string;
    [s, lv8Id] = spawnCard(s, 'GLHEIT0024', 'p1', 'ARK'); // Lv8 Magnus Ippolito in Ark

    const firstMove = chooseAIMove(getPlayerView(s, 'p1'));
    expect(firstMove.type).toBe('ACTIVATE_MAP_PATH');
    if (firstMove.type === 'ACTIVATE_MAP_PATH') {
      expect(firstMove.pathId).toBe('HERALD');
      expect(firstMove.targetInstanceId).toBe(lv8Id);
    }
    s = applyMove(s, 'p1', firstMove);
    while (s.winner === null && s.priority.kind !== 'NONE' && s.priority.holder !== 'p1') {
      s = applyMove(s, s.priority.holder, { type: 'PASS_PRIORITY' });
    }

    const secondMove = chooseAIMove(getPlayerView(s, 'p1'));
    expect(secondMove.type).toBe('INVOKE_HERO');
    s = applyMove(s, 'p1', secondMove);
    expect(s.winner).toBe('p1');
    expect(s.winReason).toBe('LV8_COLUMN');
  });

  it('uses a Blue-die boosting Aligner to unlock a 2-step Lv7 -> Lv8 lethal turn', () => {
    let s = createMatch({
      seed: 502,
      p1Deck: getDeckRecipe('mages-wisdom'),
      p2Deck: getDeckRecipe('gladiators-heart'),
      startingPlayer: 'p1',
      bluffMode: { p1: false, p2: false }
    });
    const lvCodes = [
      'MAWIEN0005', // Lv1
      'MAWIEN0007', // Lv2
      'MAWIEN0009', // Lv3
      'MAWIEN0011', // Lv4
      'MAWIEN0022', // Lv5
      'MAWIEN0012' // Lv6
    ];
    s = {
      ...s,
      turnNumber: 6,
      phase: 'INVOCATION',
      priority: { kind: 'NONE', holder: 'p1', pendingAttack: null, pendingFallIds: [], pendingInvokedHeroId: null },
      dice: { ...s.dice, rolledThisTurn: true, redValue: 1, blueValue: 1, redLimitCleared: false, invocationsUsed: 0 },
      players: {
        ...s.players,
        p1: {
          ...s.players.p1,
          hand: [],
          ark: [],
          columns: [
            { cards: [], lockedForInvocationsThisTurn: false },
            { cards: [], lockedForInvocationsThisTurn: false },
            { cards: [], lockedForInvocationsThisTurn: false }
          ],
          mapUsedPaths: { WARRIOR: true, MERCHANT: true, HERALD: true, MAGE: true },
          mapPathsUsedThisTurn: 0
        }
      }
    };
    for (const code of lvCodes) {
      [s] = spawnCard(s, code, 'p1', 'COL0');
    }
    [s] = spawnCard(s, 'MAWIEN0023', 'p1', 'HAND'); // Lv7
    [s] = spawnCard(s, 'MAWIEN0013', 'p1', 'HAND'); // Lv8
    let riversId: string;
    [s, riversId] = spawnCard(s, 'MAWIIT0036', 'p1', 'HAND'); // Between Two Rivers (Blue +2)

    // AI may either play Between Two Rivers (Blue +2) FIRST -> Lv7 -> Lv8,
    // OR invoke Lv7 FIRST -> Between Two Rivers (Blue +2) -> Lv8. Either wins by LV8_COLUMN this turn!
    let usedBlueAligner = false;
    let steps = 0;
    while (s.winner === null && steps < 12) {
      const actor = s.priority.kind === 'NONE' ? s.turnPlayer : s.priority.holder;
      const mv =
        actor === 'p1'
          ? chooseAIMove(getPlayerView(s, 'p1'))
          : { type: 'PASS_PRIORITY' as const };
      if (
        actor === 'p1' &&
        mv.type === 'ACTIVATE_POWER_AREA_CARD' &&
        mv.cardInstanceId === riversId &&
        mv.targets?.dieTarget === 'BLUE' &&
        mv.targets?.dieDelta === 2
      ) {
        usedBlueAligner = true;
      }
      s = applyMove(s, actor, mv);
      steps++;
    }
    expect(usedBlueAligner).toBe(true);
    expect(s.winner).toBe('p1');
    expect(s.winReason).toBe('LV8_COLUMN');
  });

  it('attacks the opponent highest-level column threat in BATTLE phase', () => {
    let s = createMatch({
      seed: 503,
      p1Deck: getDeckRecipe('gladiators-heart'),
      p2Deck: getDeckRecipe('mages-wisdom'),
      startingPlayer: 'p1',
      bluffMode: { p1: false, p2: false }
    });
    s = {
      ...s,
      turnNumber: 5,
      phase: 'BATTLE',
      priority: { kind: 'NONE', holder: 'p1', pendingAttack: null, pendingFallIds: [], pendingInvokedHeroId: null },
      players: {
        ...s.players,
        p1: {
          ...s.players.p1,
          hand: [],
          columns: [
            { cards: [], lockedForInvocationsThisTurn: false },
            { cards: [], lockedForInvocationsThisTurn: false },
            { cards: [], lockedForInvocationsThisTurn: false }
          ]
        },
        p2: {
          ...s.players.p2,
          hand: [],
          columns: [
            { cards: [], lockedForInvocationsThisTurn: false },
            { cards: [], lockedForInvocationsThisTurn: false },
            { cards: [], lockedForInvocationsThisTurn: false }
          ]
        }
      }
    };
    let attackerId: string;
    let weakTargetId: string;
    let strongTargetId: string;
    [s, attackerId] = spawnCard(s, 'GLHEIT0026', 'p1', 'COL0'); // 64F Lv7
    [s, weakTargetId] = spawnCard(s, 'MAWIEN0005', 'p2', 'COL0'); // 6F Lv1
    for (const c of ['MAWIEN0005', 'MAWIEN0007', 'MAWIEN0009', 'MAWIEN0011', 'MAWIEN0022', 'MAWIEN0012']) {
      [s, strongTargetId] = spawnCard(s, c, 'p2', 'COL1'); // Top is 57F Lv6
    }

    const move = chooseAIMove(getPlayerView(s, 'p1'));
    expect(move.type).toBe('DECLARE_ATTACK');
    if (move.type === 'DECLARE_ATTACK') {
      expect(move.attackerInstanceId).toBe(attackerId);
      expect(move.targetInstanceId).toBe(strongTargetId!);
      expect(move.targetInstanceId).not.toBe(weakTargetId);
    }
  });

  it('preserves sole Lv6 and Lv8 ladder finishers during DISCARD_TO_LIMIT when climbing a Lv5 column', () => {
    let s = createMatch({
      seed: 504,
      p1Deck: getDeckRecipe('mages-wisdom'),
      p2Deck: getDeckRecipe('gladiators-heart'),
      startingPlayer: 'p1',
      bluffMode: { p1: false, p2: false }
    });
    s = {
      ...s,
      turnNumber: 5,
      phase: 'END_OF_TURN',
      priority: { kind: 'DISCARD_TO_LIMIT', holder: 'p1', pendingAttack: null, pendingFallIds: [], pendingInvokedHeroId: null },
      players: {
        ...s.players,
        p1: {
          ...s.players.p1,
          deck: [],
          hand: [],
          columns: [
            { cards: [], lockedForInvocationsThisTurn: false },
            { cards: [], lockedForInvocationsThisTurn: false },
            { cards: [], lockedForInvocationsThisTurn: false }
          ]
        }
      }
    };
    for (const c of ['MAWIEN0005', 'MAWIEN0007', 'MAWIEN0009', 'MAWIEN0011', 'MAWIEN0022']) {
      [s] = spawnCard(s, c, 'p1', 'COL0'); // Lv5 column
    }
    let lv6Id: string;
    let lv8Id: string;
    [s, lv6Id] = spawnCard(s, 'MAWIEN0012', 'p1', 'HAND');
    [s, lv8Id] = spawnCard(s, 'MAWIEN0013', 'p1', 'HAND');
    // Fill 10 more cards (total 12 -> must discard 1) with duplicate Lv1s and filler
    for (let i = 0; i < 4; i++) {
      [s] = spawnCard(s, 'MAWIEN0005', 'p1', 'HAND');
    }
    for (let i = 0; i < 6; i++) {
      [s] = spawnCard(s, 'MAWIEN0007', 'p1', 'HAND');
    }

    const move = chooseAIMove(getPlayerView(s, 'p1'));
    expect(move.type).toBe('DISCARD_CARDS');
    if (move.type === 'DISCARD_CARDS') {
      expect(move.cardInstanceIds).toHaveLength(1);
      expect(move.cardInstanceIds).not.toContain(lv6Id);
      expect(move.cardInstanceIds).not.toContain(lv8Id);
      expect(getCardDefinition(s.cards[move.cardInstanceIds[0]!]!.definitionCode).level).toBeLessThan(6);
    }
  });

  it('AI 2.1 never sacrifices its sole live Lv7 Ursarius for Hand Skill in Invocation phase', () => {
    let s = createMatch({
      seed: 505,
      p1Deck: getDeckRecipe('gladiators-heart'),
      p2Deck: getDeckRecipe('mages-wisdom'),
      startingPlayer: 'p1',
      bluffMode: { p1: false, p2: false }
    });
    s = {
      ...s,
      turnNumber: 4,
      phase: 'INVOCATION',
      priority: { kind: 'NONE', holder: 'p1', pendingAttack: null, pendingFallIds: [], pendingInvokedHeroId: null },
      dice: { ...s.dice, rolledThisTurn: true, redValue: 4, blueValue: 2, redLimitCleared: false, invocationsUsed: 0 },
      players: {
        ...s.players,
        p1: {
          ...s.players.p1,
          deck: [],
          hand: [],
          ark: [],
          columns: [
            { cards: [], lockedForInvocationsThisTurn: false },
            { cards: [], lockedForInvocationsThisTurn: false },
            { cards: [], lockedForInvocationsThisTurn: false }
          ],
          mapUsedPaths: { WARRIOR: true, MERCHANT: true, HERALD: true, MAGE: true }
        }
      }
    };
    for (const c of ['GLHEIT0008', 'GLHEIT0006', 'GLHEIT0005', 'GLHEIT0022', 'GLHEIT0027']) {
      [s] = spawnCard(s, c, 'p1', 'COL0'); // Lv5 column
    }
    let ursariusId: string;
    [s, ursariusId] = spawnCard(s, 'GLHEIT0026', 'p1', 'HAND'); // Sole live Lv7!

    const move = chooseAIMove(getPlayerView(s, 'p1'));
    expect(
      move.type === 'ACTIVATE_HERO_SKILL' && move.cardInstanceId === ursariusId
    ).toBe(false);
  });
});
