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
  });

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

  it('applies civilization Force auras for Takeshi (MOD), Kefla (NEO), and Demian (ARC)', () => {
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

    let state2 = createMatch({
      seed: 2,
      startingPlayer: 'p1',
      bluffMode: { p1: false, p2: false },
      p1Deck: getDeckRecipe('demian-crimson-pact'),
      p2Deck: getDeckRecipe('gladiators-heart')
    });
    let demianArcId: string;
    [state2] = spawnCard(state2, 'DEMICR0008', 'p1', 'COL0');
    [state2, demianArcId] = spawnCard(state2, 'DEMICR0001', 'p1', 'COL1'); // 4F base + 4F ARC aura = 8F

    // Advance from RESPITE -> END_OF_TURN to trigger finalizeTurnEndAndStartNextTurn -> recomputeAuras
    state = advanceToNextTurn(state, 'p1');
    expect(getEffectiveForce(state, arcHeroId!)).toBe(0); // ARC doesn't get MOD aura
    expect(getEffectiveForce(state, state.players.p1.columns[0].cards[0]!)).toBe(24); // TAKENE0008 (20 + 4)
    expect(getEffectiveForce(state, keflaNeoId!)).toBe(9); // KEFLAT0001 (4 + 5)

    state2 = advanceToNextTurn(state2, 'p1');
    expect(getEffectiveForce(state2, demianArcId!)).toBe(8); // DEMICR0001 (4 + 4)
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
    expect(getEffectiveForce(state, fieldArcId)).toBe(12); // 4 + 8

    // Use Sandstorm Rift to bounce non-Alpha oppLv1 and make p2 COL0 Discontinuous
    state = applyMove(state, 'p1', {
      type: 'ACTIVATE_POWER_AREA_CARD',
      cardInstanceId: riftId,
      slotIndex: 0,
      targets: { targetCardInstanceId: oppLv1, powerSlotIndex: 0 }
    });
    state = closeSequence(state);
    expect(state.players.p2.hand).toContain(oppLv1);
    expect(state.players.p2.columns[0].cards).toEqual([oppLv2]);
    expect(isDiscontinuous(state, state.players.p2.columns[0])).toBe(true);
  });
});
