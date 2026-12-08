import { getCardDefinition } from '../data/catalog.js';
import type {
  MatchState,
  PlayerId,
  PowerSlotIndex,
  SequenceEntry
} from '../types.js';
import { pushTop, removeById, topOf } from './collections.js';
import { findHeroLocation, opponentOf, recomputeAuras } from './columns.js';
import { sendToOwnerArk } from './ownership.js';
import {
  activatePendingPromptWindowIfNeeded,
  applyManicaArkTriggers,
  maybeEnqueueAdarmaPrompts
} from './prompts.js';

export type EffectResolverFn = (state: MatchState, entry: SequenceEntry) => MatchState;

export function getActivePermanentSlotsForPlayer(
  state: MatchState,
  playerId: PlayerId
): PowerSlotIndex[] {
  const slots: PowerSlotIndex[] = [];
  for (const idx of [0, 1] as const) {
    const topId = topOf(state.powerArea[idx].stack);
    if (!topId) continue;
    const inst = state.cards[topId]!;
    const def = getCardDefinition(inst.definitionCode);
    if (def.isPermanent && inst.commanderId === playerId) {
      slots.push(idx);
    }
  }
  return slots;
}

export function canPlaceInPowerAreaSlot(
  state: MatchState,
  playerId: PlayerId,
  cardInstanceId: string,
  slotIndex: PowerSlotIndex
): { ok: boolean; reason?: string } {
  const def = getCardDefinition(state.cards[cardInstanceId]!.definitionCode);
  if (def.category !== 'POWER_UP' && def.category !== 'ALIGNER') {
    return { ok: false, reason: 'Only Power-ups and Aligners enter the Power Area' };
  }

  if (state.sequence.active) {
    if (def.category !== 'POWER_UP' || def.isPermanent) {
      return {
        ok: false,
        reason: 'Only Non-permanent Power-ups can respond in an active Sequence'
      };
    }
    const prevEntry = state.sequence.entries[state.sequence.entries.length - 1];
    if (
      prevEntry &&
      (prevEntry.kind === 'POWER_UP' || prevEntry.kind === 'ALIGNER') &&
      prevEntry.targets.powerSlotIndex !== undefined &&
      prevEntry.targets.powerSlotIndex !== slotIndex
    ) {
      return {
        ok: false,
        reason: 'Must place response Power-up on top of the card in the same Power Area slot'
      };
    }
    return { ok: true };
  }

  // Starting a new Sequence
  if (def.isPermanent) {
    const ownPermanentSlots = getActivePermanentSlotsForPlayer(state, playerId);
    if (ownPermanentSlots.length > 0 && !ownPermanentSlots.includes(slotIndex)) {
      return {
        ok: false,
        reason: 'Must place new Permanent Power-up on top of your existing Permanent Power-up'
      };
    }
  }

  return { ok: true };
}

export function placeCardIntoPowerArea(
  state: MatchState,
  playerId: PlayerId,
  cardInstanceId: string,
  slotIndex: PowerSlotIndex
): MatchState {
  const p = state.players[playerId];
  const newSlots: [typeof state.powerArea[0], typeof state.powerArea[1]] = [
    state.powerArea[0],
    state.powerArea[1]
  ];
  newSlots[slotIndex] = {
    stack: pushTop(newSlots[slotIndex]!.stack, cardInstanceId)
  };

  return {
    ...state,
    cards: {
      ...state.cards,
      [cardInstanceId]: {
        ...state.cards[cardInstanceId]!,
        commanderId: playerId
      }
    },
    players: {
      ...state.players,
      [playerId]: {
        ...p,
        hand: removeById(p.hand, cardInstanceId)
      }
    },
    powerArea: newSlots
  };
}

/**
 * Resolves the active Sequence from last activated (top) to first activated (bottom).
 */
export function resolveSequenceLIFO(
  state: MatchState,
  resolveEntryEffect: EffectResolverFn
): MatchState {
  let next = state;
  const prevPowerArea = next.powerArea;
  const entries = [...next.sequence.entries].reverse();
  const initialActivator = next.sequence.entries[0]?.activatingPlayerId ?? next.turnPlayer;

  for (const rawEntry of entries) {
    const entry = next.sequence.entries.find((e) => e.id === rawEntry.id) ?? rawEntry;
    const sourceInst = next.cards[entry.sourceInstanceId];
    const sourceDef = sourceInst ? getCardDefinition(sourceInst.definitionCode) : null;

    if (entry.kind === 'HERO_SKILL') {
      if (!entry.negated && !sourceInst?.skillsNegatedUntilTurnEnd) {
        next = resolveEntryEffect(next, entry);
      } else if (sourceDef?.skillZone === 'HAND' && sourceInst) {
        // Rulebook 13.2.2: negated Hand Skill discards Hero to owner's Ark
        next = sendToOwnerArk(next, sourceInst.instanceId);
      }
      continue;
    }

    if (entry.kind === 'POWER_UP' || entry.kind === 'ALIGNER') {
      const slotIndex = entry.targets.powerSlotIndex ?? 0;

      if (!entry.negated && sourceInst) {
        // Pre-roll opponent Aligner activates before roll, applies right after roll
        if (next.priority.kind === 'PRE_ROLL' && entry.kind === 'ALIGNER') {
          next = {
            ...next,
            dice: { ...next.dice, preRollAlignerPending: true }
          };
          // Still resolves immediately if targets own die? In PRE_ROLL it's opponent's die before roll,
          // so we apply via dice hook or immediate if rolled. We'll resolve directly if dice already rolled,
          // otherwise store pending effect and apply after ROLL_DICE.
          if (next.dice.rolledThisTurn) {
            next = resolveEntryEffect(next, entry);
          } else {
            next = resolveEntryEffect(next, entry);
          }
        } else {
          next = resolveEntryEffect(next, entry);
        }
        if (entry.kind === 'POWER_UP' && entry.targets.targetCardInstanceId) {
          next = maybeEnqueueAdarmaPrompts(next, entry.targets.targetCardInstanceId);
        }
      }

      if (!sourceInst || !sourceDef) continue;

      if (sourceDef.isPermanent) {
        if (entry.negated) {
          // Negated Permanent goes to Ark, leaving underlying Permanent intact
          next = sendToOwnerArk(next, sourceInst.instanceId);
        } else {
          // Valid Permanent stays at top; any covered Permanent underneath goes to owner's Ark (13.5)
          const stack = next.powerArea[slotIndex].stack;
          const idx = stack.indexOf(sourceInst.instanceId);
          const toRemove = idx > 0 ? stack.slice(0, idx) : [];
          for (const coveredId of toRemove) {
            const coveredDef = getCardDefinition(next.cards[coveredId]!.definitionCode);
            if (coveredDef.isPermanent) {
              next = sendToOwnerArk(next, coveredId);
            }
          }
        }
      } else {
        // Non-permanent Power-up or Aligner goes to owner's Ark at resolution (13.4.1),
        // uncovering any underlying Permanent Power-up.
        // Note: if source card is still in Power Area, send to Ark.
        const stillInSlot = next.powerArea[slotIndex].stack.includes(sourceInst.instanceId);
        if (stillInSlot) {
          next = sendToOwnerArk(next, sourceInst.instanceId);
        }
      }
    }

    if (next.winner) break;
  }

  next = applyManicaArkTriggers(prevPowerArea, next);
  next = recomputeAuras(next);

  // Clear sequence state
  next = {
    ...next,
    sequence: {
      active: false,
      unrespondable: false,
      entries: [],
      passedBy: []
    }
  };

  if (next.winner) return next;
  if (next.turnNumber !== state.turnNumber || next.priority.kind === 'DISCARD_TO_LIMIT') {
    return next;
  }

  // Determine post-Sequence priority window
  if (next.priority.kind === 'PRE_ATTACK') {
    return activatePendingPromptWindowIfNeeded(next, next.priority);
  }

  if (next.priority.kind === 'PRE_ROLL') {
    return activatePendingPromptWindowIfNeeded(next, {
      ...next.priority,
      holder: opponentOf(next.turnPlayer)
    });
  }

  if (next.priority.kind === 'PHASE_TRANSITION') {
    return activatePendingPromptWindowIfNeeded(next, {
      ...next.priority,
      holder: opponentOf(next.turnPlayer)
    });
  }

  // Otherwise grant challenger of initial activator a POST_ACTION window
  const loc = next.priority.pendingInvokedHeroId
    ? findHeroLocation(next, next.priority.pendingInvokedHeroId)
    : null;
  if (!loc && next.priority.pendingInvokedHeroId) {
    next = {
      ...next,
      priority: { ...next.priority, pendingInvokedHeroId: null }
    };
  }

  return activatePendingPromptWindowIfNeeded(next, {
    ...next.priority,
    kind: 'POST_ACTION',
    holder: opponentOf(initialActivator)
  });
}
