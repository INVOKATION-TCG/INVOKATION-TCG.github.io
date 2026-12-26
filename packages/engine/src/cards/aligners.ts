import { alignDie, canFlipDie, flipDie, setDieValue } from '../core/dice.js';
import { getCardDefinition } from '../data/catalog.js';
import { sendToOwnerArk, shuffleIntoOwnerDeck } from '../core/ownership.js';
import { drawCardsWithDeckOutCheck } from '../core/phases.js';
import { discardCardByEffect, enqueuePendingPrompt } from '../core/prompts.js';
import type { EffectTargets, MatchState } from '../types.js';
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
      let next = discardCardByEffect(state, discardId);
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
  },
  {
    code: 'GLHEIT0014', // Double-Edged Spear: Both even -> halve both; else both -> 1
    canActivate(state, playerId) {
      if (!isDiceOrMainPhase(state) || state.sequence.active) return false;
      return state.turnPlayer === playerId && state.dice.rolledThisTurn;
    },
    enumerateTargets() {
      return [{}];
    },
    resolve(state) {
      const r = state.dice.redValue;
      const b = state.dice.blueValue;
      const bothEven = Math.abs(r) % 2 === 0 && Math.abs(b) % 2 === 0;
      if (bothEven) {
        let next = setDieValue(state, 'RED', Math.trunc(r / 2));
        next = setDieValue(next, 'BLUE', Math.trunc(b / 2));
        return next;
      }
      let next = setDieValue(state, 'RED', 1);
      next = setDieValue(next, 'BLUE', 1);
      return next;
    }
  },
  {
    code: 'MAWIEN0033', // The Paths of Destiny: Dice Phase only: reroll both dice (Ark skill handled via ACTIVATE_ARK_ALIGNER)
    canActivate(state, playerId) {
      if (state.sequence.active) return false;
      return state.phase === 'DICE' && state.turnPlayer === playerId && state.dice.rolledThisTurn;
    },
    enumerateTargets() {
      return [{}];
    },
    resolve(state) {
      return {
        ...state,
        dice: {
          ...state.dice,
          rolledThisTurn: false,
          rerollPending: true
        }
      };
    }
  },
  {
    code: 'MAWIEN0034', // Magic of the Result: If sum > 7, change one die so sum <= 7
    canActivate(state, playerId, _id, targets) {
      if (!isDiceOrMainPhase(state) || state.sequence.active) return false;
      if (state.turnPlayer !== playerId || !state.dice.rolledThisTurn) return false;
      if (state.dice.redValue + state.dice.blueValue <= 7) return false;
      if (targets?.dieTarget && targets.setValue !== undefined) {
        const other = targets.dieTarget === 'BLUE' ? state.dice.redValue : state.dice.blueValue;
        return targets.setValue >= 0 && targets.setValue <= 6 && targets.setValue + other <= 7;
      }
      return true;
    },
    enumerateTargets(state) {
      const out: EffectTargets[] = [];
      const r = state.dice.redValue;
      const b = state.dice.blueValue;
      if (r + b <= 7) return out;
      for (const v of [1, 2, 3, 4, 5, 6]) {
        if (v !== r && v + b <= 7) out.push({ dieTarget: 'RED', setValue: v });
      }
      for (const v of [1, 2, 3, 4, 5, 6]) {
        if (v !== b && r + v <= 7) out.push({ dieTarget: 'BLUE', setValue: v });
      }
      if (out.length === 0) {
        if (7 - b >= 0) out.push({ dieTarget: 'RED', setValue: Math.max(0, 7 - b) });
        if (7 - r >= 0) out.push({ dieTarget: 'BLUE', setValue: Math.max(0, 7 - r) });
      }
      return out;
    },
    resolve(state, entry) {
      const target = entry.targets.dieTarget ?? 'RED';
      const other = target === 'BLUE' ? state.dice.redValue : state.dice.blueValue;
      const fallback = Math.max(0, Math.min(6, 7 - other));
      const nextVal = entry.targets.setValue ?? fallback;
      if (nextVal + other > 7) return state;
      return setDieValue(state, target, nextVal);
    }
  },
  {
    code: 'AMFOIT0031', // Amazonica Will: Reveal an "Amazonica" Heroin in your hand. Align one of your dice by ±3
    canActivate(state, playerId, cardInstanceId, targets) {
      if (!isDiceOrMainPhase(state) || state.sequence.active) return false;
      if (state.turnPlayer !== playerId || !state.dice.rolledThisTurn) return false;
      const hasAmazonica = state.players[playerId].hand.some((id) => {
        if (id === cardInstanceId) return false;
        const d = getCardDefinition(state.cards[id]!.definitionCode);
        return d.category === 'HERO' && d.name.includes('Amazonica');
      });
      if (!hasAmazonica) return false;
      if (targets?.dieDelta !== undefined && targets.dieDelta !== 3 && targets.dieDelta !== -3) {
        return false;
      }
      return true;
    },
    enumerateTargets() {
      return [
        { dieTarget: 'RED', dieDelta: -3 },
        { dieTarget: 'RED', dieDelta: 3 },
        { dieTarget: 'BLUE', dieDelta: 3 },
        { dieTarget: 'BLUE', dieDelta: -3 }
      ];
    },
    resolve(state, entry) {
      return alignDie(state, entry.targets.dieTarget ?? 'RED', entry.targets.dieDelta ?? -3);
    }
  },
  {
    code: 'TAKENE0018', // Breath of Alignment: Align one of your dice or your Challenger's dice by ±2
    canActivate(state, playerId, _id, targets) {
      if (!isDiceOrMainPhase(state) || state.sequence.active || !state.dice.rolledThisTurn) return false;
      const isOwnTurn = state.turnPlayer === playerId;
      const isOpponentDiceReaction =
        state.turnPlayer !== playerId &&
        state.phase === 'DICE' &&
        (state.priority.kind === 'POST_ACTION' ||
          (state.priority.kind === 'PHASE_TRANSITION' && state.priority.nextPhase === 'INVOCATION'));
      if (!isOwnTurn && !isOpponentDiceReaction) return false;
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
    code: 'TAKENE0019', // Inverted Tide: Swap the values of your Red Die and Blue Die
    canActivate(state, playerId) {
      if (!isDiceOrMainPhase(state) || state.sequence.active) return false;
      if (state.turnPlayer !== playerId || !state.dice.rolledThisTurn) return false;
      return state.dice.redValue !== state.dice.blueValue;
    },
    enumerateTargets() {
      return [{}];
    },
    resolve(state) {
      const prevRed = state.dice.redValue;
      const prevBlue = state.dice.blueValue;
      return setDieValue(setDieValue(state, 'RED', prevBlue), 'BLUE', prevRed);
    }
  },
  {
    code: 'KEFLAT0018', // Algorithmic Shift: Set your Blue Die to 4 (or +2 if already 4 or higher)
    canActivate(state, playerId) {
      if (!isDiceOrMainPhase(state) || state.sequence.active) return false;
      return state.turnPlayer === playerId && state.dice.rolledThisTurn;
    },
    enumerateTargets() {
      return [{}];
    },
    resolve(state) {
      if (state.dice.blueValue < 4) {
        return setDieValue(state, 'BLUE', 4);
      }
      return alignDie(state, 'BLUE', 2);
    }
  },
  {
    code: 'KEFLAT0019', // Calibration Core: Reduce your Red Die by -2 (minimum 1) and draw 1 card
    canActivate(state, playerId) {
      if (!isDiceOrMainPhase(state) || state.sequence.active) return false;
      if (state.turnPlayer !== playerId || !state.dice.rolledThisTurn) return false;
      return state.players[playerId].deck.length >= 1;
    },
    enumerateTargets() {
      return [{}];
    },
    resolve(state, entry) {
      const nextRed = Math.max(1, state.dice.redValue - 2);
      const next = setDieValue(state, 'RED', nextRed);
      return drawCardsWithDeckOutCheck(next, entry.activatingPlayerId, 1);
    }
  },
  {
    code: 'DEMICR0018', // Zodiac of Dendera: Align your Blue Die by +1 for every 4 cards in your Ark (min +1, max +3)
    canActivate(state, playerId) {
      if (!isDiceOrMainPhase(state) || state.sequence.active) return false;
      return state.turnPlayer === playerId && state.dice.rolledThisTurn;
    },
    enumerateTargets() {
      return [{}];
    },
    resolve(state, entry) {
      const arkCount = state.players[entry.activatingPlayerId].ark.length;
      const bonus = Math.min(3, Math.max(1, Math.floor(arkCount / 4)));
      return alignDie(state, 'BLUE', bonus);
    }
  },
  {
    code: 'DEMICR0019', // Eclipse Hourglass: Send the top 2 cards of your deck to your Ark: set your Red Die to 1 this turn
    canActivate(state, playerId) {
      if (!isDiceOrMainPhase(state) || state.sequence.active) return false;
      const windowOk =
        (state.turnPlayer === playerId && state.dice.rolledThisTurn) ||
        state.priority.kind === 'PRE_ROLL';
      if (!windowOk) return false;
      return state.players[playerId].deck.length >= 2;
    },
    enumerateTargets() {
      return [{}];
    },
    resolve(state, entry) {
      const pid = entry.activatingPlayerId;
      let next = state;
      for (let i = 0; i < 2; i++) {
        const topId = next.players[pid].deck[0];
        if (!topId) break;
        next = sendToOwnerArk(next, topId);
      }
      if (!next.dice.rolledThisTurn) {
        return {
          ...next,
          dice: { ...next.dice, preRollAlignerPending: true, redValue: 1, redRemovedFromArea: false }
        };
      }
      return setDieValue(next, 'RED', 1);
    }
  },
  {
    code: 'DEMICR0024', // Restoration of Maat: Shuffle all cards from Ark into deck, reroll turn player dice up to 3x
    canActivate(state, playerId) {
      if (!isDiceOrMainPhase(state) || state.sequence.active) return false;
      const isOwnTurn = state.turnPlayer === playerId && state.dice.rolledThisTurn;
      const isOppPreRoll =
        state.turnPlayer !== playerId &&
        state.phase === 'DICE' &&
        state.priority.kind === 'PRE_ROLL' &&
        !state.dice.rolledThisTurn;
      if (!isOwnTurn && !isOppPreRoll) return false;
      return state.players[playerId].ark.length >= 1;
    },
    enumerateTargets() {
      return [{}];
    },
    resolve(state, entry) {
      const pid = entry.activatingPlayerId;
      const ark = state.players[pid].ark;
      if (ark.length === 0) return state;
      const next = shuffleIntoOwnerDeck(state, ark);
      if (!next.dice.rolledThisTurn) {
        return {
          ...next,
          dice: {
            ...next.dice,
            pendingRerollGrants: { playerId: pid, remaining: 3 }
          }
        };
      }
      return enqueuePendingPrompt(next, {
        playerId: pid,
        kind: 'OPTIONAL_REROLL',
        sourceCode: 'DEMICR0024',
        optional: true,
        remainingCount: 3,
        promptLabel: 'Restoration of Maat: Reroll turn player dice? (up to 3 times)'
      });
    }
  }
];
