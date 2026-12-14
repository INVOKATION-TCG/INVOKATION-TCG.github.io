import { getCardDefinition } from '../data/catalog.js';
import type {
  ColumnIndex,
  InvocationColumn,
  MatchState,
  PlayerId
} from '../types.js';
import { pushTop, removeById, topOf } from './collections.js';
import { canSatisfyRedLimit, consumeInvocation, getRemainingBlueInvocations } from './dice.js';

export function opponentOf(playerId: PlayerId): PlayerId {
  return playerId === 'p1' ? 'p2' : 'p1';
}

export function getAlphaHeroId(column: InvocationColumn): string | undefined {
  return topOf(column.cards);
}

export function findHeroLocation(
  state: MatchState,
  cardInstanceId: string
): { playerId: PlayerId; columnIndex: ColumnIndex; isAlpha: boolean } | null {
  for (const playerId of ['p1', 'p2'] as const) {
    const cols = state.players[playerId].columns;
    for (let idx = 0; idx < 3; idx++) {
      const col = cols[idx]!;
      const pos = col.cards.indexOf(cardInstanceId);
      if (pos !== -1) {
        return {
          playerId,
          columnIndex: idx as ColumnIndex,
          isAlpha: pos === col.cards.length - 1
        };
      }
    }
  }
  return null;
}

export function getAlphaHeroesOf(state: MatchState, playerId: PlayerId): string[] {
  const result: string[] = [];
  for (const col of state.players[playerId].columns) {
    const alpha = getAlphaHeroId(col);
    if (alpha) result.push(alpha);
  }
  return result;
}

export function getColumnTopLevel(state: MatchState, column: InvocationColumn): number {
  const alphaId = getAlphaHeroId(column);
  if (!alphaId) return 0;
  const def = getCardDefinition(state.cards[alphaId]!.definitionCode);
  return def.level ?? 0;
}

export function isDiscontinuous(state: MatchState, column: InvocationColumn): boolean {
  for (let i = 0; i < column.cards.length; i++) {
    const def = getCardDefinition(state.cards[column.cards[i]!]!.definitionCode);
    if (def.level !== i + 1) return true;
  }
  return false;
}

export function getMissingLevels(state: MatchState, column: InvocationColumn): number[] {
  const topLevel = getColumnTopLevel(state, column);
  if (topLevel === 0) return [];
  const present = new Set<number>();
  for (const id of column.cards) {
    const lv = getCardDefinition(state.cards[id]!.definitionCode).level;
    if (lv !== null) present.add(lv);
  }
  const missing: number[] = [];
  for (let lv = 1; lv < topLevel; lv++) {
    if (!present.has(lv)) missing.push(lv);
  }
  return missing;
}

export function isLv8WinColumn(state: MatchState, column: InvocationColumn): boolean {
  if (column.cards.length !== 8) return false;
  if (isDiscontinuous(state, column)) return false;
  return getColumnTopLevel(state, column) === 8;
}

export function checkWinConditions(state: MatchState): MatchState {
  const p1Won = state.players.p1.columns.some((col) => isLv8WinColumn(state, col));
  const p2Won = state.players.p2.columns.some((col) => isLv8WinColumn(state, col));
  if (p1Won && p2Won) {
    return {
      ...state,
      winner: 'DRAW',
      winReason: 'SIMULTANEOUS_DRAW',
      priority: { ...state.priority, kind: 'NONE' }
    };
  }
  if (p1Won) {
    return {
      ...state,
      winner: 'p1',
      winReason: 'LV8_COLUMN',
      priority: { ...state.priority, kind: 'NONE' }
    };
  }
  if (p2Won) {
    return {
      ...state,
      winner: 'p2',
      winReason: 'LV8_COLUMN',
      priority: { ...state.priority, kind: 'NONE' }
    };
  }
  return state;
}

export function getEffectiveForce(state: MatchState, cardInstanceId: string): number {
  const inst = state.cards[cardInstanceId];
  if (!inst) return 0;
  const def = getCardDefinition(inst.definitionCode);
  let force = def.force ?? 0;

  // Apply ADD first, then MULTIPLY, then SET (consistent order)
  for (const mod of inst.forceModifiers) {
    if (mod.kind === 'ADD') force += mod.value;
  }
  for (const mod of inst.forceModifiers) {
    if (mod.kind === 'MULTIPLY') force = Math.floor(force * mod.value);
  }
  for (const mod of inst.forceModifiers) {
    if (mod.kind === 'SET') force = mod.value;
  }
  return Math.max(0, force);
}

interface AuraRule {
  code: string;
  prefix: string;
  value: number;
  matchesTarget: (
    targetDef: ReturnType<typeof getCardDefinition>,
    targetInst: MatchState['cards'][string],
    sourceInst: MatchState['cards'][string]
  ) => boolean;
}

const AURA_RULES: readonly AuraRule[] = [
  {
    code: 'AMFOIT0004',
    prefix: 'aura:AMFOIT0004:',
    value: 5,
    matchesTarget: (def) => def.name.includes('Amazonica')
  },
  {
    code: 'TAKENE0008',
    prefix: 'aura:TAKENE0008:',
    value: 4,
    matchesTarget: (def, targetInst, sourceInst) =>
      targetInst.commanderId === sourceInst.commanderId && def.civilization === 'MOD'
  },
  {
    code: 'KEFLAT0008',
    prefix: 'aura:KEFLAT0008:',
    value: 5,
    matchesTarget: (def, targetInst, sourceInst) =>
      targetInst.commanderId === sourceInst.commanderId && def.civilization === 'NEO'
  },
  {
    code: 'DEMICR0008',
    prefix: 'aura:DEMICR0008:',
    value: 4,
    matchesTarget: (def, targetInst, sourceInst) =>
      targetInst.commanderId === sourceInst.commanderId && def.civilization === 'ARC'
  }
];

/**
 * Synchronizes continuous Force auras across all current Alpha Heroes in the Arena.
 */
export function recomputeAuras(state: MatchState): MatchState {
  const allAlphas = [...getAlphaHeroesOf(state, 'p1'), ...getAlphaHeroesOf(state, 'p2')];
  const alphaSet = new Set(allAlphas);
  const activePowerAreaIds = new Set(
    state.powerArea.map((s) => s.stack[s.stack.length - 1]).filter((x): x is string => Boolean(x))
  );
  const arkHeroCountByPlayer: Record<PlayerId, number> = {
    p1: state.players.p1.ark.filter(
      (cid) => getCardDefinition(state.cards[cid]!.definitionCode).category === 'HERO'
    ).length,
    p2: state.players.p2.ark.filter(
      (cid) => getCardDefinition(state.cards[cid]!.definitionCode).category === 'HERO'
    ).length
  };
  const alphaCountByPlayer: Record<PlayerId, number> = {
    p1: getAlphaHeroesOf(state, 'p1').length,
    p2: getAlphaHeroesOf(state, 'p2').length
  };
  const sourcesByRule = AURA_RULES.map((rule) => ({
    rule,
    sources: allAlphas.filter((id) => {
      const inst = state.cards[id];
      return inst && inst.definitionCode === rule.code && !inst.skillsNegatedUntilTurnEnd;
    })
  }));

  const isDynamicMod = (id: string) =>
    id.startsWith('dyn:') || AURA_RULES.some((rule) => id.startsWith(rule.prefix));

  const updatedCards = { ...state.cards };
  let changed = false;

  for (const [id, inst] of Object.entries(updatedCards)) {
    const nonAuraMods = inst.forceModifiers.filter((m) => !isDynamicMod(m.id));
    const nextMods = [...nonAuraMods];
    if (alphaSet.has(id)) {
      const def = getCardDefinition(inst.definitionCode);
      for (const { rule, sources } of sourcesByRule) {
        if (rule.matchesTarget(def, inst, inst)) {
          for (const sourceId of sources) {
            const sourceInst = state.cards[sourceId]!;
            if (rule.matchesTarget(def, inst, sourceInst)) {
              nextMods.push({
                id: `${rule.prefix}${sourceId}`,
                sourceInstanceId: sourceId,
                kind: 'ADD',
                value: rule.value,
                duration: 'WHILE_ALPHA'
              });
            }
          }
        }
      }

      // Dynamic Hero counter aura (KEFLAT0003: +4F per counter, max 3)
      if (inst.definitionCode === 'KEFLAT0003' && !inst.skillsNegatedUntilTurnEnd && (inst.counters ?? 0) > 0) {
        nextMods.push({
          id: 'dyn:KEFLAT0003',
          sourceInstanceId: id,
          kind: 'ADD',
          value: Math.min(3, inst.counters ?? 0) * 4,
          duration: 'WHILE_ALPHA'
        });
      }

      // Dynamic Permanent Power-up auras attached to this Alpha Hero
      for (const pId of inst.attachedPowerUpIds) {
        if (!activePowerAreaIds.has(pId)) continue;
        const pInst = state.cards[pId];
        if (!pInst) continue;
        let bonus = 0;
        if (pInst.definitionCode === 'DEMICR0020') {
          bonus = Math.min(14, arkHeroCountByPlayer[pInst.ownerId] * 2);
        } else if (pInst.definitionCode === 'TAKENE0014') {
          bonus = alphaCountByPlayer[opponentOf(pInst.ownerId)] * 4;
        } else if (pInst.definitionCode === 'TAKENE0015') {
          bonus = state.turnPlayer !== pInst.ownerId ? 6 : 0;
        } else if (pInst.definitionCode === 'TAKENE0016') {
          bonus = alphaCountByPlayer[pInst.ownerId] <= 2 ? 8 : 0;
        }
        if (bonus > 0) {
          nextMods.push({
            id: `dyn:${pInst.definitionCode}:${pId}`,
            sourceInstanceId: pId,
            kind: 'ADD',
            value: bonus,
            duration: 'PERMANENT_IN_ARENA'
          });
        }
      }
    }
    const prevAuraSig = inst.forceModifiers
      .filter((m) => isDynamicMod(m.id))
      .map((m) => `${m.id}:${m.value}`)
      .join(',');
    const nextAuraSig = nextMods
      .filter((m) => isDynamicMod(m.id))
      .map((m) => `${m.id}:${m.value}`)
      .join(',');
    if (prevAuraSig !== nextAuraSig) {
      updatedCards[id] = { ...inst, forceModifiers: nextMods };
      changed = true;
    }
  }

  return changed ? { ...state, cards: updatedCards } : state;
}

/**
 * Strips WHILE_ALPHA modifiers when a Hero ceases to be Alpha, and detaches any
 * Permanent Power-ups targeting it (Rulebook 11.2).
 */
export function cleanupNonAlphaHero(
  state: MatchState,
  cardInstanceId: string,
  sendAttachedToArk: (s: MatchState, powerUpId: string) => MatchState
): MatchState {
  let next = state;
  const inst = next.cards[cardInstanceId];
  if (!inst) return next;

  const filteredMods = inst.forceModifiers.filter((m) => m.duration !== 'WHILE_ALPHA');
  const attached = inst.attachedPowerUpIds.slice();
  if (filteredMods.length !== inst.forceModifiers.length || attached.length > 0) {
    next = {
      ...next,
      cards: {
        ...next.cards,
        [cardInstanceId]: {
          ...inst,
          forceModifiers: filteredMods,
          attachedPowerUpIds: []
        }
      }
    };
    for (const pId of attached) {
      next = sendAttachedToArk(next, pId);
    }
  }
  return next;
}

export interface InvocationOptions {
  subjectToDice: boolean;
  sourceZone: 'HAND' | 'DECK' | 'ARK';
  targetPlayerId?: PlayerId;
}

export function canInvokeIntoColumn(
  state: MatchState,
  activatingPlayerId: PlayerId,
  cardInstanceId: string,
  columnIndex: ColumnIndex,
  options: InvocationOptions
): { ok: boolean; reason?: string } {
  const inst = state.cards[cardInstanceId];
  if (!inst) return { ok: false, reason: 'Unknown card instance' };
  const def = getCardDefinition(inst.definitionCode);
  if (def.category !== 'HERO' || def.level === null) {
    return { ok: false, reason: 'Card is not a Hero' };
  }

  const destPlayerId = options.targetPlayerId ?? activatingPlayerId;
  if (state.phase === 'BATTLE') {
    const opp = opponentOf(activatingPlayerId);
    const hasIceMaster = getAlphaHeroesOf(state, opp).some((id) => {
      const c = state.cards[id];
      return c && c.definitionCode === 'AMFOIT0006' && !c.skillsNegatedUntilTurnEnd;
    });
    if (hasIceMaster) {
      return {
        ok: false,
        reason: 'Challenger cannot Invoke during the Battle Phase (Amazonica Ice Master)'
      };
    }
  }
  const col = state.players[destPlayerId].columns[columnIndex];
  if (col.lockedForInvocationsThisTurn) {
    return { ok: false, reason: 'Column is locked for invocations this turn' };
  }

  const topLevel = getColumnTopLevel(state, col);
  if (def.level !== topLevel + 1) {
    return {
      ok: false,
      reason: `Expected Lv${topLevel + 1} for column ${columnIndex + 1}, got Lv${def.level}`
    };
  }

  if (options.subjectToDice) {
    const pState = state.players[activatingPlayerId];
    if (pState.cannotInvokeRestOfTurn) {
      return { ok: false, reason: 'Player cannot invoke this turn' };
    }
    if (getRemainingBlueInvocations(state.dice) <= 0) {
      return { ok: false, reason: 'No Blue Die invocations remaining' };
    }
    if (!canSatisfyRedLimit(state.dice, def.level)) {
      return { ok: false, reason: 'Does not satisfy Red Die minimum level' };
    }
  }

  return { ok: true };
}

export function placeHeroIntoColumn(
  state: MatchState,
  activatingPlayerId: PlayerId,
  cardInstanceId: string,
  columnIndex: ColumnIndex,
  options: InvocationOptions,
  sendAttachedToArk: (s: MatchState, powerUpId: string) => MatchState
): MatchState {
  const destPlayerId = options.targetPlayerId ?? activatingPlayerId;
  const destPlayer = state.players[destPlayerId];
  const prevCol = destPlayer.columns[columnIndex];
  const prevAlphaId = getAlphaHeroId(prevCol);

  let next = state;

  // Remove from source zone
  const inst = next.cards[cardInstanceId]!;
  const sourceOwner = next.players[inst.commanderId] ?? next.players[inst.ownerId];
  let updatedSourcePlayer = sourceOwner;
  if (options.sourceZone === 'HAND') {
    updatedSourcePlayer = { ...updatedSourcePlayer, hand: removeById(updatedSourcePlayer.hand, cardInstanceId) };
  } else if (options.sourceZone === 'DECK') {
    updatedSourcePlayer = { ...updatedSourcePlayer, deck: removeById(updatedSourcePlayer.deck, cardInstanceId) };
  } else if (options.sourceZone === 'ARK') {
    const arkOwner = next.players[inst.ownerId];
    next = {
      ...next,
      players: {
        ...next.players,
        [inst.ownerId]: { ...arkOwner, ark: removeById(arkOwner.ark, cardInstanceId) }
      }
    };
  }

  if (options.sourceZone !== 'ARK') {
    next = {
      ...next,
      players: {
        ...next.players,
        [updatedSourcePlayer.id]: updatedSourcePlayer
      }
    };
  }

  // Update card commander and place onto destination column
  const currentDest = next.players[destPlayerId];
  const newCols: [InvocationColumn, InvocationColumn, InvocationColumn] = [
    currentDest.columns[0],
    currentDest.columns[1],
    currentDest.columns[2]
  ];
  newCols[columnIndex] = {
    ...newCols[columnIndex]!,
    cards: pushTop(newCols[columnIndex]!.cards, cardInstanceId)
  };

  next = {
    ...next,
    cards: {
      ...next.cards,
      [cardInstanceId]: {
        ...next.cards[cardInstanceId]!,
        commanderId: destPlayerId,
        wasAlphaAtBattleStart: false
      }
    },
    players: {
      ...next.players,
      [destPlayerId]: {
        ...currentDest,
        columns: newCols,
        hasInvokedThisTurn:
          destPlayerId === activatingPlayerId ? true : currentDest.hasInvokedThisTurn
      }
    }
  };

  if (activatingPlayerId !== destPlayerId) {
    next = {
      ...next,
      players: {
        ...next.players,
        [activatingPlayerId]: {
          ...next.players[activatingPlayerId],
          hasInvokedThisTurn: true
        }
      }
    };
  }

  if (options.subjectToDice) {
    next = {
      ...next,
      dice: consumeInvocation(next.dice)
    };
  }

  if (prevAlphaId) {
    next = cleanupNonAlphaHero(next, prevAlphaId, sendAttachedToArk);
  }

  // Track Energy in Motion & challenger invocation counts
  const opp = opponentOf(activatingPlayerId);
  const nextOppCount = next.nextTurnFlags.opponentInvokedCountByPlayer[opp] + 1;
  next = {
    ...next,
    nextTurnFlags: {
      ...next.nextTurnFlags,
      opponentInvokedCountByPlayer: {
        ...next.nextTurnFlags.opponentInvokedCountByPlayer,
        [opp]: nextOppCount
      },
      drawPerOpponentInvokeByPlayer: {
        ...next.nextTurnFlags.drawPerOpponentInvokeByPlayer,
        [opp]: next.nextTurnFlags.energyInMotionActiveByPlayer[opp] ? nextOppCount : 0
      }
    }
  };

  next = recomputeAuras(next);
  return checkWinConditions(next);
}

/**
 * Rulebook 7.4: Repair a Discontinuous Column by inserting a missing non-Alpha Hero
 * from Hand or Ark. Not an Invocation, no dice cost, any phase outside Sequence resolution.
 */
export function repairDiscontinuousColumn(
  state: MatchState,
  playerId: PlayerId,
  cardInstanceId: string,
  columnIndex: ColumnIndex
): MatchState {
  if (state.sequence.active) {
    throw new Error('Cannot repair a Discontinuous Column while a Sequence is active');
  }
  const player = state.players[playerId];
  const col = player.columns[columnIndex];
  const missing = getMissingLevels(state, col);
  if (missing.length === 0) {
    throw new Error('Column is not discontinuous');
  }

  const inst = state.cards[cardInstanceId];
  if (!inst) throw new Error('Unknown card instance');
  const def = getCardDefinition(inst.definitionCode);
  if (def.category !== 'HERO' || def.level === null || !missing.includes(def.level)) {
    throw new Error('Selected Hero does not match a missing level in this column');
  }

  const inHand = player.hand.includes(cardInstanceId);
  const inArk = player.ark.includes(cardInstanceId);
  if (!inHand && !inArk) {
    throw new Error('Repair Hero must come from your Hand or Ark');
  }

  // Insert in ascending level order below the Alpha Hero
  const newColCards = [...col.cards];
  let insertIdx = newColCards.length;
  for (let i = 0; i < newColCards.length; i++) {
    const existingLv = getCardDefinition(state.cards[newColCards[i]!]!.definitionCode).level ?? 99;
    if (def.level < existingLv) {
      insertIdx = i;
      break;
    }
  }
  newColCards.splice(insertIdx, 0, cardInstanceId);

  const newCols: [InvocationColumn, InvocationColumn, InvocationColumn] = [
    player.columns[0],
    player.columns[1],
    player.columns[2]
  ];
  newCols[columnIndex] = { ...col, cards: newColCards };

  const updatedPlayer = {
    ...player,
    hand: inHand ? removeById(player.hand, cardInstanceId) : player.hand,
    ark: inArk ? removeById(player.ark, cardInstanceId) : player.ark,
    columns: newCols
  };

  let next: MatchState = {
    ...state,
    cards: {
      ...state.cards,
      [cardInstanceId]: {
        ...inst,
        commanderId: playerId
      }
    },
    players: {
      ...state.players,
      [playerId]: updatedPlayer
    }
  };

  next = recomputeAuras(next);
  return checkWinConditions(next);
}
