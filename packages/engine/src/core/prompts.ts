import { getCardDefinition } from '../data/catalog.js';
import type {
  ColumnIndex,
  MatchState,
  PendingTriggerPrompt,
  PlayerId,
  PriorityWindow
} from '../types.js';
import { pushTop, removeById, shuffleSeeded, topOf } from './collections.js';
import { canInvokeIntoColumn, placeHeroIntoColumn } from './columns.js';
import { rollTurnDice } from './dice.js';
import { sendToOwnerArk, shuffleIntoOwnerDeck } from './ownership.js';
import { drawCardsWithDeckOutCheck } from './phases.js';

export function enqueuePendingPrompt(
  state: MatchState,
  prompt: Omit<PendingTriggerPrompt, 'id'>
): MatchState {
  const created: PendingTriggerPrompt = {
    ...prompt,
    id: `prm_${state.nextIdSeq}`
  };
  return {
    ...state,
    nextIdSeq: state.nextIdSeq + 1,
    pendingPrompts: [...state.pendingPrompts, created]
  };
}

export function discardCardByEffect(state: MatchState, cardInstanceId: string): MatchState {
  const inst = state.cards[cardInstanceId];
  if (!inst) return state;
  const inHand = state.players[inst.commanderId].hand.includes(cardInstanceId) || state.players[inst.ownerId].hand.includes(cardInstanceId);
  const discarderId = state.players[inst.commanderId].hand.includes(cardInstanceId)
    ? inst.commanderId
    : inst.ownerId;
  let next = sendToOwnerArk(state, cardInstanceId);
  if (inHand && getCardDefinition(inst.definitionCode).code === 'MAWIEN0027') {
    next = drawCardsWithDeckOutCheck(next, discarderId, 2);
  }
  return next;
}

export function applyManicaArkTriggers(
  prevPowerArea: MatchState['powerArea'],
  state: MatchState
): MatchState {
  let next = state;
  const prevPowerIds = [...prevPowerArea[0].stack, ...prevPowerArea[1].stack];
  for (const cid of prevPowerIds) {
    const inst = next.cards[cid];
    if (!inst || inst.definitionCode !== 'GLHEIT0034') continue;
    const owner = inst.ownerId;
    if (!next.players[owner].ark.includes(cid)) continue;
    // Prevent double-queueing the same Manica Ark event
    if (next.pendingPrompts.some((p) => p.sourceCode === 'GLHEIT0034' && p.sourceInstanceId === cid)) {
      continue;
    }
    next = drawCardsWithDeckOutCheck(next, owner, 1);
    if (next.winner) return next;
    if (next.players[owner].hand.length > 0) {
      next = enqueuePendingPrompt(next, {
        playerId: owner,
        kind: 'DISCARD_FROM_HAND',
        sourceCode: 'GLHEIT0034',
        sourceInstanceId: cid,
        optional: false,
        remainingCount: 1,
        promptLabel: "Gladiator's Manica: Discard 1 card from your hand"
      });
    }
  }
  return next;
}

export function hasActiveMagesWord(state: MatchState, playerId: PlayerId): boolean {
  for (const slot of state.powerArea) {
    const topId = topOf(slot.stack);
    if (!topId) continue;
    const inst = state.cards[topId]!;
    if (inst.commanderId === playerId && getCardDefinition(inst.definitionCode).code === 'MAWIEN0015') {
      return true;
    }
  }
  return false;
}

export function maybeEnqueueMagesWordPrompt(
  state: MatchState,
  playerId: PlayerId,
  invokedHeroId: string
): MatchState {
  if (state.winner) return state;
  if (!hasActiveMagesWord(state, playerId)) return state;
  if (state.nextTurnFlags.magesWordUsedThisTurnByPlayer[playerId]) return state;
  const heroDef = getCardDefinition(state.cards[invokedHeroId]!.definitionCode);
  if (heroDef.hasSkill) return state;
  const hasDeckHero = state.players[playerId].deck.some(
    (id) => getCardDefinition(state.cards[id]!.definitionCode).category === 'HERO'
  );
  if (!hasDeckHero) return state;
  return enqueuePendingPrompt(state, {
    playerId,
    kind: 'ADD_FROM_DECK',
    sourceCode: 'MAWIEN0015',
    optional: true,
    remainingCount: 1,
    filterHeroOnly: true,
    shuffleDeckOnFinish: true,
    promptLabel: "Mage's Word: Optionally add a Hero from your deck to your hand"
  });
}

export function maybeEnqueueAdarmaPrompts(
  state: MatchState,
  defenderHeroId: string
): MatchState {
  if (state.winner) return state;
  const inst = state.cards[defenderHeroId];
  if (!inst) return state;
  const owner = inst.commanderId;
  if (!state.nextTurnFlags.adarmaSearchOnPowerUpByPlayer[owner]) return state;
  const hasCandidate = state.players[owner].deck.some((id) => {
    const d = getCardDefinition(state.cards[id]!.definitionCode);
    return d.category === 'HERO' && d.name.includes('Gladiator') && d.code !== 'GLHEIT0028';
  });
  if (!hasCandidate) return state;
  return enqueuePendingPrompt(state, {
    playerId: owner,
    kind: 'ADD_FROM_DECK',
    sourceCode: 'GLHEIT0028',
    optional: true,
    remainingCount: 1,
    filterHeroOnly: true,
    filterGladiatorNonAdarma: true,
    shuffleDeckOnFinish: true,
    promptLabel: 'Gladiator Adarma: Optionally add a Gladiator Hero from your deck'
  });
}

export function getPromptCandidateColumns(
  state: MatchState,
  prompt: PendingTriggerPrompt,
  cardInstanceId: string
): ColumnIndex[] {
  if (prompt.kind !== 'INVOKE_FROM_DECK') return [];
  const subjectToDice = prompt.subjectToDice ?? false;
  const cols: ColumnIndex[] = [];
  for (const colIdx of [0, 1, 2] as const) {
    if (
      canInvokeIntoColumn(state, prompt.playerId, cardInstanceId, colIdx, {
        subjectToDice,
        sourceZone: 'DECK'
      }).ok
    ) {
      cols.push(colIdx);
    }
  }
  return cols;
}

export function getPromptCandidateCards(
  state: MatchState,
  prompt: PendingTriggerPrompt
): string[] {
  const p = state.players[prompt.playerId];
  if (prompt.kind === 'DISCARD_FROM_HAND') {
    return p.hand.slice();
  }
  if (prompt.kind === 'ADD_FROM_DECK') {
    return p.deck.filter((id) => {
      const def = getCardDefinition(state.cards[id]!.definitionCode);
      if (prompt.filterHeroOnly && def.category !== 'HERO') return false;
      if (prompt.filterGladiatorNonAdarma) {
        if (!def.name.includes('Gladiator') || def.code === 'GLHEIT0028') return false;
      }
      if (prompt.filterAmazonicaHero) {
        if (def.category !== 'HERO' || !def.name.includes('Amazonica')) return false;
      }
      if (prompt.maxLevelExclusive !== undefined && (def.level === null || def.level >= prompt.maxLevelExclusive)) {
        return false;
      }
      return true;
    });
  }
  if (prompt.kind === 'ADD_FROM_ARK') {
    return p.ark.filter((id) => {
      const def = getCardDefinition(state.cards[id]!.definitionCode);
      if (prompt.filterHeroOnly && def.category !== 'HERO') return false;
      return true;
    });
  }
  if (prompt.kind === 'SHUFFLE_FROM_ARK') {
    return p.ark.slice();
  }
  if (prompt.kind === 'REORDER_TOP_DECK') {
    return prompt.topDeckIds ? prompt.topDeckIds.slice() : [];
  }
  if (prompt.kind === 'INVOKE_FROM_DECK') {
    return p.deck.filter((id) => {
      const def = getCardDefinition(state.cards[id]!.definitionCode);
      if (def.category !== 'HERO' || def.level === null) return false;
      if (prompt.filterHeroTypes && (!def.heroType || !prompt.filterHeroTypes.includes(def.heroType))) {
        return false;
      }
      if (prompt.maxLevelExclusive !== undefined && def.level >= prompt.maxLevelExclusive) {
        return false;
      }
      return getPromptCandidateColumns(state, prompt, id).length > 0;
    });
  }
  return [];
}

function isPromptSatisfiable(state: MatchState, prompt: PendingTriggerPrompt): boolean {
  if (prompt.remainingCount <= 0) return false;
  if (prompt.kind === 'OPTIONAL_DRAW') {
    return state.players[prompt.playerId].deck.length >= 1;
  }
  if (prompt.kind === 'OPTIONAL_REROLL') {
    return state.dice.rolledThisTurn;
  }
  return getPromptCandidateCards(state, prompt).length > 0;
}

export function activatePendingPromptWindowIfNeeded(
  state: MatchState,
  fallbackPriority?: PriorityWindow
): MatchState {
  if (state.winner !== null) {
    return { ...state, pendingPrompts: [], returnPriorityAfterPrompts: null };
  }

  let next = state;
  while (next.pendingPrompts.length > 0 && !isPromptSatisfiable(next, next.pendingPrompts[0]!)) {
    const dropped = next.pendingPrompts[0]!;
    if (dropped.shuffleDeckOnFinish) {
      const [shuffled, rngState] = shuffleSeeded(next.players[dropped.playerId].deck, next.rngState);
      next = {
        ...next,
        rngState,
        players: {
          ...next.players,
          [dropped.playerId]: { ...next.players[dropped.playerId], deck: shuffled }
        }
      };
    }
    next = { ...next, pendingPrompts: next.pendingPrompts.slice(1) };
  }

  if (next.pendingPrompts.length > 0) {
    const head = next.pendingPrompts[0]!;
    const returnPriority = next.returnPriorityAfterPrompts ?? fallbackPriority ?? next.priority;
    return {
      ...next,
      returnPriorityAfterPrompts: returnPriority,
      priority: {
        kind: 'TRIGGER_WINDOW',
        holder: head.playerId,
        pendingAttack: returnPriority.pendingAttack ?? null,
        pendingFallIds: returnPriority.pendingFallIds ?? [],
        pendingInvokedHeroId: returnPriority.pendingInvokedHeroId ?? null,
        nextPhase: returnPriority.nextPhase
      }
    };
  }

  if (next.returnPriorityAfterPrompts) {
    const restored = next.returnPriorityAfterPrompts;
    return {
      ...next,
      returnPriorityAfterPrompts: null,
      priority: restored
    };
  }

  return fallbackPriority ? { ...next, priority: fallbackPriority } : next;
}

export function resolveHeadPendingPrompt(
  state: MatchState,
  playerId: PlayerId,
  choice: { cardInstanceId?: string; columnIndex?: ColumnIndex }
): MatchState {
  const head = state.pendingPrompts[0];
  if (!head || head.playerId !== playerId || state.priority.kind !== 'TRIGGER_WINDOW') {
    throw new Error('No matching pending trigger prompt for player');
  }

  let next = state;
  if (head.kind === 'OPTIONAL_DRAW') {
    const count = head.drawCountOnAccept ?? 1;
    next = drawCardsWithDeckOutCheck(next, playerId, count);
    next = { ...next, pendingPrompts: next.pendingPrompts.slice(1) };
    return activatePendingPromptWindowIfNeeded(next);
  }

  if (head.kind === 'OPTIONAL_REROLL') {
    const prevRedLimitCleared = next.dice.redLimitCleared;
    const prevInvocationsUsed = next.dice.invocationsUsed;
    next = rollTurnDice(next);
    next = {
      ...next,
      dice: {
        ...next.dice,
        redLimitCleared: prevRedLimitCleared,
        invocationsUsed: prevInvocationsUsed
      }
    };
    const nextCount = head.remainingCount - 1;
    const updatedQueue =
      nextCount > 0
        ? [{ ...head, remainingCount: nextCount }, ...next.pendingPrompts.slice(1)]
        : next.pendingPrompts.slice(1);
    next = { ...next, pendingPrompts: updatedQueue };
    return activatePendingPromptWindowIfNeeded(next);
  }

  if (head.kind === 'REORDER_TOP_DECK') {
    const chosenId = choice.cardInstanceId;
    const remainingIds = head.topDeckIds ?? [];
    if (!chosenId || !remainingIds.includes(chosenId)) {
      throw new Error('Invalid card choice for REORDER_TOP_DECK');
    }
    const p = next.players[playerId];
    const topCount = head.topDeckCount ?? remainingIds.length;
    const insertAt = Math.max(0, topCount - head.remainingCount);
    const deckWithout = removeById(p.deck, chosenId);
    let updatedDeck = [
      ...deckWithout.slice(0, insertAt),
      chosenId,
      ...deckWithout.slice(insertAt)
    ];
    const nextRemainingIds = removeById(remainingIds, chosenId);
    const nextCount = head.remainingCount - 1;
    if (nextRemainingIds.length === 1) {
      const lastId = nextRemainingIds[0]!;
      const withoutLast = removeById(updatedDeck, lastId);
      const lastInsertAt = Math.min(withoutLast.length, insertAt + 1);
      updatedDeck = [
        ...withoutLast.slice(0, lastInsertAt),
        lastId,
        ...withoutLast.slice(lastInsertAt)
      ];
      next = {
        ...next,
        players: {
          ...next.players,
          [playerId]: {
            ...p,
            deck: updatedDeck
          }
        },
        pendingPrompts: next.pendingPrompts.slice(1)
      };
      return activatePendingPromptWindowIfNeeded(next);
    }
    next = {
      ...next,
      players: {
        ...next.players,
        [playerId]: {
          ...p,
          deck: updatedDeck
        }
      }
    };
    const updatedQueue =
      nextCount > 0 && nextRemainingIds.length > 0
        ? [
            { ...head, remainingCount: nextCount, topDeckIds: nextRemainingIds },
            ...next.pendingPrompts.slice(1)
          ]
        : next.pendingPrompts.slice(1);
    next = { ...next, pendingPrompts: updatedQueue };
    return activatePendingPromptWindowIfNeeded(next);
  }

  const candidates = getPromptCandidateCards(next, head);
  const chosenId = choice.cardInstanceId;
  if (!chosenId || !candidates.includes(chosenId)) {
    throw new Error('Selected card is not valid for this prompt');
  }

  if (head.kind === 'DISCARD_FROM_HAND') {
    const discardedCode = getCardDefinition(next.cards[chosenId]!.definitionCode).name;
    next = discardCardByEffect(next, chosenId);
    let remaining = next.pendingPrompts.slice(1);
    if (
      !next.winner &&
      head.triggerMerchantDrawOnDiscard &&
      discardedCode.includes('Merchant') &&
      next.players[playerId].deck.length >= 1
    ) {
      remaining = [
        {
          id: `prm_${next.nextIdSeq}`,
          playerId,
          kind: 'OPTIONAL_DRAW',
          sourceCode: 'MAWIEN0028',
          optional: true,
          remainingCount: 1,
          drawCountOnAccept: 1,
          promptLabel: 'Merchant of Ostia: Draw 1 extra card?'
        },
        ...remaining
      ];
      next = { ...next, nextIdSeq: next.nextIdSeq + 1 };
    }
    next = { ...next, pendingPrompts: remaining };
    return activatePendingPromptWindowIfNeeded(next);
  }

  if (head.kind === 'ADD_FROM_DECK') {
    const p = next.players[playerId];
    const [shuffled, rngState] = shuffleSeeded(removeById(p.deck, chosenId), next.rngState);
    next = {
      ...next,
      rngState,
      players: {
        ...next.players,
        [playerId]: {
          ...p,
          deck: shuffled,
          hand: pushTop(p.hand, chosenId)
        }
      },
      nextTurnFlags:
        head.sourceCode === 'MAWIEN0015'
          ? {
              ...next.nextTurnFlags,
              magesWordUsedThisTurnByPlayer: {
                ...next.nextTurnFlags.magesWordUsedThisTurnByPlayer,
                [playerId]: true
              }
            }
          : next.nextTurnFlags
    };
    const nextCount = head.remainingCount - 1;
    const updatedQueue =
      nextCount > 0
        ? [{ ...head, remainingCount: nextCount }, ...next.pendingPrompts.slice(1)]
        : next.pendingPrompts.slice(1);
    next = { ...next, pendingPrompts: updatedQueue };
    return activatePendingPromptWindowIfNeeded(next);
  }

  if (head.kind === 'ADD_FROM_ARK') {
    const p = next.players[playerId];
    next = {
      ...next,
      players: {
        ...next.players,
        [playerId]: {
          ...p,
          ark: removeById(p.ark, chosenId),
          hand: pushTop(p.hand, chosenId)
        }
      }
    };
    const nextCount = head.remainingCount - 1;
    const updatedQueue =
      nextCount > 0
        ? [{ ...head, remainingCount: nextCount }, ...next.pendingPrompts.slice(1)]
        : next.pendingPrompts.slice(1);
    next = { ...next, pendingPrompts: updatedQueue };
    return activatePendingPromptWindowIfNeeded(next);
  }

  if (head.kind === 'SHUFFLE_FROM_ARK') {
    next = shuffleIntoOwnerDeck(next, [chosenId]);
    const nextCount = head.remainingCount - 1;
    if (nextCount <= 0 && head.drawAfterCount && head.drawAfterCount > 0) {
      next = drawCardsWithDeckOutCheck(next, playerId, head.drawAfterCount);
    }
    const updatedQueue =
      nextCount > 0
        ? [{ ...head, remainingCount: nextCount }, ...next.pendingPrompts.slice(1)]
        : next.pendingPrompts.slice(1);
    next = { ...next, pendingPrompts: updatedQueue };
    return activatePendingPromptWindowIfNeeded(next);
  }

  if (head.kind === 'INVOKE_FROM_DECK') {
    const legalCols = getPromptCandidateColumns(next, head, chosenId);
    const colIdx =
      choice.columnIndex !== undefined && legalCols.includes(choice.columnIndex)
        ? choice.columnIndex
        : legalCols[0];
    if (colIdx === undefined) {
      throw new Error('No legal Invocation Column for selected Hero');
    }
    const prevPowerArea = next.powerArea;
    next = placeHeroIntoColumn(
      next,
      playerId,
      chosenId,
      colIdx,
      { subjectToDice: head.subjectToDice ?? false, sourceZone: 'DECK' },
      sendToOwnerArk
    );
    next = applyManicaArkTriggers(prevPowerArea, next);
    next = maybeEnqueueMagesWordPrompt(next, playerId, chosenId);
    const nextCount = head.remainingCount - 1;
    const tail = next.pendingPrompts.slice(1);
    const updatedQueue =
      nextCount > 0 ? [{ ...head, remainingCount: nextCount }, ...tail] : tail;
    next = { ...next, pendingPrompts: updatedQueue };
    return activatePendingPromptWindowIfNeeded(next);
  }

  return next;
}

export function declineHeadPendingPrompt(
  state: MatchState,
  playerId: PlayerId
): MatchState {
  const head = state.pendingPrompts[0];
  if (!head || head.playerId !== playerId || state.priority.kind !== 'TRIGGER_WINDOW') {
    return state;
  }
  if (!head.optional) {
    throw new Error('This prompt is mandatory and cannot be skipped');
  }
  let next = state;
  if (head.shuffleDeckOnFinish) {
    const [shuffled, rngState] = shuffleSeeded(next.players[playerId].deck, next.rngState);
    next = {
      ...next,
      rngState,
      players: {
        ...next.players,
        [playerId]: { ...next.players[playerId], deck: shuffled }
      }
    };
  }
  next = { ...next, pendingPrompts: next.pendingPrompts.slice(1) };
  return activatePendingPromptWindowIfNeeded(next);
}
