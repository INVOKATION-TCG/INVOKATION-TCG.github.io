import type { DiceState, MatchState } from '../types.js';
import { rollD6 } from './rng.js';

export function createInitialDiceState(): DiceState {
  return {
    rolledThisTurn: false,
    redValue: 0,
    blueValue: 0,
    redRemovedFromArea: false,
    blueRemovedFromArea: false,
    redLimitCleared: false,
    invocationsUsed: 0,
    preRollAlignerPending: false,
    rerollPending: false,
    pendingRerollGrants: null
  };
}

export function rollTurnDice(state: MatchState): MatchState {
  let redValue: number;
  let blueValue: number;
  let nextRng = state.rngState;
  let nextScripted = state.scriptedDiceRolls;

  if (state.scriptedDiceRolls && state.scriptedDiceRolls.length > 0) {
    const [head, ...rest] = state.scriptedDiceRolls;
    redValue = head!.red;
    blueValue = head!.blue;
    nextScripted = rest;
  } else {
    const [r, s1] = rollD6(state.rngState);
    const [b, s2] = rollD6(s1);
    redValue = r;
    blueValue = b;
    nextRng = s2;
  }

  return {
    ...state,
    rngState: nextRng,
    ...(nextScripted !== undefined ? { scriptedDiceRolls: nextScripted } : {}),
    dice: {
      ...state.dice,
      rolledThisTurn: true,
      redValue,
      blueValue,
      redRemovedFromArea: false,
      blueRemovedFromArea: false,
      redLimitCleared: false,
      invocationsUsed: 0,
      rerollPending: false
    }
  };
}

export function setDieValue(state: MatchState, die: 'RED' | 'BLUE', value: number): MatchState {
  if (die === 'RED') {
    return {
      ...state,
      dice: {
        ...state.dice,
        redValue: value,
        redRemovedFromArea: value < 1
      }
    };
  }
  return {
    ...state,
    dice: {
      ...state.dice,
      blueValue: value,
      blueRemovedFromArea: value < 1
    }
  };
}

export function alignDie(state: MatchState, die: 'RED' | 'BLUE', delta: number): MatchState {
  const current = die === 'RED' ? state.dice.redValue : state.dice.blueValue;
  return setDieValue(state, die, current + delta);
}

/**
 * Rulebook 6.5: Dice with effective values < 1 or > 6 cannot be flipped.
 */
export function canFlipDie(value: number): boolean {
  return value >= 1 && value <= 6;
}

export function flipDie(state: MatchState, die: 'RED' | 'BLUE'): MatchState {
  const current = die === 'RED' ? state.dice.redValue : state.dice.blueValue;
  if (!canFlipDie(current)) {
    throw new Error(`Cannot flip ${die} die with value ${current} (outside 1..6)`);
  }
  return setDieValue(state, die, 7 - current);
}

export function getEffectiveRedLimit(dice: DiceState): number {
  if (dice.redLimitCleared) return 1;
  return dice.redValue < 1 ? 1 : dice.redValue;
}

export function getRemainingBlueInvocations(dice: DiceState): number {
  if (dice.blueValue < 1) return 0;
  return Math.max(0, dice.blueValue - dice.invocationsUsed);
}

export function canSatisfyRedLimit(dice: DiceState, heroLevel: number): boolean {
  if (dice.redLimitCleared) return true;
  if (dice.redValue >= 9) return false;
  return heroLevel >= getEffectiveRedLimit(dice);
}

export function consumeInvocation(dice: DiceState): DiceState {
  return {
    ...dice,
    redLimitCleared: true,
    invocationsUsed: dice.invocationsUsed + 1
  };
}
