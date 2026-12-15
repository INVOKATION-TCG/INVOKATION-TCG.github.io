import { getCampaignEncounterById } from './campaign-stations.js';
import { loadRoguelikeRun } from '../state/roguelike-progress.js';

export type ArenaStageId =
  | 'station0_sanctuary'
  | 'station1_carl_house'
  | 'station2_first_rounds'
  | 'station2_top8'
  | 'station3_grand_final'
  | 'station4_mirror'
  | 'station5_bloom'
  | 'colosseum_default';

export interface ArenaStageProfile {
  id: ArenaStageId;
  filename: string;
  assetGroup: 'stage' | 'card';
  alpha: number;
  offsetY: number;
  matFillColor: number;
  matFillAlpha: number;
  matStrokeColor: number;
  matStrokeAlpha: number;
}

export const ARENA_STAGES: Record<ArenaStageId, ArenaStageProfile> = {
  station0_sanctuary: {
    id: 'station0_sanctuary',
    filename: 'stage_tutorials2.webp',
    assetGroup: 'stage',
    alpha: 0.9,
    offsetY: 0,
    matFillColor: 0x1e4d2b,
    matFillAlpha: 0.08,
    matStrokeColor: 0x6ee7b7,
    matStrokeAlpha: 0.36
  },
  station1_carl_house: {
    id: 'station1_carl_house',
    filename: 'stage_Carl house.webp',
    assetGroup: 'stage',
    alpha: 0.92,
    offsetY: 0,
    matFillColor: 0x78481d,
    matFillAlpha: 0.06,
    matStrokeColor: 0xd4a442,
    matStrokeAlpha: 0.42
  },
  station2_first_rounds: {
    id: 'station2_first_rounds',
    filename: 'stage_1st rounds.webp',
    assetGroup: 'stage',
    alpha: 0.92,
    offsetY: 0,
    matFillColor: 0x5c4b37,
    matFillAlpha: 0.05,
    matStrokeColor: 0xe2b857,
    matStrokeAlpha: 0.42
  },
  station2_top8: {
    id: 'station2_top8',
    filename: 'stage_top8.webp',
    assetGroup: 'stage',
    alpha: 0.92,
    offsetY: 0,
    matFillColor: 0x1e3a5f,
    matFillAlpha: 0.07,
    matStrokeColor: 0x93c5fd,
    matStrokeAlpha: 0.44
  },
  station3_grand_final: {
    id: 'station3_grand_final',
    filename: 'Stage_final.webp',
    assetGroup: 'stage',
    alpha: 0.92,
    offsetY: 0,
    matFillColor: 0x7c5318,
    matFillAlpha: 0.06,
    matStrokeColor: 0xf0cb72,
    matStrokeAlpha: 0.48
  },
  station4_mirror: {
    id: 'station4_mirror',
    filename: 'stage_mirror.webp',
    assetGroup: 'stage',
    alpha: 0.9,
    offsetY: 0,
    matFillColor: 0x3b1d5e,
    matFillAlpha: 0.1,
    matStrokeColor: 0xc084fc,
    matStrokeAlpha: 0.42
  },
  station5_bloom: {
    id: 'station5_bloom',
    filename: 'stage_bloom2.webp',
    assetGroup: 'stage',
    alpha: 0.9,
    offsetY: 0,
    matFillColor: 0x20543a,
    matFillAlpha: 0.08,
    matStrokeColor: 0x86efac,
    matStrokeAlpha: 0.4
  },
  colosseum_default: {
    id: 'colosseum_default',
    filename: 'colosseum-arena-bg.webp',
    assetGroup: 'card',
    alpha: 0.95,
    offsetY: 0,
    matFillColor: 0x9c6e30,
    matFillAlpha: 0.02,
    matStrokeColor: 0x5c3d16,
    matStrokeAlpha: 0.45
  }
};

const DECK_TO_STAGE_ID: Record<string, ArenaStageId> = {
  'gladiators-heart': 'station1_carl_house',
  'mages-wisdom': 'station0_sanctuary',
  'takeshi-neo-blade': 'station2_first_rounds',
  'kefla-atlantean-tide': 'station2_top8',
  'amazonica-force': 'station3_grand_final',
  'demian-crimson-pact': 'station4_mirror'
};

export function getArenaStageForMatch(
  aiDeckId: string,
  activeTutorialId?: string | null,
  activeCampaignEncounterId?: string | null,
  activeMirrorChallengeId?: string | null,
  activeRoguelikeNodeId?: string | null
): ArenaStageProfile {
  if (activeMirrorChallengeId) {
    return ARENA_STAGES.station4_mirror;
  }
  if (activeTutorialId) {
    return ARENA_STAGES.station0_sanctuary;
  }
  if (activeRoguelikeNodeId) {
    const node = loadRoguelikeRun().nodes.find((entry) => entry.id === activeRoguelikeNodeId);
    if (node) {
      return ARENA_STAGES[node.stageId];
    }
  }
  if (activeCampaignEncounterId) {
    const encounter = getCampaignEncounterById(activeCampaignEncounterId);
    if (encounter) {
      return ARENA_STAGES[encounter.stageId];
    }
  }
  const stageId = DECK_TO_STAGE_ID[aiDeckId] ?? 'colosseum_default';
  return ARENA_STAGES[stageId];
}
