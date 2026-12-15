import { getCardDefinition } from '../data/catalog.js';
import { drawTop, pushTop, removeById, shuffleSeeded } from '../core/collections.js';
import { nextInt } from '../core/rng.js';
import {
  canInvokeIntoColumn,
  findHeroLocation,
  getAlphaHeroesOf,
  getEffectiveForce,
  opponentOf,
  placeHeroIntoColumn,
  recomputeAuras
} from '../core/columns.js';
import { alignDie } from '../core/dice.js';
import {
  returnToOwnerHand,
  sendToOwnerArk,
  shuffleIntoOwnerDeck
} from '../core/ownership.js';
import {
  drawCardsWithDeckOutCheck,
  processEndOfTurn
} from '../core/phases.js';
import {
  applyManicaArkTriggers,
  discardCardByEffect,
  enqueuePendingPrompt,
  maybeEnqueueMagesWordPrompt
} from '../core/prompts.js';
import type { ColumnIndex, EffectTargets, MatchState, PlayerId } from '../types.js';
import type { CardEffectHandler } from './registry.js';

function getLegalColumnsForHero(
  state: MatchState,
  playerId: PlayerId,
  heroId: string,
  subjectToDice: boolean,
  sourceZone: 'HAND' | 'ARK' | 'DECK' = 'ARK'
): ColumnIndex[] {
  const cols: ColumnIndex[] = [];
  for (const colIdx of [0, 1, 2] as const) {
    if (
      canInvokeIntoColumn(state, playerId, heroId, colIdx, {
        subjectToDice,
        sourceZone
      }).ok
    ) {
      cols.push(colIdx);
    }
  }
  return cols;
}

function getLegalColumnForHero(
  state: MatchState,
  playerId: PlayerId,
  heroId: string,
  subjectToDice: boolean,
  sourceZone: 'HAND' | 'ARK' | 'DECK' = 'ARK'
): ColumnIndex | null {
  return getLegalColumnsForHero(state, playerId, heroId, subjectToDice, sourceZone)[0] ?? null;
}

function addTemporaryForceModifier(
  state: MatchState,
  targetId: string,
  entryId: string,
  sourceInstanceId: string,
  kind: 'ADD' | 'SET',
  value: number
): MatchState {
  const tInst = state.cards[targetId];
  if (!tInst) return state;
  return {
    ...state,
    cards: {
      ...state.cards,
      [targetId]: {
        ...tInst,
        forceModifiers: [
          ...tInst.forceModifiers,
          {
            id: `mod:${entryId}`,
            sourceInstanceId,
            kind,
            value,
            duration: 'UNTIL_END_OF_TURN'
          }
        ]
      }
    }
  };
}

function millDeckTopToArk(state: MatchState, playerId: PlayerId, count: number): MatchState {
  let next = state;
  for (let i = 0; i < count; i++) {
    const topId = next.players[playerId].deck[0];
    if (!topId) break;
    next = sendToOwnerArk(next, topId);
  }
  return next;
}

function countHeroesInArk(state: MatchState, playerId: PlayerId): number {
  return state.players[playerId].ark.filter(
    (id) => getCardDefinition(state.cards[id]!.definitionCode).category === 'HERO'
  ).length;
}

export const HERO_HANDLERS: CardEffectHandler[] = [
  {
    code: 'GLHEIT0030', // Gladiator Lacertus: Arena: When Challenger Invokes a Hero, send self to Ark to destroy Invoked Hero
    canActivate(state, playerId) {
      if (state.priority.kind !== 'POST_ACTION' || !state.priority.pendingInvokedHeroId) {
        return false;
      }
      const invokedLoc = findHeroLocation(state, state.priority.pendingInvokedHeroId);
      if (!invokedLoc || invokedLoc.playerId === playerId) return false;
      return true;
    },
    enumerateTargets(state) {
      if (!state.priority.pendingInvokedHeroId) return [];
      return [{ targetCardInstanceId: state.priority.pendingInvokedHeroId }];
    },
    resolve(state, entry) {
      const selfLoc = findHeroLocation(state, entry.sourceInstanceId);
      if (!selfLoc?.isAlpha) return state;
      const targetId = entry.targets.targetCardInstanceId;
      // Resolution-time cost: send Lacertus to owner's Ark
      let next = sendToOwnerArk(state, entry.sourceInstanceId);
      if (targetId && findHeroLocation(next, targetId)?.isAlpha) {
        next = sendToOwnerArk(next, targetId);
      }
      return next;
    }
  },
  {
    code: 'GLHEIT0029', // Gladiator Raptus: Arena: Once per turn, halve an Alpha Hero's Force until end of turn
    canActivate(state, _playerId, cardInstanceId, targets) {
      if (state.cards[cardInstanceId]!.skillUsedThisTurn) return false;
      const alphas = [...getAlphaHeroesOf(state, 'p1'), ...getAlphaHeroesOf(state, 'p2')];
      if (alphas.length === 0) return false;
      if (targets?.targetCardInstanceId && !alphas.includes(targets.targetCardInstanceId)) {
        return false;
      }
      return true;
    },
    enumerateTargets(state, playerId) {
      const oppAlphas = getAlphaHeroesOf(state, opponentOf(playerId));
      const list = oppAlphas.length > 0 ? oppAlphas : getAlphaHeroesOf(state, playerId);
      return list.map((id) => ({ targetCardInstanceId: id }));
    },
    resolve(state, entry) {
      const targetId = entry.targets.targetCardInstanceId;
      if (!targetId || !findHeroLocation(state, targetId)?.isAlpha) return state;
      const target = state.cards[targetId]!;
      return {
        ...state,
        cards: {
          ...state.cards,
          [targetId]: {
            ...target,
            forceModifiers: [
              ...target.forceModifiers,
              {
                id: `raptus_${entry.id}`,
                sourceInstanceId: entry.sourceInstanceId,
                kind: 'MULTIPLY',
                value: 0.5,
                duration: 'UNTIL_END_OF_TURN'
              }
            ]
          }
        }
      };
    }
  },
  {
    code: 'GLHEIT0022', // Herald of Ego: Arena: Once per turn, invoke Hero from own Ark (+8F WHILE_ALPHA, lock column)
    canActivate(state, playerId, cardInstanceId) {
      if (state.cards[cardInstanceId]!.skillUsedThisTurn) return false;
      if (state.turnPlayer !== playerId) return false;
      const subjectToDice = state.phase !== 'BATTLE';
      return state.players[playerId].ark.some(
        (id) =>
          getCardDefinition(state.cards[id]!.definitionCode).category === 'HERO' &&
          getLegalColumnForHero(state, playerId, id, subjectToDice) !== null
      );
    },
    enumerateTargets(state, playerId) {
      const subjectToDice = state.phase !== 'BATTLE';
      const out: EffectTargets[] = [];
      for (const id of state.players[playerId].ark) {
        if (getCardDefinition(state.cards[id]!.definitionCode).category !== 'HERO') continue;
        for (const colIdx of getLegalColumnsForHero(state, playerId, id, subjectToDice, 'ARK')) {
          out.push({ targetCardInstanceId: id, columnIndex: colIdx });
        }
      }
      return out;
    },
    resolve(state, entry) {
      const pid = entry.activatingPlayerId;
      const targetId = entry.targets.targetCardInstanceId;
      const colIdx = entry.targets.columnIndex;
      if (!targetId || colIdx === undefined) return state;
      if (!state.players[pid].ark.includes(targetId)) return state;
      const subjectToDice = state.phase !== 'BATTLE' || pid !== state.turnPlayer ? state.phase !== 'BATTLE' : false;
      const check = canInvokeIntoColumn(state, pid, targetId, colIdx, {
        subjectToDice,
        sourceZone: 'ARK'
      });
      if (!check.ok) return state;
      let next = placeHeroIntoColumn(
        state,
        pid,
        targetId,
        colIdx,
        { subjectToDice, sourceZone: 'ARK' },
        sendToOwnerArk
      );
      const invokedInst = next.cards[targetId]!;
      const p = next.players[pid];
      const newCols = [...p.columns] as typeof p.columns;
      newCols[colIdx] = { ...newCols[colIdx]!, lockedForInvocationsThisTurn: true };
      next = {
        ...next,
        cards: {
          ...next.cards,
          [targetId]: {
            ...invokedInst,
            forceModifiers: [
              ...invokedInst.forceModifiers,
              {
                id: `ego_${entry.id}`,
                sourceInstanceId: entry.sourceInstanceId,
                kind: 'ADD',
                value: 8,
                duration: 'WHILE_ALPHA'
              }
            ]
          }
        },
        players: {
          ...next.players,
          [pid]: { ...p, columns: newCols }
        }
      };
      return maybeEnqueueMagesWordPrompt(next, pid, targetId);
    }
  },
  {
    code: 'GLHEIT0027', // Gladiator Makarunga: Arena: When defeats Hero in battle, invoke Roman Beast/Warrior from deck
    canActivate(state, playerId) {
      if (state.priority.kind !== 'POST_FALL' || state.priority.pendingFallIds.length === 0) {
        return false;
      }
      return state.players[playerId].deck.some((id) => {
        const def = getCardDefinition(state.cards[id]!.definitionCode);
        return (
          def.category === 'HERO' &&
          def.civilization === 'ROM' &&
          (def.heroType === 'BST' || def.heroType === 'WAR') &&
          getLegalColumnForHero(state, playerId, id, false, 'DECK') !== null
        );
      });
    },
    enumerateTargets(state, playerId) {
      const out: EffectTargets[] = [];
      for (const id of state.players[playerId].deck) {
        const def = getCardDefinition(state.cards[id]!.definitionCode);
        if (
          def.category === 'HERO' &&
          def.civilization === 'ROM' &&
          (def.heroType === 'BST' || def.heroType === 'WAR')
        ) {
          for (const col of getLegalColumnsForHero(state, playerId, id, false, 'DECK')) {
            out.push({ targetCardInstanceId: id, columnIndex: col });
          }
        }
      }
      return out;
    },
    resolve(state, entry) {
      const pid = entry.activatingPlayerId;
      const targetId = entry.targets.targetCardInstanceId;
      const colIdx = entry.targets.columnIndex;
      if (!targetId || colIdx === undefined) return state;
      if (!state.players[pid].deck.includes(targetId)) return state;
      if (!canInvokeIntoColumn(state, pid, targetId, colIdx, { subjectToDice: false, sourceZone: 'DECK' }).ok) {
        return state;
      }
      let next = placeHeroIntoColumn(
        state,
        pid,
        targetId,
        colIdx,
        { subjectToDice: false, sourceZone: 'DECK' },
        sendToOwnerArk
      );
      const [shuffled, rngState] = shuffleSeeded(next.players[pid].deck, next.rngState);
      next = {
        ...next,
        rngState,
        players: {
          ...next.players,
          [pid]: { ...next.players[pid], deck: shuffled }
        }
      };
      return maybeEnqueueMagesWordPrompt(next, pid, targetId);
    }
  },
  {
    code: 'GLHEIT0001', // Gladiator Lionheart: Arena: Once per turn, align your blue die by ±4
    canActivate(state, playerId, cardInstanceId) {
      if (state.cards[cardInstanceId]!.skillUsedThisTurn) return false;
      return state.turnPlayer === playerId && state.dice.rolledThisTurn;
    },
    enumerateTargets() {
      return [
        { dieTarget: 'BLUE', dieDelta: 4 },
        { dieTarget: 'BLUE', dieDelta: -4 }
      ];
    },
    resolve(state, entry) {
      return alignDie(state, 'BLUE', entry.targets.dieDelta ?? 4);
    }
  },
  {
    code: 'GLHEIT0026', // Gladiator Ursarius: Hand: Discard to double Force of all own Alphas until end of turn
    canActivate(state, playerId) {
      return getAlphaHeroesOf(state, playerId).length > 0;
    },
    enumerateTargets() {
      return [{}];
    },
    resolve(state, entry) {
      const pid = entry.activatingPlayerId;
      let next = state;
      if (next.players[pid].hand.includes(entry.sourceInstanceId)) {
        next = sendToOwnerArk(next, entry.sourceInstanceId);
      }
      const alphas = getAlphaHeroesOf(next, pid);
      const updatedCards = { ...next.cards };
      for (const aId of alphas) {
        const inst = updatedCards[aId]!;
        updatedCards[aId] = {
          ...inst,
          forceModifiers: [
            ...inst.forceModifiers,
            {
              id: `urs_${entry.id}_${aId}`,
              sourceInstanceId: entry.sourceInstanceId,
              kind: 'MULTIPLY',
              value: 2,
              duration: 'UNTIL_END_OF_TURN'
            }
          ]
        };
      }
      return { ...next, cards: updatedCards };
    }
  },
  {
    code: 'GLHEIT0024', // Gladiator Magnus Ippolito: Hand: Once/turn reveal: shuffle 2 Gladiators (incl. self), draw 3
    canActivate(state, playerId, cardInstanceId, targets) {
      if (state.cards[cardInstanceId]!.skillUsedThisTurn) return false;
      const glads = state.players[playerId].hand.filter((id) =>
        getCardDefinition(state.cards[id]!.definitionCode).name.includes('Gladiator')
      );
      if (glads.length < 2) return false;
      if (targets?.selectedInstanceIds) {
        const unique = Array.from(new Set(targets.selectedInstanceIds));
        return unique.length === 2 && unique.every((id) => glads.includes(id));
      }
      return true;
    },
    enumerateTargets(state, playerId) {
      const glads = state.players[playerId].hand.filter((id) =>
        getCardDefinition(state.cards[id]!.definitionCode).name.includes('Gladiator')
      );
      if (glads.length < 2) return [];
      const pairs: EffectTargets[] = [];
      for (let i = 0; i < glads.length; i++) {
        for (let j = i + 1; j < glads.length; j++) {
          pairs.push({ selectedInstanceIds: [glads[i]!, glads[j]!] });
        }
      }
      return pairs;
    },
    resolve(state, entry) {
      const pid = entry.activatingPlayerId;
      const p = state.players[pid];
      const toShuffle = Array.from(new Set(entry.targets.selectedInstanceIds ?? [])).filter(
        (id) =>
          p.hand.includes(id) &&
          getCardDefinition(state.cards[id]!.definitionCode).name.includes('Gladiator')
      );
      if (toShuffle.length < 2) return state;
      let newHand = p.hand;
      let newDeck = p.deck;
      for (const id of toShuffle.slice(0, 2)) {
        newHand = removeById(newHand, id);
        newDeck = pushTop(newDeck, id);
      }
      const [shuffled, rngState] = shuffleSeeded(newDeck, state.rngState);
      const next: MatchState = {
        ...state,
        rngState,
        players: {
          ...state.players,
          [pid]: { ...p, hand: newHand, deck: shuffled }
        }
      };
      return drawCardsWithDeckOutCheck(next, pid, 3);
    }
  },
  {
    code: 'MAWIEN0001', // Apprentice Mage: Hand: Once/turn add Lv1 Celtic Hero from deck + align ±1
    canActivate(state, playerId, cardInstanceId) {
      if (state.cards[cardInstanceId]!.skillUsedThisTurn) return false;
      return state.players[playerId].deck.some((id) => {
        const def = getCardDefinition(state.cards[id]!.definitionCode);
        return def.category === 'HERO' && def.level === 1 && def.civilization === 'CELT';
      });
    },
    enumerateTargets(state, playerId) {
      const out: EffectTargets[] = [];
      for (const id of state.players[playerId].deck) {
        const def = getCardDefinition(state.cards[id]!.definitionCode);
        if (def.category !== 'HERO' || def.level !== 1 || def.civilization !== 'CELT') continue;
        // "If you do, you can Align one of your dice by ±1" -> optional alignment + all 4 rolled directions
        out.push({ targetCardInstanceId: id });
        if (state.dice.rolledThisTurn) {
          out.push(
            { targetCardInstanceId: id, dieTarget: 'RED', dieDelta: -1 },
            { targetCardInstanceId: id, dieTarget: 'RED', dieDelta: 1 },
            { targetCardInstanceId: id, dieTarget: 'BLUE', dieDelta: -1 },
            { targetCardInstanceId: id, dieTarget: 'BLUE', dieDelta: 1 }
          );
        }
      }
      return out;
    },
    resolve(state, entry) {
      const pid = entry.activatingPlayerId;
      const p = state.players[pid];
      const targetId = entry.targets.targetCardInstanceId;
      if (!targetId || !p.deck.includes(targetId)) return state;
      const [shuffled, rngState] = shuffleSeeded(removeById(p.deck, targetId), state.rngState);
      let next: MatchState = {
        ...state,
        rngState,
        players: {
          ...state.players,
          [pid]: { ...p, deck: shuffled, hand: pushTop(p.hand, targetId) }
        }
      };
      if (next.dice.rolledThisTurn && entry.targets.dieTarget && entry.targets.dieDelta) {
        next = alignDie(next, entry.targets.dieTarget, entry.targets.dieDelta);
      }
      return next;
    }
  },
  {
    code: 'MAWIEN0021', // Herald of Light: Arena: Once/turn invoke from own Ark. Total restriction: cannot attack this turn.
    canActivate(state, playerId, cardInstanceId) {
      if (state.cards[cardInstanceId]!.skillUsedThisTurn) return false;
      if (state.turnPlayer !== playerId || state.players[playerId].hasAttackedThisTurn) return false;
      const subjectToDice = state.phase !== 'BATTLE';
      return state.players[playerId].ark.some(
        (id) =>
          getCardDefinition(state.cards[id]!.definitionCode).category === 'HERO' &&
          getLegalColumnForHero(state, playerId, id, subjectToDice) !== null
      );
    },
    enumerateTargets(state, playerId) {
      const subjectToDice = state.phase !== 'BATTLE';
      const out: EffectTargets[] = [];
      for (const id of state.players[playerId].ark) {
        if (getCardDefinition(state.cards[id]!.definitionCode).category !== 'HERO') continue;
        for (const colIdx of getLegalColumnsForHero(state, playerId, id, subjectToDice, 'ARK')) {
          out.push({ targetCardInstanceId: id, columnIndex: colIdx });
        }
      }
      return out;
    },
    resolve(state, entry) {
      const pid = entry.activatingPlayerId;
      const targetId = entry.targets.targetCardInstanceId;
      const colIdx = entry.targets.columnIndex;
      if (!targetId || colIdx === undefined || !state.players[pid].ark.includes(targetId)) {
        return state;
      }
      const subjectToDice = state.phase !== 'BATTLE';
      if (!canInvokeIntoColumn(state, pid, targetId, colIdx, { subjectToDice, sourceZone: 'ARK' }).ok) {
        return state;
      }
      let next = placeHeroIntoColumn(
        state,
        pid,
        targetId,
        colIdx,
        { subjectToDice, sourceZone: 'ARK' },
        sendToOwnerArk
      );
      next = {
        ...next,
        players: {
          ...next.players,
          [pid]: { ...next.players[pid], cannotAttackRestOfTurn: true }
        }
      };
      return maybeEnqueueMagesWordPrompt(next, pid, targetId);
    }
  },
  {
    code: 'MAWIEN0022', // Herald of Peace: Arena: Invoke Hero from Challenger's Ark into own Column (Ownership vs Command!)
    canActivate(state, playerId, cardInstanceId) {
      if (state.cards[cardInstanceId]!.skillUsedThisTurn) return false;
      if (state.turnPlayer !== playerId) return false;
      const opp = opponentOf(playerId);
      const subjectToDice = state.phase !== 'BATTLE';
      return state.players[opp].ark.some(
        (id) =>
          getCardDefinition(state.cards[id]!.definitionCode).category === 'HERO' &&
          getLegalColumnForHero(state, playerId, id, subjectToDice) !== null
      );
    },
    enumerateTargets(state, playerId) {
      const opp = opponentOf(playerId);
      const subjectToDice = state.phase !== 'BATTLE';
      const out: EffectTargets[] = [];
      for (const id of state.players[opp].ark) {
        if (getCardDefinition(state.cards[id]!.definitionCode).category !== 'HERO') continue;
        for (const colIdx of getLegalColumnsForHero(state, playerId, id, subjectToDice, 'ARK')) {
          out.push({ targetCardInstanceId: id, columnIndex: colIdx });
        }
      }
      return out;
    },
    resolve(state, entry) {
      const pid = entry.activatingPlayerId;
      const opp = opponentOf(pid);
      const targetId = entry.targets.targetCardInstanceId;
      const colIdx = entry.targets.columnIndex;
      if (!targetId || colIdx === undefined || !state.players[opp].ark.includes(targetId)) {
        return state;
      }
      const subjectToDice = state.phase !== 'BATTLE';
      if (!canInvokeIntoColumn(state, pid, targetId, colIdx, { subjectToDice, sourceZone: 'ARK' }).ok) {
        return state;
      }
      let next = placeHeroIntoColumn(
        state,
        pid,
        targetId,
        colIdx,
        { subjectToDice, sourceZone: 'ARK' },
        sendToOwnerArk
      );
      next = {
        ...next,
        cards: {
          ...next.cards,
          [targetId]: { ...next.cards[targetId]!, cannotAttackThisTurn: true }
        }
      };
      next = drawCardsWithDeckOutCheck(next, opp, 1);
      return maybeEnqueueMagesWordPrompt(next, pid, targetId);
    }
  },
  {
    code: 'MAWIEN0023', // Herald of Chaos: Arena: Once/turn target 2 Heroes in own Ark: 1 to own hand, 1 to Challenger hand
    canActivate(state, playerId, cardInstanceId) {
      if (state.cards[cardInstanceId]!.skillUsedThisTurn) return false;
      const heroes = state.players[playerId].ark.filter(
        (id) => getCardDefinition(state.cards[id]!.definitionCode).category === 'HERO'
      );
      return heroes.length >= 2;
    },
    enumerateTargets(state, playerId) {
      const heroes = state.players[playerId].ark.filter(
        (id) => getCardDefinition(state.cards[id]!.definitionCode).category === 'HERO'
      );
      if (heroes.length < 2) return [];
      return [{ selectedInstanceIds: [heroes[0]!, heroes[1]!] }];
    },
    resolve(state, entry) {
      const pid = entry.activatingPlayerId;
      const opp = opponentOf(pid);
      const sel = (entry.targets.selectedInstanceIds ?? []).filter((id) =>
        state.players[pid].ark.includes(id)
      );
      if (sel.length < 2) return state;
      const [toSelf, toOpp] = [sel[0]!, sel[1]!];
      let next: MatchState = {
        ...state,
        players: {
          ...state.players,
          [pid]: {
            ...state.players[pid],
            ark: removeById(removeById(state.players[pid].ark, toSelf), toOpp),
            hand: pushTop(state.players[pid].hand, toSelf)
          },
          [opp]: {
            ...state.players[opp],
            hand: pushTop(state.players[opp].hand, toOpp)
          }
        },
        cards: {
          ...state.cards,
          [toSelf]: { ...state.cards[toSelf]!, commanderId: pid },
          [toOpp]: { ...state.cards[toOpp]!, commanderId: opp }
        }
      };
      return next;
    }
  },
  {
    code: 'GLHEIT0011', // Dweller of the Depths: Arena: On attack, discard 1 to redirect to self. Cannot fall in battle.
    canActivate(state, playerId, cardInstanceId, targets) {
      if (state.sequence.active || state.priority.kind !== 'PRE_ATTACK' || !state.priority.pendingAttack) {
        return false;
      }
      if (state.priority.pendingAttack.defenderId === cardInstanceId) return false;
      const loc = findHeroLocation(state, cardInstanceId);
      if (!loc || !loc.isAlpha || loc.playerId !== playerId) return false;
      const hand = state.players[playerId].hand;
      if (hand.length === 0) return false;
      if (targets?.discardInstanceIds) {
        const d = targets.discardInstanceIds[0];
        return !!d && hand.includes(d);
      }
      return true;
    },
    enumerateTargets(state, playerId) {
      return state.players[playerId].hand.map((id) => ({ discardInstanceIds: [id] }));
    },
    resolve(state, entry) {
      if (state.priority.kind !== 'PRE_ATTACK' || !state.priority.pendingAttack) return state;
      const selfLoc = findHeroLocation(state, entry.sourceInstanceId);
      if (!selfLoc?.isAlpha) return state;
      const pid = entry.activatingPlayerId;
      const discardId = entry.targets.discardInstanceIds?.[0] ?? state.players[pid].hand[0];
      if (!discardId || !state.players[pid].hand.includes(discardId)) return state;
      const next = discardCardByEffect(state, discardId);
      if (!next.priority.pendingAttack) return next;
      return {
        ...next,
        priority: {
          ...next.priority,
          pendingAttack: {
            ...next.priority.pendingAttack,
            defenderId: entry.sourceInstanceId
          }
        }
      };
    }
  },
  {
    code: 'GLHEIT0023', // Herald of Destiny: Hand: Discard self to send top 2 of deck to Ark, add Heroes from those 2
    canActivate(state, playerId, cardInstanceId) {
      return (
        state.players[playerId].hand.includes(cardInstanceId) &&
        state.players[playerId].deck.length >= 2
      );
    },
    enumerateTargets() {
      return [{}];
    },
    resolve(state, entry) {
      const pid = entry.activatingPlayerId;
      if (!state.players[pid].hand.includes(entry.sourceInstanceId)) return state;
      let next = sendToOwnerArk(state, entry.sourceInstanceId);
      const top2 = drawTop(next.players[pid].deck, 2);
      if (!top2) return next;
      const pAfterDiscard = next.players[pid];
      let newArk = pAfterDiscard.ark;
      let newHand = pAfterDiscard.hand;
      for (const id of top2.drawn) {
        const def = getCardDefinition(next.cards[id]!.definitionCode);
        if (def.category === 'HERO') {
          newHand = pushTop(newHand, id);
        } else {
          newArk = pushTop(newArk, id);
        }
      }
      return {
        ...next,
        players: {
          ...next.players,
          [pid]: {
            ...pAfterDiscard,
            deck: top2.rest,
            ark: newArk,
            hand: newHand
          }
        }
      };
    }
  },
  {
    code: 'GLHEIT0025', // Gladiator Fiamma Rudis: Continuous combat rule handled in combat.ts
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
    code: 'GLHEIT0028', // Gladiator Adarma: Hand: Discard 1 "Gladiator" card -> search on Power-up target
    canActivate(state, playerId, cardInstanceId, targets) {
      if (!state.players[playerId].hand.includes(cardInstanceId)) return false;
      const candidates = state.players[playerId].hand.filter((id) => {
        if (id === cardInstanceId) return false;
        return getCardDefinition(state.cards[id]!.definitionCode).name.includes('Gladiator');
      });
      if (candidates.length === 0) return false;
      if (targets?.discardInstanceIds) {
        const d = targets.discardInstanceIds[0];
        return !!d && candidates.includes(d);
      }
      return true;
    },
    enumerateTargets(state, playerId, cardInstanceId) {
      return state.players[playerId].hand
        .filter((id) => id !== cardInstanceId && getCardDefinition(state.cards[id]!.definitionCode).name.includes('Gladiator'))
        .map((id) => ({ discardInstanceIds: [id] }));
    },
    resolve(state, entry) {
      const pid = entry.activatingPlayerId;
      const candidates = state.players[pid].hand.filter((id) => {
        if (id === entry.sourceInstanceId) return false;
        return getCardDefinition(state.cards[id]!.definitionCode).name.includes('Gladiator');
      });
      const discardId = entry.targets.discardInstanceIds?.[0] ?? candidates[0];
      if (!discardId || !state.players[pid].hand.includes(discardId)) return state;
      const next = discardCardByEffect(state, discardId);
      return {
        ...next,
        nextTurnFlags: {
          ...next.nextTurnFlags,
          adarmaSearchOnPowerUpByPlayer: {
            ...next.nextTurnFlags.adarmaSearchOnPowerUpByPlayer,
            [pid]: true
          }
        }
      };
    }
  },
  {
    code: 'MAWIEN0014', // Keeper of the Triskelion: Arena: 3 Alphas -> send 2 cols to Ark, Align ±3, Invoke <=3 Mages
    canActivate(state, playerId, cardInstanceId, targets) {
      if (state.cards[cardInstanceId]!.skillUsedThisTurn) return false;
      if (state.turnPlayer !== playerId || !state.dice.rolledThisTurn) return false;
      if (getAlphaHeroesOf(state, playerId).length !== 3) return false;
      if (targets?.selectedColumnIndices) {
        const [a, b] = targets.selectedColumnIndices;
        if (a === b) return false;
        const p = state.players[playerId];
        if (p.columns[a].cards.length === 0 || p.columns[b].cards.length === 0) return false;
      }
      return true;
    },
    enumerateTargets(state, playerId, cardInstanceId) {
      if (getAlphaHeroesOf(state, playerId).length !== 3) return [];
      const selfLoc = findHeroLocation(state, cardInstanceId);
      const pairs: [ColumnIndex, ColumnIndex][] = [
        [0, 1],
        [0, 2],
        [1, 2]
      ];
      // Prefer clearing the two columns that do NOT remove Keeper if Keeper sits on one
      const sortedPairs = pairs.sort((pA, pB) => {
        const aHasSelf = selfLoc ? (pA.includes(selfLoc.columnIndex) ? 1 : 0) : 0;
        const bHasSelf = selfLoc ? (pB.includes(selfLoc.columnIndex) ? 1 : 0) : 0;
        return aHasSelf - bHasSelf;
      });
      const out: EffectTargets[] = [];
      for (const pair of sortedPairs) {
        for (const dieTarget of ['RED', 'BLUE'] as const) {
          for (const dieDelta of [-3, 3]) {
            out.push({ selectedColumnIndices: pair, dieTarget, dieDelta });
          }
        }
      }
      return out;
    },
    resolve(state, entry) {
      const pid = entry.activatingPlayerId;
      if (getAlphaHeroesOf(state, pid).length !== 3) return state;
      const cols = entry.targets.selectedColumnIndices ?? ([0, 1] as [ColumnIndex, ColumnIndex]);
      if (cols[0] === cols[1]) return state;
      const colCardsA = state.players[pid].columns[cols[0]].cards;
      const colCardsB = state.players[pid].columns[cols[1]].cards;
      if (colCardsA.length === 0 || colCardsB.length === 0) return state;

      const prevPowerArea = state.powerArea;
      let next = state;
      for (const cid of [...colCardsA, ...colCardsB]) {
        next = sendToOwnerArk(next, cid);
      }
      next = applyManicaArkTriggers(prevPowerArea, next);
      next = alignDie(next, entry.targets.dieTarget ?? 'RED', entry.targets.dieDelta ?? -3);

      const explicit = entry.targets.selectedInstanceIds;
      if (explicit && explicit.length > 0) {
        for (const hid of explicit.slice(0, 3)) {
          if (!next.players[pid].deck.includes(hid)) continue;
          const colIdx = getLegalColumnForHero(next, pid, hid, false, 'DECK');
          if (colIdx !== null) {
            next = placeHeroIntoColumn(next, pid, hid, colIdx, { subjectToDice: false, sourceZone: 'DECK' }, sendToOwnerArk);
            next = maybeEnqueueMagesWordPrompt(next, pid, hid);
          }
        }
        const [shuffled, rngState] = shuffleSeeded(next.players[pid].deck, next.rngState);
        return {
          ...next,
          rngState,
          players: { ...next.players, [pid]: { ...next.players[pid], deck: shuffled } }
        };
      }

      const hasMage = next.players[pid].deck.some((id) => {
        const d = getCardDefinition(next.cards[id]!.definitionCode);
        return d.category === 'HERO' && d.heroType === 'MAG' && getLegalColumnForHero(next, pid, id, false, 'DECK') !== null;
      });
      if (!hasMage) return next;
      return enqueuePendingPrompt(next, {
        playerId: pid,
        kind: 'INVOKE_FROM_DECK',
        sourceCode: 'MAWIEN0014',
        sourceInstanceId: entry.sourceInstanceId,
        optional: true,
        remainingCount: 3,
        filterHeroTypes: ['MAG'],
        subjectToDice: false,
        shuffleDeckOnFinish: true,
        promptLabel: 'Keeper of the Triskelion: Invoke up to 3 Mage Heroes from your deck'
      });
    }
  },
  // =========================================================================
  // Deck 3: Amazonica Force Heroes
  // =========================================================================
  {
    code: 'AMFOIT0001', // Aurea Amazonica Archer: Hand: 1/turn Align one of your dice by ±2
    canActivate(state, playerId, cardInstanceId, targets) {
      if (state.cards[cardInstanceId]!.skillUsedThisTurn) return false;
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
      return alignDie(state, entry.targets.dieTarget ?? 'RED', entry.targets.dieDelta ?? -2);
    }
  },
  {
    code: 'AMFOIT0007', // Amazonica Fire Master: Hand: 1/turn when Amazonica defeats Hero in battle, invoke another Amazonica from deck
    canActivate(state, playerId, cardInstanceId, targets) {
      if (state.cards[cardInstanceId]!.skillUsedThisTurn) return false;
      if (state.phase !== 'BATTLE' || !state.nextTurnFlags.amazonicaDefeatedHeroThisTurnByPlayer[playerId]) {
        return false;
      }
      const candidates = state.players[playerId].deck.filter((id) => {
        const d = getCardDefinition(state.cards[id]!.definitionCode);
        return (
          d.category === 'HERO' &&
          d.name.includes('Amazonica') &&
          d.code !== 'AMFOIT0007' &&
          getLegalColumnsForHero(state, playerId, id, false, 'DECK').length > 0
        );
      });
      if (candidates.length === 0) return false;
      if (targets?.targetCardInstanceId) {
        if (!candidates.includes(targets.targetCardInstanceId)) return false;
        if (targets.columnIndex !== undefined) {
          return canInvokeIntoColumn(state, playerId, targets.targetCardInstanceId, targets.columnIndex, {
            subjectToDice: false,
            sourceZone: 'DECK'
          }).ok;
        }
      }
      return true;
    },
    enumerateTargets(state, playerId) {
      if (state.phase !== 'BATTLE' || !state.nextTurnFlags.amazonicaDefeatedHeroThisTurnByPlayer[playerId]) {
        return [];
      }
      const out: EffectTargets[] = [];
      for (const id of state.players[playerId].deck) {
        const d = getCardDefinition(state.cards[id]!.definitionCode);
        if (d.category !== 'HERO' || !d.name.includes('Amazonica') || d.code === 'AMFOIT0007') continue;
        for (const colIdx of getLegalColumnsForHero(state, playerId, id, false, 'DECK')) {
          out.push({ targetCardInstanceId: id, columnIndex: colIdx });
        }
      }
      return out;
    },
    resolve(state, entry) {
      const pid = entry.activatingPlayerId;
      const targetId = entry.targets.targetCardInstanceId;
      if (!targetId || !state.players[pid].deck.includes(targetId)) return state;
      const colIdx = entry.targets.columnIndex ?? getLegalColumnForHero(state, pid, targetId, false, 'DECK');
      if (colIdx === null) return state;
      if (!canInvokeIntoColumn(state, pid, targetId, colIdx, { subjectToDice: false, sourceZone: 'DECK' }).ok) {
        return state;
      }
      let next = placeHeroIntoColumn(
        state,
        pid,
        targetId,
        colIdx,
        { subjectToDice: false, sourceZone: 'DECK' },
        sendToOwnerArk
      );
      const [shuffled, rngState] = shuffleSeeded(next.players[pid].deck, next.rngState);
      next = {
        ...next,
        rngState,
        players: { ...next.players, [pid]: { ...next.players[pid], deck: shuffled } }
      };
      return maybeEnqueueMagesWordPrompt(next, pid, targetId);
    }
  },
  {
    code: 'AMFOIT0006', // Amazonica Ice Master: Continuous Arena skill (checked in columns.ts)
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
    code: 'AMFOIT0032', // Dancing Amazonica: Hand: Discard self to add different-named Amazonica Heroin from deck
    canActivate(state, playerId, _id, targets) {
      const candidates = state.players[playerId].deck.filter((id) => {
        const d = getCardDefinition(state.cards[id]!.definitionCode);
        return d.category === 'HERO' && d.name.includes('Amazonica') && d.code !== 'AMFOIT0032';
      });
      if (candidates.length === 0) return false;
      if (targets?.targetCardInstanceId && !candidates.includes(targets.targetCardInstanceId)) return false;
      return true;
    },
    enumerateTargets(state, playerId) {
      return state.players[playerId].deck
        .filter((id) => {
          const d = getCardDefinition(state.cards[id]!.definitionCode);
          return d.category === 'HERO' && d.name.includes('Amazonica') && d.code !== 'AMFOIT0032';
        })
        .map((id) => ({ targetCardInstanceId: id }));
    },
    resolve(state, entry) {
      const pid = entry.activatingPlayerId;
      if (!state.players[pid].hand.includes(entry.sourceInstanceId)) return state;
      let next = discardCardByEffect(state, entry.sourceInstanceId);
      if (next.winner) return next;
      const p = next.players[pid];
      const candidates = p.deck.filter((id) => {
        const d = getCardDefinition(next.cards[id]!.definitionCode);
        return d.category === 'HERO' && d.name.includes('Amazonica') && d.code !== 'AMFOIT0032';
      });
      if (candidates.length === 0) return next;
      const chosen =
        entry.targets.targetCardInstanceId && candidates.includes(entry.targets.targetCardInstanceId)
          ? entry.targets.targetCardInstanceId
          : candidates[0]!;
      const [shuffled, rngState] = shuffleSeeded(removeById(p.deck, chosen), next.rngState);
      return {
        ...next,
        rngState,
        players: {
          ...next.players,
          [pid]: { ...p, deck: shuffled, hand: pushTop(p.hand, chosen) }
        }
      };
    }
  },
  {
    code: 'AMFOIT0004', // Amazonica Trainer: Continuous Arena aura (+5F to Amazonica Alpha Heroins via recomputeAuras)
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
    code: 'AMFOIT0003', // Young Amazonica: Arena 1/turn declare card name; opp discards matches or draws 2 and turn ends
    canActivate(state, playerId, cardInstanceId, targets) {
      if (state.cards[cardInstanceId]!.skillUsedThisTurn) return false;
      if (state.turnPlayer !== playerId) return false;
      const opp = state.players[opponentOf(playerId)];
      if (opp.hand.length === 0) return false;
      if (targets?.declaredCardCode !== undefined && targets.declaredCardCode.trim().length === 0) {
        return false;
      }
      return true;
    },
    enumerateTargets(state, playerId) {
      const oppId = opponentOf(playerId);
      const codes = new Set<string>();
      for (const inst of Object.values(state.cards)) {
        if (inst.ownerId === oppId) codes.add(inst.definitionCode);
      }
      return Array.from(codes)
        .sort()
        .map((declaredCardCode) => ({ declaredCardCode }));
    },
    resolve(state, entry) {
      const pid = entry.activatingPlayerId;
      const oppId = opponentOf(pid);
      const opp = state.players[oppId];
      const declaredCode = entry.targets.declaredCardCode;
      if (!declaredCode) return state;

      const revealedNames = opp.hand.map((id) => getCardDefinition(state.cards[id]!.definitionCode).name);
      const matching = opp.hand.filter((id) => state.cards[id]!.definitionCode === declaredCode);

      let next: MatchState = {
        ...state,
        log: [
          ...state.log,
          {
            seq: state.log.length + 1,
            turn: state.turnNumber,
            phase: state.phase,
            type: 'YOUNG_AMAZONICA_DECLARE',
            playerId: pid,
            payload: {
              declaredCardCode: declaredCode,
              declaredCardName: getCardDefinition(declaredCode).name,
              matchedCount: matching.length,
              revealedHand: revealedNames
            }
          }
        ]
      };

      if (matching.length > 0) {
        for (const id of matching) {
          next = discardCardByEffect(next, id);
          if (next.winner) return next;
        }
        return next;
      }

      next = drawCardsWithDeckOutCheck(next, oppId, 2);
      if (next.winner) return next;
      return processEndOfTurn(next);
    }
  },
  {
    code: 'AMFOIT0002', // Little Amazonica: Arena 1/turn look at 1 random card in Challenger's hand
    canActivate(state, playerId, cardInstanceId) {
      if (state.cards[cardInstanceId]!.skillUsedThisTurn) return false;
      return state.players[opponentOf(playerId)].hand.length > 0;
    },
    enumerateTargets() {
      return [{}];
    },
    resolve(state, entry) {
      const pid = entry.activatingPlayerId;
      const opp = state.players[opponentOf(pid)];
      if (opp.hand.length === 0) return state;
      const [idx, rngState] = nextInt(state.rngState, 0, opp.hand.length - 1);
      const pickedId = opp.hand[idx]!;
      const pickedDef = getCardDefinition(state.cards[pickedId]!.definitionCode);
      return {
        ...state,
        rngState,
        log: [
          ...state.log,
          {
            seq: state.log.length + 1,
            turn: state.turnNumber,
            phase: state.phase,
            type: 'REVEAL_OPPONENT_CARD',
            playerId: pid,
            payload: {
              targetCardInstanceId: pickedId,
              cardCode: pickedDef.code,
              cardName: pickedDef.name
            }
          }
        ]
      };
    }
  },
  {
    code: 'AMFOIT0021', // Herald of Miracle: Arena 1/turn add Hero from Ark to hand, then discard 1 card
    canActivate(state, playerId, cardInstanceId, targets) {
      if (state.cards[cardInstanceId]!.skillUsedThisTurn) return false;
      const arkHeroes = state.players[playerId].ark.filter(
        (id) => getCardDefinition(state.cards[id]!.definitionCode).category === 'HERO'
      );
      if (arkHeroes.length === 0) return false;
      if (targets?.targetCardInstanceId && !arkHeroes.includes(targets.targetCardInstanceId)) {
        return false;
      }
      return true;
    },
    enumerateTargets(state, playerId) {
      return state.players[playerId].ark
        .filter((id) => getCardDefinition(state.cards[id]!.definitionCode).category === 'HERO')
        .map((id) => ({ targetCardInstanceId: id }));
    },
    resolve(state, entry) {
      const pid = entry.activatingPlayerId;
      const p = state.players[pid];
      const chosen =
        entry.targets.targetCardInstanceId && p.ark.includes(entry.targets.targetCardInstanceId)
          ? entry.targets.targetCardInstanceId
          : p.ark.find((id) => getCardDefinition(state.cards[id]!.definitionCode).category === 'HERO');
      if (!chosen) return state;
      const def = getCardDefinition(state.cards[chosen]!.definitionCode);
      if (def.category !== 'HERO') return state;

      let next: MatchState = {
        ...state,
        players: {
          ...state.players,
          [pid]: { ...p, ark: removeById(p.ark, chosen), hand: pushTop(p.hand, chosen) }
        }
      };
      if (entry.targets.discardInstanceIds?.[0] && next.players[pid].hand.includes(entry.targets.discardInstanceIds[0]!)) {
        return discardCardByEffect(next, entry.targets.discardInstanceIds[0]!);
      }
      return enqueuePendingPrompt(next, {
        playerId: pid,
        kind: 'DISCARD_FROM_HAND',
        sourceCode: 'AMFOIT0021',
        sourceInstanceId: entry.sourceInstanceId,
        optional: false,
        remainingCount: 1,
        promptLabel: 'Herald of Miracle: Discard 1 card from your hand'
      });
    }
  },
  {
    code: 'AMFOIT0022', // Herald of Battle: Arena 1/turn invoke Hero from Ark; that Hero must attack this turn
    canActivate(state, playerId, cardInstanceId, targets) {
      if (state.cards[cardInstanceId]!.skillUsedThisTurn) return false;
      const arkHeroes = state.players[playerId].ark.filter((id) => {
        const d = getCardDefinition(state.cards[id]!.definitionCode);
        return d.category === 'HERO' && getLegalColumnsForHero(state, playerId, id, false, 'ARK').length > 0;
      });
      if (arkHeroes.length === 0) return false;
      if (targets?.targetCardInstanceId) {
        if (!arkHeroes.includes(targets.targetCardInstanceId)) return false;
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
        if (getCardDefinition(state.cards[id]!.definitionCode).category !== 'HERO') continue;
        for (const colIdx of getLegalColumnsForHero(state, playerId, id, false, 'ARK')) {
          out.push({ targetCardInstanceId: id, columnIndex: colIdx });
        }
      }
      return out;
    },
    resolve(state, entry) {
      const pid = entry.activatingPlayerId;
      const targetId = entry.targets.targetCardInstanceId;
      if (!targetId || !state.players[pid].ark.includes(targetId)) return state;
      const colIdx = entry.targets.columnIndex ?? getLegalColumnForHero(state, pid, targetId, false, 'ARK');
      if (colIdx === null) return state;
      if (!canInvokeIntoColumn(state, pid, targetId, colIdx, { subjectToDice: false, sourceZone: 'ARK' }).ok) {
        return state;
      }
      let next = placeHeroIntoColumn(
        state,
        pid,
        targetId,
        colIdx,
        { subjectToDice: false, sourceZone: 'ARK' },
        sendToOwnerArk
      );
      next = {
        ...next,
        cards: {
          ...next.cards,
          [targetId]: {
            ...next.cards[targetId]!,
            mustAttackThisTurn: true
          }
        }
      };
      return maybeEnqueueMagesWordPrompt(next, pid, targetId);
    }
  },
  {
    code: 'AMFOIT0023', // Herald of Abundance: Arena 1/turn select Column, invoke as many Heroes as possible from Ark; opp draws 1 per Hero
    canActivate(state, playerId, cardInstanceId, targets) {
      if (state.cards[cardInstanceId]!.skillUsedThisTurn) return false;
      const cols = ([0, 1, 2] as const).filter((colIdx) =>
        state.players[playerId].ark.some(
          (id) =>
            canInvokeIntoColumn(state, playerId, id, colIdx, {
              subjectToDice: false,
              sourceZone: 'ARK'
            }).ok
        )
      );
      if (cols.length === 0) return false;
      if (targets?.columnIndex !== undefined && !cols.includes(targets.columnIndex)) return false;
      return true;
    },
    enumerateTargets(state, playerId) {
      return ([0, 1, 2] as const)
        .filter((colIdx) =>
          state.players[playerId].ark.some(
            (id) =>
              canInvokeIntoColumn(state, playerId, id, colIdx, {
                subjectToDice: false,
                sourceZone: 'ARK'
              }).ok
          )
        )
        .map((columnIndex) => ({ columnIndex }));
    },
    resolve(state, entry) {
      const pid = entry.activatingPlayerId;
      const colIdx = entry.targets.columnIndex;
      if (colIdx === undefined) return state;

      let next = state;
      let invokedCount = 0;
      let guard = 0;
      while (!next.winner && guard < 8) {
        guard++;
        const candidateId = next.players[pid].ark.find(
          (id) =>
            canInvokeIntoColumn(next, pid, id, colIdx, {
              subjectToDice: false,
              sourceZone: 'ARK'
            }).ok
        );
        if (!candidateId) break;
        next = placeHeroIntoColumn(
          next,
          pid,
          candidateId,
          colIdx,
          { subjectToDice: false, sourceZone: 'ARK' },
          sendToOwnerArk
        );
        invokedCount++;
        if (next.winner) return next;
        next = maybeEnqueueMagesWordPrompt(next, pid, candidateId);
      }
      if (invokedCount > 0 && !next.winner) {
        next = drawCardsWithDeckOutCheck(next, opponentOf(pid), invokedCount);
      }
      return next;
    }
  },
  {
    code: 'AMFOIT0013', // Toy Colonel: Arena: shuffle all "Toy" Heroes from Ark into deck; draw 1 per Toy Soldier
    canActivate(state, playerId) {
      return state.players[playerId].ark.some((id) => {
        const d = getCardDefinition(state.cards[id]!.definitionCode);
        return d.category === 'HERO' && d.name.includes('Toy');
      });
    },
    enumerateTargets() {
      return [{}];
    },
    resolve(state, entry) {
      const pid = entry.activatingPlayerId;
      const toyIds = state.players[pid].ark.filter((id) => {
        const d = getCardDefinition(state.cards[id]!.definitionCode);
        return d.category === 'HERO' && d.name.includes('Toy');
      });
      if (toyIds.length === 0) return state;
      const toySoldierCount = toyIds.filter(
        (id) => getCardDefinition(state.cards[id]!.definitionCode).code === 'AMFOIT0010'
      ).length;
      let next = shuffleIntoOwnerDeck(state, toyIds);
      if (toySoldierCount > 0) {
        next = drawCardsWithDeckOutCheck(next, pid, toySoldierCount);
      }
      return next;
    }
  },
  {
    code: 'DEMICR0003', // Obelisk Watcher (Ark skill): Shuffle from Ark into deck; targeted Archaic Alpha Hero gains +8F until end of turn
    canActivate(state, playerId, cardInstanceId, targets) {
      const inst = state.cards[cardInstanceId];
      if (!inst || inst.skillUsedThisTurn) return false;
      if (!state.players[playerId].ark.includes(cardInstanceId)) return false;
      if (
        state.turnPlayer !== playerId ||
        (state.phase !== 'INVOCATION' && state.phase !== 'BATTLE' && state.phase !== 'RESPITE')
      ) {
        return false;
      }
      const arcAlphas = getAlphaHeroesOf(state, playerId).filter(
        (id) => getCardDefinition(state.cards[id]!.definitionCode).civilization === 'ARC'
      );
      if (arcAlphas.length === 0) return false;
      if (targets?.targetCardInstanceId && !arcAlphas.includes(targets.targetCardInstanceId)) {
        return false;
      }
      return true;
    },
    enumerateTargets(state, playerId) {
      return getAlphaHeroesOf(state, playerId)
        .filter((id) => getCardDefinition(state.cards[id]!.definitionCode).civilization === 'ARC')
        .map((id) => ({ targetCardInstanceId: id }));
    },
    resolve(state, entry) {
      const pid = entry.activatingPlayerId;
      const targetId = entry.targets.targetCardInstanceId;
      if (!state.players[pid].ark.includes(entry.sourceInstanceId)) return state;
      if (!targetId) return state;
      const targetLoc = findHeroLocation(state, targetId);
      if (!targetLoc || targetLoc.playerId !== pid || !targetLoc.isAlpha) return state;
      if (getCardDefinition(state.cards[targetId]!.definitionCode).civilization !== 'ARC') return state;

      let next = shuffleIntoOwnerDeck(state, [entry.sourceInstanceId]);
      const tInst = next.cards[targetId];
      if (!tInst) return next;
      return addTemporaryForceModifier(next, targetId, entry.id, entry.sourceInstanceId, 'ADD', 13);
    }
  },
  // --- Guardians of the Duat & Heka (DEMICR) ---
  {
    code: 'DEMICR0005', // Scribe of the Secret Ren: Declare card name; on matching draw while Alpha, add Lv5+ Hero
    canActivate(state, playerId, cardInstanceId, targets) {
      const inst = state.cards[cardInstanceId];
      if (!inst || inst.skillUsedThisTurn || inst.skillsNegatedUntilTurnEnd) return false;
      if (state.turnPlayer !== playerId || state.sequence.active) return false;
      const p = state.players[playerId];
      if (p.deck.length === 0) return false;
      if (targets?.declaredCardCode) {
        return p.deck.some((id) => state.cards[id]?.definitionCode === targets.declaredCardCode);
      }
      return true;
    },
    enumerateTargets(state, playerId) {
      const p = state.players[playerId];
      const seen = new Set<string>();
      const out: EffectTargets[] = [];
      for (const id of p.deck) {
        const code = state.cards[id]!.definitionCode;
        if (seen.has(code)) continue;
        seen.add(code);
        out.push({ declaredCardCode: code });
        if (out.length >= 4) break;
      }
      return out;
    },
    resolve(state, entry) {
      const pid = entry.activatingPlayerId;
      const inst = state.cards[entry.sourceInstanceId];
      if (!inst) return state;
      const topId = state.players[pid].deck[0];
      const code =
        entry.targets.declaredCardCode ?? (topId ? state.cards[topId]?.definitionCode : undefined);
      if (!code) return state;
      return {
        ...state,
        cards: {
          ...state.cards,
          [entry.sourceInstanceId]: { ...inst, declaredCardCode: code }
        }
      };
    }
  },
  {
    code: 'DEMICR0006', // Shadow Sentinel: Send top 2 of deck to Ark: target Challenger Alpha loses -10F
    canActivate(state, playerId, cardInstanceId, targets) {
      const inst = state.cards[cardInstanceId];
      if (!inst || inst.skillUsedThisTurn || inst.skillsNegatedUntilTurnEnd) return false;
      if (state.turnPlayer !== playerId || state.sequence.active) return false;
      if (state.players[playerId].deck.length < 2) return false;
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
      const pid = entry.activatingPlayerId;
      const oppAlphas = getAlphaHeroesOf(state, opponentOf(pid));
      const targetId = entry.targets.targetCardInstanceId ?? oppAlphas[0];
      if (!targetId || !findHeroLocation(state, targetId)?.isAlpha) return state;
      const next = millDeckTopToArk(state, pid, 2);
      return addTemporaryForceModifier(next, targetId, entry.id, entry.sourceInstanceId, 'ADD', -10);
    }
  },
  {
    code: 'DEMICR0007', // Chanter of Heka: Target own Alpha Hero gains +2F per Hero in your Ark
    canActivate(state, playerId, cardInstanceId, targets) {
      const inst = state.cards[cardInstanceId];
      if (!inst || inst.skillUsedThisTurn || inst.skillsNegatedUntilTurnEnd) return false;
      if (state.turnPlayer !== playerId || state.sequence.active) return false;
      if (countHeroesInArk(state, playerId) === 0) return false;
      const alphas = getAlphaHeroesOf(state, playerId);
      if (alphas.length === 0) return false;
      if (targets?.targetCardInstanceId && !alphas.includes(targets.targetCardInstanceId)) return false;
      return true;
    },
    enumerateTargets(state, playerId) {
      return getAlphaHeroesOf(state, playerId).map((id) => ({ targetCardInstanceId: id }));
    },
    resolve(state, entry) {
      const pid = entry.activatingPlayerId;
      const targetId = entry.targets.targetCardInstanceId ?? getAlphaHeroesOf(state, pid)[0];
      if (!targetId || !findHeroLocation(state, targetId)?.isAlpha) return state;
      const bonus = countHeroesInArk(state, pid) * 2;
      if (bonus <= 0) return state;
      return addTemporaryForceModifier(state, targetId, entry.id, entry.sourceInstanceId, 'ADD', bonus);
    }
  },
  {
    code: 'DEMICR0008', // Temple Priest of Maat (Hand): Once/turn align a die by ±2, then send top 2 to Ark
    canActivate(state, playerId, cardInstanceId, targets) {
      const inst = state.cards[cardInstanceId];
      if (!inst || inst.skillUsedThisTurn) return false;
      if (!state.players[playerId].hand.includes(cardInstanceId)) return false;
      if (state.turnPlayer !== playerId || !state.dice.rolledThisTurn || state.sequence.active) {
        return false;
      }
      if (state.players[playerId].deck.length < 2) return false;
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
      const pid = entry.activatingPlayerId;
      const target = entry.targets.dieTarget ?? 'RED';
      const delta = entry.targets.dieDelta ?? -2;
      const next = alignDie(state, target, delta);
      return millDeckTopToArk(next, pid, 2);
    }
  },
  {
    code: 'DEMICR0009', // Astronomer of Dendera (Hand): Discard to look at top 5 of deck & reorder
    canActivate(state, playerId, cardInstanceId) {
      const inst = state.cards[cardInstanceId];
      if (!inst || inst.skillUsedThisTurn) return false;
      if (!state.players[playerId].hand.includes(cardInstanceId)) return false;
      if (state.turnPlayer !== playerId || state.sequence.active) return false;
      return state.players[playerId].deck.length >= 2;
    },
    enumerateTargets() {
      return [{}];
    },
    resolve(state, entry) {
      const pid = entry.activatingPlayerId;
      if (!state.players[pid].hand.includes(entry.sourceInstanceId)) return state;
      const next = discardCardByEffect(state, entry.sourceInstanceId);
      const p = next.players[pid];
      const topCount = Math.min(5, p.deck.length);
      if (topCount < 2) return next;
      const topCards = p.deck.slice(0, topCount);
      const declaredCodes = new Set(
        getAlphaHeroesOf(next, pid)
          .map((id) => next.cards[id]?.declaredCardCode)
          .filter((c): c is string => Boolean(c))
      );
      const scoreCard = (id: string): number => {
        const d = getCardDefinition(next.cards[id]!.definitionCode);
        if (declaredCodes.has(d.code)) return 100;
        if (d.category === 'HERO' && d.level !== null && d.level <= 3) return 50 - d.level;
        if (d.category === 'POWER_UP') return 35;
        return 10;
      };
      const reordered = [...topCards].sort((a, b) => scoreCard(b) - scoreCard(a));
      return {
        ...next,
        players: {
          ...next.players,
          [pid]: {
            ...p,
            deck: [...reordered, ...p.deck.slice(topCount)]
          }
        }
      };
    }
  },
  {
    code: 'DEMICR0010', // Sheut the Living Shadow (Hand): Discard to stack top 2 of Challenger deck (1 top, 1 bottom)
    canActivate(state, playerId, cardInstanceId) {
      const inst = state.cards[cardInstanceId];
      if (!inst || inst.skillUsedThisTurn) return false;
      if (!state.players[playerId].hand.includes(cardInstanceId)) return false;
      if (state.turnPlayer !== playerId || state.sequence.active) return false;
      return state.players[opponentOf(playerId)].deck.length >= 2;
    },
    enumerateTargets() {
      return [{}];
    },
    resolve(state, entry) {
      const pid = entry.activatingPlayerId;
      const oppId = opponentOf(pid);
      if (!state.players[pid].hand.includes(entry.sourceInstanceId)) return state;
      const next = discardCardByEffect(state, entry.sourceInstanceId);
      const opp = next.players[oppId];
      if (opp.deck.length < 2) return next;
      const [first, second, ...rest] = opp.deck;
      const threatScore = (id: string): number => {
        const d = getCardDefinition(next.cards[id]!.definitionCode);
        return (d.force ?? 18) + (d.category === 'POWER_UP' ? 12 : 0);
      };
      const keepTop = threatScore(first!) <= threatScore(second!) ? first! : second!;
      const sendBottom = keepTop === first ? second! : first!;
      return {
        ...next,
        players: {
          ...next.players,
          [oppId]: {
            ...opp,
            deck: [keepTop, ...rest, sendBottom]
          }
        }
      };
    }
  },
  {
    code: 'DEMICR0011', // Anubis Mirror of the Scales (Hand): Discard to grant own Alpha +3F per card in Ark (max +24F)
    canActivate(state, playerId, cardInstanceId, targets) {
      const inst = state.cards[cardInstanceId];
      if (!inst || inst.skillUsedThisTurn) return false;
      if (!state.players[playerId].hand.includes(cardInstanceId)) return false;
      if (state.turnPlayer !== playerId || state.sequence.active) return false;
      if (state.players[playerId].ark.length === 0) return false;
      const ownAlphas = getAlphaHeroesOf(state, playerId);
      if (ownAlphas.length === 0) return false;
      if (targets?.targetCardInstanceId && !ownAlphas.includes(targets.targetCardInstanceId)) return false;
      return true;
    },
    enumerateTargets(state, playerId) {
      return getAlphaHeroesOf(state, playerId).map((id) => ({ targetCardInstanceId: id }));
    },
    resolve(state, entry) {
      const pid = entry.activatingPlayerId;
      if (!state.players[pid].hand.includes(entry.sourceInstanceId)) return state;
      const targetId = entry.targets.targetCardInstanceId ?? getAlphaHeroesOf(state, pid)[0];
      if (!targetId || !findHeroLocation(state, targetId)?.isAlpha) return state;
      let next = discardCardByEffect(state, entry.sourceInstanceId);
      const bonus = Math.min(24, next.players[pid].ark.length * 3);
      return addTemporaryForceModifier(next, targetId, entry.id, entry.sourceInstanceId, 'ADD', bonus);
    }
  },
  {
    code: 'DEMICR0013', // Herald of the Duat (Ark): Shuffle 2 other cards from Ark -> return self to hand + draw 1
    canActivate(state, playerId, cardInstanceId, targets) {
      const inst = state.cards[cardInstanceId];
      if (!inst || inst.skillUsedThisTurn) return false;
      if (!state.players[playerId].ark.includes(cardInstanceId)) return false;
      if (state.turnPlayer !== playerId || state.sequence.active) return false;
      const others = state.players[playerId].ark.filter((id) => id !== cardInstanceId);
      if (others.length < 2) return false;
      if (targets?.selectedInstanceIds) {
        if (targets.selectedInstanceIds.length !== 2) return false;
        if (new Set(targets.selectedInstanceIds).size !== 2) return false;
        if (!targets.selectedInstanceIds.every((id) => others.includes(id))) return false;
      }
      return true;
    },
    enumerateTargets(state, playerId, cardInstanceId) {
      const others = state.players[playerId].ark.filter((id) => id !== cardInstanceId);
      if (others.length < 2) return [];
      return [{ selectedInstanceIds: [others[0]!, others[1]!] }];
    },
    resolve(state, entry) {
      const pid = entry.activatingPlayerId;
      if (!state.players[pid].ark.includes(entry.sourceInstanceId)) return state;
      const others = state.players[pid].ark.filter((id) => id !== entry.sourceInstanceId);
      const picks =
        entry.targets.selectedInstanceIds?.length === 2 &&
        entry.targets.selectedInstanceIds.every((id) => others.includes(id))
          ? entry.targets.selectedInstanceIds
          : others.slice(0, 2);
      if (picks.length < 2) return state;
      let next = shuffleIntoOwnerDeck(state, picks);
      next = returnToOwnerHand(next, entry.sourceInstanceId, pid);
      if (next.players[pid].deck.length >= 1) {
        next = drawCardsWithDeckOutCheck(next, pid, 1);
      }
      return next;
    }
  },
  // --- School of the Silent Mirror (TAKENE) ---
  {
    code: 'TAKENE0003', // Shadow Shinobi: Battle Phase, copy target Challenger Alpha's base Force until end of turn
    canActivate(state, playerId, cardInstanceId, targets) {
      const inst = state.cards[cardInstanceId];
      if (!inst || inst.skillUsedThisTurn || inst.skillsNegatedUntilTurnEnd) return false;
      if (state.turnPlayer !== playerId || state.phase !== 'BATTLE' || state.sequence.active) return false;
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
      const pid = entry.activatingPlayerId;
      const targetId = entry.targets.targetCardInstanceId ?? getAlphaHeroesOf(state, opponentOf(pid))[0];
      if (!targetId || !state.cards[targetId]) return state;
      const baseForce = getCardDefinition(state.cards[targetId]!.definitionCode).force ?? 0;
      return addTemporaryForceModifier(
        state,
        entry.sourceInstanceId,
        entry.id,
        entry.sourceInstanceId,
        'SET',
        baseForce
      );
    }
  },
  {
    code: 'TAKENE0005', // Wind Scout: Return self to hand to draw 2 cards
    canActivate(state, playerId, cardInstanceId) {
      const inst = state.cards[cardInstanceId];
      if (!inst || inst.skillUsedThisTurn || inst.skillsNegatedUntilTurnEnd) return false;
      if (state.turnPlayer !== playerId || state.sequence.active) return false;
      return state.players[playerId].deck.length >= 2;
    },
    enumerateTargets() {
      return [{}];
    },
    resolve(state, entry) {
      const pid = entry.activatingPlayerId;
      let next = returnToOwnerHand(state, entry.sourceInstanceId, pid);
      return drawCardsWithDeckOutCheck(next, pid, 2);
    }
  },
  {
    code: 'TAKENE0007', // Twin-Blade Ronin: Reduce target Challenger Alpha Force by this Hero's Force
    canActivate(state, playerId, cardInstanceId, targets) {
      const inst = state.cards[cardInstanceId];
      if (!inst || inst.skillUsedThisTurn || inst.skillsNegatedUntilTurnEnd) return false;
      if (state.turnPlayer !== playerId || state.sequence.active) return false;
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
      const pid = entry.activatingPlayerId;
      const targetId = entry.targets.targetCardInstanceId ?? getAlphaHeroesOf(state, opponentOf(pid))[0];
      if (!targetId || !findHeroLocation(state, targetId)?.isAlpha) return state;
      const penalty = getEffectiveForce(state, entry.sourceInstanceId);
      return addTemporaryForceModifier(
        state,
        targetId,
        entry.id,
        entry.sourceInstanceId,
        'ADD',
        -penalty
      );
    }
  },
  {
    code: 'TAKENE0010', // Takeshi's Vanguard: Battle Phase, another own Alpha gains +12F until end of turn
    canActivate(state, playerId, cardInstanceId, targets) {
      const inst = state.cards[cardInstanceId];
      if (!inst || inst.skillUsedThisTurn || inst.skillsNegatedUntilTurnEnd) return false;
      if (state.turnPlayer !== playerId || state.phase !== 'BATTLE' || state.sequence.active) return false;
      const others = getAlphaHeroesOf(state, playerId).filter((id) => id !== cardInstanceId);
      if (others.length === 0) return false;
      if (targets?.targetCardInstanceId && !others.includes(targets.targetCardInstanceId)) return false;
      return true;
    },
    enumerateTargets(state, playerId, cardInstanceId) {
      return getAlphaHeroesOf(state, playerId)
        .filter((id) => id !== cardInstanceId)
        .map((id) => ({ targetCardInstanceId: id }));
    },
    resolve(state, entry) {
      const pid = entry.activatingPlayerId;
      const others = getAlphaHeroesOf(state, pid).filter((id) => id !== entry.sourceInstanceId);
      const targetId = entry.targets.targetCardInstanceId ?? others[0];
      if (!targetId || !findHeroLocation(state, targetId)?.isAlpha) return state;
      return addTemporaryForceModifier(state, targetId, entry.id, entry.sourceInstanceId, 'ADD', 12);
    }
  },
  {
    code: 'TAKENE0011', // Tempest Sensei (Hand): Battle Phase, discard to set target Alpha Force to max in Arena + 6F
    canActivate(state, playerId, cardInstanceId, targets) {
      const inst = state.cards[cardInstanceId];
      if (!inst || inst.skillUsedThisTurn) return false;
      if (!state.players[playerId].hand.includes(cardInstanceId)) return false;
      if (state.turnPlayer !== playerId || state.phase !== 'BATTLE' || state.sequence.active) return false;
      const allAlphas = [...getAlphaHeroesOf(state, playerId), ...getAlphaHeroesOf(state, opponentOf(playerId))];
      if (allAlphas.length === 0) return false;
      if (targets?.targetCardInstanceId && !allAlphas.includes(targets.targetCardInstanceId)) return false;
      return true;
    },
    enumerateTargets(state, playerId) {
      const own = getAlphaHeroesOf(state, playerId);
      const list = own.length > 0 ? own : getAlphaHeroesOf(state, opponentOf(playerId));
      return list.map((id) => ({ targetCardInstanceId: id }));
    },
    resolve(state, entry) {
      const pid = entry.activatingPlayerId;
      if (!state.players[pid].hand.includes(entry.sourceInstanceId)) return state;
      const own = getAlphaHeroesOf(state, pid);
      const allAlphas = [...own, ...getAlphaHeroesOf(state, opponentOf(pid))];
      const targetId = entry.targets.targetCardInstanceId ?? own[0] ?? allAlphas[0];
      if (!targetId || allAlphas.length === 0) return state;
      const maxForce = Math.max(...allAlphas.map((id) => getEffectiveForce(state, id)));
      const next = discardCardByEffect(state, entry.sourceInstanceId);
      return addTemporaryForceModifier(
        next,
        targetId,
        entry.id,
        entry.sourceInstanceId,
        'SET',
        maxForce + 6
      );
    }
  },
  {
    code: 'TAKENE0013', // Herald of Stillness: Return self to hand to Invoke Lv<=3 Hero from hand without dice
    canActivate(state, playerId, cardInstanceId, targets) {
      const inst = state.cards[cardInstanceId];
      if (!inst || inst.skillUsedThisTurn || inst.skillsNegatedUntilTurnEnd) return false;
      if (state.turnPlayer !== playerId || state.sequence.active) return false;
      const afterBounce = returnToOwnerHand(state, cardInstanceId, playerId);
      const eligible = afterBounce.players[playerId].hand.filter((id) => {
        if (id === cardInstanceId) return false;
        const d = getCardDefinition(afterBounce.cards[id]!.definitionCode);
        return (
          d.category === 'HERO' &&
          d.level !== null &&
          d.level <= 3 &&
          getLegalColumnsForHero(afterBounce, playerId, id, false, 'HAND').length > 0
        );
      });
      if (eligible.length === 0) return false;
      if (targets?.targetCardInstanceId) {
        if (!eligible.includes(targets.targetCardInstanceId)) return false;
        if (targets.columnIndex !== undefined) {
          return canInvokeIntoColumn(afterBounce, playerId, targets.targetCardInstanceId, targets.columnIndex, {
            subjectToDice: false,
            sourceZone: 'HAND'
          }).ok;
        }
      }
      return true;
    },
    enumerateTargets(state, playerId, cardInstanceId) {
      const afterBounce = returnToOwnerHand(state, cardInstanceId, playerId);
      const out: EffectTargets[] = [];
      for (const id of afterBounce.players[playerId].hand) {
        if (id === cardInstanceId) continue;
        const d = getCardDefinition(afterBounce.cards[id]!.definitionCode);
        if (d.category !== 'HERO' || d.level === null || d.level > 3) continue;
        for (const colIdx of getLegalColumnsForHero(afterBounce, playerId, id, false, 'HAND')) {
          out.push({ targetCardInstanceId: id, columnIndex: colIdx });
        }
      }
      return out;
    },
    resolve(state, entry) {
      const pid = entry.activatingPlayerId;
      let next = returnToOwnerHand(state, entry.sourceInstanceId, pid);
      const targetId = entry.targets.targetCardInstanceId;
      if (!targetId || !next.players[pid].hand.includes(targetId)) return next;
      const colIdx =
        entry.targets.columnIndex ?? getLegalColumnForHero(next, pid, targetId, false, 'HAND');
      if (colIdx === null) return next;
      return placeHeroIntoColumn(
        next,
        pid,
        targetId,
        colIdx,
        {
          subjectToDice: false,
          sourceZone: 'HAND'
        },
        sendToOwnerArk
      );
    }
  },
  // --- The Strategy - Corporate Tech (KEFLAT) ---
  {
    code: 'KEFLAT0003', // Glass-Tower Sentinel: Place 1 Counter on self (+4F per Counter, max 3)
    canActivate(state, playerId, cardInstanceId) {
      const inst = state.cards[cardInstanceId];
      if (!inst || inst.skillUsedThisTurn || inst.skillsNegatedUntilTurnEnd) return false;
      if (state.turnPlayer !== playerId || state.sequence.active) return false;
      return (inst.counters ?? 0) < 3;
    },
    enumerateTargets() {
      return [{}];
    },
    resolve(state, entry) {
      const inst = state.cards[entry.sourceInstanceId];
      if (!inst) return state;
      const nextCount = Math.min(3, (inst.counters ?? 0) + 1);
      return recomputeAuras({
        ...state,
        cards: {
          ...state.cards,
          [entry.sourceInstanceId]: { ...inst, counters: nextCount }
        }
      });
    }
  },
  {
    code: 'KEFLAT0005', // Grid Recon: If fewer cards in hand than Challenger, draw 1 card
    canActivate(state, playerId, cardInstanceId) {
      const inst = state.cards[cardInstanceId];
      if (!inst || inst.skillUsedThisTurn || inst.skillsNegatedUntilTurnEnd) return false;
      if (state.turnPlayer !== playerId || state.sequence.active) return false;
      const p = state.players[playerId];
      const opp = state.players[opponentOf(playerId)];
      return p.hand.length < opp.hand.length && p.deck.length >= 1;
    },
    enumerateTargets() {
      return [{}];
    },
    resolve(state, entry) {
      return drawCardsWithDeckOutCheck(state, entry.activatingPlayerId, 1);
    }
  },
  {
    code: 'KEFLAT0007', // Signal Jammer: Target Challenger Alpha cannot attack during Challenger's next turn
    canActivate(state, playerId, cardInstanceId, targets) {
      const inst = state.cards[cardInstanceId];
      if (!inst || inst.skillUsedThisTurn || inst.skillsNegatedUntilTurnEnd) return false;
      if (state.turnPlayer !== playerId || state.sequence.active) return false;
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
      const pid = entry.activatingPlayerId;
      const targetId = entry.targets.targetCardInstanceId ?? getAlphaHeroesOf(state, opponentOf(pid))[0];
      if (!targetId || !state.cards[targetId]) return state;
      return {
        ...state,
        cards: {
          ...state.cards,
          [targetId]: { ...state.cards[targetId]!, cannotAttackNextTurn: true }
        }
      };
    }
  },
  {
    code: 'KEFLAT0010', // Kefla's Strategist: Target own Alpha gains +2F per card in hand until end of turn
    canActivate(state, playerId, cardInstanceId, targets) {
      const inst = state.cards[cardInstanceId];
      if (!inst || inst.skillUsedThisTurn || inst.skillsNegatedUntilTurnEnd) return false;
      if (state.turnPlayer !== playerId || state.sequence.active) return false;
      if (state.players[playerId].hand.length === 0) return false;
      const ownAlphas = getAlphaHeroesOf(state, playerId);
      if (ownAlphas.length === 0) return false;
      if (targets?.targetCardInstanceId && !ownAlphas.includes(targets.targetCardInstanceId)) return false;
      return true;
    },
    enumerateTargets(state, playerId) {
      return getAlphaHeroesOf(state, playerId).map((id) => ({ targetCardInstanceId: id }));
    },
    resolve(state, entry) {
      const pid = entry.activatingPlayerId;
      const targetId = entry.targets.targetCardInstanceId ?? getAlphaHeroesOf(state, pid)[0];
      if (!targetId || !findHeroLocation(state, targetId)?.isAlpha) return state;
      const bonus = state.players[pid].hand.length * 2;
      if (bonus <= 0) return state;
      return addTemporaryForceModifier(state, targetId, entry.id, entry.sourceInstanceId, 'ADD', bonus);
    }
  },
  {
    code: 'KEFLAT0013', // Herald of Precision: Send 1 Permanent Power-up in Power Area to owner's Ark; draw 1
    canActivate(state, playerId, cardInstanceId, targets) {
      const inst = state.cards[cardInstanceId];
      if (!inst || inst.skillUsedThisTurn || inst.skillsNegatedUntilTurnEnd) return false;
      if (state.turnPlayer !== playerId || state.sequence.active) return false;
      const permTops = state.powerArea
        .map((s) => s.stack[s.stack.length - 1])
        .filter((id): id is string => {
          if (!id || !state.cards[id]) return false;
          return getCardDefinition(state.cards[id]!.definitionCode).isPermanent;
        });
      if (permTops.length === 0) return false;
      if (targets?.targetCardInstanceId && !permTops.includes(targets.targetCardInstanceId)) return false;
      return true;
    },
    enumerateTargets(state) {
      return state.powerArea
        .map((s) => s.stack[s.stack.length - 1])
        .filter((id): id is string => Boolean(id && getCardDefinition(state.cards[id]!.definitionCode).isPermanent))
        .map((id) => ({ targetCardInstanceId: id }));
    },
    resolve(state, entry) {
      const pid = entry.activatingPlayerId;
      const permTops = state.powerArea
        .map((s) => s.stack[s.stack.length - 1])
        .filter((id): id is string => Boolean(id && getCardDefinition(state.cards[id]!.definitionCode).isPermanent));
      const targetId = entry.targets.targetCardInstanceId ?? permTops[0];
      if (!targetId || !permTops.includes(targetId)) return state;
      let next = applyManicaArkTriggers(state.powerArea, sendToOwnerArk(state, targetId));
      if (next.players[pid].deck.length >= 1) {
        next = drawCardsWithDeckOutCheck(next, pid, 1);
      }
      return next;
    }
  }
];
