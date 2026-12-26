import { describe, expect, it } from 'vitest';
import {
  applyMove,
  chooseAIMove,
  createMatch,
  getCardDefinition,
  getDeckRecipe,
  getEffectiveForce,
  getPlayerView,
  isDiscontinuous
} from '../src/index.js';
import type { CardInstance, MatchState, PlayerId } from '../src/types.js';

const PROTOTYPE_DECK_IDS = [
  'takeshi-neo-blade',
  'kefla-atlantean-tide',
  'demian-crimson-pact'
] as const;

describe('Prototype Decks: Takeshi, Kefla, and Demian', () => {
  it('registers all 3 prototype decks with implemented cards', () => {
    for (const deckId of PROTOTYPE_DECK_IDS) {
      const recipe = getDeckRecipe(deckId);
      expect(recipe).toBeDefined();
      expect(recipe.cards.length).toBeGreaterThanOrEqual(19);
      for (const entry of recipe.cards) {
        const def = getCardDefinition(entry.code);
        expect(def.code).toBe(entry.code);
      }
    }
  });

  it('completes seeded AI matches between prototype decks and existing decks without errors', () => {
    const matchups: Array<[string, string, number]> = [
      ['takeshi-neo-blade', 'gladiators-heart', 101],
      ['kefla-atlantean-tide', 'mages-wisdom', 202],
      ['demian-crimson-pact', 'amazonica-force', 303],
      ['takeshi-neo-blade', 'kefla-atlantean-tide', 404],
      ['demian-crimson-pact', 'takeshi-neo-blade', 505]
    ];

    for (const [p1DeckId, p2DeckId, seed] of matchups) {
      let state = createMatch({
        seed,
        p1Deck: getDeckRecipe(p1DeckId),
        p2Deck: getDeckRecipe(p2DeckId),
        bluffMode: { p1: true, p2: true }
      });

      let steps = 0;
      const maxSteps = 2500;
      while (state.winner === null && steps < maxSteps) {
        const actor = state.priority.kind === 'NONE' ? state.turnPlayer : state.priority.holder;
        const move = chooseAIMove(getPlayerView(state, actor));
        state = applyMove(state, actor, move);
        steps++;
      }

      expect(state.winner, `${p1DeckId} vs ${p2DeckId} seed ${seed} timed out`).not.toBeNull();
      expect(steps).toBeLessThan(maxSteps);
    }
  }, 30_000);

  function spawnCard(state: MatchState, code: string, ownerId: PlayerId, zone: 'HAND' | 'ARK' | 'COL0' | 'COL1', destPlayer: PlayerId = ownerId): [MatchState, string] {
    const id = `test_${state.nextIdSeq}`;
    const inst: CardInstance = {
      instanceId: id,
      definitionCode: code,
      ownerId,
      commanderId: destPlayer,
      attackedCountThisTurn: 0,
      wasAlphaAtBattleStart: true,
      cannotAttackThisTurn: false,
      cannotFallInBattleRemaining: 0,
      skillUsedThisTurn: false,
      skillsNegatedUntilTurnEnd: false,
      forceModifiers: [],
      attachedPowerUpIds: []
    };
    const nextCards = { ...state.cards, [id]: inst };
    const p = state.players[destPlayer];
    let nextPlayers = { ...state.players };
    if (zone === 'HAND') {
      nextPlayers[ownerId] = { ...state.players[ownerId], hand: [...state.players[ownerId].hand, id] };
    } else if (zone === 'ARK') {
      nextPlayers[ownerId] = { ...state.players[ownerId], ark: [...state.players[ownerId].ark, id] };
    } else {
      const colIdx = zone === 'COL0' ? 0 : 1;
      const cols = [...p.columns] as typeof p.columns;
      cols[colIdx] = { ...cols[colIdx], cards: [...cols[colIdx].cards, id] };
      nextPlayers[destPlayer] = { ...p, columns: cols };
    }
    return [{ ...state, nextIdSeq: state.nextIdSeq + 1, cards: nextCards, players: nextPlayers }, id];
  }

  function setOpenPhase(state: MatchState, phase: MatchState['phase'], turnPlayer: PlayerId = 'p1'): MatchState {
    return {
      ...state,
      turnPlayer,
      phase,
      sequence: { active: false, entries: [], passedBy: [], unrespondable: false },
      priority: { kind: 'NONE', holder: turnPlayer, pendingAttack: null, pendingFallIds: [], pendingInvokedHeroId: null }
    };
  }

  function closeSequence(state: MatchState): MatchState {
    let next = state;
    while (
      next.sequence.active ||
      next.priority.kind === 'PHASE_TRANSITION' ||
      next.priority.kind === 'POST_ACTION'
    ) {
      next = applyMove(next, next.priority.holder, { type: 'PASS_PRIORITY' });
    }
    return next;
  }

  function advanceToNextTurn(state: MatchState, turnPlayer: PlayerId = 'p1'): MatchState {
    let next = setOpenPhase(state, 'RESPITE', turnPlayer);
    next = applyMove(next, turnPlayer, { type: 'ADVANCE_PHASE' });
    while (next.priority.kind === 'PHASE_TRANSITION') {
      next = applyMove(next, next.priority.holder, { type: 'PASS_PRIORITY' });
    }
    return next;
  }

  it('applies civilization Force auras for Takeshi (MOD) and Kefla (NEO)', () => {
    let state = createMatch({
      seed: 1,
      startingPlayer: 'p1',
      bluffMode: { p1: false, p2: false },
      p1Deck: getDeckRecipe('takeshi-neo-blade'),
      p2Deck: getDeckRecipe('kefla-atlantean-tide')
    });
    let arcHeroId: string;
    [state] = spawnCard(state, 'TAKENE0008', 'p1', 'COL0'); // 20F base MOD + 4F self aura = 24F
    [state, arcHeroId] = spawnCard(state, 'TAKENE0013', 'p1', 'COL1'); // 0F ARC (no MOD aura)

    let keflaNeoId: string;
    [state] = spawnCard(state, 'KEFLAT0008', 'p2', 'COL0');
    [state, keflaNeoId] = spawnCard(state, 'KEFLAT0001', 'p2', 'COL1'); // 4F base + 5F NEO aura = 9F

    // Advance from RESPITE -> END_OF_TURN to trigger finalizeTurnEndAndStartNextTurn -> recomputeAuras
    state = advanceToNextTurn(state, 'p1');
    expect(getEffectiveForce(state, arcHeroId!)).toBe(0); // ARC doesn't get MOD aura
    expect(getEffectiveForce(state, state.players.p1.columns[0].cards[0]!)).toBe(24); // TAKENE0008 (20 + 4)
    expect(getEffectiveForce(state, keflaNeoId!)).toBe(9); // KEFLAT0001 (4 + 5)
  });

  it('allows TAKENE0018 to align opponent die and TAKENE0020 to invoke in Battle Phase', () => {
    let state = createMatch({
      seed: 11,
      startingPlayer: 'p1',
      p1Deck: getDeckRecipe('takeshi-neo-blade'),
      p2Deck: getDeckRecipe('gladiators-heart'),
      bluffMode: { p1: true, p2: true }
    });
    state = applyMove(state, 'p2', { type: 'PASS_PRIORITY' });
    state = applyMove(state, 'p1', { type: 'ROLL_DICE' });
    // After ROLL_DICE, p2 holds POST_ACTION priority
    let alignerId: string;
    [state, alignerId] = spawnCard(state, 'TAKENE0018', 'p2', 'HAND');
    const origRed = state.dice.redValue;
    state = applyMove(state, 'p2', {
      type: 'ACTIVATE_POWER_AREA_CARD',
      cardInstanceId: alignerId,
      slotIndex: 0,
      targets: { dieTarget: 'RED', dieDelta: -2, powerSlotIndex: 0 }
    });
    state = closeSequence(state);
    expect(state.dice.redValue).toBe(origRed - 2);

    // Test TAKENE0020 Battle Phase invocation during p1 own Battle Phase
    let ambushSpellId: string;
    let heroId: string;
    [state, ambushSpellId] = spawnCard(state, 'TAKENE0020', 'p1', 'HAND');
    [state, heroId] = spawnCard(state, 'TAKENE0001', 'p1', 'HAND');
    state = setOpenPhase(state, 'BATTLE', 'p1');
    state = applyMove(state, 'p1', {
      type: 'ACTIVATE_POWER_AREA_CARD',
      cardInstanceId: ambushSpellId,
      slotIndex: 0,
      targets: { targetCardInstanceId: heroId, columnIndex: 0, powerSlotIndex: 0 }
    });
    state = closeSequence(state);
    expect(state.players.p1.columns[0].cards).toContain(heroId);
    expect(state.cards[heroId]!.wasAlphaAtBattleStart).toBe(true);
  });

  it('supports KEFLAT0016 Hostile Takeover return and KEFLAT0014 3-counter draw', () => {
    let state = createMatch({
      seed: 22,
      startingPlayer: 'p1',
      p1Deck: getDeckRecipe('kefla-atlantean-tide'),
      p2Deck: getDeckRecipe('gladiators-heart'),
      bluffMode: { p1: false, p2: false }
    });

    let takeoverId: string;
    let oppLv1: string;
    let oppLv2: string;
    let protocolId: string;
    [state, takeoverId] = spawnCard(state, 'KEFLAT0016', 'p1', 'HAND');
    [state, protocolId] = spawnCard(state, 'KEFLAT0014', 'p1', 'HAND');
    [state, oppLv1] = spawnCard(state, 'TAKENE0001', 'p2', 'COL0');
    [state, oppLv2] = spawnCard(state, 'TAKENE0004', 'p2', 'COL0');

    state = setOpenPhase(state, 'INVOCATION', 'p1');
    state = applyMove(state, 'p1', {
      type: 'ACTIVATE_POWER_AREA_CARD',
      cardInstanceId: protocolId,
      slotIndex: 0,
      targets: { powerSlotIndex: 0 }
    });
    state = closeSequence(state);
    expect(state.cards[protocolId]!.counters).toBe(0);

    state = applyMove(state, 'p1', {
      type: 'ACTIVATE_POWER_AREA_CARD',
      cardInstanceId: takeoverId,
      slotIndex: 1,
      targets: { targetCardInstanceId: oppLv2, columnIndex: 1, powerSlotIndex: 1 }
    });
    state = closeSequence(state);
    expect(state.players.p1.columns[1].cards).toContain(oppLv2);
    expect(state.cards[oppLv2]!.commanderId).toBe('p1');
    expect(state.players.p2.columns[0].cards).toEqual([oppLv1]);

    // End p1 turn via RESPITE -> END_OF_TURN -> counter becomes 1 and oppLv2 returns to p2 COL0
    state = advanceToNextTurn(state, 'p1');
    expect(state.cards[protocolId]!.counters).toBe(1);
    expect(state.cards[oppLv2]!.commanderId).toBe('p2');
    expect(state.players.p2.columns[0].cards).toEqual([oppLv1, oppLv2]);

    // Advance counter from 2 -> 3 on p1 next turn end and verify +2 draw & sent to Ark
    state = {
      ...state,
      cards: { ...state.cards, [protocolId]: { ...state.cards[protocolId]!, counters: 2 } }
    };
    const handBefore = state.players.p1.hand.length;
    state = advanceToNextTurn(state, 'p1');
    expect(state.players.p1.ark).toContain(protocolId);
    expect(state.players.p1.hand.length).toBe(handBefore + 2);
  });

  it('supports DEMICR0003 Ark skill and DEMICR0016 Sandstorm Rift Discontinuous Column', () => {
    let state = createMatch({
      seed: 33,
      startingPlayer: 'p1',
      p1Deck: getDeckRecipe('demian-crimson-pact'),
      p2Deck: getDeckRecipe('takeshi-neo-blade'),
      bluffMode: { p1: false, p2: false }
    });

    let arkHeroId: string;
    let fieldArcId: string;
    let riftId: string;
    let oppLv1: string;
    let oppLv2: string;
    [state, arkHeroId] = spawnCard(state, 'DEMICR0003', 'p1', 'ARK');
    [state, fieldArcId] = spawnCard(state, 'DEMICR0001', 'p1', 'COL0'); // 4F base
    [state, riftId] = spawnCard(state, 'DEMICR0016', 'p1', 'HAND');
    [state, oppLv1] = spawnCard(state, 'TAKENE0001', 'p2', 'COL0');
    [state, oppLv2] = spawnCard(state, 'TAKENE0004', 'p2', 'COL0');

    state = setOpenPhase(state, 'INVOCATION', 'p1');
    const deckLenBefore = state.players.p1.deck.length;
    state = applyMove(state, 'p1', {
      type: 'ACTIVATE_HERO_SKILL',
      cardInstanceId: arkHeroId,
      targets: { targetCardInstanceId: fieldArcId }
    });
    state = closeSequence(state);
    expect(state.players.p1.ark).not.toContain(arkHeroId);
    expect(state.players.p1.deck).toContain(arkHeroId);
    expect(state.players.p1.deck.length).toBe(deckLenBefore + 1);
    expect(getEffectiveForce(state, fieldArcId)).toBe(17); // 4 + 13

    // Use Sandstorm Rift to shuffle non-Alpha oppLv1 into owner's deck, shuffle Rift into deck, and p2 draws 1
    const p2HandBefore = state.players.p2.hand.length;
    state = applyMove(state, 'p1', {
      type: 'ACTIVATE_POWER_AREA_CARD',
      cardInstanceId: riftId,
      slotIndex: 0,
      targets: { targetCardInstanceId: oppLv1, powerSlotIndex: 0 }
    });
    state = closeSequence(state);
    expect(state.players.p2.columns[0].cards).toEqual([oppLv2]);
    expect(isDiscontinuous(state, state.players.p2.columns[0])).toBe(true);
    expect(state.players.p1.deck).toContain(riftId);
    expect(state.players.p2.hand.length).toBe(p2HandBefore + 1);
  });

  it('#64 DEMICR0017 (Scribe of the Heka) lets player choose which Hero in Ark returns to hand', () => {
    let state = createMatch({
      seed: 41,
      startingPlayer: 'p1',
      p1Deck: getDeckRecipe('demian-crimson-pact'),
      p2Deck: getDeckRecipe('gladiators-heart'),
      bluffMode: { p1: false, p2: false }
    });

    let scribeId: string;
    let heroA: string;
    let heroB: string;
    let nonHeroInArk: string;
    [state, scribeId] = spawnCard(state, 'DEMICR0017', 'p1', 'HAND');
    [state, heroA] = spawnCard(state, 'DEMICR0001', 'p1', 'ARK');
    [state, heroB] = spawnCard(state, 'DEMICR0003', 'p1', 'ARK');
    [state, nonHeroInArk] = spawnCard(state, 'DEMICR0018', 'p1', 'ARK');

    state = setOpenPhase(state, 'INVOCATION', 'p1');
    const deckBefore = state.players.p1.deck.length;
    state = applyMove(state, 'p1', {
      type: 'ACTIVATE_POWER_AREA_CARD',
      cardInstanceId: scribeId,
      slotIndex: 0,
      targets: { powerSlotIndex: 0 }
    });
    state = closeSequence(state);

    expect(state.players.p1.deck.length).toBe(deckBefore - 5);
    expect(state.priority.kind).toBe('TRIGGER_WINDOW');
    expect(state.pendingPrompts[0]?.kind).toBe('ADD_FROM_ARK');
    expect(state.pendingPrompts[0]?.filterHeroOnly).toBe(true);
    expect(state.players.p1.ark).toContain(nonHeroInArk);

    // Choose heroA explicitly (not the last hero in Ark)
    state = applyMove(state, 'p1', {
      type: 'RESOLVE_PENDING_PROMPT',
      cardInstanceId: heroA
    });
    expect(state.players.p1.hand).toContain(heroA);
    expect(state.players.p1.ark).toContain(heroB);
    expect(state.priority.kind).not.toBe('TRIGGER_WINDOW');
  });

  it('#65 DEMICR0022 (Caravan of the Nile) lets player choose 4 exact cards from Ark to shuffle and then draws 2', () => {
    let state = createMatch({
      seed: 42,
      startingPlayer: 'p1',
      p1Deck: getDeckRecipe('demian-crimson-pact'),
      p2Deck: getDeckRecipe('gladiators-heart'),
      bluffMode: { p1: false, p2: false }
    });

    let caravanId: string;
    let discardId: string;
    const arkPicks: string[] = [];
    [state, caravanId] = spawnCard(state, 'DEMICR0022', 'p1', 'HAND');
    [state, discardId] = spawnCard(state, 'DEMICR0001', 'p1', 'HAND');
    for (let i = 0; i < 4; i++) {
      let cid: string;
      [state, cid] = spawnCard(state, 'DEMICR0003', 'p1', 'ARK');
      arkPicks.push(cid);
    }
    let keepInArk: string;
    [state, keepInArk] = spawnCard(state, 'DEMICR0018', 'p1', 'ARK');

    state = setOpenPhase(state, 'INVOCATION', 'p1');
    const handBefore = state.players.p1.hand.length;
    state = applyMove(state, 'p1', {
      type: 'ACTIVATE_POWER_AREA_CARD',
      cardInstanceId: caravanId,
      slotIndex: 0,
      targets: { targetCardInstanceId: discardId, powerSlotIndex: 0 }
    });
    state = closeSequence(state);

    expect(state.priority.kind).toBe('TRIGGER_WINDOW');
    expect(state.pendingPrompts[0]?.kind).toBe('SHUFFLE_FROM_ARK');
    expect(state.pendingPrompts[0]?.remainingCount).toBe(4);
    expect(state.players.p1.hand.length).toBe(handBefore - 2); // caravan + discard

    for (let i = 0; i < 4; i++) {
      state = applyMove(state, 'p1', {
        type: 'RESOLVE_PENDING_PROMPT',
        cardInstanceId: arkPicks[i]!
      });
    }

    expect(state.priority.kind).not.toBe('TRIGGER_WINDOW');
    expect(state.players.p1.ark).toContain(keepInArk);
    for (const id of arkPicks) {
      expect(state.players.p1.ark).not.toContain(id);
    }
    expect(state.players.p1.hand.length).toBe(handBefore); // -2 + 2 drawn
  });

  it('#66 DEMICR0009 (Astronomer of Dendera) opens REORDER_TOP_DECK and auto-places the 5th card', () => {
    let state = createMatch({
      seed: 43,
      startingPlayer: 'p1',
      p1Deck: getDeckRecipe('demian-crimson-pact'),
      p2Deck: getDeckRecipe('gladiators-heart'),
      bluffMode: { p1: false, p2: false }
    });

    let astronomerId: string;
    [state, astronomerId] = spawnCard(state, 'DEMICR0009', 'p1', 'HAND');
    const origTop5 = state.players.p1.deck.slice(0, 5);
    expect(origTop5.length).toBe(5);

    state = setOpenPhase(state, 'INVOCATION', 'p1');
    state = applyMove(state, 'p1', {
      type: 'ACTIVATE_HERO_SKILL',
      cardInstanceId: astronomerId,
      targets: {}
    });
    state = closeSequence(state);

    expect(state.priority.kind).toBe('TRIGGER_WINDOW');
    expect(state.pendingPrompts[0]?.kind).toBe('REORDER_TOP_DECK');
    expect(state.pendingPrompts[0]?.topDeckIds).toEqual(origTop5);

    // Reverse order: pick 4 cards; the 5th (origTop5[0]) must be placed automatically at index 4
    const desiredOrder = [origTop5[4]!, origTop5[3]!, origTop5[2]!, origTop5[1]!, origTop5[0]!];
    for (let i = 0; i < 4; i++) {
      state = applyMove(state, 'p1', {
        type: 'RESOLVE_PENDING_PROMPT',
        cardInstanceId: desiredOrder[i]!
      });
    }

    expect(state.priority.kind).not.toBe('TRIGGER_WINDOW');
    expect(state.players.p1.deck.slice(0, 5)).toEqual(desiredOrder);
  });

  it('#67 DEMICR0020 (Judgment of the Feather) lets the Ark leader choose exact cards to recover', () => {
    let state = createMatch({
      seed: 44,
      startingPlayer: 'p1',
      p1Deck: getDeckRecipe('demian-crimson-pact'),
      p2Deck: getDeckRecipe('gladiators-heart'),
      bluffMode: { p1: false, p2: false }
    });

    let judgmentId: string;
    let extraHandId: string;
    const arkIds: string[] = [];
    [state, judgmentId] = spawnCard(state, 'DEMICR0020', 'p1', 'HAND');
    [state, extraHandId] = spawnCard(state, 'DEMICR0001', 'p1', 'HAND');
    state = {
      ...state,
      players: {
        ...state.players,
        p1: { ...state.players.p1, hand: [judgmentId, extraHandId] }
      }
    };
    for (let i = 0; i < 4; i++) {
      let cid: string;
      [state, cid] = spawnCard(state, 'DEMICR0003', 'p1', 'ARK');
      arkIds.push(cid);
    }

    state = setOpenPhase(state, 'INVOCATION', 'p1');
    state = applyMove(state, 'p1', {
      type: 'ACTIVATE_POWER_AREA_CARD',
      cardInstanceId: judgmentId,
      slotIndex: 0,
      targets: { powerSlotIndex: 0 }
    });
    state = closeSequence(state);

    // p1 had 4 in Ark, discarded extraHandId (1) => 5 vs 0 => floor(5/2) = 2 cards to choose
    expect(state.priority.kind).toBe('TRIGGER_WINDOW');
    expect(state.pendingPrompts[0]?.kind).toBe('ADD_FROM_ARK');
    expect(state.pendingPrompts[0]?.playerId).toBe('p1');
    expect(state.pendingPrompts[0]?.remainingCount).toBe(2);

    state = applyMove(state, 'p1', {
      type: 'RESOLVE_PENDING_PROMPT',
      cardInstanceId: arkIds[0]!
    });
    state = applyMove(state, 'p1', {
      type: 'RESOLVE_PENDING_PROMPT',
      cardInstanceId: arkIds[2]!
    });

    expect(state.players.p1.hand).toContain(arkIds[0]!);
    expect(state.players.p1.hand).toContain(arkIds[2]!);
    expect(state.players.p1.ark).toContain(arkIds[1]!);
    expect(state.players.p1.ark).toContain(arkIds[3]!);
    expect(state.priority.kind).not.toBe('TRIGGER_WINDOW');
  });

  it('#68 DEMICR0024 (Restoration of Maat) offers OPTIONAL_REROLL on own turn and in opponent PRE_ROLL without forcing Red=1', () => {
    // 1) Own turn after rolling
    let ownState = createMatch({
      seed: 45,
      startingPlayer: 'p1',
      p1Deck: getDeckRecipe('demian-crimson-pact'),
      p2Deck: getDeckRecipe('gladiators-heart'),
      bluffMode: { p1: true, p2: false }
    });
    let maatId: string;
    let arkCard: string;
    [ownState, maatId] = spawnCard(ownState, 'DEMICR0024', 'p1', 'HAND');
    [ownState, arkCard] = spawnCard(ownState, 'DEMICR0001', 'p1', 'ARK');
    ownState = applyMove(ownState, 'p2', { type: 'PASS_PRIORITY' });
    ownState = applyMove(ownState, 'p1', { type: 'ROLL_DICE' });
    ownState = {
      ...ownState,
      priority: { kind: 'NONE', holder: 'p1', pendingAttack: null, pendingFallIds: [], pendingInvokedHeroId: null }
    };

    ownState = applyMove(ownState, 'p1', {
      type: 'ACTIVATE_POWER_AREA_CARD',
      cardInstanceId: maatId,
      slotIndex: 0,
      targets: { powerSlotIndex: 0 }
    });
    ownState = closeSequence(ownState);

    expect(ownState.players.p1.ark).not.toContain(arkCard);
    expect(ownState.players.p1.deck).toContain(arkCard);
    expect(ownState.priority.kind).toBe('TRIGGER_WINDOW');
    expect(ownState.pendingPrompts[0]?.kind).toBe('OPTIONAL_REROLL');
    expect(ownState.pendingPrompts[0]?.remainingCount).toBe(3);

    // Reroll once, then decline early
    ownState = applyMove(ownState, 'p1', { type: 'RESOLVE_PENDING_PROMPT' });
    expect(ownState.priority.kind).toBe('TRIGGER_WINDOW');
    expect(ownState.pendingPrompts[0]?.remainingCount).toBe(2);
    ownState = applyMove(ownState, 'p1', { type: 'PASS_PRIORITY' });
    expect(ownState.priority.kind).not.toBe('TRIGGER_WINDOW');

    // 2) Opponent turn: allowed in PRE_ROLL, opens OPTIONAL_REROLL right after opponent rolls, no forced Red=1
    let oppState = createMatch({
      seed: 46,
      startingPlayer: 'p2',
      p1Deck: getDeckRecipe('demian-crimson-pact'),
      p2Deck: getDeckRecipe('gladiators-heart'),
      bluffMode: { p1: true, p2: true }
    });
    let oppMaatId: string;
    let oppArkCard: string;
    [oppState, oppMaatId] = spawnCard(oppState, 'DEMICR0024', 'p1', 'HAND');
    [oppState, oppArkCard] = spawnCard(oppState, 'DEMICR0001', 'p1', 'ARK');
    expect(oppState.priority.kind).toBe('PRE_ROLL');
    expect(oppState.priority.holder).toBe('p1');

    oppState = applyMove(oppState, 'p1', {
      type: 'ACTIVATE_POWER_AREA_CARD',
      cardInstanceId: oppMaatId,
      slotIndex: 0,
      targets: { powerSlotIndex: 0 }
    });
    oppState = closeSequence(oppState);

    expect(oppState.players.p1.deck).toContain(oppArkCard);
    expect(oppState.dice.preRollAlignerPending).toBe(false);
    expect(oppState.dice.pendingRerollGrants).toEqual({ playerId: 'p1', remaining: 3 });

    oppState = applyMove(oppState, 'p1', { type: 'PASS_PRIORITY' });
    oppState = applyMove(oppState, 'p2', { type: 'ROLL_DICE' });

    expect(oppState.dice.pendingRerollGrants).toBeNull();
    expect(oppState.priority.kind).toBe('TRIGGER_WINDOW');
    expect(oppState.priority.holder).toBe('p1');
    expect(oppState.pendingPrompts[0]?.kind).toBe('OPTIONAL_REROLL');
    expect(oppState.pendingPrompts[0]?.playerId).toBe('p1');
    expect(oppState.pendingPrompts[0]?.remainingCount).toBe(3);

    oppState = applyMove(oppState, 'p1', { type: 'RESOLVE_PENDING_PROMPT' });
    expect(oppState.pendingPrompts[0]?.remainingCount).toBe(2);
    oppState = applyMove(oppState, 'p1', { type: 'PASS_PRIORITY' });
    expect(oppState.priority.kind).not.toBe('TRIGGER_WINDOW');

    // 3) Opponent turn AFTER roll (POST_ACTION): DEMICR0024 cannot activate
    let lateState = createMatch({
      seed: 47,
      startingPlayer: 'p2',
      p1Deck: getDeckRecipe('demian-crimson-pact'),
      p2Deck: getDeckRecipe('gladiators-heart'),
      bluffMode: { p1: true, p2: true }
    });
    let lateMaatId: string;
    [lateState, lateMaatId] = spawnCard(lateState, 'DEMICR0024', 'p1', 'HAND');
    [lateState] = spawnCard(lateState, 'DEMICR0001', 'p1', 'ARK');
    lateState = applyMove(lateState, 'p1', { type: 'PASS_PRIORITY' });
    lateState = applyMove(lateState, 'p2', { type: 'ROLL_DICE' });
    expect(lateState.priority.kind).toBe('POST_ACTION');
    expect(lateState.priority.holder).toBe('p1');
    expect(() =>
      applyMove(lateState, 'p1', {
        type: 'ACTIVATE_POWER_AREA_CARD',
        cardInstanceId: lateMaatId,
        slotIndex: 0,
        targets: { powerSlotIndex: 0 }
      })
    ).toThrow();
  });
});
