import { getCardDefinition } from '../data/catalog.js';
import { pushTop, removeById, shuffleSeeded } from '../core/collections.js';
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
      return next;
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
      return {
        ...next,
        rngState,
        players: {
          ...next.players,
          [pid]: { ...next.players[pid], deck: shuffled }
        }
      };
    }
  },
  {
    code: 'GLHEIT0001', // Gladiator Lionheart: Arena: Align your blue die by ±4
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
    code: 'GLHEIT0024', // Gladiator Magnus Ippolito: Hand: Once/turn reveal: shuffle 2 Gladiators, draw 3
    canActivate(state, playerId, cardInstanceId) {
      if (state.cards[cardInstanceId]!.skillUsedThisTurn) return false;
      const glads = state.players[playerId].hand.filter((id) => {
        if (id === cardInstanceId) return false;
        return getCardDefinition(state.cards[id]!.definitionCode).name.includes('Gladiator');
      });
      return glads.length >= 2;
    },
    enumerateTargets(state, playerId, cardInstanceId) {
      const glads = state.players[playerId].hand.filter((id) => {
        if (id === cardInstanceId) return false;
        return getCardDefinition(state.cards[id]!.definitionCode).name.includes('Gladiator');
      });
      if (glads.length < 2) return [];
      return [{ selectedInstanceIds: [glads[0]!, glads[1]!] }];
    },
    resolve(state, entry) {
      const pid = entry.activatingPlayerId;
      const p = state.players[pid];
      const toShuffle = (entry.targets.selectedInstanceIds ?? []).filter((id) => p.hand.includes(id));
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
      return {
        ...next,
        players: {
          ...next.players,
          [pid]: { ...next.players[pid], cannotAttackRestOfTurn: true }
        }
      };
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
      return drawCardsWithDeckOutCheck(next, opp, 1);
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
  }
];
