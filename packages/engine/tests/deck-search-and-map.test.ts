import { describe, expect, it } from 'vitest';
import {
  applyMove,
  createMatch,
  getCardDefinition,
  getDeckRecipe,
  getLegalMoves
} from '../src/index.js';
import type { MatchState } from '../src/types.js';

function setupInvocationPhase(
  p1DeckId = 'mages-wisdom-alpha',
  p2DeckId = 'gladiators-heart-alpha',
  seed = 401
): MatchState {
  let state = createMatch({
    seed,
    p1Deck: getDeckRecipe(p1DeckId),
    p2Deck: getDeckRecipe(p2DeckId),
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
  state = applyMove(state, 'p1', { type: 'ADVANCE_PHASE' });
  if (state.priority.kind !== 'NONE') {
    state = applyMove(state, state.priority.holder, { type: 'PASS_PRIORITY' });
  }
  return state;
}

describe('US1: Full Un-capped Deck & Ark Search Enumeration (Rulebook 10.1.2)', () => {
  it('enumerates EVERY Level 1 Hero in deck for Merchant of Corinth (>3 targets) and adds exact chosen card', () => {
    let state = setupInvocationPhase('mages-wisdom-alpha', 'gladiators-heart-alpha', 402);
    const merchant = Object.values(state.cards).find(
      (c) => c.ownerId === 'p1' && c.definitionCode === 'MAWIEN0025'
    )!;
    const allP1Lv1s = Object.values(state.cards).filter(
      (c) =>
        c.ownerId === 'p1' &&
        getCardDefinition(c.definitionCode).category === 'HERO' &&
        getCardDefinition(c.definitionCode).level === 1
    );
    expect(allP1Lv1s.length).toBeGreaterThan(3);

    // Put Merchant in hand and ensure all Lv1s are in deck
    const lv1IdSet = new Set(allP1Lv1s.map((c) => c.instanceId));
    const remainingPool = Object.values(state.cards)
      .filter((c) => c.ownerId === 'p1' && c.instanceId !== merchant.instanceId && !lv1IdSet.has(c.instanceId))
      .map((c) => c.instanceId);

    state = {
      ...state,
      players: {
        ...state.players,
        p1: {
          ...state.players.p1,
          hand: [merchant.instanceId, ...remainingPool.slice(0, 5)],
          deck: [...allP1Lv1s.map((c) => c.instanceId), ...remainingPool.slice(5)]
        }
      }
    };

    const legal = getLegalMoves(state, 'p1').filter(
      (d) => d.move.type === 'ACTIVATE_POWER_AREA_CARD' && d.move.cardInstanceId === merchant.instanceId
    );
    const targetIds = new Set(
      legal.map((d) => (d.move.type === 'ACTIVATE_POWER_AREA_CARD' ? d.move.targets?.targetCardInstanceId : undefined))
    );

    expect(targetIds.size).toBe(allP1Lv1s.length);
    for (const lv1 of allP1Lv1s) {
      expect(targetIds.has(lv1.instanceId)).toBe(true);
    }

    // Pick specifically the LAST Lv1 Hero in the list and resolve
    const chosenId = allP1Lv1s[allP1Lv1s.length - 1]!.instanceId;
    const chosenMove = legal.find(
      (d) => d.move.type === 'ACTIVATE_POWER_AREA_CARD' && d.move.targets?.targetCardInstanceId === chosenId
    )!;
    state = applyMove(state, 'p1', chosenMove.move);
    while (state.sequence.active) {
      state = applyMove(state, state.priority.holder, { type: 'PASS_PRIORITY' });
    }
    expect(state.players.p1.hand).toContain(chosenId);
    expect(state.players.p1.deck).not.toContain(chosenId);
  });

  it('enumerates EVERY Level 1 Celtic Hero in deck with all ±1 Red/Blue and no-align options for Apprentice Mage', () => {
    let state = setupInvocationPhase('mages-wisdom-alpha', 'gladiators-heart-alpha', 403);
    const apprentice = Object.values(state.cards).find(
      (c) => c.ownerId === 'p1' && c.definitionCode === 'MAWIEN0001'
    )!;
    const allCelticLv1 = Object.values(state.cards).filter((c) => {
      const def = getCardDefinition(c.definitionCode);
      return c.ownerId === 'p1' && def.category === 'HERO' && def.level === 1 && def.civilization === 'CELT';
    });
    expect(allCelticLv1.length).toBeGreaterThanOrEqual(3);

    const celticSet = new Set(allCelticLv1.map((c) => c.instanceId));
    const others = Object.values(state.cards)
      .filter((c) => c.ownerId === 'p1' && c.instanceId !== apprentice.instanceId && !celticSet.has(c.instanceId))
      .map((c) => c.instanceId);

    state = {
      ...state,
      players: {
        ...state.players,
        p1: {
          ...state.players.p1,
          hand: [apprentice.instanceId, ...others.slice(0, 4)],
          deck: [...allCelticLv1.map((c) => c.instanceId), ...others.slice(4)]
        }
      }
    };

    const legal = getLegalMoves(state, 'p1').filter(
      (d) => d.move.type === 'ACTIVATE_HERO_SKILL' && d.move.cardInstanceId === apprentice.instanceId
    );
    const targetIds = new Set(
      legal.map((d) => (d.move.type === 'ACTIVATE_HERO_SKILL' ? d.move.targets?.targetCardInstanceId : undefined))
    );
    expect(targetIds.size).toBe(allCelticLv1.length);

    // Every target should offer no-align + RED -1, RED +1, BLUE -1, BLUE +1 when rolled
    const lastId = allCelticLv1[allCelticLv1.length - 1]!.instanceId;
    const lastOptions = legal.filter(
      (d) => d.move.type === 'ACTIVATE_HERO_SKILL' && d.move.targets?.targetCardInstanceId === lastId
    );
    expect(lastOptions).toHaveLength(5);
    expect(lastOptions.some((o) => o.move.type === 'ACTIVATE_HERO_SKILL' && o.move.targets?.dieTarget === 'RED' && o.move.targets?.dieDelta === 1)).toBe(true);
    expect(lastOptions.some((o) => o.move.type === 'ACTIVATE_HERO_SKILL' && o.move.targets?.dieTarget === 'BLUE' && o.move.targets?.dieDelta === -1)).toBe(true);
    expect(lastOptions.some((o) => o.move.type === 'ACTIVATE_HERO_SKILL' && o.move.targets?.dieTarget === undefined)).toBe(true);
  });

  it('enumerates all matching Roman Beast/Warrior Heroes and all legal columns for Gladiator Makarunga and Ark Heralds', () => {
    let state = setupInvocationPhase('gladiators-heart-alpha', 'mages-wisdom-alpha', 404);
    const makarunga = Object.values(state.cards).find(
      (c) => c.ownerId === 'p1' && c.definitionCode === 'GLHEIT0027'
    )!;
    const p1RomLv1s = Object.values(state.cards).filter((c) => {
      const def = getCardDefinition(c.definitionCode);
      return (
        c.ownerId === 'p1' &&
        def.category === 'HERO' &&
        def.civilization === 'ROM' &&
        (def.heroType === 'BST' || def.heroType === 'WAR') &&
        def.level === 1
      );
    });
    const ego = Object.values(state.cards).find(
      (c) => c.ownerId === 'p1' && c.definitionCode === 'GLHEIT0022'
    )!;
    const lv2Hero = Object.values(state.cards).find(
      (c) => c.ownerId === 'p1' && getCardDefinition(c.definitionCode).level === 2
    )!;

    expect(p1RomLv1s.length).toBeGreaterThanOrEqual(2);

    // Test POST_FALL for Makarunga with 2 empty columns (Col 2 and Col 3)
    const usedIds = new Set([makarunga.instanceId, ...p1RomLv1s.map((c) => c.instanceId), ego.instanceId, lv2Hero.instanceId]);
    const restDeck = state.players.p1.deck.filter((id) => !usedIds.has(id));
    state = {
      ...state,
      phase: 'BATTLE',
      priority: {
        kind: 'POST_FALL',
        holder: 'p1',
        pendingAttack: null,
        pendingFallIds: [lv2Hero.instanceId],
        pendingInvokedHeroId: null
      },
      players: {
        ...state.players,
        p1: {
          ...state.players.p1,
          deck: [...p1RomLv1s.map((c) => c.instanceId), ...restDeck],
          ark: [],
          columns: [
            { cards: [makarunga.instanceId], lockedForInvocationsThisTurn: false },
            { cards: [], lockedForInvocationsThisTurn: false },
            { cards: [], lockedForInvocationsThisTurn: false }
          ]
        }
      }
    };

    const makMoves = getLegalMoves(state, 'p1').filter(
      (d) => d.move.type === 'ACTIVATE_HERO_SKILL' && d.move.cardInstanceId === makarunga.instanceId
    );
    const colsOffered = new Set(
      makMoves.map((d) => (d.move.type === 'ACTIVATE_HERO_SKILL' ? d.move.targets?.columnIndex : undefined))
    );
    const heroesOffered = new Set(
      makMoves.map((d) => (d.move.type === 'ACTIVATE_HERO_SKILL' ? d.move.targets?.targetCardInstanceId : undefined))
    );
    expect(heroesOffered.size).toBe(p1RomLv1s.length);
    expect(colsOffered.has(1)).toBe(true);
    expect(colsOffered.has(2)).toBe(true);

    // Test Herald of Ego offering both Column 2 (idx 1) and Column 3 (idx 2)
    state = {
      ...state,
      phase: 'INVOCATION',
      dice: { ...state.dice, redValue: 1, blueValue: 3, redLimitCleared: true },
      priority: { kind: 'NONE', holder: 'p1', pendingAttack: null, pendingFallIds: [], pendingInvokedHeroId: null },
      players: {
        ...state.players,
        p1: {
          ...state.players.p1,
          ark: [p1RomLv1s[0]!.instanceId],
          columns: [
            { cards: [ego.instanceId], lockedForInvocationsThisTurn: false },
            { cards: [], lockedForInvocationsThisTurn: false },
            { cards: [], lockedForInvocationsThisTurn: false }
          ]
        }
      }
    };
    const egoMoves = getLegalMoves(state, 'p1').filter(
      (d) => d.move.type === 'ACTIVATE_HERO_SKILL' && d.move.cardInstanceId === ego.instanceId
    );
    expect(egoMoves.map((d) => (d.move.type === 'ACTIVATE_HERO_SKILL' ? d.move.targets?.columnIndex : undefined)).sort()).toEqual([1, 2]);
  });
});

describe("US3: Complete 4-Path Hero's Map (q1-q4, Rulebook 2.4 & 13.5.1)", () => {
  it('enables Warrior (q1) and Merchant (q2) on Turn 1 with empty Ark while locking Herald (q3) and Mage (q4)', () => {
    const state = setupInvocationPhase('mages-wisdom-alpha', 'gladiators-heart-alpha', 410);
    const legal = getLegalMoves(state, 'p1').filter((d) => d.move.type === 'ACTIVATE_MAP_PATH');

    const paths = new Set(
      legal.map((d) => (d.move.type === 'ACTIVATE_MAP_PATH' ? d.move.pathId : undefined))
    );
    expect(paths.has('WARRIOR')).toBe(true);
    expect(paths.has('MERCHANT')).toBe(true);
    expect(paths.has('HERALD')).toBe(false);
    expect(paths.has('MAGE')).toBe(false);

    // Must enumerate ALL matching deck cards (no artificial cap, concrete targetInstanceId on every move)
    const warriorTargets = legal
      .filter((d) => d.move.type === 'ACTIVATE_MAP_PATH' && d.move.pathId === 'WARRIOR')
      .map((d) => (d.move.type === 'ACTIVATE_MAP_PATH' ? d.move.targetInstanceId : undefined));
    const expectedLv4OrLessInDeck = state.players.p1.deck.filter((id) => {
      const def = getCardDefinition(state.cards[id]!.definitionCode);
      return def.category === 'HERO' && def.level !== null && def.level <= 4;
    });
    expect(new Set(warriorTargets)).toEqual(new Set(expectedLv4OrLessInDeck));
    expect(warriorTargets.every(Boolean)).toBe(true);

    const merchantTargets = legal
      .filter((d) => d.move.type === 'ACTIVATE_MAP_PATH' && d.move.pathId === 'MERCHANT')
      .map((d) => (d.move.type === 'ACTIVATE_MAP_PATH' ? d.move.targetInstanceId : undefined));
    const expectedPowerOrAlignerInDeck = state.players.p1.deck.filter((id) => {
      const def = getCardDefinition(state.cards[id]!.definitionCode);
      return def.category === 'POWER_UP' || def.category === 'ALIGNER';
    });
    expect(new Set(merchantTargets)).toEqual(new Set(expectedPowerOrAlignerInDeck));
    expect(merchantTargets.every(Boolean)).toBe(true);
  });

  it('allows up to 2 Map Paths per turn while all 3 Columns are empty, then drops to 1 Path/turn once a Column is occupied', () => {
    let state = setupInvocationPhase('mages-wisdom-alpha', 'gladiators-heart-alpha', 411);

    // 1st Map Path: Merchant (q2) while all 3 Columns are empty
    const merchMove = getLegalMoves(state, 'p1').find(
      (d) => d.move.type === 'ACTIVATE_MAP_PATH' && d.move.pathId === 'MERCHANT'
    )!;
    state = applyMove(state, 'p1', merchMove.move);
    expect(state.sequence.active).toBe(false); // Unrespondable (Rulebook 13.5.1)
    if (state.priority.kind !== 'NONE') {
      state = applyMove(state, state.priority.holder, { type: 'PASS_PRIORITY' });
    }

    // 2nd Map Path in SAME turn: Warrior (q1) MUST still be available because Columns are all empty
    const secondTurnLegal = getLegalMoves(state, 'p1').filter(
      (d) => d.move.type === 'ACTIVATE_MAP_PATH'
    );
    const secondPaths = new Set(
      secondTurnLegal.map((d) => (d.move.type === 'ACTIVATE_MAP_PATH' ? d.move.pathId : undefined))
    );
    expect(secondPaths.has('WARRIOR')).toBe(true);
    expect(secondPaths.has('MERCHANT')).toBe(false); // Once per Challenge

    const warMove = secondTurnLegal.find(
      (d) => d.move.type === 'ACTIVATE_MAP_PATH' && d.move.pathId === 'WARRIOR'
    )!;
    state = applyMove(state, 'p1', warMove.move);
    if (state.priority.kind !== 'NONE') {
      state = applyMove(state, state.priority.holder, { type: 'PASS_PRIORITY' });
    }
    expect(state.players.p1.mapPathsUsedThisTurn).toBe(2);

    // Even with a Hero in Ark on the same turn, 3rd Path is forbidden
    const anyHero = Object.values(state.cards).find(
      (c) => c.ownerId === 'p1' && getCardDefinition(c.definitionCode).category === 'HERO' && state.players.p1.deck.includes(c.instanceId)
    )!;
    state = {
      ...state,
      players: {
        ...state.players,
        p1: {
          ...state.players.p1,
          deck: state.players.p1.deck.filter((id) => id !== anyHero.instanceId),
          ark: [anyHero.instanceId]
        }
      }
    };
    expect(getLegalMoves(state, 'p1').some((d) => d.move.type === 'ACTIVATE_MAP_PATH')).toBe(false);

    // Next turn with 1 occupied Column and a Hero in Ark: max 1 Path per turn
    const extraCard = Object.values(state.cards).find(
      (c) => c.ownerId === 'p1' && state.players.p1.deck.includes(c.instanceId) && c.instanceId !== anyHero.instanceId
    )!;
    state = {
      ...state,
      turnNumber: 2,
      players: {
        ...state.players,
        p1: {
          ...state.players.p1,
          mapPathsUsedThisTurn: 0,
          deck: state.players.p1.deck.filter((id) => id !== extraCard.instanceId),
          ark: [anyHero.instanceId],
          columns: [
            { cards: [extraCard.instanceId], lockedForInvocationsThisTurn: false },
            { cards: [], lockedForInvocationsThisTurn: false },
            { cards: [], lockedForInvocationsThisTurn: false }
          ]
        }
      }
    };
    const heraldMove = getLegalMoves(state, 'p1').find(
      (d) => d.move.type === 'ACTIVATE_MAP_PATH' && d.move.pathId === 'HERALD'
    )!;
    expect(heraldMove).toBeDefined();
    state = applyMove(state, 'p1', heraldMove.move);
    if (state.priority.kind !== 'NONE') {
      state = applyMove(state, state.priority.holder, { type: 'PASS_PRIORITY' });
    }
    expect(getLegalMoves(state, 'p1').some((d) => d.move.type === 'ACTIVATE_MAP_PATH')).toBe(false);
  });

  it('dynamically unlocks Mage (q4) when any card enters Ark and Herald (q3) when a Hero enters Ark', () => {
    let state = setupInvocationPhase('mages-wisdom-alpha', 'gladiators-heart-alpha', 412);
    const nonHeroInDeck = state.players.p1.deck.find((id) => {
      const cat = getCardDefinition(state.cards[id]!.definitionCode).category;
      return cat === 'POWER_UP' || cat === 'ALIGNER';
    })!;
    const heroInDeck = state.players.p1.deck.find(
      (id) => getCardDefinition(state.cards[id]!.definitionCode).category === 'HERO'
    )!;

    // Put only non-Hero in Ark -> MAGE (q4) unlocks, HERALD (q3) stays locked
    state = {
      ...state,
      players: {
        ...state.players,
        p1: {
          ...state.players.p1,
          deck: state.players.p1.deck.filter((id) => id !== nonHeroInDeck),
          ark: [nonHeroInDeck]
        }
      }
    };
    let mapPaths = new Set(
      getLegalMoves(state, 'p1')
        .filter((d) => d.move.type === 'ACTIVATE_MAP_PATH')
        .map((d) => (d.move.type === 'ACTIVATE_MAP_PATH' ? d.move.pathId : undefined))
    );
    expect(mapPaths.has('MAGE')).toBe(true);
    expect(mapPaths.has('HERALD')).toBe(false);

    // Now add a Hero to Ark alongside an occupied Column -> both HERALD (q3) and MAGE (q4) unlock (1/turn limit applies after first use)
    state = {
      ...state,
      players: {
        ...state.players,
        p1: {
          ...state.players.p1,
          deck: state.players.p1.deck.filter((id) => id !== heroInDeck),
          ark: [nonHeroInDeck, heroInDeck]
        }
      }
    };
    const legalBoth = getLegalMoves(state, 'p1').filter((d) => d.move.type === 'ACTIVATE_MAP_PATH');
    mapPaths = new Set(legalBoth.map((d) => (d.move.type === 'ACTIVATE_MAP_PATH' ? d.move.pathId : undefined)));
    expect(mapPaths.has('HERALD')).toBe(true);
    expect(mapPaths.has('MAGE')).toBe(true);

    const mageMoves = legalBoth.filter((d) => d.move.type === 'ACTIVATE_MAP_PATH' && d.move.pathId === 'MAGE');
    expect(mageMoves).toHaveLength(2); // both nonHeroInDeck and heroInDeck
    const heraldMoves = legalBoth.filter((d) => d.move.type === 'ACTIVATE_MAP_PATH' && d.move.pathId === 'HERALD');
    expect(heraldMoves).toHaveLength(1); // only heroInDeck
  });
});

describe("US3: Complete 4-Path Hero's Map Availability & Limits (Rulebook 2.4 & 13.5.1)", () => {
  it('enables Warrior (q1) and Merchant (q2) at match start while Ark is empty and unlocks Mage (q4) & Herald (q3) dynamically', () => {
    let state = setupInvocationPhase('mages-wisdom-alpha', 'gladiators-heart-alpha', 601);

    const startMapMoves = getLegalMoves(state, 'p1').filter((d) => d.move.type === 'ACTIVATE_MAP_PATH');
    const pathsAtStart = new Set(
      startMapMoves.map((d) => (d.move.type === 'ACTIVATE_MAP_PATH' ? d.move.pathId : undefined))
    );
    expect(pathsAtStart).toEqual(new Set(['WARRIOR', 'MERCHANT']));

    // Every Merchant target (Power-up or Aligner) and every Warrior target (Lv<=4 Hero) in deck must appear
    const deckMerchantIds = state.players.p1.deck.filter((id) => {
      const cat = getCardDefinition(state.cards[id]!.definitionCode).category;
      return cat === 'POWER_UP' || cat === 'ALIGNER';
    });
    const offeredMerchantIds = new Set(
      startMapMoves
        .filter((d) => d.move.type === 'ACTIVATE_MAP_PATH' && d.move.pathId === 'MERCHANT')
        .map((d) => (d.move.type === 'ACTIVATE_MAP_PATH' ? d.move.targetInstanceId : undefined))
    );
    expect(offeredMerchantIds.size).toBe(deckMerchantIds.length);
    expect(offeredMerchantIds.has(undefined)).toBe(false);

    // Put a Power-up in Ark -> Mage Path (q4) unlocks while Herald (q3) stays locked
    const arkSpell = Object.values(state.cards).find(
      (c) => c.ownerId === 'p1' && getCardDefinition(c.definitionCode).category === 'POWER_UP'
    )!;
    state = {
      ...state,
      players: {
        ...state.players,
        p1: { ...state.players.p1, ark: [arkSpell.instanceId] }
      }
    };
    const pathsWithSpellInArk = new Set(
      getLegalMoves(state, 'p1')
        .filter((d) => d.move.type === 'ACTIVATE_MAP_PATH')
        .map((d) => (d.move.type === 'ACTIVATE_MAP_PATH' ? d.move.pathId : undefined))
    );
    expect(pathsWithSpellInArk).toEqual(new Set(['WARRIOR', 'MERCHANT', 'MAGE']));

    // Put a Hero in Ark too -> BOTH Herald (q3) and Mage (q4) unlock
    const arkHero = Object.values(state.cards).find(
      (c) => c.ownerId === 'p1' && getCardDefinition(c.definitionCode).category === 'HERO'
    )!;
    state = {
      ...state,
      players: {
        ...state.players,
        p1: { ...state.players.p1, ark: [arkSpell.instanceId, arkHero.instanceId] }
      }
    };
    const pathsWithHeroInArk = new Set(
      getLegalMoves(state, 'p1')
        .filter((d) => d.move.type === 'ACTIVATE_MAP_PATH')
        .map((d) => (d.move.type === 'ACTIVATE_MAP_PATH' ? d.move.pathId : undefined))
    );
    expect(pathsWithHeroInArk).toEqual(new Set(['WARRIOR', 'MERCHANT', 'HERALD', 'MAGE']));
  });

  it('allows 2 distinct Map Paths in the same turn only while all 3 Columns are empty, then locks consumed Paths for the Challenge', () => {
    let state = setupInvocationPhase('mages-wisdom-alpha', 'gladiators-heart-alpha', 602);
    const merchantMove = getLegalMoves(state, 'p1').find(
      (d) => d.move.type === 'ACTIVATE_MAP_PATH' && d.move.pathId === 'MERCHANT'
    )!;
    state = applyMove(state, 'p1', merchantMove.move);
    if (state.priority.kind !== 'NONE') {
      state = applyMove(state, state.priority.holder, { type: 'PASS_PRIORITY' });
    }
    expect(state.sequence.active).toBe(false);
    expect(state.players.p1.mapUsedPaths.MERCHANT).toBe(true);
    expect(state.players.p1.mapPathsUsedThisTurn).toBe(1);

    // Since all 3 columns are empty, WARRIOR is still legal in the same turn
    const warriorMove = getLegalMoves(state, 'p1').find(
      (d) => d.move.type === 'ACTIVATE_MAP_PATH' && d.move.pathId === 'WARRIOR'
    )!;
    expect(warriorMove).toBeDefined();

    // If a Hero occupies Column 1 before using a 2nd path, 2nd path is immediately blocked
    const colHero = Object.values(state.cards).find(
      (c) => c.ownerId === 'p1' && getCardDefinition(c.definitionCode).level === 1
    )!;
    const occupiedColState: MatchState = {
      ...state,
      players: {
        ...state.players,
        p1: {
          ...state.players.p1,
          columns: [
            { cards: [colHero.instanceId], lockedForInvocationsThisTurn: false },
            { cards: [], lockedForInvocationsThisTurn: false },
            { cards: [], lockedForInvocationsThisTurn: false }
          ]
        }
      }
    };
    expect(
      getLegalMoves(occupiedColState, 'p1').some((d) => d.move.type === 'ACTIVATE_MAP_PATH')
    ).toBe(false);
  });

  it('US1: allows non-turn challenger holding priority during opponent Invocation/Respite POST_ACTION or PHASE_TRANSITION to activate Map Paths (Rulebook 13.1 & 13.5.1)', () => {
    let state = createMatch({
      seed: 911,
      p1Deck: getDeckRecipe('gladiators-heart'),
      p2Deck: getDeckRecipe('mages-wisdom'),
      startingPlayer: 'p1',
      bluffMode: { p1: true, p2: true }
    });
    state = applyMove(state, 'p2', { type: 'PASS_PRIORITY' }); // PRE_ROLL
    state = applyMove(state, 'p1', { type: 'ROLL_DICE' });
    state = applyMove(state, 'p2', { type: 'PASS_PRIORITY' }); // Dice POST_ACTION
    state = applyMove(state, 'p1', { type: 'ADVANCE_PHASE' });
    state = applyMove(state, 'p2', { type: 'PASS_PRIORITY' }); // -> INVOCATION

    // p1 invokes Phase Transition -> Battle; p2 holds PHASE_TRANSITION priority on p1's turn!
    state = applyMove(state, 'p1', { type: 'ADVANCE_PHASE' });
    expect(state.phase).toBe('INVOCATION');
    expect(state.priority.kind).toBe('PHASE_TRANSITION');
    expect(state.priority.holder).toBe('p2');
    expect(state.priority.nextPhase).toBe('BATTLE');

    const oppMapMoves = getLegalMoves(state, 'p2').filter((d) => d.move.type === 'ACTIVATE_MAP_PATH');
    expect(oppMapMoves.length).toBeGreaterThan(0);

    const warriorMove = oppMapMoves.find((d) => d.move.type === 'ACTIVATE_MAP_PATH' && d.move.pathId === 'WARRIOR')!;
    const addedId = (warriorMove.move as { targetInstanceId: string }).targetInstanceId;
    state = applyMove(state, 'p2', warriorMove.move);

    // Special Sequence resolved immediately, p2 received card, PHASE_TRANSITION to BATTLE preserved and holder returned to p1!
    expect(state.sequence.active).toBe(false);
    expect(state.players.p2.hand).toContain(addedId);
    expect(state.priority.kind).toBe('PHASE_TRANSITION');
    expect(state.priority.nextPhase).toBe('BATTLE');
    expect(state.priority.holder).toBe('p1');

    // p1 passes transition window -> Battle begins!
    state = applyMove(state, 'p1', { type: 'PASS_PRIORITY' });
    expect(state.phase).toBe('BATTLE');

    // In BATTLE (even when p2 holds PHASE_TRANSITION), Hero's Map is illegal per Rulebook 2.4
    state = applyMove(state, 'p1', { type: 'ADVANCE_PHASE' });
    expect(state.phase).toBe('BATTLE');
    expect(state.priority.holder).toBe('p2');
    expect(getLegalMoves(state, 'p2').some((d) => d.move.type === 'ACTIVATE_MAP_PATH')).toBe(false);
    expect(() =>
      applyMove(state, 'p2', {
        type: 'ACTIVATE_MAP_PATH',
        pathId: 'MERCHANT',
        targetInstanceId: state.players.p2.deck.find((id) => getCardDefinition(state.cards[id]!.definitionCode).category === 'ALIGNER')
      })
    ).toThrow();
  });
});

