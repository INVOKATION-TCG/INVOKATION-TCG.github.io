import { nextInt } from './rng.js';

/**
 * Pure typedeck-inspired immutable collection helpers for Deck, Hand, Ark, and Columns.
 */

export function shuffleSeeded<T>(items: readonly T[], rngState: number): [T[], number] {
  const result = items.slice();
  let state = rngState;
  for (let i = result.length - 1; i > 0; i--) {
    const [j, nextState] = nextInt(state, 0, i);
    state = nextState;
    const tmp = result[i]!;
    result[i] = result[j]!;
    result[j] = tmp;
  }
  return [result, state];
}

export function drawTop<T>(pile: readonly T[], count: number): { drawn: T[]; rest: T[] } | null {
  if (count < 0 || pile.length < count) {
    return null;
  }
  return {
    drawn: pile.slice(0, count),
    rest: pile.slice(count)
  };
}

export function pushTop<T>(pile: readonly T[], item: T): T[] {
  return [...pile, item];
}

export function removeById(pile: readonly string[], id: string): string[] {
  const idx = pile.indexOf(id);
  if (idx === -1) return pile.slice();
  return [...pile.slice(0, idx), ...pile.slice(idx + 1)];
}

export function topOf<T>(pile: readonly T[]): T | undefined {
  return pile.length > 0 ? pile[pile.length - 1] : undefined;
}
