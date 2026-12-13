import type { EffectTargets, MatchState, PlayerId, SequenceEntry } from '../types.js';

export interface CardEffectHandler {
  code: string;
  canActivate(
    state: MatchState,
    playerId: PlayerId,
    cardInstanceId: string,
    targets?: EffectTargets
  ): boolean;
  enumerateTargets(
    state: MatchState,
    playerId: PlayerId,
    cardInstanceId: string
  ): EffectTargets[];
  resolve(state: MatchState, entry: SequenceEntry): MatchState;
}

const REGISTRY = new Map<string, CardEffectHandler>();

export function registerCardEffects(handlers: readonly CardEffectHandler[]): void {
  for (const h of handlers) {
    REGISTRY.set(h.code, h);
  }
}

export function getCardEffectHandler(code: string): CardEffectHandler | undefined {
  return REGISTRY.get(code);
}

/**
 * Registers prototype card codes by aliasing existing implemented handlers.
 */
export function registerPrototypeAliases(aliases: ReadonlyArray<readonly [string, string]>): void {
  for (const [newCode, templateCode] of aliases) {
    const template = REGISTRY.get(templateCode);
    if (template) {
      REGISTRY.set(newCode, { ...template, code: newCode });
    }
  }
}
