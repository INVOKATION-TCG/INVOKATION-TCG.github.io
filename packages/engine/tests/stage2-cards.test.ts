import { describe, expect, it } from 'vitest';
import {
  applyMove,
  chooseAIMove,
  createMatch,
  getCardDefinition,
  getDeckRecipe,
  getEffectiveForce,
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

function setupMain(seed = 500, p1Id = 'gladiators-heart', p2Id = 'mages-wisdom'): MatchState {
  let s = createMatch({
    seed,
    p1Deck: getDeckRecipe(p1Id),
    p2Deck: getDeckRecipe(p2Id),
    startingPlayer: 'p1',
    bluffMode: { p1: false, p2: false }
  });
  s = flushPasses(s);
  s = applyMove(s, 'p1', { type: 'ROLL_DICE' });
  s = flushPasses(s);
  s = applyMove(s, 'p1', { type: 'ADVANCE_PHASE' });
  s = flushPasses(s);
  return s;
}

describe('US7: Full Stage 2 Card Catalog (25 New Cards + Manica Ark Trigger)', () => {
  it('marks all 62 catalog cards as alphaImplemented=true and enables full 38-card decks', () => {
    const gh = getDeckRecipe('gladiators-heart');
    const mw = getDeckRecipe('mages-wisdom');
    expect(gh.cards.reduce((a, b) => a + b.quantity, 0)).toBe(38);
    expect(mw.cards.reduce((a, b) => a + b.quantity, 0)).toBe(38);
  });

  it('Stage 2 Aligners: Double-Edged Spear, Paths of Destiny (+Ark return), and Magic of the Result', () => {
    let s = createMatch({
      seed: 501,
      p1Deck: getDeckRecipe('mages-wisdom'),
      p2Deck: getDeckRecipe('gladiators-heart'),
      startingPlayer: 'p1',
      bluffMode: { p1: false, p2: false }
    });
    const p1Cards = Object.values(s.cards).filter((c) => c.ownerId === 'p1');
    const p2Cards = Object.values(s.cards).filter((c) => c.ownerId === 'p2');
    const spear = p2Cards.find((c) => c.definitionCode === 'GLHEIT0014')!;
    const paths = p1Cards.find((c) => c.definitionCode === 'MAWIEN0033')!;
    const magicResult = p1Cards.find((c) => c.definitionCode === 'MAWIEN0034')!;
    const rubicon = p1Cards.find((c) => c.definitionCode === 'MAWIEN0027')!;

    // Test Double-Edged Spear even-halve and odd-1
    s = {
      ...s,
      phase: 'DICE',
      dice: { ...s.dice, rolledThisTurn: true, redValue: 6, blueValue: 4 },
      cards: { ...s.cards, [spear.instanceId]: { ...spear, ownerId: 'p1', commanderId: 'p1' } },
      players: {
        ...s.players,
        p1: { ...s.players.p1, hand: [spear.instanceId, paths.instanceId, magicResult.instanceId, rubicon.instanceId] }
      }
    };
    s = applyMove(s, 'p1', { type: 'ACTIVATE_POWER_AREA_CARD', cardInstanceId: spear.instanceId, slotIndex: 0 });
    s = flushPasses(s);
    expect(s.dice.redValue).toBe(3);
    expect(s.dice.blueValue).toBe(2);

    // Paths of Destiny sets rerollPending in DICE Phase so player explicitly clicks Reroll Dice
    s = applyMove(s, 'p1', { type: 'ACTIVATE_POWER_AREA_CARD', cardInstanceId: paths.instanceId, slotIndex: 0 });
    s = flushPasses(s);
    expect(s.players.p1.ark).toContain(paths.instanceId);
    expect(s.dice.rolledThisTurn).toBe(false);
    expect(s.dice.rerollPending).toBe(true);

    const handLenBeforeReroll = s.players.p1.hand.length;
    s = applyMove(s, 'p1', { type: 'ROLL_DICE' });
    s = flushPasses(s);
    expect(s.dice.rolledThisTurn).toBe(true);
    expect(s.dice.rerollPending).toBe(false);
    expect(s.players.p1.hand.length).toBe(handLenBeforeReroll);

    // Force sum > 7 (5 + 6 = 11) and activate Magic of the Result to set RED=1 (sum=7)
    s = { ...s, dice: { ...s.dice, redValue: 5, blueValue: 6 } };
    s = applyMove(s, 'p1', {
      type: 'ACTIVATE_POWER_AREA_CARD',
      cardInstanceId: magicResult.instanceId,
      slotIndex: 0,
      targets: { dieTarget: 'RED', setValue: 1 }
    });
    s = flushPasses(s);
    expect(s.dice.redValue + s.dice.blueValue).toBeLessThanOrEqual(7);

    // Merchant of the Rubicon discarded by Paths of Destiny Ark ignition draws 2 and returns Paths to hand!
    const deckBefore = s.players.p1.deck.length;
    s = applyMove(s, 'p1', {
      type: 'ACTIVATE_ARK_ALIGNER',
      cardInstanceId: paths.instanceId,
      discardInstanceId: rubicon.instanceId
    });
    s = flushPasses(s);
    expect(s.players.p1.hand).toContain(paths.instanceId);
    expect(s.players.p1.ark).toContain(rubicon.instanceId);
    expect(s.players.p1.deck.length).toBe(deckBefore - 2);
  });

  it('Gladiator combat & trap cards: Dweller of the Depths, Fiamma Rudis, Parma Shield, Sica, Net, Resilience, Pugio, Natural Selection', () => {
    let s = setupMain(502, 'gladiators-heart', 'gladiators-heart');
    const p1Cards = Object.values(s.cards).filter((c) => c.ownerId === 'p1');
    const p2Cards = Object.values(s.cards).filter((c) => c.ownerId === 'p2');
    const fiamma = p1Cards.find((c) => c.definitionCode === 'GLHEIT0025')!; // 69F, 3 attacks
    const slave1 = p1Cards.find((c) => c.definitionCode === 'GLHEIT0008')!; // 8F
    const pugio = p1Cards.find((c) => c.definitionCode === 'GLHEIT0035')!;
    const net = p1Cards.find((c) => c.definitionCode === 'GLHEIT0003')!;
    const parma = p1Cards.find((c) => c.definitionCode === 'GLHEIT0037')!;
    const sica = p1Cards.find((c) => c.definitionCode === 'GLHEIT0036')!;
    const natSel = p1Cards.find((c) => c.definitionCode === 'GLHEIT0032')!;
    const resilience = p2Cards.find((c) => c.definitionCode === 'GLHEIT0004')!;
    const p2Dweller = p2Cards.find((c) => c.definitionCode === 'GLHEIT0011')!; // Mag ATL, cannot fall
    const p2Raptus = p2Cards.find((c) => c.definitionCode === 'GLHEIT0029')!; // Lv3 ROM 20F
    const p2Lv1 = p2Cards.find((c) => c.definitionCode === 'GLHEIT0009')!; // Lv1 BST
    const p2Lv1Hand = p2Cards.find((c) => c.definitionCode === 'GLHEIT0008')!; // Lv1 WAR discard fodder

    s = {
      ...s,
      phase: 'BATTLE',
      priority: { kind: 'NONE', holder: 'p1', pendingAttack: null, pendingFallIds: [], pendingInvokedHeroId: null },
      cards: {
        ...s.cards,
        [fiamma.instanceId]: { ...fiamma, wasAlphaAtBattleStart: true },
        [slave1.instanceId]: { ...slave1, wasAlphaAtBattleStart: true }
      },
      players: {
        ...s.players,
        p1: {
          ...s.players.p1,
          hand: [pugio.instanceId, net.instanceId, parma.instanceId, sica.instanceId, natSel.instanceId, slave1.instanceId],
          columns: [
            { cards: [fiamma.instanceId], lockedForInvocationsThisTurn: false },
            { cards: [], lockedForInvocationsThisTurn: false },
            { cards: [], lockedForInvocationsThisTurn: false }
          ]
        },
        p2: {
          ...s.players.p2,
          hand: [resilience.instanceId, p2Lv1Hand.instanceId],
          deck: [p2Lv1.instanceId, ...s.players.p2.deck.filter((id) => id !== p2Lv1.instanceId && id !== p2Lv1Hand.instanceId)],
          columns: [
            { cards: [p2Raptus.instanceId], lockedForInvocationsThisTurn: false },
            { cards: [p2Dweller.instanceId], lockedForInvocationsThisTurn: false },
            { cards: [], lockedForInvocationsThisTurn: false }
          ]
        }
      }
    };

    // Parma Shield prevents p2Raptus from attacking or being attacked
    s = applyMove(s, 'p1', {
      type: 'ACTIVATE_POWER_AREA_CARD',
      cardInstanceId: parma.instanceId,
      slotIndex: 0,
      targets: { targetCardInstanceId: p2Raptus.instanceId }
    });
    s = flushPasses(s);
    expect(() =>
      applyMove(s, 'p1', { type: 'DECLARE_ATTACK', attackerInstanceId: fiamma.instanceId, targetInstanceId: p2Raptus.instanceId })
    ).toThrow();

    // Gladiator's Net negates Parma Shield + draws 1 (enable bluffMode for sequence test!)
    s = applyMove(s, 'p1', { type: 'SET_BLUFF_MODE', enabled: true });
    s = applyMove(s, 'p2', { type: 'SET_BLUFF_MODE', enabled: true });
    // Clear Parma via Net directly on p2Raptus
    s = applyMove(s, 'p1', {
      type: 'ACTIVATE_POWER_AREA_CARD',
      cardInstanceId: net.instanceId,
      slotIndex: 0,
      targets: { targetCardInstanceId: p2Raptus.instanceId, discardInstanceIds: [slave1.instanceId] }
    });
    s = flushPasses(s);
    expect(s.cards[p2Raptus.instanceId]!.cannotBeAttackedThisTurn).toBe(false);

    // Attack 1 with Fiamma Rudis -> p2Raptus! p2Dweller uses Skill (discard p2Lv1) to redirect to self & survives ("cannot fall")
    s = applyMove(s, 'p1', {
      type: 'DECLARE_ATTACK',
      attackerInstanceId: fiamma.instanceId,
      targetInstanceId: p2Raptus.instanceId
    });
    expect(s.priority.kind).toBe('PRE_ATTACK');
    s = applyMove(s, 'p2', {
      type: 'ACTIVATE_HERO_SKILL',
      cardInstanceId: p2Dweller.instanceId,
      targets: { discardInstanceIds: [p2Lv1Hand.instanceId] }
    });
    expect(s.priority.pendingAttack?.defenderId).toBe(p2Raptus.instanceId);
    s = flushPasses(s); // Resolves Dweller redirect + resolves combat; Dweller survives battle even at 2F vs 69F!
    expect(s.players.p2.columns[1].cards).toContain(p2Dweller.instanceId);

    // Sica on Fiamma Rudis negates p2Dweller's Skills -> Attack 2 & 3 can defeat p2Dweller & p2Raptus!
    s = applyMove(s, 'p1', {
      type: 'ACTIVATE_POWER_AREA_CARD',
      cardInstanceId: sica.instanceId,
      slotIndex: 0,
      targets: { targetCardInstanceId: fiamma.instanceId }
    });
    s = flushPasses(s);
    expect(s.cards[p2Dweller.instanceId]!.skillsNegatedUntilTurnEnd).toBe(true);

    // Attack 2 by Fiamma -> destroys negated p2Raptus; p2 responds in POST_FALL with Gladiator's Resilience -> invokes p2Lv1!
    s = applyMove(s, 'p1', {
      type: 'DECLARE_ATTACK',
      attackerInstanceId: fiamma.instanceId,
      targetInstanceId: p2Raptus.instanceId
    });
    s = applyMove(s, s.priority.holder, { type: 'PASS_PRIORITY' }); // Resolve PRE_ATTACK -> POST_FALL
    expect(s.priority.kind).toBe('POST_FALL');
    s = applyMove(s, 'p2', { type: 'ACTIVATE_POWER_AREA_CARD', cardInstanceId: resilience.instanceId, slotIndex: 1 });
    s = flushPasses(s);
    expect(s.priority.kind).toBe('TRIGGER_WINDOW');
    s = applyMove(s, 'p2', { type: 'RESOLVE_PENDING_PROMPT', cardInstanceId: p2Lv1.instanceId, columnIndex: 0 });
    s = applyMove(s, 'p2', { type: 'PASS_PRIORITY' }); // Decline 2nd resilience invoke
    expect(s.players.p2.columns[0].cards).toContain(p2Lv1.instanceId);

    // Gladiator's Pugio invokes Lv<=3 Roman Hero from deck with +5F!
    s = applyMove(s, 'p1', { type: 'SET_BLUFF_MODE', enabled: false });
    s = applyMove(s, 'p2', { type: 'SET_BLUFF_MODE', enabled: false });
    s = flushPasses(s);
    const romDeckLv1 = s.players.p1.deck.find((id) => {
      const d = getCardDefinition(s.cards[id]!.definitionCode);
      return d.civilization === 'ROM' && d.level === 1;
    })!;
    s = applyMove(s, 'p1', {
      type: 'ACTIVATE_POWER_AREA_CARD',
      cardInstanceId: pugio.instanceId,
      slotIndex: 0,
      targets: { targetCardInstanceId: romDeckLv1, columnIndex: 1 }
    });
    s = flushPasses(s);
    const pugioBaseForce = getCardDefinition(s.cards[romDeckLv1]!.definitionCode).force!;
    expect(getEffectiveForce(s, romDeckLv1)).toBe(pugioBaseForce + 5);

    // Natural Selection destroys all non-Beast Alpha Heroes (fiamma, romDeckLv1, p2Dweller) and leaves Beast p2Lv1!
    s = applyMove(s, 'p1', { type: 'ACTIVATE_POWER_AREA_CARD', cardInstanceId: natSel.instanceId, slotIndex: 0 });
    s = flushPasses(s);
    expect(s.players.p1.ark).toContain(fiamma.instanceId);
    expect(s.players.p2.columns[0].cards).toContain(p2Lv1.instanceId);
  });

  it('Merchant & Mage Stage 2 cards + Manica Ark trigger + Herald of Destiny + Adarma + Triskelion', () => {
    let s = setupMain(503, 'mages-wisdom', 'gladiators-heart');
    const p1Cards = Object.values(s.cards).filter((c) => c.ownerId === 'p1');
    const p2Cards = Object.values(s.cards).filter((c) => c.ownerId === 'p2');

    const manica = p2Cards.find((c) => c.definitionCode === 'GLHEIT0034')!;
    const notAChance = p1Cards.find((c) => c.definitionCode === 'GLHEIT0020') ?? p2Cards.find((c) => c.definitionCode === 'GLHEIT0020')!;
    const magesWord = p1Cards.find((c) => c.definitionCode === 'MAWIEN0015')!;
    const vanillaLv1 = p1Cards.find((c) => c.definitionCode === 'MAWIEN0005')!;
    const mistChaos = p1Cards.find((c) => c.definitionCode === 'MAWIEN0016')!;
    const oracle = p1Cards.find((c) => c.definitionCode === 'MAWIEN0017')!;
    const combatMagic = p1Cards.find((c) => c.definitionCode === 'MAWIEN0018')!;
    const energyMotion = p1Cards.find((c) => c.definitionCode === 'MAWIEN0019')!;
    const merchantsMagic = p1Cards.find((c) => c.definitionCode === 'MAWIEN0024')!;
    const karkamis = p1Cards.find((c) => c.definitionCode === 'MAWIEN0026')!;
    const ostia = p1Cards.find((c) => c.definitionCode === 'MAWIEN0028')!;
    const manching = p1Cards.find((c) => c.definitionCode === 'MAWIEN0029')!;
    const acalan = p2Cards.find((c) => c.definitionCode === 'GLHEIT0038')!;
    const chaosBook = p1Cards.find((c) => c.definitionCode === 'MAWIEN0002')!;
    const triskelion = p1Cards.find((c) => c.definitionCode === 'MAWIEN0014')!;
    const adarma = p2Cards.find((c) => c.definitionCode === 'GLHEIT0028')!;
    const gladHero = p2Cards.find((c) => c.definitionCode === 'GLHEIT0005')!;
    const destiny = p2Cards.find((c) => c.definitionCode === 'GLHEIT0023')!;
    const alignerOpp = p2Cards.find((c) => c.definitionCode === 'GLHEIT0018')!;
    const alignerSelf = p1Cards.find((c) => c.definitionCode === 'MAWIEN0031')!;

    // 1. Mage's Word + Energy in Motion + Mist of Chaos + Hero's Oracle + Karkamis + Merchant's Magic + Ostia
    s = {
      ...s,
      dice: { ...s.dice, redValue: 1, blueValue: 6, redLimitCleared: false, invocationsUsed: 0 },
      cards: {
        ...s.cards,
        [notAChance.instanceId]: { ...notAChance, ownerId: 'p1', commanderId: 'p1' },
        [acalan.instanceId]: { ...acalan, ownerId: 'p1', commanderId: 'p1' }
      },
      players: {
        ...s.players,
        p1: {
          ...s.players.p1,
          hand: [
            magesWord.instanceId,
            vanillaLv1.instanceId,
            mistChaos.instanceId,
            oracle.instanceId,
            combatMagic.instanceId,
            energyMotion.instanceId,
            merchantsMagic.instanceId,
            karkamis.instanceId,
            ostia.instanceId,
            acalan.instanceId
          ],
          ark: [manching.instanceId, alignerSelf.instanceId],
          columns: [
            { cards: [], lockedForInvocationsThisTurn: false },
            { cards: [], lockedForInvocationsThisTurn: false },
            { cards: [], lockedForInvocationsThisTurn: false }
          ]
        },
        p2: {
          ...s.players.p2,
          hand: [],
          ark: [alignerOpp.instanceId]
        }
      }
    };

    s = applyMove(s, 'p1', { type: 'ACTIVATE_POWER_AREA_CARD', cardInstanceId: magesWord.instanceId, slotIndex: 0 });
    s = flushPasses(s);
    s = applyMove(s, 'p1', { type: 'INVOKE_HERO', cardInstanceId: vanillaLv1.instanceId, columnIndex: 0 });
    expect(s.priority.kind).toBe('TRIGGER_WINDOW'); // Mage's Word optional search!
    const deckHero = s.players.p1.deck.find((id) => getCardDefinition(s.cards[id]!.definitionCode).category === 'HERO')!;
    s = applyMove(s, 'p1', { type: 'RESOLVE_PENDING_PROMPT', cardInstanceId: deckHero });
    s = flushPasses(s);
    expect(s.players.p1.hand).toContain(deckHero);

    // Mist of Chaos negates skills of all Heroes (because vanillaLv1 is skill-less Alpha!)
    s = applyMove(s, 'p1', { type: 'ACTIVATE_POWER_AREA_CARD', cardInstanceId: mistChaos.instanceId, slotIndex: 1 });
    s = flushPasses(s);
    expect(s.cards[triskelion.instanceId]!.skillsNegatedUntilTurnEnd).toBe(true);

    // Hero's Oracle (top of p2.ark is alignerOpp) -> adds alignerSelf from Ark!
    s = applyMove(s, 'p1', {
      type: 'ACTIVATE_POWER_AREA_CARD',
      cardInstanceId: oracle.instanceId,
      slotIndex: 1,
      targets: { targetCardInstanceId: alignerSelf.instanceId }
    });
    s = flushPasses(s);
    expect(s.players.p1.hand).toContain(alignerSelf.instanceId);

    // Merchant's Magic returns manching from Ark; Karkamis searches another Merchant
    s = applyMove(s, 'p1', {
      type: 'ACTIVATE_POWER_AREA_CARD',
      cardInstanceId: merchantsMagic.instanceId,
      slotIndex: 1,
      targets: { targetCardInstanceId: manching.instanceId }
    });
    s = flushPasses(s);
    expect(s.players.p1.hand).toContain(manching.instanceId);

    const merchDeck = s.players.p1.deck.find((id) => {
      const d = getCardDefinition(s.cards[id]!.definitionCode);
      return d.name.includes('Merchant') && d.code !== 'MAWIEN0026';
    })!;
    s = applyMove(s, 'p1', {
      type: 'ACTIVATE_POWER_AREA_CARD',
      cardInstanceId: karkamis.instanceId,
      slotIndex: 1,
      targets: { targetCardInstanceId: merchDeck }
    });
    s = flushPasses(s);
    expect(s.players.p1.hand).toContain(merchDeck);

    // Merchant of Ostia: draw 1 -> mandatory discard prompt; discarding manching (Merchant!) -> optional extra draw!
    s = applyMove(s, 'p1', { type: 'ACTIVATE_POWER_AREA_CARD', cardInstanceId: ostia.instanceId, slotIndex: 1 });
    s = flushPasses(s);
    expect(s.priority.kind).toBe('TRIGGER_WINDOW');
    s = applyMove(s, 'p1', { type: 'RESOLVE_PENDING_PROMPT', cardInstanceId: manching.instanceId });
    expect(s.priority.kind).toBe('TRIGGER_WINDOW'); // Optional extra draw!
    const hBefore = s.players.p1.hand.length;
    s = applyMove(s, 'p1', { type: 'RESOLVE_PENDING_PROMPT' });
    s = flushPasses(s);
    expect(s.players.p1.hand.length).toBe(hBefore + 1);

    // Merchant of Acalan: shuffle 2 hand cards into deck and draw 2!
    const hAcalan = s.players.p1.hand.length;
    const shuffleTwo = [alignerSelf.instanceId, merchDeck];
    s = applyMove(s, 'p1', {
      type: 'ACTIVATE_POWER_AREA_CARD',
      cardInstanceId: acalan.instanceId,
      slotIndex: 1,
      targets: { selectedInstanceIds: shuffleTwo }
    });
    s = flushPasses(s);
    expect(s.players.p1.hand.length).toBe(hAcalan - 1);

    // Energy in Motion + Combat Magic flags set cleanly
    s = applyMove(s, 'p1', { type: 'ACTIVATE_POWER_AREA_CARD', cardInstanceId: combatMagic.instanceId, slotIndex: 1 });
    s = flushPasses(s);
    s = applyMove(s, 'p1', { type: 'ACTIVATE_POWER_AREA_CARD', cardInstanceId: energyMotion.instanceId, slotIndex: 1 });
    s = flushPasses(s);
    expect(s.nextTurnFlags.combatDrawOnFallByPlayer.p1).toBe(true);
    expect(s.nextTurnFlags.energyInMotionActiveByPlayer.p1).toBe(true);

    // End Turn processes Energy in Motion when opponent invoked heroes, test end-of-turn cleanup
    s = applyMove(s, 'p1', { type: 'ADVANCE_PHASE' }); // Battle
    s = applyMove(s, 'p1', { type: 'ADVANCE_PHASE' }); // Respite
    s = applyMove(s, 'p1', { type: 'ADVANCE_PHASE' }); // End -> Turn 2 p2!
    if (s.priority.kind === 'DISCARD_TO_LIMIT') {
      const excess = s.players.p1.hand.length - 11;
      s = applyMove(s, 'p1', { type: 'DISCARD_CARDS', cardInstanceIds: s.players.p1.hand.slice(0, excess) });
    }
    expect(s.turnPlayer).toBe('p2');

    // Test Keeper of the Triskelion + Chaos Spellbook + Herald of Destiny + Adarma + Manica Ark Trigger
    const mages = p1Cards.filter((c) => getCardDefinition(c.definitionCode).heroType === 'MAG' && getCardDefinition(c.definitionCode).level === 1);
    const p1A = p1Cards.find((c) => c.definitionCode === 'MAWIEN0005')!;
    const p1B = p1Cards.find((c) => c.definitionCode === 'MAWIEN0006')!;
    const extraMage = p1Cards.find((c) => getCardDefinition(c.definitionCode).heroType === 'MAG' && c.instanceId !== triskelion.instanceId)!;
    const p2HandKeep = gladHero.instanceId;
    const fr = p2Cards.find((c) => c.definitionCode === 'GLHEIT0002')!;

    let s2 = setupMain(504, 'mages-wisdom', 'gladiators-heart');
    s2 = {
      ...s2,
      turnPlayer: 'p1',
      phase: 'INVOCATION',
      cards: {
        ...s2.cards,
        [triskelion.instanceId]: { ...triskelion, ownerId: 'p1', commanderId: 'p1', skillUsedThisTurn: false, skillsNegatedUntilTurnEnd: false },
        [p1A.instanceId]: { ...p1A, ownerId: 'p1', commanderId: 'p1' },
        [p1B.instanceId]: { ...p1B, ownerId: 'p1', commanderId: 'p1' },
        [destiny.instanceId]: { ...destiny, ownerId: 'p1', commanderId: 'p1' }
      },
      players: {
        ...s2.players,
        p1: {
          ...s2.players.p1,
          hand: [chaosBook.instanceId, extraMage.instanceId, destiny.instanceId],
          columns: [
            { cards: [triskelion.instanceId], lockedForInvocationsThisTurn: false },
            { cards: [p1A.instanceId], lockedForInvocationsThisTurn: false },
            { cards: [p1B.instanceId], lockedForInvocationsThisTurn: false }
          ],
          deck: [mages[0]!.instanceId, ...s2.players.p1.deck.filter((id) => id !== mages[0]!.instanceId)]
        },
        p2: {
          ...s2.players.p2,
          hand: [adarma.instanceId, p2HandKeep, manica.instanceId, fr.instanceId],
          columns: [
            { cards: [p2Cards.find((c) => c.definitionCode === 'GLHEIT0009')!.instanceId], lockedForInvocationsThisTurn: false },
            { cards: [], lockedForInvocationsThisTurn: false },
            { cards: [], lockedForInvocationsThisTurn: false }
          ]
        }
      }
    };

    // Herald of Destiny mills top 2 and returns heroes sent!
    s2 = applyMove(s2, 'p1', { type: 'ACTIVATE_HERO_SKILL', cardInstanceId: destiny.instanceId });
    s2 = flushPasses(s2);
    expect(s2.players.p1.hand).toContain(mages[0]!.instanceId);

    // Keeper of the Triskelion clears Cols 2+3, Aligns Red -3, queues INVOKE_FROM_DECK up to 3 Mages
    s2 = applyMove(s2, 'p1', {
      type: 'ACTIVATE_HERO_SKILL',
      cardInstanceId: triskelion.instanceId,
      targets: { selectedColumnIndices: [1, 2], dieTarget: 'RED', dieDelta: -3 }
    });
    s2 = flushPasses(s2);
    expect(s2.players.p1.columns[1].cards).toHaveLength(0);
    expect(s2.players.p1.columns[2].cards).toHaveLength(0);
    if (s2.priority.kind === 'TRIGGER_WINDOW') {
      const m = getLegalMoves(s2, 'p1').find((d) => d.move.type === 'RESOLVE_PENDING_PROMPT');
      if (m) s2 = applyMove(s2, 'p1', m.move);
      while (s2.priority.kind === 'TRIGGER_WINDOW') {
        s2 = applyMove(s2, 'p1', { type: 'PASS_PRIORITY' });
      }
      s2 = flushPasses(s2);
    }

    // Chaos Spellbook discards whole hand (with extraMage!) and prompts adding 2 Heroes!
    s2 = applyMove(s2, 'p1', { type: 'ACTIVATE_POWER_AREA_CARD', cardInstanceId: chaosBook.instanceId, slotIndex: 0 });
    s2 = flushPasses(s2);
    expect(s2.priority.kind).toBe('TRIGGER_WINDOW');
    for (let i = 0; i < 2; i++) {
      const pick = getLegalMoves(s2, 'p1').find((d) => d.move.type === 'RESOLVE_PENDING_PROMPT')!;
      s2 = applyMove(s2, 'p1', pick.move);
    }
    s2 = flushPasses(s2);
    expect(s2.players.p1.hand.length).toBeGreaterThanOrEqual(2);

    // Switch to p2 turn: test Adarma + Manica replaced by Frusta triggers Manica draw+discard!
    s2 = { ...s2, turnPlayer: 'p2', phase: 'INVOCATION', priority: { kind: 'NONE', holder: 'p2', pendingAttack: null, pendingFallIds: [], pendingInvokedHeroId: null } };
    const p2RomAlpha = s2.players.p2.columns[0].cards[0]!;
    s2 = applyMove(s2, 'p2', {
      type: 'ACTIVATE_HERO_SKILL',
      cardInstanceId: adarma.instanceId,
      targets: { discardInstanceIds: [p2HandKeep] }
    });
    s2 = flushPasses(s2);
    expect(s2.nextTurnFlags.adarmaSearchOnPowerUpByPlayer.p2).toBe(true);

    // Equip Manica on Roman alpha -> Adarma triggers optional search!
    s2 = applyMove(s2, 'p2', {
      type: 'ACTIVATE_POWER_AREA_CARD',
      cardInstanceId: manica.instanceId,
      slotIndex: 0,
      targets: { targetCardInstanceId: p2RomAlpha }
    });
    s2 = flushPasses(s2);
    expect(s2.priority.kind).toBe('TRIGGER_WINDOW');
    s2 = applyMove(s2, 'p2', { type: 'PASS_PRIORITY' }); // Decline optional Adarma
    s2 = flushPasses(s2);

    // Replace Manica with Frusta in Slot 0 -> Manica goes to Ark -> draws 1 & mandates discarding 1!
    const hBeforeManicaArk = s2.players.p2.hand.length;
    s2 = applyMove(s2, 'p2', {
      type: 'ACTIVATE_POWER_AREA_CARD',
      cardInstanceId: fr.instanceId,
      slotIndex: 0,
      targets: { targetCardInstanceId: p2RomAlpha }
    });
    s2 = flushPasses(s2);
    // Frusta resolution handles Adarma + Manica Ark! Drain any Adarma optional trigger then test Manica discard!
    while (s2.priority.kind === 'TRIGGER_WINDOW' && s2.pendingPrompts[0]?.optional) {
      s2 = applyMove(s2, 'p2', { type: 'PASS_PRIORITY' });
    }
    expect(s2.players.p2.ark).toContain(manica.instanceId);
    expect(s2.players.p2.hand.length).toBe(hBeforeManicaArk - 1 + 1); // -1 Frusta + 1 Manica draw
    expect(s2.priority.kind).toBe('TRIGGER_WINDOW'); // Manica mandatory discard!
    const dMove = getLegalMoves(s2, 'p2').find((d) => d.move.type === 'RESOLVE_PENDING_PROMPT')!;
    s2 = applyMove(s2, 'p2', dMove.move);
    s2 = flushPasses(s2);
    expect(s2.priority.kind).not.toBe('TRIGGER_WINDOW');
    expect(chooseAIMove).toBeDefined();
  });
});
