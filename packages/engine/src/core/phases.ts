import { getCardDefinition } from '../data/catalog.js';
import type { MatchState, PlayerId, TurnPhase } from '../types.js';
import { drawTop, pushTop, removeById, shuffleSeeded } from './collections.js';
import {
  findHeroLocation,
  getAlphaHeroesOf,
  getColumnTopLevel,
  opponentOf,
  recomputeAuras
} from './columns.js';
import { snapshotBattleAlphas } from './combat.js';
import { createInitialDiceState } from './dice.js';
import { returnToOwnerHand, sendToOwnerArk } from './ownership.js';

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

  let next: MatchState = {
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

  // Trigger Scribe of the Secret Ren (DEMICR0005) divination if drawn card matches declaration
  const drawnCodes = new Set(drawn.drawn.map((id) => next.cards[id]?.definitionCode));
  for (const alphaId of getAlphaHeroesOf(next, playerId)) {
    const alphaInst = next.cards[alphaId];
    if (
      alphaInst?.definitionCode === 'DEMICR0005' &&
      !alphaInst.skillsNegatedUntilTurnEnd &&
      alphaInst.declaredCardCode &&
      drawnCodes.has(alphaInst.declaredCardCode)
    ) {
      const pAfter = next.players[playerId];
      const lv5Plus = pAfter.deck
        .filter((id) => {
          const d = getCardDefinition(next.cards[id]!.definitionCode);
          return d.category === 'HERO' && d.level !== null && d.level >= 5;
        })
        .sort(
          (a, b) =>
            (getCardDefinition(next.cards[b]!.definitionCode).level ?? 0) -
            (getCardDefinition(next.cards[a]!.definitionCode).level ?? 0)
        );
      const picked = lv5Plus[0];
      const updatedCards = {
        ...next.cards,
        [alphaId]: { ...alphaInst, declaredCardCode: undefined }
      };
      if (picked) {
        const [shuffledDeck, nextRng] = shuffleSeeded(removeById(pAfter.deck, picked), next.rngState);
        next = {
          ...next,
          rngState: nextRng,
          cards: updatedCards,
          players: {
            ...next.players,
            [playerId]: {
              ...pAfter,
              deck: shuffledDeck,
              hand: pushTop(pAfter.hand, picked)
            }
          }
        };
      } else {
        next = { ...next, cards: updatedCards };
      }
    }
  }

  return next;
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
  let working = state;

  // Tick Compound Protocol (KEFLAT0014) counters for the turn player
  for (const slot of working.powerArea) {
    const topId = slot.stack[slot.stack.length - 1];
    if (!topId) continue;
    const topInst = working.cards[topId];
    if (!topInst || topInst.definitionCode !== 'KEFLAT0014' || topInst.commanderId !== working.turnPlayer) {
      continue;
    }
    const nextCounters = (topInst.counters ?? 0) + 1;
    if (nextCounters >= 3) {
      working = {
        ...working,
        cards: {
          ...working.cards,
          [topId]: { ...topInst, counters: 0 }
        }
      };
      working = sendToOwnerArk(working, topId);
      working = drawCardsWithDeckOutCheck(working, working.turnPlayer, 2);
      if (working.winner) return working;
    } else {
      working = {
        ...working,
        cards: {
          ...working.cards,
          [topId]: { ...topInst, counters: nextCounters }
        }
      };
    }
  }

  // Return temporarily commanded Heroes (e.g. Hostile Takeover KEFLAT0016) to their owner
  for (const id of Object.keys(working.cards)) {
    const inst = working.cards[id];
    if (!inst?.returnToOwnerColumnAtEndOfTurn) continue;
    const ret = inst.returnToOwnerColumnAtEndOfTurn;
    const loc = findHeroLocation(working, id);
    if (!loc) {
      working = {
        ...working,
        cards: {
          ...working.cards,
          [id]: { ...inst, returnToOwnerColumnAtEndOfTurn: undefined }
        }
      };
      continue;
    }

    const defLv = getCardDefinition(inst.definitionCode).level ?? 0;
    const ownerPlayer = working.players[ret.ownerId];
    const origCol = ownerPlayer.columns[ret.columnIndex];
    const canFitCol = (col: typeof origCol) => col.cards.length === 0 || getColumnTopLevel(working, col) < defLv;
    const destColIdx = canFitCol(origCol)
      ? ret.columnIndex
      : ([0, 1, 2] as const).find((idx) => ownerPlayer.columns[idx].cards.length === 0);

    if (destColIdx !== undefined) {
      const fromPlayer = working.players[loc.playerId];
      const nextFromCols: [typeof fromPlayer.columns[0], typeof fromPlayer.columns[1], typeof fromPlayer.columns[2]] = [
        fromPlayer.columns[0],
        fromPlayer.columns[1],
        fromPlayer.columns[2]
      ];
      nextFromCols[loc.columnIndex] = {
        ...nextFromCols[loc.columnIndex],
        cards: removeById(nextFromCols[loc.columnIndex].cards, id)
      };
      working = {
        ...working,
        players: {
          ...working.players,
          [loc.playerId]: { ...fromPlayer, columns: nextFromCols }
        }
      };

      const targetOwner = working.players[ret.ownerId];
      const nextToCols: [typeof targetOwner.columns[0], typeof targetOwner.columns[1], typeof targetOwner.columns[2]] = [
        targetOwner.columns[0],
        targetOwner.columns[1],
        targetOwner.columns[2]
      ];
      nextToCols[destColIdx] = {
        ...nextToCols[destColIdx],
        cards: pushTop(nextToCols[destColIdx].cards, id)
      };
      working = {
        ...working,
        cards: {
          ...working.cards,
          [id]: {
            ...working.cards[id]!,
            commanderId: ret.ownerId,
            returnToOwnerColumnAtEndOfTurn: undefined
          }
        },
        players: {
          ...working.players,
          [ret.ownerId]: { ...targetOwner, columns: nextToCols }
        }
      };
    } else {
      working = {
        ...working,
        cards: {
          ...working.cards,
          [id]: { ...working.cards[id]!, returnToOwnerColumnAtEndOfTurn: undefined }
        }
      };
      working = returnToOwnerHand(working, id, ret.ownerId);
    }
  }

  // Expire UNTIL_END_OF_TURN modifiers, turn locks, skillsNegatedUntilTurnEnd, cannotAttackThisTurn
  const updatedCards = { ...working.cards };
  for (const [id, inst] of Object.entries(updatedCards)) {
    updatedCards[id] = {
      ...inst,
      attackedCountThisTurn: 0,
      wasAlphaAtBattleStart: false,
      cannotAttackThisTurn: Boolean(inst.cannotAttackNextTurn),
      cannotAttackNextTurn: false,
      mustAttackThisTurn: false,
      cannotBeAttackedThisTurn: false,
      cannotFallInBattleRemaining:
        getCardDefinition(inst.definitionCode).category === 'HERO' &&
        inst.attachedPowerUpIds.some((pid) => working.cards[pid]?.definitionCode === 'GLHEIT0034')
          ? 1
          : 0,
      skillUsedThisTurn: false,
      skillsNegatedUntilTurnEnd: false,
      declaredCardCode: undefined,
      forceModifiers: inst.forceModifiers.filter((m) => m.duration !== 'UNTIL_END_OF_TURN')
    };
  }

  const nextPlayer = opponentOf(working.turnPlayer);
  const resetPlayer = (pid: PlayerId) => ({
    ...working.players[pid],
    mapPathsUsedThisTurn: 0,
    hasInvokedThisTurn: false,
    hasAttackedThisTurn: false,
    cannotInvokeRestOfTurn: false,
    cannotAttackRestOfTurn: false,
    columns: [
      { ...working.players[pid].columns[0], lockedForInvocationsThisTurn: false },
      { ...working.players[pid].columns[1], lockedForInvocationsThisTurn: false },
      { ...working.players[pid].columns[2], lockedForInvocationsThisTurn: false }
    ] as typeof working.players[PlayerId]['columns']
  });

  const cleaned: MatchState = {
    ...working,
    turnNumber: working.turnNumber + 1,
    turnPlayer: nextPlayer,
    cards: updatedCards,
    fallenInBattleHistory: working.fallenInBattleHistory.filter(
      (entry) => working.turnNumber + 1 - entry.fallenTurn <= 1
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
