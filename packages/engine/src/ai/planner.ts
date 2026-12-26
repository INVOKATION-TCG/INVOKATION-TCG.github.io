import { getEffectiveForce, isDiscontinuous, opponentOf } from '../core/columns.js';
import { getCardDefinition } from '../data/catalog.js';
import { applyMove, getLegalMoves } from '../engine.js';
import type {
  CardInstance,
  InvocationColumn,
  LegalMoveDescriptor,
  MapPathId,
  MatchState,
  Move,
  PlayerId,
  PlayerView
} from '../types.js';
import { evaluateKeepPriority, getLegalMovesForView } from './heuristic.js';

const LEVEL_WEIGHTS = [0, 30, 85, 180, 340, 620, 1080, 1950, 50000] as const;
const BEAM_WIDTH = 3;
const ROOT_CANDIDATE_CAP = 8;

const SELF_HARM_REMOVAL_CODES = new Set([
  'GLHEIT0020',
  'GLHEIT0029',
  'GLHEIT0030',
  'GLHEIT0003',
  'KEFLAT0015',
  'KEFLAT0020',
  'DEMICR0015',
  'DEMICR0016',
  'TAKENE0014',
  'TAKENE0015'
]);

const SELF_DISCARD_HAND_HERO_CODES = new Set([
  'GLHEIT0026', // Ursarius (Lv7)
  'GLHEIT0023', // Herald of Destiny (Lv8)
  'TAKENE0011', // Tempest Sensei (Lv7)
  'DEMICR0009', // Astronomer of Dendera (Lv5)
  'DEMICR0010', // Sheut (Lv6)
  'DEMICR0011', // Anubis (Lv7)
  'AMFOIT0032' // Dancing Amazonica (Lv5)
]);

const BATTLE_ONLY_FORCE_HAND_SKILLS = new Set([
  'GLHEIT0026', // Ursarius
  'DEMICR0011', // Anubis
  'TAKENE0011' // Tempest Sensei
]);

const PURE_OVERDRAW_CODES = new Set([
  'MAWIEN0028', // Merchant of Ostia
  'MAWIEN0029', // Merchant of Manching
  'AMFOIT0018', // Merchant of Alexandria
  'KEFLAT0017', // Corporate Broker
  'TAKENE0005', // Wind Scout
  'KEFLAT0005', // Grid Recon
  'GLHEIT0024' // Magnus Ippolito Hand draw-3
]);

function hashStr(input: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h >>> 0;
}

function makeDummyInstance(instanceId: string, ownerId: PlayerId): CardInstance {
  return {
    instanceId,
    definitionCode: 'GLHEIT0008',
    ownerId,
    commanderId: ownerId,
    attackedCountThisTurn: 0,
    wasAlphaAtBattleStart: false,
    cannotAttackThisTurn: false,
    cannotFallInBattleRemaining: 0,
    skillUsedThisTurn: false,
    skillsNegatedUntilTurnEnd: false,
    forceModifiers: [],
    attachedPowerUpIds: []
  };
}

function cloneColumns(
  cols: readonly InvocationColumn[]
): [InvocationColumn, InvocationColumn, InvocationColumn] {
  return [
    { cards: cols[0]!.cards.slice(), lockedForInvocationsThisTurn: cols[0]!.lockedForInvocationsThisTurn },
    { cards: cols[1]!.cards.slice(), lockedForInvocationsThisTurn: cols[1]!.lockedForInvocationsThisTurn },
    { cards: cols[2]!.cards.slice(), lockedForInvocationsThisTurn: cols[2]!.lockedForInvocationsThisTurn }
  ];
}

function cloneCardInstance(inst: CardInstance): CardInstance {
  return {
    ...inst,
    forceModifiers: inst.forceModifiers.map((m) => ({ ...m })),
    attachedPowerUpIds: inst.attachedPowerUpIds.slice(),
    returnToOwnerColumnAtEndOfTurn: inst.returnToOwnerColumnAtEndOfTurn
      ? { ...inst.returnToOwnerColumnAtEndOfTurn }
      : undefined
  };
}

function defaultNextTurnFlags(): MatchState['nextTurnFlags'] {
  return {
    activeModifiersUntilEndOfTurn: [],
    combatDrawOnFallByPlayer: { p1: false, p2: false },
    drawPerOpponentInvokeByPlayer: { p1: 0, p2: 0 },
    onlyOneAttackerIfMultiAttackUsedByPlayer: { p1: false, p2: false },
    adarmaSearchOnPowerUpByPlayer: { p1: false, p2: false },
    magesWordUsedThisTurnByPlayer: { p1: false, p2: false },
    opponentInvokedCountByPlayer: { p1: 0, p2: 0 },
    energyInMotionActiveByPlayer: { p1: false, p2: false },
    amazonicaDefeatedHeroThisTurnByPlayer: { p1: false, p2: false }
  };
}

function cloneNextTurnFlags(flags?: MatchState['nextTurnFlags']): MatchState['nextTurnFlags'] {
  if (!flags) return defaultNextTurnFlags();
  return {
    activeModifiersUntilEndOfTurn: flags.activeModifiersUntilEndOfTurn.slice(),
    combatDrawOnFallByPlayer: { ...flags.combatDrawOnFallByPlayer },
    drawPerOpponentInvokeByPlayer: { ...flags.drawPerOpponentInvokeByPlayer },
    onlyOneAttackerIfMultiAttackUsedByPlayer: { ...flags.onlyOneAttackerIfMultiAttackUsedByPlayer },
    adarmaSearchOnPowerUpByPlayer: { ...flags.adarmaSearchOnPowerUpByPlayer },
    magesWordUsedThisTurnByPlayer: { ...flags.magesWordUsedThisTurnByPlayer },
    opponentInvokedCountByPlayer: { ...flags.opponentInvokedCountByPlayer },
    energyInMotionActiveByPlayer: { ...flags.energyInMotionActiveByPlayer },
    amazonicaDefeatedHeroThisTurnByPlayer: { ...flags.amazonicaDefeatedHeroThisTurnByPlayer }
  };
}

/**
 * Reconstructs a sanitized MatchState strictly from PlayerView.
 * Own deck order is deterministically hashed from searchableDeckCards (NEVER reads true draw order).
 * Opponent hand/deck are populated with anonymous placeholder instances matching exact counts.
 */
export function determinizeView(view: PlayerView): MatchState {
  const pid = view.viewerId;
  const oppId = opponentOf(pid);
  const cards: Record<string, CardInstance> = {};

  for (const [id, inst] of Object.entries(view.visibleCards)) {
    cards[id] = cloneCardInstance(inst);
  }
  for (const [id, inst] of Object.entries(view.searchableDeckCards)) {
    if (!cards[id]) {
      cards[id] = cloneCardInstance(inst);
    }
  }

  // Strictly hash-order own deck keys so true upcoming draw order is never inspected
  const selfDeckIds = Object.keys(view.searchableDeckCards).sort(
    (a, b) => hashStr(`${view.turnNumber}:${a}`) - hashStr(`${view.turnNumber}:${b}`)
  );

  const oppHandIds: string[] = [];
  for (let i = 0; i < view.opponent.handCount; i++) {
    const id = `__opp_h_${i}`;
    oppHandIds.push(id);
    cards[id] = makeDummyInstance(id, oppId);
  }

  const oppDeckIds: string[] = [];
  for (let i = 0; i < view.opponent.deckCount; i++) {
    const id = `__opp_d_${i}`;
    oppDeckIds.push(id);
    cards[id] = makeDummyInstance(id, oppId);
  }

  const selfState = {
    id: pid,
    deck: selfDeckIds,
    hand: view.self.hand.slice(),
    ark: view.self.ark.slice(),
    columns: cloneColumns(view.self.columns),
    mapUsedPaths: { ...view.self.mapUsedPaths },
    mapPathsUsedThisTurn: view.self.mapPathsUsedThisTurn,
    hasInvokedThisTurn: view.self.hasInvokedThisTurn,
    hasAttackedThisTurn: view.self.hasAttackedThisTurn,
    cannotInvokeRestOfTurn: view.self.cannotInvokeRestOfTurn,
    cannotAttackRestOfTurn: view.self.cannotAttackRestOfTurn
  };

  const oppState = {
    id: oppId,
    deck: oppDeckIds,
    hand: oppHandIds,
    ark: view.opponent.ark.slice(),
    columns: cloneColumns(view.opponent.columns),
    mapUsedPaths: { ...view.opponent.mapUsedPaths },
    mapPathsUsedThisTurn: view.opponent.mapPathsUsedThisTurn,
    hasInvokedThisTurn: view.opponent.hasInvokedThisTurn,
    hasAttackedThisTurn: view.opponent.hasAttackedThisTurn,
    cannotInvokeRestOfTurn: view.opponent.cannotInvokeRestOfTurn,
    cannotAttackRestOfTurn: view.opponent.cannotAttackRestOfTurn
  };

  const players: Record<PlayerId, typeof selfState> =
    pid === 'p1'
      ? { p1: selfState, p2: oppState }
      : { p1: oppState, p2: selfState };

  const rngSeed =
    ((view.turnNumber * 2654435761) ^
      (view.self.hand.length * 40503) ^
      (selfDeckIds.length * 12289) ^
      0x9e3779b9) >>>
    0;

  return {
    seed: rngSeed || 1,
    rngState: rngSeed || 1,
    turnNumber: view.turnNumber,
    turnPlayer: view.turnPlayer,
    openingRoll: view.openingRoll ?? null,
    phase: view.phase,
    bluffMode: { ...view.bluffMode },
    players,
    cards,
    powerArea: [
      { stack: view.powerArea[0].stack.slice() },
      { stack: view.powerArea[1].stack.slice() }
    ],
    dice: {
      ...view.dice,
      pendingRerollGrants: view.dice.pendingRerollGrants
        ? { ...view.dice.pendingRerollGrants }
        : null
    },
    sequence: {
      active: view.sequence.active,
      unrespondable: view.sequence.unrespondable,
      entries: view.sequence.entries.map((e) => ({ ...e, targets: { ...e.targets } })),
      passedBy: view.sequence.passedBy.slice()
    },
    priority: {
      ...view.priority,
      pendingAttack: view.priority.pendingAttack ? { ...view.priority.pendingAttack } : null,
      pendingFallIds: view.priority.pendingFallIds.slice()
    },
    pendingPrompts: view.pendingPrompt ? [{ ...view.pendingPrompt }] : [],
    returnPriorityAfterPrompts: null,
    winner: view.winner,
    winReason: view.winReason,
    log: [],
    nextIdSeq: 90000,
    fallenInBattleHistory: view.fallenInBattleHistory
      ? view.fallenInBattleHistory.map((e) => ({ ...e }))
      : [],
    nextTurnFlags: cloneNextTurnFlags(view.nextTurnFlags)
  };
}

function getColumnTopLevelState(state: MatchState, col: InvocationColumn): number {
  if (col.cards.length === 0) return 0;
  const topId = col.cards[col.cards.length - 1]!;
  const inst = state.cards[topId];
  if (!inst) return 0;
  return getCardDefinition(inst.definitionCode).level ?? 0;
}

function hasActivePermanentState(state: MatchState, pid: PlayerId): boolean {
  for (const slot of state.powerArea) {
    const topId = slot.stack[slot.stack.length - 1];
    if (!topId) continue;
    const inst = state.cards[topId];
    if (inst && inst.commanderId === pid && getCardDefinition(inst.definitionCode).isPermanent) {
      return true;
    }
  }
  return false;
}

function isOpponentAttackBlockedByHarnessingChance(state: MatchState, oppId: PlayerId): boolean {
  const selfId = opponentOf(oppId);
  const hasHC = state.powerArea.some((slot) => {
    const topId = slot.stack[slot.stack.length - 1];
    if (!topId) return false;
    const inst = state.cards[topId];
    return inst?.commanderId === selfId && inst.definitionCode === 'MAWIEN0020';
  });
  if (!hasHC) return false;
  const selfAlphas = state.players[selfId].columns
    .map((c) => c.cards[c.cards.length - 1])
    .filter((id): id is string => Boolean(id));
  if (selfAlphas.length === 0) return false;
  return selfAlphas.every((id) => !getCardDefinition(state.cards[id]!.definitionCode).hasSkill);
}

function pickBestDeclaredCode(state: MatchState, pid: PlayerId, sourceCode: string): string {
  const oppId = opponentOf(pid);
  const counts = new Map<string, number>();
  if (sourceCode === 'DEMICR0005') {
    for (const id of state.players[pid].deck) {
      const code = state.cards[id]?.definitionCode;
      if (!code) continue;
      counts.set(code, (counts.get(code) ?? 0) + 1);
    }
  } else {
    for (const id of state.players[oppId].ark) {
      const code = state.cards[id]?.definitionCode;
      if (!code) continue;
      counts.set(code, (counts.get(code) ?? 0) + 1);
    }
    for (const col of state.players[oppId].columns) {
      for (const id of col.cards) {
        const code = state.cards[id]?.definitionCode;
        if (!code) continue;
        counts.set(code, (counts.get(code) ?? 0) + 1);
      }
    }
  }
  let bestCode = '';
  let bestCount = -1;
  for (const [code, count] of counts.entries()) {
    if (count > bestCount) {
      bestCount = count;
      bestCode = code;
    }
  }
  return bestCode;
}

function scoreMapTarget(state: MatchState, pid: PlayerId, pathId: MapPathId, targetId?: string): number {
  if (!targetId) return -1;
  const inst = state.cards[targetId];
  if (!inst) return -1;
  const def = getCardDefinition(inst.definitionCode);
  const p = state.players[pid];
  const colTops = p.columns.map((c) => getColumnTopLevelState(state, c));
  const leadTop = Math.max(0, ...colTops);
  const colNext = new Set(
    p.columns.filter((c) => !c.lockedForInvocationsThisTurn).map((c) => getColumnTopLevelState(state, c) + 1)
  );
  const redLimit = state.dice.redLimitCleared ? 1 : Math.max(1, state.dice.redValue);

  if (pathId === 'HERALD') {
    if (def.category !== 'HERO' || def.level === null) return 0;
    if (def.level === 8 && leadTop === 7) return 10000;
    if (def.level === 7 && leadTop === 6) return 5000;
    if (def.level === leadTop + 1 && def.level >= redLimit) return 2000 + def.level * 100;
    if (colNext.has(def.level) && def.level >= redLimit) return 1200 + def.level * 80;
    if (def.level === leadTop + 2) return 700 + def.level * 30;
    if (def.level === 1 && colTops.every((lv) => lv === 0)) return 900;
    return 100 + def.level * 10;
  }

  if (pathId === 'WARRIOR') {
    if (def.category !== 'HERO' || def.level === null) return 0;
    if (colNext.has(def.level) && def.level >= redLimit) return 2000 + def.level * 120;
    if (def.level === 1 && colTops.every((lv) => lv === 0)) return 1500;
    if (def.level === leadTop + 2) return 600 + def.level * 30;
    return 100 + (def.force ?? 0);
  }

  if (pathId === 'MERCHANT') {
    const code = def.code;
    if (!state.dice.redLimitCleared && state.dice.redValue >= 4) {
      if (code === 'MAWIEN0031' || code === 'MAWIEN0034' || code === 'DEMICR0019' || code === 'KEFLAT0019') return 2000;
      if (code === 'MAWIIT0036' || code === 'MAWIEN0032' || code === 'GLHEIT0014') return 1400;
    }
    if (leadTop >= 5 && (code === 'KEFLAT0018' || code === 'DEMICR0018' || code === 'MAWIIT0036' || code === 'TAKENE0019')) {
      return 1200;
    }
    if (colTops.every((lv) => lv === 0) && (code === 'MAWIEN0025' || code === 'GLHEIT0035')) {
      return 1500;
    }
    if (code === 'MAWIEN0030' || code === 'GLHEIT0020') return 550;
    if (code === 'MAWIEN0029' || code === 'KEFLAT0017' || code === 'TAKENE0017') return 450;
    return 200;
  }

  // MAGE (Ark -> Hand any card)
  if (def.category === 'HERO' && def.level !== null) {
    if (def.level === 8 && leadTop === 7) return 10000;
    if (def.level === 7 && leadTop === 6) return 5000;
    if (def.level === leadTop + 1) return 2000 + def.level * 100;
    if (colNext.has(def.level)) return 1000 + def.level * 60;
    return 150 + def.level * 15;
  }
  if (def.code === 'MAWIEN0031' || def.code === 'MAWIEN0030' || def.code === 'GLHEIT0020') return 700;
  if (def.code === 'KEFLAT0018' || def.code === 'MAWIIT0036' || def.code === 'DEMICR0018') return 600;
  return 250;
}

function isSoleRequiredLiveRung(state: MatchState, pid: PlayerId, cardId: string): boolean {
  const inst = state.cards[cardId];
  if (!inst) return false;
  const def = getCardDefinition(inst.definitionCode);
  if (def.category !== 'HERO' || def.level === null || def.level < 5) return false;
  const p = state.players[pid];
  const leadTop = Math.max(0, ...p.columns.map((c) => getColumnTopLevelState(state, c)));
  if (leadTop >= def.level) return false; // Already surpassed this level on lead column
  let liveCopies = 0;
  for (const id of p.hand) {
    const d = getCardDefinition(state.cards[id]!.definitionCode);
    if (d.category === 'HERO' && d.level === def.level) liveCopies++;
  }
  for (const id of p.deck) {
    const d = getCardDefinition(state.cards[id]!.definitionCode);
    if (d.category === 'HERO' && d.level === def.level) liveCopies++;
  }
  return liveCopies <= 1;
}

function getKeepScoreFromState(state: MatchState, pid: PlayerId, cardId: string): number {
  const inst = state.cards[cardId];
  if (!inst) return 0;
  const def = getCardDefinition(inst.definitionCode);
  if (def.code === 'MAWIEN0027') return -1000;
  const p = state.players[pid];
  const emptyCols = p.columns.every((c) => c.cards.length === 0);
  const colTops = p.columns.map((c) => getColumnTopLevelState(state, c));
  const leadTop = Math.max(0, ...colTops);
  const dupCount = p.hand.filter(
    (id) => id !== cardId && state.cards[id]?.definitionCode === def.code
  ).length;
  let score = 100 - dupCount * 60;
  if (def.category === 'HERO' && def.level !== null) {
    if (isSoleRequiredLiveRung(state, pid, cardId)) {
      score += 900; // Never sacrifice the last live copy of a required Lv5-Lv8 rung as a discard cost!
    } else if (def.level === 1) {
      score += emptyCols ? 500 : 90;
    } else if (colTops.includes(def.level - 1)) {
      score += 500;
    } else if (leadTop >= 1 && def.level === leadTop + 2) {
      score += 350;
    } else if (def.level >= 5 && !emptyCols) {
      score += 240;
    } else {
      score += 40 - def.level * 8;
    }
  } else if (def.category === 'ALIGNER') {
    score += 280;
  } else {
    score += 140;
  }
  return score;
}

function scoreDeckSearchTarget(state: MatchState, pid: PlayerId, targetId: string): number {
  const inst = state.cards[targetId];
  if (!inst) return -1;
  const def = getCardDefinition(inst.definitionCode);
  const p = state.players[pid];
  const colTops = p.columns.map((c) => getColumnTopLevelState(state, c));
  const leadTop = Math.max(0, ...colTops);
  const colNext = new Set(colTops.map((lv) => lv + 1));
  if (def.category === 'HERO' && def.level !== null) {
    if (def.level === 8 && leadTop === 7) return 5000;
    if (def.level === leadTop + 1) return 2000 + def.level * 50;
    if (colNext.has(def.level)) return 1400 + def.level * 30;
    if (def.level === leadTop + 2) return 900;
    if (def.level === 1 && colTops.every((lv) => lv === 0)) return 1200;
    return 200 + (def.force ?? 0);
  }
  if (def.code === 'MAWIEN0031' || def.code === 'KEFLAT0018' || def.code === 'DEMICR0018') return 800;
  return 300;
}

export function generatePrunedCandidates(state: MatchState, rootView: PlayerView): LegalMoveDescriptor[] {
  const pid = rootView.viewerId;
  const oppId = opponentOf(pid);
  const raw = getLegalMoves(state, pid);
  const activePerm = hasActivePermanentState(state, pid);
  const pSelf = state.players[pid];
  const selfDeckLen = pSelf.deck.length;
  const selfHandLen = pSelf.hand.length;
  const isOwnTurn = state.turnPlayer === pid;
  const selfLeadTop = Math.max(0, ...pSelf.columns.map((c) => getColumnTopLevelState(state, c)));
  const oppLeadTop = Math.max(
    0,
    ...state.players[oppId].columns.map((c) => getColumnTopLevelState(state, c))
  );
  const selfEmptyCols = pSelf.columns.every((c) => c.cards.length === 0);
  const hasPlayableInvokeNow = raw.some((d) => d.move.type === 'INVOKE_HERO');
  const arkRescuesLeft = (!pSelf.mapUsedPaths.HERALD ? 1 : 0) + (!pSelf.mapUsedPaths.MAGE ? 1 : 0);

  // Check if deck relies on any scarce (<=1 live copy) required Lv5..8 rung
  const liveCountByLv = new Map<number, number>();
  for (const id of [...pSelf.hand, ...pSelf.deck]) {
    const d = getCardDefinition(state.cards[id]!.definitionCode);
    if (d.category === 'HERO' && d.level !== null) {
      liveCountByLv.set(d.level, (liveCountByLv.get(d.level) ?? 0) + 1);
    }
  }
  let hasScarceUpperRung = false;
  for (let lv = Math.max(5, selfLeadTop + 1); lv <= 8; lv++) {
    if ((liveCountByLv.get(lv) ?? 0) <= 1) {
      hasScarceUpperRung = true;
      break;
    }
  }

  // Deduplication buckets
  const bestByCostKey = new Map<string, { desc: LegalMoveDescriptor; costScore: number }>();
  const bestDeclaredBySource = new Map<string, { desc: LegalMoveDescriptor; preferred: boolean }>();
  const bestMapByPath = new Map<MapPathId, { desc: LegalMoveDescriptor; score: number }>();
  const deckSearchBySource = new Map<string, Array<{ desc: LegalMoveDescriptor; score: number }>>();
  const passthrough: LegalMoveDescriptor[] = [];

  for (const desc of raw) {
    const m = desc.move;

    if (m.type === 'SET_BLUFF_MODE' || m.type === 'SURRENDER') continue;

    if (m.type === 'DECLARE_ATTACK') {
      const target = state.cards[m.targetInstanceId];
      if (!target || target.commanderId === pid) continue;
      if (
        !target.skillsNegatedUntilTurnEnd &&
        getCardDefinition(target.definitionCode).code === 'GLHEIT0011'
      ) {
        continue;
      }
      passthrough.push(desc);
      continue;
    }

    if (m.type === 'ACTIVATE_MAP_PATH') {
      // Map Ark-Recovery Reserve Doctrine: preserve HERALD / MAGE for Lv5-Lv8 rungs!
      if ((m.pathId === 'HERALD' || m.pathId === 'MAGE') && m.targetInstanceId) {
        const tDef = getCardDefinition(state.cards[m.targetInstanceId]!.definitionCode);
        const isHighHero = tDef.category === 'HERO' && tDef.level !== null && tDef.level >= 5;
        const emergency =
          oppLeadTop >= 7 ||
          (selfEmptyCols &&
            !hasPlayableInvokeNow &&
            pSelf.mapUsedPaths.WARRIOR &&
            !pSelf.hand.some((hid) => getCardDefinition(state.cards[hid]!.definitionCode).level === 1));
        if (!isHighHero && !emergency) {
          // Never spend the LAST Ark-recovery path on Lv1-4 / spells when upper rungs are scarce
          if (arkRescuesLeft <= 1 && hasScarceUpperRung) continue;
          // Even with 2 rescues left, don't burn Ark-recovery on Lv1-3 while we already have plays or WARRIOR
          if (hasPlayableInvokeNow || !pSelf.mapUsedPaths.WARRIOR) continue;
        }
      }
      const score = scoreMapTarget(state, pid, m.pathId, m.targetInstanceId);
      const prev = bestMapByPath.get(m.pathId);
      if (!prev || score > prev.score) {
        bestMapByPath.set(m.pathId, { desc, score });
      }
      continue;
    }

    if (m.type === 'ACTIVATE_POWER_AREA_CARD' || m.type === 'ACTIVATE_HERO_SKILL') {
      const inst = state.cards[m.cardInstanceId];
      if (!inst) continue;
      const def = getCardDefinition(inst.definitionCode);
      const code = def.code;
      const targets = m.targets ?? {};

      // Protect sole required Lv5-Lv8 rungs from self-discarding Hand Skills
      if (
        m.type === 'ACTIVATE_HERO_SKILL' &&
        SELF_DISCARD_HAND_HERO_CODES.has(code) &&
        pSelf.hand.includes(m.cardInstanceId) &&
        isSoleRequiredLiveRung(state, pid, m.cardInstanceId)
      ) {
        continue;
      }

      // Battle-only Force buffs (Ursarius, Anubis, Tempest Sensei) should only fire in BATTLE phase
      if (
        m.type === 'ACTIVATE_HERO_SKILL' &&
        BATTLE_ONLY_FORCE_HAND_SKILLS.has(code) &&
        state.phase !== 'BATTLE'
      ) {
        continue;
      }

      // Anti-overdraw brake when hand is already >= 9 cards or deck <= 10
      if (PURE_OVERDRAW_CODES.has(code) && (selfHandLen >= 9 || selfDeckLen <= 10)) {
        continue;
      }

      // Do not sacrifice a sole required Lv5-Lv8 rung for Amazonica Order / Adarma / discard costs if avoidable
      if (
        (code === 'AMFOIT0008' || code === 'GLHEIT0028') &&
        targets.discardInstanceIds?.some((did) => isSoleRequiredLiveRung(state, pid, did))
      ) {
        continue;
      }
      if (
        code === 'AMFOIT0008' &&
        targets.targetCardInstanceId &&
        pSelf.hand.includes(targets.targetCardInstanceId) &&
        isSoleRequiredLiveRung(state, pid, targets.targetCardInstanceId)
      ) {
        continue;
      }

      // Never overwrite own active Permanent with another Permanent
      if (m.type === 'ACTIVATE_POWER_AREA_CARD' && def.isPermanent && state.players[pid].hand.includes(m.cardInstanceId) && activePerm) {
        continue;
      }

      // Never aim removal/debuff effects at own commanded Arena Heroes
      if (
        SELF_HARM_REMOVAL_CODES.has(code) &&
        targets.targetCardInstanceId &&
        state.cards[targets.targetCardInstanceId]?.commanderId === pid
      ) {
        continue;
      }

      // Deck-out guards for heavy self-mill / draw cards
      if ((code === 'DEMICR0017' || code === 'DEMICR0023') && selfDeckLen < 16) continue;
      if ((code === 'MAWIEN0029' || code === 'KEFLAT0017' || code === 'AMFOIT0018') && selfDeckLen < 7) continue;

      // Bad die directionality guards
      if (def.category === 'ALIGNER' || targets.dieTarget) {
        if (isOwnTurn) {
          if (code === 'GLHEIT0018' && state.dice.redValue <= 3) continue;
          if (!state.dice.redLimitCleared) {
            if (targets.dieTarget === 'RED' && targets.dieDelta !== undefined && targets.dieDelta > 0) continue;
            if (
              targets.dieTarget === 'RED' &&
              targets.setValue !== undefined &&
              targets.setValue > state.dice.redValue
            ) {
              continue;
            }
          }
          if (targets.dieTarget === 'BLUE' && targets.dieDelta !== undefined && targets.dieDelta < 0) continue;
        } else {
          // On opponent's turn, only disrupt opponent dice (raise Red or lower Blue)
          if (targets.dieTarget === 'RED' && targets.dieDelta !== undefined && targets.dieDelta < 0) continue;
          if (targets.dieTarget === 'BLUE' && targets.dieDelta !== undefined && targets.dieDelta > 0) continue;
        }
      }

      // Collapse declaredCardCode fanout (153 cards -> 1 best guess)
      if (targets.declaredCardCode) {
        const key = `${m.type}:${m.cardInstanceId}`;
        const bestCode = pickBestDeclaredCode(state, pid, code);
        const preferred = targets.declaredCardCode === bestCode;
        const prev = bestDeclaredBySource.get(key);
        if (!prev || (preferred && !prev.preferred)) {
          bestDeclaredBySource.set(key, { desc, preferred });
        }
        continue;
      }

      // Keep top 2 deck-search targets per source card
      if (
        targets.targetCardInstanceId &&
        state.players[pid].deck.includes(targets.targetCardInstanceId)
      ) {
        const key = `${m.type}:${m.cardInstanceId}`;
        const arr = deckSearchBySource.get(key) ?? [];
        arr.push({ desc, score: scoreDeckSearchTarget(state, pid, targets.targetCardInstanceId) });
        deckSearchBySource.set(key, arr);
        continue;
      }

      // Collapse hand-discard/shuffle cost variants & duplicate Power Area slots to cheapest hand cost
      const targetIsHandCost =
        targets.targetCardInstanceId !== undefined &&
        state.players[pid].hand.includes(targets.targetCardInstanceId) &&
        (code === 'DEMICR0022' || code === 'DEMICR0023' || code === 'TAKENE0022' || code === 'AMFOIT0008');
      let costScore = 0;
      if (targets.discardInstanceIds && targets.discardInstanceIds.length > 0) {
        costScore = targets.discardInstanceIds.reduce(
          (sum, id) => sum + getKeepScoreFromState(state, pid, id),
          0
        );
      } else if (targetIsHandCost && targets.targetCardInstanceId) {
        costScore = getKeepScoreFromState(state, pid, targets.targetCardInstanceId);
      }

      const costKey = [
        m.type,
        m.cardInstanceId,
        targets.dieTarget ?? '',
        targets.dieDelta ?? '',
        targets.setValue ?? '',
        targets.columnIndex ?? '',
        targetIsHandCost ? 'HCOST' : (targets.targetCardInstanceId ?? ''),
        targets.secondaryTargetCardInstanceId ?? ''
      ].join('|');

      const prev = bestByCostKey.get(costKey);
      if (!prev || costScore < prev.costScore) {
        bestByCostKey.set(costKey, { desc, costScore });
      }
      continue;
    }

    // For INVOKE_HERO, REPAIR_COLUMN, ADVANCE_PHASE, PASS_PRIORITY, etc.
    if (m.type === 'ACTIVATE_ARK_ALIGNER') {
      // Only recycle Paths of Destiny from Ark when needed in DICE phase (Red >= 4) and not discarding a sole Lv5-8 rung
      if (state.phase !== 'DICE' || state.dice.redValue < 4 || selfDeckLen <= 10) continue;
      if (isSoleRequiredLiveRung(state, pid, m.discardInstanceId)) continue;
      const costKey = `ARK_ALIGN:${m.cardInstanceId}`;
      const costScore = getKeepScoreFromState(state, pid, m.discardInstanceId);
      const prev = bestByCostKey.get(costKey);
      if (!prev || costScore < prev.costScore) {
        bestByCostKey.set(costKey, { desc, costScore });
      }
      continue;
    }

    // Keep unused oppId reference clean in lint
    void oppId;
    passthrough.push(desc);
  }

  const out: LegalMoveDescriptor[] = [...passthrough];
  for (const entry of bestByCostKey.values()) out.push(entry.desc);
  for (const entry of bestDeclaredBySource.values()) out.push(entry.desc);
  for (const entry of bestMapByPath.values()) out.push(entry.desc);
  for (const arr of deckSearchBySource.values()) {
    arr.sort((a, b) => b.score - a.score);
    for (const item of arr.slice(0, 2)) out.push(item.desc);
  }

  return out;
}

export function evaluateStateForAI(state: MatchState, pid: PlayerId): number {
  const oppId = opponentOf(pid);
  if (state.winner === pid) return 1_000_000 - state.turnNumber * 50;
  if (state.winner === oppId) return -1_000_000 + state.turnNumber * 50;
  if (state.winner === 'DRAW') return -50_000;

  const p = state.players[pid];
  const opp = state.players[oppId];

  const oppBlocked = isOpponentAttackBlockedByHarnessingChance(state, oppId);
  let oppMaxAlphaForce = 0;
  if (!oppBlocked) {
    for (const col of opp.columns) {
      if (col.cards.length === 0) continue;
      const topId = col.cards[col.cards.length - 1]!;
      const f = getEffectiveForce(state, topId);
      if (f > oppMaxAlphaForce) oppMaxAlphaForce = f;
    }
  }

  let score = 0;
  let leadTop = 0;
  const colTops: number[] = [];

  const sortedSelfCols = p.columns
    .map((col) => ({ col, topLv: getColumnTopLevelState(state, col) }))
    .sort((a, b) => b.topLv - a.topLv);
  leadTop = sortedSelfCols[0]?.topLv ?? 0;

  for (let idx = 0; idx < p.columns.length; idx++) {
    const col = p.columns[idx]!;
    const topLv = getColumnTopLevelState(state, col);
    colTops.push(topLv);
    const isLeadCol = topLv === leadTop && col === sortedSelfCols[0]?.col;
    // Focus scarce Lv5-Lv8 Heroes on 1 lead column instead of splitting high levels across 2 columns
    if (isLeadCol || topLv <= 4) {
      score += LEVEL_WEIGHTS[Math.min(8, topLv)]!;
    } else {
      score += LEVEL_WEIGHTS[4]! + (topLv - 4) * 35;
    }
    if (col.cards.length > 0 && isDiscontinuous(state, col)) {
      score -= 240;
    }
    if (topLv > 0) {
      const topId = col.cards[col.cards.length - 1]!;
      const topInst = state.cards[topId]!;
      const alphaForce = getEffectiveForce(state, topId);
      score += alphaForce * 2.0;

      const protectedFromFall =
        topInst.cannotFallInBattleRemaining > 0 ||
        topInst.attachedPowerUpIds.some(
          (aid) => state.cards[aid]?.definitionCode === 'GLHEIT0034'
        ) ||
        (!topInst.skillsNegatedUntilTurnEnd &&
          getCardDefinition(topInst.definitionCode).code === 'GLHEIT0010');

      // 1-turn opponent counter-attack consequence: avoid feeding exposed weak Alphas
      if (!protectedFromFall && oppMaxAlphaForce > alphaForce) {
        score -= 145 + topLv * 22;
      }
    }
  }

  for (const col of opp.columns) {
    const oppTopLv = getColumnTopLevelState(state, col);
    score -= LEVEL_WEIGHTS[Math.min(8, oppTopLv)]! * 1.18;
    if (col.cards.length > 0) {
      const topId = col.cards[col.cards.length - 1]!;
      score -= getEffectiveForce(state, topId) * 1.6;
      if (isDiscontinuous(state, col)) {
        score += 200;
      }
    }
  }

  // Remaining-deck & hand ladder continuity (100% legal: counts only, zero draw order peek)
  const handLevels = new Map<number, number>();
  const deckLevels = new Map<number, number>();
  const arkLevels = new Map<number, number>();
  for (const id of p.hand) {
    const d = getCardDefinition(state.cards[id]!.definitionCode);
    if (d.category === 'HERO' && d.level !== null) {
      handLevels.set(d.level, (handLevels.get(d.level) ?? 0) + 1);
    }
  }
  for (const id of p.deck) {
    const d = getCardDefinition(state.cards[id]!.definitionCode);
    if (d.category === 'HERO' && d.level !== null) {
      deckLevels.set(d.level, (deckLevels.get(d.level) ?? 0) + 1);
    }
  }
  for (const id of p.ark) {
    const d = getCardDefinition(state.cards[id]!.definitionCode);
    if (d.category === 'HERO' && d.level !== null) {
      arkLevels.set(d.level, (arkLevels.get(d.level) ?? 0) + 1);
    }
  }

  const isActiveInvokeWindow =
    state.turnPlayer === pid &&
    (state.phase === 'DICE' || state.phase === 'INVOCATION' || state.phase === 'RESPITE');
  const remainingBlue =
    state.dice.blueValue < 1 ? 0 : Math.max(0, state.dice.blueValue - state.dice.invocationsUsed);
  const effectiveRed = state.dice.redLimitCleared ? 1 : Math.max(1, state.dice.redValue);

  if (leadTop >= 1 && leadTop < 8) {
    if ((handLevels.get(leadTop + 1) ?? 0) > 0) {
      score += 155;
      if (isActiveInvokeWindow && remainingBlue >= 1 && leadTop + 1 >= effectiveRed) {
        score += 80;
      }
    }
    if (leadTop + 2 <= 8 && (handLevels.get(leadTop + 2) ?? 0) > 0) {
      score += 95;
    }

    const canRecoverFromArk = !p.mapUsedPaths.HERALD || !p.mapUsedPaths.MAGE;
    for (let lv = Math.max(6, leadTop + 1); lv <= 8; lv++) {
      const liveCopies = (handLevels.get(lv) ?? 0) + (deckLevels.get(lv) ?? 0);
      if (liveCopies > 0) {
        score += 75;
      } else if ((arkLevels.get(lv) ?? 0) > 0 && canRecoverFromArk) {
        score += 30;
      } else {
        score -= 220;
      }
    }
  } else if (leadTop === 0 && (handLevels.get(1) ?? 0) > 0) {
    score += 110;
  }

  // Dice potential: reward Blue-die boosts when holding sequential ladder rungs to burst invoke
  if (isActiveInvokeWindow && state.dice.rolledThisTurn && remainingBlue > 0) {
    let bestChain = 0;
    for (let cIdx = 0; cIdx < 3; cIdx++) {
      if (p.columns[cIdx]!.lockedForInvocationsThisTurn) continue;
      let nextLv = colTops[cIdx]! + 1;
      let chain = 0;
      while (nextLv <= 8 && (handLevels.get(nextLv) ?? 0) > 0) {
        if (chain === 0 && !state.dice.redLimitCleared && nextLv < effectiveRed) break;
        chain++;
        nextLv++;
      }
      if (chain > bestChain) bestChain = chain;
    }
    score += Math.min(bestChain, remainingBlue) * 130;
  }

  // Preserve unused Hero's Map paths — especially HERALD and MAGE Ark rescues!
  let mapReserveScore = 0;
  if (!p.mapUsedPaths.WARRIOR) mapReserveScore += 75;
  if (!p.mapUsedPaths.MERCHANT) mapReserveScore += 75;
  if (!p.mapUsedPaths.HERALD) mapReserveScore += 145;
  if (!p.mapUsedPaths.MAGE) mapReserveScore += 125;
  score += mapReserveScore;

  // Hand size & active Permanent
  score += Math.min(p.hand.length, 10) * 18;
  if (hasActivePermanentState(state, pid)) {
    score += 95;
  }

  // Smooth anti-DECK_OUT curve
  if (p.deck.length <= 12) {
    const d = 13 - p.deck.length;
    score -= d * d * 14;
  }
  if (opp.deck.length <= 8) {
    const d = 9 - opp.deck.length;
    score += d * d * 8;
  }

  return score;
}

function resolvePromptMoveSmartly(sim: MatchState, holder: PlayerId): Move | null {
  const prompt = sim.pendingPrompts[0];
  const promptLegal = getLegalMoves(sim, holder);
  if (promptLegal.length === 0) return null;
  if (!prompt) return promptLegal[0]!.move;

  if (prompt.kind === 'OPTIONAL_REROLL') {
    const isOwn = sim.turnPlayer === holder;
    const shouldReroll = isOwn
      ? sim.dice.blueValue <= 2 || sim.dice.redValue >= 5
      : sim.dice.blueValue >= 4 && sim.dice.redValue <= 3;
    const chosen = promptLegal.find((d) =>
      shouldReroll ? d.move.type === 'RESOLVE_PENDING_PROMPT' : d.move.type === 'PASS_PRIORITY'
    );
    return chosen ? chosen.move : promptLegal[0]!.move;
  }

  if (
    prompt.kind === 'OPTIONAL_DRAW' &&
    (sim.players[holder].deck.length <= 8 || sim.players[holder].hand.length >= 9)
  ) {
    const pass = promptLegal.find((d) => d.move.type === 'PASS_PRIORITY');
    if (pass) return pass.move;
  }

  if (
    prompt.kind === 'ADD_FROM_DECK' &&
    prompt.optional &&
    (sim.players[holder].deck.length <= 8 || sim.players[holder].hand.length >= 10)
  ) {
    const pass = promptLegal.find((d) => d.move.type === 'PASS_PRIORITY');
    if (pass) return pass.move;
  }

  const resolveMoves = promptLegal.filter((d) => d.move.type === 'RESOLVE_PENDING_PROMPT');
  if (resolveMoves.length === 0) return promptLegal[0]!.move;
  if (resolveMoves.length === 1) return resolveMoves[0]!.move;

  // Score up to 8 candidates with quick 1-step evaluation
  let bestMove = resolveMoves[0]!.move;
  let bestScore = -Infinity;
  const sample = resolveMoves.slice(0, 8);
  for (const cand of sample) {
    try {
      const after = applyMove(sim, holder, cand.move);
      const sc = evaluateStateForAI(after, holder);
      if (sc > bestScore) {
        bestScore = sc;
        bestMove = cand.move;
      }
    } catch {
      // ignore invalid simulated branch
    }
  }
  return bestMove;
}

export function simulateStepWithResolution(
  state: MatchState,
  pid: PlayerId,
  move: Move
): MatchState | null {
  let sim: MatchState;
  try {
    sim = applyMove(state, pid, move);
  } catch {
    return null;
  }

  let steps = 0;
  while (sim.winner === null && steps < 12) {
    steps++;
    if (sim.turnPlayer !== pid && state.turnPlayer === pid) break;
    if (sim.priority.kind === 'DISCARD_TO_LIMIT') break;

    if (sim.priority.kind === 'TRIGGER_WINDOW') {
      const holder = sim.priority.holder;
      const pMove = resolvePromptMoveSmartly(sim, holder);
      if (!pMove) break;
      try {
        sim = applyMove(sim, holder, pMove);
      } catch {
        break;
      }
      continue;
    }

    if (sim.sequence.active) {
      try {
        sim = applyMove(sim, sim.priority.holder, { type: 'PASS_PRIORITY' });
      } catch {
        break;
      }
      continue;
    }

    if (sim.priority.kind !== 'NONE') {
      if (sim.priority.holder !== pid) {
        try {
          sim = applyMove(sim, sim.priority.holder, { type: 'PASS_PRIORITY' });
        } catch {
          break;
        }
        continue;
      }
      break;
    }

    break;
  }

  return sim;
}

interface BeamNode {
  state: MatchState;
  firstMove: Move;
  score: number;
  done: boolean;
}

export function chooseAIMoveWithPlanner(view: PlayerView): Move {
  const pid = view.viewerId;

  if (view.phase === 'TURN_0') {
    const other: PlayerId = pid === 'p1' ? 'p2' : 'p1';
    return view.turnPlayer === pid
      ? { type: 'CHOOSE_FIRST_PLAYER', firstPlayer: pid }
      : { type: 'CHOOSE_FIRST_PLAYER', firstPlayer: other };
  }

  if (view.priority.kind === 'DISCARD_TO_LIMIT' && view.priority.holder === pid) {
    const excess = view.self.hand.length - 11;
    if (excess > 0) {
      const sortedDiscards = [...view.self.hand]
        .sort((a, b) => evaluateKeepPriority(view, a, false) - evaluateKeepPriority(view, b, false))
        .slice(0, excess);
      return { type: 'DISCARD_CARDS', cardInstanceIds: sortedDiscards };
    }
    return { type: 'PASS_PRIORITY' };
  }

  if (
    view.phase === 'DICE' &&
    !view.dice.rolledThisTurn &&
    view.priority.kind === 'NONE' &&
    view.turnPlayer === pid
  ) {
    return { type: 'ROLL_DICE' };
  }

  // Trigger window handled directly using sanitized state evaluation
  if (view.priority.kind === 'TRIGGER_WINDOW' && view.priority.holder === pid) {
    const det = determinizeView(view);
    const chosen = resolvePromptMoveSmartly(det, pid);
    if (chosen) return chosen;
    return getLegalMovesForView(view)[0]?.move ?? { type: 'PASS_PRIORITY' };
  }

  // Proactive Apprentice Mage (MAWIEN0001) on open priority when legal (free +1 Lv1 Celt & die alignment)
  if (
    view.turnPlayer === pid &&
    view.priority.kind === 'NONE' &&
    !view.sequence.active &&
    (view.phase === 'INVOCATION' || view.phase === 'RESPITE') &&
    view.self.hand.length <= 10
  ) {
    const apprenticeId = view.self.hand.find((id) => {
      const inst = view.visibleCards[id];
      return (
        inst &&
        inst.definitionCode === 'MAWIEN0001' &&
        !inst.skillUsedThisTurn &&
        !inst.skillsNegatedUntilTurnEnd
      );
    });
    if (apprenticeId) {
      const lv1Celt = Object.keys(view.searchableDeckCards)
        .sort()
        .find((did) => {
          const dd = getCardDefinition(view.searchableDeckCards[did]!.definitionCode);
          return dd.category === 'HERO' && dd.level === 1 && dd.civilization === 'CELT';
        });
      if (lv1Celt) {
        if (!view.dice.redLimitCleared && view.dice.redValue > 1) {
          return {
            type: 'ACTIVATE_HERO_SKILL',
            cardInstanceId: apprenticeId,
            targets: { targetCardInstanceId: lv1Celt, dieTarget: 'RED', dieDelta: -1 }
          };
        }
        if (view.dice.rolledThisTurn) {
          return {
            type: 'ACTIVATE_HERO_SKILL',
            cardInstanceId: apprenticeId,
            targets: { targetCardInstanceId: lv1Celt, dieTarget: 'BLUE', dieDelta: 1 }
          };
        }
      }
    }
  }

  // Fast-path: on opponent's reactive window (not in sequence), skip full determinization
  // when AI has no reactive hand cards, no active Permanent ignition, and no post-wipe Map recovery.
  if (
    view.turnPlayer !== pid &&
    !view.sequence.active &&
    view.priority.kind !== 'NONE' &&
    view.priority.kind !== 'TRIGGER_WINDOW'
  ) {
    const emptyCols = view.self.columns.every((c) => c.cards.length === 0);
    const canRecoverRespite =
      view.priority.kind === 'PHASE_TRANSITION' && view.phase === 'RESPITE' && emptyCols;
    const hasReactiveCard = view.self.hand.some((id) => {
      const inst = view.visibleCards[id];
      if (!inst) return false;
      const def = getCardDefinition(inst.definitionCode);
      if (!def.alphaImplemented) return false;
      if (def.category === 'POWER_UP' && !def.isPermanent) return true;
      if (def.category === 'ALIGNER' && view.phase === 'DICE') return true;
      return false;
    });
    if (!hasReactiveCard && !canRecoverRespite) {
      return { type: 'PASS_PRIORITY' };
    }
  }

  // Fast-path: in own DICE phase after rolling with no Aligners in hand, advance immediately
  if (
    view.turnPlayer === pid &&
    view.phase === 'DICE' &&
    view.dice.rolledThisTurn &&
    view.priority.kind === 'NONE' &&
    !view.sequence.active
  ) {
    const hasAlignerInHand = view.self.hand.some((id) => {
      const inst = view.visibleCards[id];
      return inst && getCardDefinition(inst.definitionCode).category === 'ALIGNER';
    });
    if (!hasAlignerInHand) {
      return { type: 'ADVANCE_PHASE' };
    }
  }

  // Fast-path: in own sequence response, if AI has no non-permanent Power-up in hand, pass immediately
  if (view.sequence.active) {
    const hasResponse = view.self.hand.some((id) => {
      const inst = view.visibleCards[id];
      if (!inst) return false;
      const def = getCardDefinition(inst.definitionCode);
      return def.alphaImplemented && def.category === 'POWER_UP' && !def.isPermanent;
    });
    if (!hasResponse) {
      return { type: 'PASS_PRIORITY' };
    }
  }

  // Fast-path: in own BATTLE phase with no ready attackers and no playable Battle cards, advance immediately
  if (
    view.turnPlayer === pid &&
    view.phase === 'BATTLE' &&
    view.priority.kind === 'NONE' &&
    !view.sequence.active
  ) {
    const hasAttacker = view.self.columns.some((col) => {
      if (col.cards.length === 0) return false;
      const top = view.visibleCards[col.cards[col.cards.length - 1]!];
      return top && (top.wasAlphaAtBattleStart || top.mustAttackThisTurn) && !top.cannotAttackThisTurn;
    });
    const hasBattleCard = view.self.hand.some((id) => {
      const inst = view.visibleCards[id];
      if (!inst) return false;
      const def = getCardDefinition(inst.definitionCode);
      return def.alphaImplemented && (def.category === 'POWER_UP' || def.category === 'ALIGNER');
    });
    if (!hasAttacker && !hasBattleCard) {
      return { type: 'ADVANCE_PHASE' };
    }
  }

  const detState = determinizeView(view);
  const candidates = generatePrunedCandidates(detState, view);
  if (candidates.length === 0) {
    return getLegalMovesForView(view)[0]?.move ?? { type: 'PASS_PRIORITY' };
  }
  if (candidates.length === 1) {
    return candidates[0]!.move;
  }

  // Reactive / Opponent-turn window: only spend a reaction or Map path if it beats PASS_PRIORITY by >= +60
  if (view.sequence.active || view.turnPlayer !== pid || view.priority.kind !== 'NONE') {
    const passDesc = candidates.find((d) => d.move.type === 'PASS_PRIORITY');
    const passSim = passDesc ? simulateStepWithResolution(detState, pid, passDesc.move) : null;
    const passScore = passSim ? evaluateStateForAI(passSim, pid) : evaluateStateForAI(detState, pid);

    let bestMove: Move = passDesc?.move ?? candidates[0]!.move;
    let bestScore = passScore;
    for (const cand of candidates) {
      if (cand.move.type === 'PASS_PRIORITY') continue;
      const sim = simulateStepWithResolution(detState, pid, cand.move);
      if (!sim) continue;
      if (sim.winner === pid) return cand.move;
      const sc = evaluateStateForAI(sim, pid);
      if (sc > bestScore + 60) {
        bestScore = sc;
        bestMove = cand.move;
      }
    }
    return bestMove;
  }

  // Main-turn multi-step Beam Search
  const scoredRoots: BeamNode[] = [];
  let advanceFallback: BeamNode | null = null;
  for (const cand of candidates) {
    const sim = simulateStepWithResolution(detState, pid, cand.move);
    if (!sim) continue;
    if (sim.winner === pid) return cand.move;
    const done =
      sim.winner !== null ||
      sim.turnPlayer !== pid ||
      sim.phase === 'END_OF_TURN' ||
      sim.priority.kind === 'DISCARD_TO_LIMIT' ||
      (cand.move.type === 'ADVANCE_PHASE' && detState.phase === 'RESPITE');
    const node: BeamNode = {
      state: sim,
      firstMove: cand.move,
      score: evaluateStateForAI(sim, pid),
      done
    };
    if (cand.move.type === 'ADVANCE_PHASE') {
      advanceFallback = node;
    }
    scoredRoots.push(node);
  }

  if (scoredRoots.length === 0) {
    return getLegalMovesForView(view)[0]?.move ?? { type: 'ADVANCE_PHASE' };
  }

  scoredRoots.sort((a, b) => b.score - a.score);
  const rootPool = scoredRoots.slice(0, ROOT_CANDIDATE_CAP);
  if (advanceFallback && !rootPool.some((n) => n.firstMove.type === 'ADVANCE_PHASE')) {
    rootPool.push(advanceFallback);
  }

  const leadTop = Math.max(
    0,
    ...detState.players[pid].columns.map((c) => getColumnTopLevelState(detState, c))
  );
  const maxDepth = leadTop >= 5 ? 3 : 2;

  let beam: BeamNode[] = rootPool.slice(0, BEAM_WIDTH);
  if (advanceFallback && !beam.some((n) => n.firstMove.type === 'ADVANCE_PHASE')) {
    beam.push(advanceFallback);
  }
  let bestOverall = beam[0]!;

  for (let depth = 1; depth < maxDepth; depth++) {
    const nextBeam: BeamNode[] = [];
    for (const node of beam) {
      if (node.done) {
        nextBeam.push(node);
        continue;
      }
      const nextCands = generatePrunedCandidates(node.state, view);
      if (nextCands.length === 0) {
        nextBeam.push({ ...node, done: true });
        continue;
      }

      const expanded: BeamNode[] = [];
      for (const nc of nextCands) {
        const sim = simulateStepWithResolution(node.state, pid, nc.move);
        if (!sim) continue;
        if (sim.winner === pid) {
          return node.firstMove;
        }
        const done =
          sim.winner !== null ||
          sim.turnPlayer !== pid ||
          sim.phase === 'END_OF_TURN' ||
          sim.priority.kind === 'DISCARD_TO_LIMIT' ||
          (nc.move.type === 'ADVANCE_PHASE' && node.state.phase === 'RESPITE');
        expanded.push({
          state: sim,
          firstMove: node.firstMove,
          score: evaluateStateForAI(sim, pid),
          done
        });
      }

      if (expanded.length === 0) {
        nextBeam.push({ ...node, done: true });
        continue;
      }
      expanded.sort((a, b) => b.score - a.score);
      // Keep top continuation per beam node to keep branching fast & deep
      nextBeam.push(expanded[0]!);
    }

    if (nextBeam.length === 0) break;
    nextBeam.sort((a, b) => b.score - a.score);
    beam = nextBeam.slice(0, BEAM_WIDTH);
    if (beam[0]!.score > bestOverall.score) {
      bestOverall = beam[0]!;
    }
  }

  // Deterministic controlled variation on near-ties (<= 5 points) after Turn 2
  if (view.turnNumber > 2) {
    const topScore = beam[0]!.score;
    const tied = beam.filter((n) => topScore - n.score <= 5);
    if (tied.length > 1) {
      return tied[view.turnNumber % tied.length]!.firstMove;
    }
  }

  return bestOverall.firstMove;
}
