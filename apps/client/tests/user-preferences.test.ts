import { afterEach, describe, expect, it, vi } from 'vitest';
import { SoundManager } from '../src/audio/sound-manager.js';
import { ClientMatchController } from '../src/state/match-controller.js';
import { clearMirrorChallenges, loadSolvedMirrorChallenges } from '../src/state/mirror-progress.js';
import {
  DEFAULT_USER_PREFERENCES,
  USER_PREFERENCES_STORAGE_KEY,
  isDevModeActive,
  loadUserPreferences
} from '../src/state/user-preferences.js';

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

describe('UserPreferences persistence', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('returns default preferences when window or localStorage is unavailable', () => {
    expect(loadUserPreferences()).toEqual(DEFAULT_USER_PREFERENCES);
  });

  it('persists and restores all controller and sound preferences without clobbering each other', () => {
    const localStorage = createMemoryStorage();
    vi.stubGlobal('window', { localStorage, location: { search: '' } });

    const firstController = new ClientMatchController({ aiDelayMs: 0 });
    const firstAudio = new SoundManager();

    firstController.toggleAccessibilityMode();
    firstController.toggleAnimations();
    firstController.toggleBluffMode();
    firstController.setPlayMode('DEV');
    firstController.setAiPacing('SLOW');
    firstController.setAiDifficulty('VETERAN');
    firstController.setLocale('es');
    firstController.setDeckSelection('mages-wisdom', 'gladiators-heart');
    firstAudio.setMusicVolume(0.4);
    firstAudio.setSfxVolume(0.55);

    const restoredController = new ClientMatchController({ aiDelayMs: 0 });
    const restoredAudio = new SoundManager();
    const snap = restoredController.getSnapshot();

    expect(snap.accessibilityEnabled).toBe(false);
    expect(snap.animationsEnabled).toBe(false);
    expect(snap.bluffEnabled).toBe(false);
    expect(snap.playMode).toBe('DEV');
    expect(snap.devRevealAiHand).toBe(true);
    expect(snap.aiPacing).toBe('SLOW');
    expect(snap.aiDifficulty).toBe('VETERAN');
    expect(snap.locale).toBe('es');
    expect(snap.selectedPlayerDeckId).toBe('mages-wisdom');
    expect(snap.selectedAiDeckId).toBe('gladiators-heart');
    expect(restoredAudio.getMusicVolume()).toBe(0.4);
    expect(restoredAudio.getSfxVolume()).toBe(0.55);

    restoredController.setPlayMode('PLAYER');
    expect(restoredController.getSnapshot().playMode).toBe('PLAYER');
    expect(restoredController.getSnapshot().devRevealAiHand).toBe(false);
    restoredController.toggleDevRevealAiHand();
    expect(restoredController.getSnapshot().devRevealAiHand).toBe(false);
    expect(isDevModeActive()).toBe(false);

    firstController.dispose();
    restoredController.dispose();
  });

  it('persists bluffEnabled when toggled during an active match', () => {
    const localStorage = createMemoryStorage();
    vi.stubGlobal('window', { localStorage, location: { search: '' } });

    const controller = new ClientMatchController({ aiDelayMs: 0 });
    controller.startMatch(101);
    expect(controller.getSnapshot().bluffEnabled).toBe(true);

    controller.toggleBluffMode();
    expect(controller.getSnapshot().bluffEnabled).toBe(false);

    const reloaded = new ClientMatchController({ aiDelayMs: 0 });
    expect(reloaded.getSnapshot().bluffEnabled).toBe(false);

    controller.dispose();
    reloaded.dispose();
  });

  it('falls back safely on corrupted JSON, invalid types, out-of-range volumes, and unknown deck IDs', () => {
    const localStorage = createMemoryStorage();
    vi.stubGlobal('window', { localStorage, location: { search: '' } });

    localStorage.setItem(USER_PREFERENCES_STORAGE_KEY, '{not-valid-json');
    expect(loadUserPreferences(['gladiators-heart', 'mages-wisdom'])).toEqual(
      DEFAULT_USER_PREFERENCES
    );

    localStorage.setItem(
      USER_PREFERENCES_STORAGE_KEY,
      JSON.stringify({
        accessibilityEnabled: 'yes',
        bluffEnabled: 0,
        devRevealAiHand: null,
        aiPacing: 'WARP',
        aiDifficulty: 'GODLIKE',
        locale: 'fr',
        selectedPlayerDeckId: 'gladiators-heart-alpha',
        selectedAiDeckId: '',
        selectedPlayerAvatarId: 'unknown-avatar',
        musicVolume: 4.5,
        sfxVolume: -0.25
      })
    );

    expect(loadUserPreferences(['gladiators-heart', 'mages-wisdom'])).toEqual({
      playMode: null,
      accessibilityEnabled: true,
      animationsEnabled: true,
      bluffEnabled: true,
      devRevealAiHand: false,
      aiPacing: 'NORMAL',
      aiDifficulty: 'CHAMPION',
      locale: 'en',
      selectedPlayerDeckId: 'gladiators-heart',
      selectedAiDeckId: 'mages-wisdom',
      selectedPlayerAvatarId: 'starter_1m',
      skipSeenDialogues: false,
      musicVolume: 1,
      sfxVolume: 0
    });
  });

  it('migrates legacy individual audio volume keys when unified storage is absent', () => {
    const localStorage = createMemoryStorage();
    localStorage.setItem('invokation.audio.musicVolume', '0.25');
    localStorage.setItem('invokation.audio.sfxVolume', '0.9');
    vi.stubGlobal('window', { localStorage });

    expect(loadUserPreferences()).toMatchObject({
      musicVolume: 0.25,
      sfxVolume: 0.9
    });
  });

  it('respects ?dev=1 URL override even when persisted devRevealAiHand is false', () => {
    const localStorage = createMemoryStorage();
    localStorage.setItem(
      USER_PREFERENCES_STORAGE_KEY,
      JSON.stringify({ devRevealAiHand: false })
    );
    vi.stubGlobal('window', { localStorage, location: { search: '?dev=1' } });

    const controller = new ClientMatchController({ aiDelayMs: 0 });
    expect(controller.getSnapshot().playMode).toBe('DEV');
    expect(controller.getSnapshot().devRevealAiHand).toBe(true);
    expect(isDevModeActive()).toBe(true);
    controller.dispose();
  });

  it('does not pollute player Mirror/Progression storage when running in DEV mode', () => {
    const localStorage = createMemoryStorage();
    vi.stubGlobal('window', { localStorage, location: { search: '' } });
    clearMirrorChallenges();

    const controller = new ClientMatchController({ aiDelayMs: 0 });
    controller.setPlayMode('DEV');
    controller.startMirrorChallenge('mirror_1_discontinuous');
    const repairMove = controller.getSnapshot().humanLegalMoves.find((d) => d.move.type === 'REPAIR_COLUMN');
    controller.dispatchExplicitMove(repairMove!.move);
    const invokeLv8 = controller.getSnapshot().humanLegalMoves.find((d) => d.move.type === 'INVOKE_HERO');
    controller.dispatchExplicitMove(invokeLv8!.move);

    expect(controller.getSnapshot().activeMirrorChallengeSolved).toBe(true);
    expect(controller.getSnapshot().lastMatchRewards).toEqual({ xpGained: 0, aureasGained: 0 });
    expect(loadSolvedMirrorChallenges().has('mirror_1_discontinuous')).toBe(false);
    controller.dispose();
  });

  it('resets all player progression and returns playMode to null via resetPlayerProgress()', () => {
    const localStorage = createMemoryStorage();
    vi.stubGlobal('window', { localStorage, location: { search: '' } });

    const controller = new ClientMatchController({ aiDelayMs: 0 });
    controller.setPlayMode('PLAYER');
    controller.setDeckSelection('amazonica-force', 'demian-crimson-pact');
    controller.resetPlayerProgress();

    expect(controller.getSnapshot().playMode).toBeNull();
    expect(controller.getSnapshot().selectedPlayerDeckId).toBe('mages-wisdom');
    expect(loadUserPreferences().playMode).toBeNull();
    controller.dispose();
  });
});
