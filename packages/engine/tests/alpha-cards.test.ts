import { describe, expect, it } from 'vitest';
import {
  applyMove,
  createMatch,
  getAllCardDefinitions,
  getAllDeckRecipes,
  getDeckRecipe,
  getEffectiveForce,
  validateDeckRecipe
} from '../src/index.js';
import type { MatchState } from '../src/types.js';

function setupInvocation(seed = 90): MatchState {
  let s = createMatch({
    seed,
    p1Deck: getDeckRecipe('gladiators-heart-alpha'),
    p2Deck: getDeckRecipe('mages-wisdom-alpha'),
    startingPlayer: 'p1',
    bluffMode: { p1: false, p2: false }
  });
  if (s.priority.kind !== 'NONE') s = applyMove(s, s.priority.holder, { type: 'PASS_PRIORITY' });
  s = applyMove(s, 'p1', { type: 'ROLL_DICE' });
  if (s.priority.kind !== 'NONE') s = applyMove(s, s.priority.holder, { type: 'PASS_PRIORITY' });
  s = applyMove(s, 'p1', { type: 'ADVANCE_PHASE' });
  if (s.priority.kind !== 'NONE') s = applyMove(s, s.priority.holder, { type: 'PASS_PRIORITY' });
  return s;
}

function resolveOpenSequence(state: MatchState): MatchState {
  let s = state;
  while (s.sequence.active) {
    s = applyMove(s, s.priority.holder, { type: 'PASS_PRIORITY' });
  }
  if (s.priority.kind !== 'NONE') {
    s = applyMove(s, s.priority.holder, { type: 'PASS_PRIORITY' });
  }
  return s;
}

describe('US4: Card Catalog Integrity & Representative Alpha Subset Effects', () => {
  it('validates all generated cards and 38-card decks from CSVs', () => {
    const cards = getAllCardDefinitions();
    const decks = getAllDeckRecipes();
    expect(cards.length).toBeGreaterThanOrEqual(60);
    expect(decks).toHaveLength(4);
    for (const deck of decks) {
      const res = validateDeckRecipe(deck);
      expect(res.valid, `${deck.id}: ${res.errors.join(', ')}`).toBe(true);
    }
  });

  it('executes Herald of Ego (+8F WHILE_ALPHA + column lock) and Herald of Peace (Ownership vs Command)', () => {
    let s = setupInvocation(91);
    const p1Ego = Object.values(s.cards).find((c) => c.ownerId === 'p1' && c.definitionCode === 'GLHEIT0022')!;
    const p1Slave = Object.values(s.cards).find((c) => c.ownerId === 'p1' && c.definitionCode === 'GLHEIT0008')!;
    const p1Lv2 = Object.values(s.cards).find((c) => c.ownerId === 'p1' && c.definitionCode === 'GLHEIT0006')!;

    s = {
      ...s,
      dice: { ...s.dice, redValue: 1, blueValue: 3, redLimitCleared: true, invocationsUsed: 0 },
      players: {
        ...s.players,
        p1: {
          ...s.players.p1,
          hand: [p1Lv2.instanceId],
          ark: [p1Slave.instanceId],
          columns: [
            { cards: [p1Ego.instanceId], lockedForInvocationsThisTurn: false },
            { cards: [], lockedForInvocationsThisTurn: false },
            { cards: [], lockedForInvocationsThisTurn: false }
          ]
        }
      }
    };

    s = applyMove(s, 'p1', {
      type: 'ACTIVATE_HERO_SKILL',
      cardInstanceId: p1Ego.instanceId,
      targets: { targetCardInstanceId: p1Slave.instanceId, columnIndex: 1 }
    });
    s = resolveOpenSequence(s);

    expect(s.players.p1.columns[1].cards).toEqual([p1Slave.instanceId]);
    expect(s.players.p1.columns[1].lockedForInvocationsThisTurn).toBe(true);
    expect(getEffectiveForce(s, p1Slave.instanceId)).toBe(16); // 8 + 8 WHILE_ALPHA

    // Locked column rejects subsequent invocation this turn
    expect(() =>
      applyMove(s, 'p1', { type: 'INVOKE_HERO', cardInstanceId: p1Lv2.instanceId, columnIndex: 1 })
    ).toThrow();

    // Herald of Peace on p2 side: steals p1 Hero from p1 Ark while preserving ownerId='p1'
    const p2Peace = Object.values(s.cards).find((c) => c.ownerId === 'p2' && c.definitionCode === 'MAWIEN0022')!;
    const p1Lion = Object.values(s.cards).find((c) => c.ownerId === 'p1' && c.definitionCode === 'GLHEIT0009')!;
    s = {
      ...s,
      turnPlayer: 'p2',
      dice: { ...s.dice, redValue: 1, blueValue: 3, redLimitCleared: true, invocationsUsed: 0 },
      players: {
        ...s.players,
        p1: { ...s.players.p1, ark: [p1Lion.instanceId] },
        p2: {
          ...s.players.p2,
          columns: [
            { cards: [p2Peace.instanceId], lockedForInvocationsThisTurn: false },
            { cards: [], lockedForInvocationsThisTurn: false },
            { cards: [], lockedForInvocationsThisTurn: false }
          ]
        }
      }
    };

    s = applyMove(s, 'p2', {
      type: 'ACTIVATE_HERO_SKILL',
      cardInstanceId: p2Peace.instanceId,
      targets: { targetCardInstanceId: p1Lion.instanceId, columnIndex: 1 }
    });
    s = resolveOpenSequence(s);

    expect(s.players.p2.columns[1].cards).toEqual([p1Lion.instanceId]);
    expect(s.cards[p1Lion.instanceId]!.commanderId).toBe('p2');
    expect(s.cards[p1Lion.instanceId]!.ownerId).toBe('p1');
    expect(s.cards[p1Lion.instanceId]!.cannotAttackThisTurn).toBe(true);
  });

  it('executes Aligners (Between Two Rivers, Trident of Alignment, Flipped Destiny) and total restriction Not a Chance', () => {
    let s = setupInvocation(92);
    const p1Rivers = Object.values(s.cards).find((c) => c.ownerId === 'p1' && c.definitionCode === 'MAWIIT0036')!;
    const p1Trident = Object.values(s.cards).find((c) => c.ownerId === 'p1' && c.definitionCode === 'MAWIEN0032')!;
    const p1Flip = Object.values(s.cards).find((c) => c.ownerId === 'p1' && c.definitionCode === 'GLHEIT0018')!;
    const p1NotAChance = Object.values(s.cards).find((c) => c.ownerId === 'p1' && c.definitionCode === 'GLHEIT0020')!;
    const p1Fodder = Object.values(s.cards).find((c) => c.ownerId === 'p1' && c.definitionCode === 'GLHEIT0008')!;
    const p2OppHero = Object.values(s.cards).find((c) => c.ownerId === 'p2' && c.definitionCode === 'MAWIEN0005')!;

    s = {
      ...s,
      dice: { ...s.dice, redValue: 6, blueValue: 2, redLimitCleared: false, invocationsUsed: 0 },
      players: {
        ...s.players,
        p1: {
          ...s.players.p1,
          hand: [p1Rivers.instanceId, p1Trident.instanceId, p1Flip.instanceId, p1NotAChance.instanceId, p1Fodder.instanceId]
        },
        p2: {
          ...s.players.p2,
          columns: [
            { cards: [p2OppHero.instanceId], lockedForInvocationsThisTurn: false },
            { cards: [], lockedForInvocationsThisTurn: false },
            { cards: [], lockedForInvocationsThisTurn: false }
          ]
        }
      }
    };

    // Flip 6 & 2 -> 1 & 5
    s = applyMove(s, 'p1', { type: 'ACTIVATE_POWER_AREA_CARD', cardInstanceId: p1Flip.instanceId, slotIndex: 0 });
    s = resolveOpenSequence(s);
    expect(s.dice.redValue).toBe(1);
    expect(s.dice.blueValue).toBe(5);

    // Between Two Rivers: Red -2 -> -1 (clamped below 1, removed from area, cannot flip)
    s = applyMove(s, 'p1', {
      type: 'ACTIVATE_POWER_AREA_CARD',
      cardInstanceId: p1Rivers.instanceId,
      slotIndex: 0,
      targets: { dieTarget: 'RED', dieDelta: -2 }
    });
    s = resolveOpenSequence(s);
    expect(s.dice.redValue).toBe(-1);
    expect(s.dice.redRemovedFromArea).toBe(true);

    // Trident of Alignment: discards p1Fodder at resolution & adds +3 to Blue -> 8 (>6)
    s = applyMove(s, 'p1', {
      type: 'ACTIVATE_POWER_AREA_CARD',
      cardInstanceId: p1Trident.instanceId,
      slotIndex: 0,
      targets: { dieTarget: 'BLUE', dieDelta: 3, discardInstanceIds: [p1Fodder.instanceId] }
    });
    s = resolveOpenSequence(s);
    expect(s.players.p1.ark).toContain(p1Fodder.instanceId);
    expect(s.dice.blueValue).toBe(8);

    // Not a Chance destroys p2OppHero and imposes total no-Invoke restriction
    s = applyMove(s, 'p1', {
      type: 'ACTIVATE_POWER_AREA_CARD',
      cardInstanceId: p1NotAChance.instanceId,
      slotIndex: 0,
      targets: { targetCardInstanceId: p2OppHero.instanceId }
    });
    s = resolveOpenSequence(s);
    expect(s.players.p2.ark).toContain(p2OppHero.instanceId);
    expect(s.players.p1.cannotInvokeRestOfTurn).toBe(true);
  });

  it('executes Gladiator Lacertus reactive invocation destruction and Harnessing Chance attack lock', () => {
    let s = createMatch({
      seed: 93,
      p1Deck: getDeckRecipe('gladiators-heart-alpha'),
      p2Deck: getDeckRecipe('gladiators-heart-alpha'),
      startingPlayer: 'p1',
      bluffMode: { p1: false, p2: false }
    });
    if (s.priority.kind !== 'NONE') s = applyMove(s, s.priority.holder, { type: 'PASS_PRIORITY' });
    s = applyMove(s, 'p1', { type: 'ROLL_DICE' });
    if (s.priority.kind !== 'NONE') s = applyMove(s, s.priority.holder, { type: 'PASS_PRIORITY' });
    s = applyMove(s, 'p1', { type: 'ADVANCE_PHASE' });
    if (s.priority.kind !== 'NONE') s = applyMove(s, s.priority.holder, { type: 'PASS_PRIORITY' });

    const p1Lv1 = Object.values(s.cards).find((c) => c.ownerId === 'p1' && c.definitionCode === 'GLHEIT0008')!;
    const p2Lacertus = Object.values(s.cards).find((c) => c.ownerId === 'p2' && c.definitionCode === 'GLHEIT0030')!;
    // Inject a mage card on p2 for Harnessing Chance test
    const p2Harness = Object.values(s.cards).find((c) => c.ownerId === 'p2' && c.definitionCode === 'MAWIEN0025')!;
    const p2Vanilla = Object.values(s.cards).find((c) => c.ownerId === 'p2' && c.definitionCode === 'GLHEIT0008')!;

    s = {
      ...s,
      dice: { ...s.dice, redValue: 1, blueValue: 3, redLimitCleared: false, invocationsUsed: 0 },
      cards: {
        ...s.cards,
        [p2Harness.instanceId]: { ...p2Harness, definitionCode: 'MAWIEN0020' }
      },
      players: {
        ...s.players,
        p1: { ...s.players.p1, hand: [p1Lv1.instanceId] },
        p2: {
          ...s.players.p2,
          hand: [p2Harness.instanceId],
          columns: [
            { cards: [p2Lacertus.instanceId], lockedForInvocationsThisTurn: false },
            { cards: [], lockedForInvocationsThisTurn: false },
            { cards: [], lockedForInvocationsThisTurn: false }
          ]
        }
      }
    };

    // p1 invokes Lv1 -> p2 gets POST_ACTION priority with pendingInvokedHeroId -> activates Lacertus
    s = applyMove(s, 'p1', { type: 'INVOKE_HERO', cardInstanceId: p1Lv1.instanceId, columnIndex: 0 });
    expect(s.priority.kind).toBe('POST_ACTION');
    expect(s.priority.holder).toBe('p2');

    s = applyMove(s, 'p2', {
      type: 'ACTIVATE_HERO_SKILL',
      cardInstanceId: p2Lacertus.instanceId,
      targets: { targetCardInstanceId: p1Lv1.instanceId }
    });
    s = resolveOpenSequence(s);

    expect(s.players.p2.ark).toContain(p2Lacertus.instanceId);
    expect(s.players.p1.ark).toContain(p1Lv1.instanceId);
    expect(s.players.p1.columns[0].cards).toHaveLength(0);

    // Harnessing Chance blocks p1 attacks when all p2 Alphas have no Skill
    s = {
      ...s,
      players: {
        ...s.players,
        p1: {
          ...s.players.p1,
          columns: [
            { cards: [p1Lv1.instanceId], lockedForInvocationsThisTurn: false },
            { cards: [], lockedForInvocationsThisTurn: false },
            { cards: [], lockedForInvocationsThisTurn: false }
          ]
        },
        p2: {
          ...s.players.p2,
          hand: [p2Harness.instanceId],
          columns: [
            { cards: [p2Vanilla.instanceId], lockedForInvocationsThisTurn: false },
            { cards: [], lockedForInvocationsThisTurn: false },
            { cards: [], lockedForInvocationsThisTurn: false }
          ]
        }
      },
      cards: {
        ...s.cards,
        [p1Lv1.instanceId]: { ...s.cards[p1Lv1.instanceId]!, wasAlphaAtBattleStart: true }
      }
    };
    s = applyMove(s, 'p1', { type: 'ADVANCE_PHASE' }); // -> BATTLE
    if (s.priority.kind !== 'NONE') s = applyMove(s, s.priority.holder, { type: 'PASS_PRIORITY' });
    // Place Harnessing Chance active for p2
    s = {
      ...s,
      powerArea: [{ stack: [p2Harness.instanceId] }, { stack: [] }],
      cards: {
        ...s.cards,
        [p2Harness.instanceId]: { ...s.cards[p2Harness.instanceId]!, commanderId: 'p2' }
      }
    };
    expect(() =>
      applyMove(s, 'p1', {
        type: 'DECLARE_ATTACK',
        attackerInstanceId: p1Lv1.instanceId,
        targetInstanceId: p2Vanilla.instanceId
      })
    ).toThrow();
  });

  it('executes Frusta (+5F + 2 attacks), Manica (once/turn cannot fall), Raptus (halve Force), and Merchant of Manching', () => {
    let s = setupInvocation(94);
    const p1Slave = Object.values(s.cards).find((c) => c.ownerId === 'p1' && c.definitionCode === 'GLHEIT0008')!; // 8F Roman
    const p1Frusta = Object.values(s.cards).find((c) => c.ownerId === 'p1' && c.definitionCode === 'GLHEIT0002')!;
    const p1Manica = Object.values(s.cards).find((c) => c.ownerId === 'p1' && c.definitionCode === 'GLHEIT0034')!;
    const p1Raptus = Object.values(s.cards).find((c) => c.ownerId === 'p1' && c.definitionCode === 'GLHEIT0029')!;
    const p2Sage = Object.values(s.cards).find((c) => c.ownerId === 'p2' && c.definitionCode === 'MAWIEN0012')!; // 57F
    const p2Manching = Object.values(s.cards).find((c) => c.ownerId === 'p2' && c.definitionCode === 'MAWIEN0029')!;

    s = {
      ...s,
      players: {
        ...s.players,
        p1: {
          ...s.players.p1,
          hand: [p1Frusta.instanceId, p1Manica.instanceId],
          columns: [
            { cards: [p1Slave.instanceId], lockedForInvocationsThisTurn: false },
            { cards: [p1Raptus.instanceId], lockedForInvocationsThisTurn: false },
            { cards: [], lockedForInvocationsThisTurn: false }
          ]
        },
        p2: {
          ...s.players.p2,
          hand: [p2Manching.instanceId],
          columns: [
            { cards: [p2Sage.instanceId], lockedForInvocationsThisTurn: false },
            { cards: [], lockedForInvocationsThisTurn: false },
            { cards: [], lockedForInvocationsThisTurn: false }
          ]
        }
      }
    };

    // Frusta on p1Slave -> 13F
    s = applyMove(s, 'p1', {
      type: 'ACTIVATE_POWER_AREA_CARD',
      cardInstanceId: p1Frusta.instanceId,
      slotIndex: 0,
      targets: { targetCardInstanceId: p1Slave.instanceId }
    });
    s = resolveOpenSequence(s);
    expect(getEffectiveForce(s, p1Slave.instanceId)).toBe(13);

    // Manica on Slot 0 replaces Frusta (Rulebook 13.5: max 1 active Permanent per player)
    s = applyMove(s, 'p1', {
      type: 'ACTIVATE_POWER_AREA_CARD',
      cardInstanceId: p1Manica.instanceId,
      slotIndex: 0,
      targets: { targetCardInstanceId: p1Slave.instanceId }
    });
    s = resolveOpenSequence(s);
    expect(s.players.p1.ark).toContain(p1Frusta.instanceId);
    expect(s.cards[p1Slave.instanceId]!.cannotFallInBattleRemaining).toBe(1);

    // Raptus halves p2Sage (57 -> 28)
    s = applyMove(s, 'p1', {
      type: 'ACTIVATE_HERO_SKILL',
      cardInstanceId: p1Raptus.instanceId,
      targets: { targetCardInstanceId: p2Sage.instanceId }
    });
    s = resolveOpenSequence(s);
    expect(getEffectiveForce(s, p2Sage.instanceId)).toBe(28);

    // Battle: p1Slave attacks p2Sage (8 vs 28). Saved by Manica once!
    s = applyMove(s, 'p1', { type: 'ADVANCE_PHASE' }); // -> BATTLE
    if (s.priority.kind !== 'NONE') s = applyMove(s, s.priority.holder, { type: 'PASS_PRIORITY' });
    s = applyMove(s, 'p1', {
      type: 'DECLARE_ATTACK',
      attackerInstanceId: p1Slave.instanceId,
      targetInstanceId: p2Sage.instanceId
    });
    if (s.priority.kind !== 'NONE') s = applyMove(s, s.priority.holder, { type: 'PASS_PRIORITY' });
    expect(s.players.p1.columns[0].cards).toEqual([p1Slave.instanceId]);
    expect(s.cards[p1Slave.instanceId]!.cannotFallInBattleRemaining).toBe(0);

    // Activate Merchant of Manching in Respite: p2 draws 2, p1 draws 1
    s = applyMove(s, 'p1', { type: 'ADVANCE_PHASE' }); // -> RESPITE
    if (s.priority.kind !== 'NONE') s = applyMove(s, s.priority.holder, { type: 'PASS_PRIORITY' });
    const p1HandBefore = s.players.p1.hand.length;
    const p2HandBefore = s.players.p2.hand.length;
    s = applyMove(s, 'p1', { type: 'ADVANCE_PHASE' }); // p2 gets PHASE_TRANSITION priority
    expect(s.priority.kind).toBe('PHASE_TRANSITION');
    s = applyMove(s, 'p2', {
      type: 'ACTIVATE_POWER_AREA_CARD',
      cardInstanceId: p2Manching.instanceId,
      slotIndex: 1
    });
    s = resolveOpenSequence(s);
    expect(s.players.p2.hand.length).toBe(p2HandBefore - 1 + 2);
    expect(s.players.p1.hand.length).toBe(p1HandBefore + 1);
  });
});
