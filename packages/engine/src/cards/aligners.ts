import { alignDie, canFlipDie, flipDie, setDieValue } from '../core/dice.js';
import { sendToOwnerArk } from '../core/ownership.js';
import type { MatchState } from '../types.js';
import type { CardEffectHandler } from './registry.js';

function isDiceOrMainPhase(state: MatchState): boolean {
  return (
    state.phase === 'DICE' ||
    state.phase === 'INVOCATION' ||
    state.phase === 'BATTLE' ||
    state.phase === 'RESPITE'
  );
}

export const ALIGNER_HANDLERS: CardEffectHandler[] = [
  {
    code: 'MAWIEN0031', // Unicorn's Gift: Change the result of a red die to 1
    canActivate(state, playerId) {
      if (!isDiceOrMainPhase(state) || state.sequence.active) return false;
      return (
        (state.turnPlayer === playerId && state.dice.rolledThisTurn) ||
        state.priority.kind === 'PRE_ROLL'
      );
    },
    enumerateTargets() {
      return [{ dieTarget: 'RED' }];
    },
    resolve(state) {
      if (!state.dice.rolledThisTurn) {
        return {
          ...state,
          dice: { ...state.dice, preRollAlignerPending: true, redValue: 1, redRemovedFromArea: false }
        };
      }
      return setDieValue(state, 'RED', 1);
    }
  },
  {
    code: 'MAWIIT0036', // Between Two Rivers: Align a die by ±2
    canActivate(state, playerId, _id, targets) {
      if (!isDiceOrMainPhase(state) || state.sequence.active) return false;
      if (state.turnPlayer !== playerId || !state.dice.rolledThisTurn) return false;
      if (targets?.dieDelta !== undefined && targets.dieDelta !== 2 && targets.dieDelta !== -2) {
        return false;
      }
      return true;
    },
    enumerateTargets() {
      return [
        { dieTarget: 'RED', dieDelta: -2 },
        { dieTarget: 'RED', dieDelta: 2 },
        { dieTarget: 'BLUE', dieDelta: 2 },
        { dieTarget: 'BLUE', dieDelta: -2 }
      ];
    },
    resolve(state, entry) {
      const target = entry.targets.dieTarget ?? 'RED';
      const delta = entry.targets.dieDelta ?? -2;
      return alignDie(state, target, delta);
    }
  },
  {
    code: 'MAWIEN0032', // Trident of Alignment: Discard 1 card. Align a die by ±3
    canActivate(state, playerId, cardInstanceId, targets) {
      if (!isDiceOrMainPhase(state) || state.sequence.active) return false;
      if (state.turnPlayer !== playerId || !state.dice.rolledThisTurn) return false;
      const otherHandCards = state.players[playerId].hand.filter((id) => id !== cardInstanceId);
      if (otherHandCards.length === 0) return false;
      if (targets?.discardInstanceIds) {
        const dId = targets.discardInstanceIds[0];
        if (!dId || !otherHandCards.includes(dId)) return false;
      }
      return true;
    },
    enumerateTargets(state, playerId, cardInstanceId) {
      const otherHandCards = state.players[playerId].hand.filter((id) => id !== cardInstanceId);
      if (otherHandCards.length === 0) return [];
      const out = [];
      for (const discardId of otherHandCards) {
        out.push(
          { dieTarget: 'RED' as const, dieDelta: -3, discardInstanceIds: [discardId] },
          { dieTarget: 'RED' as const, dieDelta: 3, discardInstanceIds: [discardId] },
          { dieTarget: 'BLUE' as const, dieDelta: -3, discardInstanceIds: [discardId] },
          { dieTarget: 'BLUE' as const, dieDelta: 3, discardInstanceIds: [discardId] }
        );
      }
      return out;
    },
    resolve(state, entry) {
      const p = state.players[entry.activatingPlayerId];
      const discardId =
        entry.targets.discardInstanceIds?.[0] ??
        p.hand.find((id) => id !== entry.sourceInstanceId);
      if (!discardId || !p.hand.includes(discardId)) return state;
      // Resolution-time discard (Rulebook 13.4.1)
      let next = sendToOwnerArk(state, discardId);
      const target = entry.targets.dieTarget ?? 'RED';
      const delta = entry.targets.dieDelta ?? -3;
      next = alignDie(next, target, delta);
      return next;
    }
  },
  {
    code: 'GLHEIT0018', // Flipped Destiny: Flip red and blue dice onto their opposite faces
    canActivate(state, playerId) {
      if (!isDiceOrMainPhase(state) || state.sequence.active) return false;
      if (state.turnPlayer !== playerId || !state.dice.rolledThisTurn) return false;
      return canFlipDie(state.dice.redValue) && canFlipDie(state.dice.blueValue);
    },
    enumerateTargets() {
      return [{}];
    },
    resolve(state) {
      if (!canFlipDie(state.dice.redValue) || !canFlipDie(state.dice.blueValue)) return state;
      let next = flipDie(state, 'RED');
      next = flipDie(next, 'BLUE');
      return next;
    }
  }
];
