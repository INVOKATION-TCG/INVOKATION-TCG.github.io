import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  MIRROR_CHALLENGES,
  getNextMirrorChallengeId
} from '../src/config/mirror-challenges.js';
import { getArenaStageForMatch } from '../src/config/stages.js';
import { SUPPORTED_LOCALES } from '../src/i18n/index.js';
import { ClientMatchController } from '../src/state/match-controller.js';
import {
  clearMirrorChallenges,
  loadSolvedMirrorChallenges
} from '../src/state/mirror-progress.js';
import { clearProgression } from '../src/state/progression.js';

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

describe('Mirror Challenges (#29)', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('defines all 3 puzzles with full EN/ES/IT localization and stage_mirror.webp background', () => {
    expect(MIRROR_CHALLENGES).toHaveLength(3);
    for (const puzzle of MIRROR_CHALLENGES) {
      expect(getArenaStageForMatch('demian-crimson-pact', null, null, puzzle.id).id).toBe(
        'station4_mirror'
      );
      for (const loc of SUPPORTED_LOCALES) {
        expect(puzzle.title[loc].trim().length).toBeGreaterThan(0);
        expect(puzzle.summary[loc].trim().length).toBeGreaterThan(0);
        expect(puzzle.objective[loc].trim().length).toBeGreaterThan(0);
        expect(puzzle.hint[loc].trim().length).toBeGreaterThan(0);
      }
    }
    expect(getNextMirrorChallengeId('mirror_1_discontinuous')).toBe('mirror_2_sequence_surge');
    expect(getNextMirrorChallengeId('mirror_3_self_combat')).toBeNull();
  });

  it('solves Mirror 1 (Discontinuous Column repair -> Lv8 win) through legal controller moves', () => {
    const localStorage = createMemoryStorage();
    vi.stubGlobal('window', { localStorage, location: { search: '' } });
    clearMirrorChallenges();
    clearProgression();

    const ctrl = new ClientMatchController({ aiDelayMs: 0 });
    ctrl.startMirrorChallenge('mirror_1_discontinuous');

    let snap = ctrl.getSnapshot();
    expect(snap.activeMirrorChallengeId).toBe('mirror_1_discontinuous');
    expect(snap.activeMirrorChallengeSolved).toBe(false);

    const repairMove = snap.humanLegalMoves.find((d) => d.move.type === 'REPAIR_COLUMN');
    expect(repairMove).toBeDefined();
    ctrl.dispatchExplicitMove(repairMove!.move);

    snap = ctrl.getSnapshot();
    const invokeLv8 = snap.humanLegalMoves.find((d) => d.move.type === 'INVOKE_HERO');
    expect(invokeLv8).toBeDefined();
    ctrl.dispatchExplicitMove(invokeLv8!.move);

    snap = ctrl.getSnapshot();
    expect(snap.humanView?.winner).toBe('p1');
    expect(snap.activeMirrorChallengeSolved).toBe(true);
    expect(loadSolvedMirrorChallenges().has('mirror_1_discontinuous')).toBe(true);
    expect(snap.lastMatchRewards?.xpGained).toBe(120);

    ctrl.dispose();
  });

  it('solves Mirror 2 (Power Area Force boost breakthrough) and Mirror 3 (Self-Combat)', () => {
    const localStorage = createMemoryStorage();
    vi.stubGlobal('window', { localStorage, location: { search: '' } });
    clearMirrorChallenges();
    clearProgression();

    // Mirror 2: Power-Up (+5F) -> Battle -> Defeat rival Alpha Hero
    const ctrl2 = new ClientMatchController({ aiDelayMs: 0 });
    ctrl2.startMirrorChallenge('mirror_2_sequence_surge');
    let snap2 = ctrl2.getSnapshot();

    const powerMove = snap2.humanLegalMoves.find(
      (d) => d.move.type === 'ACTIVATE_POWER_AREA_CARD'
    );
    expect(powerMove).toBeDefined();
    ctrl2.dispatchExplicitMove(powerMove!.move);

    snap2 = ctrl2.getSnapshot();
    while (snap2.humanView!.priority.kind !== 'NONE') {
      if (snap2.aiThinking) ctrl2.stepAiOnce();
      else ctrl2.passPriority();
      snap2 = ctrl2.getSnapshot();
    }
    ctrl2.advancePhase();
    snap2 = ctrl2.getSnapshot();
    expect(snap2.humanView!.phase).toBe('BATTLE');

    const atk2 = snap2.humanLegalMoves.find((d) => d.move.type === 'DECLARE_ATTACK');
    expect(atk2).toBeDefined();
    ctrl2.dispatchExplicitMove(atk2!.move);
    snap2 = ctrl2.getSnapshot();
    expect(snap2.activeMirrorChallengeSolved).toBe(true);
    expect(loadSolvedMirrorChallenges().has('mirror_2_sequence_surge')).toBe(true);
    ctrl2.dispose();

    // Mirror 3: Attack your own Alpha Hero in Battle Phase
    const ctrl3 = new ClientMatchController({ aiDelayMs: 0 });
    ctrl3.startMirrorChallenge('mirror_3_self_combat');
    let snap3 = ctrl3.getSnapshot();
    const selfHeroId = snap3.humanView!.self.columns[1].cards[0]!;
    const selfAtk = snap3.humanLegalMoves.find(
      (d) => d.move.type === 'DECLARE_ATTACK' && d.move.targetInstanceId === selfHeroId
    );
    expect(selfAtk).toBeDefined();
    ctrl3.dispatchExplicitMove(selfAtk!.move);

    snap3 = ctrl3.getSnapshot();
    expect(snap3.activeMirrorChallengeSolved).toBe(true);
    expect(loadSolvedMirrorChallenges().has('mirror_3_self_combat')).toBe(true);
    ctrl3.dispose();
  });
});
