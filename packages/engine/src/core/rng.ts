/**
 * Deterministic seeded PRNG (mulberry32) with serializable integer state.
 */

export function normalizeSeed(seed: number): number {
  const s = seed >>> 0;
  return s === 0 ? 0x6d2b79f5 : s;
}

/**
 * Advances mulberry32 state and returns [nextFloatIn01, nextRngState].
 */
export function nextRandom(rngState: number): [number, number] {
  let t = (rngState + 0x6d2b79f5) | 0;
  const nextState = t >>> 0;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  const float = ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  return [float, nextState];
}

export function nextInt(rngState: number, minInclusive: number, maxInclusive: number): [number, number] {
  const [f, nextState] = nextRandom(rngState);
  const span = maxInclusive - minInclusive + 1;
  return [minInclusive + Math.floor(f * span), nextState];
}

export function rollD6(rngState: number): [number, number] {
  return nextInt(rngState, 1, 6);
}
