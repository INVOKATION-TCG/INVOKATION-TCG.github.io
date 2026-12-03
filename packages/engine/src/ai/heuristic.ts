import { getCardDefinition } from '../data/catalog.js';
import type {
  CardInstance,
  ColumnIndex,
  LegalMoveDescriptor,
  MapPathId,
  Move,
  PlayerView,
  PowerSlotIndex
} from '../types.js';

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
      const discardId = otherIds[0]!;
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
    }
  }
}

/**
 * Generates legal moves strictly from a sanitized PlayerView.
 */
export function getLegalMovesForView(view: PlayerView): LegalMoveDescriptor[] {
  if (view.winner !== null) return [];
  const pid = view.viewerId;
  const moves: LegalMoveDescriptor[] = [];

  // Discard to 11 limit at End of Turn
  if (view.priority.kind === 'DISCARD_TO_LIMIT' && view.priority.holder === pid) {
    const excess = view.self.hand.length - 11;
    if (excess > 0) {
      moves.push({
        move: { type: 'DISCARD_CARDS', cardInstanceIds: view.self.hand.slice(0, excess) },
        label: `Discard ${excess} excess card(s)`
      });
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

    // Aligners & Non-targeted Power-ups (Rulebook 2.3 & 3.3 Table 1)
    appendAlignerMovesForView(view, moves);
    for (const cardId of view.self.hand) {
      const inst = view.visibleCards[cardId];
      if (!inst) continue;
      const def = getCardDefinition(inst.definitionCode);
      if (def.code === 'MAWIEN0029') {
        moves.push({
          move: {
            type: 'ACTIVATE_POWER_AREA_CARD',
            cardInstanceId: cardId,
            slotIndex: 0
          },
          label: `Activate ${def.name}`
        });
      }
    }

    // Hero's Map Paths (q1 Warrior, q2 Merchant, q3 Herald, q4 Mage — Rulebook 2.4)
    const emptyCols = view.self.columns.every((c) => c.cards.length === 0);
    const maxMap = emptyCols ? 2 : 1;
    if (view.self.mapPathsUsedThisTurn < maxMap) {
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
          const inst = view.visibleCards[id];
          if (!inst) continue;
          const def = getCardDefinition(inst.definitionCode);
          moves.push({
            move: { type: 'ACTIVATE_MAP_PATH', pathId: 'MAGE' as MapPathId, targetInstanceId: id },
            label: `Map (q4): Mage Path → ${def.name}`
          });
        }
      }
    }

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

    if (!view.self.cannotAttackRestOfTurn && oppAlphas.length > 0) {
      for (const col of view.self.columns) {
        if (col.cards.length === 0) continue;
        const attackerId = col.cards[col.cards.length - 1]!;
        const attacker = view.visibleCards[attackerId];
        if (!attacker || !attacker.wasAlphaAtBattleStart || attacker.cannotAttackThisTurn) continue;
        const maxAtk = attacker.attachedPowerUpIds.length > 0 ? 2 : 1;
        if (attacker.attackedCountThisTurn >= maxAtk) continue;

        for (const target of oppAlphas) {
          moves.push({
            move: {
              type: 'DECLARE_ATTACK',
              attackerInstanceId: attackerId,
              targetInstanceId: target.instanceId
            },
            label: `Attack ${getCardDefinition(target.definitionCode).name}`
          });
        }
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
 * Basic heuristic AI operating strictly on a sanitized PlayerView.
 */
export function chooseAIMove(view: PlayerView): Move {
  const legal = getLegalMovesForView(view);
  if (legal.length === 0) {
    return { type: 'PASS_PRIORITY' };
  }

  if (view.priority.kind === 'DISCARD_TO_LIMIT') {
    return legal[0]!.move;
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
    return { type: 'PASS_PRIORITY' };
  }

  // Always roll dice in DICE phase
  const roll = legal.find((d) => d.move.type === 'ROLL_DICE');
  if (roll) return roll.move;

  // Repair discontinuous columns immediately
  const repair = legal.find((d) => d.move.type === 'REPAIR_COLUMN');
  if (repair) return repair.move;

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
    return invocations[0]!.move;
  }

  // If blocked in Invocation by Red Die > 1 and no invocations available, use Red Aligner or Warrior's Map
  if (view.phase === 'INVOCATION' && !view.dice.redLimitCleared && view.dice.redValue > 1) {
    const redFix = legal.find(
      (d) =>
        d.move.type === 'ACTIVATE_POWER_AREA_CARD' &&
        (d.move.targets?.dieTarget === 'RED' ||
          getCardDefinition(view.visibleCards[d.move.cardInstanceId]!.definitionCode).code === 'GLHEIT0018')
    );
    if (redFix) return redFix.move;
  }

  if (view.phase === 'INVOCATION') {
    const mapMove = legal.find((d) => d.move.type === 'ACTIVATE_MAP_PATH');
    if (mapMove && view.self.columns.every((c) => c.cards.length === 0)) {
      return mapMove.move;
    }
  }

  // In Battle Phase, attack only when strictly winning Force comparison
  if (view.phase === 'BATTLE') {
    const winningAttacks = legal.filter((d) => {
      if (d.move.type !== 'DECLARE_ATTACK') return false;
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
