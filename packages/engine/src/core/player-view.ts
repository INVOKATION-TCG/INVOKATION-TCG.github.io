import type { CardInstance, MatchState, PlayerId, PlayerView } from '../types.js';
import { opponentOf } from './columns.js';

export function getPlayerView(state: MatchState, viewerId: PlayerId): PlayerView {
  const self = state.players[viewerId];
  const oppId = opponentOf(viewerId);
  const opp = state.players[oppId];

  const visibleIds = new Set<string>();
  for (const id of self.hand) visibleIds.add(id);
  for (const id of self.ark) visibleIds.add(id);
  for (const id of opp.ark) visibleIds.add(id);
  for (const col of self.columns) {
    for (const id of col.cards) visibleIds.add(id);
  }
  for (const col of opp.columns) {
    for (const id of col.cards) visibleIds.add(id);
  }
  for (const slot of state.powerArea) {
    for (const id of slot.stack) visibleIds.add(id);
  }

  const visibleCards: Record<string, CardInstance> = {};
  for (const id of visibleIds) {
    const inst = state.cards[id];
    if (inst) visibleCards[id] = inst;
  }

  // Own deck cards exposed strictly for lawful Deck ADD / INVOKE searches, sorted by instanceId so raw draw order stays hidden
  const searchableDeckCards: Record<string, CardInstance> = {};
  for (const id of [...self.deck].sort()) {
    const inst = state.cards[id];
    if (inst) searchableDeckCards[id] = inst;
  }

  return {
    viewerId,
    turnNumber: state.turnNumber,
    turnPlayer: state.turnPlayer,
    openingRoll: state.openingRoll ?? null,
    phase: state.phase,
    bluffMode: { ...state.bluffMode },
    self: {
      ...self,
      // Do not expose unsearched deck order either unless needed; keep ids hidden?
      // Keeping self.deck length/ids as PlayerState per contract, while opponent deck & hand are masked.
      deck: self.deck.slice(),
      hand: self.hand.slice(),
      ark: self.ark.slice()
    },
    opponent: {
      id: opp.id,
      deckCount: opp.deck.length,
      handCount: opp.hand.length,
      ark: opp.ark.slice(),
      columns: opp.columns,
      mapUsedPaths: { ...opp.mapUsedPaths },
      mapPathsUsedThisTurn: opp.mapPathsUsedThisTurn,
      hasInvokedThisTurn: opp.hasInvokedThisTurn,
      hasAttackedThisTurn: opp.hasAttackedThisTurn,
      cannotInvokeRestOfTurn: opp.cannotInvokeRestOfTurn,
      cannotAttackRestOfTurn: opp.cannotAttackRestOfTurn
    },
    visibleCards,
    searchableDeckCards,
    powerArea: state.powerArea,
    dice: state.dice,
    sequence: state.sequence,
    priority: state.priority,
    pendingPrompt: state.pendingPrompts[0]
      ? state.pendingPrompts[0].playerId === viewerId
        ? state.pendingPrompts[0]
        : {
            ...state.pendingPrompts[0],
            sourceInstanceId: undefined
          }
      : null,
    winner: state.winner,
    winReason: state.winReason,
    recentLog: state.log.slice(-20),
    fallenInBattleHistory: state.fallenInBattleHistory.slice(),
    nextTurnFlags: {
      activeModifiersUntilEndOfTurn: [...state.nextTurnFlags.activeModifiersUntilEndOfTurn],
      combatDrawOnFallByPlayer: { ...state.nextTurnFlags.combatDrawOnFallByPlayer },
      drawPerOpponentInvokeByPlayer: { ...state.nextTurnFlags.drawPerOpponentInvokeByPlayer },
      onlyOneAttackerIfMultiAttackUsedByPlayer: { ...state.nextTurnFlags.onlyOneAttackerIfMultiAttackUsedByPlayer },
      adarmaSearchOnPowerUpByPlayer: { ...state.nextTurnFlags.adarmaSearchOnPowerUpByPlayer },
      magesWordUsedThisTurnByPlayer: { ...state.nextTurnFlags.magesWordUsedThisTurnByPlayer },
      opponentInvokedCountByPlayer: { ...state.nextTurnFlags.opponentInvokedCountByPlayer },
      energyInMotionActiveByPlayer: { ...state.nextTurnFlags.energyInMotionActiveByPlayer },
      amazonicaDefeatedHeroThisTurnByPlayer: { ...state.nextTurnFlags.amazonicaDefeatedHeroThisTurnByPlayer }
    }
  };
}
