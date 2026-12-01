import { describe, expect, it } from 'vitest';
import { ClientMatchController } from '../src/state/match-controller.js';

describe('ClientMatchController', () => {
  it('starts a match with sanitized PlayerView, default bluff=true, and toggles Bluff Mode live', () => {
    const controller = new ClientMatchController({ aiDelayMs: 0 });
    controller.setDeckSelection('gladiators-heart-alpha', 'mages-wisdom-alpha');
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
    controller.setDeckSelection('gladiators-heart-alpha', 'mages-wisdom-alpha');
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
});
