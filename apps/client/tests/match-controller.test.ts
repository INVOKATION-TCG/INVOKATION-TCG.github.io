import { getCardDefinition } from '@invokation/engine';
import { describe, expect, it, vi } from 'vitest';
import { ClientMatchController } from '../src/state/match-controller.js';

describe('ClientMatchController', () => {
  it('starts a match with sanitized PlayerView, default bluff=true, and toggles Bluff Mode live', () => {
    const controller = new ClientMatchController({ aiDelayMs: 0 });
    controller.setDeckSelection('gladiators-heart', 'mages-wisdom');
    controller.startMatch(100);

    let snap = controller.getSnapshot();
    expect(snap.screen).toBe('MATCH');
    expect(snap.bluffEnabled).toBe(true);
    expect(snap.humanView).not.toBeNull();
    expect(snap.humanView!.self.hand).toHaveLength(8);
    expect('hand' in snap.humanView!.opponent).toBe(false);

    controller.toggleBluffMode();
    controller.toggleBluffMode();
    controller.toggleBluffMode();
    snap = controller.getSnapshot();
    expect(snap.bluffEnabled).toBe(false);
    expect(snap.humanView!.bluffMode.p1).toBe(false);
    const seqs = snap.log.map((l) => l.seq);
    expect(new Set(seqs).size).toBe(seqs.length);

    controller.dispose();
  });

  it('plays through AI turns and human Roll Dice without leaking opponent cards', () => {
    const controller = new ClientMatchController({ aiDelayMs: 0 });
    controller.startMatch(202);

    // Toggle bluff off to streamline AI-opponent priority windows
    controller.toggleBluffMode();
    let snap = controller.getSnapshot();

    // Advance AI if AI started first
    let guard = 0;
    while (snap.humanView!.winner === null && snap.aiThinking && guard < 100) {
      controller.stepAiOnce();
      snap = controller.getSnapshot();
      guard++;
    }

    if (snap.humanView!.winner === null && snap.humanView!.phase === 'DICE' && !snap.humanView!.dice.rolledThisTurn) {
      controller.rollDice();
      snap = controller.getSnapshot();
      expect(snap.humanView!.dice.rolledThisTurn).toBe(true);
      expect(snap.humanView!.self.hand.length).toBeGreaterThanOrEqual(9);
    }

    controller.dispose();
  });

  it('opens SELECT_COLUMN when selecting an invokable Hero in hand and executes invocation', () => {
    const controller = new ClientMatchController({ aiDelayMs: 0 });
    controller.setDeckSelection('gladiators-heart', 'mages-wisdom');
    controller.startMatch(303);
    controller.toggleBluffMode();

    let snap = controller.getSnapshot();
    let guard = 0;
    while (snap.humanView!.winner === null && snap.aiThinking && guard < 100) {
      controller.stepAiOnce();
      snap = controller.getSnapshot();
      guard++;
    }

    if (snap.humanView!.phase === 'DICE' && !snap.humanView!.dice.rolledThisTurn) {
      controller.rollDice();
      snap = controller.getSnapshot();
    }
    if (snap.humanView!.priority.kind !== 'NONE') {
      controller.passPriority();
      snap = controller.getSnapshot();
    }
    if (snap.humanView!.phase === 'DICE') {
      controller.advancePhase();
      snap = controller.getSnapshot();
      while (snap.aiThinking) {
        controller.stepAiOnce();
        snap = controller.getSnapshot();
      }
    }

    const invokeMove = snap.humanLegalMoves.find((d) => d.move.type === 'INVOKE_HERO');
    if (invokeMove && invokeMove.move.type === 'INVOKE_HERO') {
      controller.selectHandOrArenaCard(invokeMove.move.cardInstanceId);
      snap = controller.getSnapshot();
      expect(snap.selection.kind).toBe('SELECT_COLUMN');
      controller.selectColumn(invokeMove.move.columnIndex);
      snap = controller.getSnapshot();
      expect(snap.selection.kind).toBe('IDLE');
      expect(snap.humanView!.self.columns[invokeMove.move.columnIndex].cards).toContain(
        invokeMove.move.cardInstanceId
      );
    }

    controller.dispose();
  });

  it('produces distinct target labels for multi-target cards like Merchant of Corinth and executes dispatchExplicitMove cleanly', () => {
    const controller = new ClientMatchController({ aiDelayMs: 0 });
    controller.setDeckSelection('mages-wisdom', 'gladiators-heart');
    controller.startMatch(777);
    controller.toggleBluffMode();

    let snap = controller.getSnapshot();
    let guard = 0;
    while (snap.humanView!.winner === null && snap.aiThinking && guard < 100) {
      controller.stepAiOnce();
      snap = controller.getSnapshot();
      guard++;
    }

    // Look for Merchant of Corinth or any multi-option Power-up/Aligner in legal moves
    const firstPower = snap.humanLegalMoves.find(
      (x) => x.move.type === 'ACTIVATE_POWER_AREA_CARD'
    );
    const firstCardId =
      firstPower && firstPower.move.type === 'ACTIVATE_POWER_AREA_CARD'
        ? firstPower.move.cardInstanceId
        : null;
    const multi = firstCardId
      ? snap.humanLegalMoves.filter(
          (d) =>
            d.move.type === 'ACTIVATE_POWER_AREA_CARD' &&
            d.move.cardInstanceId === firstCardId
        )
      : [];
    if (multi.length > 1) {
      const labels = multi.map((m) => m.label);
      expect(labels.every((l) => l.length > 0)).toBe(true);
      controller.dispatchExplicitMove(multi[0]!.move);
      const after = controller.getSnapshot();
      expect(after.errorMessage).toBeNull();
      expect(after.selection.kind).toBe('IDLE');
    }

    controller.dispose();
  });

  it('opens SELECT_CARD_POOL for Apprentice Mage deck search with two-step die alignment & step-back', () => {
    const controller = new ClientMatchController({ aiDelayMs: 0 });
    controller.setDeckSelection('mages-wisdom', 'gladiators-heart');
    let found = false;

    for (let seed = 10; seed <= 40; seed++) {
      controller.startMatch(seed);
      controller.toggleBluffMode();
      let snap = controller.getSnapshot();
      let guard = 0;
      while (snap.humanView!.winner === null && snap.aiThinking && guard < 100) {
        controller.stepAiOnce();
        snap = controller.getSnapshot();
        guard++;
      }
      if (snap.humanView!.phase === 'DICE' && !snap.humanView!.dice.rolledThisTurn) {
        controller.rollDice();
        snap = controller.getSnapshot();
      }
      if (snap.humanView!.priority.kind !== 'NONE') {
        controller.passPriority();
        snap = controller.getSnapshot();
      }
      if (snap.humanView!.phase === 'DICE') {
        controller.advancePhase();
        snap = controller.getSnapshot();
        while (snap.aiThinking) {
          controller.stepAiOnce();
          snap = controller.getSnapshot();
        }
      }

      const appMove = snap.humanLegalMoves.find(
        (d) => d.move.type === 'ACTIVATE_HERO_SKILL' && d.move.cardInstanceId && snap.humanView!.self.hand.includes(d.move.cardInstanceId)
      );
      if (!appMove || appMove.move.type !== 'ACTIVATE_HERO_SKILL') continue;

      const cardId = appMove.move.cardInstanceId;
      controller.selectHandOrArenaCard(cardId);
      snap = controller.getSnapshot();
      if (snap.selection.kind !== 'SELECT_CARD_POOL') {
        controller.cancelSelection();
        continue;
      }

      found = true;
      expect(snap.selection.sourceZone).toBe('DECK');
      expect(snap.selection.cardInstanceIds.length).toBeGreaterThanOrEqual(2);
      const pickedId = snap.selection.cardInstanceIds[snap.selection.cardInstanceIds.length - 1]!;
      expect(snap.humanView!.searchableDeckCards[pickedId]).toBeDefined();

      controller.pickCardFromPool(pickedId);
      snap = controller.getSnapshot();
      expect(snap.selection.kind).toBe('SELECT_EFFECT_TARGET');
      if (snap.selection.kind === 'SELECT_EFFECT_TARGET') {
        expect(snap.selection.options.length).toBeGreaterThanOrEqual(4);
        controller.stepBackSelection();
        expect(controller.getSnapshot().selection.kind).toBe('SELECT_CARD_POOL');

        controller.pickCardFromPool(pickedId);
        const targetSnap = controller.getSnapshot();
        if (targetSnap.selection.kind === 'SELECT_EFFECT_TARGET') {
          controller.chooseEffectOption(targetSnap.selection.options[0]!);
          if (controller.getSnapshot().humanView!.priority.kind !== 'NONE') {
            // PASS if needed
          }
          expect(controller.getSnapshot().errorMessage).toBeNull();
        }
      }
      break;
    }

    expect(found).toBe(true);
    controller.dispose();
  });

  it("opens SELECT_CARD_POOL for both Turn 1 Map Paths (q1 Warrior & q2 Merchant) and adds the picked card", () => {
    const controller = new ClientMatchController({ aiDelayMs: 0 });
    controller.setDeckSelection('mages-wisdom', 'gladiators-heart');
    controller.startMatch(415);
    controller.toggleBluffMode();

    let snap = controller.getSnapshot();
    let guard = 0;
    while (snap.humanView!.winner === null && snap.aiThinking && guard < 100) {
      controller.stepAiOnce();
      snap = controller.getSnapshot();
      guard++;
    }
    if (snap.humanView!.phase === 'DICE' && !snap.humanView!.dice.rolledThisTurn) {
      controller.rollDice();
      snap = controller.getSnapshot();
    }
    if (snap.humanView!.priority.kind !== 'NONE') {
      controller.passPriority();
      snap = controller.getSnapshot();
    }
    if (snap.humanView!.phase === 'DICE') {
      controller.advancePhase();
      snap = controller.getSnapshot();
      while (snap.aiThinking) {
        controller.stepAiOnce();
        snap = controller.getSnapshot();
      }
    }

    // Merchant Path (q2) opens visual Deck pool
    controller.selectMapPath('MERCHANT');
    snap = controller.getSnapshot();
    expect(snap.selection.kind).toBe('SELECT_CARD_POOL');
    if (snap.selection.kind === 'SELECT_CARD_POOL') {
      expect(snap.selection.sourceZone).toBe('DECK');
      expect(snap.selection.cardInstanceIds.length).toBeGreaterThan(1);
      const pickedMerchant = snap.selection.cardInstanceIds[0]!;
      expect(snap.humanView!.searchableDeckCards[pickedMerchant]).toBeDefined();
      controller.pickCardFromPool(pickedMerchant);
      while (controller.getSnapshot().aiThinking) controller.stepAiOnce();
      expect(controller.getSnapshot().humanView!.self.hand).toContain(pickedMerchant);
    }

    // Warrior's Path (q1) MUST still be available while all 3 Columns are empty
    controller.selectMapPath('WARRIOR');
    snap = controller.getSnapshot();
    expect(snap.selection.kind).toBe('SELECT_CARD_POOL');
    if (snap.selection.kind === 'SELECT_CARD_POOL') {
      expect(snap.selection.sourceZone).toBe('DECK');
      expect(snap.selection.cardInstanceIds.length).toBeGreaterThan(1);
      const pickedWarrior = snap.selection.cardInstanceIds[snap.selection.cardInstanceIds.length - 1]!;
      controller.pickCardFromPool(pickedWarrior);
      while (controller.getSnapshot().aiThinking) controller.stepAiOnce();
      expect(controller.getSnapshot().humanView!.self.hand).toContain(pickedWarrior);
    }

    controller.dispose();
  });

  it('activates Trident of Alignment in Invocation Phase with visual discard selection -> ±3 -> Power Slot', () => {
    const controller = new ClientMatchController({ aiDelayMs: 0 });
    controller.setDeckSelection('mages-wisdom', 'gladiators-heart');
    let tested = false;

    for (let seed = 1; seed <= 40; seed++) {
      controller.startMatch(seed);
      controller.toggleBluffMode();
      let snap = controller.getSnapshot();
      let guard = 0;
      while (snap.humanView!.winner === null && snap.aiThinking && guard < 100) {
        controller.stepAiOnce();
        snap = controller.getSnapshot();
        guard++;
      }
      if (snap.humanView!.phase === 'DICE' && !snap.humanView!.dice.rolledThisTurn) {
        controller.rollDice();
        snap = controller.getSnapshot();
      }
      if (snap.humanView!.priority.kind !== 'NONE') {
        controller.passPriority();
        snap = controller.getSnapshot();
      }
      if (snap.humanView!.phase === 'DICE') {
        controller.advancePhase();
        snap = controller.getSnapshot();
        while (snap.aiThinking) {
          controller.stepAiOnce();
          snap = controller.getSnapshot();
        }
      }

      const tridentMove = snap.humanLegalMoves.find(
        (d) => d.move.type === 'ACTIVATE_POWER_AREA_CARD' && d.label.includes('Trident of Alignment')
      );
      if (!tridentMove || tridentMove.move.type !== 'ACTIVATE_POWER_AREA_CARD') continue;

      tested = true;
      const tridentId = tridentMove.move.cardInstanceId;
      controller.selectHandOrArenaCard(tridentId);
      snap = controller.getSnapshot();
      expect(snap.selection.kind).toBe('SELECT_CARD_POOL');
      if (snap.selection.kind === 'SELECT_CARD_POOL') {
        expect(snap.selection.sourceZone).toBe('HAND');
        const discardId = snap.selection.cardInstanceIds[0]!;
        controller.pickCardFromPool(discardId);
        snap = controller.getSnapshot();
        expect(snap.selection.kind).toBe('SELECT_EFFECT_TARGET');
        if (snap.selection.kind === 'SELECT_EFFECT_TARGET') {
          expect(snap.selection.options).toHaveLength(4);
          controller.chooseEffectOption(snap.selection.options[0]!);
          snap = controller.getSnapshot();
          expect(snap.selection.kind).toBe('SELECT_POWER_SLOT');
          controller.selectPowerSlot(0);
          let seqGuard = 0;
          while (
            (controller.getSnapshot().aiThinking ||
              controller.getSnapshot().humanView!.sequence.active) &&
            seqGuard < 20
          ) {
            if (controller.getSnapshot().aiThinking) {
              controller.stepAiOnce();
            } else {
              controller.passPriority();
            }
            seqGuard++;
          }
          expect(controller.getSnapshot().errorMessage).toBeNull();
          expect(controller.getSnapshot().humanView!.self.ark).toContain(discardId);
        }
      }
      break;
    }

    expect(tested).toBe(true);
    controller.dispose();
  });

  it('US2 & Accessibility: enlarges SELECT_CARD_POOL cards via previewPoolCard and toggles accessibilityEnabled across menu & match', () => {
    const controller = new ClientMatchController({ aiDelayMs: 0 });
    expect(controller.getSnapshot().selectedPlayerDeckId).toBe('gladiators-heart');
    expect(controller.getSnapshot().selectedAiDeckId).toBe('mages-wisdom');
    expect(controller.getSnapshot().accessibilityEnabled).toBe(true);

    controller.toggleAccessibilityMode();
    expect(controller.getSnapshot().accessibilityEnabled).toBe(false);
    controller.toggleAccessibilityMode();
    expect(controller.getSnapshot().accessibilityEnabled).toBe(true);

    controller.startMatch(601);
    controller.toggleBluffMode();
    let snap = controller.getSnapshot();
    let guard = 0;
    while (snap.humanView!.winner === null && snap.aiThinking && guard < 100) {
      controller.stepAiOnce();
      snap = controller.getSnapshot();
      guard++;
    }
    if (snap.humanView!.phase === 'DICE' && !snap.humanView!.dice.rolledThisTurn) {
      controller.rollDice();
      snap = controller.getSnapshot();
    }
    if (snap.humanView!.priority.kind !== 'NONE') {
      controller.passPriority();
      snap = controller.getSnapshot();
    }

    // Accessibility state persists inside active match & across returnToMenu()
    controller.toggleAccessibilityMode();
    expect(controller.getSnapshot().accessibilityEnabled).toBe(false);
    expect(controller.getSnapshot().humanView!.phase).toBe('DICE');

    controller.advancePhase();
    while (controller.getSnapshot().aiThinking) controller.stepAiOnce();
    expect(controller.getSnapshot().humanView!.phase).toBe('INVOCATION');

    // US2: Merchant Path -> previewPoolCard -> stepBackSelection -> re-preview -> confirmPoolCardPreview
    controller.selectMapPath('MERCHANT');
    snap = controller.getSnapshot();
    expect(snap.selection.kind).toBe('SELECT_CARD_POOL');
    if (snap.selection.kind === 'SELECT_CARD_POOL') {
      const targetId = snap.selection.cardInstanceIds[0]!;
      controller.previewPoolCard(targetId);
      snap = controller.getSnapshot();
      expect(snap.selection.kind).toBe('SELECT_CARD_POOL');
      if (snap.selection.kind === 'SELECT_CARD_POOL') {
        expect(snap.selection.previewCardId).toBe(targetId);
      }
      expect(snap.humanView!.self.hand).not.toContain(targetId);

      // Step back restores grid without mutating state
      controller.stepBackSelection();
      snap = controller.getSnapshot();
      if (snap.selection.kind === 'SELECT_CARD_POOL') {
        expect(snap.selection.previewCardId).toBeUndefined();
      }
      expect(snap.humanView!.self.hand).not.toContain(targetId);

      // Preview & Confirm executes selection cleanly
      controller.previewPoolCard(targetId);
      controller.confirmPoolCardPreview();
      while (controller.getSnapshot().aiThinking) controller.stepAiOnce();
      expect(snap.humanView!.self.hand).not.toContain(targetId);
      expect(controller.getSnapshot().humanView!.self.hand).toContain(targetId);
    }

    controller.returnToMenu();
    expect(controller.getSnapshot().accessibilityEnabled).toBe(false);
    controller.toggleAccessibilityMode();
    expect(controller.getSnapshot().accessibilityEnabled).toBe(true);

    controller.dispose();
  });

  it('US1 & US6: allows Map activation on AI turn when holding priority, and keeps Dev AI Hand toggle strictly local without mutating PlayerView', () => {
    const controller = new ClientMatchController({ aiDelayMs: 0 });
    controller.setDeckSelection('gladiators-heart', 'mages-wisdom');
    // Pick a seed where p2 (AI) starts first with bluff=true so human holds priority on AI's turn!
    let foundOppTurnPriority = false;
    for (let seed = 1; seed <= 40; seed++) {
      controller.startMatch(seed);
      let snap = controller.getSnapshot();
      if (snap.humanView!.turnPlayer !== 'p2') continue;

      // Advance AI through PRE_ROLL -> ROLL_DICE -> AI passes/advances to INVOCATION -> p1 holds priority in INVOCATION
      let g = 0;
      while (snap.humanView!.winner === null && snap.humanView!.turnPlayer === 'p2' && g < 30) {
        const hv = snap.humanView!;
        const canOppMap = snap.humanLegalMoves.some((d) => d.move.type === 'ACTIVATE_MAP_PATH');
        if (canOppMap) {
          foundOppTurnPriority = true;
          controller.selectMapPath('WARRIOR');
          snap = controller.getSnapshot();
          expect(snap.selection.kind).toBe('SELECT_CARD_POOL');
          if (snap.selection.kind === 'SELECT_CARD_POOL') {
            const picked = snap.selection.cardInstanceIds[0]!;
            controller.previewPoolCard(picked);
            controller.confirmPoolCardPreview();
            expect(controller.getSnapshot().humanView!.self.hand).toContain(picked);
          }
          break;
        }
        if (snap.aiThinking) {
          controller.stepAiOnce();
        } else if (hv.priority.kind !== 'NONE') {
          controller.passPriority();
        } else {
          break;
        }
        snap = controller.getSnapshot();
        g++;
      }
      if (foundOppTurnPriority) break;
    }
    expect(foundOppTurnPriority).toBe(true);

    // US6: Dev AI Hand defaults to false and is gated behind DEV mode
    let snap = controller.getSnapshot();
    expect(snap.devRevealAiHand).toBe(false);
    expect(snap.devAiHandIds).toHaveLength(0);
    expect('hand' in snap.humanView!.opponent).toBe(false);

    controller.toggleDevRevealAiHand();
    expect(controller.getSnapshot().devRevealAiHand).toBe(false);

    controller.setPlayMode('DEV');
    snap = controller.getSnapshot();
    expect(snap.devRevealAiHand).toBe(true);
    expect(snap.devAiHandIds.length).toBe(snap.humanView!.opponent.handCount);
    expect('hand' in snap.humanView!.opponent).toBe(false);

    controller.toggleDevRevealAiHand();
    snap = controller.getSnapshot();
    expect(snap.devRevealAiHand).toBe(false);
    expect(snap.devAiHandIds).toHaveLength(0);

    controller.dispose();
  });

  it('preserves active match on returnToMenu() so Deck Menu can resume, and supports surrender()', () => {
    const controller = new ClientMatchController({ aiDelayMs: 0 });
    expect(controller.getSnapshot().hasActiveMatch).toBe(false);
    expect(controller.getSnapshot().matchSessionId).toBe(0);

    controller.startMatch(801);
    while (controller.getSnapshot().aiThinking) controller.stepAiOnce();
    const initialTurn = controller.getSnapshot().humanView!.turnNumber;
    const firstSessionId = controller.getSnapshot().matchSessionId;
    expect(firstSessionId).toBeGreaterThan(0);
    expect(controller.getSnapshot().hasActiveMatch).toBe(true);
    expect(controller.getSnapshot().screen).toBe('MATCH');

    // Opening Deck Menu keeps the active match paused
    controller.returnToMenu();
    let snap = controller.getSnapshot();
    expect(snap.screen).toBe('MENU');
    expect(snap.hasActiveMatch).toBe(true);
    expect(snap.humanView).toBeNull();
    expect(snap.matchSessionId).toBe(firstSessionId);

    // Resuming restores the exact match and session ID instead of re-dealing
    controller.resumeMatch();
    snap = controller.getSnapshot();
    expect(snap.screen).toBe('MATCH');
    expect(snap.hasActiveMatch).toBe(true);
    expect(snap.humanView!.turnNumber).toBe(initialTurn);
    expect(snap.matchSessionId).toBe(firstSessionId);

    // Starting another match increments matchSessionId
    controller.startMatch(802);
    expect(controller.getSnapshot().matchSessionId).toBeGreaterThan(firstSessionId);

    // Surrender ends match cleanly and disables resume after returning to menu
    controller.surrender();
    snap = controller.getSnapshot();
    expect(snap.humanView!.winner).toBe('p2');
    expect(snap.humanView!.winReason).toBe('SURRENDER');
    expect(snap.hasActiveMatch).toBe(false);

    controller.returnToMenu();
    expect(controller.getSnapshot().hasActiveMatch).toBe(false);

    controller.dispose();
  });

  it('opens SELECT_MULTI_CARDS picker for Gladiator Magnus Ippolito including himself', () => {
    const controller = new ClientMatchController({ aiDelayMs: 0 });
    controller.setDeckSelection('gladiators-heart', 'mages-wisdom');
    for (let seed = 1; seed <= 80; seed++) {
      controller.startMatch(seed);
      while (controller.getSnapshot().aiThinking) controller.stepAiOnce();
      let snap = controller.getSnapshot();
      if (snap.humanView!.priority.kind !== 'NONE') {
        controller.passPriority();
        snap = controller.getSnapshot();
      }
      if (snap.humanView!.phase === 'DICE' && !snap.humanView!.dice.rolledThisTurn) {
        controller.rollDice();
        snap = controller.getSnapshot();
      }
      if (snap.humanView!.phase === 'DICE') {
        controller.advancePhase();
        while (controller.getSnapshot().aiThinking) controller.stepAiOnce();
        snap = controller.getSnapshot();
      }
      if (snap.humanView!.priority.kind !== 'NONE') {
        controller.passPriority();
        snap = controller.getSnapshot();
      }

      const ippolitoMove = snap.humanLegalMoves.find(
        (d) =>
          d.move.type === 'ACTIVATE_HERO_SKILL' &&
          getCardDefinition(snap.humanView!.visibleCards[d.move.cardInstanceId]!.definitionCode).code === 'GLHEIT0024'
      );
      if (!ippolitoMove || ippolitoMove.move.type !== 'ACTIVATE_HERO_SKILL') continue;

      const ippolitoId = ippolitoMove.move.cardInstanceId;
      controller.selectHandOrArenaCard(ippolitoId);
      snap = controller.getSnapshot();
      if (snap.selection.kind === 'CHOOSE_CARD_ACTION') {
        controller.selectCardActionKind(ippolitoId, 'OTHER');
        snap = controller.getSnapshot();
      }

      expect(snap.selection.kind).toBe('SELECT_MULTI_CARDS');
      if (snap.selection.kind === 'SELECT_MULTI_CARDS') {
        expect(snap.selection.minCount).toBe(2);
        expect(snap.selection.maxCount).toBe(2);
        expect(snap.selection.moveKind).toBe('HERO_SKILL');
        expect(snap.selection.candidateIds).toContain(ippolitoId);

        const secondId = snap.selection.candidateIds.find((id) => id !== ippolitoId)!;
        const handBefore = snap.humanView!.self.hand.length;
        controller.toggleMultiCard(ippolitoId);
        controller.toggleMultiCard(secondId);
        controller.confirmMultiCards();
        let seqGuard = 0;
        while (
          (controller.getSnapshot().aiThinking ||
            controller.getSnapshot().humanView!.priority.kind !== 'NONE') &&
          seqGuard < 20
        ) {
          if (controller.getSnapshot().aiThinking) {
            controller.stepAiOnce();
          } else {
            controller.passPriority();
          }
          seqGuard++;
        }
        expect(controller.getSnapshot().humanView!.self.hand.length).toBe(handBefore + 1);
      }
      controller.dispose();
      return;
    }

    controller.dispose();
    throw new Error('Expected at least one seed where GLHEIT0024 can activate in Turn 1 Invocation');
  });

  it('plays playable hand card directly via playCardByDrag without zooming and marks hasUsedDragPlay', () => {
    const controller = new ClientMatchController({ aiDelayMs: 0 });
    controller.setDeckSelection('gladiators-heart', 'mages-wisdom');
    for (let seed = 1; seed <= 40; seed++) {
      controller.startMatch(seed);
      while (controller.getSnapshot().aiThinking) controller.stepAiOnce();
      let snap = controller.getSnapshot();
      expect(snap.hasUsedDragPlay).toBe(false);

      if (snap.humanView!.priority.kind !== 'NONE') {
        controller.passPriority();
        snap = controller.getSnapshot();
      }
      if (snap.humanView!.phase === 'DICE' && !snap.humanView!.dice.rolledThisTurn) {
        controller.rollDice();
        snap = controller.getSnapshot();
      }
      if (snap.humanView!.phase === 'DICE') {
        controller.advancePhase();
        while (controller.getSnapshot().aiThinking) controller.stepAiOnce();
        snap = controller.getSnapshot();
      }
      if (snap.humanView!.priority.kind !== 'NONE') {
        controller.passPriority();
        snap = controller.getSnapshot();
      }

      const invokeMoves = snap.humanLegalMoves.filter((d) => d.move.type === 'INVOKE_HERO');
      const onlyInvokeHero = invokeMoves.find((d) => {
        if (d.move.type !== 'INVOKE_HERO') return false;
        const cid = d.move.cardInstanceId;
        return snap.humanLegalMoves.every(
          (other) =>
            !(
              (other.move.type === 'REPAIR_COLUMN' ||
                other.move.type === 'ACTIVATE_HERO_SKILL' ||
                other.move.type === 'ACTIVATE_POWER_AREA_CARD' ||
                other.move.type === 'ACTIVATE_ARK_ALIGNER') &&
              other.move.cardInstanceId === cid
            )
        );
      });
      if (!onlyInvokeHero || onlyInvokeHero.move.type !== 'INVOKE_HERO') continue;

      const cardId = onlyInvokeHero.move.cardInstanceId;
      const targetCol = onlyInvokeHero.move.columnIndex;

      // Simulate dragging from Zoomed Overlay without clicking "Use Card"
      controller.inspectCard(cardId, { x: 200, y: 200 });
      controller.playCardByDrag(cardId);
      snap = controller.getSnapshot();
      expect(snap.hasUsedDragPlay).toBe(true);
      expect(snap.inspectedCardId).toBeNull();
      expect(snap.selection.kind).toBe('SELECT_COLUMN');

      // Drag-drop directly onto a valid Column skips SELECT_COLUMN
      controller.cancelSelection();
      controller.playCardByDrag(cardId, targetCol);
      snap = controller.getSnapshot();
      expect(snap.humanView!.self.columns[targetCol]!.cards).toContain(cardId);
      expect(snap.selection.kind).toBe('IDLE');

      // New match resets hasUsedDragPlay
      controller.startMatch(seed + 1);
      expect(controller.getSnapshot().hasUsedDragPlay).toBe(false);

      controller.dispose();
      return;
    }

    controller.dispose();
    throw new Error('Expected at least one seed with a direct INVOKE_HERO move in Turn 1 Invocation');
  });

  it('skips SELECT_POWER_SLOT when dropped directly on a valid Power Area slot, and asks only when dropped elsewhere', () => {
    const controller = new ClientMatchController({ aiDelayMs: 0 });
    controller.setDeckSelection('mages-wisdom', 'gladiators-heart');

    for (let seed = 1; seed <= 80; seed++) {
      controller.startMatch(seed);
      while (controller.getSnapshot().aiThinking) controller.stepAiOnce();
      let snap = controller.getSnapshot();
      if (snap.humanView!.priority.kind !== 'NONE') {
        controller.passPriority();
        snap = controller.getSnapshot();
      }
      if (snap.humanView!.phase === 'DICE' && !snap.humanView!.dice.rolledThisTurn) {
        controller.rollDice();
        snap = controller.getSnapshot();
      }
      if (snap.humanView!.phase === 'DICE') {
        controller.advancePhase();
        while (controller.getSnapshot().aiThinking) controller.stepAiOnce();
        snap = controller.getSnapshot();
      }
      if (snap.humanView!.priority.kind !== 'NONE') {
        controller.passPriority();
        snap = controller.getSnapshot();
      }
      if (snap.humanView!.sequence.active || snap.humanView!.priority.kind !== 'NONE') continue;

      // Find a non-permanent Power-up/Aligner in hand (excluding sequence-only Veto Power)
      const nonPermPowerMove = snap.humanLegalMoves.find((d) => {
        if (d.move.type !== 'ACTIVATE_POWER_AREA_CARD') return false;
        const inst = snap.humanView!.visibleCards[d.move.cardInstanceId];
        if (!inst) return false;
        const def = getCardDefinition(inst.definitionCode);
        return !def.isPermanent && def.code !== 'MAWIEN0030';
      });
      if (!nonPermPowerMove || nonPermPowerMove.move.type !== 'ACTIVATE_POWER_AREA_CARD') continue;

      const cardId = nonPermPowerMove.move.cardInstanceId;

      // 1. Dragging WITHOUT a valid Power Slot still prompts SELECT_POWER_SLOT (when single option or after picking option)
      controller.playCardByDrag(cardId, null, null);
      snap = controller.getSnapshot();
      if (snap.selection.kind === 'SELECT_CARD_POOL') {
        controller.pickCardFromPool(snap.selection.cardInstanceIds[0]!);
        snap = controller.getSnapshot();
      }
      if (snap.selection.kind === 'SELECT_EFFECT_TARGET') {
        controller.chooseEffectOption(snap.selection.options[0]!);
        snap = controller.getSnapshot();
      }
      expect(snap.selection.kind).toBe('SELECT_POWER_SLOT');

      // Cancel and drag directly onto Power Area Slot 1 (index 1): must skip SELECT_POWER_SLOT!
      controller.cancelSelection();
      controller.playCardByDrag(cardId, null, 1);
      snap = controller.getSnapshot();
      if (snap.selection.kind === 'SELECT_CARD_POOL') {
        controller.pickCardFromPool(snap.selection.cardInstanceIds[0]!);
        snap = controller.getSnapshot();
      }
      if (snap.selection.kind === 'SELECT_EFFECT_TARGET') {
        controller.chooseEffectOption(snap.selection.options[0]!);
        snap = controller.getSnapshot();
      }
      expect(snap.selection.kind).not.toBe('SELECT_POWER_SLOT');
      expect(snap.humanView!.powerArea[1].stack).toContain(cardId);

      controller.dispose();
      return;
    }

    controller.dispose();
    throw new Error('Expected at least one seed with a non-permanent Power Area card in Turn 1 Invocation');
  });

  it('activates openingIntroActive only when aiDelayMs > 0 and lets lowest-sum player choose Go First or Go Second before dealing', () => {
    vi.useFakeTimers();
    try {
      const syncCtrl = new ClientMatchController({ aiDelayMs: 0 });
      syncCtrl.startMatch(901);
      expect(syncCtrl.getSnapshot().openingIntroActive).toBe(false);
      expect(syncCtrl.getSnapshot().humanView!.phase).toBe('DICE');
      syncCtrl.dispose();

      // Find seeds where human wins vs AI wins the opening roll
      let p1WinSeed = 1;
      while (true) {
        const probe = new ClientMatchController({ aiDelayMs: 250 });
        probe.startMatch(p1WinSeed);
        if (probe.getSnapshot().humanView!.openingRoll!.winner === 'p1') {
          probe.dispose();
          break;
        }
        probe.dispose();
        p1WinSeed++;
      }

      const humanWinCtrl = new ClientMatchController({ aiDelayMs: 250 });
      humanWinCtrl.startMatch(p1WinSeed);
      expect(humanWinCtrl.getSnapshot().openingIntroActive).toBe(true);
      expect(humanWinCtrl.getSnapshot().humanView!.phase).toBe('TURN_0');
      expect(humanWinCtrl.getSnapshot().humanView!.self.hand).toHaveLength(0);
      expect(humanWinCtrl.getSnapshot().humanView!.opponent.handCount).toBe(0);

      // Intro stays open waiting for human choice; returning to menu hides overlay and resume re-shows TURN_0
      vi.advanceTimersByTime(3000);
      expect(humanWinCtrl.getSnapshot().openingIntroActive).toBe(true);
      humanWinCtrl.returnToMenu();
      expect(humanWinCtrl.getSnapshot().openingIntroActive).toBe(false);
      humanWinCtrl.resumeMatch();
      expect(humanWinCtrl.getSnapshot().openingIntroActive).toBe(true);

      // Human chooses Go Second -> AI starts Turn 1 DICE after dealing 8+8 cards
      humanWinCtrl.chooseFirstPlayer('p2');
      expect(humanWinCtrl.getSnapshot().openingIntroActive).toBe(false);
      expect(humanWinCtrl.getSnapshot().humanView!.phase).toBe('DICE');
      expect(humanWinCtrl.getSnapshot().humanView!.turnPlayer).toBe('p2');
      expect(humanWinCtrl.getSnapshot().humanView!.self.hand).toHaveLength(8);
      expect(humanWinCtrl.getSnapshot().humanView!.opponent.handCount).toBe(8);
      humanWinCtrl.dispose();

      // When AI wins opening roll, AI automatically chooses Go First after intro delay
      let p2WinSeed = 1;
      while (true) {
        const probe = new ClientMatchController({ aiDelayMs: 250 });
        probe.startMatch(p2WinSeed);
        if (probe.getSnapshot().humanView!.openingRoll!.winner === 'p2') {
          probe.dispose();
          break;
        }
        probe.dispose();
        p2WinSeed++;
      }

      const aiWinCtrl = new ClientMatchController({ aiDelayMs: 250 });
      aiWinCtrl.startMatch(p2WinSeed);
      aiWinCtrl.skipDialogue();
      expect(aiWinCtrl.getSnapshot().openingIntroActive).toBe(true);
      expect(aiWinCtrl.getSnapshot().humanView!.phase).toBe('TURN_0');
      vi.advanceTimersByTime(3000);
      expect(aiWinCtrl.getSnapshot().openingIntroActive).toBe(false);
      expect(aiWinCtrl.getSnapshot().humanView!.phase).toBe('DICE');
      expect(aiWinCtrl.getSnapshot().humanView!.self.hand).toHaveLength(8);
      aiWinCtrl.dispose();
    } finally {
      vi.useRealTimers();
    }
  });

  it('inspects player and AI Hero Map owners and closes map wheel when selecting a path', () => {
    const controller = new ClientMatchController({ aiDelayMs: 0 });
    controller.setDeckSelection('mages-wisdom', 'gladiators-heart');
    controller.startMatch(415);
    controller.toggleBluffMode();
    while (controller.getSnapshot().aiThinking) controller.stepAiOnce();
    if (controller.getSnapshot().humanView!.phase === 'DICE') {
      controller.rollDice();
      controller.advancePhase();
      while (controller.getSnapshot().aiThinking) controller.stepAiOnce();
    }

    controller.inspectMap({ x: 300, y: 200 }, 'p2');
    expect(controller.getSnapshot().inspectedMap).toBe(true);
    expect(controller.getSnapshot().inspectedMapOwner).toBe('p2');

    controller.inspectMap({ x: 600, y: 300 }, 'p1');
    expect(controller.getSnapshot().inspectedMap).toBe(true);
    expect(controller.getSnapshot().inspectedMapOwner).toBe('p1');

    controller.selectMapPath('WARRIOR');
    const snap = controller.getSnapshot();
    expect(snap.inspectedMap).toBe(false);
    expect(snap.selection.kind).toBe('SELECT_CARD_POOL');
    controller.dispose();
  });

  it('paces consecutive AI moves according to aiPacing speed and emits readable aiCallout banners', () => {
    vi.useFakeTimers();
    try {
      let p1WinSeed = 1;
      while (true) {
        const probe = new ClientMatchController({ aiDelayMs: 200 });
        probe.startMatch(p1WinSeed);
        if (probe.getSnapshot().humanView!.openingRoll!.winner === 'p1') {
          probe.dispose();
          break;
        }
        probe.dispose();
        p1WinSeed++;
      }

      const slowCtrl = new ClientMatchController({ aiDelayMs: 200 });
      slowCtrl.setAiPacing('SLOW');
      slowCtrl.toggleBluffMode();
      slowCtrl.startMatch(p1WinSeed);
      // Choose Go Second so AI starts Turn 1 DICE and rolls dice automatically
      slowCtrl.chooseFirstPlayer('p2');
      // With aiPacing SLOW (1.6x) and aiDelayMs=200, first step (ROLL_DICE) waits 320ms
      vi.advanceTimersByTime(319);
      expect(slowCtrl.getSnapshot().aiCallout).toBeNull();

      // At 320ms, AI executes ROLL_DICE, emits DICE callout, and schedules 850*1.6=1360ms pause
      vi.advanceTimersByTime(10);
      const rollSnap = slowCtrl.getSnapshot();
      expect(rollSnap.aiCallout?.kind).toBe('DICE');
      expect(rollSnap.aiCallout?.text).toContain('AI rolled');
      const rollCalloutSeq = rollSnap.aiCallout!.seq;

      // Wait less than SLOW ROLL_DICE pause (1360ms): next action shouldn't fire yet
      vi.advanceTimersByTime(800);
      expect(slowCtrl.getSnapshot().humanView!.phase).toBe('DICE');
      expect(slowCtrl.getSnapshot().aiCallout?.seq).toBe(rollCalloutSeq);

      // Finish SLOW ROLL_DICE wait -> AI performs its next action (either a DICE-phase card play or INVOCATION)
      vi.advanceTimersByTime(600);
      const nextSnap = slowCtrl.getSnapshot();
      expect(
        nextSnap.humanView!.phase === 'INVOCATION' || nextSnap.aiCallout?.seq !== rollCalloutSeq
      ).toBe(true);

      // Compare FAST (0.55x): first step waits 200*0.55=110ms
      const fastCtrl = new ClientMatchController({ aiDelayMs: 200 });
      fastCtrl.setAiPacing('FAST');
      fastCtrl.toggleBluffMode();
      expect(fastCtrl.getSnapshot().aiPacing).toBe('FAST');
      fastCtrl.startMatch(p1WinSeed);
      fastCtrl.chooseFirstPlayer('p2');
      vi.advanceTimersByTime(115);
      expect(fastCtrl.getSnapshot().aiCallout?.kind).toBe('DICE');

      slowCtrl.dispose();
      fastCtrl.dispose();
    } finally {
      vi.useRealTimers();
    }
  });

  it('switches locale cleanly via setLocale and emits localized AI callouts', () => {
    const ctrl = new ClientMatchController({ aiDelayMs: 0 });
    ctrl.setLocale('it');
    expect(ctrl.getSnapshot().locale).toBe('it');

    ctrl.setLocale('es');
    expect(ctrl.getSnapshot().locale).toBe('es');

    let p1WinSeed = 1;
    while (true) {
      const probe = new ClientMatchController({ aiDelayMs: 200 });
      probe.startMatch(p1WinSeed);
      if (probe.getSnapshot().humanView!.openingRoll!.winner === 'p1') {
        probe.dispose();
        break;
      }
      probe.dispose();
      p1WinSeed++;
    }

    vi.useFakeTimers();
    try {
      const timed = new ClientMatchController({ aiDelayMs: 100 });
      timed.setLocale('es');
      timed.toggleBluffMode();
      timed.startMatch(p1WinSeed);
      timed.chooseFirstPlayer('p2');
      vi.advanceTimersByTime(120);
      expect(timed.getSnapshot().aiCallout?.text).toContain('La IA tiró');
      timed.dispose();
    } finally {
      vi.useRealTimers();
    }
    ctrl.dispose();
  });

  it('reveals opponent hand card in full zoom when Little Amazonica skill resolves with devRevealAiHand off (#43)', () => {
    const ctrl = new ClientMatchController({ aiDelayMs: 0 });
    ctrl.setDeckSelection('amazonica-force', 'mages-wisdom');
    expect(ctrl.getSnapshot().devRevealAiHand).toBe(false);

    let foundSeed = 0;
    for (let seed = 1; seed <= 300; seed++) {
      ctrl.startMatch(seed);
      const snap = ctrl.getSnapshot();
      if (snap.humanView!.openingRoll!.winner !== 'p1') continue;
      ctrl.chooseFirstPlayer('p1');
      if (ctrl.getSnapshot().bluffEnabled) ctrl.toggleBluffMode();
      ctrl.rollDice();
      let s = ctrl.getSnapshot();
      while (s.aiThinking) {
        ctrl.stepAiOnce();
        s = ctrl.getSnapshot();
      }
      if (s.humanView!.phase === 'DICE') {
        ctrl.advancePhase();
        s = ctrl.getSnapshot();
        while (s.aiThinking) {
          ctrl.stepAiOnce();
          s = ctrl.getSnapshot();
        }
      }
      if (s.humanView!.dice.redValue > 1 || s.humanView!.dice.blueValue < 2) continue;

      const hasLittle = s.humanView!.self.hand.find(
        (id) => s.humanView!.visibleCards[id]?.definitionCode === 'AMFOIT0002'
      );
      const lv1Move = s.humanLegalMoves.find((d) => d.move.type === 'INVOKE_HERO');
      if (!hasLittle || !lv1Move || lv1Move.move.type !== 'INVOKE_HERO') continue;

      foundSeed = seed;
      // Invoke Lv1 first, then Lv2 Little Amazonica
      ctrl.selectHandOrArenaCard(lv1Move.move.cardInstanceId);
      let snapAfter = ctrl.getSnapshot();
      if (snapAfter.selection.kind === 'CHOOSE_CARD_ACTION') {
        ctrl.selectCardActionKind(lv1Move.move.cardInstanceId, 'INVOKE');
        snapAfter = ctrl.getSnapshot();
      }
      if (snapAfter.selection.kind === 'SELECT_COLUMN') {
        ctrl.selectColumn(snapAfter.selection.validColumns[0]!);
        snapAfter = ctrl.getSnapshot();
      }
      while (snapAfter.aiThinking) {
        ctrl.stepAiOnce();
        snapAfter = ctrl.getSnapshot();
      }

      ctrl.selectHandOrArenaCard(hasLittle);
      snapAfter = ctrl.getSnapshot();
      if (snapAfter.selection.kind === 'CHOOSE_CARD_ACTION') {
        ctrl.selectCardActionKind(hasLittle, 'INVOKE');
        snapAfter = ctrl.getSnapshot();
      }
      if (snapAfter.selection.kind === 'SELECT_COLUMN') {
        ctrl.selectColumn(snapAfter.selection.validColumns[0]!);
        snapAfter = ctrl.getSnapshot();
      }
      while (snapAfter.aiThinking) {
        ctrl.stepAiOnce();
        snapAfter = ctrl.getSnapshot();
      }

      // Now activate Little Amazonica's Arena skill
      snapAfter = ctrl.getSnapshot();
      expect(snapAfter.humanView!.self.columns[0]!.cards).toContain(hasLittle);
      expect(
        snapAfter.humanLegalMoves.some(
          (d) => d.move.type === 'ACTIVATE_HERO_SKILL' && d.move.cardInstanceId === hasLittle
        )
      ).toBe(true);
      ctrl.selectHandOrArenaCard(hasLittle);
      snapAfter = ctrl.getSnapshot();
      if (snapAfter.selection.kind === 'CHOOSE_CARD_ACTION') {
        const skillOpt = snapAfter.selection.options.find((o) => o.move.type === 'ACTIVATE_HERO_SKILL');
        expect(skillOpt).toBeDefined();
        ctrl.chooseEffectOption(skillOpt!);
      }
      snapAfter = ctrl.getSnapshot();
      let seqGuard = 0;
      while ((snapAfter.aiThinking || snapAfter.humanView!.sequence.active) && seqGuard < 10) {
        if (snapAfter.aiThinking) {
          ctrl.stepAiOnce();
        } else {
          ctrl.passPriority();
        }
        snapAfter = ctrl.getSnapshot();
        seqGuard++;
      }
      expect(snapAfter.errorMessage).toBeNull();
      expect(snapAfter.revealedOpponentCard).not.toBeNull();
      expect(snapAfter.inspectedCardId).toBe(snapAfter.revealedOpponentCard!.instanceId);
      expect(snapAfter.humanView!.visibleCards[snapAfter.inspectedCardId!]).toBeUndefined();

      ctrl.inspectCard(null);
      expect(ctrl.getSnapshot().inspectedCardId).toBeNull();
      expect(ctrl.getSnapshot().revealedOpponentCard).toBeNull();
      break;
    }

    expect(foundSeed).toBeGreaterThan(0);
    ctrl.dispose();
  });

  it('opens SELECT_POWER_SLOT for Permanent Power-ups in hand like Amazonica Order so player chooses slot 1 or 2 (#44)', () => {
    const ctrl = new ClientMatchController({ aiDelayMs: 0 });
    ctrl.setDeckSelection('amazonica-force', 'mages-wisdom');

    let foundSeed = 0;
    for (let seed = 1; seed <= 200; seed++) {
      ctrl.startMatch(seed);
      const snap = ctrl.getSnapshot();
      if (snap.humanView!.openingRoll!.winner !== 'p1') continue;
      ctrl.chooseFirstPlayer('p1');
      if (ctrl.getSnapshot().bluffEnabled) ctrl.toggleBluffMode();
      ctrl.rollDice();
      let s = ctrl.getSnapshot();
      while (s.aiThinking) {
        ctrl.stepAiOnce();
        s = ctrl.getSnapshot();
      }
      if (s.humanView!.phase === 'DICE') {
        ctrl.advancePhase();
        s = ctrl.getSnapshot();
        while (s.aiThinking) {
          ctrl.stepAiOnce();
          s = ctrl.getSnapshot();
        }
      }
      const orderId = s.humanView!.self.hand.find(
        (id) => s.humanView!.visibleCards[id]?.definitionCode === 'AMFOIT0008'
      );
      if (!orderId) continue;

      foundSeed = seed;
      const orderMoves = s.humanLegalMoves.filter(
        (d) => d.move.type === 'ACTIVATE_POWER_AREA_CARD' && d.move.cardInstanceId === orderId
      );
      expect(orderMoves.length).toBeGreaterThan(0);
      expect(
        orderMoves.every(
          (d) =>
            d.move.type === 'ACTIVATE_POWER_AREA_CARD' &&
            !(d.move.targets?.discardInstanceIds?.length)
        )
      ).toBe(true);

      ctrl.selectHandOrArenaCard(orderId);
      const selSnap = ctrl.getSnapshot();
      expect(selSnap.selection.kind).toBe('SELECT_POWER_SLOT');
      if (selSnap.selection.kind === 'SELECT_POWER_SLOT') {
        expect(selSnap.selection.validSlots).toEqual([0, 1]);
      }

      ctrl.selectPowerSlot(1);
      let after = ctrl.getSnapshot();
      let guard = 0;
      while ((after.aiThinking || after.humanView!.sequence.active) && guard < 10) {
        if (after.aiThinking) ctrl.stepAiOnce();
        else ctrl.passPriority();
        after = ctrl.getSnapshot();
        guard++;
      }
      expect(after.humanView!.powerArea[1].stack).toContain(orderId);
      expect(after.humanView!.powerArea[0].stack).not.toContain(orderId);
      break;
    }

    expect(foundSeed).toBeGreaterThan(0);
    ctrl.dispose();
  });

  it('exports and imports deterministic MatchReplayPayload JSON cleanly (#53)', () => {
    const src = new ClientMatchController({ aiDelayMs: 0 });
    src.setDeckSelection('amazonica-force', 'mages-wisdom');
    src.startMatch(777);
    let snap = src.getSnapshot();
    if (snap.humanView!.phase === 'TURN_0') {
      src.chooseFirstPlayer('p1');
      snap = src.getSnapshot();
    }
    while (snap.aiThinking) {
      src.stepAiOnce();
      snap = src.getSnapshot();
    }
    if (snap.humanView!.phase === 'DICE' && !snap.humanView!.dice.rolledThisTurn) {
      src.rollDice();
      snap = src.getSnapshot();
    }
    while (snap.aiThinking) {
      src.stepAiOnce();
      snap = src.getSnapshot();
    }
    if (snap.humanView!.phase === 'DICE') {
      src.advancePhase();
      snap = src.getSnapshot();
      while (snap.aiThinking) {
        src.stepAiOnce();
        snap = src.getSnapshot();
      }
    }

    const replayJson = src.exportMatchReplay();
    expect(replayJson).not.toBeNull();
    const expectedView = src.getSnapshot().humanView!;

    const dst = new ClientMatchController({ aiDelayMs: 0 });
    const res = dst.importMatchReplay(replayJson!);
    expect(res.ok).toBe(true);
    const restoredView = dst.getSnapshot().humanView!;
    expect(restoredView.turnNumber).toBe(expectedView.turnNumber);
    expect(restoredView.phase).toBe(expectedView.phase);
    expect(restoredView.dice.redValue).toBe(expectedView.dice.redValue);
    expect(restoredView.dice.blueValue).toBe(expectedView.dice.blueValue);
    expect(restoredView.self.hand).toEqual(expectedView.self.hand);

    expect(dst.importMatchReplay('{bad json').ok).toBe(false);
    src.dispose();
    dst.dispose();
  });
});
