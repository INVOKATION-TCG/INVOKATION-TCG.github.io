import { getCardDefinition } from '../data/catalog.js';
import { drawTop, pushTop, removeById, shuffleSeeded, topOf } from '../core/collections.js';
import {
  canInvokeIntoColumn,
  checkWinConditions,
  findHeroLocation,
  getAlphaHeroesOf,
  getEffectiveForce,
  opponentOf,
  placeHeroIntoColumn,
  recomputeAuras
} from '../core/columns.js';
import { sendToOwnerArk, shuffleIntoOwnerDeck } from '../core/ownership.js';
import {
  drawCardsWithDeckOutCheck,
  moveCardFromHandToDeckAndShuffle
} from '../core/phases.js';
import { nextInt } from '../core/rng.js';
import {
  discardCardByEffect,
  enqueuePendingPrompt,
  maybeEnqueueMagesWordPrompt
} from '../core/prompts.js';
import type { ColumnIndex, EffectTargets, MatchState, PlayerId } from '../types.js';
import type { CardEffectHandler } from './registry.js';

function getLegalColsForDeckHero(
  state: MatchState,
  playerId: PlayerId,
  heroId: string,
  subjectToDice = false
): ColumnIndex[] {
  const cols: ColumnIndex[] = [];
  for (const colIdx of [0, 1, 2] as const) {
    if (canInvokeIntoColumn(state, playerId, heroId, colIdx, { subjectToDice, sourceZone: 'DECK' }).ok) {
      cols.push(colIdx);
    }
  }
  return cols;
}

function getRomanAlphas(state: MatchState): string[] {
  const res: string[] = [];
  for (const pid of ['p1', 'p2'] as const) {
    for (const id of getAlphaHeroesOf(state, pid)) {
      const def = getCardDefinition(state.cards[id]!.definitionCode);
      if (def.civilization === 'ROM') res.push(id);
    }
  }
  return res;
}

function getAllArenaTargets(state: MatchState): string[] {
  const res: string[] = [
    ...getAlphaHeroesOf(state, 'p1'),
    ...getAlphaHeroesOf(state, 'p2')
  ];
  for (const slot of state.powerArea) {
    const top = slot.stack[slot.stack.length - 1];
    if (top) res.push(top);
  }
  return res;
}

function getAmazonicaAlphas(state: MatchState): string[] {
  const res: string[] = [];
  for (const pid of ['p1', 'p2'] as const) {
    for (const id of getAlphaHeroesOf(state, pid)) {
      const def = getCardDefinition(state.cards[id]!.definitionCode);
      if (def.name.includes('Amazonica')) res.push(id);
    }
  }
  return res;
}

function hasAmazonicaInHand(state: MatchState, playerId: PlayerId, excludeId?: string): boolean {
  return state.players[playerId].hand.some((id) => {
    if (id === excludeId) return false;
    const d = getCardDefinition(state.cards[id]!.definitionCode);
    return d.category === 'HERO' && d.name.includes('Amazonica');
  });
}

function getAfterlifeEligibleEntries(state: MatchState) {
  return state.fallenInBattleHistory.filter((entry) => {
    if (state.turnNumber - entry.fallenTurn > 1) return false;
    if (!state.players[entry.ownerId].ark.includes(entry.cardInstanceId)) return false;
    const col = state.players[entry.commanderId].columns[entry.columnIndex];
    return col.cards.length <= entry.positionIndex;
  });
}

function getAmazonicaOrderDiscards(
  state: MatchState,
  playerId: PlayerId,
  excludeCardId?: string
): string[] {
  return state.players[playerId].hand.filter((discardId) => {
    if (discardId === excludeCardId) return false;
    const dDef = getCardDefinition(state.cards[discardId]!.definitionCode);
    return dDef.category === 'HERO' && dDef.name.includes('Amazonica') && dDef.level !== null;
  });
}

export const POWERUP_HANDLERS: CardEffectHandler[] = [
  {
    code: 'GLHEIT0002', // Gladiator's Frusta (Permanent): Roman Hero +5F & 2 attacks
    canActivate(state, _pid, _id, targets) {
      if (state.sequence.active) return false;
      const romans = getRomanAlphas(state);
      if (romans.length === 0) return false;
      if (targets?.targetCardInstanceId && !romans.includes(targets.targetCardInstanceId)) {
        return false;
      }
      return true;
    },
    enumerateTargets(state, playerId) {
      const ownRomans = getAlphaHeroesOf(state, playerId).filter(
        (id) => getCardDefinition(state.cards[id]!.definitionCode).civilization === 'ROM'
      );
      const list = ownRomans.length > 0 ? ownRomans : getRomanAlphas(state);
      return list.map((id) => ({ targetCardInstanceId: id }));
    },
    resolve(state, entry) {
      const targetId = entry.targets.targetCardInstanceId ?? getRomanAlphas(state)[0];
      if (!targetId) return state;
      const loc = findHeroLocation(state, targetId);
      if (!loc?.isAlpha) return state;
      const target = state.cards[targetId]!;
      const source = state.cards[entry.sourceInstanceId]!;
      return {
        ...state,
        cards: {
          ...state.cards,
          [entry.sourceInstanceId]: { ...source, targetCardInstanceId: targetId },
          [targetId]: {
            ...target,
            attachedPowerUpIds: pushTop(target.attachedPowerUpIds, entry.sourceInstanceId),
            forceModifiers: [
              ...target.forceModifiers,
              {
                id: `mod_${entry.id}`,
                sourceInstanceId: entry.sourceInstanceId,
                kind: 'ADD',
                value: 5,
                duration: 'PERMANENT_IN_ARENA'
              }
            ]
          }
        }
      };
    }
  },
  {
    code: 'GLHEIT0034', // Gladiator's Manica (Permanent): 1/turn Roman Hero cannot fall in battle
    canActivate(state, _pid, _id, targets) {
      if (state.sequence.active) return false;
      const romans = getRomanAlphas(state);
      if (romans.length === 0) return false;
      if (targets?.targetCardInstanceId && !romans.includes(targets.targetCardInstanceId)) {
        return false;
      }
      return true;
    },
    enumerateTargets(state, playerId) {
      const ownRomans = getAlphaHeroesOf(state, playerId).filter(
        (id) => getCardDefinition(state.cards[id]!.definitionCode).civilization === 'ROM'
      );
      const list = ownRomans.length > 0 ? ownRomans : getRomanAlphas(state);
      return list.map((id) => ({ targetCardInstanceId: id }));
    },
    resolve(state, entry) {
      const targetId = entry.targets.targetCardInstanceId ?? getRomanAlphas(state)[0];
      if (!targetId) return state;
      const loc = findHeroLocation(state, targetId);
      if (!loc?.isAlpha) return state;
      const target = state.cards[targetId]!;
      const source = state.cards[entry.sourceInstanceId]!;
      return {
        ...state,
        cards: {
          ...state.cards,
          [entry.sourceInstanceId]: { ...source, targetCardInstanceId: targetId },
          [targetId]: {
            ...target,
            attachedPowerUpIds: pushTop(target.attachedPowerUpIds, entry.sourceInstanceId),
            cannotFallInBattleRemaining: Math.max(1, target.cannotFallInBattleRemaining)
          }
        }
      };
    }
  },
  {
    code: 'GLHEIT0020', // Not a Chance: Target card in Arena -> negate & destroy. Total restriction: cannot Invoke this turn.
    canActivate(state, playerId, _id, targets) {
      // Rulebook 13.7: Total restriction ("cannot Invoke this turn") blocked if already invoked this turn
      if (state.players[playerId].hasInvokedThisTurn) return false;
      const arena = getAllArenaTargets(state);
      if (arena.length === 0) return false;
      if (targets?.targetCardInstanceId && !arena.includes(targets.targetCardInstanceId)) {
        return false;
      }
      return true;
    },
    enumerateTargets(state) {
      return getAllArenaTargets(state).map((id) => ({ targetCardInstanceId: id }));
    },
    resolve(state, entry) {
      const targetId = entry.targets.targetCardInstanceId ?? getAllArenaTargets(state)[0];
      let next = state;
      if (targetId) {
        // Mark any sequence entry sourced by targetId as negated
        const updatedEntries = next.sequence.entries.map((se) =>
          se.sourceInstanceId === targetId ? { ...se, negated: true } : se
        );
        next = {
          ...next,
          sequence: { ...next.sequence, entries: updatedEntries }
        };
        const isInArena = getAllArenaTargets(next).includes(targetId);
        if (isInArena) {
          next = sendToOwnerArk(next, targetId);
        }
      }
      const p = next.players[entry.activatingPlayerId];
      return {
        ...next,
        players: {
          ...next.players,
          [entry.activatingPlayerId]: {
            ...p,
            cannotInvokeRestOfTurn: true
          }
        }
      };
    }
  },
  {
    code: 'MAWIEN0030', // Veto Power: Negate a Power-up or Aligner card underneath this card
    canActivate(state, _pid, _id, targets) {
      if (!state.sequence.active) return false;
      const last = state.sequence.entries[state.sequence.entries.length - 1];
      if (!last || (last.kind !== 'POWER_UP' && last.kind !== 'ALIGNER')) return false;
      if (
        targets?.powerSlotIndex !== undefined &&
        last.targets.powerSlotIndex !== undefined &&
        targets.powerSlotIndex !== last.targets.powerSlotIndex
      ) {
        return false;
      }
      return true;
    },
    enumerateTargets(state) {
      const last = state.sequence.entries[state.sequence.entries.length - 1];
      if (!last || last.targets.powerSlotIndex === undefined) return [];
      return [
        {
          powerSlotIndex: last.targets.powerSlotIndex,
          targetCardInstanceId: last.sourceInstanceId
        }
      ];
    },
    resolve(state, entry) {
      const slotIndex = entry.targets.powerSlotIndex ?? 0;
      const myIdx = state.sequence.entries.findIndex((e) => e.id === entry.id);
      if (myIdx <= 0) return state;
      // Find the closest non-negated POWER_UP/ALIGNER entry in the same slot underneath
      for (let i = myIdx - 1; i >= 0; i--) {
        const candidate = state.sequence.entries[i]!;
        if (
          (candidate.kind === 'POWER_UP' || candidate.kind === 'ALIGNER') &&
          candidate.targets.powerSlotIndex === slotIndex
        ) {
          const updatedEntries = state.sequence.entries.map((e, idx) =>
            idx === i ? { ...e, negated: true } : e
          );
          return {
            ...state,
            sequence: { ...state.sequence, entries: updatedEntries }
          };
        }
      }
      return state;
    }
  },
  {
    code: 'MAWIEN0025', // Merchant of Corinth: Add a Level 1 Hero from your deck to your hand
    canActivate(state, playerId) {
      if (state.sequence.active) return true;
      return state.players[playerId].deck.some((id) => {
        const def = getCardDefinition(state.cards[id]!.definitionCode);
        return def.category === 'HERO' && def.level === 1;
      });
    },
    enumerateTargets(state, playerId) {
      const lv1s = state.players[playerId].deck.filter((id) => {
        const def = getCardDefinition(state.cards[id]!.definitionCode);
        return def.category === 'HERO' && def.level === 1;
      });
      return lv1s.map((id) => ({ targetCardInstanceId: id }));
    },
    resolve(state, entry) {
      const pid = entry.activatingPlayerId;
      const p = state.players[pid];
      const eligible = p.deck.filter((id) => {
        const def = getCardDefinition(state.cards[id]!.definitionCode);
        return def.category === 'HERO' && def.level === 1;
      });
      if (eligible.length === 0) return state;
      const chosen =
        entry.targets.targetCardInstanceId && eligible.includes(entry.targets.targetCardInstanceId)
          ? entry.targets.targetCardInstanceId
          : eligible[0]!;
      const [shuffled, rngState] = shuffleSeeded(removeById(p.deck, chosen), state.rngState);
      return {
        ...state,
        rngState,
        players: {
          ...state.players,
          [pid]: {
            ...p,
            deck: shuffled,
            hand: pushTop(p.hand, chosen)
          }
        }
      };
    }
  },
  {
    code: 'MAWIEN0029', // Merchant of Manching: Draw 2 cards. Challenger draws 1 card.
    canActivate() {
      return true;
    },
    enumerateTargets() {
      return [{}];
    },
    resolve(state, entry) {
      let next = drawCardsWithDeckOutCheck(state, entry.activatingPlayerId, 2);
      if (next.winner) return next;
      next = drawCardsWithDeckOutCheck(next, opponentOf(entry.activatingPlayerId), 1);
      return next;
    }
  },
  {
    code: 'MAWIEN0020', // Harnessing Chance (Permanent)
    canActivate(state) {
      return !state.sequence.active;
    },
    enumerateTargets() {
      return [{}];
    },
    resolve(state) {
      // Passive condition evaluated dynamically by combat.ts (isAttackBlockedByHarnessingChance)
      return state;
    }
  },
  {
    code: 'GLHEIT0003', // Gladiator's Net: Discard Roman Hero -> target Arena Hero, negate all other cards targeting it + draw 1
    canActivate(state, playerId, cardInstanceId, targets) {
      const romanDiscards = state.players[playerId].hand.filter((id) => {
        if (id === cardInstanceId) return false;
        const d = getCardDefinition(state.cards[id]!.definitionCode);
        return d.category === 'HERO' && d.civilization === 'ROM';
      });
      if (romanDiscards.length === 0) return false;
      const arenaHeroes = [...getAlphaHeroesOf(state, 'p1'), ...getAlphaHeroesOf(state, 'p2')];
      if (arenaHeroes.length === 0) return false;
      if (targets?.discardInstanceIds && !romanDiscards.includes(targets.discardInstanceIds[0] ?? '')) {
        return false;
      }
      if (targets?.targetCardInstanceId && !arenaHeroes.includes(targets.targetCardInstanceId)) {
        return false;
      }
      return true;
    },
    enumerateTargets(state, playerId, cardInstanceId) {
      const romanDiscards = state.players[playerId].hand.filter((id) => {
        if (id === cardInstanceId) return false;
        const d = getCardDefinition(state.cards[id]!.definitionCode);
        return d.category === 'HERO' && d.civilization === 'ROM';
      });
      if (romanDiscards.length === 0) return [];
      const arenaHeroes = [...getAlphaHeroesOf(state, 'p1'), ...getAlphaHeroesOf(state, 'p2')];
      const out: EffectTargets[] = [];
      for (const discardId of romanDiscards) {
        for (const targetId of arenaHeroes) {
          out.push({ discardInstanceIds: [discardId], targetCardInstanceId: targetId });
        }
      }
      return out;
    },
    resolve(state, entry) {
      const pid = entry.activatingPlayerId;
      const discardId = entry.targets.discardInstanceIds?.[0];
      const targetId = entry.targets.targetCardInstanceId;
      if (!discardId || !state.players[pid].hand.includes(discardId)) return state;
      let next = discardCardByEffect(state, discardId);
      if (targetId && findHeroLocation(next, targetId)?.isAlpha) {
        // Negate all other Sequence entries targeting targetId
        next = {
          ...next,
          sequence: {
            ...next.sequence,
            entries: next.sequence.entries.map((se) =>
              se.id !== entry.id &&
              (se.targets.targetCardInstanceId === targetId || se.targets.secondaryTargetCardInstanceId === targetId)
                ? { ...se, negated: true }
                : se
            )
          }
        };
        const targetInst = next.cards[targetId]!;
        const attachedToRemove = targetInst.attachedPowerUpIds.slice();
        next = {
          ...next,
          cards: {
            ...next.cards,
            [targetId]: {
              ...targetInst,
              attachedPowerUpIds: [],
              forceModifiers: [],
              cannotAttackThisTurn: false,
              cannotBeAttackedThisTurn: false,
              cannotFallInBattleRemaining: 0,
              skillsNegatedUntilTurnEnd: false
            }
          }
        };
        for (const pId of attachedToRemove) {
          next = sendToOwnerArk(next, pId);
        }
      }
      return drawCardsWithDeckOutCheck(next, pid, 1);
    }
  },
  {
    code: 'GLHEIT0004', // Gladiator's Resilience: When Roman Hero falls in battle, invoke <=2 BST/WAR lower Lv from deck
    canActivate(state, playerId) {
      if (state.priority.kind !== 'POST_FALL' || state.priority.pendingFallIds.length === 0) {
        return false;
      }
      const romanLevels = state.priority.pendingFallIds
        .map((fid) => getCardDefinition(state.cards[fid]!.definitionCode))
        .filter((d) => d.category === 'HERO' && d.civilization === 'ROM' && d.level !== null)
        .map((d) => d.level!);
      if (romanLevels.length === 0) return false;
      const maxLv = Math.max(...romanLevels);
      return state.players[playerId].deck.some((id) => {
        const d = getCardDefinition(state.cards[id]!.definitionCode);
        return (
          d.category === 'HERO' &&
          d.level !== null &&
          d.level < maxLv &&
          (d.heroType === 'BST' || d.heroType === 'WAR') &&
          getLegalColsForDeckHero(state, playerId, id).length > 0
        );
      });
    },
    enumerateTargets() {
      return [{}];
    },
    resolve(state, entry) {
      const pid = entry.activatingPlayerId;
      const romanLevels = state.priority.pendingFallIds
        .map((fid) => getCardDefinition(state.cards[fid]!.definitionCode))
        .filter((d) => d.category === 'HERO' && d.civilization === 'ROM' && d.level !== null)
        .map((d) => d.level!);
      if (romanLevels.length === 0) return state;
      const maxLv = Math.max(...romanLevels);
      return enqueuePendingPrompt(state, {
        playerId: pid,
        kind: 'INVOKE_FROM_DECK',
        sourceCode: 'GLHEIT0004',
        optional: true,
        remainingCount: 2,
        filterHeroTypes: ['BST', 'WAR'],
        maxLevelExclusive: maxLv,
        subjectToDice: false,
        shuffleDeckOnFinish: true,
        promptLabel: "Gladiator's Resilience: Invoke up to 2 Beast/Warrior Heroes of lower Level"
      });
    }
  },
  {
    code: 'GLHEIT0032', // Natural Selection: Destroy & negate all non-Beast Alpha Heroes
    canActivate(state) {
      return [...getAlphaHeroesOf(state, 'p1'), ...getAlphaHeroesOf(state, 'p2')].some(
        (id) => getCardDefinition(state.cards[id]!.definitionCode).heroType !== 'BST'
      );
    },
    enumerateTargets() {
      return [{}];
    },
    resolve(state) {
      let next = state;
      const targets = [...getAlphaHeroesOf(next, 'p1'), ...getAlphaHeroesOf(next, 'p2')].filter(
        (id) => getCardDefinition(next.cards[id]!.definitionCode).heroType !== 'BST'
      );
      if (targets.length === 0) return next;
      const targetSet = new Set(targets);
      const updatedCards = { ...next.cards };
      for (const id of targets) {
        updatedCards[id] = { ...updatedCards[id]!, skillsNegatedUntilTurnEnd: true };
      }
      next = {
        ...next,
        cards: updatedCards,
        sequence: {
          ...next.sequence,
          entries: next.sequence.entries.map((se) =>
            se.kind === 'HERO_SKILL' && targetSet.has(se.sourceInstanceId) ? { ...se, negated: true } : se
          )
        }
      };
      for (const id of targets) {
        if (findHeroLocation(next, id)) {
          next = sendToOwnerArk(next, id);
        }
      }
      return next;
    }
  },
  {
    code: 'GLHEIT0035', // Gladiator's Pugio: Invoke Lv<=3 Roman Hero from deck with +5F
    canActivate(state, playerId, _id, targets) {
      const subjectToDice = state.turnPlayer === playerId && state.phase !== 'BATTLE';
      const eligible = state.players[playerId].deck.filter((id) => {
        const d = getCardDefinition(state.cards[id]!.definitionCode);
        return (
          d.category === 'HERO' &&
          d.civilization === 'ROM' &&
          d.level !== null &&
          d.level <= 3 &&
          getLegalColsForDeckHero(state, playerId, id, subjectToDice).length > 0
        );
      });
      if (eligible.length === 0) return false;
      if (targets?.targetCardInstanceId) {
        if (!eligible.includes(targets.targetCardInstanceId)) return false;
        if (targets.columnIndex !== undefined) {
          return canInvokeIntoColumn(state, playerId, targets.targetCardInstanceId, targets.columnIndex, {
            subjectToDice,
            sourceZone: 'DECK'
          }).ok;
        }
      }
      return true;
    },
    enumerateTargets(state, playerId) {
      const subjectToDice = state.turnPlayer === playerId && state.phase !== 'BATTLE';
      const out: EffectTargets[] = [];
      for (const id of state.players[playerId].deck) {
        const d = getCardDefinition(state.cards[id]!.definitionCode);
        if (d.category !== 'HERO' || d.civilization !== 'ROM' || d.level === null || d.level > 3) continue;
        for (const colIdx of getLegalColsForDeckHero(state, playerId, id, subjectToDice)) {
          out.push({ targetCardInstanceId: id, columnIndex: colIdx });
        }
      }
      return out;
    },
    resolve(state, entry) {
      const pid = entry.activatingPlayerId;
      const subjectToDice = state.turnPlayer === pid && state.phase !== 'BATTLE';
      const targetId = entry.targets.targetCardInstanceId;
      if (!targetId || !state.players[pid].deck.includes(targetId)) return state;
      const colIdx = entry.targets.columnIndex ?? getLegalColsForDeckHero(state, pid, targetId, subjectToDice)[0];
      if (colIdx === undefined) return state;
      if (!canInvokeIntoColumn(state, pid, targetId, colIdx, { subjectToDice, sourceZone: 'DECK' }).ok) {
        return state;
      }
      let next = placeHeroIntoColumn(state, pid, targetId, colIdx, { subjectToDice, sourceZone: 'DECK' }, sendToOwnerArk);
      const [shuffled, rngState] = shuffleSeeded(next.players[pid].deck, next.rngState);
      const invokedInst = next.cards[targetId]!;
      next = {
        ...next,
        rngState,
        players: { ...next.players, [pid]: { ...next.players[pid], deck: shuffled } },
        cards: {
          ...next.cards,
          [targetId]: {
            ...invokedInst,
            forceModifiers: [
              ...invokedInst.forceModifiers,
              {
                id: `pugio_${entry.id}`,
                sourceInstanceId: entry.sourceInstanceId,
                kind: 'ADD',
                value: 5,
                duration: 'WHILE_ALPHA'
              }
            ]
          }
        }
      };
      return maybeEnqueueMagesWordPrompt(next, pid, targetId);
    }
  },
  {
    code: 'GLHEIT0036', // Gladiator's Sica: Target Roman Hero -> negate all other Heroes' skills this turn
    canActivate(state, _pid, _id, targets) {
      const romans = getRomanAlphas(state);
      if (romans.length === 0) return false;
      if (targets?.targetCardInstanceId && !romans.includes(targets.targetCardInstanceId)) return false;
      return true;
    },
    enumerateTargets(state, playerId) {
      const own = getAlphaHeroesOf(state, playerId).filter(
        (id) => getCardDefinition(state.cards[id]!.definitionCode).civilization === 'ROM'
      );
      const list = own.length > 0 ? own : getRomanAlphas(state);
      return list.map((id) => ({ targetCardInstanceId: id }));
    },
    resolve(state, entry) {
      const targetId = entry.targets.targetCardInstanceId;
      if (!targetId || !findHeroLocation(state, targetId)?.isAlpha) return state;
      const updatedCards = { ...state.cards };
      for (const [id, inst] of Object.entries(updatedCards)) {
        if (id !== targetId && getCardDefinition(inst.definitionCode).category === 'HERO') {
          updatedCards[id] = { ...inst, skillsNegatedUntilTurnEnd: true };
        }
      }
      return {
        ...state,
        cards: updatedCards,
        sequence: {
          ...state.sequence,
          entries: state.sequence.entries.map((se) =>
            se.kind === 'HERO_SKILL' && se.sourceInstanceId !== targetId ? { ...se, negated: true } : se
          )
        }
      };
    }
  },
  {
    code: 'GLHEIT0037', // Parma Shield: Target Roman Hero -> cannot attack or be attacked this turn
    canActivate(state, _pid, _id, targets) {
      const romans = getRomanAlphas(state);
      if (romans.length === 0) return false;
      if (targets?.targetCardInstanceId && !romans.includes(targets.targetCardInstanceId)) return false;
      return true;
    },
    enumerateTargets(state) {
      return getRomanAlphas(state).map((id) => ({ targetCardInstanceId: id }));
    },
    resolve(state, entry) {
      const targetId = entry.targets.targetCardInstanceId;
      if (!targetId || !findHeroLocation(state, targetId)?.isAlpha) return state;
      return {
        ...state,
        cards: {
          ...state.cards,
          [targetId]: {
            ...state.cards[targetId]!,
            cannotAttackThisTurn: true,
            cannotBeAttackedThisTurn: true
          }
        }
      };
    }
  },
  {
    code: 'GLHEIT0038', // Merchant of Acalan: Shuffle any number of hand cards into deck, draw same number
    canActivate(state, playerId, cardInstanceId, targets) {
      const others = state.players[playerId].hand.filter((id) => id !== cardInstanceId);
      if (others.length === 0) return false;
      if (targets?.selectedInstanceIds) {
        if (targets.selectedInstanceIds.length === 0) return false;
        const unique = new Set(targets.selectedInstanceIds);
        return unique.size === targets.selectedInstanceIds.length && targets.selectedInstanceIds.every((id) => others.includes(id));
      }
      return true;
    },
    enumerateTargets(state, playerId, cardInstanceId) {
      const others = state.players[playerId].hand.filter((id) => id !== cardInstanceId);
      if (others.length === 0) return [];
      const out: EffectTargets[] = others.map((id) => ({ selectedInstanceIds: [id] }));
      // Add smart multi-card subset (high-level bricks / duplicates > 1 card)
      const bricks = others.filter((id) => {
        const d = getCardDefinition(state.cards[id]!.definitionCode);
        return d.category === 'HERO' && (d.level ?? 0) >= 3;
      });
      if (bricks.length >= 2) {
        out.push({ selectedInstanceIds: bricks });
      }
      if (others.length >= 2 && others.length <= 5) {
        out.push({ selectedInstanceIds: others });
      }
      return out;
    },
    resolve(state, entry) {
      const pid = entry.activatingPlayerId;
      const p = state.players[pid];
      const sel = (entry.targets.selectedInstanceIds ?? []).filter((id) => p.hand.includes(id));
      if (sel.length === 0) return state;
      let newHand = p.hand;
      let newDeck = p.deck;
      for (const id of sel) {
        newHand = removeById(newHand, id);
        newDeck = pushTop(newDeck, id);
      }
      const [shuffled, rngState] = shuffleSeeded(newDeck, state.rngState);
      const next: MatchState = {
        ...state,
        rngState,
        players: { ...state.players, [pid]: { ...p, hand: newHand, deck: shuffled } }
      };
      return drawCardsWithDeckOutCheck(next, pid, sel.length);
    }
  },
  {
    code: 'MAWIEN0002', // Chaos Spellbook: Discard whole hand incl >=1 Mage -> add 2 Heroes from deck
    canActivate(state, playerId, cardInstanceId) {
      const others = state.players[playerId].hand.filter((id) => id !== cardInstanceId);
      const hasMage = others.some((id) => {
        const d = getCardDefinition(state.cards[id]!.definitionCode);
        return d.category === 'HERO' && d.heroType === 'MAG';
      });
      const deckHeroes = state.players[playerId].deck.filter(
        (id) => getCardDefinition(state.cards[id]!.definitionCode).category === 'HERO'
      );
      return hasMage && deckHeroes.length >= 2;
    },
    enumerateTargets() {
      return [{}];
    },
    resolve(state, entry) {
      const pid = entry.activatingPlayerId;
      const handNow = state.players[pid].hand.slice();
      const hasMage = handNow.some((id) => {
        const d = getCardDefinition(state.cards[id]!.definitionCode);
        return d.category === 'HERO' && d.heroType === 'MAG';
      });
      if (!hasMage) return state;
      let next = state;
      for (const id of handNow) {
        next = discardCardByEffect(next, id);
        if (next.winner) return next;
      }
      const explicit = entry.targets.selectedInstanceIds;
      if (explicit && explicit.length >= 2) {
        let p = next.players[pid];
        let deck = p.deck;
        let hand = p.hand;
        for (const hid of explicit.slice(0, 2)) {
          if (deck.includes(hid) && getCardDefinition(next.cards[hid]!.definitionCode).category === 'HERO') {
            deck = removeById(deck, hid);
            hand = pushTop(hand, hid);
          }
        }
        const [shuffled, rngState] = shuffleSeeded(deck, next.rngState);
        return {
          ...next,
          rngState,
          players: { ...next.players, [pid]: { ...p, deck: shuffled, hand } }
        };
      }
      return enqueuePendingPrompt(next, {
        playerId: pid,
        kind: 'ADD_FROM_DECK',
        sourceCode: 'MAWIEN0002',
        optional: false,
        remainingCount: 2,
        filterHeroOnly: true,
        shuffleDeckOnFinish: true,
        promptLabel: 'Chaos Spellbook: Add 2 Heroes from your deck to your hand'
      });
    }
  },
  {
    code: 'MAWIEN0015', // Mage's Word (Permanent): 1/turn invoking skill-less Hero -> may add Hero from deck
    canActivate(state) {
      return !state.sequence.active;
    },
    enumerateTargets() {
      return [{}];
    },
    resolve(state) {
      return state;
    }
  },
  {
    code: 'MAWIEN0016', // Mist of Chaos: If own Alpha has no skill -> negate all Heroes' skills this turn
    canActivate(state, playerId) {
      return getAlphaHeroesOf(state, playerId).some(
        (id) => !getCardDefinition(state.cards[id]!.definitionCode).hasSkill
      );
    },
    enumerateTargets() {
      return [{}];
    },
    resolve(state, entry) {
      const pid = entry.activatingPlayerId;
      const stillValid = getAlphaHeroesOf(state, pid).some(
        (id) => !getCardDefinition(state.cards[id]!.definitionCode).hasSkill
      );
      if (!stillValid) return state;
      const updatedCards = { ...state.cards };
      for (const [id, inst] of Object.entries(updatedCards)) {
        if (getCardDefinition(inst.definitionCode).category === 'HERO') {
          updatedCards[id] = { ...inst, skillsNegatedUntilTurnEnd: true };
        }
      }
      return {
        ...state,
        cards: updatedCards,
        sequence: {
          ...state.sequence,
          entries: state.sequence.entries.map((se) =>
            se.kind === 'HERO_SKILL' ? { ...se, negated: true } : se
          )
        }
      };
    }
  },
  {
    code: 'MAWIEN0017', // Hero's Oracle: If top of Challenger Ark is Aligner -> add Aligner from deck or Ark
    canActivate(state, playerId, _id, targets) {
      const opp = opponentOf(playerId);
      const topOpp = topOf(state.players[opp].ark);
      if (!topOpp || getCardDefinition(state.cards[topOpp]!.definitionCode).category !== 'ALIGNER') {
        return false;
      }
      const candidates = [...state.players[playerId].deck, ...state.players[playerId].ark].filter(
        (id) => getCardDefinition(state.cards[id]!.definitionCode).category === 'ALIGNER'
      );
      if (candidates.length === 0) return false;
      if (targets?.targetCardInstanceId && !candidates.includes(targets.targetCardInstanceId)) return false;
      return true;
    },
    enumerateTargets(state, playerId) {
      return [...state.players[playerId].deck, ...state.players[playerId].ark]
        .filter((id) => getCardDefinition(state.cards[id]!.definitionCode).category === 'ALIGNER')
        .map((id) => ({ targetCardInstanceId: id }));
    },
    resolve(state, entry) {
      const pid = entry.activatingPlayerId;
      const opp = opponentOf(pid);
      const topOpp = topOf(state.players[opp].ark);
      if (!topOpp || getCardDefinition(state.cards[topOpp]!.definitionCode).category !== 'ALIGNER') {
        return state;
      }
      const p = state.players[pid];
      const candidates = [...p.deck, ...p.ark].filter(
        (id) => getCardDefinition(state.cards[id]!.definitionCode).category === 'ALIGNER'
      );
      const chosen = entry.targets.targetCardInstanceId && candidates.includes(entry.targets.targetCardInstanceId)
        ? entry.targets.targetCardInstanceId
        : candidates[0];
      if (!chosen) return state;
      if (p.deck.includes(chosen)) {
        const [shuffled, rngState] = shuffleSeeded(removeById(p.deck, chosen), state.rngState);
        return {
          ...state,
          rngState,
          players: { ...state.players, [pid]: { ...p, deck: shuffled, hand: pushTop(p.hand, chosen) } }
        };
      }
      return {
        ...state,
        players: { ...state.players, [pid]: { ...p, ark: removeById(p.ark, chosen), hand: pushTop(p.hand, chosen) } }
      };
    }
  },
  {
    code: 'MAWIEN0018', // Combat Magic: This turn, when own Hero falls in battle -> draw 1 card
    canActivate() {
      return true;
    },
    enumerateTargets() {
      return [{}];
    },
    resolve(state, entry) {
      const pid = entry.activatingPlayerId;
      return {
        ...state,
        nextTurnFlags: {
          ...state.nextTurnFlags,
          combatDrawOnFallByPlayer: {
            ...state.nextTurnFlags.combatDrawOnFallByPlayer,
            [pid]: true
          }
        }
      };
    }
  },
  {
    code: 'MAWIEN0019', // Energy in Motion: End of turn draw 1 per Hero Challenger invoked this turn
    canActivate() {
      return true;
    },
    enumerateTargets() {
      return [{}];
    },
    resolve(state, entry) {
      const pid = entry.activatingPlayerId;
      return {
        ...state,
        nextTurnFlags: {
          ...state.nextTurnFlags,
          energyInMotionActiveByPlayer: {
            ...state.nextTurnFlags.energyInMotionActiveByPlayer,
            [pid]: true
          },
          drawPerOpponentInvokeByPlayer: {
            ...state.nextTurnFlags.drawPerOpponentInvokeByPlayer,
            [pid]: state.nextTurnFlags.opponentInvokedCountByPlayer[pid]
          }
        }
      };
    }
  },
  {
    code: 'MAWIEN0024', // Merchant's Magic: Add different-named "Merchant" Power-up from Ark to hand
    canActivate(state, playerId, _id, targets) {
      const candidates = state.players[playerId].ark.filter((id) => {
        const d = getCardDefinition(state.cards[id]!.definitionCode);
        return d.category === 'POWER_UP' && d.name.includes('Merchant') && d.code !== 'MAWIEN0024';
      });
      if (candidates.length === 0) return false;
      if (targets?.targetCardInstanceId && !candidates.includes(targets.targetCardInstanceId)) return false;
      return true;
    },
    enumerateTargets(state, playerId) {
      return state.players[playerId].ark
        .filter((id) => {
          const d = getCardDefinition(state.cards[id]!.definitionCode);
          return d.category === 'POWER_UP' && d.name.includes('Merchant') && d.code !== 'MAWIEN0024';
        })
        .map((id) => ({ targetCardInstanceId: id }));
    },
    resolve(state, entry) {
      const pid = entry.activatingPlayerId;
      const p = state.players[pid];
      const chosen = entry.targets.targetCardInstanceId;
      if (!chosen || !p.ark.includes(chosen)) return state;
      return {
        ...state,
        players: {
          ...state.players,
          [pid]: { ...p, ark: removeById(p.ark, chosen), hand: pushTop(p.hand, chosen) }
        }
      };
    }
  },
  {
    code: 'MAWIEN0026', // Merchant of Karkamis: Add non-Karkamis "Merchant" card from deck
    canActivate(state, playerId, _id, targets) {
      const candidates = state.players[playerId].deck.filter((id) => {
        const d = getCardDefinition(state.cards[id]!.definitionCode);
        return d.name.includes('Merchant') && d.code !== 'MAWIEN0026';
      });
      if (candidates.length === 0) return false;
      if (targets?.targetCardInstanceId && !candidates.includes(targets.targetCardInstanceId)) return false;
      return true;
    },
    enumerateTargets(state, playerId) {
      return state.players[playerId].deck
        .filter((id) => {
          const d = getCardDefinition(state.cards[id]!.definitionCode);
          return d.name.includes('Merchant') && d.code !== 'MAWIEN0026';
        })
        .map((id) => ({ targetCardInstanceId: id }));
    },
    resolve(state, entry) {
      const pid = entry.activatingPlayerId;
      const p = state.players[pid];
      const chosen = entry.targets.targetCardInstanceId;
      if (!chosen || !p.deck.includes(chosen)) return state;
      const [shuffled, rngState] = shuffleSeeded(removeById(p.deck, chosen), state.rngState);
      return {
        ...state,
        rngState,
        players: {
          ...state.players,
          [pid]: { ...p, deck: shuffled, hand: pushTop(p.hand, chosen) }
        }
      };
    }
  },
  {
    code: 'MAWIEN0027', // Merchant of the Rubicon: Triggered when discarded by another card's effect
    canActivate() {
      return false;
    },
    enumerateTargets() {
      return [];
    },
    resolve(state) {
      return state;
    }
  },
  {
    code: 'MAWIEN0028', // Merchant of Ostia: Draw 1, discard 1; if Merchant discarded -> may draw 1 more
    canActivate(state, playerId) {
      return state.players[playerId].deck.length >= 1;
    },
    enumerateTargets() {
      return [{}];
    },
    resolve(state, entry) {
      const pid = entry.activatingPlayerId;
      let next = drawCardsWithDeckOutCheck(state, pid, 1);
      if (next.winner || next.players[pid].hand.length === 0) return next;
      return enqueuePendingPrompt(next, {
        playerId: pid,
        kind: 'DISCARD_FROM_HAND',
        sourceCode: 'MAWIEN0028',
        optional: false,
        remainingCount: 1,
        triggerMerchantDrawOnDiscard: true,
        promptLabel: 'Merchant of Ostia: Discard 1 card from your hand'
      });
    }
  },
  // =========================================================================
  // Deck 3: Amazonica Force Power-ups
  // =========================================================================
  {
    code: 'AMFOIT0018', // Merchant of Alexandria: Discard 1 card and draw 3 cards
    canActivate(state, playerId, cardInstanceId, targets) {
      const otherHand = state.players[playerId].hand.filter((id) => id !== cardInstanceId);
      if (otherHand.length === 0) return false;
      if (targets?.discardInstanceIds) {
        const dId = targets.discardInstanceIds[0];
        if (!dId || !otherHand.includes(dId)) return false;
      }
      return true;
    },
    enumerateTargets(state, playerId, cardInstanceId) {
      return state.players[playerId].hand
        .filter((id) => id !== cardInstanceId)
        .map((discardId) => ({ discardInstanceIds: [discardId] }));
    },
    resolve(state, entry) {
      const pid = entry.activatingPlayerId;
      const discardId =
        entry.targets.discardInstanceIds?.[0] ??
        state.players[pid].hand.find((id) => id !== entry.sourceInstanceId);
      if (!discardId || !state.players[pid].hand.includes(discardId)) return state;
      const next = discardCardByEffect(state, discardId);
      if (next.winner) return next;
      return drawCardsWithDeckOutCheck(next, pid, 3);
    }
  },
  {
    code: 'AMFOIT0016', // Return from the Afterlife: Return Hero that fell this or previous turn to same Column & position if unoccupied
    canActivate(state, _playerId, _id, targets) {
      const eligible = getAfterlifeEligibleEntries(state);
      if (eligible.length === 0) return false;
      if (targets?.targetCardInstanceId) {
        return eligible.some((e) => e.cardInstanceId === targets.targetCardInstanceId);
      }
      return true;
    },
    enumerateTargets(state) {
      return getAfterlifeEligibleEntries(state).map((e) => ({
        targetCardInstanceId: e.cardInstanceId
      }));
    },
    resolve(state, entry) {
      const targetId = entry.targets.targetCardInstanceId;
      const eligible = getAfterlifeEligibleEntries(state);
      const match =
        (targetId ? eligible.find((e) => e.cardInstanceId === targetId) : eligible[0]) ?? null;
      if (!match) return state;

      const owner = state.players[match.ownerId];
      let next: MatchState = {
        ...state,
        fallenInBattleHistory: state.fallenInBattleHistory.filter(
          (e) => e.cardInstanceId !== match.cardInstanceId
        ),
        players: {
          ...state.players,
          [match.ownerId]: {
            ...owner,
            ark: removeById(owner.ark, match.cardInstanceId)
          }
        }
      };

      const cmdPlayer = next.players[match.commanderId];
      const newCols = [...cmdPlayer.columns] as typeof cmdPlayer.columns;
      const col = newCols[match.columnIndex]!;
      newCols[match.columnIndex] = {
        ...col,
        cards: pushTop(col.cards, match.cardInstanceId)
      };

      next = {
        ...next,
        cards: {
          ...next.cards,
          [match.cardInstanceId]: {
            ...next.cards[match.cardInstanceId]!,
            commanderId: match.commanderId,
            wasAlphaAtBattleStart: next.phase === 'BATTLE' && next.turnPlayer === match.commanderId
          }
        },
        players: {
          ...next.players,
          [match.commanderId]: {
            ...cmdPlayer,
            columns: newCols
          }
        }
      };

      next = recomputeAuras(next);
      return checkWinConditions(next);
    }
  },
  {
    code: 'AMFOIT0008', // Amazonica Order (Permanent): 1/turn discard Amazonica Heroin to Ark -> add lower-Level Amazonica Heroin from deck
    canActivate(state, playerId, cardInstanceId, targets) {
      if (state.sequence.active) return false;
      const inHand = state.players[playerId].hand.includes(cardInstanceId);
      if (inHand) {
        return !targets?.discardInstanceIds?.length;
      }
      const discards = getAmazonicaOrderDiscards(state, playerId, cardInstanceId);
      if (targets?.discardInstanceIds?.length) {
        if (state.cards[cardInstanceId]!.skillUsedThisTurn) return false;
        const dId = targets.discardInstanceIds[0];
        return Boolean(dId && discards.includes(dId));
      }
      return !state.cards[cardInstanceId]!.skillUsedThisTurn && discards.length > 0;
    },
    enumerateTargets(state, playerId, cardInstanceId) {
      const inHand = state.players[playerId].hand.includes(cardInstanceId);
      if (inHand) {
        return [{}];
      }
      const discards = state.cards[cardInstanceId]!.skillUsedThisTurn
        ? []
        : getAmazonicaOrderDiscards(state, playerId, cardInstanceId);
      return discards.map((discardId) => ({
        discardInstanceIds: [discardId]
      }));
    },
    resolve(state, entry) {
      const pid = entry.activatingPlayerId;
      const discardId = entry.targets.discardInstanceIds?.[0];
      if (!discardId || !state.players[pid].hand.includes(discardId)) return state;
      const discardLevel = getCardDefinition(state.cards[discardId]!.definitionCode).level;
      const next = discardCardByEffect(state, discardId);
      if (next.winner || discardLevel === null) return next;
      const hasLower = next.players[pid].deck.some((id) => {
        const d = getCardDefinition(next.cards[id]!.definitionCode);
        return (
          d.category === 'HERO' &&
          d.name.includes('Amazonica') &&
          d.level !== null &&
          d.level < discardLevel
        );
      });
      if (!hasLower) return next;
      return enqueuePendingPrompt(next, {
        playerId: pid,
        kind: 'ADD_FROM_DECK',
        sourceCode: 'AMFOIT0008',
        sourceInstanceId: entry.sourceInstanceId,
        optional: false,
        remainingCount: 1,
        filterHeroOnly: true,
        filterAmazonicaHero: true,
        maxLevelExclusive: discardLevel,
        shuffleDeckOnFinish: true,
        promptLabel: `Amazonica Order: Add an "Amazonica" Heroin (Lv < ${discardLevel}) from your deck`
      });
    }
  },
  {
    code: 'AMFOIT0015', // Amazonica Spear (Permanent): Targeted "Amazonica" Heroin gains +7F
    canActivate(state, _pid, _id, targets) {
      if (state.sequence.active) return false;
      const amazons = getAmazonicaAlphas(state);
      if (amazons.length === 0) return false;
      if (targets?.targetCardInstanceId && !amazons.includes(targets.targetCardInstanceId)) {
        return false;
      }
      return true;
    },
    enumerateTargets(state, playerId) {
      const own = getAlphaHeroesOf(state, playerId).filter((id) =>
        getCardDefinition(state.cards[id]!.definitionCode).name.includes('Amazonica')
      );
      const list = own.length > 0 ? own : getAmazonicaAlphas(state);
      return list.map((id) => ({ targetCardInstanceId: id }));
    },
    resolve(state, entry) {
      const targetId = entry.targets.targetCardInstanceId ?? getAmazonicaAlphas(state)[0];
      if (!targetId || !findHeroLocation(state, targetId)?.isAlpha) return state;
      const target = state.cards[targetId]!;
      const source = state.cards[entry.sourceInstanceId]!;
      return {
        ...state,
        cards: {
          ...state.cards,
          [entry.sourceInstanceId]: { ...source, targetCardInstanceId: targetId },
          [targetId]: {
            ...target,
            attachedPowerUpIds: pushTop(target.attachedPowerUpIds, entry.sourceInstanceId),
            forceModifiers: [
              ...target.forceModifiers,
              {
                id: `spear_${entry.id}`,
                sourceInstanceId: entry.sourceInstanceId,
                kind: 'ADD',
                value: 7,
                duration: 'PERMANENT_IN_ARENA'
              }
            ]
          }
        }
      };
    }
  },
  {
    code: 'AMFOIT0014', // Amazonica Shield (Permanent): Targeted "Amazonica" Heroin cannot fall in battle
    canActivate(state, _pid, _id, targets) {
      if (state.sequence.active) return false;
      const amazons = getAmazonicaAlphas(state);
      if (amazons.length === 0) return false;
      if (targets?.targetCardInstanceId && !amazons.includes(targets.targetCardInstanceId)) {
        return false;
      }
      return true;
    },
    enumerateTargets(state, playerId) {
      const own = getAlphaHeroesOf(state, playerId).filter((id) =>
        getCardDefinition(state.cards[id]!.definitionCode).name.includes('Amazonica')
      );
      const list = own.length > 0 ? own : getAmazonicaAlphas(state);
      return list.map((id) => ({ targetCardInstanceId: id }));
    },
    resolve(state, entry) {
      const targetId = entry.targets.targetCardInstanceId ?? getAmazonicaAlphas(state)[0];
      if (!targetId || !findHeroLocation(state, targetId)?.isAlpha) return state;
      const target = state.cards[targetId]!;
      const source = state.cards[entry.sourceInstanceId]!;
      return {
        ...state,
        cards: {
          ...state.cards,
          [entry.sourceInstanceId]: { ...source, targetCardInstanceId: targetId },
          [targetId]: {
            ...target,
            attachedPowerUpIds: pushTop(target.attachedPowerUpIds, entry.sourceInstanceId)
          }
        }
      };
    }
  },
  {
    code: 'AMFOIT0009', // Amazonica War Cry: Your Challenger cannot declare attacks this turn
    canActivate() {
      return true;
    },
    enumerateTargets() {
      return [{}];
    },
    resolve(state, entry) {
      const oppId = opponentOf(entry.activatingPlayerId);
      return {
        ...state,
        players: {
          ...state.players,
          [oppId]: { ...state.players[oppId], cannotAttackRestOfTurn: true }
        }
      };
    }
  },
  {
    code: 'AMFOIT0025', // Matriarchal Call: Add an "Amazonica" Heroin of an even Level (2, 4, 6, 8) from deck to hand
    canActivate(state, playerId, _id, targets) {
      const candidates = state.players[playerId].deck.filter((id) => {
        const d = getCardDefinition(state.cards[id]!.definitionCode);
        return (
          d.category === 'HERO' &&
          d.name.includes('Amazonica') &&
          d.level !== null &&
          d.level % 2 === 0
        );
      });
      if (candidates.length === 0) return false;
      if (targets?.targetCardInstanceId && !candidates.includes(targets.targetCardInstanceId)) {
        return false;
      }
      return true;
    },
    enumerateTargets(state, playerId) {
      return state.players[playerId].deck
        .filter((id) => {
          const d = getCardDefinition(state.cards[id]!.definitionCode);
          return (
            d.category === 'HERO' &&
            d.name.includes('Amazonica') &&
            d.level !== null &&
            d.level % 2 === 0
          );
        })
        .map((id) => ({ targetCardInstanceId: id }));
    },
    resolve(state, entry) {
      const pid = entry.activatingPlayerId;
      const p = state.players[pid];
      const candidates = p.deck.filter((id) => {
        const d = getCardDefinition(state.cards[id]!.definitionCode);
        return (
          d.category === 'HERO' &&
          d.name.includes('Amazonica') &&
          d.level !== null &&
          d.level % 2 === 0
        );
      });
      if (candidates.length === 0) return state;
      const chosen =
        entry.targets.targetCardInstanceId && candidates.includes(entry.targets.targetCardInstanceId)
          ? entry.targets.targetCardInstanceId
          : candidates[0]!;
      const [shuffled, rngState] = shuffleSeeded(removeById(p.deck, chosen), state.rngState);
      return {
        ...state,
        rngState,
        players: {
          ...state.players,
          [pid]: { ...p, deck: shuffled, hand: pushTop(p.hand, chosen) }
        }
      };
    }
  },
  {
    code: 'AMFOIT0026', // Amazonica Instinct: Reveal Amazonica Heroin in hand; target card in Arena: negate effects and destroy it
    canActivate(state, playerId, cardInstanceId, targets) {
      if (!hasAmazonicaInHand(state, playerId, cardInstanceId)) return false;
      const arena = getAllArenaTargets(state);
      if (arena.length === 0) return false;
      if (targets?.targetCardInstanceId && !arena.includes(targets.targetCardInstanceId)) {
        return false;
      }
      return true;
    },
    enumerateTargets(state, playerId) {
      const oppAlphas = getAlphaHeroesOf(state, opponentOf(playerId));
      const arena = getAllArenaTargets(state);
      const preferred = oppAlphas.length > 0 ? arena.sort((a, b) => {
        const aOpp = oppAlphas.includes(a) || state.cards[a]?.commanderId !== playerId ? 0 : 1;
        const bOpp = oppAlphas.includes(b) || state.cards[b]?.commanderId !== playerId ? 0 : 1;
        return aOpp - bOpp;
      }) : arena;
      return preferred.map((id) => ({ targetCardInstanceId: id }));
    },
    resolve(state, entry) {
      const targetId = entry.targets.targetCardInstanceId ?? getAllArenaTargets(state)[0];
      if (!targetId) return state;
      let next: MatchState = {
        ...state,
        sequence: {
          ...state.sequence,
          entries: state.sequence.entries.map((se) =>
            se.sourceInstanceId === targetId ? { ...se, negated: true } : se
          )
        }
      };
      if (getAllArenaTargets(next).includes(targetId)) {
        next = sendToOwnerArk(next, targetId);
      }
      return next;
    }
  },
  {
    code: 'TAKENE0020', // Judgment of the Still Pond: During Battle Phase, Invoke 1 Hero from your hand without using your dice
    canActivate(state, playerId, _id, targets) {
      if (state.phase !== 'BATTLE') return false;
      const validWindow =
        (state.turnPlayer === playerId && state.priority.kind === 'NONE') ||
        state.priority.kind === 'PRE_ATTACK' ||
        state.priority.kind === 'POST_ACTION';
      if (!validWindow) return false;

      const heroCandidates = state.players[playerId].hand.filter((hid) => {
        const d = getCardDefinition(state.cards[hid]!.definitionCode);
        return (
          d.category === 'HERO' &&
          ([0, 1, 2] as const).some((c) =>
            canInvokeIntoColumn(state, playerId, hid, c, { subjectToDice: false, sourceZone: 'HAND' }).ok
          )
        );
      });
      if (heroCandidates.length === 0) return false;
      if (targets?.targetCardInstanceId && targets.columnIndex !== undefined) {
        return (
          heroCandidates.includes(targets.targetCardInstanceId) &&
          canInvokeIntoColumn(state, playerId, targets.targetCardInstanceId, targets.columnIndex, {
            subjectToDice: false,
            sourceZone: 'HAND'
          }).ok
        );
      }
      return true;
    },
    enumerateTargets(state, playerId) {
      const out: EffectTargets[] = [];
      for (const hid of state.players[playerId].hand) {
        const d = getCardDefinition(state.cards[hid]!.definitionCode);
        if (d.category !== 'HERO') continue;
        for (const colIdx of [0, 1, 2] as const) {
          if (
            canInvokeIntoColumn(state, playerId, hid, colIdx, {
              subjectToDice: false,
              sourceZone: 'HAND'
            }).ok
          ) {
            out.push({ targetCardInstanceId: hid, columnIndex: colIdx });
          }
        }
      }
      return out;
    },
    resolve(state, entry) {
      const pid = entry.activatingPlayerId;
      const heroId = entry.targets.targetCardInstanceId;
      const colIdx = entry.targets.columnIndex;
      if (!heroId || colIdx === undefined || !state.players[pid].hand.includes(heroId)) {
        return state;
      }
      if (
        !canInvokeIntoColumn(state, pid, heroId, colIdx, {
          subjectToDice: false,
          sourceZone: 'HAND'
        }).ok
      ) {
        return state;
      }

      const prevPendingDef = state.priority.pendingAttack?.defenderId;
      const prevDefLoc = prevPendingDef ? findHeroLocation(state, prevPendingDef) : null;

      let next = placeHeroIntoColumn(
        state,
        pid,
        heroId,
        colIdx,
        { subjectToDice: false, sourceZone: 'HAND' },
        sendToOwnerArk
      );
      if (next.cards[heroId]) {
        next = {
          ...next,
          cards: {
            ...next.cards,
            [heroId]: { ...next.cards[heroId]!, wasAlphaAtBattleStart: true }
          }
        };
      }
      if (
        prevPendingDef &&
        prevDefLoc &&
        prevDefLoc.playerId === pid &&
        prevDefLoc.columnIndex === colIdx &&
        next.priority.pendingAttack
      ) {
        next = {
          ...next,
          priority: {
            ...next.priority,
            pendingAttack: {
              ...next.priority.pendingAttack,
              defenderId: heroId
            }
          }
        };
      }
      next = recomputeAuras(next);
      return checkWinConditions(next);
    }
  },
  {
    code: 'KEFLAT0014', // Compound Protocol: Permanent: At end of each of your turns, +1 Counter; at 3 Counters, send to Ark and draw 2 cards
    canActivate(state, playerId) {
      return state.turnPlayer === playerId && !state.sequence.active;
    },
    enumerateTargets() {
      return [{}];
    },
    resolve(state, entry) {
      const inst = state.cards[entry.sourceInstanceId];
      if (!inst) return state;
      return {
        ...state,
        cards: {
          ...state.cards,
          [entry.sourceInstanceId]: {
            ...inst,
            counters: 0
          }
        }
      };
    }
  },
  {
    code: 'KEFLAT0016', // Hostile Takeover: Take command of Challenger's Alpha Hero Lv<=4 in an empty Column until end of turn
    canActivate(state, playerId, _id, targets) {
      if (
        state.turnPlayer !== playerId ||
        (state.phase !== 'INVOCATION' && state.phase !== 'BATTLE' && state.phase !== 'RESPITE')
      ) {
        return false;
      }
      const emptyCols = ([0, 1, 2] as const).filter((c) => state.players[playerId].columns[c].cards.length === 0);
      if (emptyCols.length === 0) return false;
      const opp = opponentOf(playerId);
      const validTargets = getAlphaHeroesOf(state, opp).filter((id) => {
        const lv = getCardDefinition(state.cards[id]!.definitionCode).level;
        return lv !== null && lv <= 4;
      });
      if (validTargets.length === 0) return false;
      if (targets?.targetCardInstanceId && !validTargets.includes(targets.targetCardInstanceId)) {
        return false;
      }
      if (targets?.columnIndex !== undefined && !emptyCols.includes(targets.columnIndex)) {
        return false;
      }
      return true;
    },
    enumerateTargets(state, playerId) {
      const emptyCol = ([0, 1, 2] as const).find((c) => state.players[playerId].columns[c].cards.length === 0);
      if (emptyCol === undefined) return [];
      const opp = opponentOf(playerId);
      return getAlphaHeroesOf(state, opp)
        .filter((id) => {
          const lv = getCardDefinition(state.cards[id]!.definitionCode).level;
          return lv !== null && lv <= 4;
        })
        .map((id) => ({ targetCardInstanceId: id, columnIndex: emptyCol }));
    },
    resolve(state, entry) {
      const pid = entry.activatingPlayerId;
      const targetId = entry.targets.targetCardInstanceId;
      if (!targetId) return state;
      const targetLoc = findHeroLocation(state, targetId);
      if (!targetLoc || targetLoc.playerId !== opponentOf(pid) || !targetLoc.isAlpha) {
        return state;
      }
      const def = getCardDefinition(state.cards[targetId]!.definitionCode);
      if (def.level === null || def.level > 4) return state;
      const destColIdx =
        entry.targets.columnIndex !== undefined && state.players[pid].columns[entry.targets.columnIndex].cards.length === 0
          ? entry.targets.columnIndex
          : ([0, 1, 2] as const).find((c) => state.players[pid].columns[c].cards.length === 0);
      if (destColIdx === undefined) return state;

      const oppPlayer = state.players[targetLoc.playerId];
      const nextOppCols: [typeof oppPlayer.columns[0], typeof oppPlayer.columns[1], typeof oppPlayer.columns[2]] = [
        oppPlayer.columns[0],
        oppPlayer.columns[1],
        oppPlayer.columns[2]
      ];
      nextOppCols[targetLoc.columnIndex] = {
        ...nextOppCols[targetLoc.columnIndex],
        cards: removeById(nextOppCols[targetLoc.columnIndex].cards, targetId)
      };

      const selfPlayer = state.players[pid];
      const nextSelfCols: [typeof selfPlayer.columns[0], typeof selfPlayer.columns[1], typeof selfPlayer.columns[2]] = [
        selfPlayer.columns[0],
        selfPlayer.columns[1],
        selfPlayer.columns[2]
      ];
      nextSelfCols[destColIdx] = {
        ...nextSelfCols[destColIdx],
        cards: pushTop(nextSelfCols[destColIdx].cards, targetId)
      };

      const targetInst = state.cards[targetId]!;
      return recomputeAuras({
        ...state,
        cards: {
          ...state.cards,
          [targetId]: {
            ...targetInst,
            commanderId: pid,
            wasAlphaAtBattleStart: true,
            returnToOwnerColumnAtEndOfTurn: {
              ownerId: targetInst.ownerId,
              columnIndex: targetLoc.columnIndex
            }
          }
        },
        players: {
          ...state.players,
          [targetLoc.playerId]: { ...oppPlayer, columns: nextOppCols },
          [pid]: { ...selfPlayer, columns: nextSelfCols }
        }
      });
    }
  },
  {
    code: 'DEMICR0016', // Sandstorm Rift: Return a non-Alpha Hero from a Challenger's Column to its owner's hand, making that Column Discontinuous
    canActivate(state, playerId, _id, targets) {
      if (
        state.turnPlayer !== playerId ||
        (state.phase !== 'INVOCATION' && state.phase !== 'BATTLE' && state.phase !== 'RESPITE')
      ) {
        return false;
      }
      const opp = opponentOf(playerId);
      const nonAlphas = state.players[opp].columns.flatMap((c) =>
        c.cards.length >= 2 ? c.cards.slice(0, -1) : []
      );
      if (nonAlphas.length === 0) return false;
      if (targets?.targetCardInstanceId && !nonAlphas.includes(targets.targetCardInstanceId)) {
        return false;
      }
      return true;
    },
    enumerateTargets(state, playerId) {
      const opp = opponentOf(playerId);
      const out: EffectTargets[] = [];
      for (const col of state.players[opp].columns) {
        if (col.cards.length >= 2) {
          // Return top-most non-Alpha Hero first (just below Alpha) as highest disruption value
          for (let i = col.cards.length - 2; i >= 0; i--) {
            out.push({ targetCardInstanceId: col.cards[i]! });
          }
        }
      }
      return out;
    },
    resolve(state, entry) {
      const pid = entry.activatingPlayerId;
      const targetId = entry.targets.targetCardInstanceId;
      if (!targetId) return state;
      const loc = findHeroLocation(state, targetId);
      if (!loc || loc.playerId !== opponentOf(pid) || loc.isAlpha) {
        return state;
      }
      let next = shuffleIntoOwnerDeck(state, [targetId]);
      next = shuffleIntoOwnerDeck(next, [entry.sourceInstanceId]);
      const oppId = opponentOf(pid);
      if (next.players[oppId].deck.length >= 1) {
        next = drawCardsWithDeckOutCheck(next, oppId, 1);
      }
      return next;
    }
  },
  // --- Guardians of the Duat & Heka (DEMICR) ---
  {
    code: 'DEMICR0014', // Voice of Silence: Send top 2 of deck to Ark; negate Challenger Alpha Skills until EOT
    canActivate(state, playerId) {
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
      const oppAlphas = getAlphaHeroesOf(next, opponentOf(pid));
      if (oppAlphas.length === 0) return next;
      const cards = { ...next.cards };
      for (const id of oppAlphas) {
        if (cards[id]) cards[id] = { ...cards[id]!, skillsNegatedUntilTurnEnd: true };
      }
      return recomputeAuras({ ...next, cards });
    }
  },
  {
    code: 'DEMICR0015', // Return from the Duat: Invoke 1 Hero Lv<=4 from your Ark without using dice
    canActivate(state, playerId, _id, targets) {
      const eligible = state.players[playerId].ark.filter((id) => {
        const d = getCardDefinition(state.cards[id]!.definitionCode);
        return (
          d.category === 'HERO' &&
          d.level !== null &&
          d.level <= 4 &&
          ([0, 1, 2] as const).some(
            (c) => canInvokeIntoColumn(state, playerId, id, c, { subjectToDice: false, sourceZone: 'ARK' }).ok
          )
        );
      });
      if (eligible.length === 0) return false;
      if (targets?.targetCardInstanceId) {
        if (!eligible.includes(targets.targetCardInstanceId)) return false;
        if (targets.columnIndex !== undefined) {
          return canInvokeIntoColumn(state, playerId, targets.targetCardInstanceId, targets.columnIndex, {
            subjectToDice: false,
            sourceZone: 'ARK'
          }).ok;
        }
      }
      return true;
    },
    enumerateTargets(state, playerId) {
      const out: EffectTargets[] = [];
      for (const id of state.players[playerId].ark) {
        const d = getCardDefinition(state.cards[id]!.definitionCode);
        if (d.category !== 'HERO' || d.level === null || d.level > 4) continue;
        for (const colIdx of [0, 1, 2] as const) {
          if (canInvokeIntoColumn(state, playerId, id, colIdx, { subjectToDice: false, sourceZone: 'ARK' }).ok) {
            out.push({ targetCardInstanceId: id, columnIndex: colIdx });
          }
        }
      }
      return out;
    },
    resolve(state, entry) {
      const pid = entry.activatingPlayerId;
      const fallback = state.players[pid].ark.find((id) => {
        const d = getCardDefinition(state.cards[id]!.definitionCode);
        return (
          d.category === 'HERO' &&
          d.level !== null &&
          d.level <= 4 &&
          ([0, 1, 2] as const).some(
            (c) => canInvokeIntoColumn(state, pid, id, c, { subjectToDice: false, sourceZone: 'ARK' }).ok
          )
        );
      });
      const targetId = entry.targets.targetCardInstanceId ?? fallback;
      if (!targetId || !state.players[pid].ark.includes(targetId)) return state;
      const colIdx =
        entry.targets.columnIndex ??
        ([0, 1, 2] as const).find(
          (c) => canInvokeIntoColumn(state, pid, targetId, c, { subjectToDice: false, sourceZone: 'ARK' }).ok
        );
      if (colIdx === undefined) return state;
      return placeHeroIntoColumn(
        state,
        pid,
        targetId,
        colIdx,
        {
          subjectToDice: false,
          sourceZone: 'ARK'
        },
        sendToOwnerArk
      );
    }
  },
  {
    code: 'DEMICR0017', // Scribe of the Heka: Send top 5 of deck to Ark, then add 1 Hero from Ark to hand
    canActivate(state, playerId) {
      return state.players[playerId].deck.length >= 5;
    },
    enumerateTargets() {
      return [{}];
    },
    resolve(state, entry) {
      const pid = entry.activatingPlayerId;
      let next = state;
      for (let i = 0; i < 5; i++) {
        const topId = next.players[pid].deck[0];
        if (!topId) break;
        next = sendToOwnerArk(next, topId);
      }
      const arkHeroes = next.players[pid].ark.filter(
        (id) => getCardDefinition(next.cards[id]!.definitionCode).category === 'HERO'
      );
      if (arkHeroes.length === 0) return next;
      return enqueuePendingPrompt(next, {
        playerId: pid,
        kind: 'ADD_FROM_ARK',
        sourceCode: 'DEMICR0017',
        optional: false,
        remainingCount: 1,
        filterHeroOnly: true,
        promptLabel: 'Scribe of the Heka: Choose 1 Hero from your Ark to add to your hand'
      });
    }
  },
  {
    code: 'DEMICR0020', // Judgment of the Feather: Discard entire hand (>=1); Ark leader recovers 1 per 2 diff
    canActivate(state, playerId, cardInstanceId) {
      const otherHand = state.players[playerId].hand.filter((id) => id !== cardInstanceId);
      if (otherHand.length === 0) return false;
      const diff = Math.abs(
        state.players[playerId].ark.length - state.players[opponentOf(playerId)].ark.length
      );
      return diff >= 2;
    },
    enumerateTargets() {
      return [{}];
    },
    resolve(state, entry) {
      const pid = entry.activatingPlayerId;
      const handCopy = state.players[pid].hand.slice();
      if (handCopy.length === 0) return state;
      let next = state;
      for (const hId of handCopy) {
        if (next.players[pid].hand.includes(hId)) {
          next = discardCardByEffect(next, hId);
        }
      }
      const p1Len = next.players.p1.ark.length;
      const p2Len = next.players.p2.ark.length;
      if (p1Len === p2Len) return next;
      const leader: PlayerId = p1Len > p2Len ? 'p1' : 'p2';
      const count = Math.min(
        Math.floor(Math.abs(p1Len - p2Len) / 2),
        next.players[leader].ark.length
      );
      if (count <= 0) return next;
      return enqueuePendingPrompt(next, {
        playerId: leader,
        kind: 'ADD_FROM_ARK',
        sourceCode: 'DEMICR0020',
        optional: false,
        remainingCount: count,
        promptLabel: `Judgment of the Feather: Choose ${count} card(s) from your Ark to add to your hand`
      });
    }
  },
  {
    code: 'DEMICR0022', // Caravan of the Nile: Discard 1 card, shuffle 4 cards from Ark into deck, draw 2
    canActivate(state, playerId, cardInstanceId, targets) {
      const otherHand = state.players[playerId].hand.filter((id) => id !== cardInstanceId);
      if (otherHand.length === 0 || state.players[playerId].ark.length < 4) return false;
      if (targets?.targetCardInstanceId && !otherHand.includes(targets.targetCardInstanceId)) {
        return false;
      }
      return true;
    },
    enumerateTargets(state, playerId, cardInstanceId) {
      const otherHand = state.players[playerId].hand.filter((id) => id !== cardInstanceId);
      return otherHand.slice(0, 3).map((id) => ({ targetCardInstanceId: id }));
    },
    resolve(state, entry) {
      const pid = entry.activatingPlayerId;
      const p = state.players[pid];
      const discardId = entry.targets.targetCardInstanceId ?? p.hand[0];
      if (!discardId || !p.hand.includes(discardId)) return state;
      let next = discardCardByEffect(state, discardId);
      const ark = next.players[pid].ark;
      if (ark.length < 4) return next;
      return enqueuePendingPrompt(next, {
        playerId: pid,
        kind: 'SHUFFLE_FROM_ARK',
        sourceCode: 'DEMICR0022',
        optional: false,
        remainingCount: 4,
        drawAfterCount: 2,
        promptLabel: 'Caravan of the Nile: Choose 4 cards from your Ark to shuffle into your deck'
      });
    }
  },
  {
    code: 'DEMICR0023', // Valley of the Kings Merchant: Discard 1, send top 5 to Ark, draw 1 per Hero sent
    canActivate(state, playerId, cardInstanceId, targets) {
      const otherHand = state.players[playerId].hand.filter((id) => id !== cardInstanceId);
      if (otherHand.length === 0 || state.players[playerId].deck.length < 5) return false;
      if (targets?.targetCardInstanceId && !otherHand.includes(targets.targetCardInstanceId)) {
        return false;
      }
      return true;
    },
    enumerateTargets(state, playerId, cardInstanceId) {
      const otherHand = state.players[playerId].hand.filter((id) => id !== cardInstanceId);
      return otherHand.slice(0, 3).map((id) => ({ targetCardInstanceId: id }));
    },
    resolve(state, entry) {
      const pid = entry.activatingPlayerId;
      const discardId = entry.targets.targetCardInstanceId ?? state.players[pid].hand[0];
      if (!discardId || !state.players[pid].hand.includes(discardId)) return state;
      let next = discardCardByEffect(state, discardId);
      let heroCount = 0;
      for (let i = 0; i < 5; i++) {
        const topId = next.players[pid].deck[0];
        if (!topId) break;
        if (getCardDefinition(next.cards[topId]!.definitionCode).category === 'HERO') {
          heroCount++;
        }
        next = sendToOwnerArk(next, topId);
      }
      if (heroCount > 0) {
        next = drawCardsWithDeckOutCheck(next, pid, heroCount);
      }
      return next;
    }
  },
  // --- School of the Silent Mirror (TAKENE) ---
  {
    code: 'TAKENE0014', // Mirror Katana (Permanent): +4F for each Alpha Hero your Challenger commands
    canActivate(state, _pid, _id, targets) {
      if (state.sequence.active) return false;
      const alphas = [...getAlphaHeroesOf(state, 'p1'), ...getAlphaHeroesOf(state, 'p2')];
      if (alphas.length === 0) return false;
      if (targets?.targetCardInstanceId && !alphas.includes(targets.targetCardInstanceId)) return false;
      return true;
    },
    enumerateTargets(state, playerId) {
      const own = getAlphaHeroesOf(state, playerId);
      const list = own.length > 0 ? own : getAlphaHeroesOf(state, opponentOf(playerId));
      return list.map((id) => ({ targetCardInstanceId: id }));
    },
    resolve(state, entry) {
      const pid = entry.activatingPlayerId;
      const targetId =
        entry.targets.targetCardInstanceId ??
        getAlphaHeroesOf(state, pid)[0] ??
        getAlphaHeroesOf(state, opponentOf(pid))[0];
      if (!targetId || !findHeroLocation(state, targetId)?.isAlpha) return state;
      const target = state.cards[targetId]!;
      const source = state.cards[entry.sourceInstanceId]!;
      return recomputeAuras({
        ...state,
        cards: {
          ...state.cards,
          [entry.sourceInstanceId]: { ...source, targetCardInstanceId: targetId },
          [targetId]: {
            ...target,
            attachedPowerUpIds: pushTop(target.attachedPowerUpIds, entry.sourceInstanceId)
          }
        }
      });
    }
  },
  {
    code: 'TAKENE0015', // Flowing Stance (Permanent): Targeted Hero gains +6F during your Challenger's turn
    canActivate(state, _pid, _id, targets) {
      if (state.sequence.active) return false;
      const alphas = [...getAlphaHeroesOf(state, 'p1'), ...getAlphaHeroesOf(state, 'p2')];
      if (alphas.length === 0) return false;
      if (targets?.targetCardInstanceId && !alphas.includes(targets.targetCardInstanceId)) return false;
      return true;
    },
    enumerateTargets(state, playerId) {
      const own = getAlphaHeroesOf(state, playerId);
      const list = own.length > 0 ? own : getAlphaHeroesOf(state, opponentOf(playerId));
      return list.map((id) => ({ targetCardInstanceId: id }));
    },
    resolve(state, entry) {
      const pid = entry.activatingPlayerId;
      const targetId =
        entry.targets.targetCardInstanceId ??
        getAlphaHeroesOf(state, pid)[0] ??
        getAlphaHeroesOf(state, opponentOf(pid))[0];
      if (!targetId || !findHeroLocation(state, targetId)?.isAlpha) return state;
      const target = state.cards[targetId]!;
      const source = state.cards[entry.sourceInstanceId]!;
      return recomputeAuras({
        ...state,
        cards: {
          ...state.cards,
          [entry.sourceInstanceId]: { ...source, targetCardInstanceId: targetId },
          [targetId]: {
            ...target,
            attachedPowerUpIds: pushTop(target.attachedPowerUpIds, entry.sourceInstanceId)
          }
        }
      });
    }
  },
  {
    code: 'TAKENE0016', // Wakizashi of Focus (Permanent): +8F while you command 2 or fewer Alpha Heroes
    canActivate(state, _pid, _id, targets) {
      if (state.sequence.active) return false;
      const alphas = [...getAlphaHeroesOf(state, 'p1'), ...getAlphaHeroesOf(state, 'p2')];
      if (alphas.length === 0) return false;
      if (targets?.targetCardInstanceId && !alphas.includes(targets.targetCardInstanceId)) return false;
      return true;
    },
    enumerateTargets(state, playerId) {
      const own = getAlphaHeroesOf(state, playerId);
      const list = own.length > 0 ? own : getAlphaHeroesOf(state, opponentOf(playerId));
      return list.map((id) => ({ targetCardInstanceId: id }));
    },
    resolve(state, entry) {
      const pid = entry.activatingPlayerId;
      const targetId =
        entry.targets.targetCardInstanceId ??
        getAlphaHeroesOf(state, pid)[0] ??
        getAlphaHeroesOf(state, opponentOf(pid))[0];
      if (!targetId || !findHeroLocation(state, targetId)?.isAlpha) return state;
      const target = state.cards[targetId]!;
      const source = state.cards[entry.sourceInstanceId]!;
      return recomputeAuras({
        ...state,
        cards: {
          ...state.cards,
          [entry.sourceInstanceId]: { ...source, targetCardInstanceId: targetId },
          [targetId]: {
            ...target,
            attachedPowerUpIds: pushTop(target.attachedPowerUpIds, entry.sourceInstanceId)
          }
        }
      });
    }
  },
  {
    code: 'TAKENE0017', // Tea House Merchant: Reveal top 3 of deck; add 1 Modern Hero to hand and shuffle rest
    canActivate(state, playerId) {
      return state.players[playerId].deck.length >= 1;
    },
    enumerateTargets() {
      return [{}];
    },
    resolve(state, entry) {
      const pid = entry.activatingPlayerId;
      const p = state.players[pid];
      const topCount = Math.min(3, p.deck.length);
      if (topCount === 0) return state;
      const topCards = p.deck.slice(0, topCount);
      const modernHero = topCards.find((id) => {
        const d = getCardDefinition(state.cards[id]!.definitionCode);
        return d.category === 'HERO' && d.civilization === 'MOD';
      });
      const remaining = modernHero ? removeById(p.deck, modernHero) : p.deck;
      const [shuffled, nextRng] = shuffleSeeded(remaining, state.rngState);
      return {
        ...state,
        rngState: nextRng,
        players: {
          ...state.players,
          [pid]: {
            ...p,
            deck: shuffled,
            hand: modernHero ? pushTop(p.hand, modernHero) : p.hand
          }
        }
      };
    }
  },
  {
    code: 'TAKENE0022', // Kyoto Silk Merchant: Shuffle 1 hand card into deck, draw 2 cards, +1 Invocation this turn
    canActivate(state, playerId, cardInstanceId, targets) {
      const otherHand = state.players[playerId].hand.filter((id) => id !== cardInstanceId);
      if (otherHand.length === 0) return false;
      if (targets?.targetCardInstanceId && !otherHand.includes(targets.targetCardInstanceId)) {
        return false;
      }
      return state.players[playerId].deck.length >= 1;
    },
    enumerateTargets(state, playerId, cardInstanceId) {
      return state.players[playerId].hand
        .filter((id) => id !== cardInstanceId)
        .map((id) => ({ targetCardInstanceId: id }));
    },
    resolve(state, entry) {
      const pid = entry.activatingPlayerId;
      const shuffleId = entry.targets.targetCardInstanceId ?? state.players[pid].hand[0];
      if (!shuffleId || !state.players[pid].hand.includes(shuffleId)) return state;
      let next = moveCardFromHandToDeckAndShuffle(state, pid, shuffleId);
      next = drawCardsWithDeckOutCheck(next, pid, 2);
      return {
        ...next,
        dice: {
          ...next.dice,
          invocationsUsed: next.dice.invocationsUsed - 1
        }
      };
    }
  },
  // --- The Strategy - Corporate Tech (KEFLAT) ---
  {
    code: 'KEFLAT0015', // System Override: Negate Challenger Alpha's Skills and -8F until end of turn
    canActivate(state, playerId, _id, targets) {
      const oppAlphas = getAlphaHeroesOf(state, opponentOf(playerId));
      if (oppAlphas.length === 0) return false;
      if (targets?.targetCardInstanceId && !oppAlphas.includes(targets.targetCardInstanceId)) return false;
      return true;
    },
    enumerateTargets(state, playerId) {
      return getAlphaHeroesOf(state, opponentOf(playerId)).map((id) => ({
        targetCardInstanceId: id
      }));
    },
    resolve(state, entry) {
      const oppAlphas = getAlphaHeroesOf(state, opponentOf(entry.activatingPlayerId));
      const targetId = entry.targets.targetCardInstanceId ?? oppAlphas[0];
      if (!targetId || !state.cards[targetId]) return state;
      const target = state.cards[targetId]!;
      return recomputeAuras({
        ...state,
        cards: {
          ...state.cards,
          [targetId]: {
            ...target,
            skillsNegatedUntilTurnEnd: true,
            forceModifiers: [
              ...target.forceModifiers,
              {
                id: `mod:${entry.id}`,
                sourceInstanceId: entry.sourceInstanceId,
                kind: 'ADD',
                value: -8,
                duration: 'UNTIL_END_OF_TURN'
              }
            ]
          }
        }
      });
    }
  },
  {
    code: 'KEFLAT0017', // Corporate Broker: Both draw 2 cards, then Challenger discards 1 random card
    canActivate(state, playerId) {
      return state.players[playerId].deck.length >= 2;
    },
    enumerateTargets() {
      return [{}];
    },
    resolve(state, entry) {
      const pid = entry.activatingPlayerId;
      const oppId = opponentOf(pid);
      let next = drawCardsWithDeckOutCheck(state, pid, 2);
      if (next.winner !== null) return next;
      if (next.players[oppId].deck.length >= 2) {
        next = drawCardsWithDeckOutCheck(next, oppId, 2);
      } else {
        const oppDraw = drawTop(next.players[oppId].deck, next.players[oppId].deck.length);
        if (oppDraw) {
          next = drawCardsWithDeckOutCheck(next, oppId, oppDraw.drawn.length);
        }
      }
      if (next.winner !== null) return next;
      const oppHand = next.players[oppId].hand;
      if (oppHand.length > 0) {
        const [idx, nextRng] = nextInt(next.rngState, 0, oppHand.length - 1);
        next = { ...next, rngState: nextRng };
        next = discardCardByEffect(next, oppHand[idx]!);
      }
      return next;
    }
  },
  {
    code: 'KEFLAT0020', // Static Blackout: Challenger's highest-Force Alpha loses -12F and cannot attack this turn
    canActivate(state, playerId, _id, targets) {
      const oppAlphas = getAlphaHeroesOf(state, opponentOf(playerId));
      if (oppAlphas.length === 0) return false;
      const maxF = Math.max(...oppAlphas.map((id) => getEffectiveForce(state, id)));
      const highest = oppAlphas.filter((id) => getEffectiveForce(state, id) === maxF);
      if (targets?.targetCardInstanceId && !highest.includes(targets.targetCardInstanceId)) {
        return false;
      }
      return true;
    },
    enumerateTargets(state, playerId) {
      const oppAlphas = getAlphaHeroesOf(state, opponentOf(playerId));
      if (oppAlphas.length === 0) return [];
      const maxF = Math.max(...oppAlphas.map((id) => getEffectiveForce(state, id)));
      return oppAlphas
        .filter((id) => getEffectiveForce(state, id) === maxF)
        .map((id) => ({ targetCardInstanceId: id }));
    },
    resolve(state, entry) {
      const oppAlphas = getAlphaHeroesOf(state, opponentOf(entry.activatingPlayerId));
      if (oppAlphas.length === 0) return state;
      const maxF = Math.max(...oppAlphas.map((id) => getEffectiveForce(state, id)));
      const highest = oppAlphas.filter((id) => getEffectiveForce(state, id) === maxF);
      const targetId =
        entry.targets.targetCardInstanceId && highest.includes(entry.targets.targetCardInstanceId)
          ? entry.targets.targetCardInstanceId
          : highest[0];
      if (!targetId || !state.cards[targetId]) return state;
      const target = state.cards[targetId]!;
      return {
        ...state,
        cards: {
          ...state.cards,
          [targetId]: {
            ...target,
            cannotAttackThisTurn: true,
            forceModifiers: [
              ...target.forceModifiers,
              {
                id: `mod:${entry.id}`,
                sourceInstanceId: entry.sourceInstanceId,
                kind: 'ADD',
                value: -12,
                duration: 'UNTIL_END_OF_TURN'
              }
            ]
          }
        }
      };
    }
  },
  {
    code: 'KEFLAT0022', // Procurement Broker: Add 1 Power-up or Aligner from deck to hand, shuffle 1 hand card
    canActivate(state, playerId, _id, targets) {
      const eligible = state.players[playerId].deck.filter((id) => {
        const d = getCardDefinition(state.cards[id]!.definitionCode);
        return d.category === 'POWER_UP' || d.category === 'ALIGNER';
      });
      if (eligible.length === 0) return false;
      if (targets?.targetCardInstanceId && !eligible.includes(targets.targetCardInstanceId)) {
        return false;
      }
      return true;
    },
    enumerateTargets(state, playerId) {
      return state.players[playerId].deck
        .filter((id) => {
          const d = getCardDefinition(state.cards[id]!.definitionCode);
          return d.category === 'POWER_UP' || d.category === 'ALIGNER';
        })
        .map((id) => ({ targetCardInstanceId: id }));
    },
    resolve(state, entry) {
      const pid = entry.activatingPlayerId;
      const p = state.players[pid];
      const eligible = p.deck.filter((id) => {
        const d = getCardDefinition(state.cards[id]!.definitionCode);
        return d.category === 'POWER_UP' || d.category === 'ALIGNER';
      });
      const picked =
        entry.targets.targetCardInstanceId && eligible.includes(entry.targets.targetCardInstanceId)
          ? entry.targets.targetCardInstanceId
          : eligible[0];
      if (!picked) return state;
      const [shuffledDeck, nextRng] = shuffleSeeded(removeById(p.deck, picked), state.rngState);
      let next: MatchState = {
        ...state,
        rngState: nextRng,
        players: {
          ...state.players,
          [pid]: {
            ...p,
            deck: shuffledDeck,
            hand: pushTop(p.hand, picked)
          }
        }
      };
      const handAfter = next.players[pid].hand;
      const returnCard = handAfter.find((id) => id !== picked) ?? handAfter[0];
      if (returnCard) {
        next = moveCardFromHandToDeckAndShuffle(next, pid, returnCard);
      }
      return next;
    }
  }
];
