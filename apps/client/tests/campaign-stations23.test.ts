import { afterEach, describe, expect, it, vi } from 'vitest';
import { getAvatarById } from '../src/config/avatars.js';
import {
  STATION_2_ENCOUNTERS,
  STATION_3_ENCOUNTERS,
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

describe('Campaign Stations 2 & 3 — Now or Never! Tournament (#17)', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('defines Stations 2 & 3 encounters with valid avatars, 2.5D stages, dialogues, and EN/ES/IT copy', () => {
    expect(STATION_2_ENCOUNTERS).toHaveLength(2);
    expect(STATION_3_ENCOUNTERS).toHaveLength(1);

    const all = [...STATION_2_ENCOUNTERS, ...STATION_3_ENCOUNTERS];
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

    expect(getCampaignEncounterById('s2_takeshi_qualifier')?.stageId).toBe('station2_first_rounds');
    expect(getCampaignEncounterById('s2_kefla_top8')?.stageId).toBe('station2_top8');
    expect(getCampaignEncounterById('s3_lara_final')?.stageId).toBe('station3_grand_final');

    // Progressive AI 2.2 difficulty curve (#76): Season 1 STANDARD -> Season 2 VETERAN -> Season 3+ CHAMPION
    expect(getCampaignEncounterById('s1_carl_practice')?.aiProfile).toBe('STANDARD');
    expect(getCampaignEncounterById('s1_renn_duel')?.aiProfile).toBe('STANDARD');
    expect(getCampaignEncounterById('s2_takeshi_qualifier')?.aiProfile).toBe('VETERAN');
    expect(getCampaignEncounterById('s2_kefla_top8')?.aiProfile).toBe('VETERAN');
    expect(getCampaignEncounterById('s3_lara_final')?.aiProfile).toBe('CHAMPION');
    expect(getCampaignEncounterById('s4_demian_mirror')?.aiProfile).toBe('CHAMPION');
  });

  it('launches Station 3 Grand Final vs Lara Costa and records Amazonica pack unlock', () => {
    const localStorage = createMemoryStorage();
    vi.stubGlobal('window', { localStorage, location: { search: '' } });
    clearSeenDialogues();
    clearCampaignProgress();

    const ctrl = new ClientMatchController({ aiDelayMs: 0 });
    ctrl.startCampaignEncounter('s3_lara_final', 88);

    const snap = ctrl.getSnapshot();
    expect(snap.activeCampaignEncounterId).toBe('s3_lara_final');
    expect(snap.selectedAiDeckId).toBe('amazonica-force');
    expect(snap.activeDialogue?.scene.id).toBe('station3_lara_pre');

    ctrl.skipDialogue();

    const progress = recordCampaignVictory('s3_lara_final', {
      avatarId: 'lara',
      packId: 'amazonica_pack'
    });
    expect(progress.completedEncounters).toContain('s3_lara_final');
    expect(progress.unlockedAvatars).toContain('lara');
    expect(progress.unlockedPacks).toContain('amazonica_pack');
    expect(loadCampaignProgress().unlockedPacks).toContain('amazonica_pack');

    ctrl.dispose();
  });
});
