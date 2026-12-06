import { getCardDefinition } from '../data/catalog.js';
import { drawTop, pushTop, removeById, shuffleSeeded } from '../core/collections.js';
import {
  canInvokeIntoColumn,
  findHeroLocation,
  getAlphaHeroesOf,
  opponentOf,
  placeHeroIntoColumn
} from '../core/columns.js';
import { alignDie } from '../core/dice.js';
import { sendToOwnerArk } from '../core/ownership.js';
import { drawCardsWithDeckOutCheck } from '../core/phases.js';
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
  sourceZone: 'ARK' | 'DECK' = 'ARK'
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
  sourceZone: 'ARK' | 'DECK' = 'ARK'
): ColumnIndex | null {
  return getLegalColumnsForHero(state, playerId, heroId, subjectToDice, sourceZone)[0] ?? null;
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
  }
];
