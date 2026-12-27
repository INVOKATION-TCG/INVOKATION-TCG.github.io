import type { AiDifficultyProfile } from '@invokation/engine';
import type { LocaleCode } from '../i18n/index.js';
import type { AvatarId } from './avatars.js';
import type { ArenaStageId } from './stages.js';

export interface CampaignEncounter {
  id: string;
  stationNumber: 1 | 2 | 3 | 4 | 5;
  order: number;
  aiProfile: AiDifficultyProfile;
  opponentAvatarId: AvatarId;
  opponentDeckId: string;
  stageId: ArenaStageId;
  preDialogueId: string;
  postDialogueId: string;
  rewardAvatarId: AvatarId;
  rewardPackId: string;
  title: Record<LocaleCode, string>;
  loreBrief: Record<LocaleCode, string>;
  rewardLabel: Record<LocaleCode, string>;
}

export const STATION_1_ENCOUNTERS: readonly CampaignEncounter[] = [
  {
    id: 's1_carl_practice',
    stationNumber: 1,
    order: 1,
    aiProfile: 'STANDARD',
    opponentAvatarId: 'carl',
    opponentDeckId: 'gladiators-heart',
    stageId: 'station1_carl_house',
    preDialogueId: 'station1_carl_pre',
    postDialogueId: 'station1_carl_post',
    rewardAvatarId: 'carl',
    rewardPackId: 'gladiator_pack',
    title: {
      en: "Carl · The Gladiators' Brotherhood",
      es: 'Carl · La Hermandad de Gladiadores',
      it: 'Carl · La Fratellanza dei Gladiatori'
    },
    loreBrief: {
      en: "Face Carl's Gladiator's Heart: honorable Gladiatori di Cuore who unite gladiator discipline with Lionheart beast traits, contrasting the ruthless Barbari.",
      es: 'Enfrenta a Corazón de Gladiador de Carl: los honorables Gladiatori di Cuore que combinan disciplina de gladiador y rasgos de bestia, frente a los despiadados Barbari.',
      it: 'Affronta Cuore di Gladiatore di Carl: gli onorevoli Gladiatori di Cuore che uniscono disciplina e tratti bestia, contro gli spietati Barbari.'
    },
    rewardLabel: {
      en: "Carl Avatar + Gladiator's Heart Packs",
      es: 'Avatar de Carl + Sobres Corazón de Gladiador',
      it: 'Avatar di Carl + Bustine Cuore di Gladiatore'
    }
  },
  {
    id: 's1_renn_duel',
    stationNumber: 1,
    order: 2,
    aiProfile: 'STANDARD',
    opponentAvatarId: 'renn',
    opponentDeckId: 'mages-wisdom',
    stageId: 'station1_carl_house',
    preDialogueId: 'station1_renn_pre',
    postDialogueId: 'station1_renn_post',
    rewardAvatarId: 'renn',
    rewardPackId: 'wizard_pack',
    title: {
      en: "Renn · Three-Card Pack Sparring",
      es: 'Renn · Práctica de Sobre Mixto',
      it: 'Renn · Allenamento con Bustina'
    },
    loreBrief: {
      en: "Spar with Renn while Luna and Sarah cheer on: learn to blend Mage's Wisdom Aligners, Ark recovery, and tournament prep before Now or Never!.",
      es: 'Practica con Renn mientras Luna y Sarah observan: domina Alineadores de Sabiduría del Mago, recuperación del Arca y mezcla táctica rumbo al torneo Now or Never!.',
      it: 'Allenati con Renn mentre Luna e Sarah fanno il tifo: padroneggia Allineatori di Saggezza del Mago e recupero dall’Arca verso Now or Never!.'
    },
    rewardLabel: {
      en: "Renn Avatar + Mage's Wisdom Packs",
      es: 'Avatar de Renn + Sobres Sabiduría del Mago',
      it: 'Avatar di Renn + Bustine Saggezza del Mago'
    }
  }
];

export const STATION_2_ENCOUNTERS: readonly CampaignEncounter[] = [
  {
    id: 's2_takeshi_qualifier',
    stationNumber: 2,
    order: 1,
    aiProfile: 'VETERAN',
    opponentAvatarId: 'takeshi',
    opponentDeckId: 'takeshi-neo-blade',
    stageId: 'station2_first_rounds',
    preDialogueId: 'station2_takeshi_pre',
    postDialogueId: 'station2_takeshi_post',
    rewardAvatarId: 'takeshi',
    rewardPackId: 'silent_mirror_pack',
    title: {
      en: 'Takeshi · Qualifiers Round',
      es: 'Takeshi · Ronda Clasificatoria',
      it: 'Takeshi · Turno di Qualificazione'
    },
    loreBrief: {
      en: 'Face Takeshi of the School of the Silent Mirror in the opening Now or Never! bracket — serene tempo, hand bounces, and Battle ambushes.',
      es: 'Enfrenta a Takeshi de la Escuela del Espejo Silencioso en las clasificatorias de Now or Never!: serenidad, retornos a mano y emboscadas en Batalla.',
      it: 'Affronta Takeshi della Scuola dello Specchio Silenzioso nelle qualificazioni di Now or Never!: quiete, ritorni in mano e imboscate in Battaglia.'
    },
    rewardLabel: {
      en: 'Takeshi Avatar + Silent Mirror Packs',
      es: 'Avatar de Takeshi + Sobres Espejo Silencioso',
      it: 'Avatar di Takeshi + Bustine Specchio Silenzioso'
    }
  },
  {
    id: 's2_kefla_top8',
    stationNumber: 2,
    order: 2,
    aiProfile: 'VETERAN',
    opponentAvatarId: 'kefla',
    opponentDeckId: 'kefla-atlantean-tide',
    stageId: 'station2_top8',
    preDialogueId: 'station2_kefla_pre',
    postDialogueId: 'station2_kefla_post',
    rewardAvatarId: 'kefla',
    rewardPackId: 'corporate_tech_pack',
    title: {
      en: 'Kefla · Corporate Top 8',
      es: 'Kefla · Top 8 Corporativo',
      it: 'Kefla · Top 8 Corporativo'
    },
    loreBrief: {
      en: 'Outplay Neo/Corporation strategist Kefla and her high-budget promotional deck built around precision lockdowns and card advantage.',
      es: 'Supera a Kefla de la Corporación y su mazo promocional de alto presupuesto basado en bloqueos precisos y ventaja de mano.',
      it: 'Supera Kefla della Corporazione e il suo mazzo promozionale ad alto budget basato su blocchi tattici e vantaggio carte.'
    },
    rewardLabel: {
      en: 'Kefla Avatar + Corporate Tech Packs',
      es: 'Avatar de Kefla + Sobres Estrategia Corporativa',
      it: 'Avatar di Kefla + Bustine Strategia Aziendale'
    }
  }
];

export const STATION_3_ENCOUNTERS: readonly CampaignEncounter[] = [
  {
    id: 's3_lara_final',
    stationNumber: 3,
    order: 1,
    aiProfile: 'CHAMPION',
    opponentAvatarId: 'lara',
    opponentDeckId: 'amazonica-force',
    stageId: 'station3_grand_final',
    preDialogueId: 'station3_lara_pre',
    postDialogueId: 'station3_lara_post',
    rewardAvatarId: 'lara',
    rewardPackId: 'amazonica_pack',
    title: {
      en: 'Lara Costa · Now or Never! Grand Final',
      es: 'Lara Costa · Gran Final Now or Never!',
      it: 'Lara Costa · Gran Finale Now or Never!'
    },
    loreBrief: {
      en: 'Reach the 8th Level in the Now or Never! Grand Final against reigning Champion Lara Costa and her unyielding Amazonica Force.',
      es: 'Alcanza el Octavo Nivel en la Gran Final de Now or Never! ante la campeona Lara Costa y su implacable Fuerza Amazónica.',
      it: 'Raggiungi l’Ottavo Livello nella Gran Finale di Now or Never! contro la campionessa Lara Costa e la sua Forza Amazzone.'
    },
    rewardLabel: {
      en: 'Lara Costa Avatar + 3-Card Amazonica Packs',
      es: 'Avatar de Lara Costa + Sobres de 3 Cartas Amazonas',
      it: 'Avatar di Lara Costa + Bustine da 3 Carte Amazzoni'
    }
  }
];

export const STATION_4_ENCOUNTERS: readonly CampaignEncounter[] = [
  {
    id: 's4_demian_mirror',
    stationNumber: 4,
    order: 1,
    aiProfile: 'CHAMPION',
    opponentAvatarId: 'demian',
    opponentDeckId: 'demian-crimson-pact',
    stageId: 'station4_mirror',
    preDialogueId: 'station4_demian_pre',
    postDialogueId: 'station4_demian_post',
    rewardAvatarId: 'demian',
    rewardPackId: 'duat_heka_pack',
    title: {
      en: 'Demian · Ren vs Sheut',
      es: 'Demian · Ren vs Sheut',
      it: 'Demian · Ren contro Sheut'
    },
    loreBrief: {
      en: "Face Demian beneath the purple eclipse with his Guardians of the Duat & Heka: master Ark manipulation and the Gladiator's Mirror without losing composure.",
      es: 'Enfrenta a Demian bajo el eclipse púrpura con Guardianes de la Duat y Heka: domina el Espejo del Gladiador y el control del Arca.',
      it: 'Affronta Demian sotto l’eclissi viola con Guardiani della Duat & Heka: padroneggia lo Specchio del Gladiatore e il controllo dell’Arca.'
    },
    rewardLabel: {
      en: 'Demian Avatar + Guardians of the Duat Packs',
      es: 'Avatar de Demian + Sobres Guardianes de la Duat',
      it: 'Avatar di Demian + Bustine Guardiani della Duat'
    }
  }
];

export const STATION_5_ENCOUNTERS: readonly CampaignEncounter[] = [
  {
    id: 's5_carl_bloom',
    stationNumber: 5,
    order: 1,
    aiProfile: 'CHAMPION',
    opponentAvatarId: 'carl',
    opponentDeckId: 'gladiators-heart',
    stageId: 'station5_bloom',
    preDialogueId: 'station5_carl_pre',
    postDialogueId: 'station5_epilogue',
    rewardAvatarId: 'carl',
    rewardPackId: 'fifth_season_pack',
    title: {
      en: 'Carl · Expanded Rematch',
      es: 'Carl · Revancha con Expansión',
      it: 'Carl · Rivincita con Espansione'
    },
    loreBrief: {
      en: "Duel Carl once more beneath the blooming Tree of the Fifth Season as his Gladiatori di Cuore celebrate the end of the tournament arc.",
      es: 'Enfrenta nuevamente a Carl bajo el Árbol floreciente de la Quinta Estación con su mazo expandido.',
      it: 'Sfida di nuovo Carl sotto l’Albero in fiore della Quinta Stagione con il suo mazzo ampliato.'
    },
    rewardLabel: {
      en: 'Tree Sanctuary Memory + Fifth Season Pack',
      es: 'Recuerdo del Árbol + Sobre Quinta Estación',
      it: 'Ricordo dell’Albero + Bustina Quinta Stagione'
    }
  },
  {
    id: 's5_renn_bloom',
    stationNumber: 5,
    order: 2,
    aiProfile: 'CHAMPION',
    opponentAvatarId: 'renn',
    opponentDeckId: 'mages-wisdom',
    stageId: 'station5_bloom',
    preDialogueId: 'station5_renn_pre',
    postDialogueId: 'station5_end_lara',
    rewardAvatarId: 'tree_guardian',
    rewardPackId: 'fifth_season_pack',
    title: {
      en: 'Renn · Blooming Finale',
      es: 'Renn · Cierre de la Quinta Estación',
      it: 'Renn · Finale della Fioritura'
    },
    loreBrief: {
      en: "Face Renn's expanded Mage's Wisdom and witness Lara's parting warning as Book 1 draws to a close.",
      es: 'Desafía la versión expandida de Sabiduría del Mago de Renn y descubre el epílogo de Lara al cerrar el Libro 1.',
      it: 'Affronta la lista ampliata di Saggezza del Mago di Renn e scopri l’epilogo di Lara a chiusura del Libro 1.'
    },
    rewardLabel: {
      en: 'Tree Guardian Avatar + Book 1 Finale',
      es: 'Avatar Guardián del Árbol + Epílogo Libro 1',
      it: 'Avatar Guardiano dell’Albero + Finale Libro 1'
    }
  }
];

export const ALL_CAMPAIGN_ENCOUNTERS: readonly CampaignEncounter[] = [
  ...STATION_1_ENCOUNTERS,
  ...STATION_2_ENCOUNTERS,
  ...STATION_3_ENCOUNTERS,
  ...STATION_4_ENCOUNTERS,
  ...STATION_5_ENCOUNTERS
];

const ENCOUNTER_BY_ID = new Map<string, CampaignEncounter>(
  ALL_CAMPAIGN_ENCOUNTERS.map((encounter) => [encounter.id, encounter])
);

export function getCampaignEncounterById(id: string): CampaignEncounter | null {
  return ENCOUNTER_BY_ID.get(id) ?? null;
}
