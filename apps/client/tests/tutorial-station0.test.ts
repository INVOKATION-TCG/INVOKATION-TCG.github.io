import { afterEach, describe, expect, it, vi } from 'vitest';
import { getDialogueSceneById } from '../src/config/story-dialogues.js';
import {
  TUTORIAL_SCENARIOS,
  getNextTutorialScenarioId
} from '../src/config/tutorial-scenarios.js';
import { SUPPORTED_LOCALES } from '../src/i18n/index.js';
import { clearSeenDialogues } from '../src/state/dialogue-progress.js';
import { ClientMatchController } from '../src/state/match-controller.js';
import {
  clearTutorialProgress,
  loadCompletedTutorials
} from '../src/state/tutorial-progress.js';

function createMemoryStorage(): Storage {
  const store = new Map<string, string>();
  return {
    get length() {
      return store.size;
    },
    clear() {
      store.clear();
    },
    getItem(key: string) {
      return store.has(key) ? store.get(key)! : null;
    },
    key(index: number) {
      return Array.from(store.keys())[index] ?? null;
    },
    removeItem(key: string) {
      store.delete(key);
    },
    setItem(key: string, value: string) {
      store.set(key, value);
    }
  };
}

describe('Station 0 Tree Guardian Tutorial (#10)', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('defines all 4 guided scenarios with full EN/ES/IT copy and valid dialogue scenes', () => {
    expect(TUTORIAL_SCENARIOS).toHaveLength(4);
    for (const scenario of TUTORIAL_SCENARIOS) {
      expect(getDialogueSceneById(scenario.dialogueSceneId)).not.toBeNull();
      for (const loc of SUPPORTED_LOCALES) {
        expect(scenario.title[loc].trim().length).toBeGreaterThan(0);
        expect(scenario.summary[loc].trim().length).toBeGreaterThan(0);
        expect(scenario.objective[loc].trim().length).toBeGreaterThan(0);
        expect(scenario.hint[loc].trim().length).toBeGreaterThan(0);
      }
    }
    expect(getNextTutorialScenarioId('tut_1_columns')).toBe('tut_2_dice_aligners');
    expect(getNextTutorialScenarioId('tut_4_hero_map')).toBeNull();
  });

  it('launches a tutorial scenario with Tree Guardian dialogue and completes objective live', () => {
    const localStorage = createMemoryStorage();
    vi.stubGlobal('window', { localStorage, location: { search: '' } });
    clearSeenDialogues();
    clearTutorialProgress();

    const controller = new ClientMatchController({ aiDelayMs: 0 });
    controller.startTutorialScenario('tut_4_hero_map');

    let snap = controller.getSnapshot();
    expect(snap.screen).toBe('MATCH');
    expect(snap.activeTutorialId).toBe('tut_4_hero_map');
    expect(snap.activeTutorialCompleted).toBe(false);
    expect(snap.activeDialogue?.scene.id).toBe('station0_tut4');

    controller.skipDialogue();
    snap = controller.getSnapshot();
    expect(snap.activeDialogue).toBeNull();

    if (snap.bluffEnabled) controller.toggleBluffMode();
    snap = controller.getSnapshot();
    let guard = 0;
    while (guard < 16 && (snap.aiThinking || snap.humanView!.priority.kind !== 'NONE')) {
      if (snap.aiThinking) controller.stepAiOnce();
      else controller.passPriority();
      snap = controller.getSnapshot();
      guard++;
    }
    controller.rollDice();
    snap = controller.getSnapshot();
    guard = 0;
    while (guard < 16 && (snap.aiThinking || snap.humanView!.priority.kind !== 'NONE')) {
      if (snap.aiThinking) controller.stepAiOnce();
      else controller.passPriority();
      snap = controller.getSnapshot();
      guard++;
    }
    if (snap.humanView!.phase === 'DICE') {
      controller.advancePhase();
      snap = controller.getSnapshot();
      guard = 0;
      while (guard < 16 && (snap.aiThinking || snap.humanView!.priority.kind !== 'NONE')) {
        if (snap.aiThinking) controller.stepAiOnce();
        else controller.passPriority();
        snap = controller.getSnapshot();
        guard++;
      }
    }

    // Activate Hero's Map path and pick from the resulting Deck pool to complete Lesson 4
    controller.selectMapPath('WARRIOR');
    snap = controller.getSnapshot();
    if (snap.selection.kind === 'SELECT_CARD_POOL' && snap.selection.cardInstanceIds.length > 0) {
      controller.pickCardFromPool(snap.selection.cardInstanceIds[0]!);
      while (controller.getSnapshot().aiThinking) {
        controller.stepAiOnce();
      }
    }

    snap = controller.getSnapshot();
    expect(snap.activeTutorialCompleted).toBe(true);
    expect(loadCompletedTutorials().has('tut_4_hero_map')).toBe(true);

    controller.dispose();
  });
});
