import { getCardDefinition } from '../data/catalog.js';
import { pushTop, removeById, shuffleSeeded } from '../core/collections.js';
import { findHeroLocation, getAlphaHeroesOf, opponentOf } from '../core/columns.js';
import { sendToOwnerArk } from '../core/ownership.js';
import { drawCardsWithDeckOutCheck } from '../core/phases.js';
import type { MatchState } from '../types.js';
import type { CardEffectHandler } from './registry.js';

function getRomanAlphas(state: MatchState): string[] {
  const res: string[] = [];
  for (const pid of ['p1', 'p2'] as const) {
    for (const id of getAlphaHeroesOf(state, pid)) {
      const def = getCardDefinition(state.cards[id]!.definitionCode);
      if (def.civilization === 'ROM') res.push(id);
    }
  }
  return res;
}

function getAllArenaTargets(state: MatchState): string[] {
  const res: string[] = [
    ...getAlphaHeroesOf(state, 'p1'),
    ...getAlphaHeroesOf(state, 'p2')
  ];
  for (const slot of state.powerArea) {
    const top = slot.stack[slot.stack.length - 1];
    if (top) res.push(top);
  }
  return res;
}

export const POWERUP_HANDLERS: CardEffectHandler[] = [
  {
    code: 'GLHEIT0002', // Gladiator's Frusta (Permanent): Roman Hero +5F & 2 attacks
    canActivate(state, _pid, _id, targets) {
      if (state.sequence.active) return false;
      const romans = getRomanAlphas(state);
      if (romans.length === 0) return false;
      if (targets?.targetCardInstanceId && !romans.includes(targets.targetCardInstanceId)) {
        return false;
      }
      return true;
    },
    enumerateTargets(state, playerId) {
      const ownRomans = getAlphaHeroesOf(state, playerId).filter(
        (id) => getCardDefinition(state.cards[id]!.definitionCode).civilization === 'ROM'
      );
      const list = ownRomans.length > 0 ? ownRomans : getRomanAlphas(state);
      return list.map((id) => ({ targetCardInstanceId: id }));
    },
    resolve(state, entry) {
      const targetId = entry.targets.targetCardInstanceId ?? getRomanAlphas(state)[0];
      if (!targetId) return state;
      const loc = findHeroLocation(state, targetId);
      if (!loc?.isAlpha) return state;
      const target = state.cards[targetId]!;
      const source = state.cards[entry.sourceInstanceId]!;
      return {
        ...state,
        cards: {
          ...state.cards,
          [entry.sourceInstanceId]: { ...source, targetCardInstanceId: targetId },
          [targetId]: {
            ...target,
            attachedPowerUpIds: pushTop(target.attachedPowerUpIds, entry.sourceInstanceId),
            forceModifiers: [
              ...target.forceModifiers,
              {
                id: `mod_${entry.id}`,
                sourceInstanceId: entry.sourceInstanceId,
                kind: 'ADD',
                value: 5,
                duration: 'PERMANENT_IN_ARENA'
              }
            ]
          }
        }
      };
    }
  },
  {
    code: 'GLHEIT0034', // Gladiator's Manica (Permanent): 1/turn Roman Hero cannot fall in battle
    canActivate(state, _pid, _id, targets) {
      if (state.sequence.active) return false;
      const romans = getRomanAlphas(state);
      if (romans.length === 0) return false;
      if (targets?.targetCardInstanceId && !romans.includes(targets.targetCardInstanceId)) {
        return false;
      }
      return true;
    },
    enumerateTargets(state, playerId) {
      const ownRomans = getAlphaHeroesOf(state, playerId).filter(
        (id) => getCardDefinition(state.cards[id]!.definitionCode).civilization === 'ROM'
      );
      const list = ownRomans.length > 0 ? ownRomans : getRomanAlphas(state);
      return list.map((id) => ({ targetCardInstanceId: id }));
    },
    resolve(state, entry) {
      const targetId = entry.targets.targetCardInstanceId ?? getRomanAlphas(state)[0];
      if (!targetId) return state;
      const loc = findHeroLocation(state, targetId);
      if (!loc?.isAlpha) return state;
      const target = state.cards[targetId]!;
      const source = state.cards[entry.sourceInstanceId]!;
      return {
        ...state,
        cards: {
          ...state.cards,
          [entry.sourceInstanceId]: { ...source, targetCardInstanceId: targetId },
          [targetId]: {
            ...target,
            attachedPowerUpIds: pushTop(target.attachedPowerUpIds, entry.sourceInstanceId),
            cannotFallInBattleRemaining: Math.max(1, target.cannotFallInBattleRemaining)
          }
        }
      };
    }
  },
  {
    code: 'GLHEIT0020', // Not a Chance: Target card in Arena -> negate & destroy. Total restriction: cannot Invoke this turn.
    canActivate(state, playerId, _id, targets) {
      // Rulebook 13.7: Total restriction ("cannot Invoke this turn") blocked if already invoked this turn
      if (state.players[playerId].hasInvokedThisTurn) return false;
      const arena = getAllArenaTargets(state);
      if (arena.length === 0) return false;
      if (targets?.targetCardInstanceId && !arena.includes(targets.targetCardInstanceId)) {
        return false;
      }
      return true;
    },
    enumerateTargets(state) {
      return getAllArenaTargets(state).map((id) => ({ targetCardInstanceId: id }));
    },
    resolve(state, entry) {
      const targetId = entry.targets.targetCardInstanceId ?? getAllArenaTargets(state)[0];
      let next = state;
      if (targetId) {
        // Mark any sequence entry sourced by targetId as negated
        const updatedEntries = next.sequence.entries.map((se) =>
          se.sourceInstanceId === targetId ? { ...se, negated: true } : se
        );
        next = {
          ...next,
          sequence: { ...next.sequence, entries: updatedEntries }
        };
        const isInArena = getAllArenaTargets(next).includes(targetId);
        if (isInArena) {
          next = sendToOwnerArk(next, targetId);
        }
      }
      const p = next.players[entry.activatingPlayerId];
      return {
        ...next,
        players: {
          ...next.players,
          [entry.activatingPlayerId]: {
            ...p,
            cannotInvokeRestOfTurn: true
          }
        }
      };
    }
  },
  {
    code: 'MAWIEN0030', // Veto Power: Negate a Power-up or Aligner card underneath this card
    canActivate(state, _pid, _id, targets) {
      if (!state.sequence.active) return false;
      const last = state.sequence.entries[state.sequence.entries.length - 1];
      if (!last || (last.kind !== 'POWER_UP' && last.kind !== 'ALIGNER')) return false;
      if (
        targets?.powerSlotIndex !== undefined &&
        last.targets.powerSlotIndex !== undefined &&
        targets.powerSlotIndex !== last.targets.powerSlotIndex
      ) {
        return false;
      }
      return true;
    },
    enumerateTargets(state) {
      const last = state.sequence.entries[state.sequence.entries.length - 1];
      if (!last || last.targets.powerSlotIndex === undefined) return [];
      return [
        {
          powerSlotIndex: last.targets.powerSlotIndex,
          targetCardInstanceId: last.sourceInstanceId
        }
      ];
    },
    resolve(state, entry) {
      const slotIndex = entry.targets.powerSlotIndex ?? 0;
      const myIdx = state.sequence.entries.findIndex((e) => e.id === entry.id);
      if (myIdx <= 0) return state;
      // Find the closest non-negated POWER_UP/ALIGNER entry in the same slot underneath
      for (let i = myIdx - 1; i >= 0; i--) {
        const candidate = state.sequence.entries[i]!;
        if (
          (candidate.kind === 'POWER_UP' || candidate.kind === 'ALIGNER') &&
          candidate.targets.powerSlotIndex === slotIndex
        ) {
          const updatedEntries = state.sequence.entries.map((e, idx) =>
            idx === i ? { ...e, negated: true } : e
          );
          return {
            ...state,
            sequence: { ...state.sequence, entries: updatedEntries }
          };
        }
      }
      return state;
    }
  },
  {
    code: 'MAWIEN0025', // Merchant of Corinth: Add a Level 1 Hero from your deck to your hand
    canActivate(state, playerId) {
      if (state.sequence.active) return true;
      return state.players[playerId].deck.some((id) => {
        const def = getCardDefinition(state.cards[id]!.definitionCode);
        return def.category === 'HERO' && def.level === 1;
      });
    },
    enumerateTargets(state, playerId) {
      const lv1s = state.players[playerId].deck.filter((id) => {
        const def = getCardDefinition(state.cards[id]!.definitionCode);
        return def.category === 'HERO' && def.level === 1;
      });
      return lv1s.slice(0, 3).map((id) => ({ targetCardInstanceId: id }));
    },
    resolve(state, entry) {
      const pid = entry.activatingPlayerId;
      const p = state.players[pid];
      const eligible = p.deck.filter((id) => {
        const def = getCardDefinition(state.cards[id]!.definitionCode);
        return def.category === 'HERO' && def.level === 1;
      });
      if (eligible.length === 0) return state;
      const chosen =
        entry.targets.targetCardInstanceId && eligible.includes(entry.targets.targetCardInstanceId)
          ? entry.targets.targetCardInstanceId
          : eligible[0]!;
      const [shuffled, rngState] = shuffleSeeded(removeById(p.deck, chosen), state.rngState);
      return {
        ...state,
        rngState,
        players: {
          ...state.players,
          [pid]: {
            ...p,
            deck: shuffled,
            hand: pushTop(p.hand, chosen)
          }
        }
      };
    }
  },
  {
    code: 'MAWIEN0029', // Merchant of Manching: Draw 2 cards. Challenger draws 1 card.
    canActivate() {
      return true;
    },
    enumerateTargets() {
      return [{}];
    },
    resolve(state, entry) {
      let next = drawCardsWithDeckOutCheck(state, entry.activatingPlayerId, 2);
      if (next.winner) return next;
      next = drawCardsWithDeckOutCheck(next, opponentOf(entry.activatingPlayerId), 1);
      return next;
    }
  },
  {
    code: 'MAWIEN0020', // Harnessing Chance (Permanent)
    canActivate(state) {
      return !state.sequence.active;
    },
    enumerateTargets() {
      return [{}];
    },
    resolve(state) {
      // Passive condition evaluated dynamically by combat.ts (isAttackBlockedByHarnessingChance)
      return state;
    }
  }
];
