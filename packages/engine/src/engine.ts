import { ALIGNER_HANDLERS } from './cards/aligners.js';
import { HERO_HANDLERS } from './cards/heroes.js';
import { POWERUP_HANDLERS } from './cards/powerups.js';
import { getCardEffectHandler, registerCardEffects, registerPrototypeAliases } from './cards/registry.js';
import { pushTop, removeById, shuffleSeeded } from './core/collections.js';
import {
  canInvokeIntoColumn,
  findHeroLocation,
  getAlphaHeroesOf,
  getEffectiveForce,
  opponentOf,
  placeHeroIntoColumn,
  repairDiscontinuousColumn
} from './core/columns.js';
import { canDeclareAttack, resolvePendingAttack } from './core/combat.js';
import { rollTurnDice } from './core/dice.js';
import {
  ALL_MAP_PATHS,
  canActivateMapPath,
  getMapEligibleTargets,
  MAP_QUADRANT_META,
  resolveMapPath
} from './core/map.js';
import { sendToOwnerArk } from './core/ownership.js';
import {
  discardCardsForHandLimit,
  drawCardsWithDeckOutCheck,
  enterPhase,
  nextTurnPhase
} from './core/phases.js';
import {
  activatePendingPromptWindowIfNeeded,
  applyManicaArkTriggers,
  declineHeadPendingPrompt,
  discardCardByEffect,
  getPromptCandidateCards,
  getPromptCandidateColumns,
  maybeEnqueueMagesWordPrompt,
  resolveHeadPendingPrompt
} from './core/prompts.js';
import { getPlayerView } from './core/player-view.js';
import { normalizeSeed, rollD6 } from './core/rng.js';
import {
  canPlaceInPowerAreaSlot,
  placeCardIntoPowerArea,
  resolveSequenceLIFO
} from './core/sequences.js';
import { getCardDefinition, validateDeckRecipe } from './data/catalog.js';
import { chooseAIMove, getLegalMovesForView } from './ai/heuristic.js';
import type {
  CardInstance,
  DeckRecipe,
  EffectTargets,
  LegalMoveDescriptor,
  MatchConfig,
  MatchEvent,
  MatchState,
  Move,
  OpeningRollResult,
  PlayerId,
  PlayerState,
  SequenceEntry
} from './types.js';

registerCardEffects([...HERO_HANDLERS, ...POWERUP_HANDLERS, ...ALIGNER_HANDLERS]);
registerPrototypeAliases([
  // Takeshi - Neo-Tokyo Blade (Aggro / Tempo)
  ['TAKENE0003', 'GLHEIT0010'],
  ['TAKENE0005', 'GLHEIT0007'],
  ['TAKENE0007', 'GLHEIT0029'],
  ['TAKENE0010', 'GLHEIT0001'],
  ['TAKENE0011', 'GLHEIT0026'],
  ['TAKENE0013', 'AMFOIT0021'],
  ['TAKENE0014', 'GLHEIT0002'],
  ['TAKENE0015', 'GLHEIT0034'],
  ['TAKENE0016', 'GLHEIT0035'],
  ['TAKENE0017', 'MAWIEN0025'],
  ['TAKENE0018', 'MAWIIT0036'],
  ['TAKENE0019', 'GLHEIT0018'],
  ['TAKENE0020', 'GLHEIT0032'],
  ['TAKENE0022', 'MAWIEN0029'],
  // Kefla - Atlantean Tide (Control / Ark / Dice)
  ['KEFLAT0003', 'GLHEIT0010'],
  ['KEFLAT0005', 'GLHEIT0007'],
  ['KEFLAT0007', 'MAWIEN0001'],
  ['KEFLAT0010', 'GLHEIT0001'],
  ['KEFLAT0013', 'MAWIEN0022'],
  ['KEFLAT0014', 'MAWIEN0020'],
  ['KEFLAT0015', 'MAWIEN0030'],
  ['KEFLAT0016', 'GLHEIT0020'],
  ['KEFLAT0017', 'MAWIEN0029'],
  ['KEFLAT0018', 'MAWIEN0031'],
  ['KEFLAT0019', 'MAWIEN0032'],
  ['KEFLAT0020', 'MAWIEN0016'],
  ['KEFLAT0022', 'MAWIEN0025'],
  // Demian - Crimson Pact (Hand Disruption / Negation)
  ['DEMICR0003', 'GLHEIT0010'],
  ['DEMICR0005', 'AMFOIT0002'],
  ['DEMICR0007', 'AMFOIT0003'],
  ['DEMICR0010', 'GLHEIT0001'],
  ['DEMICR0011', 'GLHEIT0026'],
  ['DEMICR0013', 'AMFOIT0021'],
  ['DEMICR0014', 'AMFOIT0009'],
  ['DEMICR0015', 'AMFOIT0016'],
  ['DEMICR0016', 'GLHEIT0020'],
  ['DEMICR0017', 'AMFOIT0018'],
  ['DEMICR0018', 'MAWIIT0036'],
  ['DEMICR0019', 'GLHEIT0018'],
  ['DEMICR0020', 'AMFOIT0014'],
  ['DEMICR0022', 'MAWIEN0025']
]);

function appendLog(
  state: MatchState,
  type: string,
  playerId?: PlayerId,
  payload?: Record<string, unknown>
): MatchState {
  const event: MatchEvent = {
    seq: state.log.length + 1,
    turn: state.turnNumber,
    phase: state.phase,
    type,
    playerId,
    payload
  };
  return {
    ...state,
    log: [...state.log, event]
  };
}

function buildPlayerInstances(
  recipe: DeckRecipe,
  ownerId: PlayerId,
  startSeq: number
): { instances: Record<string, CardInstance>; deckIds: string[]; nextSeq: number } {
  const instances: Record<string, CardInstance> = {};
  const deckIds: string[] = [];
  let seq = startSeq;

  for (const entry of recipe.cards) {
    for (let i = 0; i < entry.quantity; i++) {
      const instanceId = `c_${String(seq++).padStart(3, '0')}`;
      instances[instanceId] = {
        instanceId,
        definitionCode: entry.code,
        ownerId,
        commanderId: ownerId,
        attackedCountThisTurn: 0,
        wasAlphaAtBattleStart: false,
        cannotAttackThisTurn: false,
        cannotFallInBattleRemaining: 0,
        skillUsedThisTurn: false,
        skillsNegatedUntilTurnEnd: false,
        forceModifiers: [],
        attachedPowerUpIds: []
      };
      deckIds.push(instanceId);
    }
  }

  return { instances, deckIds, nextSeq: seq };
}

function emptyPlayerState(id: PlayerId, deck: string[]): PlayerState {
  return {
    id,
    deck,
    hand: [],
    ark: [],
    columns: [
      { cards: [], lockedForInvocationsThisTurn: false },
      { cards: [], lockedForInvocationsThisTurn: false },
      { cards: [], lockedForInvocationsThisTurn: false }
    ],
    mapUsedPaths: {
      WARRIOR: false,
      MERCHANT: false,
      HERALD: false,
      MAGE: false
    },
    mapPathsUsedThisTurn: 0,
    hasInvokedThisTurn: false,
    hasAttackedThisTurn: false,
    cannotInvokeRestOfTurn: false,
    cannotAttackRestOfTurn: false
  };
}

function resolveEffectEntry(state: MatchState, entry: SequenceEntry): MatchState {
  const inst = state.cards[entry.sourceInstanceId];
  if (!inst) return state;
  const handler = getCardEffectHandler(inst.definitionCode);
  if (!handler) return state;
  return handler.resolve(state, entry);
}

function hasReactiveMovesInWindow(state: MatchState, playerId: PlayerId): boolean {
  const legal = getLegalMoves(state, playerId);
  return legal.some(
    (d) =>
      d.move.type !== 'PASS_PRIORITY' &&
      d.move.type !== 'SET_BLUFF_MODE' &&
      d.move.type !== 'ACTIVATE_MAP_PATH'
  );
}

function advanceEmptyPriorityIfBluffDisabled(state: MatchState): MatchState {
  let next = state;
  let guard = 0;
  while (
    next.winner === null &&
    next.priority.kind !== 'NONE' &&
    next.priority.kind !== 'DISCARD_TO_LIMIT' &&
    next.priority.kind !== 'TRIGGER_WINDOW' &&
    next.bluffMode[next.priority.holder] === false &&
    guard < 16
  ) {
    if (hasReactiveMovesInWindow(next, next.priority.holder)) {
      break;
    }
    next = passPriorityInternal(next, next.priority.holder);
    guard++;
  }
  return next;
}

function passPriorityInternal(state: MatchState, playerId: PlayerId): MatchState {
  if (state.priority.kind === 'NONE') {
    throw new Error('No open priority window to pass');
  }
  if (state.priority.holder !== playerId) {
    throw new Error(`Player ${playerId} does not hold priority`);
  }

  if (state.priority.kind === 'TRIGGER_WINDOW') {
    return declineHeadPendingPrompt(state, playerId);
  }

  let next = appendLog(state, 'PASS_PRIORITY', playerId);

  if (next.sequence.active) {
    const passedBy = next.sequence.passedBy.includes(playerId)
      ? next.sequence.passedBy
      : [...next.sequence.passedBy, playerId];

    if (passedBy.length < 2) {
      return {
        ...next,
        sequence: { ...next.sequence, passedBy },
        priority: { ...next.priority, holder: opponentOf(playerId) }
      };
    }

    // Both players passed consecutively -> resolve Sequence LIFO
    next = resolveSequenceLIFO(
      { ...next, sequence: { ...next.sequence, passedBy } },
      resolveEffectEntry
    );

    if (next.winner) return next;

    if (next.priority.kind === 'PRE_ATTACK') {
      const prevPowerArea = next.powerArea;
      next = resolvePendingAttack(next);
      next = applyManicaArkTriggers(prevPowerArea, next);
      next = activatePendingPromptWindowIfNeeded(next);
    }

    return next;
  }

  // Closing non-sequence priority window
  const kind = next.priority.kind;
  if (kind === 'PRE_ROLL') {
    return {
      ...next,
      priority: {
        kind: 'NONE',
        holder: next.turnPlayer,
        pendingAttack: null,
        pendingFallIds: [],
        pendingInvokedHeroId: null
      }
    };
  }

  if (kind === 'PHASE_TRANSITION') {
    const targetPhase = next.priority.nextPhase ?? nextTurnPhase(next.phase);
    return enterPhase(next, targetPhase);
  }

  if (kind === 'PRE_ATTACK') {
    const prevPowerArea = next.powerArea;
    next = resolvePendingAttack(next);
    next = applyManicaArkTriggers(prevPowerArea, next);
    return activatePendingPromptWindowIfNeeded(next);
  }

  // POST_ACTION, POST_FALL, TRIGGER_WINDOW -> return to turn player main priority
  return {
    ...next,
    priority: {
      kind: 'NONE',
      holder: next.turnPlayer,
      pendingAttack: null,
      pendingFallIds: [],
      pendingInvokedHeroId: null
    }
  };
}

function completeTurn0SetupAndStartTurn1(state: MatchState, firstPlayer: PlayerId): MatchState {
  let next: MatchState = {
    ...state,
    turnPlayer: firstPlayer,
    priority: {
      ...state.priority,
      holder: firstPlayer
    }
  };
  next = drawCardsWithDeckOutCheck(next, 'p1', 8);
  next = drawCardsWithDeckOutCheck(next, 'p2', 8);
  next = appendLog(next, 'TURN_0_SETUP', firstPlayer);

  next = {
    ...next,
    turnNumber: 1
  };
  next = enterPhase(next, 'DICE');
  return advanceEmptyPriorityIfBluffDisabled(next);
}

export function createMatch(config: MatchConfig): MatchState {
  const v1 = validateDeckRecipe(config.p1Deck);
  if (!v1.valid) throw new Error(`Invalid p1Deck: ${v1.errors.join('; ')}`);
  const v2 = validateDeckRecipe(config.p2Deck);
  if (!v2.valid) throw new Error(`Invalid p2Deck: ${v2.errors.join('; ')}`);

  let rngState = normalizeSeed(config.seed);
  const p1Built = buildPlayerInstances(config.p1Deck, 'p1', 1);
  const p2Built = buildPlayerInstances(config.p2Deck, 'p2', p1Built.nextSeq);

  let p1Deck: string[];
  let p2Deck: string[];
  [p1Deck, rngState] = shuffleSeeded(p1Built.deckIds, rngState);
  [p2Deck, rngState] = shuffleSeeded(p2Built.deckIds, rngState);

  let startingPlayer: PlayerId | undefined = config.startingPlayer;
  let openingRoll: OpeningRollResult | null = null;
  while (!startingPlayer) {
    let r1a: number, r1b: number, r2a: number, r2b: number;
    [r1a, rngState] = rollD6(rngState);
    [r1b, rngState] = rollD6(rngState);
    [r2a, rngState] = rollD6(rngState);
    [r2b, rngState] = rollD6(rngState);
    const sum1 = r1a + r1b;
    const sum2 = r2a + r2b;
    if (sum1 < sum2) {
      startingPlayer = 'p1';
      openingRoll = { p1: [r1a, r1b], p2: [r2a, r2b], winner: 'p1' };
    } else if (sum2 < sum1) {
      startingPlayer = 'p2';
      openingRoll = { p1: [r1a, r1b], p2: [r2a, r2b], winner: 'p2' };
    }
  }

  let state: MatchState = {
    seed: config.seed,
    rngState,
    turnNumber: 0,
    turnPlayer: startingPlayer,
    openingRoll,
    phase: 'TURN_0',
    bluffMode: {
      p1: config.bluffMode?.p1 ?? true,
      p2: config.bluffMode?.p2 ?? true
    },
    players: {
      p1: emptyPlayerState('p1', p1Deck),
      p2: emptyPlayerState('p2', p2Deck)
    },
    cards: { ...p1Built.instances, ...p2Built.instances },
    powerArea: [{ stack: [] }, { stack: [] }],
    dice: {
      rolledThisTurn: false,
      redValue: 0,
      blueValue: 0,
      redRemovedFromArea: false,
      blueRemovedFromArea: false,
      redLimitCleared: false,
      invocationsUsed: 0,
      preRollAlignerPending: false
    },
    sequence: {
      active: false,
      unrespondable: false,
      entries: [],
      passedBy: []
    },
    priority: {
      kind: 'NONE',
      holder: startingPlayer,
      pendingAttack: null,
      pendingFallIds: [],
      pendingInvokedHeroId: null
    },
    pendingPrompts: [],
    returnPriorityAfterPrompts: null,
    winner: null,
    winReason: null,
    log: [],
    nextIdSeq: p2Built.nextSeq,
    fallenInBattleHistory: [],
    nextTurnFlags: {
      activeModifiersUntilEndOfTurn: [],
      combatDrawOnFallByPlayer: { p1: false, p2: false },
      drawPerOpponentInvokeByPlayer: { p1: 0, p2: 0 },
      onlyOneAttackerIfMultiAttackUsedByPlayer: { p1: false, p2: false },
      adarmaSearchOnPowerUpByPlayer: { p1: false, p2: false },
      magesWordUsedThisTurnByPlayer: { p1: false, p2: false },
      opponentInvokedCountByPlayer: { p1: 0, p2: 0 },
      energyInMotionActiveByPlayer: { p1: false, p2: false },
      amazonicaDefeatedHeroThisTurnByPlayer: { p1: false, p2: false }
    }
  };

  if (config.deferOpeningChoice && !config.startingPlayer) {
    return state;
  }

  return completeTurn0SetupAndStartTurn1(state, startingPlayer);
}

export function applyMove(state: MatchState, playerId: PlayerId, move: Move): MatchState {
  if (move.type === 'SET_BLUFF_MODE') {
    const updated: MatchState = {
      ...state,
      bluffMode: { ...state.bluffMode, [playerId]: move.enabled }
    };
    return advanceEmptyPriorityIfBluffDisabled(updated);
  }

  if (state.winner !== null) {
    throw new Error(`Match already ended (${state.winner}: ${state.winReason})`);
  }

  if (move.type === 'SURRENDER') {
    const winner = opponentOf(playerId);
    const next: MatchState = {
      ...state,
      winner,
      winReason: 'SURRENDER',
      priority: {
        kind: 'NONE',
        holder: winner,
        pendingAttack: null,
        pendingFallIds: [],
        pendingInvokedHeroId: null
      },
      pendingPrompts: []
    };
    return appendLog(next, 'SURRENDER', playerId);
  }

  if (move.type === 'CHOOSE_FIRST_PLAYER') {
    if (state.phase !== 'TURN_0') {
      throw new Error('CHOOSE_FIRST_PLAYER is only valid during TURN_0');
    }
    if (state.turnPlayer !== playerId) {
      throw new Error(`Player ${playerId} did not win the opening roll`);
    }
    const logged = appendLog(state, 'CHOOSE_FIRST_PLAYER', playerId, {
      firstPlayer: move.firstPlayer
    });
    return completeTurn0SetupAndStartTurn1(logged, move.firstPlayer);
  }

  if (state.phase === 'TURN_0') {
    throw new Error('Must choose first player before performing Turn 1 actions');
  }

  if (move.type === 'PASS_PRIORITY') {
    const next = passPriorityInternal(state, playerId);
    return advanceEmptyPriorityIfBluffDisabled(next);
  }

  if (move.type === 'DISCARD_CARDS') {
    const next = discardCardsForHandLimit(state, playerId, move.cardInstanceIds);
    return advanceEmptyPriorityIfBluffDisabled(next);
  }

  if (move.type === 'RESOLVE_PENDING_PROMPT') {
    const next = resolveHeadPendingPrompt(state, playerId, move);
    const logged = appendLog(next, 'RESOLVE_PENDING_PROMPT', playerId, {
      cardInstanceId: move.cardInstanceId
    });
    return advanceEmptyPriorityIfBluffDisabled(logged);
  }

  if (move.type === 'ACTIVATE_ARK_ALIGNER') {
    if (state.turnPlayer !== playerId || state.priority.kind !== 'NONE' || state.sequence.active) {
      throw new Error('Can only return Paths of Destiny from Ark on your open priority');
    }
    if (state.phase === 'END_OF_TURN') {
      throw new Error('Aligners cannot be activated during End of Turn');
    }
    const p = state.players[playerId];
    if (!p.ark.includes(move.cardInstanceId)) {
      throw new Error('Aligner must be in your Ark');
    }
    if (getCardDefinition(state.cards[move.cardInstanceId]!.definitionCode).code !== 'MAWIEN0033') {
      throw new Error('Selected Ark card cannot return itself to hand');
    }
    if (!p.hand.includes(move.discardInstanceId)) {
      throw new Error('Must discard 1 card from your hand');
    }
    let next = discardCardByEffect(state, move.discardInstanceId);
    if (next.winner) return next;
    const pAfter = next.players[playerId];
    next = {
      ...next,
      players: {
        ...next.players,
        [playerId]: {
          ...pAfter,
          ark: removeById(pAfter.ark, move.cardInstanceId),
          hand: pushTop(pAfter.hand, move.cardInstanceId)
        }
      },
      priority: {
        kind: 'POST_ACTION',
        holder: opponentOf(playerId),
        pendingAttack: null,
        pendingFallIds: [],
        pendingInvokedHeroId: null
      }
    };
    next = appendLog(next, 'ACTIVATE_ARK_ALIGNER', playerId, {
      cardInstanceId: move.cardInstanceId,
      discardInstanceId: move.discardInstanceId
    });
    return advanceEmptyPriorityIfBluffDisabled(next);
  }

  if (move.type === 'ACTIVATE_MAP_PATH') {
    const isPriorityHolder =
      state.priority.kind === 'NONE'
        ? state.turnPlayer === playerId
        : state.priority.holder === playerId;
    if (!isPriorityHolder || state.sequence.active) {
      throw new Error('Cannot activate Hero Map without holding Sequence-initiating priority');
    }
    let next = resolveMapPath(state, playerId, move.pathId, move.targetInstanceId);
    next = appendLog(next, 'ACTIVATE_MAP_PATH', playerId, { pathId: move.pathId });
    const preservedPriority =
      state.priority.kind === 'PHASE_TRANSITION' || state.priority.kind === 'PRE_ATTACK'
        ? {
            ...state.priority,
            holder: opponentOf(playerId),
            pendingInvokedHeroId: null
          }
        : {
            kind: 'POST_ACTION' as const,
            holder: opponentOf(playerId),
            pendingAttack: null,
            pendingFallIds: [],
            pendingInvokedHeroId: null
          };
    next = {
      ...next,
      priority: preservedPriority
    };
    return advanceEmptyPriorityIfBluffDisabled(next);
  }

  if (move.type === 'ACTIVATE_POWER_AREA_CARD') {
    const isPriorityHolder =
      state.priority.kind === 'NONE'
        ? state.turnPlayer === playerId
        : state.priority.holder === playerId;
    if (!isPriorityHolder) throw new Error('Player does not hold priority');

    const inst = state.cards[move.cardInstanceId];
    const inHand = !!inst && state.players[playerId].hand.includes(move.cardInstanceId);
    const slotStack = state.powerArea[move.slotIndex]?.stack ?? [];
    const isTopInPowerArea =
      !inHand &&
      !!inst &&
      slotStack[slotStack.length - 1] === move.cardInstanceId &&
      inst.commanderId === playerId;
    if (!inst || (!inHand && !isTopInPowerArea)) {
      throw new Error('Card must be in player hand or active on top of your Power Area slot');
    }
    const def = getCardDefinition(inst.definitionCode);
    if (!def.alphaImplemented) {
      throw new Error(`Card ${def.code} (${def.name}) is not implemented in Alpha subset`);
    }
    if (isTopInPowerArea) {
      if (!def.isPermanent || def.code !== 'AMFOIT0008') {
        throw new Error(`${def.name} cannot be ignited again from the Power Area`);
      }
      if (state.sequence.active) {
        throw new Error(`${def.name} cannot ignite its once-per-turn effect during an active Sequence`);
      }
      if (inst.skillUsedThisTurn) {
        throw new Error(`${def.name} has already used its once-per-turn effect this turn`);
      }
    }
    if (def.category === 'ALIGNER' && state.phase === 'END_OF_TURN') {
      throw new Error('Aligners cannot be activated during End of Turn');
    }
    if (state.phase === 'END_OF_TURN' && def.category !== 'POWER_UP') {
      throw new Error('Only Power-ups may be activated during End of Turn');
    }

    if (inHand) {
      const slotCheck = canPlaceInPowerAreaSlot(state, playerId, move.cardInstanceId, move.slotIndex);
      if (!slotCheck.ok) throw new Error(slotCheck.reason);
    }

    const handler = getCardEffectHandler(def.code);
    if (handler && !handler.canActivate(state, playerId, move.cardInstanceId, move.targets)) {
      throw new Error(`Activation conditions not met for ${def.name}`);
    }

    let next = inHand ? placeCardIntoPowerArea(state, playerId, move.cardInstanceId, move.slotIndex) : state;
    const usedOnActivation =
      isTopInPowerArea ||
      (def.code === 'AMFOIT0008' && (move.targets?.discardInstanceIds?.length ?? 0) > 0);
    if (usedOnActivation) {
      next = {
        ...next,
        cards: {
          ...next.cards,
          [move.cardInstanceId]: {
            ...next.cards[move.cardInstanceId]!,
            skillUsedThisTurn: true
          }
        }
      };
    }
    const entry: SequenceEntry = {
      id: `seq_${next.nextIdSeq}`,
      sourceInstanceId: move.cardInstanceId,
      activatingPlayerId: playerId,
      kind: def.category === 'ALIGNER' ? 'ALIGNER' : 'POWER_UP',
      targets: { ...move.targets, powerSlotIndex: move.slotIndex },
      negated: false
    };

    next = {
      ...next,
      nextIdSeq: next.nextIdSeq + 1,
      sequence: {
        active: true,
        unrespondable: false,
        entries: [...next.sequence.entries, entry],
        passedBy: []
      },
      priority: {
        ...next.priority,
        kind: next.priority.kind === 'NONE' ? 'POST_ACTION' : next.priority.kind,
        holder: opponentOf(playerId)
      }
    };
    next = appendLog(next, 'ACTIVATE_POWER_AREA_CARD', playerId, { code: def.code, slotIndex: move.slotIndex });
    return advanceEmptyPriorityIfBluffDisabled(next);
  }

  if (move.type === 'ACTIVATE_HERO_SKILL') {
    const isPriorityHolder =
      state.priority.kind === 'NONE'
        ? state.turnPlayer === playerId
        : state.priority.holder === playerId;
    if (!isPriorityHolder) throw new Error('Player does not hold priority');
    if (state.sequence.active) {
      throw new Error('Hero Skills cannot respond to an already active Sequence (Rulebook 13.2)');
    }
    if (state.phase !== 'INVOCATION' && state.phase !== 'BATTLE' && state.phase !== 'RESPITE') {
      throw new Error(`Hero Skills cannot be activated during ${state.phase}`);
    }

    const inst = state.cards[move.cardInstanceId];
    if (!inst) throw new Error('Unknown card instance');
    const def = getCardDefinition(inst.definitionCode);
    if (def.category !== 'HERO' || !def.hasSkill || !def.alphaImplemented) {
      throw new Error(`Card ${def.code} does not have an Alpha Hero Skill`);
    }
    if (inst.skillsNegatedUntilTurnEnd) {
      throw new Error(`${def.name}'s Skills are negated until End of Turn`);
    }

    if (def.skillZone === 'HAND') {
      if (!state.players[playerId].hand.includes(move.cardInstanceId)) {
        throw new Error('Hand Skill must be activated from hand');
      }
    } else if (def.skillZone === 'ARENA') {
      const loc = findHeroLocation(state, move.cardInstanceId);
      if (!loc || loc.playerId !== playerId || !loc.isAlpha) {
        throw new Error('Arena Skill requires Hero to be an Alpha Hero you command');
      }
    } else if (def.skillZone === 'ARK') {
      if (!state.players[playerId].ark.includes(move.cardInstanceId)) {
        throw new Error('Ark Skill requires Hero to be in your Ark');
      }
    }

    const handler = getCardEffectHandler(def.code);
    if (!handler || !handler.canActivate(state, playerId, move.cardInstanceId, move.targets)) {
      throw new Error(`Activation conditions not met for ${def.name}`);
    }

    let next: MatchState = {
      ...state,
      nextIdSeq: state.nextIdSeq + 1,
      cards: {
        ...state.cards,
        [move.cardInstanceId]: {
          ...inst,
          skillUsedThisTurn: true
        }
      },
      sequence: {
        active: true,
        unrespondable: false,
        entries: [
          {
            id: `seq_${state.nextIdSeq}`,
            sourceInstanceId: move.cardInstanceId,
            activatingPlayerId: playerId,
            kind: 'HERO_SKILL',
            targets: move.targets ?? {},
            negated: false
          }
        ],
        passedBy: []
      },
      priority: {
        ...state.priority,
        kind: state.priority.kind === 'NONE' ? 'POST_ACTION' : state.priority.kind,
        holder: opponentOf(playerId)
      }
    };
    next = appendLog(next, 'ACTIVATE_HERO_SKILL', playerId, { code: def.code });
    return advanceEmptyPriorityIfBluffDisabled(next);
  }

  if (move.type === 'REPAIR_COLUMN') {
    if (state.turnPlayer !== playerId || state.priority.kind !== 'NONE') {
      throw new Error('Can only repair a Discontinuous Column on your open priority');
    }
    const next = repairDiscontinuousColumn(state, playerId, move.cardInstanceId, move.columnIndex);
    return appendLog(next, 'REPAIR_COLUMN', playerId, { columnIndex: move.columnIndex });
  }

  // Remaining moves require turn player with priority.kind === 'NONE'
  if (state.turnPlayer !== playerId || state.priority.kind !== 'NONE' || state.sequence.active) {
    throw new Error('Action only allowed when turn player holds open priority');
  }

  if (move.type === 'ROLL_DICE') {
    if (state.phase !== 'DICE' || state.dice.rolledThisTurn) {
      throw new Error('Dice can only be rolled once during Dice Phase');
    }
    const hadPreRollRed = state.dice.preRollAlignerPending;
    const isReroll = Boolean(state.dice.rerollPending);
    let next = rollTurnDice(state);
    if (isReroll) {
      next = {
        ...next,
        dice: {
          ...next.dice,
          redLimitCleared: state.dice.redLimitCleared,
          invocationsUsed: state.dice.invocationsUsed
        }
      };
    }
    if (hadPreRollRed) {
      next = {
        ...next,
        dice: { ...next.dice, redValue: 1, redRemovedFromArea: false, preRollAlignerPending: false }
      };
    }
    next = appendLog(next, 'ROLL_DICE', playerId, {
      red: next.dice.redValue,
      blue: next.dice.blueValue
    });
    if (!isReroll) {
      next = drawCardsWithDeckOutCheck(next, playerId, 1);
      if (next.winner) return next;
    }

    // Rulebook 13.1 Table 2: Challenger gets priority after drawing in Dice Phase
    next = {
      ...next,
      priority: {
        kind: 'POST_ACTION',
        holder: opponentOf(playerId),
        pendingAttack: null,
        pendingFallIds: [],
        pendingInvokedHeroId: null
      }
    };
    return advanceEmptyPriorityIfBluffDisabled(next);
  }

  if (move.type === 'INVOKE_HERO') {
    if (state.phase !== 'INVOCATION' && state.phase !== 'RESPITE') {
      throw new Error(`Normal Invocations not allowed in ${state.phase}`);
    }
    if (!state.players[playerId].hand.includes(move.cardInstanceId)) {
      throw new Error('Hero must be in your hand');
    }
    const check = canInvokeIntoColumn(state, playerId, move.cardInstanceId, move.columnIndex, {
      subjectToDice: true,
      sourceZone: 'HAND'
    });
    if (!check.ok) throw new Error(check.reason);

    const prevPowerArea = state.powerArea;
    let next = placeHeroIntoColumn(
      state,
      playerId,
      move.cardInstanceId,
      move.columnIndex,
      { subjectToDice: true, sourceZone: 'HAND' },
      sendToOwnerArk
    );
    next = applyManicaArkTriggers(prevPowerArea, next);
    next = appendLog(next, 'INVOKE_HERO', playerId, {
      cardInstanceId: move.cardInstanceId,
      columnIndex: move.columnIndex
    });

    // Rulebook 7.1: Lv8 Win Condition ends Challenge immediately before response window
    if (next.winner) return next;

    next = maybeEnqueueMagesWordPrompt(next, playerId, move.cardInstanceId);
    next = activatePendingPromptWindowIfNeeded(next, {
      kind: 'POST_ACTION',
      holder: opponentOf(playerId),
      pendingAttack: null,
      pendingFallIds: [],
      pendingInvokedHeroId: move.cardInstanceId
    });
    return advanceEmptyPriorityIfBluffDisabled(next);
  }

  if (move.type === 'DECLARE_ATTACK') {
    const check = canDeclareAttack(state, playerId, move.attackerInstanceId, move.targetInstanceId);
    if (!check.ok) throw new Error(check.reason);

    const attacker = state.cards[move.attackerInstanceId]!;
    const attackerDef = getCardDefinition(attacker.definitionCode);
    const triggersMultiAttackLock =
      attackerDef.code === 'GLHEIT0025' &&
      !attacker.skillsNegatedUntilTurnEnd &&
      attacker.attackedCountThisTurn >= 1;
    let next: MatchState = {
      ...state,
      cards: {
        ...state.cards,
        [move.attackerInstanceId]: {
          ...attacker,
          attackedCountThisTurn: attacker.attackedCountThisTurn + 1
        }
      },
      players: {
        ...state.players,
        [playerId]: {
          ...state.players[playerId],
          hasAttackedThisTurn: true
        }
      },
      nextTurnFlags: triggersMultiAttackLock
        ? {
            ...state.nextTurnFlags,
            onlyOneAttackerIfMultiAttackUsedByPlayer: {
              ...state.nextTurnFlags.onlyOneAttackerIfMultiAttackUsedByPlayer,
              [playerId]: true
            }
          }
        : state.nextTurnFlags,
      priority: {
        kind: 'PRE_ATTACK',
        holder: opponentOf(playerId),
        pendingAttack: {
          attackerId: move.attackerInstanceId,
          defenderId: move.targetInstanceId
        },
        pendingFallIds: [],
        pendingInvokedHeroId: null
      }
    };
    next = appendLog(next, 'DECLARE_ATTACK', playerId, {
      attacker: move.attackerInstanceId,
      target: move.targetInstanceId
    });
    return advanceEmptyPriorityIfBluffDisabled(next);
  }

  if (move.type === 'ADVANCE_PHASE') {
    if (state.phase === 'DICE' && !state.dice.rolledThisTurn) {
      throw new Error('Must roll dice before leaving Dice Phase');
    }
    if (state.phase === 'BATTLE') {
      const oppAlphas = getAlphaHeroesOf(state, opponentOf(playerId));
      for (const attackerId of getAlphaHeroesOf(state, playerId)) {
        const inst = state.cards[attackerId];
        if (!inst?.mustAttackThisTurn || inst.attackedCountThisTurn > 0) continue;
        const hasLegalAttack = oppAlphas.some((tid) => canDeclareAttack(state, playerId, attackerId, tid).ok);
        if (hasLegalAttack) {
          throw new Error(`${getCardDefinition(inst.definitionCode).name} must attack this turn`);
        }
      }
    }
    const targetPhase = nextTurnPhase(state.phase);
    let next: MatchState = {
      ...state,
      priority: {
        kind: 'PHASE_TRANSITION',
        holder: opponentOf(playerId),
        pendingAttack: null,
        pendingFallIds: [],
        pendingInvokedHeroId: null,
        nextPhase: targetPhase
      }
    };
    next = appendLog(next, 'ADVANCE_PHASE', playerId, { targetPhase });
    return advanceEmptyPriorityIfBluffDisabled(next);
  }

  throw new Error(`Unsupported move type: ${(move as Move).type}`);
}

export function getLegalMoves(state: MatchState, playerId: PlayerId): LegalMoveDescriptor[] {
  const view = getPlayerView(state, playerId);
  const base = getLegalMovesForView(view);

  // Also include CardEffectHandler moves when in priority windows (e.g. Lacertus, Makarunga, Arena/Hand Skills, Power-ups)
  if (state.winner !== null) return [];
  if (state.phase === 'TURN_0') return base;
  const isHolder =
    state.priority.kind === 'NONE'
      ? state.turnPlayer === playerId
      : state.priority.holder === playerId;
  if (!isHolder || state.priority.kind === 'DISCARD_TO_LIMIT') return base;

  if (state.priority.kind === 'TRIGGER_WINDOW') {
    const head = state.pendingPrompts[0];
    if (!head || head.playerId !== playerId) return [];
    const promptMoves: LegalMoveDescriptor[] = [];
    if (head.kind === 'OPTIONAL_DRAW') {
      promptMoves.push({
        move: { type: 'RESOLVE_PENDING_PROMPT' },
        label: head.promptLabel
      });
    } else {
      for (const cid of getPromptCandidateCards(state, head)) {
        const def = getCardDefinition(state.cards[cid]!.definitionCode);
        if (head.kind === 'INVOKE_FROM_DECK') {
          for (const colIdx of getPromptCandidateColumns(state, head, cid)) {
            promptMoves.push({
              move: { type: 'RESOLVE_PENDING_PROMPT', cardInstanceId: cid, columnIndex: colIdx },
              label: `${head.promptLabel} → ${def.name} (Col ${colIdx + 1})`
            });
          }
        } else {
          promptMoves.push({
            move: { type: 'RESOLVE_PENDING_PROMPT', cardInstanceId: cid },
            label: `${head.promptLabel} → ${def.name}`
          });
        }
      }
    }
    if (head.optional) {
      promptMoves.push({ move: { type: 'PASS_PRIORITY' }, label: 'Done / Decline' });
    }
    return promptMoves;
  }

  const existingKeys = new Set(base.map((d) => canonicalMoveKey(d.move)));

  // Check Hand & Arena Skills if no Sequence is active
  if (!state.sequence.active && (state.phase === 'INVOCATION' || state.phase === 'BATTLE' || state.phase === 'RESPITE')) {
    const p = state.players[playerId];
    const candidates = [
      ...p.hand,
      ...p.columns.flatMap((c) => (c.cards.length > 0 ? [c.cards[c.cards.length - 1]!] : []))
    ];
    for (const id of candidates) {
      const inst = state.cards[id]!;
      const def = getCardDefinition(inst.definitionCode);
      if (def.category !== 'HERO' || !def.hasSkill || !def.alphaImplemented) continue;
      if (def.skillZone === 'HAND' && !p.hand.includes(id)) continue;
      if (def.skillZone === 'ARENA' && !findHeroLocation(state, id)?.isAlpha) continue;
      const handler = getCardEffectHandler(def.code);
      if (!handler || !handler.canActivate(state, playerId, id)) continue;
      for (const targets of handler.enumerateTargets(state, playerId, id)) {
        const move: Move = { type: 'ACTIVATE_HERO_SKILL', cardInstanceId: id, targets };
        const key = canonicalMoveKey(move);
        if (!existingKeys.has(key)) {
          existingKeys.add(key);
          base.push({
            move,
            label: describeMoveTargets(state, `Activate ${def.name} Skill`, targets)
          });
        }
      }
    }
  }

  // Check Hand Power-ups & Aligners (Aligners allowed in DICE, INVOCATION, BATTLE, RESPITE; forbidden in END_OF_TURN or active Sequence)
  for (const id of state.players[playerId].hand) {
    const inst = state.cards[id]!;
    const def = getCardDefinition(inst.definitionCode);
    if ((def.category !== 'POWER_UP' && def.category !== 'ALIGNER') || !def.alphaImplemented) continue;
    if (def.category === 'ALIGNER' && (state.phase === 'END_OF_TURN' || state.sequence.active)) continue;
    if (state.sequence.active && def.isPermanent) continue;
    const handler = getCardEffectHandler(def.code);
    if (!handler || !handler.canActivate(state, playerId, id)) continue;
    const requiredSlot =
      state.sequence.active && state.sequence.entries[state.sequence.entries.length - 1]?.targets.powerSlotIndex !== undefined
        ? state.sequence.entries[state.sequence.entries.length - 1]!.targets.powerSlotIndex!
        : undefined;
    const slotIndex =
      requiredSlot !== undefined
        ? requiredSlot
        : ([0, 1] as const).find((s) => canPlaceInPowerAreaSlot(state, playerId, id, s).ok);
    if (slotIndex === undefined || !canPlaceInPowerAreaSlot(state, playerId, id, slotIndex).ok) continue;
    for (const targets of handler.enumerateTargets(state, playerId, id)) {
      const move: Move = {
        type: 'ACTIVATE_POWER_AREA_CARD',
        cardInstanceId: id,
        slotIndex,
        targets: { ...targets, powerSlotIndex: slotIndex }
      };
      const key = canonicalMoveKey(move);
      if (!existingKeys.has(key)) {
        existingKeys.add(key);
        base.push({
          move,
          label: describeMoveTargets(state, `Activate ${def.name}`, targets)
        });
      }
    }
  }

  // Active Permanent Power-ups in Power Area (1/turn ignition, e.g. AMFOIT0008 Amazonica Order)
  if (!state.sequence.active) {
    for (const slotIndex of [0, 1] as const) {
      const topId = state.powerArea[slotIndex].stack[state.powerArea[slotIndex].stack.length - 1];
      if (!topId) continue;
      const inst = state.cards[topId];
      if (!inst || inst.commanderId !== playerId || inst.skillUsedThisTurn) continue;
      const def = getCardDefinition(inst.definitionCode);
      if (!def.isPermanent || def.code !== 'AMFOIT0008') continue;
      const handler = getCardEffectHandler(def.code);
      if (!handler || !handler.canActivate(state, playerId, topId)) continue;
      for (const targets of handler.enumerateTargets(state, playerId, topId)) {
        if (!targets.discardInstanceIds?.length) continue;
        const move: Move = {
          type: 'ACTIVATE_POWER_AREA_CARD',
          cardInstanceId: topId,
          slotIndex,
          targets: { ...targets, powerSlotIndex: slotIndex }
        };
        const key = canonicalMoveKey(move);
        if (!existingKeys.has(key)) {
          existingKeys.add(key);
          base.push({
            move,
            label: describeMoveTargets(state, `Power Area: ${def.name}`, targets)
          });
        }
      }
    }
  }

  // Enumerate all eligible Hero's Map targets (q1-q4) during Invocation / Respite open priority (on either player's turn per Rulebook 13.1 & 13.5.1)
  if (!state.sequence.active) {
    for (const pathId of ALL_MAP_PATHS) {
      if (!canActivateMapPath(state, playerId, pathId).ok) continue;
      const meta = MAP_QUADRANT_META[pathId];
      for (const targetId of getMapEligibleTargets(state, playerId, pathId)) {
        const targetDef = getCardDefinition(state.cards[targetId]!.definitionCode);
        const move: Move = { type: 'ACTIVATE_MAP_PATH', pathId, targetInstanceId: targetId };
        const key = canonicalMoveKey(move);
        if (!existingKeys.has(key)) {
          existingKeys.add(key);
          base.push({
            move,
            label: `Map (${meta.quadrantCode}): ${meta.title} → ${targetDef.name}`
          });
        }
      }
    }
  }

  // Ark Aligner ignition: The Paths of Destiny (MAWIEN0033)
  if (
    state.turnPlayer === playerId &&
    state.priority.kind === 'NONE' &&
    !state.sequence.active &&
    state.phase !== 'END_OF_TURN'
  ) {
    const p = state.players[playerId];
    for (const arkId of p.ark) {
      const def = getCardDefinition(state.cards[arkId]!.definitionCode);
      if (def.code !== 'MAWIEN0033') continue;
      for (const discardId of p.hand) {
        const dDef = getCardDefinition(state.cards[discardId]!.definitionCode);
        const move: Move = {
          type: 'ACTIVATE_ARK_ALIGNER',
          cardInstanceId: arkId,
          discardInstanceId: discardId
        };
        const key = canonicalMoveKey(move);
        if (!existingKeys.has(key)) {
          existingKeys.add(key);
          base.push({
            move,
            label: `Ark (${def.name}): Discard ${dDef.name} → Return to Hand`
          });
        }
      }
    }
  }

  return base;
}

export { chooseAIMove, getEffectiveForce, getLegalMovesForView, getPlayerView };

function canonicalMoveKey(value: unknown): string {
  if (Array.isArray(value)) {
    return `[${value.map((v) => canonicalMoveKey(v)).join(',')}]`;
  }
  if (value && typeof value === 'object') {
    const entries = Object.entries(value as Record<string, unknown>)
      .filter(([, v]) => v !== undefined)
      .sort(([a], [b]) => a.localeCompare(b));
    return `{${entries.map(([k, v]) => `${JSON.stringify(k)}:${canonicalMoveKey(v)}`).join(',')}}`;
  }
  return JSON.stringify(value);
}

function describeMoveTargets(state: MatchState, baseLabel: string, targets?: EffectTargets): string {
  if (!targets) return baseLabel;
  const parts: string[] = [];
  if (targets.targetCardInstanceId && state.cards[targets.targetCardInstanceId]) {
    const tDef = getCardDefinition(state.cards[targets.targetCardInstanceId]!.definitionCode);
    parts.push(tDef.name);
  }
  if (targets.declaredCardCode) {
    parts.push(`Declare ${getCardDefinition(targets.declaredCardCode).name}`);
  }
  if (targets.discardInstanceIds && targets.discardInstanceIds.length > 0) {
    const names = targets.discardInstanceIds
      .map((did) => state.cards[did] && getCardDefinition(state.cards[did]!.definitionCode).name)
      .filter(Boolean);
    if (names.length > 0) parts.push(`Discard ${names.join(' + ')}`);
  }
  if (targets.selectedColumnIndices) {
    parts.push(`Cols ${targets.selectedColumnIndices.map((c) => c + 1).join('+')}`);
  }
  if (targets.columnIndex !== undefined) {
    parts.push(`Col ${targets.columnIndex + 1}`);
  }
  if (targets.dieTarget) {
    parts.push(
      `${targets.dieTarget}${
        targets.setValue !== undefined
          ? `=${targets.setValue}`
          : targets.dieDelta !== undefined
            ? ` ${targets.dieDelta > 0 ? `+${targets.dieDelta}` : targets.dieDelta}`
            : ''
      }`
    );
  }
  if (targets.selectedInstanceIds && targets.selectedInstanceIds.length > 0) {
    const names = targets.selectedInstanceIds
      .map((sid) => state.cards[sid] && getCardDefinition(state.cards[sid]!.definitionCode).name)
      .filter(Boolean);
    if (names.length > 0) parts.push(names.join(' + '));
  }
  return parts.length > 0 ? `${baseLabel} → ${parts.join(' · ')}` : baseLabel;
}
