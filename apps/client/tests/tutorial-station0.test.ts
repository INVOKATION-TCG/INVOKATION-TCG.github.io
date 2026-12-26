import { afterEach, describe, expect, it, vi } from 'vitest';
import { getDialogueSceneById } from '../src/config/story-dialogues.js';
import {
  ADVANCED_TUTORIAL_SCENARIOS,
  CORE_TUTORIAL_SCENARIOS,
  TUTORIAL_SCENARIOS,
  areCoreTutorialsCompleted,
  getNextTutorialScenarioId,
  getTutorialAssistStep
} from '../src/config/tutorial-scenarios.js';
import { SUPPORTED_LOCALES } from '../src/i18n/index.js';
import { clearSeenDialogues } from '../src/state/dialogue-progress.js';
import { ClientMatchController } from '../src/state/match-controller.js';
import { clearProgression, loadProgression } from '../src/state/progression.js';
import {
  clearTutorialProgress,
  loadCompletedTutorials,
  markTutorialCompleted
} from '../src/state/tutorial-progress.js';
import { isStationUnlocked } from '../src/state/unlocks.js';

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

function findHandId(controller: ClientMatchController, code: string): string {
  const view = controller.getSnapshot().humanView!;
  const id = view.self.hand.find((cid) => view.visibleCards[cid]?.definitionCode === code);
  if (!id) throw new Error(`Expected ${code} in hand`);
  return id;
}

function findArenaId(controller: ClientMatchController, code: string): string {
  const view = controller.getSnapshot().humanView!;
  for (const col of view.self.columns) {
    const id = col.cards.find((cid) => view.visibleCards[cid]?.definitionCode === code);
    if (id) return id;
  }
  throw new Error(`Expected ${code} in p1 Arena`);
}

function findEnemyArenaId(controller: ClientMatchController, code: string): string {
  const view = controller.getSnapshot().humanView!;
  for (const col of view.opponent.columns) {
    const id = col.cards.find((cid) => view.visibleCards[cid]?.definitionCode === code);
    if (id) return id;
  }
  throw new Error(`Expected ${code} in p2 Arena`);
}

describe('Station 0 Deterministic Tutorials & Contextual Hint Assist (#10 / #75)', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('defines 4 Core + 7 Advanced (11 total) deterministic tutorials with EN/ES/IT copy and dialogues', () => {
    expect(TUTORIAL_SCENARIOS).toHaveLength(11);
    expect(CORE_TUTORIAL_SCENARIOS).toHaveLength(4);
    expect(ADVANCED_TUTORIAL_SCENARIOS).toHaveLength(7);

    for (const scenario of TUTORIAL_SCENARIOS) {
      expect(getDialogueSceneById(scenario.dialogueSceneId)).not.toBeNull();
      const state = scenario.buildState();
      expect(state.turnPlayer).toBe('p1');
      for (const loc of SUPPORTED_LOCALES) {
        expect(scenario.title[loc].trim().length).toBeGreaterThan(0);
        expect(scenario.summary[loc].trim().length).toBeGreaterThan(0);
        expect(scenario.objective[loc].trim().length).toBeGreaterThan(0);
        expect(scenario.hint[loc].trim().length).toBeGreaterThan(0);
      }
    }
    expect(getNextTutorialScenarioId('tut_1_columns')).toBe('tut_2_dice_aligners');
    expect(getNextTutorialScenarioId('tut_4_hero_map')).toBe('tut_5_battle_force');
    expect(getNextTutorialScenarioId('tut_11_patience_all_in')).toBeNull();
  });

  it('gates Season 1 unlock exclusively on Core 01–04 without blocking on Advanced 05–11', () => {
    const localStorage = createMemoryStorage();
    vi.stubGlobal('window', { localStorage, location: { search: '' } });
    clearTutorialProgress();

    // Completing 4 Advanced tutorials does NOT unlock Season 1 if Core 01–04 are incomplete
    markTutorialCompleted('tut_5_battle_force');
    markTutorialCompleted('tut_6_hero_skills_zones');
    markTutorialCompleted('tut_7_discontinuous_repair');
    markTutorialCompleted('tut_8_duat_ark_heka');

    let completed = loadCompletedTutorials();
    expect(areCoreTutorialsCompleted(completed)).toBe(false);
    expect(
      isStationUnlocked(1, {
        isDev: false,
        completedTutorialCount: completed.size,
        completedTutorials: completed,
        completedEncounters: []
      })
    ).toBe(false);

    // Completing Core 01–04 unlocks Season 1
    for (const core of CORE_TUTORIAL_SCENARIOS) {
      markTutorialCompleted(core.id);
    }
    completed = loadCompletedTutorials();
    expect(areCoreTutorialsCompleted(completed)).toBe(true);
    expect(
      isStationUnlocked(1, {
        isDev: false,
        completedTutorialCount: completed.size,
        completedTutorials: completed,
        completedEncounters: []
      })
    ).toBe(true);
  });

  it('completes all 4 Core lessons (01–04) deterministically with live hint spotlights & LIFO Veto counterplay', () => {
    const localStorage = createMemoryStorage();
    vi.stubGlobal('window', { localStorage, location: { search: '' } });
    clearSeenDialogues();
    clearTutorialProgress();

    const controller = new ClientMatchController({ aiDelayMs: 0 });
    controller.setPlayMode('PLAYER');

    // Lesson 01: Columns Lv1 -> Lv2+
    controller.startTutorialScenario('tut_1_columns', { skipDialogue: true });
    controller.toggleTutorialHint();
    expect(controller.getSnapshot().tutorialHintOpen).toBe(true);
    let assist = getTutorialAssistStep(
      'tut_1_columns',
      controller.getSnapshot().humanView!,
      controller.getSnapshot().humanLegalMoves,
      controller.getSnapshot().selection,
      'es'
    );
    expect(assist?.spotlight?.kind).toBe('ROLL_DICE');
    controller.rollDice();
    expect(controller.getSnapshot().humanView!.dice.redValue).toBe(1);
    expect(controller.getSnapshot().humanView!.dice.blueValue).toBe(3);
    controller.advancePhase();
    controller.dispatchExplicitMove({
      type: 'INVOKE_HERO',
      cardInstanceId: findHandId(controller, 'GLHEIT0008'),
      columnIndex: 0
    });
    controller.dispatchExplicitMove({
      type: 'INVOKE_HERO',
      cardInstanceId: findHandId(controller, 'GLHEIT0006'),
      columnIndex: 0
    });
    expect(controller.getSnapshot().activeTutorialCompleted).toBe(true);
    expect(controller.getSnapshot().tutorialHintOpen).toBe(false);

    // Lesson 02: Red=5, Blue=1 -> Unicorn's Gift + Between Two Rivers -> Lv1 -> Lv2
    controller.startTutorialScenario('tut_2_dice_aligners', { skipDialogue: true });
    controller.rollDice();
    expect(controller.getSnapshot().humanView!.dice.redValue).toBe(5);
    expect(controller.getSnapshot().humanView!.dice.blueValue).toBe(1);
    controller.dispatchExplicitMove({
      type: 'ACTIVATE_POWER_AREA_CARD',
      cardInstanceId: findHandId(controller, 'MAWIEN0031'),
      slotIndex: 0
    });
    controller.dispatchExplicitMove({
      type: 'ACTIVATE_POWER_AREA_CARD',
      cardInstanceId: findHandId(controller, 'MAWIIT0036'),
      slotIndex: 0,
      targets: { dieTarget: 'BLUE', dieDelta: 2 }
    });
    controller.advancePhase();
    controller.dispatchExplicitMove({
      type: 'INVOKE_HERO',
      cardInstanceId: findHandId(controller, 'MAWIEN0005'),
      columnIndex: 0
    });
    controller.dispatchExplicitMove({
      type: 'INVOKE_HERO',
      cardInstanceId: findHandId(controller, 'MAWIEN0007'),
      columnIndex: 0
    });
    expect(controller.getSnapshot().activeTutorialCompleted).toBe(true);

    // Lesson 03: Permanent Power-up + genuine 2-link LIFO Veto Power negation
    controller.startTutorialScenario('tut_3_power_lifo', { skipDialogue: true });
    const slaveId = findArenaId(controller, 'GLHEIT0008');
    controller.dispatchExplicitMove({
      type: 'ACTIVATE_POWER_AREA_CARD',
      cardInstanceId: findHandId(controller, 'GLHEIT0002'),
      slotIndex: 0,
      targets: { targetCardInstanceId: slaveId }
    });
    // Pass p1 priority so Permanent resolves, triggering Coach's reactive System Override (KEFLAT0015)!
    controller.passPriority();
    const snapDuringLifo = controller.getSnapshot();
    expect(snapDuringLifo.humanView!.sequence.active).toBe(true);
    assist = getTutorialAssistStep(
      'tut_3_power_lifo',
      snapDuringLifo.humanView!,
      snapDuringLifo.humanLegalMoves,
      snapDuringLifo.selection,
      'es'
    );
    expect(assist?.spotlight?.kind).toBe('HAND_CARD');
    controller.dispatchExplicitMove({
      type: 'ACTIVATE_POWER_AREA_CARD',
      cardInstanceId: findHandId(controller, 'MAWIEN0030'),
      slotIndex: 1
    });
    controller.passPriority();
    expect(controller.getSnapshot().activeTutorialCompleted).toBe(true);

    // Lesson 04: Hero's Map with Tree Guardian intro dialogue
    controller.startTutorialScenario('tut_4_hero_map');
    expect(controller.getSnapshot().activeDialogue?.scene.id).toBe('station0_tut4');
    controller.skipDialogue();
    controller.rollDice();
    controller.advancePhase();
    controller.selectMapPath('HERALD');
    const poolSnap = controller.getSnapshot();
    if (poolSnap.selection.kind === 'SELECT_CARD_POOL' && poolSnap.selection.cardInstanceIds[0]) {
      controller.pickCardFromPool(poolSnap.selection.cardInstanceIds[0]);
      if (controller.getSnapshot().selection.kind === 'SELECT_COLUMN') {
        controller.selectColumn(0);
      }
    }
    expect(controller.getSnapshot().activeTutorialCompleted).toBe(true);
    expect(areCoreTutorialsCompleted(loadCompletedTutorials())).toBe(true);

    controller.dispose();
  });

  it('completes all 7 Advanced Tactical Mastery lessons (05–11) including Patience & All-In and grants bonus rewards', () => {
    const localStorage = createMemoryStorage();
    vi.stubGlobal('window', { localStorage, location: { search: '' } });
    clearSeenDialogues();
    clearTutorialProgress();
    clearProgression();

    const controller = new ClientMatchController({ aiDelayMs: 0 });
    controller.setPlayMode('PLAYER');
    const startXp = loadProgression().xp;
    const startAureas = loadProgression().aureas;

    // Lesson 05: Battle Phase & Alpha Force
    controller.startTutorialScenario('tut_5_battle_force', { skipDialogue: true });
    const slaveId = findArenaId(controller, 'GLHEIT0008');
    controller.dispatchExplicitMove({
      type: 'ACTIVATE_POWER_AREA_CARD',
      cardInstanceId: findHandId(controller, 'GLHEIT0002'),
      slotIndex: 0,
      targets: { targetCardInstanceId: slaveId }
    });
    controller.advancePhase();
    controller.dispatchExplicitMove({
      type: 'DECLARE_ATTACK',
      attackerInstanceId: slaveId,
      targetInstanceId: findEnemyArenaId(controller, 'DEMICR0004')
    });
    expect(controller.getSnapshot().activeTutorialCompleted).toBe(true);
    expect(loadProgression().xp).toBe(startXp + 40);
    expect(loadProgression().aureas).toBe(startAureas + 15);

    // Lesson 06: Hero Skills across Hand, Arena & Ark
    controller.startTutorialScenario('tut_6_hero_skills_zones', { skipDialogue: true });
    const celtInDeck = Object.keys(controller.getSnapshot().humanView!.searchableDeckCards).find(
      (id) =>
        controller.getSnapshot().humanView!.searchableDeckCards[id]?.definitionCode === 'MAWIEN0005'
    )!;
    controller.dispatchExplicitMove({
      type: 'ACTIVATE_HERO_SKILL',
      cardInstanceId: findHandId(controller, 'MAWIEN0001'),
      targets: { targetCardInstanceId: celtInDeck, dieTarget: 'RED', dieDelta: -1 }
    });
    controller.dispatchExplicitMove({
      type: 'ACTIVATE_HERO_SKILL',
      cardInstanceId: findArenaId(controller, 'KEFLAT0003')
    });
    const obeliskArkId = controller.getSnapshot().humanView!.self.ark[0]!;
    controller.dispatchExplicitMove({
      type: 'ACTIVATE_HERO_SKILL',
      cardInstanceId: obeliskArkId,
      targets: { targetCardInstanceId: findArenaId(controller, 'DEMICR0001') }
    });
    expect(controller.getSnapshot().activeTutorialCompleted).toBe(true);

    // Lesson 07: Discontinuous Column Repair -> Lv8 Win
    controller.startTutorialScenario('tut_7_discontinuous_repair', { skipDialogue: true });
    controller.dispatchExplicitMove({
      type: 'REPAIR_COLUMN',
      cardInstanceId: findHandId(controller, 'GLHEIT0006'),
      columnIndex: 0
    });
    controller.dispatchExplicitMove({
      type: 'INVOKE_HERO',
      cardInstanceId: findHandId(controller, 'GLHEIT0024'),
      columnIndex: 0
    });
    expect(controller.getSnapshot().activeTutorialCompleted).toBe(true);
    expect(controller.getSnapshot().humanView!.winner).toBe('p1');

    // Lesson 08: Duat Ark Heka Resurrection
    controller.startTutorialScenario('tut_8_duat_ark_heka', { skipDialogue: true });
    const arkSentinelId = controller
      .getSnapshot()
      .humanView!.self.ark.find(
        (id) => controller.getSnapshot().humanView!.visibleCards[id]?.definitionCode === 'DEMICR0006'
      )!;
    controller.dispatchExplicitMove({
      type: 'ACTIVATE_POWER_AREA_CARD',
      cardInstanceId: findHandId(controller, 'DEMICR0015'),
      slotIndex: 0,
      targets: { targetCardInstanceId: arkSentinelId, columnIndex: 0 }
    });
    controller.dispatchExplicitMove({
      type: 'INVOKE_HERO',
      cardInstanceId: findHandId(controller, 'DEMICR0021'),
      columnIndex: 0
    });
    expect(controller.getSnapshot().activeTutorialCompleted).toBe(true);

    // Lesson 09: Top-Deck Divination (Astronomer of Dendera) + True-Name Declaration (Scribe) -> Lv8 Pharaoh
    controller.startTutorialScenario('tut_9_scry_declaration', { skipDialogue: true });
    controller.dispatchExplicitMove({
      type: 'ACTIVATE_HERO_SKILL',
      cardInstanceId: findHandId(controller, 'DEMICR0009')
    });
    let firstPickedCode = '';
    while (controller.getSnapshot().humanView!.priority.kind === 'TRIGGER_WINDOW') {
      const promptMove = controller
        .getSnapshot()
        .humanLegalMoves.find((d) => d.move.type === 'RESOLVE_PENDING_PROMPT')!;
      if (!firstPickedCode && promptMove.move.type === 'RESOLVE_PENDING_PROMPT' && promptMove.move.cardInstanceId) {
        firstPickedCode =
          controller.getSnapshot().humanView!.visibleCards[promptMove.move.cardInstanceId]?.definitionCode ??
          controller.getSnapshot().humanView!.searchableDeckCards[promptMove.move.cardInstanceId]?.definitionCode ??
          '';
      }
      controller.dispatchExplicitMove(promptMove.move);
    }
    controller.dispatchExplicitMove({
      type: 'ACTIVATE_HERO_SKILL',
      cardInstanceId: findArenaId(controller, 'DEMICR0005'),
      targets: { declaredCardCode: firstPickedCode }
    });
    controller.dispatchExplicitMove({
      type: 'ACTIVATE_POWER_AREA_CARD',
      cardInstanceId: findHandId(controller, 'KEFLAT0019'),
      slotIndex: 0
    });
    expect(controller.getSnapshot().activeTutorialCompleted).toBe(true);

    // Lesson 10: Counters & Temporary Command (Hostile Takeover)
    controller.startTutorialScenario('tut_10_counters_takeover', { skipDialogue: true });
    controller.dispatchExplicitMove({
      type: 'ACTIVATE_HERO_SKILL',
      cardInstanceId: findArenaId(controller, 'KEFLAT0003')
    });
    controller.dispatchExplicitMove({
      type: 'ACTIVATE_POWER_AREA_CARD',
      cardInstanceId: findHandId(controller, 'KEFLAT0016'),
      slotIndex: 0,
      targets: {
        targetCardInstanceId: findEnemyArenaId(controller, 'TAKENE0008'),
        columnIndex: 1
      }
    });
    expect(controller.getSnapshot().activeTutorialCompleted).toBe(true);

    // Lesson 11: Tactical Patience & The All-In Turn (Juan's Amazonica scenario)
    // First verify that impatiently burning Amazonica Will & exposing Lv1 on Turn 1 gets punished by Dawn Shogun (28F), and Retry resets cleanly!
    controller.startTutorialScenario('tut_11_patience_all_in', { skipDialogue: true });
    controller.rollDice();
    expect(controller.getSnapshot().humanView!.dice.redValue).toBe(4);
    expect(controller.getSnapshot().humanView!.dice.blueValue).toBe(1);
    const willRedMove = controller
      .getSnapshot()
      .humanLegalMoves.find(
        (d) =>
          d.move.type === 'ACTIVATE_POWER_AREA_CARD' &&
          d.move.cardInstanceId === findHandId(controller, 'AMFOIT0031') &&
          d.move.targets?.dieTarget === 'RED' &&
          d.move.targets?.dieDelta === -3
      )!;
    controller.dispatchExplicitMove(willRedMove.move);
    controller.advancePhase(); // INVOCATION
    controller.dispatchExplicitMove({
      type: 'INVOKE_HERO',
      cardInstanceId: findHandId(controller, 'AMFOIT0005'),
      columnIndex: 0
    });
    controller.advancePhase(); // BATTLE
    controller.advancePhase(); // RESPITE
    controller.advancePhase(); // END_OF_TURN -> Coach Turn 2 punishes exposed Lv1!
    expect(controller.getSnapshot().humanView!.self.ark.length).toBe(1);

    // Click Retry Lesson (skipDialogue: true) -> now play with Patience on Turn 1 & All-In on Turn 3!
    controller.startTutorialScenario('tut_11_patience_all_in', { skipDialogue: true });
    controller.rollDice(); // Red=4, Blue=1 -> Hold everything & pass Turn 1!
    controller.advancePhase(); // INVOCATION
    controller.advancePhase(); // BATTLE
    controller.advancePhase(); // RESPITE
    controller.advancePhase(); // END_OF_TURN -> Coach passes Turn 2 harmlessly -> p1 Turn 3!

    expect(controller.getSnapshot().humanView!.turnPlayer).toBe('p1');
    expect(controller.getSnapshot().humanView!.turnNumber).toBe(3);
    controller.rollDice();
    expect(controller.getSnapshot().humanView!.dice.redValue).toBe(1);
    expect(controller.getSnapshot().humanView!.dice.blueValue).toBe(2);

    // Now go All-In: saved Amazonica Will (+3 Blue -> 5) -> Lv1 -> Lv2 -> Lv3 (24F) + Amazonica Spear (+7F = 31F) -> defeat Dawn Shogun (28F)!
    const willBlueMove = controller
      .getSnapshot()
      .humanLegalMoves.find(
        (d) =>
          d.move.type === 'ACTIVATE_POWER_AREA_CARD' &&
          d.move.cardInstanceId === findHandId(controller, 'AMFOIT0031') &&
          d.move.targets?.dieTarget === 'BLUE' &&
          d.move.targets?.dieDelta === 3
      )!;
    controller.dispatchExplicitMove(willBlueMove.move);
    controller.advancePhase(); // INVOCATION
    controller.dispatchExplicitMove({
      type: 'INVOKE_HERO',
      cardInstanceId: findHandId(controller, 'AMFOIT0005'),
      columnIndex: 0
    });
    controller.dispatchExplicitMove({
      type: 'INVOKE_HERO',
      cardInstanceId: findHandId(controller, 'AMFOIT0002'),
      columnIndex: 0
    });
    controller.dispatchExplicitMove({
      type: 'INVOKE_HERO',
      cardInstanceId: findHandId(controller, 'AMFOIT0003'),
      columnIndex: 0
    });
    const youngAmzId = findArenaId(controller, 'AMFOIT0003');
    controller.dispatchExplicitMove({
      type: 'ACTIVATE_POWER_AREA_CARD',
      cardInstanceId: findHandId(controller, 'AMFOIT0015'),
      slotIndex: 0,
      targets: { targetCardInstanceId: youngAmzId }
    });
    controller.advancePhase(); // BATTLE
    controller.dispatchExplicitMove({
      type: 'DECLARE_ATTACK',
      attackerInstanceId: youngAmzId,
      targetInstanceId: findEnemyArenaId(controller, 'TAKENE0009')
    });
    expect(controller.getSnapshot().activeTutorialCompleted).toBe(true);

    // All 7 Advanced lessons completed -> +280 XP & +105 Aureas total!
    expect(loadProgression().xp).toBe(startXp + 7 * 40);
    expect(loadProgression().aureas).toBe(startAureas + 7 * 15);

    controller.dispose();
  });
});
