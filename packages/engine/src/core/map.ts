import { getCardDefinition } from '../data/catalog.js';
import type { MapPathId, MatchState, PlayerId } from '../types.js';
import { pushTop, removeById, shuffleSeeded } from './collections.js';

export const ALL_MAP_PATHS: readonly MapPathId[] = ['WARRIOR', 'MERCHANT', 'HERALD', 'MAGE'];

export const MAP_QUADRANT_META: Record<
  MapPathId,
  {
    quadrantCode: 'q1' | 'q2' | 'q3' | 'q4';
    sourceZone: 'DECK' | 'ARK';
    title: string;
  }
> = {
  WARRIOR: { quadrantCode: 'q1', sourceZone: 'DECK', title: "Warrior's Path" },
  MERCHANT: { quadrantCode: 'q2', sourceZone: 'DECK', title: 'Merchant Path' },
  HERALD: { quadrantCode: 'q3', sourceZone: 'ARK', title: 'Herald Path' },
  MAGE: { quadrantCode: 'q4', sourceZone: 'ARK', title: 'Mage Path' }
};

export function canActivateMapPath(
  state: MatchState,
  playerId: PlayerId,
  pathId: MapPathId
): { ok: boolean; reason?: string } {
  if (state.phase !== 'INVOCATION' && state.phase !== 'RESPITE') {
    return { ok: false, reason: 'Hero Map can only be used in Invocation or Respite Phase' };
  }
  if (state.sequence.active) {
    return { ok: false, reason: 'Hero Map must be activated at the beginning of a Sequence' };
  }
  const p = state.players[playerId];
  if (p.mapUsedPaths[pathId]) {
    return { ok: false, reason: `Map path ${pathId} already used this match` };
  }
  const allColumnsEmpty = p.columns.every((c) => c.cards.length === 0);
  const maxPathsThisTurn = allColumnsEmpty ? 2 : 1;
  if (p.mapPathsUsedThisTurn >= maxPathsThisTurn) {
    return { ok: false, reason: `Map path turn limit (${maxPathsThisTurn}) reached` };
  }
  return { ok: true };
}

export function getMapEligibleTargets(
  state: MatchState,
  playerId: PlayerId,
  pathId: MapPathId
): string[] {
  const p = state.players[playerId];
  if (pathId === 'WARRIOR') {
    return p.deck.filter((id) => {
      const def = getCardDefinition(state.cards[id]!.definitionCode);
      return def.category === 'HERO' && def.level !== null && def.level <= 4;
    });
  }
  if (pathId === 'MERCHANT') {
    return p.deck.filter((id) => {
      const def = getCardDefinition(state.cards[id]!.definitionCode);
      return def.category === 'POWER_UP' || def.category === 'ALIGNER';
    });
  }
  if (pathId === 'HERALD') {
    return p.ark.filter((id) => getCardDefinition(state.cards[id]!.definitionCode).category === 'HERO');
  }
  return p.ark.slice();
}

/**
 * Rulebook 2.4 & 13.5.1: Unrespondable Special Sequence resolution.
 */
export function resolveMapPath(
  state: MatchState,
  playerId: PlayerId,
  pathId: MapPathId,
  targetInstanceId?: string
): MatchState {
  const check = canActivateMapPath(state, playerId, pathId);
  if (!check.ok) throw new Error(check.reason);

  const eligible = getMapEligibleTargets(state, playerId, pathId);
  if (eligible.length === 0) {
    throw new Error(`No eligible targets for Map path ${pathId}`);
  }
  const chosenId = targetInstanceId ?? eligible[0]!;
  if (!eligible.includes(chosenId)) {
    throw new Error(`Card ${chosenId} is not a valid target for Map path ${pathId}`);
  }

  let next = state;
  const p = next.players[playerId];
  const fromDeck = pathId === 'WARRIOR' || pathId === 'MERCHANT';
  let newDeck = fromDeck ? removeById(p.deck, chosenId) : p.deck;
  let rngState = next.rngState;
  if (fromDeck) {
    [newDeck, rngState] = shuffleSeeded(newDeck, rngState);
  }
  const newArk = !fromDeck ? removeById(p.ark, chosenId) : p.ark;

  next = {
    ...next,
    rngState,
    cards: {
      ...next.cards,
      [chosenId]: {
        ...next.cards[chosenId]!,
        commanderId: playerId
      }
    },
    players: {
      ...next.players,
      [playerId]: {
        ...p,
        deck: newDeck,
        ark: newArk,
        hand: pushTop(p.hand, chosenId),
        mapUsedPaths: { ...p.mapUsedPaths, [pathId]: true },
        mapPathsUsedThisTurn: p.mapPathsUsedThisTurn + 1
      }
    }
  };
  return next;
}
