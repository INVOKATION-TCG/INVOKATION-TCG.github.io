import type { InvocationColumn, MatchState, PlayerId, PowerAreaSlot } from '../types.js';
import { pushTop, removeById, shuffleSeeded } from './collections.js';
import { cleanupNonAlphaHero, recomputeAuras } from './columns.js';

/**
 * Rulebook Section 12: Ownership vs. Command.
 * Cards leaving the Arena or Hand return to their immutable ownerId's zone.
 */

export function removeFromAllZones(state: MatchState, cardInstanceId: string): MatchState {
  let next = state;
  for (const pid of ['p1', 'p2'] as const) {
    const p = next.players[pid];
    const newHand = removeById(p.hand, cardInstanceId);
    const newDeck = removeById(p.deck, cardInstanceId);
    const newArk = removeById(p.ark, cardInstanceId);
    const newCols: [InvocationColumn, InvocationColumn, InvocationColumn] = [
      { ...p.columns[0], cards: removeById(p.columns[0].cards, cardInstanceId) },
      { ...p.columns[1], cards: removeById(p.columns[1].cards, cardInstanceId) },
      { ...p.columns[2], cards: removeById(p.columns[2].cards, cardInstanceId) }
    ];
    next = {
      ...next,
      players: {
        ...next.players,
        [pid]: {
          ...p,
          hand: newHand,
          deck: newDeck,
          ark: newArk,
          columns: newCols
        }
      }
    };
  }

  const newPowerArea: [PowerAreaSlot, PowerAreaSlot] = [
    { stack: removeById(next.powerArea[0].stack, cardInstanceId) },
    { stack: removeById(next.powerArea[1].stack, cardInstanceId) }
  ];

  return {
    ...next,
    powerArea: newPowerArea
  };
}

export function sendToOwnerArk(state: MatchState, cardInstanceId: string): MatchState {
  const inst = state.cards[cardInstanceId];
  if (!inst) return state;

  // Clean up any Hero-level alpha attachments/modifiers if leaving column
  let next = cleanupNonAlphaHero(state, cardInstanceId, sendToOwnerArk);
  // Also detach this card if it was a permanent targeting a Hero
  if (inst.targetCardInstanceId && next.cards[inst.targetCardInstanceId]) {
    const target = next.cards[inst.targetCardInstanceId]!;
    next = {
      ...next,
      cards: {
        ...next.cards,
        [target.instanceId]: {
          ...target,
          attachedPowerUpIds: removeById(target.attachedPowerUpIds, cardInstanceId),
          forceModifiers: target.forceModifiers.filter((m) => m.sourceInstanceId !== cardInstanceId)
        }
      }
    };
  }

  next = removeFromAllZones(next, cardInstanceId);
  const owner = next.players[inst.ownerId];
  return recomputeAuras({
    ...next,
    cards: {
      ...next.cards,
      [cardInstanceId]: {
        ...next.cards[cardInstanceId]!,
        commanderId: inst.ownerId,
        forceModifiers: [],
        attachedPowerUpIds: [],
        targetCardInstanceId: undefined,
        wasAlphaAtBattleStart: false,
        cannotAttackThisTurn: false,
        mustAttackThisTurn: false,
        cannotFallInBattleRemaining: 0,
        skillsNegatedUntilTurnEnd: false,
        skillUsedThisTurn: false
      }
    },
    players: {
      ...next.players,
      [inst.ownerId]: {
        ...owner,
        ark: pushTop(owner.ark, cardInstanceId)
      }
    }
  });
}

export function returnToOwnerHand(
  state: MatchState,
  cardInstanceId: string,
  recipientId?: PlayerId
): MatchState {
  const inst = state.cards[cardInstanceId];
  if (!inst) return state;
  const targetPlayerId = recipientId ?? inst.ownerId;
  let next = cleanupNonAlphaHero(state, cardInstanceId, sendToOwnerArk);
  next = removeFromAllZones(next, cardInstanceId);
  const targetPlayer = next.players[targetPlayerId];

  return recomputeAuras({
    ...next,
    cards: {
      ...next.cards,
      [cardInstanceId]: {
        ...next.cards[cardInstanceId]!,
        commanderId: targetPlayerId,
        forceModifiers: [],
        attachedPowerUpIds: [],
        targetCardInstanceId: undefined,
        wasAlphaAtBattleStart: false,
        mustAttackThisTurn: false
      }
    },
    players: {
      ...next.players,
      [targetPlayerId]: {
        ...targetPlayer,
        hand: pushTop(targetPlayer.hand, cardInstanceId)
      }
    }
  });
}

export function shuffleIntoOwnerDeck(state: MatchState, cardInstanceIds: string[]): MatchState {
  let next = state;
  const touchedOwners = new Set<PlayerId>();

  for (const id of cardInstanceIds) {
    const inst = next.cards[id];
    if (!inst) continue;
    next = cleanupNonAlphaHero(next, id, sendToOwnerArk);
    next = removeFromAllZones(next, id);
    const owner = next.players[inst.ownerId];
    touchedOwners.add(inst.ownerId);
    next = {
      ...next,
      cards: {
        ...next.cards,
        [id]: {
          ...next.cards[id]!,
          commanderId: inst.ownerId,
          forceModifiers: [],
          attachedPowerUpIds: [],
          targetCardInstanceId: undefined
        }
      },
      players: {
        ...next.players,
        [inst.ownerId]: {
          ...owner,
          deck: pushTop(owner.deck, id)
        }
      }
    };
  }

  for (const ownerId of touchedOwners) {
    const [shuffled, rngState] = shuffleSeeded(next.players[ownerId].deck, next.rngState);
    next = {
      ...next,
      rngState,
      players: {
        ...next.players,
        [ownerId]: {
          ...next.players[ownerId],
          deck: shuffled
        }
      }
    };
  }
  return recomputeAuras(next);
}
