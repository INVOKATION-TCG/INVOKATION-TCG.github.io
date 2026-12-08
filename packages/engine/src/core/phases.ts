import { getCardDefinition } from '../data/catalog.js';
import type { MatchState, PlayerId, TurnPhase } from '../types.js';
import { drawTop, pushTop, removeById } from './collections.js';
import { opponentOf, recomputeAuras } from './columns.js';
import { snapshotBattleAlphas } from './combat.js';
import { createInitialDiceState } from './dice.js';
import { sendToOwnerArk } from './ownership.js';

export function nextTurnPhase(phase: TurnPhase): TurnPhase {
  switch (phase) {
    case 'TURN_0':
      return 'DICE';
    case 'DICE':
      return 'INVOCATION';
    case 'INVOCATION':
      return 'BATTLE';
    case 'BATTLE':
      return 'RESPITE';
    case 'RESPITE':
      return 'END_OF_TURN';
    case 'END_OF_TURN':
      return 'DICE';
  }
}

export function drawCardsWithDeckOutCheck(
  state: MatchState,
  playerId: PlayerId,
  count: number
): MatchState {
  if (count <= 0) return state;
  const player = state.players[playerId];
  const drawn = drawTop(player.deck, count);
  if (!drawn) {
    return {
      ...state,
      winner: opponentOf(playerId),
      winReason: 'DECK_OUT',
      priority: {
        kind: 'NONE',
        holder: playerId,
        pendingAttack: null,
        pendingFallIds: [],
        pendingInvokedHeroId: null
      }
    };
  }

  return {
    ...state,
    players: {
      ...state.players,
      [playerId]: {
        ...player,
        deck: drawn.rest,
        hand: [...player.hand, ...drawn.drawn]
      }
    }
  };
}

export function enterPhase(state: MatchState, phase: TurnPhase): MatchState {
  let next: MatchState = {
    ...state,
    phase,
    priority: {
      kind: 'NONE',
      holder: state.turnPlayer,
      pendingAttack: null,
      pendingFallIds: [],
      pendingInvokedHeroId: null
    }
  };

  if (phase === 'DICE') {
    next = {
      ...next,
      dice: createInitialDiceState(),
      priority: {
        kind: 'PRE_ROLL',
        holder: opponentOf(next.turnPlayer),
        pendingAttack: null,
        pendingFallIds: [],
        pendingInvokedHeroId: null
      }
    };
  } else if (phase === 'BATTLE') {
    next = snapshotBattleAlphas(next);
  } else if (phase === 'END_OF_TURN') {
    next = processEndOfTurn(next);
  }

  return next;
}

export function processEndOfTurn(state: MatchState): MatchState {
  let next = state;
  for (const pid of ['p1', 'p2'] as const) {
    if (next.nextTurnFlags.energyInMotionActiveByPlayer[pid]) {
      const count = next.nextTurnFlags.opponentInvokedCountByPlayer[pid];
      if (count > 0) {
        next = drawCardsWithDeckOutCheck(next, pid, count);
        if (next.winner) return next;
      }
    }
  }
  const turnPlayer = next.turnPlayer;
  const p = next.players[turnPlayer];

  // Rulebook 3.3.5 + 10.1.1: If > 11 cards in hand, player must discard down to 11
  if (p.hand.length > 11) {
    return {
      ...next,
      phase: 'END_OF_TURN',
      priority: {
        kind: 'DISCARD_TO_LIMIT',
        holder: turnPlayer,
        pendingAttack: null,
        pendingFallIds: [],
        pendingInvokedHeroId: null
      }
    };
  }

  return finalizeTurnEndAndStartNextTurn(next);
}

export function discardCardsForHandLimit(
  state: MatchState,
  playerId: PlayerId,
  cardInstanceIds: string[]
): MatchState {
  if (state.priority.kind !== 'DISCARD_TO_LIMIT' || state.priority.holder !== playerId) {
    throw new Error('Not in discard-to-limit window');
  }
  const p = state.players[playerId];
  const required = p.hand.length - 11;
  if (cardInstanceIds.length !== required) {
    throw new Error(`Must discard exactly ${required} cards (received ${cardInstanceIds.length})`);
  }
  const unique = new Set(cardInstanceIds);
  if (unique.size !== cardInstanceIds.length) {
    throw new Error('Duplicate cards in discard selection');
  }

  let next = state;
  for (const id of cardInstanceIds) {
    if (!next.players[playerId].hand.includes(id)) {
      throw new Error(`Card ${id} is not in player hand`);
    }
    next = sendToOwnerArk(next, id);
  }

  return finalizeTurnEndAndStartNextTurn(next);
}

export function finalizeTurnEndAndStartNextTurn(state: MatchState): MatchState {
  // Expire UNTIL_END_OF_TURN modifiers, turn locks, skillsNegatedUntilTurnEnd, cannotAttackThisTurn
  const updatedCards = { ...state.cards };
  for (const [id, inst] of Object.entries(updatedCards)) {
    updatedCards[id] = {
      ...inst,
      attackedCountThisTurn: 0,
      wasAlphaAtBattleStart: false,
      cannotAttackThisTurn: false,
      mustAttackThisTurn: false,
      cannotBeAttackedThisTurn: false,
      cannotFallInBattleRemaining:
        getCardDefinition(inst.definitionCode).category === 'HERO' &&
        inst.attachedPowerUpIds.some((pid) => state.cards[pid]?.definitionCode === 'GLHEIT0034')
          ? 1
          : 0,
      skillUsedThisTurn: false,
      skillsNegatedUntilTurnEnd: false,
      forceModifiers: inst.forceModifiers.filter((m) => m.duration !== 'UNTIL_END_OF_TURN')
    };
  }

  const nextPlayer = opponentOf(state.turnPlayer);
  const resetPlayer = (pid: PlayerId) => ({
    ...state.players[pid],
    mapPathsUsedThisTurn: 0,
    hasInvokedThisTurn: false,
    hasAttackedThisTurn: false,
    cannotInvokeRestOfTurn: false,
    cannotAttackRestOfTurn: false,
    columns: [
      { ...state.players[pid].columns[0], lockedForInvocationsThisTurn: false },
      { ...state.players[pid].columns[1], lockedForInvocationsThisTurn: false },
      { ...state.players[pid].columns[2], lockedForInvocationsThisTurn: false }
    ] as typeof state.players[PlayerId]['columns']
  });

  const cleaned: MatchState = {
    ...state,
    turnNumber: state.turnNumber + 1,
    turnPlayer: nextPlayer,
    cards: updatedCards,
    fallenInBattleHistory: state.fallenInBattleHistory.filter(
      (entry) => state.turnNumber + 1 - entry.fallenTurn <= 1
    ),
    players: {
      p1: resetPlayer('p1'),
      p2: resetPlayer('p2')
    },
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

  return enterPhase(recomputeAuras(cleaned), 'DICE');
}

export function moveCardFromHandToDeckAndShuffle(
  state: MatchState,
  playerId: PlayerId,
  cardId: string
): MatchState {
  const p = state.players[playerId];
  return {
    ...state,
    players: {
      ...state.players,
      [playerId]: {
        ...p,
        hand: removeById(p.hand, cardId),
        deck: pushTop(p.deck, cardId)
      }
    }
  };
}
