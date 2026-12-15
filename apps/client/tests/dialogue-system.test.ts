import { afterEach, describe, expect, it, vi } from 'vitest';
import { getAvatarById } from '../src/config/avatars.js';
import {
  STORY_DIALOGUE_SCENES,
  getPreMatchDialogueForDeck
} from '../src/config/story-dialogues.js';
import { SUPPORTED_LOCALES } from '../src/i18n/index.js';
import {
  clearSeenDialogues,
  hasSeenDialogue
} from '../src/state/dialogue-progress.js';
import { ClientMatchController } from '../src/state/match-controller.js';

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

describe('Narrative dialogue system (#15)', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('has complete EN/ES/IT localization and valid avatars for every story scene', () => {
    const scenes = Object.values(STORY_DIALOGUE_SCENES);
    expect(scenes.length).toBeGreaterThanOrEqual(10);
    for (const scene of scenes) {
      expect(scene.lines.length).toBeGreaterThan(0);
      for (const line of scene.lines) {
        const avatar = getAvatarById(line.speakerId);
        expect(avatar.id).toBe(line.speakerId);
        for (const loc of SUPPORTED_LOCALES) {
          expect(line.text[loc].trim().length).toBeGreaterThan(0);
        }
      }
    }
    expect(getPreMatchDialogueForDeck('gladiators-heart')?.id).toBe('station1_carl_pre');
    expect(getPreMatchDialogueForDeck('demian-crimson-pact')?.id).toBe('station4_demian_pre');
  });

  it('advances multi-line dialogues, supports immediate Skip, and marks scenes seen', () => {
    const localStorage = createMemoryStorage();
    vi.stubGlobal('window', { localStorage, location: { search: '' } });
    clearSeenDialogues();

    const controller = new ClientMatchController({ aiDelayMs: 0 });
    expect(controller.triggerDialogue('station0_intro')).toBe(true);
    expect(controller.getSnapshot().activeDialogue?.lineIndex).toBe(0);

    controller.advanceDialogue();
    expect(controller.getSnapshot().activeDialogue?.lineIndex).toBe(1);

    controller.skipDialogue();
    expect(controller.getSnapshot().activeDialogue).toBeNull();
    expect(hasSeenDialogue('station0_intro')).toBe(true);

    controller.dispose();
  });

  it('skips previously seen dialogues when skipSeenDialogues is enabled unless forced', () => {
    const localStorage = createMemoryStorage();
    vi.stubGlobal('window', { localStorage, location: { search: '' } });

    const controller = new ClientMatchController({ aiDelayMs: 0 });
    controller.triggerDialogue('station1_carl_pre');
    while (controller.getSnapshot().activeDialogue) {
      controller.advanceDialogue();
    }
    expect(hasSeenDialogue('station1_carl_pre')).toBe(true);

    controller.setSkipSeenDialogues(true);
    expect(controller.getSnapshot().skipSeenDialogues).toBe(true);
    expect(controller.triggerDialogue('station1_carl_pre')).toBe(false);
    expect(controller.getSnapshot().activeDialogue).toBeNull();

    expect(controller.triggerDialogue('station1_carl_pre', { force: true })).toBe(true);
    expect(controller.getSnapshot().activeDialogue?.scene.id).toBe('station1_carl_pre');

    controller.dispose();
  });

  it('shows pre-match story dialogue on interactive startMatch and restores match flow on skip', () => {
    const localStorage = createMemoryStorage();
    vi.stubGlobal('window', { localStorage, location: { search: '' } });

    const controller = new ClientMatchController({ aiDelayMs: 250 });
    controller.setDeckSelection('gladiators-heart', 'takeshi-neo-blade');
    controller.startMatch(42);

    const openSnap = controller.getSnapshot();
    expect(openSnap.activeDialogue?.scene.id).toBe('station2_takeshi_pre');

    controller.skipDialogue();
    expect(controller.getSnapshot().activeDialogue).toBeNull();
    expect(hasSeenDialogue('station2_takeshi_pre')).toBe(true);

    controller.dispose();
  });
});
