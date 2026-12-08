import { getCardDefinition } from '../data/catalog.js';
import type { MatchState, PlayerId } from '../types.js';
import {
  findHeroLocation,
  getAlphaHeroesOf,
  getEffectiveForce,
  opponentOf
} from './columns.js';
import { sendToOwnerArk } from './ownership.js';
import { drawCardsWithDeckOutCheck } from './phases.js';

export function hasActivePowerAreaCard(
  state: MatchState,
  commanderId: PlayerId,
  definitionCode: string
): boolean {
  return state.powerArea.some((slot) => {
    const topId = slot.stack[slot.stack.length - 1];
    if (!topId) return false;
    const inst = state.cards[topId];
    return inst?.commanderId === commanderId && inst.definitionCode === definitionCode;
  });
}

export function isAttackBlockedByHarnessingChance(
  state: MatchState,
  attackerPlayerId: PlayerId
): boolean {
  const opp = opponentOf(attackerPlayerId);
  if (!hasActivePowerAreaCard(state, opp, 'MAWIEN0020')) return false;
  const oppAlphas = getAlphaHeroesOf(state, opp);
  if (oppAlphas.length === 0) return false;
  return oppAlphas.every((id) => !getCardDefinition(state.cards[id]!.definitionCode).hasSkill);
}

export function snapshotBattleAlphas(state: MatchState): MatchState {
  const alphas = new Set(getAlphaHeroesOf(state, state.turnPlayer));
  const updatedCards = { ...state.cards };
  for (const [id, inst] of Object.entries(updatedCards)) {
    updatedCards[id] = {
      ...inst,
      wasAlphaAtBattleStart: alphas.has(id),
      attackedCountThisTurn: 0
    };
  }
  return {
    ...state,
    cards: updatedCards
  };
}

export function getMaxAttacksPerTurn(state: MatchState, cardInstanceId: string): number {
  const inst = state.cards[cardInstanceId];
  if (!inst) return 1;
  let max = 1;
  if (!inst.skillsNegatedUntilTurnEnd && getCardDefinition(inst.definitionCode).code === 'GLHEIT0025') {
    max = Math.max(max, 3);
  }
  for (const attachedId of inst.attachedPowerUpIds) {
    const pInst = state.cards[attachedId];
    if (pInst?.definitionCode === 'GLHEIT0002') {
      max = Math.max(max, 2);
    }
  }
  return max;
}

export function canDeclareAttack(
  state: MatchState,
  playerId: PlayerId,
  attackerId: string,
  targetId: string
): { ok: boolean; reason?: string } {
  if (state.phase !== 'BATTLE') return { ok: false, reason: 'Not in Battle Phase' };
  if (state.turnPlayer !== playerId) return { ok: false, reason: 'Not turn player' };
  if (state.sequence.active || state.priority.kind !== 'NONE') {
    return { ok: false, reason: 'Priority or Sequence is currently active' };
  }
  if (state.players[playerId].cannotAttackRestOfTurn) {
    return { ok: false, reason: 'Player cannot declare attacks this turn' };
  }
  if (isAttackBlockedByHarnessingChance(state, playerId)) {
    return { ok: false, reason: 'Attacks blocked by Harnessing Chance' };
  }
  if (state.cards[targetId]?.cannotBeAttackedThisTurn) {
    return { ok: false, reason: 'Target Hero cannot be attacked this turn' };
  }

  const attackerLoc = findHeroLocation(state, attackerId);
  if (!attackerLoc || attackerLoc.playerId !== playerId || !attackerLoc.isAlpha) {
    return { ok: false, reason: 'Attacker must be one of your Alpha Heroes' };
  }
  const attacker = state.cards[attackerId]!;
  if (!attacker.wasAlphaAtBattleStart && !attacker.mustAttackThisTurn) {
    return { ok: false, reason: 'Only Heroes who were Alpha at start of Battle may attack' };
  }
  if (attacker.cannotAttackThisTurn) {
    return { ok: false, reason: 'This Hero cannot attack this turn' };
  }
  const attackerDef = getCardDefinition(attacker.definitionCode);
  if (
    attacker.definitionCode !== 'GLHEIT0025' &&
    state.nextTurnFlags.onlyOneAttackerIfMultiAttackUsedByPlayer[playerId]
  ) {
    return { ok: false, reason: 'No other Heroes may attack after Gladiator Fiamma Rudis attacks multiple times' };
  }
  if (attackerDef.code === 'GLHEIT0025' && attacker.attackedCountThisTurn >= 1) {
    const otherAttacked = Object.values(state.cards).some(
      (c) =>
        c.instanceId !== attackerId &&
        c.commanderId === playerId &&
        c.attackedCountThisTurn > 0
    );
    if (otherAttacked) {
      return {
        ok: false,
        reason: 'Gladiator Fiamma Rudis cannot attack more than once after another Hero attacked'
      };
    }
  }
  if (attacker.attackedCountThisTurn >= getMaxAttacksPerTurn(state, attackerId)) {
    return { ok: false, reason: 'Hero has no attacks remaining this turn' };
  }

  if (attackerId === targetId) {
    return { ok: false, reason: 'Hero cannot attack itself' };
  }
  const targetLoc = findHeroLocation(state, targetId);
  if (!targetLoc || !targetLoc.isAlpha) {
    return { ok: false, reason: 'Target must be an Alpha Hero in the Arena' };
  }

  return { ok: true };
}

export function resolvePendingAttack(state: MatchState): MatchState {
  const pending = state.priority.pendingAttack;
  if (!pending) return state;

  let next: MatchState = {
    ...state,
    priority: {
      ...state.priority,
      pendingAttack: null,
      pendingFallIds: []
    }
  };

  const attackerLoc = findHeroLocation(next, pending.attackerId);
  const defenderLoc = findHeroLocation(next, pending.defenderId);
  if (!attackerLoc?.isAlpha || !defenderLoc?.isAlpha) {
    return {
      ...next,
      priority: { kind: 'NONE', holder: next.turnPlayer, pendingAttack: null, pendingFallIds: [], pendingInvokedHeroId: null }
    };
  }

  const attackerForce = getEffectiveForce(next, pending.attackerId);
  const defenderForce = getEffectiveForce(next, pending.defenderId);

  let fallenId: string | null = null;
  let winnerId: string | null = null;

  if (attackerForce > defenderForce) {
    fallenId = pending.defenderId;
    winnerId = pending.attackerId;
  } else if (defenderForce > attackerForce) {
    fallenId = pending.attackerId;
    winnerId = pending.defenderId;
  }

  const fallIds: string[] = [];

  if (fallenId) {
    const fallenInst = next.cards[fallenId]!;
    const hasAmazonicaShield = fallenInst.attachedPowerUpIds.some((pid) => {
      const pInst = next.cards[pid];
      return pInst?.definitionCode === 'AMFOIT0014' && !pInst.skillsNegatedUntilTurnEnd;
    });
    if (fallenInst.definitionCode === 'GLHEIT0011' && !fallenInst.skillsNegatedUntilTurnEnd) {
      // Dweller of the Depths continuous Skill: cannot fall in battle while unnegated
    } else if (hasAmazonicaShield) {
      // Amazonica Shield (AMFOIT0014) continuous protection: cannot fall in battle
    } else if (fallenInst.cannotFallInBattleRemaining > 0) {
      next = {
        ...next,
        cards: {
          ...next.cards,
          [fallenId]: {
            ...fallenInst,
            cannotFallInBattleRemaining: fallenInst.cannotFallInBattleRemaining - 1
          }
        }
      };
    } else {
      const fallenOriginalCommander = fallenInst.commanderId;
      const fallenOriginalOwner = fallenInst.ownerId;
      const fallenDefCode = fallenInst.definitionCode;
      const fallenNegated = fallenInst.skillsNegatedUntilTurnEnd;
      const fallenLoc = findHeroLocation(next, fallenId);
      const fallenPos =
        fallenLoc
          ? next.players[fallenLoc.playerId].columns[fallenLoc.columnIndex].cards.indexOf(fallenId)
          : -1;
      const winnerInst = winnerId ? next.cards[winnerId] : undefined;
      const winnerCommander = winnerInst?.commanderId;
      const winnerDef = winnerInst ? getCardDefinition(winnerInst.definitionCode) : undefined;

      next = sendToOwnerArk(next, fallenId);
      fallIds.push(fallenId);

      if (fallenLoc && fallenPos >= 0) {
        const recentHistory = next.fallenInBattleHistory.filter(
          (entry) => next.turnNumber - entry.fallenTurn <= 1
        );
        next = {
          ...next,
          fallenInBattleHistory: [
            ...recentHistory,
            {
              cardInstanceId: fallenId,
              ownerId: fallenOriginalOwner,
              commanderId: fallenOriginalCommander,
              columnIndex: fallenLoc.columnIndex,
              positionIndex: fallenPos,
              fallenTurn: next.turnNumber
            }
          ]
        };
      }

      if (winnerCommander && winnerDef && winnerDef.name.includes('Amazonica')) {
        next = {
          ...next,
          nextTurnFlags: {
            ...next.nextTurnFlags,
            amazonicaDefeatedHeroThisTurnByPlayer: {
              ...next.nextTurnFlags.amazonicaDefeatedHeroThisTurnByPlayer,
              [winnerCommander]: true
            }
          }
        };
      }

      // Combat Magic: draw 1 when one of your Heroes falls in battle
      if (next.nextTurnFlags.combatDrawOnFallByPlayer[fallenOriginalCommander]) {
        next = drawCardsWithDeckOutCheck(next, fallenOriginalCommander, 1);
        if (next.winner) return next;
      }

      // Short Sword Recruit (GLHEIT0007): draw 1 when this Hero falls in battle
      if (fallenDefCode === 'GLHEIT0007' && !fallenNegated) {
        next = drawCardsWithDeckOutCheck(next, fallenOriginalCommander, 1);
        if (next.winner) return next;
      }

      // Dungeon Serpent (GLHEIT0010): destroy the Hero that defeated it
      if (fallenDefCode === 'GLHEIT0010' && !fallenNegated && winnerId) {
        const winnerLoc = findHeroLocation(next, winnerId);
        if (winnerLoc?.isAlpha) {
          next = sendToOwnerArk(next, winnerId);
        }
      }
    }
  }

  if (fallIds.length > 0) {
    return {
      ...next,
      priority: {
        kind: 'POST_FALL',
        holder: opponentOf(next.turnPlayer),
        pendingAttack: null,
        pendingFallIds: fallIds,
        pendingInvokedHeroId: null
      }
    };
  }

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
