import { afterEach, describe, expect, it, vi } from 'vitest';
import { getAvatarById } from '../src/config/avatars.js';
import {
  STATION_4_ENCOUNTERS,
  STATION_5_ENCOUNTERS,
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

describe('Campaign Stations 4 & 5 — Demian & Blooming Finale (#22)', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('defines Stations 4 & 5 encounters with valid avatars, 2.5D stages, dialogues, and EN/ES/IT copy', () => {
    expect(STATION_4_ENCOUNTERS).toHaveLength(1);
    expect(STATION_5_ENCOUNTERS).toHaveLength(2);

    const all = [...STATION_4_ENCOUNTERS, ...STATION_5_ENCOUNTERS];
    for (const enc of all) {
      expect(getAvatarById(enc.opponentAvatarId).id).toBe(enc.opponentAvatarId);
      expect(getDialogueSceneById(enc.preDialogueId)).not.toBeNull();
      expect(getDialogueSceneById(enc.postDialogueId)).not.toBeNull();
      expect(getArenaStageForMatch(enc.opponentDeckId, null, enc.id).id).toBe(enc.stageId);
      for (const loc of SUPPORTED_LOCALES) {
        expect(enc.title[loc].trim().length).toBeGreaterThan(0);
        expect(enc.loreBrief[loc].trim().length).toBeGreaterThan(0);
        expect(enc.rewardLabel[loc].trim().length).toBeGreaterThan(0);
      }
    }

    expect(getCampaignEncounterById('s4_demian_mirror')?.stageId).toBe('station4_mirror');
    expect(getCampaignEncounterById('s5_carl_bloom')?.stageId).toBe('station5_bloom');
    expect(getCampaignEncounterById('s5_renn_bloom')?.postDialogueId).toBe('station5_end_lara');
  });

  it('launches Station 4 vs Demian and records Duat pack & avatar unlock', () => {
    const localStorage = createMemoryStorage();
    vi.stubGlobal('window', { localStorage, location: { search: '' } });
    clearSeenDialogues();
    clearCampaignProgress();

    const ctrl = new ClientMatchController({ aiDelayMs: 0 });
    ctrl.startCampaignEncounter('s4_demian_mirror', 95);

    const snap = ctrl.getSnapshot();
    expect(snap.activeCampaignEncounterId).toBe('s4_demian_mirror');
    expect(snap.selectedAiDeckId).toBe('demian-crimson-pact');
    expect(snap.activeDialogue?.scene.id).toBe('station4_demian_pre');

    ctrl.skipDialogue();

    const progress = recordCampaignVictory('s4_demian_mirror', {
      avatarId: 'demian',
      packId: 'duat_heka_pack'
    });
    expect(progress.completedEncounters).toContain('s4_demian_mirror');
    expect(progress.unlockedAvatars).toContain('demian');
    expect(progress.unlockedPacks).toContain('duat_heka_pack');
    expect(loadCampaignProgress().unlockedPacks).toContain('duat_heka_pack');

    ctrl.dispose();
  });
});
