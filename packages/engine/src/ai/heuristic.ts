import { getCardDefinition } from '../data/catalog.js';
import type {
  AiMoveOptions,
  CardInstance,
  ColumnIndex,
  EffectTargets,
  LegalMoveDescriptor,
  MapPathId,
  Move,
  PlayerView,
  PowerSlotIndex
} from '../types.js';
import { chooseAIMoveWithPlanner } from './planner.js';

function getViewEffectiveForce(view: PlayerView, cardId: string): number {
  const inst = view.visibleCards[cardId];
  if (!inst) return 0;
  const def = getCardDefinition(inst.definitionCode);
  let f = def.force ?? 0;
  for (const m of inst.forceModifiers) if (m.kind === 'ADD') f += m.value;
  for (const m of inst.forceModifiers) if (m.kind === 'MULTIPLY') f = Math.floor(f * m.value);
  for (const m of inst.forceModifiers) if (m.kind === 'SET') f = m.value;
  return Math.max(0, f);
}

function getColumnTopLevel(view: PlayerView, col: readonly string[]): number {
  if (col.length === 0) return 0;
  const topId = col[col.length - 1]!;
  const inst = view.visibleCards[topId];
  if (!inst) return 0;
  return getCardDefinition(inst.definitionCode).level ?? 0;
}

function getColumnTopLevels(view: PlayerView): Set<number> {
  return new Set(view.self.columns.map((c) => getColumnTopLevel(view, c.cards)));
}

export function evaluateKeepPriority(view: PlayerView, cardId: string, byEffect = false): number {
  const inst = view.visibleCards[cardId];
  if (!inst) return 0;
  const def = getCardDefinition(inst.definitionCode);
  if (byEffect && def.code === 'MAWIEN0027') return -1000;

  const emptyCols = view.self.columns.every((c) => c.cards.length === 0);
  const hasAnyEmptyCol = view.self.columns.some((c) => c.cards.length === 0);
  const colTopLevels = getColumnTopLevels(view);
  const leadTop = Math.max(0, ...colTopLevels);
  const dupCount = view.self.hand.filter(
    (id) => id !== cardId && view.visibleCards[id]?.definitionCode === def.code
  ).length;

  let score = 100 - dupCount * 60;
  if (def.category === 'HERO' && def.level !== null) {
    const sameLvInHand = view.self.hand.filter((id) => {
      const d = view.visibleCards[id] && getCardDefinition(view.visibleCards[id]!.definitionCode);
      return d && d.category === 'HERO' && d.level === def.level;
    }).length;
    const sameLvInDeck = Object.values(view.searchableDeckCards).filter((c) => {
      const d = getCardDefinition(c.definitionCode);
      return d.category === 'HERO' && d.level === def.level;
    }).length;
    const isLastAvailableCopyOfLevel = sameLvInHand + sameLvInDeck <= 1;

    if (def.level === 1) {
      if (emptyCols) score += 500;
      else if (hasAnyEmptyCol) score += 240;
      else score += 60;
    } else if (colTopLevels.has(def.level - 1)) {
      score += def.level - 1 === leadTop ? 540 : 440;
    } else if (leadTop >= 1 && def.level === leadTop + 2) {
      score += 360;
    } else if (leadTop >= 2 && def.level === leadTop + 3) {
      score += 260;
    } else if (def.level >= 5) {
      if (isLastAvailableCopyOfLevel && leadTop < def.level) {
        // Never throw away the last remaining live copy of a required Lv5-Lv8 rung!
        // (+240 stays below Turn-1 Lv1 +500 & Unicorn +350 in Test 2, while beating all filler/duplicates)
        score += 240;
      } else if (emptyCols) {
        score -= 80 + def.level * 8;
      } else if (sameLvInHand > 1) {
        score -= 40;
      } else {
        score += 170;
      }
    } else {
      score += 60 - Math.max(0, def.level - leadTop) * 15;
    }
    if (def.code === 'MAWIEN0001') score += 260;
  } else if (def.category === 'ALIGNER') {
    score += def.code === 'MAWIEN0031' || def.code === 'MAWIEN0034' ? 350 : 280;
  } else if (def.code === 'MAWIEN0025' || def.code === 'GLHEIT0035' || def.code === 'MAWIEN0029') {
    score += 290;
  } else {
    score += 140;
  }
  return score;
}

function computeResultingDice(
  view: PlayerView,
  defCode: string,
  targets?: EffectTargets
): { red: number; blue: number } | null {
  const r = view.dice.redValue;
  const b = view.dice.blueValue;
  if (defCode === 'MAWIEN0031') return { red: 1, blue: b };
  if (
    defCode === 'MAWIIT0036' ||
    defCode === 'MAWIEN0032' ||
    defCode === 'MAWIEN0001' ||
    defCode === 'AMFOIT0001' ||
    defCode === 'AMFOIT0031'
  ) {
    const dt = targets?.dieTarget ?? 'RED';
    const delta = targets?.dieDelta ?? 0;
    return { red: dt === 'RED' ? r + delta : r, blue: dt === 'BLUE' ? b + delta : b };
  }
  if (defCode === 'GLHEIT0018') {
    if (r < 1 || r > 6 || b < 1 || b > 6) return null;
    return { red: 7 - r, blue: 7 - b };
  }
  if (defCode === 'GLHEIT0014') {
    if (Math.abs(r) % 2 === 0 && Math.abs(b) % 2 === 0) {
      return { red: Math.trunc(r / 2), blue: Math.trunc(b / 2) };
    }
    return { red: 1, blue: 1 };
  }
  if (defCode === 'MAWIEN0034') {
    if (targets?.setValue === undefined || !targets.dieTarget) return null;
    return {
      red: targets.dieTarget === 'RED' ? targets.setValue : r,
      blue: targets.dieTarget === 'BLUE' ? targets.setValue : b
    };
  }
  return null;
}

function scoreRedFixMove(view: PlayerView, d: LegalMoveDescriptor): number {
  let code = '';
  let targets: EffectTargets | undefined;
  if (d.move.type === 'ACTIVATE_POWER_AREA_CARD') {
    const inst = view.visibleCards[d.move.cardInstanceId];
    if (!inst) return 0;
    code = getCardDefinition(inst.definitionCode).code;
    targets = d.move.targets;
  } else if (d.move.type === 'ACTIVATE_HERO_SKILL') {
    const inst = view.visibleCards[d.move.cardInstanceId];
    if (!inst) return 0;
    code = getCardDefinition(inst.definitionCode).code;
    targets = d.move.targets;
  } else {
    return 0;
  }
  const res = computeResultingDice(view, code, targets);
  if (!res || res.blue < 1) return 0;
  const curEff = Math.max(1, view.dice.redValue);
  const newEff = Math.max(1, res.red);
  if (res.red >= view.dice.redValue && newEff >= curEff) return 0;
  if (res.red > view.dice.redValue) return 0;

  const colNextLevels = new Set(
    view.self.columns
      .filter((c) => !c.lockedForInvocationsThisTurn)
      .map((c) => getColumnTopLevel(view, c.cards) + 1)
  );
  const matchingHandLevels = view.self.hand
    .map((id) => view.visibleCards[id] && getCardDefinition(view.visibleCards[id]!.definitionCode))
    .filter((def) => def && def.category === 'HERO' && def.level !== null && colNextLevels.has(def.level))
    .map((def) => def!.level!);
  const unlocksHero = matchingHandLevels.some((lv) => lv >= newEff && lv < curEff);

  let bonus = (curEff - newEff) * 20;
  if (unlocksHero) bonus += 200;
  if (newEff === 1) bonus += 30;
  if (code === 'MAWIEN0001') bonus += 25;
  return bonus;
}

function appendMapMovesForView(view: PlayerView, moves: LegalMoveDescriptor[]): void {
  if (view.phase !== 'INVOCATION' && view.phase !== 'RESPITE') return;
  if (view.sequence.active) return;
  const emptyCols = view.self.columns.every((c) => c.cards.length === 0);
  const maxMap = emptyCols ? 2 : 1;
  if (view.self.mapPathsUsedThisTurn >= maxMap) return;

  if (!view.self.mapUsedPaths.WARRIOR) {
    for (const id of view.self.deck) {
      const inst = view.searchableDeckCards[id];
      if (!inst) continue;
      const def = getCardDefinition(inst.definitionCode);
      if (def.category === 'HERO' && def.level !== null && def.level <= 4) {
        moves.push({
          move: { type: 'ACTIVATE_MAP_PATH', pathId: 'WARRIOR' as MapPathId, targetInstanceId: id },
          label: `Map (q1): Warrior's Path → ${def.name}`
        });
      }
    }
  }
  if (!view.self.mapUsedPaths.MERCHANT) {
    for (const id of view.self.deck) {
      const inst = view.searchableDeckCards[id];
      if (!inst) continue;
      const def = getCardDefinition(inst.definitionCode);
      if (def.category === 'POWER_UP' || def.category === 'ALIGNER') {
        moves.push({
          move: { type: 'ACTIVATE_MAP_PATH', pathId: 'MERCHANT' as MapPathId, targetInstanceId: id },
          label: `Map (q2): Merchant Path → ${def.name}`
        });
      }
    }
  }
  if (!view.self.mapUsedPaths.HERALD) {
    for (const id of view.self.ark) {
      const inst = view.visibleCards[id];
      if (!inst) continue;
      const def = getCardDefinition(inst.definitionCode);
      if (def.category === 'HERO') {
        moves.push({
          move: { type: 'ACTIVATE_MAP_PATH', pathId: 'HERALD' as MapPathId, targetInstanceId: id },
          label: `Map (q3): Herald Path → ${def.name}`
        });
      }
    }
  }
  if (!view.self.mapUsedPaths.MAGE) {
    for (const id of view.self.ark) {
      if (!view.visibleCards[id]) continue;
      const def = getCardDefinition(view.visibleCards[id]!.definitionCode);
      moves.push({
        move: { type: 'ACTIVATE_MAP_PATH', pathId: 'MAGE' as MapPathId, targetInstanceId: id },
        label: `Map (q4): Mage Path → ${def.name}`
      });
    }
  }
}

function pickBestMapRecoveryMove(view: PlayerView, legal: LegalMoveDescriptor[]): LegalMoveDescriptor | null {
  const mapMoves = legal.filter((d) => d.move.type === 'ACTIVATE_MAP_PATH');
  if (mapMoves.length === 0) return null;
  const colNextLevels = new Set(
    view.self.columns
      .filter((c) => !c.lockedForInvocationsThisTurn)
      .map((c) => getColumnTopLevel(view, c.cards) + 1)
  );
  const redLimit = view.dice.redLimitCleared ? 1 : Math.max(1, view.dice.redValue);
  const warriorGood = mapMoves.find((d) => {
    if (d.move.type !== 'ACTIVATE_MAP_PATH' || d.move.pathId !== 'WARRIOR' || !d.move.targetInstanceId) return false;
    const inst = view.searchableDeckCards[d.move.targetInstanceId];
    if (!inst) return false;
    const def = getCardDefinition(inst.definitionCode);
    return def.level !== null && colNextLevels.has(def.level) && def.level >= redLimit;
  });
  if (warriorGood) return warriorGood;

  const merchantRedFix = mapMoves.find((d) => {
    if (d.move.type !== 'ACTIVATE_MAP_PATH' || d.move.pathId !== 'MERCHANT' || !d.move.targetInstanceId) return false;
    const code = view.searchableDeckCards[d.move.targetInstanceId]?.definitionCode;
    return !view.dice.redLimitCleared && view.dice.redValue > 1 && (code === 'MAWIEN0031' || code === 'MAWIEN0034' || code === 'GLHEIT0014' || code === 'MAWIIT0036');
  });
  if (merchantRedFix) return merchantRedFix;

  const warriorLv1 = mapMoves.find((d) => {
    if (d.move.type !== 'ACTIVATE_MAP_PATH' || d.move.pathId !== 'WARRIOR' || !d.move.targetInstanceId) return false;
    return getCardDefinition(view.searchableDeckCards[d.move.targetInstanceId]!.definitionCode).level === 1;
  });
  if (warriorLv1) return warriorLv1;

  const merchantStarter = mapMoves.find((d) => {
    if (d.move.type !== 'ACTIVATE_MAP_PATH' || d.move.pathId !== 'MERCHANT' || !d.move.targetInstanceId) return false;
    const code = view.searchableDeckCards[d.move.targetInstanceId]?.definitionCode;
    return code === 'MAWIEN0025' || code === 'GLHEIT0035';
  });
  if (merchantStarter) return merchantStarter;

  const heraldLv1 = mapMoves.find((d) => {
    if (d.move.type !== 'ACTIVATE_MAP_PATH' || d.move.pathId !== 'HERALD' || !d.move.targetInstanceId) return false;
    const inst = view.visibleCards[d.move.targetInstanceId];
    if (!inst) return false;
    const lv = getCardDefinition(inst.definitionCode).level;
    return lv !== null && colNextLevels.has(lv);
  });
  return heraldLv1 ?? null;
}

function getOpenPowerSlotForView(view: PlayerView, isPermanent: boolean): PowerSlotIndex {
  const pid = view.viewerId;
  for (const s of [0, 1] as const) {
    const stack = view.powerArea[s].stack;
    const topId = stack[stack.length - 1];
    if (!topId) continue;
    const inst = view.visibleCards[topId];
    if (inst && inst.commanderId === pid && getCardDefinition(inst.definitionCode).isPermanent) {
      return isPermanent ? s : (s === 0 ? 1 : 0);
    }
  }
  return 0;
}

function hasActivePermanentForView(view: PlayerView): boolean {
  const pid = view.viewerId;
  for (const s of [0, 1] as const) {
    const stack = view.powerArea[s].stack;
    const topId = stack[stack.length - 1];
    if (!topId) continue;
    const inst = view.visibleCards[topId];
    if (inst && inst.commanderId === pid && getCardDefinition(inst.definitionCode).isPermanent) {
      return true;
    }
  }
  return false;
}

function appendRecoveryMovesForView(view: PlayerView, moves: LegalMoveDescriptor[]): void {
  if (view.phase !== 'INVOCATION' && view.phase !== 'RESPITE') return;
  if (view.sequence.active) return;

  for (const cardId of view.self.hand) {
    const inst = view.visibleCards[cardId];
    if (!inst) continue;
    const def = getCardDefinition(inst.definitionCode);

    if (def.code === 'MAWIEN0001' && !inst.skillUsedThisTurn && !inst.skillsNegatedUntilTurnEnd) {
      const lv1Celts = view.self.deck.filter((did) => {
        const dInst = view.searchableDeckCards[did];
        if (!dInst) return false;
        const dd = getCardDefinition(dInst.definitionCode);
        return dd.category === 'HERO' && dd.level === 1 && dd.civilization === 'CELT';
      });
      if (lv1Celts.length > 0) {
        const picked = lv1Celts[0]!;
        const pDef = getCardDefinition(view.searchableDeckCards[picked]!.definitionCode);
        moves.push({
          move: {
            type: 'ACTIVATE_HERO_SKILL',
            cardInstanceId: cardId,
            targets: { targetCardInstanceId: picked }
          },
          label: `Activate ${def.name} → ${pDef.name}`
        });
        if (view.dice.rolledThisTurn) {
          moves.push(
            {
              move: {
                type: 'ACTIVATE_HERO_SKILL',
                cardInstanceId: cardId,
                targets: { targetCardInstanceId: picked, dieTarget: 'RED', dieDelta: -1 }
              },
              label: `Activate ${def.name} → ${pDef.name} (Red -1)`
            },
            {
              move: {
                type: 'ACTIVATE_HERO_SKILL',
                cardInstanceId: cardId,
                targets: { targetCardInstanceId: picked, dieTarget: 'BLUE', dieDelta: 1 }
              },
              label: `Activate ${def.name} → ${pDef.name} (Blue +1)`
            }
          );
        }
      }
      continue;
    }

    if (def.code === 'AMFOIT0001' && !inst.skillUsedThisTurn && !inst.skillsNegatedUntilTurnEnd && view.dice.rolledThisTurn) {
      for (const dir of [
        { dieTarget: 'RED' as const, dieDelta: -2 },
        { dieTarget: 'RED' as const, dieDelta: 2 },
        { dieTarget: 'BLUE' as const, dieDelta: 2 },
        { dieTarget: 'BLUE' as const, dieDelta: -2 }
      ]) {
        moves.push({
          move: {
            type: 'ACTIVATE_HERO_SKILL',
            cardInstanceId: cardId,
            targets: dir
          },
          label: `Activate ${def.name} (${dir.dieTarget === 'RED' ? 'Red' : 'Blue'} ${dir.dieDelta > 0 ? `+${dir.dieDelta}` : dir.dieDelta})`
        });
      }
      continue;
    }

    if (def.code === 'AMFOIT0032' && !inst.skillUsedThisTurn && !inst.skillsNegatedUntilTurnEnd) {
      const colNext = new Set(view.self.columns.map((c) => getColumnTopLevel(view, c.cards) + 1));
      const candidates = view.self.deck.filter((did) => {
        const dd = view.searchableDeckCards[did] && getCardDefinition(view.searchableDeckCards[did]!.definitionCode);
        return dd && dd.category === 'HERO' && dd.name.includes('Amazonica') && dd.code !== 'AMFOIT0032';
      });
      const picked =
        candidates.find((did) => {
          const lv = getCardDefinition(view.searchableDeckCards[did]!.definitionCode).level ?? 0;
          return colNext.has(lv) || lv === 1;
        }) ?? candidates[0];
      if (picked) {
        moves.push({
          move: {
            type: 'ACTIVATE_HERO_SKILL',
            cardInstanceId: cardId,
            targets: { targetCardInstanceId: picked }
          },
          label: `Activate ${def.name} → ${getCardDefinition(view.searchableDeckCards[picked]!.definitionCode).name}`
        });
      }
      continue;
    }

    if (def.category !== 'POWER_UP' || !def.alphaImplemented) continue;
    const slot = getOpenPowerSlotForView(view, def.isPermanent);

    if (def.code === 'AMFOIT0018') {
      const otherIds = view.self.hand.filter((id) => id !== cardId);
      if (otherIds.length > 0 && view.self.deck.length >= 3) {
        const discardId = [...otherIds].sort(
          (a, b) => evaluateKeepPriority(view, a, true) - evaluateKeepPriority(view, b, true)
        )[0]!;
        moves.push({
          move: {
            type: 'ACTIVATE_POWER_AREA_CARD',
            cardInstanceId: cardId,
            slotIndex: slot,
            targets: { discardInstanceIds: [discardId], powerSlotIndex: slot }
          },
          label: `Activate ${def.name}`
        });
      }
    } else if (def.code === 'AMFOIT0025') {
      const colNext = new Set(view.self.columns.map((c) => getColumnTopLevel(view, c.cards) + 1));
      const candidates = view.self.deck.filter((did) => {
        const dd = view.searchableDeckCards[did] && getCardDefinition(view.searchableDeckCards[did]!.definitionCode);
        return dd && dd.category === 'HERO' && dd.name.includes('Amazonica') && dd.level !== null && dd.level % 2 === 0;
      });
      const picked =
        candidates.find((did) => {
          const lv = getCardDefinition(view.searchableDeckCards[did]!.definitionCode).level ?? 0;
          return colNext.has(lv);
        }) ?? candidates[0];
      if (picked) {
        moves.push({
          move: {
            type: 'ACTIVATE_POWER_AREA_CARD',
            cardInstanceId: cardId,
            slotIndex: slot,
            targets: { targetCardInstanceId: picked, powerSlotIndex: slot }
          },
          label: `Activate ${def.name}`
        });
      }
    } else if (def.code === 'AMFOIT0015' || def.code === 'AMFOIT0014') {
      for (const col of view.self.columns) {
        const alphaId = col.cards[col.cards.length - 1];
        if (!alphaId) continue;
        const aInst = view.visibleCards[alphaId];
        if (aInst && getCardDefinition(aInst.definitionCode).name.includes('Amazonica')) {
          moves.push({
            move: {
              type: 'ACTIVATE_POWER_AREA_CARD',
              cardInstanceId: cardId,
              slotIndex: slot,
              targets: { targetCardInstanceId: alphaId, powerSlotIndex: slot }
            },
            label: `Activate ${def.name} → ${getCardDefinition(aInst.definitionCode).name}`
          });
        }
      }
    } else if (def.code === 'MAWIEN0029' && view.self.deck.length >= 10) {
      moves.push({
        move: { type: 'ACTIVATE_POWER_AREA_CARD', cardInstanceId: cardId, slotIndex: slot, targets: { powerSlotIndex: slot } },
        label: `Activate ${def.name}`
      });
    } else if (def.code === 'MAWIEN0025') {
      const lv1 = view.self.deck.find((did) => {
        const dd = view.searchableDeckCards[did] && getCardDefinition(view.searchableDeckCards[did]!.definitionCode);
        return dd && dd.category === 'HERO' && dd.level === 1;
      });
      if (lv1) {
        moves.push({
          move: {
            type: 'ACTIVATE_POWER_AREA_CARD',
            cardInstanceId: cardId,
            slotIndex: slot,
            targets: { targetCardInstanceId: lv1, powerSlotIndex: slot }
          },
          label: `Activate ${def.name}`
        });
      }
    } else if (def.code === 'MAWIEN0026') {
      const merch = view.self.deck.find((did) => {
        const dd = view.searchableDeckCards[did] && getCardDefinition(view.searchableDeckCards[did]!.definitionCode);
        return dd && dd.name.includes('Merchant') && dd.code !== 'MAWIEN0026';
      });
      if (merch) {
        moves.push({
          move: {
            type: 'ACTIVATE_POWER_AREA_CARD',
            cardInstanceId: cardId,
            slotIndex: slot,
            targets: { targetCardInstanceId: merch, powerSlotIndex: slot }
          },
          label: `Activate ${def.name}`
        });
      }
    } else if (def.code === 'MAWIEN0028' && view.self.deck.length >= 8) {
      moves.push({
        move: { type: 'ACTIVATE_POWER_AREA_CARD', cardInstanceId: cardId, slotIndex: slot, targets: { powerSlotIndex: slot } },
        label: `Activate ${def.name}`
      });
    } else if (
      def.code === 'MAWIEN0015' &&
      !hasActivePermanentForView(view) &&
      view.self.deck.length >= 6
    ) {
      moves.push({
        move: { type: 'ACTIVATE_POWER_AREA_CARD', cardInstanceId: cardId, slotIndex: slot, targets: { powerSlotIndex: slot } },
        label: `Activate ${def.name}`
      });
    } else if (def.code === 'MAWIEN0020' && !hasActivePermanentForView(view)) {
      moves.push({
        move: { type: 'ACTIVATE_POWER_AREA_CARD', cardInstanceId: cardId, slotIndex: slot, targets: { powerSlotIndex: slot } },
        label: `Activate ${def.name}`
      });
    } else if (
      def.code === 'KEFLAT0014' &&
      view.turnPlayer === view.viewerId &&
      !hasActivePermanentForView(view) &&
      view.self.deck.length >= 6
    ) {
      moves.push({
        move: { type: 'ACTIVATE_POWER_AREA_CARD', cardInstanceId: cardId, slotIndex: slot, targets: { powerSlotIndex: slot } },
        label: `Activate ${def.name}`
      });
    } else if (def.code === 'AMFOIT0008' && !hasActivePermanentForView(view)) {
      moves.push({
        move: { type: 'ACTIVATE_POWER_AREA_CARD', cardInstanceId: cardId, slotIndex: slot, targets: { powerSlotIndex: slot } },
        label: `Activate ${def.name}`
      });
    } else if (def.code === 'MAWIEN0002' && view.self.hand.length <= 5 && view.self.deck.length >= 6) {
      const otherIds = view.self.hand.filter((id) => id !== cardId);
      const hasMage = otherIds.some((id) => {
        const d = view.visibleCards[id] && getCardDefinition(view.visibleCards[id]!.definitionCode);
        return d && d.category === 'HERO' && d.heroType === 'MAG';
      });
      const deckHeroes = view.self.deck.filter((did) => {
        const d = view.searchableDeckCards[did] && getCardDefinition(view.searchableDeckCards[did]!.definitionCode);
        return d && d.category === 'HERO';
      });
      if (hasMage && deckHeroes.length >= 2) {
        moves.push({
          move: { type: 'ACTIVATE_POWER_AREA_CARD', cardInstanceId: cardId, slotIndex: slot, targets: { powerSlotIndex: slot } },
          label: `Activate ${def.name}`
        });
      }
    } else if (def.code === 'TAKENE0017' && view.self.deck.length >= 4) {
      moves.push({
        move: { type: 'ACTIVATE_POWER_AREA_CARD', cardInstanceId: cardId, slotIndex: slot, targets: { powerSlotIndex: slot } },
        label: `Activate ${def.name}`
      });
    } else if (def.code === 'TAKENE0022' && view.self.deck.length >= 8) {
      const otherIds = view.self.hand.filter((id) => id !== cardId);
      if (otherIds.length > 0) {
        const shuffleId = [...otherIds].sort(
          (a, b) => evaluateKeepPriority(view, a, true) - evaluateKeepPriority(view, b, true)
        )[0]!;
        moves.push({
          move: {
            type: 'ACTIVATE_POWER_AREA_CARD',
            cardInstanceId: cardId,
            slotIndex: slot,
            targets: { targetCardInstanceId: shuffleId, powerSlotIndex: slot }
          },
          label: `Activate ${def.name}`
        });
      }
    } else if (def.code === 'KEFLAT0017' && view.self.deck.length >= 10) {
      moves.push({
        move: { type: 'ACTIVATE_POWER_AREA_CARD', cardInstanceId: cardId, slotIndex: slot, targets: { powerSlotIndex: slot } },
        label: `Activate ${def.name}`
      });
    } else if (def.code === 'KEFLAT0022' && view.self.deck.length >= 4) {
      const picked = view.self.deck.find((did) => {
        const d = view.searchableDeckCards[did] && getCardDefinition(view.searchableDeckCards[did]!.definitionCode);
        return d && (d.category === 'POWER_UP' || d.category === 'ALIGNER');
      });
      if (picked) {
        moves.push({
          move: {
            type: 'ACTIVATE_POWER_AREA_CARD',
            cardInstanceId: cardId,
            slotIndex: slot,
            targets: { targetCardInstanceId: picked, powerSlotIndex: slot }
          },
          label: `Activate ${def.name}`
        });
      }
    } else if (def.code === 'DEMICR0017' && view.self.deck.length >= 18) {
      moves.push({
        move: { type: 'ACTIVATE_POWER_AREA_CARD', cardInstanceId: cardId, slotIndex: slot, targets: { powerSlotIndex: slot } },
        label: `Activate ${def.name}`
      });
    } else if (def.code === 'DEMICR0022' && view.self.ark.length >= 4) {
      const otherIds = view.self.hand.filter((id) => id !== cardId);
      if (otherIds.length > 0) {
        const discardId = [...otherIds].sort(
          (a, b) => evaluateKeepPriority(view, a, true) - evaluateKeepPriority(view, b, true)
        )[0]!;
        moves.push({
          move: {
            type: 'ACTIVATE_POWER_AREA_CARD',
            cardInstanceId: cardId,
            slotIndex: slot,
            targets: { targetCardInstanceId: discardId, powerSlotIndex: slot }
          },
          label: `Activate ${def.name}`
        });
      }
    } else if (def.code === 'DEMICR0023' && view.self.deck.length >= 18) {
      const otherIds = view.self.hand.filter((id) => id !== cardId);
      if (otherIds.length > 0) {
        const discardId = [...otherIds].sort(
          (a, b) => evaluateKeepPriority(view, a, true) - evaluateKeepPriority(view, b, true)
        )[0]!;
        moves.push({
          move: {
            type: 'ACTIVATE_POWER_AREA_CARD',
            cardInstanceId: cardId,
            slotIndex: slot,
            targets: { targetCardInstanceId: discardId, powerSlotIndex: slot }
          },
          label: `Activate ${def.name}`
        });
      }
    } else if (def.code === 'GLHEIT0035') {
      const subjectToDice = view.turnPlayer === view.viewerId;
      const redLimit = view.dice.redLimitCleared ? 1 : Math.max(1, view.dice.redValue);
      const blueRem = view.dice.blueValue < 1 ? 0 : Math.max(0, view.dice.blueValue - view.dice.invocationsUsed);
      if (!subjectToDice || (!view.self.cannotInvokeRestOfTurn && blueRem > 0)) {
        for (const did of view.self.deck) {
          const dInst = view.searchableDeckCards[did];
          if (!dInst) continue;
          const dd = getCardDefinition(dInst.definitionCode);
          if (dd.category !== 'HERO' || dd.civilization !== 'ROM' || dd.level === null || dd.level > 3) continue;
          if (subjectToDice && dd.level < redLimit) continue;
          const colIdx = ([0, 1, 2] as const).find(
            (c) => !view.self.columns[c].lockedForInvocationsThisTurn && dd.level === getColumnTopLevel(view, view.self.columns[c].cards) + 1
          );
          if (colIdx !== undefined) {
            moves.push({
              move: {
                type: 'ACTIVATE_POWER_AREA_CARD',
                cardInstanceId: cardId,
                slotIndex: slot,
                targets: { targetCardInstanceId: did, columnIndex: colIdx, powerSlotIndex: slot }
              },
              label: `Activate ${def.name}`
            });
            break;
          }
        }
      }
    } else if (def.code === 'GLHEIT0038') {
      const bricks = view.self.hand.filter((hid) => {
        if (hid === cardId) return false;
        const hDef = view.visibleCards[hid] && getCardDefinition(view.visibleCards[hid]!.definitionCode);
        return hDef && hDef.category === 'HERO' && (hDef.level ?? 0) >= 4 && !getColumnTopLevels(view).has((hDef.level ?? 0) - 1);
      });
      if (bricks.length >= 1) {
        moves.push({
          move: {
            type: 'ACTIVATE_POWER_AREA_CARD',
            cardInstanceId: cardId,
            slotIndex: slot,
            targets: { selectedInstanceIds: bricks, powerSlotIndex: slot }
          },
          label: `Activate ${def.name}`
        });
      }
    }
  }
}

function appendAlignerMovesForView(view: PlayerView, moves: LegalMoveDescriptor[]): void {
  if (view.phase === 'END_OF_TURN' || view.sequence.active || !view.dice.rolledThisTurn) return;
  for (const cardId of view.self.hand) {
    const inst = view.visibleCards[cardId];
    if (!inst) continue;
    const def = getCardDefinition(inst.definitionCode);
    if (def.code === 'MAWIEN0031') {
      moves.push({
        move: {
          type: 'ACTIVATE_POWER_AREA_CARD',
          cardInstanceId: cardId,
          slotIndex: 0,
          targets: { dieTarget: 'RED', powerSlotIndex: 0 }
        },
        label: `Activate ${def.name}`
      });
    } else if (
      def.code === 'DEMICR0024' &&
      view.turnPlayer === view.viewerId &&
      view.self.ark.length >= 6 &&
      view.self.deck.length <= 14
    ) {
      const slot = getOpenPowerSlotForView(view, false);
      moves.push({
        move: {
          type: 'ACTIVATE_POWER_AREA_CARD',
          cardInstanceId: cardId,
          slotIndex: slot,
          targets: { powerSlotIndex: slot }
        },
        label: `Activate ${def.name}`
      });
    } else if (def.code === 'MAWIIT0036') {
      for (const dir of [
        { dieTarget: 'RED' as const, dieDelta: -2 },
        { dieTarget: 'RED' as const, dieDelta: 2 },
        { dieTarget: 'BLUE' as const, dieDelta: 2 },
        { dieTarget: 'BLUE' as const, dieDelta: -2 }
      ]) {
        moves.push({
          move: {
            type: 'ACTIVATE_POWER_AREA_CARD',
            cardInstanceId: cardId,
            slotIndex: 0,
            targets: { ...dir, powerSlotIndex: 0 }
          },
          label: `Activate ${def.name} (${dir.dieTarget === 'RED' ? 'Red' : 'Blue'} ${dir.dieDelta > 0 ? `+${dir.dieDelta}` : dir.dieDelta})`
        });
      }
    } else if (def.code === 'MAWIEN0032') {
      const otherIds = view.self.hand.filter((id) => id !== cardId);
      if (otherIds.length === 0) continue;
      const discardId = [...otherIds].sort(
        (a, b) => evaluateKeepPriority(view, a, true) - evaluateKeepPriority(view, b, true)
      )[0]!;
      for (const dir of [
        { dieTarget: 'RED' as const, dieDelta: -3 },
        { dieTarget: 'RED' as const, dieDelta: 3 },
        { dieTarget: 'BLUE' as const, dieDelta: -3 },
        { dieTarget: 'BLUE' as const, dieDelta: 3 }
      ]) {
        moves.push({
          move: {
            type: 'ACTIVATE_POWER_AREA_CARD',
            cardInstanceId: cardId,
            slotIndex: 0,
            targets: { ...dir, discardInstanceIds: [discardId], powerSlotIndex: 0 }
          },
          label: `Activate ${def.name} (${dir.dieTarget === 'RED' ? 'Red' : 'Blue'} ${dir.dieDelta > 0 ? `+${dir.dieDelta}` : dir.dieDelta})`
        });
      }
    } else if (
      def.code === 'GLHEIT0018' &&
      view.dice.redValue >= 1 &&
      view.dice.redValue <= 6 &&
      view.dice.blueValue >= 1 &&
      view.dice.blueValue <= 6
    ) {
      moves.push({
        move: {
          type: 'ACTIVATE_POWER_AREA_CARD',
          cardInstanceId: cardId,
          slotIndex: 0,
          targets: { powerSlotIndex: 0 }
        },
        label: `Activate ${def.name}`
      });
    } else if (def.code === 'GLHEIT0014') {
      moves.push({
        move: {
          type: 'ACTIVATE_POWER_AREA_CARD',
          cardInstanceId: cardId,
          slotIndex: 0,
          targets: { powerSlotIndex: 0 }
        },
        label: `Activate ${def.name}`
      });
    } else if (def.code === 'MAWIEN0033' && view.phase === 'DICE') {
      moves.push({
        move: {
          type: 'ACTIVATE_POWER_AREA_CARD',
          cardInstanceId: cardId,
          slotIndex: 0,
          targets: { powerSlotIndex: 0 }
        },
        label: `Activate ${def.name}`
      });
    } else if (def.code === 'MAWIEN0034' && view.dice.redValue + view.dice.blueValue > 7) {
      const r = view.dice.redValue;
      const b = view.dice.blueValue;
      for (const v of [1, 2, 3, 4, 5, 6]) {
        if (v !== r && v + b <= 7) {
          moves.push({
            move: {
              type: 'ACTIVATE_POWER_AREA_CARD',
              cardInstanceId: cardId,
              slotIndex: 0,
              targets: { dieTarget: 'RED', setValue: v, powerSlotIndex: 0 }
            },
            label: `Activate ${def.name} (Red=${v})`
          });
        }
        if (v !== b && r + v <= 7) {
          moves.push({
            move: {
              type: 'ACTIVATE_POWER_AREA_CARD',
              cardInstanceId: cardId,
              slotIndex: 0,
              targets: { dieTarget: 'BLUE', setValue: v, powerSlotIndex: 0 }
            },
            label: `Activate ${def.name} (Blue=${v})`
          });
        }
      }
    } else if (def.code === 'AMFOIT0031') {
      const hasAmazonica = view.self.hand.some((id) => {
        if (id === cardId) return false;
        const inst2 = view.visibleCards[id];
        if (!inst2) return false;
        const dd = getCardDefinition(inst2.definitionCode);
        return dd.category === 'HERO' && dd.name.includes('Amazonica');
      });
      if (!hasAmazonica) continue;
      for (const dir of [
        { dieTarget: 'RED' as const, dieDelta: -3 },
        { dieTarget: 'RED' as const, dieDelta: 3 },
        { dieTarget: 'BLUE' as const, dieDelta: 3 },
        { dieTarget: 'BLUE' as const, dieDelta: -3 }
      ]) {
        moves.push({
          move: {
            type: 'ACTIVATE_POWER_AREA_CARD',
            cardInstanceId: cardId,
            slotIndex: 0,
            targets: { ...dir, powerSlotIndex: 0 }
          },
          label: `Activate ${def.name} (${dir.dieTarget === 'RED' ? 'Red' : 'Blue'} ${dir.dieDelta > 0 ? `+${dir.dieDelta}` : dir.dieDelta})`
        });
      }
    }
  }
}

function isAttackBlockedByHarnessingChanceForView(
  view: PlayerView,
  oppAlphas: CardInstance[]
): boolean {
  const hasHarnessingChance = view.powerArea.some((slot) => {
    const topId = slot.stack[slot.stack.length - 1];
    if (!topId) return false;
    const inst = view.visibleCards[topId];
    return inst?.commanderId === view.opponent.id && inst.definitionCode === 'MAWIEN0020';
  });
  if (!hasHarnessingChance || oppAlphas.length === 0) return false;
  return oppAlphas.every((inst) => !getCardDefinition(inst.definitionCode).hasSkill);
}

/**
 * Generates legal moves strictly from a sanitized PlayerView.
 */
export function getLegalMovesForView(view: PlayerView): LegalMoveDescriptor[] {
  if (view.winner !== null) return [];
  const pid = view.viewerId;
  const moves: LegalMoveDescriptor[] = [];

  if (view.phase === 'TURN_0') {
    if (view.turnPlayer === pid) {
      const other = pid === 'p1' ? 'p2' : 'p1';
      moves.push(
        { move: { type: 'CHOOSE_FIRST_PLAYER', firstPlayer: pid }, label: 'Go First' },
        { move: { type: 'CHOOSE_FIRST_PLAYER', firstPlayer: other }, label: 'Go Second' }
      );
    }
    return moves;
  }

  // Discard to 11 limit at End of Turn
  if (view.priority.kind === 'DISCARD_TO_LIMIT' && view.priority.holder === pid) {
    const excess = view.self.hand.length - 11;
    if (excess > 0) {
      const sortedDiscards = [...view.self.hand]
        .sort((a, b) => evaluateKeepPriority(view, a, false) - evaluateKeepPriority(view, b, false))
        .slice(0, excess);
      moves.push({
        move: { type: 'DISCARD_CARDS', cardInstanceIds: sortedDiscards },
        label: `Discard ${excess} excess card(s)`
      });
    }
    return moves;
  }

  // Trigger window prompt resolution
  if (view.priority.kind === 'TRIGGER_WINDOW' && view.priority.holder === pid) {
    const prompt = view.pendingPrompt;
    if (prompt && prompt.playerId === pid) {
      if (prompt.kind === 'OPTIONAL_DRAW') {
        if (view.self.deck.length >= 1) {
          moves.push({ move: { type: 'RESOLVE_PENDING_PROMPT' }, label: prompt.promptLabel });
        }
      } else if (prompt.kind === 'OPTIONAL_REROLL') {
        moves.push({ move: { type: 'RESOLVE_PENDING_PROMPT' }, label: prompt.promptLabel });
      } else if (prompt.kind === 'REORDER_TOP_DECK') {
        for (const id of prompt.topDeckIds ?? []) {
          const inst = view.searchableDeckCards[id] ?? view.visibleCards[id];
          const labelName = inst ? getCardDefinition(inst.definitionCode).name : id;
          moves.push({
            move: { type: 'RESOLVE_PENDING_PROMPT', cardInstanceId: id },
            label: `${prompt.promptLabel} → ${labelName}`
          });
        }
      } else if (prompt.kind === 'DISCARD_FROM_HAND') {
        const sorted = [...view.self.hand].sort(
          (a, b) => evaluateKeepPriority(view, a, true) - evaluateKeepPriority(view, b, true)
        );
        for (const id of sorted) {
          const def = getCardDefinition(view.visibleCards[id]!.definitionCode);
          moves.push({
            move: { type: 'RESOLVE_PENDING_PROMPT', cardInstanceId: id },
            label: `${prompt.promptLabel} → ${def.name}`
          });
        }
      } else if (prompt.kind === 'ADD_FROM_DECK') {
        for (const id of view.self.deck) {
          const inst = view.searchableDeckCards[id];
          if (!inst) continue;
          const def = getCardDefinition(inst.definitionCode);
          if (prompt.filterHeroOnly && def.category !== 'HERO') continue;
          if (prompt.filterGladiatorNonAdarma && (!def.name.includes('Gladiator') || def.code === 'GLHEIT0028')) continue;
          if (prompt.filterAmazonicaHero && (def.category !== 'HERO' || !def.name.includes('Amazonica'))) continue;
          if (prompt.maxLevelExclusive !== undefined && (def.level === null || def.level >= prompt.maxLevelExclusive)) continue;
          moves.push({
            move: { type: 'RESOLVE_PENDING_PROMPT', cardInstanceId: id },
            label: `${prompt.promptLabel} → ${def.name}`
          });
        }
      } else if (prompt.kind === 'ADD_FROM_ARK' || prompt.kind === 'SHUFFLE_FROM_ARK') {
        for (const id of view.self.ark) {
          const inst = view.visibleCards[id];
          if (!inst) continue;
          const def = getCardDefinition(inst.definitionCode);
          if (prompt.kind === 'ADD_FROM_ARK' && prompt.filterHeroOnly && def.category !== 'HERO') continue;
          moves.push({
            move: { type: 'RESOLVE_PENDING_PROMPT', cardInstanceId: id },
            label: `${prompt.promptLabel} → ${def.name}`
          });
        }
      } else if (prompt.kind === 'INVOKE_FROM_DECK') {
        for (const id of view.self.deck) {
          const inst = view.searchableDeckCards[id];
          if (!inst) continue;
          const def = getCardDefinition(inst.definitionCode);
          if (def.category !== 'HERO' || def.level === null) continue;
          if (prompt.filterHeroTypes && (!def.heroType || !prompt.filterHeroTypes.includes(def.heroType))) continue;
          if (prompt.maxLevelExclusive !== undefined && def.level >= prompt.maxLevelExclusive) continue;
          for (let cIdx = 0; cIdx < 3; cIdx++) {
            const col = view.self.columns[cIdx]!;
            if (col.lockedForInvocationsThisTurn) continue;
            if (def.level === getColumnTopLevel(view, col.cards) + 1) {
              moves.push({
                move: { type: 'RESOLVE_PENDING_PROMPT', cardInstanceId: id, columnIndex: cIdx as ColumnIndex },
                label: `${prompt.promptLabel} → ${def.name} (Col ${cIdx + 1})`
              });
            }
          }
        }
      }
      if (prompt.optional) {
        moves.push({ move: { type: 'PASS_PRIORITY' }, label: 'Done / Decline' });
      }
    }
    return moves;
  }

  // Active Sequence response window
  if (view.sequence.active) {
    if (view.priority.holder !== pid) return [];
    const last = view.sequence.entries[view.sequence.entries.length - 1];
    const requiredSlot =
      last && (last.kind === 'POWER_UP' || last.kind === 'ALIGNER') && last.targets.powerSlotIndex !== undefined
        ? last.targets.powerSlotIndex
        : 0;

    for (const cardId of view.self.hand) {
      const inst = view.visibleCards[cardId];
      if (!inst) continue;
      const def = getCardDefinition(inst.definitionCode);
      if (def.category === 'POWER_UP' && !def.isPermanent && def.alphaImplemented) {
        if (def.code === 'MAWIEN0030') {
          if (last && (last.kind === 'POWER_UP' || last.kind === 'ALIGNER')) {
            moves.push({
              move: {
                type: 'ACTIVATE_POWER_AREA_CARD',
                cardInstanceId: cardId,
                slotIndex: requiredSlot as PowerSlotIndex,
                targets: { powerSlotIndex: requiredSlot as PowerSlotIndex, targetCardInstanceId: last.sourceInstanceId }
              },
              label: `Respond with ${def.name}`
            });
          }
        } else if (def.code === 'MAWIEN0029') {
          moves.push({
            move: {
              type: 'ACTIVATE_POWER_AREA_CARD',
              cardInstanceId: cardId,
              slotIndex: requiredSlot as PowerSlotIndex
            },
            label: `Respond with ${def.name}`
          });
        }
      }
    }

    appendMapMovesForView(view, moves);
    moves.push({ move: { type: 'PASS_PRIORITY' }, label: 'Pass priority' });
    return moves;
  }

  // Non-empty priority window (PRE_ROLL, PHASE_TRANSITION, POST_ACTION, PRE_ATTACK, POST_FALL)
  if (view.priority.kind !== 'NONE') {
    if (view.priority.holder !== pid) return [];

    if (view.priority.kind === 'PRE_ROLL') {
      for (const cardId of view.self.hand) {
        const inst = view.visibleCards[cardId];
        if (!inst) continue;
        const def = getCardDefinition(inst.definitionCode);
        if (def.code === 'MAWIEN0031') {
          moves.push({
            move: {
              type: 'ACTIVATE_POWER_AREA_CARD',
              cardInstanceId: cardId,
              slotIndex: 0,
              targets: { dieTarget: 'RED', powerSlotIndex: 0 }
            },
            label: `Pre-roll ${def.name}`
          });
        }
      }
    }

    appendMapMovesForView(view, moves);
    moves.push({ move: { type: 'PASS_PRIORITY' }, label: 'Pass priority' });
    return moves;
  }

  // Main turn-player actions (priority.kind === 'NONE')
  if (view.turnPlayer !== pid) return [];

  // Discontinuous Column repair
  for (let cIdx = 0; cIdx < 3; cIdx++) {
    const col = view.self.columns[cIdx]!;
    if (col.cards.length === 0) continue;
    const topLv = getColumnTopLevel(view, col.cards);
    const present = new Set(
      col.cards.map((id) => getCardDefinition(view.visibleCards[id]!.definitionCode).level ?? 0)
    );
    for (let lv = 1; lv < topLv; lv++) {
      if (present.has(lv)) continue;
      for (const hId of [...view.self.hand, ...view.self.ark]) {
        const inst = view.visibleCards[hId];
        if (!inst) continue;
        const def = getCardDefinition(inst.definitionCode);
        if (def.category === 'HERO' && def.level === lv) {
          moves.push({
            move: { type: 'REPAIR_COLUMN', cardInstanceId: hId, columnIndex: cIdx as ColumnIndex },
            label: `Repair Column ${cIdx + 1} with ${def.name}`
          });
        }
      }
    }
  }

  if (view.phase === 'DICE') {
    if (!view.dice.rolledThisTurn) {
      moves.push({ move: { type: 'ROLL_DICE' }, label: 'Roll Red & Blue Dice' });
      return moves;
    }
    appendAlignerMovesForView(view, moves);
    moves.push({ move: { type: 'ADVANCE_PHASE' }, label: 'Proceed to Invocation Phase' });
    return moves;
  }

  if (view.phase === 'INVOCATION' || view.phase === 'RESPITE') {
    const remainingInv = view.dice.blueValue < 1 ? 0 : Math.max(0, view.dice.blueValue - view.dice.invocationsUsed);
    const redLimit = view.dice.redLimitCleared ? 1 : view.dice.redValue < 1 ? 1 : view.dice.redValue;

    if (!view.self.cannotInvokeRestOfTurn && remainingInv > 0 && (view.dice.redLimitCleared || view.dice.redValue < 9)) {
      for (const cardId of view.self.hand) {
        const inst = view.visibleCards[cardId];
        if (!inst) continue;
        const def = getCardDefinition(inst.definitionCode);
        if (def.category !== 'HERO' || def.level === null) continue;
        if (!view.dice.redLimitCleared && def.level < redLimit) continue;
        for (let cIdx = 0; cIdx < 3; cIdx++) {
          const col = view.self.columns[cIdx]!;
          if (col.lockedForInvocationsThisTurn) continue;
          const topLv = getColumnTopLevel(view, col.cards);
          if (def.level === topLv + 1) {
            moves.push({
              move: { type: 'INVOKE_HERO', cardInstanceId: cardId, columnIndex: cIdx as ColumnIndex },
              label: `Invoke ${def.name} (Lv${def.level}) -> Col ${cIdx + 1}`
            });
          }
        }
      }
    }

    // Aligners & Starter Recovery Skills/Power-ups (Rulebook 2.3 & 3.3 Table 1)
    appendAlignerMovesForView(view, moves);
    appendRecoveryMovesForView(view, moves);

    // Hero's Map Paths (q1 Warrior, q2 Merchant, q3 Herald, q4 Mage — Rulebook 2.4)
    appendMapMovesForView(view, moves);

    moves.push({
      move: { type: 'ADVANCE_PHASE' },
      label: view.phase === 'INVOCATION' ? 'Enter Battle Phase' : 'End Turn'
    });
    return moves;
  }

  if (view.phase === 'BATTLE') {
    const oppAlphas: CardInstance[] = [];
    for (const col of view.opponent.columns) {
      if (col.cards.length > 0) {
        const inst = view.visibleCards[col.cards[col.cards.length - 1]!];
        if (inst) oppAlphas.push(inst);
      }
    }

    const selfAlphas: CardInstance[] = [];
    for (const col of view.self.columns) {
      if (col.cards.length > 0) {
        const inst = view.visibleCards[col.cards[col.cards.length - 1]!];
        if (inst) selfAlphas.push(inst);
      }
    }

    if (
      !view.self.cannotAttackRestOfTurn &&
      !isAttackBlockedByHarnessingChanceForView(view, oppAlphas) &&
      (oppAlphas.length > 0 || selfAlphas.length >= 2)
    ) {
      const fiatMultiUsed = view.self.columns.some((col) => {
        if (col.cards.length === 0) return false;
        const top = view.visibleCards[col.cards[col.cards.length - 1]!];
        return (
          top &&
          !top.skillsNegatedUntilTurnEnd &&
          getCardDefinition(top.definitionCode).code === 'GLHEIT0025' &&
          top.attackedCountThisTurn >= 2
        );
      });
      const anyOtherAttacked = view.self.columns.some((col) => {
        if (col.cards.length === 0) return false;
        const top = view.visibleCards[col.cards[col.cards.length - 1]!];
        return top && getCardDefinition(top.definitionCode).code !== 'GLHEIT0025' && top.attackedCountThisTurn > 0;
      });
      let hasMandatoryPendingAttack = false;
      for (const col of view.self.columns) {
        if (col.cards.length === 0) continue;
        const attackerId = col.cards[col.cards.length - 1]!;
        const attacker = view.visibleCards[attackerId];
        if (!attacker || (!attacker.wasAlphaAtBattleStart && !attacker.mustAttackThisTurn) || attacker.cannotAttackThisTurn) continue;
        const atkDef = getCardDefinition(attacker.definitionCode);
        if (fiatMultiUsed && atkDef.code !== 'GLHEIT0025') continue;
        let maxAtk = 1;
        if (!attacker.skillsNegatedUntilTurnEnd && atkDef.code === 'GLHEIT0025') {
          maxAtk = anyOtherAttacked ? 1 : 3;
        }
        if (attacker.attachedPowerUpIds.some((pid) => view.visibleCards[pid]?.definitionCode === 'GLHEIT0002')) {
          maxAtk = Math.max(maxAtk, 2);
        }
        if (attacker.attackedCountThisTurn >= maxAtk) continue;

        let pushedAttackForUnit = false;
        for (const target of oppAlphas) {
          if (target.cannotBeAttackedThisTurn) continue;
          pushedAttackForUnit = true;
          moves.push({
            move: {
              type: 'DECLARE_ATTACK',
              attackerInstanceId: attackerId,
              targetInstanceId: target.instanceId
            },
            label: `Attack ${getCardDefinition(target.definitionCode).name}`
          });
        }
        for (const target of selfAlphas) {
          if (target.instanceId === attackerId || target.cannotBeAttackedThisTurn) continue;
          moves.push({
            move: {
              type: 'DECLARE_ATTACK',
              attackerInstanceId: attackerId,
              targetInstanceId: target.instanceId
            },
            label: `Attack own ${getCardDefinition(target.definitionCode).name}`
          });
        }
        if (attacker.mustAttackThisTurn && attacker.attackedCountThisTurn === 0 && pushedAttackForUnit) {
          hasMandatoryPendingAttack = true;
        }
      }
      if (hasMandatoryPendingAttack) {
        appendAlignerMovesForView(view, moves);
        return moves;
      }
    }

    appendAlignerMovesForView(view, moves);
    moves.push({ move: { type: 'ADVANCE_PHASE' }, label: 'Enter Respite Phase' });
    return moves;
  }

  moves.push({ move: { type: 'ADVANCE_PHASE' }, label: 'Advance Phase' });
  return moves;
}

/**
 * AI 2.0 entry point operating strictly on a sanitized PlayerView.
 * Uses sanitized determinization, full engine move coverage with pruning,
 * remaining-deck ladder evaluation, and multi-step turn Beam Search.
 */
export function chooseAIMove(view: PlayerView, options?: AiMoveOptions): Move {
  return chooseAIMoveWithPlanner(view, options);
}

/**
 * Legacy v1 heuristic waterfall kept for reference/fallback.
 */
export function chooseAIMoveLegacy(view: PlayerView): Move {
  const legal = getLegalMovesForView(view);
  if (legal.length === 0) {
    return { type: 'PASS_PRIORITY' };
  }

  if (view.phase === 'TURN_0') {
    const goFirst = legal.find(
      (d) => d.move.type === 'CHOOSE_FIRST_PLAYER' && d.move.firstPlayer === view.viewerId
    );
    return goFirst ? goFirst.move : legal[0]!.move;
  }

  if (view.priority.kind === 'DISCARD_TO_LIMIT') {
    return legal[0]!.move;
  }

  if (view.priority.kind === 'TRIGGER_WINDOW') {
    const promptMoves = legal.filter((d) => d.move.type === 'RESOLVE_PENDING_PROMPT');
    if (promptMoves.length > 0) {
      if (view.pendingPrompt?.kind === 'OPTIONAL_DRAW' && view.self.deck.length <= 1) {
        return { type: 'PASS_PRIORITY' };
      }
      if (view.pendingPrompt?.kind === 'OPTIONAL_REROLL') {
        const isOwnTurn = view.turnPlayer === view.viewerId;
        const shouldReroll = isOwnTurn
          ? view.dice.blueValue <= 2 || view.dice.redValue >= 5
          : view.dice.blueValue >= 4 && view.dice.redValue <= 3;
        return shouldReroll ? promptMoves[0]!.move : { type: 'PASS_PRIORITY' };
      }
      if (view.pendingPrompt?.kind === 'ADD_FROM_DECK') {
        if (view.pendingPrompt.optional && view.self.deck.length <= 4) {
          return { type: 'PASS_PRIORITY' };
        }
        const colNext = new Set(view.self.columns.map((c) => getColumnTopLevel(view, c.cards) + 1));
        const starter = promptMoves.find((d) => {
          if (d.move.type !== 'RESOLVE_PENDING_PROMPT' || !d.move.cardInstanceId) return false;
          const lv = getCardDefinition(view.searchableDeckCards[d.move.cardInstanceId]!.definitionCode).level ?? 0;
          return colNext.has(lv) || lv === 1;
        });
        if (starter) return starter.move;
      }
      if (view.pendingPrompt?.kind === 'ADD_FROM_ARK') {
        const colNext = new Set(view.self.columns.map((c) => getColumnTopLevel(view, c.cards) + 1));
        const scored = [...promptMoves].sort((a, b) => {
          const idA = a.move.type === 'RESOLVE_PENDING_PROMPT' ? a.move.cardInstanceId : undefined;
          const idB = b.move.type === 'RESOLVE_PENDING_PROMPT' ? b.move.cardInstanceId : undefined;
          const score = (id?: string): number => {
            if (!id) return -1;
            const inst = view.visibleCards[id];
            if (!inst) return -1;
            const def = getCardDefinition(inst.definitionCode);
            const curveBonus = def.category === 'HERO' && def.level !== null && colNext.has(def.level) ? 100 : 0;
            return curveBonus + evaluateKeepPriority(view, id, false);
          };
          return score(idB) - score(idA);
        });
        return scored[0]!.move;
      }
      if (view.pendingPrompt?.kind === 'SHUFFLE_FROM_ARK') {
        const scored = [...promptMoves].sort((a, b) => {
          const idA = a.move.type === 'RESOLVE_PENDING_PROMPT' ? a.move.cardInstanceId : undefined;
          const idB = b.move.type === 'RESOLVE_PENDING_PROMPT' ? b.move.cardInstanceId : undefined;
          const score = (id?: string): number => {
            if (!id) return -1;
            const inst = view.visibleCards[id];
            if (!inst) return -1;
            const def = getCardDefinition(inst.definitionCode);
            if (def.category === 'POWER_UP') return 60;
            if (def.category === 'HERO' && def.level !== null && def.level <= 4) return 50;
            if (def.category === 'ALIGNER') return 30;
            return 10;
          };
          return score(idB) - score(idA);
        });
        return scored[0]!.move;
      }
      if (view.pendingPrompt?.kind === 'REORDER_TOP_DECK') {
        const colNext = new Set(view.self.columns.map((c) => getColumnTopLevel(view, c.cards) + 1));
        const scored = [...promptMoves].sort((a, b) => {
          const idA = a.move.type === 'RESOLVE_PENDING_PROMPT' ? a.move.cardInstanceId : undefined;
          const idB = b.move.type === 'RESOLVE_PENDING_PROMPT' ? b.move.cardInstanceId : undefined;
          const score = (id?: string): number => {
            if (!id) return -1;
            const inst = view.searchableDeckCards[id] ?? view.visibleCards[id];
            if (!inst) return -1;
            const def = getCardDefinition(inst.definitionCode);
            if (def.category === 'HERO' && def.level !== null && colNext.has(def.level)) return 100;
            if (def.category === 'HERO' && def.level !== null && def.level <= 3) return 60 - def.level;
            if (def.category === 'POWER_UP') return 40;
            return 20;
          };
          return score(idB) - score(idA);
        });
        return scored[0]!.move;
      }
      return promptMoves[0]!.move;
    }
    return { type: 'PASS_PRIORITY' };
  }

  if (view.sequence.active) {
    // Negate opponent Power-up/Aligner with Veto Power if possible
    const last = view.sequence.entries[view.sequence.entries.length - 1];
    if (last && last.activatingPlayerId !== view.viewerId) {
      const veto = legal.find(
        (d) =>
          d.move.type === 'ACTIVATE_POWER_AREA_CARD' &&
          getCardDefinition(view.visibleCards[d.move.cardInstanceId]!.definitionCode).code === 'MAWIEN0030'
      );
      if (veto) return veto.move;
    }
    return { type: 'PASS_PRIORITY' };
  }

  if (view.priority.kind !== 'NONE') {
    // Opponent-turn recovery via Hero's Map when holding PHASE_TRANSITION on empty Columns during Respite
    if (
      view.turnPlayer !== view.viewerId &&
      view.priority.kind === 'PHASE_TRANSITION' &&
      view.phase === 'RESPITE' &&
      view.self.columns.every((c) => c.cards.length === 0)
    ) {
      const smartMap = pickBestMapRecoveryMove(view, legal);
      if (smartMap) return smartMap.move;
    }
    return { type: 'PASS_PRIORITY' };
  }

  // Always roll dice in DICE phase
  const roll = legal.find((d) => d.move.type === 'ROLL_DICE');
  if (roll) return roll.move;

  // In DICE phase post-roll, consider Paths of Destiny reroll if stuck with Red >= 5 and no Unicorn's Gift
  if (view.phase === 'DICE' && view.dice.rolledThisTurn && view.dice.redValue >= 5) {
    const hasUnicorn = view.self.hand.some((id) => view.visibleCards[id]?.definitionCode === 'MAWIEN0031');
    if (!hasUnicorn) {
      const paths = legal.find(
        (d) =>
          d.move.type === 'ACTIVATE_POWER_AREA_CARD' &&
          view.visibleCards[d.move.cardInstanceId]?.definitionCode === 'MAWIEN0033'
      );
      if (paths) return paths.move;
    }
  }

  // Repair discontinuous columns immediately
  const repair = legal.find((d) => d.move.type === 'REPAIR_COLUMN');
  if (repair) return repair.move;

  // Proactively use Apprentice Mage (MAWIEN0001) Hand Skill in Invocation/Respite:
  // free +1 Lv1 Celtic Hero from deck + optional ±1 die alignment (Red -1 if needed, else Blue +1).
  if (view.phase === 'INVOCATION' || view.phase === 'RESPITE') {
    const apprenticeMoves = legal.filter(
      (d) =>
        d.move.type === 'ACTIVATE_HERO_SKILL' &&
        view.visibleCards[d.move.cardInstanceId]?.definitionCode === 'MAWIEN0001'
    );
    if (apprenticeMoves.length > 0) {
      if (!view.dice.redLimitCleared && view.dice.redValue > 1) {
        const redMinus = apprenticeMoves.find(
          (d) => d.move.type === 'ACTIVATE_HERO_SKILL' && d.move.targets?.dieTarget === 'RED' && d.move.targets?.dieDelta === -1
        );
        if (redMinus) return redMinus.move;
      }
      const bluePlus = apprenticeMoves.find(
        (d) => d.move.type === 'ACTIVATE_HERO_SKILL' && d.move.targets?.dieTarget === 'BLUE' && d.move.targets?.dieDelta === 1
      );
      return (bluePlus ?? apprenticeMoves[0]!).move;
    }
  }

  // Pre-invocation setup Power-ups (Mage's Word draws per invoke, Harnessing Chance locks attacks, etc.)
  if (view.phase === 'INVOCATION' || view.phase === 'RESPITE') {
    const setupPriorityCodes = [
      'MAWIEN0015', // Mage's Word: draw 1 per Hero invoked this turn (must play BEFORE invoking!)
      'MAWIEN0020', // Harnessing Chance: if Alphas have no Skill, opp cannot attack
      'KEFLAT0014', // Compound Protocol
      'AMFOIT0008' // Amazonica Order
    ];
    for (const code of setupPriorityCodes) {
      const setupMove = legal.find(
        (d) =>
          d.move.type === 'ACTIVATE_POWER_AREA_CARD' &&
          view.visibleCards[d.move.cardInstanceId]?.definitionCode === code
      );
      if (setupMove) return setupMove.move;
    }

    if (view.self.deck.length <= 12) {
      for (const code of ['DEMICR0024', 'DEMICR0022'] as const) {
        const recycleMove = legal.find(
          (d) =>
            d.move.type === 'ACTIVATE_POWER_AREA_CARD' &&
            view.visibleCards[d.move.cardInstanceId]?.definitionCode === code
        );
        if (recycleMove) return recycleMove.move;
      }
    }
  }

  // Prefer invoking highest resulting column level (wins immediately on Lv8)
  const invocations = legal.filter((d) => d.move.type === 'INVOKE_HERO');
  if (invocations.length > 0) {
    invocations.sort((a, b) => {
      const ma = a.move as Extract<Move, { type: 'INVOKE_HERO' }>;
      const mb = b.move as Extract<Move, { type: 'INVOKE_HERO' }>;
      const lvA = getCardDefinition(view.visibleCards[ma.cardInstanceId]!.definitionCode).level ?? 0;
      const lvB = getCardDefinition(view.visibleCards[mb.cardInstanceId]!.definitionCode).level ?? 0;
      return lvB - lvA;
    });

    const bestInvoke = invocations[0]!.move as Extract<Move, { type: 'INVOKE_HERO' }>;
    const bestLv = getCardDefinition(view.visibleCards[bestInvoke.cardInstanceId]!.definitionCode).level ?? 0;
    const oppMaxForce = Math.max(
      0,
      ...view.opponent.columns.map((c) => {
        const a = c.cards[c.cards.length - 1];
        return a ? getViewEffectiveForce(view, a) : 0;
      })
    );
    const hasFollowUpLv2 = view.self.hand.some(
      (id) => getCardDefinition(view.visibleCards[id]!.definitionCode).level === 2
    );

    // If best invocation is just a lone weak Lv1 while opponent threatens strongly, try economy/Map first
    if (bestLv === 1 && oppMaxForce >= 20 && !hasFollowUpLv2 && (view.phase === 'INVOCATION' || view.phase === 'RESPITE')) {
      const drawSearchCodes = [
        'MAWIEN0025',
        'MAWIEN0026',
        'MAWIEN0029',
        'GLHEIT0035',
        'GLHEIT0038',
        'AMFOIT0018',
        'KEFLAT0017',
        'KEFLAT0022',
        'TAKENE0017',
        'TAKENE0022',
        'DEMICR0017',
        'DEMICR0023'
      ];
      for (const code of drawSearchCodes) {
        const found = legal.find(
          (d) =>
            d.move.type === 'ACTIVATE_POWER_AREA_CARD' &&
            view.visibleCards[d.move.cardInstanceId]?.definitionCode === code
        );
        if (found) return found.move;
      }
      const smartMap = pickBestMapRecoveryMove(view, legal);
      if (smartMap) return smartMap.move;
    }

    return bestInvoke;
  }

  // Strictly directional Red-die improvement when blocked in Invocation/Respite (never flip 2 -> 5 or raise Red!)
  if ((view.phase === 'INVOCATION' || view.phase === 'RESPITE') && !view.dice.redLimitCleared && view.dice.redValue > 1) {
    const scoredRedFixes = legal
      .map((d) => ({ d, score: scoreRedFixMove(view, d) }))
      .filter((x) => x.score > 0)
      .sort((a, b) => b.score - a.score);
    if (scoredRedFixes[0]) {
      return scoredRedFixes[0].d.move;
    }
  }

  // Recovery plays when no direct Invocation exists
  if (view.phase === 'INVOCATION' || view.phase === 'RESPITE') {
    const recoveryOrder = [
      'GLHEIT0035',
      'MAWIEN0025',
      'MAWIEN0001',
      'MAWIEN0002',
      'MAWIEN0021',
      'MAWIEN0022',
      'MAWIEN0023',
      'MAWIEN0024',
      'MAWIEN0026',
      'MAWIEN0027',
      'MAWIEN0028',
      'MAWIEN0029',
      'GLHEIT0038',
      'AMFOIT0018',
      'TAKENE0017',
      'TAKENE0022',
      'KEFLAT0013',
      'KEFLAT0017',
      'KEFLAT0022',
      'DEMICR0017',
      'DEMICR0022',
      'DEMICR0023'
    ];
    for (const code of recoveryOrder) {
      const found = legal.find(
        (d) =>
          (d.move.type === 'ACTIVATE_POWER_AREA_CARD' || d.move.type === 'ACTIVATE_HERO_SKILL') &&
          view.visibleCards[d.move.cardInstanceId]?.definitionCode === code
      );
      if (found) return found.move;
    }

    const emptyCols = view.self.columns.every((c) => c.cards.length === 0);
    if (emptyCols || view.self.hand.length <= 4) {
      const smartMap = pickBestMapRecoveryMove(view, legal);
      if (smartMap) return smartMap.move;
    }
  }

  // In Battle Phase, attack only when strictly winning Force comparison and defender can be attacked
  if (view.phase === 'BATTLE') {
    const winningAttacks = legal.filter((d) => {
      if (d.move.type !== 'DECLARE_ATTACK') return false;
      const defInst = view.visibleCards[d.move.targetInstanceId];
      if (!defInst || defInst.commanderId === view.viewerId || defInst.cannotBeAttackedThisTurn) return false;
      if (defInst && !defInst.skillsNegatedUntilTurnEnd && getCardDefinition(defInst.definitionCode).code === 'GLHEIT0011') {
        return false; // Don't futilely slam into unnegated Dweller of the Depths
      }
      const atkForce = getViewEffectiveForce(view, d.move.attackerInstanceId);
      const defForce = getViewEffectiveForce(view, d.move.targetInstanceId);
      return atkForce > defForce;
    });
    if (winningAttacks.length > 0) {
      return winningAttacks[0]!.move;
    }
  }

  const adv = legal.find((d) => d.move.type === 'ADVANCE_PHASE');
  if (adv) return adv.move;

  return legal[0]!.move;
}
