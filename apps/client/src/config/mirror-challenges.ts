import {
  createMatch,
  getDeckRecipe,
  type CardInstance,
  type MatchState,
  type PlayerId,
  type PlayerView,
  type TurnPhase
} from '@invokation/engine';
import type { LocaleCode } from '../i18n/index.js';

export type MirrorChallengeId =
  | 'mirror_1_discontinuous'
  | 'mirror_2_sequence_surge'
  | 'mirror_3_self_combat';

export interface MirrorChallengeDefinition {
  id: MirrorChallengeId;
  stepNumber: 1 | 2 | 3;
  maxTurns: number;
  title: Record<LocaleCode, string>;
  summary: Record<LocaleCode, string>;
  objective: Record<LocaleCode, string>;
  hint: Record<LocaleCode, string>;
  buildState: () => MatchState;
  checkSolved: (view: PlayerView) => boolean;
}

function pullOrCreateCard(
  cards: Record<string, CardInstance>,
  deck: string[],
  ownerId: PlayerId,
  code: string,
  seqRef: { value: number }
): string {
  const deckIdx = deck.findIndex((id) => cards[id]?.definitionCode === code);
  if (deckIdx >= 0) {
    const [pickedId] = deck.splice(deckIdx, 1);
    return pickedId!;
  }
  const instanceId = `puzzle-${ownerId}-${code}-${++seqRef.value}`;
  cards[instanceId] = {
    instanceId,
    definitionCode: code,
    ownerId,
    commanderId: ownerId,
    attackedCountThisTurn: 0,
    wasAlphaAtBattleStart: false,
    cannotAttackThisTurn: false,
    cannotFallInBattleRemaining: 0,
    skillUsedThisTurn: false,
    skillsNegatedUntilTurnEnd: false,
    forceModifiers: [],
    attachedPowerUpIds: []
  };
  return instanceId;
}

function setupPuzzleMatch(opts: {
  seed: number;
  phase: TurnPhase;
  redValue: number;
  blueValue: number;
  p1HandCodes: string[];
  p1ColumnCodes: [string[], string[], string[]];
  p2ColumnCodes: [string[], string[], string[]];
  markAlphaBattleReady?: boolean;
}): MatchState {
  const gladiator = getDeckRecipe('gladiators-heart');
  const mages = getDeckRecipe('mages-wisdom');
  const base = createMatch({
    seed: opts.seed,
    p1Deck: gladiator,
    p2Deck: mages,
    startingPlayer: 'p1',
    deferOpeningChoice: false,
    bluffMode: { p1: false, p2: false }
  });

  const cards = { ...base.cards };
  const seqRef = { value: base.nextIdSeq + 100 };

  const rebuildPlayer = (
    pid: PlayerId,
    handCodes: string[],
    colCodes: [string[], string[], string[]]
  ) => {
    const p = base.players[pid];
    // Return initial dealt hand back to deck pool before picking deterministic puzzle cards
    const poolDeck = [...p.deck, ...p.hand];
    const hand = handCodes.map((code) => pullOrCreateCard(cards, poolDeck, pid, code, seqRef));
    const col0 = colCodes[0].map((code) => pullOrCreateCard(cards, poolDeck, pid, code, seqRef));
    const col1 = colCodes[1].map((code) => pullOrCreateCard(cards, poolDeck, pid, code, seqRef));
    const col2 = colCodes[2].map((code) => pullOrCreateCard(cards, poolDeck, pid, code, seqRef));

    if (opts.markAlphaBattleReady) {
      for (const col of [col0, col1, col2]) {
        const topId = col[col.length - 1];
        if (topId && cards[topId]) {
          cards[topId] = { ...cards[topId]!, wasAlphaAtBattleStart: true };
        }
      }
    }

    return {
      ...p,
      deck: poolDeck,
      hand,
      columns: [
        { cards: col0, lockedForInvocationsThisTurn: false },
        { cards: col1, lockedForInvocationsThisTurn: false },
        { cards: col2, lockedForInvocationsThisTurn: false }
      ] as MatchState['players']['p1']['columns']
    };
  };

  return {
    ...base,
    turnNumber: 1,
    turnPlayer: 'p1',
    phase: opts.phase,
    nextIdSeq: seqRef.value,
    cards,
    priority: {
      kind: 'NONE',
      holder: 'p1',
      pendingAttack: null,
      pendingFallIds: [],
      pendingInvokedHeroId: null
    },
    dice: {
      rolledThisTurn: true,
      redValue: opts.redValue,
      blueValue: opts.blueValue,
      redRemovedFromArea: false,
      blueRemovedFromArea: false,
      redLimitCleared: false,
      invocationsUsed: 0,
      preRollAlignerPending: false
    },
    players: {
      p1: rebuildPlayer('p1', opts.p1HandCodes, opts.p1ColumnCodes),
      p2: rebuildPlayer('p2', [], opts.p2ColumnCodes)
    }
  };
}

export const MIRROR_CHALLENGES: readonly MirrorChallengeDefinition[] = [
  {
    id: 'mirror_1_discontinuous',
    stepNumber: 1,
    maxTurns: 1,
    title: {
      en: 'Mirror 1 · Repairing the Discontinuous Column',
      es: 'Espejo 1 · Reparar la Columna Discontinua',
      it: 'Specchio 1 · Riparare la Colonna Discontinua'
    },
    summary: {
      en: 'Column 1 is missing its Level 2 Hero. Repair the gap before invoking Level 8 for immediate victory.',
      es: 'A la Columna 1 le falta el Nivel 2. Repara el hueco antes de invocar Nivel 8 para ganar en este turno.',
      it: 'Alla Colonna 1 manca il Livello 2. Ripara il vuoto prima di evocare il Livello 8 per vincere subito.'
    },
    objective: {
      en: 'Objective: Repair Column 1 with Lv2 Captive Beasts, then invoke Lv8 Gladiator Magnus Ippolito.',
      es: 'Objetivo: Repara la Columna 1 con Lv2 Bestias Cautivas y luego invoca a Lv8 Magnus Ippolito.',
      it: 'Obiettivo: Ripara la Colonna 1 con Lv2 Belve Prigioniere ed evoca Lv8 Magnus Ippolito.'
    },
    hint: {
      en: 'Select Captive Beasts (Lv2) in your hand to choose Repair Column 1, then invoke Lv8 on top.',
      es: 'Toca Bestias Cautivas (Lv2) en tu mano para reparar la Columna 1, y después invoca Nivel 8 encima.',
      it: 'Seleziona Belve Prigioniere (Lv2) in mano per riparare la Colonna 1, poi evoca Lv8 sopra.'
    },
    buildState: () =>
      setupPuzzleMatch({
        seed: 701,
        phase: 'INVOCATION',
        redValue: 1,
        blueValue: 3,
        p1HandCodes: ['GLHEIT0006', 'GLHEIT0024'],
        p1ColumnCodes: [
          ['GLHEIT0008', 'GLHEIT0005', 'GLHEIT0022', 'GLHEIT0028', 'GLHEIT0001', 'GLHEIT0025'],
          [],
          []
        ],
        p2ColumnCodes: [['GLHEIT0009'], [], []]
      }),
    checkSolved: (view) => view.winner === 'p1'
  },
  {
    id: 'mirror_2_sequence_surge',
    stepNumber: 2,
    maxTurns: 1,
    title: {
      en: 'Mirror 2 · Power Area Force Breakthrough',
      es: 'Espejo 2 · Ruptura de Fuerza en Área de Poder',
      it: 'Specchio 2 · Sfondamento nell’Area Potere'
    },
    summary: {
      en: 'Your 8F Alpha Hero cannot beat the rival 10F Alpha Hero alone — empower your Roman warrior before Battle.',
      es: 'Tu Héroe Alfa de 8F no supera al de 10F por sí solo: potencia a tu guerrero antes de la Batalla.',
      it: 'Il tuo Eroe Alfa 8F non basta contro il 10F avversario: potenzia il guerriero prima della Battaglia.'
    },
    objective: {
      en: "Objective: Activate Gladiator's Frusta targeting Chained Slave (8F → 13F), advance to Battle, and defeat Gladiator Lacertus (10F).",
      es: 'Objetivo: Activa Fusta del Gladiador sobre Esclavo Encadenado (8F → 13F), pasa a Batalla y derrota a Lacertus (10F).',
      it: 'Obiettivo: Attiva Frusta del Gladiatore su Schiavo Incatenato (8F → 13F), entra in Battaglia e sconfiggi Lacertus (10F).'
    },
    hint: {
      en: "Play Gladiator's Frusta in Slot 1 targeting Chained Slave, hold Battle on the phase rail, then attack Gladiator Lacertus.",
      es: 'Juega Fusta del Gladiador en Ranura 1 sobre Esclavo Encadenado, avanza a Batalla y ataca a Lacertus.',
      it: 'Gioca Frusta del Gladiatore nello Slot 1 su Schiavo Incatenato, avanza in Battaglia e attacca Lacertus.'
    },
    buildState: () =>
      setupPuzzleMatch({
        seed: 702,
        phase: 'INVOCATION',
        redValue: 1,
        blueValue: 2,
        p1HandCodes: ['GLHEIT0002'],
        p1ColumnCodes: [['GLHEIT0008'], [], []],
        p2ColumnCodes: [['GLHEIT0009', 'GLHEIT0030'], [], []]
      }),
    checkSolved: (view) => view.opponent.ark.length >= 1 || view.winner === 'p1'
  },
  {
    id: 'mirror_3_self_combat',
    stepNumber: 3,
    maxTurns: 1,
    title: {
      en: 'Mirror 3 · Tactician Self-Combat',
      es: 'Espejo 3 · Autocombate Táctico',
      it: 'Specchio 3 · Autocombattimento Tattico'
    },
    summary: {
      en: 'In InvoKation, you may attack your own weaker Alpha Hero to open a Column or send it deliberately to your Ark.',
      es: 'En InvoKation puedes atacar a tu propio Héroe Alfa más débil para liberar una columna o enviarlo al Arca.',
      it: 'In InvoKation puoi attaccare un tuo Eroe Alfa più debole per liberare una colonna o mandarlo nell’Arca.'
    },
    objective: {
      en: 'Objective: During Battle Phase, attack your own Dungeon Serpent (3F) with Short Sword Recruit (13F).',
      es: 'Objetivo: En Fase de Batalla, ataca a tu propia Serpiente de Mazmorra (3F) con Recluta de Espada Corta (13F).',
      it: 'Obiettivo: Nella Fase Battaglia, attacca il tuo Serpente delle Segrete (3F) con Recluta Spada Corta (13F).'
    },
    hint: {
      en: 'Select Short Sword Recruit (Column 1) in Battle Phase and pick Dungeon Serpent (Column 2) as its attack target.',
      es: 'Selecciona Recluta de Espada Corta (Columna 1) en Batalla y elige como objetivo a tu Serpiente de Mazmorra (Columna 2).',
      it: 'Seleziona Recluta Spada Corta (Colonna 1) in Battaglia e scegli come bersaglio il tuo Serpente delle Segrete (Colonna 2).'
    },
    buildState: () =>
      setupPuzzleMatch({
        seed: 703,
        phase: 'BATTLE',
        redValue: 1,
        blueValue: 2,
        p1HandCodes: [],
        p1ColumnCodes: [['GLHEIT0008', 'GLHEIT0007'], ['GLHEIT0010'], []],
        p2ColumnCodes: [['GLHEIT0024'], [], []],
        markAlphaBattleReady: true
      }),
    checkSolved: (view) => view.self.ark.length >= 1 || view.winner === 'p1'
  }
];

export const ALL_MIRROR_CHALLENGE_IDS: readonly MirrorChallengeId[] = MIRROR_CHALLENGES.map(
  (c) => c.id
);

const MIRROR_BY_ID = new Map<string, MirrorChallengeDefinition>(
  MIRROR_CHALLENGES.map((c) => [c.id, c])
);

export function getMirrorChallengeById(id: string): MirrorChallengeDefinition | null {
  return MIRROR_BY_ID.get(id) ?? null;
}

export function getNextMirrorChallengeId(currentId: MirrorChallengeId): MirrorChallengeId | null {
  const idx = MIRROR_CHALLENGES.findIndex((c) => c.id === currentId);
  if (idx < 0 || idx + 1 >= MIRROR_CHALLENGES.length) return null;
  return MIRROR_CHALLENGES[idx + 1]!.id;
}
