import { afterEach, describe, expect, it, vi } from 'vitest';
import { getAvatarById } from '../src/config/avatars.js';
import {
  STATION_1_ENCOUNTERS,
  getCampaignEncounterById
} from '../src/config/campaign-stations.js';
import { getArenaStageForMatch } from '../src/config/stages.js';
import { getDialogueSceneById } from '../src/config/story-dialogues.js';
import { SUPPORTED_LOCALES } from '../src/i18n/index.js';
import {
  clearCampaignProgress,
  loadCampaignProgress,
  recordCampaignVictory
} from '../src/state/campaign-progress.js';
import { clearSeenDialogues } from '../src/state/dialogue-progress.js';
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

describe('Campaign Station 1 — Carl & Renn (#16)', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('defines Station 1 encounters with full EN/ES/IT lore, avatars, stages, and dialogues', () => {
    expect(STATION_1_ENCOUNTERS).toHaveLength(2);
    for (const enc of STATION_1_ENCOUNTERS) {
      expect(getAvatarById(enc.opponentAvatarId).id).toBe(enc.opponentAvatarId);
      expect(getDialogueSceneById(enc.preDialogueId)).not.toBeNull();
      expect(getDialogueSceneById(enc.postDialogueId)).not.toBeNull();
      expect(getArenaStageForMatch(enc.opponentDeckId, null, enc.id).id).toBe('station1_carl_house');
      for (const loc of SUPPORTED_LOCALES) {
        expect(enc.title[loc].trim().length).toBeGreaterThan(0);
        expect(enc.loreBrief[loc].trim().length).toBeGreaterThan(0);
        expect(enc.rewardLabel[loc].trim().length).toBeGreaterThan(0);
      }
    }
    expect(getCampaignEncounterById('s1_carl_practice')?.rewardPackId).toBe('gladiator_pack');
    expect(getCampaignEncounterById('s1_renn_duel')?.rewardPackId).toBe('wizard_pack');
  });

  it('launches a Station 1 encounter with pre-match dialogue and persists victory rewards', () => {
    const localStorage = createMemoryStorage();
    vi.stubGlobal('window', { localStorage, location: { search: '' } });
    clearSeenDialogues();
    clearCampaignProgress();

    const ctrl = new ClientMatchController({ aiDelayMs: 0 });
    ctrl.startCampaignEncounter('s1_carl_practice', 77);

    const openSnap = ctrl.getSnapshot();
    expect(openSnap.screen).toBe('MATCH');
    expect(openSnap.activeCampaignEncounterId).toBe('s1_carl_practice');
    expect(openSnap.selectedAiDeckId).toBe('gladiators-heart');
    expect(openSnap.activeDialogue?.scene.id).toBe('station1_carl_pre');

    ctrl.skipDialogue();
    expect(ctrl.getSnapshot().activeDialogue).toBeNull();

    const progress = recordCampaignVictory('s1_carl_practice', {
      avatarId: 'carl',
      packId: 'gladiator_pack'
    });
    expect(progress.completedEncounters).toContain('s1_carl_practice');
    expect(progress.unlockedAvatars).toContain('carl');
    expect(progress.unlockedPacks).toContain('gladiator_pack');
    expect(loadCampaignProgress().completedEncounters).toContain('s1_carl_practice');

    ctrl.dispose();
  });
});
