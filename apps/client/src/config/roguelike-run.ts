import type { AiDifficultyProfile, MapPathId } from '@invokation/engine';
import type { LocaleCode } from '../i18n/index.js';
import type { AvatarId } from './avatars.js';
import type { ArenaStageId } from './stages.js';

export type RoguelikePathId = MapPathId; // 'WARRIOR' | 'MERCHANT' | 'HERALD' | 'MAGE'
export type RoguelikeNodeType = 'DUEL' | 'ELITE' | 'SANCTUARY' | 'BOSS';

export interface RoguelikeNode {
  id: string;
  index: number;
  tier: number;
  path: RoguelikePathId;
  type: RoguelikeNodeType;
  nextIds: string[];
  opponentDeckId?: string;
  opponentAvatarId?: AvatarId;
  stageId: ArenaStageId;
  rewardAureas: number;
  rewardXp: number;
  title: Record<LocaleCode, string>;
  description: Record<LocaleCode, string>;
}

export function getRoguelikeNodeAiProfile(
  node: Pick<RoguelikeNode, 'type' | 'tier'>
): AiDifficultyProfile {
  if (node.type === 'BOSS' || node.type === 'ELITE') return 'CHAMPION';
  if (node.tier >= 2) return 'VETERAN';
  return 'STANDARD';
}

function nextSeeded(state: number): { value: number; state: number } {
  const next = (Math.imul(state, 1664525) + 1013904223) >>> 0;
  return { value: next / 0x100000000, state: next };
}

function pickFrom<T>(pool: readonly T[], rngState: number): { item: T; state: number } {
  const step = nextSeeded(rngState);
  const idx = Math.floor(step.value * pool.length) % pool.length;
  return { item: pool[idx]!, state: step.state };
}

interface NodeBlueprint {
  id: string;
  index: number;
  tier: number;
  path: RoguelikePathId;
  type: RoguelikeNodeType;
  nextIds: string[];
  stageId: ArenaStageId;
  rewardAureas: number;
  rewardXp: number;
  title: Record<LocaleCode, string>;
  description: Record<LocaleCode, string>;
  fixedOpponent?: { deckId: string; avatarId: AvatarId };
  poolKey?: 'early' | 'mid' | 'elite' | 'boss';
}

const OPPONENT_POOLS: Record<
  'early' | 'mid' | 'elite' | 'boss',
  ReadonlyArray<{ deckId: string; avatarId: AvatarId }>
> = {
  early: [
    { deckId: 'gladiators-heart', avatarId: 'carl' },
    { deckId: 'mages-wisdom', avatarId: 'renn' }
  ],
  mid: [
    { deckId: 'takeshi-neo-blade', avatarId: 'takeshi' },
    { deckId: 'kefla-atlantean-tide', avatarId: 'kefla' }
  ],
  elite: [
    { deckId: 'takeshi-neo-blade', avatarId: 'takeshi' },
    { deckId: 'kefla-atlantean-tide', avatarId: 'kefla' },
    { deckId: 'demian-crimson-pact', avatarId: 'demian' }
  ],
  boss: [
    { deckId: 'amazonica-force', avatarId: 'lara' },
    { deckId: 'demian-crimson-pact', avatarId: 'demian' }
  ]
};

const NODE_BLUEPRINTS: readonly NodeBlueprint[] = [
  {
    id: 'n0',
    index: 0,
    tier: 1,
    path: 'WARRIOR',
    type: 'DUEL',
    nextIds: ['n1', 'n2'],
    stageId: 'station0_sanctuary',
    rewardAureas: 20,
    rewardXp: 40,
    poolKey: 'early',
    title: {
      en: 'Sanctuary Gate',
      es: 'Portón del Santuario',
      it: 'Soglia del Santuario'
    },
    description: {
      en: 'Begin the Paths of the Tree trial against a sanctuary vanguard.',
      es: 'Inicia la prueba de los Senderos del Árbol ante una vanguardia del santuario.',
      it: 'Inizia la prova dei Sentieri dell’Albero contro una vanguardia del santuario.'
    }
  },
  {
    id: 'n1',
    index: 1,
    tier: 2,
    path: 'WARRIOR',
    type: 'DUEL',
    nextIds: ['n3', 'n4'],
    stageId: 'station1_carl_house',
    rewardAureas: 25,
    rewardXp: 50,
    poolKey: 'early',
    title: {
      en: 'Crimson Training Yard',
      es: 'Patio de Entrenamiento Carmesí',
      it: 'Cortile d’Addestramento Cremisi'
    },
    description: {
      en: 'Test column strength on the Warrior path against fierce attackers.',
      es: 'Pon a prueba la fuerza de tus columnas en la Senda del Guerrero.',
      it: 'Metti alla prova la forza delle tue colonne sul Sentiero del Guerriero.'
    }
  },
  {
    id: 'n2',
    index: 2,
    tier: 2,
    path: 'MERCHANT',
    type: 'SANCTUARY',
    nextIds: ['n4', 'n5'],
    stageId: 'station5_bloom',
    rewardAureas: 25,
    rewardXp: 35,
    title: {
      en: 'Bazaar Oasis Shrine',
      es: 'Altar del Oasis Mercader',
      it: 'Santuario dell’Oasi Mercante'
    },
    description: {
      en: 'Claim +25 Aureas and a Fifth Season blessing without fighting.',
      es: 'Recibe +25 Áureas y una bendición de la Quinta Estación sin combatir.',
      it: 'Ottieni +25 Auree e una benedizione della Quinta Stagione senza combattere.'
    }
  },
  {
    id: 'n3',
    index: 3,
    tier: 3,
    path: 'WARRIOR',
    type: 'DUEL',
    nextIds: ['n6', 'n7'],
    stageId: 'station2_first_rounds',
    rewardAureas: 30,
    rewardXp: 65,
    poolKey: 'mid',
    title: {
      en: 'Bamboo Crossing',
      es: 'Cruce de Bambú',
      it: 'Incrocio di Bambù'
    },
    description: {
      en: 'Outmaneuver disciplined bounces and ambush timing.',
      es: 'Supera retornos disciplinados y emboscadas en Batalla.',
      it: 'Supera ritorni disciplinati e imboscate in Battaglia.'
    }
  },
  {
    id: 'n4',
    index: 4,
    tier: 3,
    path: 'HERALD',
    type: 'DUEL',
    nextIds: ['n6', 'n7', 'n8'],
    stageId: 'station2_top8',
    rewardAureas: 30,
    rewardXp: 65,
    poolKey: 'mid',
    title: {
      en: 'Herald Relay Spire',
      es: 'Aguja del Heraldo',
      it: 'Guglia dell’Araldo'
    },
    description: {
      en: 'Manage sequence chains and Ark recovery under corporate pressure.',
      es: 'Controla secuencias y recuperación del Arca bajo presión corporativa.',
      it: 'Gestisci sequenze e recupero dall’Arca sotto pressione corporativa.'
    }
  },
  {
    id: 'n5',
    index: 5,
    tier: 3,
    path: 'MAGE',
    type: 'ELITE',
    nextIds: ['n7', 'n8'],
    stageId: 'station4_mirror',
    rewardAureas: 40,
    rewardXp: 85,
    poolKey: 'elite',
    title: {
      en: 'Echoes of Heka Vault',
      es: 'Bóveda de Ecos Heka',
      it: 'Cripta degli Echi Heka'
    },
    description: {
      en: 'An Elite Mage trial featuring relentless Ark and Power-Up synergy.',
      es: 'Prueba Élite de Mago con implacable sinergia del Arca y Área de Poder.',
      it: 'Prova Élite da Mago con sinergia costante tra Arca e Area Potere.'
    }
  },
  {
    id: 'n6',
    index: 6,
    tier: 4,
    path: 'MERCHANT',
    type: 'SANCTUARY',
    nextIds: ['n9'],
    stageId: 'station5_bloom',
    rewardAureas: 25,
    rewardXp: 45,
    title: {
      en: 'Golden Angle Grove',
      es: 'Claro del Ángulo Áureo',
      it: 'Radura dell’Angolo Aureo'
    },
    description: {
      en: 'Rest beneath flowering branches for +25 Aureas and Spirit Alignment.',
      es: 'Descansa bajo las ramas en flor y recibe +25 Áureas y Alineamiento.',
      it: 'Riposa sotto i rami in fiore per +25 Auree e Allineamento Spirituale.'
    }
  },
  {
    id: 'n7',
    index: 7,
    tier: 4,
    path: 'HERALD',
    type: 'ELITE',
    nextIds: ['n9'],
    stageId: 'station2_top8',
    rewardAureas: 45,
    rewardXp: 90,
    poolKey: 'elite',
    title: {
      en: 'Tactician Citadel',
      es: 'Ciudadela del Estratega',
      it: 'Cittadella dello Stratega'
    },
    description: {
      en: 'Elite qualifier encounter guarding access to the inner crown.',
      es: 'Encuentro Élite que custodia el paso hacia la corona interior.',
      it: 'Incontro Élite che custodisce l’accesso alla corona interna.'
    }
  },
  {
    id: 'n8',
    index: 8,
    tier: 4,
    path: 'MAGE',
    type: 'DUEL',
    nextIds: ['n9'],
    stageId: 'station0_sanctuary',
    rewardAureas: 35,
    rewardXp: 70,
    poolKey: 'mid',
    title: {
      en: 'Rootweaver Cloister',
      es: 'Claustro Tejeraíces',
      it: 'Chiostro Tessiradici'
    },
    description: {
      en: 'Harness dice manipulation to climb past arcane interference.',
      es: 'Aprovecha los Alineadores para superar la interferencia arcana.',
      it: 'Sfrutta gli Allineatori per superare l’interferenza arcana.'
    }
  },
  {
    id: 'n9',
    index: 9,
    tier: 5,
    path: 'HERALD',
    type: 'ELITE',
    nextIds: ['n10'],
    stageId: 'station4_mirror',
    rewardAureas: 55,
    rewardXp: 110,
    fixedOpponent: { deckId: 'demian-crimson-pact', avatarId: 'demian' },
    title: {
      en: 'Eclipse Mirror Vanguard',
      es: 'Vanguardia del Espejo Eclipse',
      it: 'Avanguardia dello Specchio Eclissi'
    },
    description: {
      en: 'Semi-final guardian Demian blocks the final bridge to the Tree Crown.',
      es: 'Demian custodia el último puente hacia la Copa del Árbol.',
      it: 'Demian custodisce l’ultimo ponte verso la Cima dell’Albero.'
    }
  },
  {
    id: 'n10',
    index: 10,
    tier: 6,
    path: 'MAGE',
    type: 'BOSS',
    nextIds: [],
    stageId: 'station3_grand_final',
    rewardAureas: 90,
    rewardXp: 160,
    poolKey: 'boss',
    title: {
      en: 'Fifth Season Crown',
      es: 'Corona de la Quinta Estación',
      it: 'Corona della Quinta Stagione'
    },
    description: {
      en: 'Final Boss: reach Level 8 or break the reigning Champion to clear the run.',
      es: 'Jefe Final: alcanza el Nivel 8 o vence al campeón reinante para completar la travesía.',
      it: 'Boss Finale: raggiungi il Livello 8 o supera il campione in carica per chiudere la corsa.'
    }
  }
];

export function generateRoguelikeTree(seed: number): RoguelikeNode[] {
  let rngState = (Math.floor(seed) || 1) >>> 0;
  return NODE_BLUEPRINTS.map((bp) => {
    let opponentDeckId: string | undefined;
    let opponentAvatarId: AvatarId | undefined;
    if (bp.fixedOpponent) {
      opponentDeckId = bp.fixedOpponent.deckId;
      opponentAvatarId = bp.fixedOpponent.avatarId;
    } else if (bp.poolKey) {
      const picked = pickFrom(OPPONENT_POOLS[bp.poolKey], rngState);
      rngState = picked.state;
      opponentDeckId = picked.item.deckId;
      opponentAvatarId = picked.item.avatarId;
    }
    return {
      id: bp.id,
      index: bp.index,
      tier: bp.tier,
      path: bp.path,
      type: bp.type,
      nextIds: [...bp.nextIds],
      opponentDeckId,
      opponentAvatarId,
      stageId: bp.stageId,
      rewardAureas: bp.rewardAureas,
      rewardXp: bp.rewardXp,
      title: bp.title,
      description: bp.description
    };
  });
}
