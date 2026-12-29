import {
  createMatch,
  getCardDefinition,
  getDeckRecipe,
  type CardInstance,
  type ColumnIndex,
  type LegalMoveDescriptor,
  type MapPathId,
  type MatchState,
  type Move,
  type PlayerId,
  type PlayerView,
  type PowerSlotIndex,
  type TurnPhase
} from '@invokation/engine';
import { getLocalizedCard, type LocaleCode } from '../i18n/index.js';
import type { InteractionSelectionState } from '../state/types.js';

export type TutorialTier = 'CORE' | 'ADVANCED';

export type TutorialScenarioId =
  | 'tut_1_columns'
  | 'tut_2_dice_aligners'
  | 'tut_3_power_lifo'
  | 'tut_4_hero_map'
  | 'tut_5_battle_force'
  | 'tut_6_hero_skills_zones'
  | 'tut_7_discontinuous_repair'
  | 'tut_8_duat_ark_heka'
  | 'tut_9_scry_declaration'
  | 'tut_10_counters_takeover'
  | 'tut_11_patience_all_in';

export type TutorialSpotlightTarget =
  | { kind: 'ROLL_DICE' }
  | { kind: 'PASS_PRIORITY' }
  | { kind: 'ADVANCE_PHASE' }
  | { kind: 'HERO_MAP'; pathId?: MapPathId }
  | {
      kind: 'HAND_CARD';
      cardInstanceId: string;
      targetColumnIndex?: ColumnIndex;
      targetPowerSlotIndex?: PowerSlotIndex;
    }
  | { kind: 'ARENA_CARD'; cardInstanceId: string; targetEnemyId?: string }
  | { kind: 'ARK_PILE' }
  | { kind: 'MODAL_PROMPT' };

export interface TutorialAssistStep {
  stepIndex: number;
  totalSteps: number;
  instruction: string;
  spotlight: TutorialSpotlightTarget | null;
}

export interface TutorialScenario {
  id: TutorialScenarioId;
  tier: TutorialTier;
  stepNumber: number;
  playerDeckId: string;
  aiDeckId: string;
  seed: number;
  dialogueSceneId: string;
  bluffMode: { p1: boolean; p2: boolean };
  title: Record<LocaleCode, string>;
  summary: Record<LocaleCode, string>;
  objective: Record<LocaleCode, string>;
  hint: Record<LocaleCode, string>;
  buildState: () => MatchState;
  chooseCoachMove?: (state: MatchState, aiView: PlayerView) => Move;
  getAssistStep: (
    view: PlayerView,
    legalMoves: readonly LegalMoveDescriptor[],
    selection: InteractionSelectionState,
    locale: LocaleCode
  ) => TutorialAssistStep;
  checkCompleted: (view: PlayerView) => boolean;
}

function pullOrCreateTutorialCard(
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
  const instanceId = `tut-${ownerId}-${code}-${++seqRef.value}`;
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

function setupTutorialMatch(opts: {
  seed: number;
  playerDeckId: string;
  aiDeckId: string;
  phase: TurnPhase;
  rolledThisTurn: boolean;
  redValue?: number;
  blueValue?: number;
  scriptedDiceRolls?: Array<{ red: number; blue: number }>;
  bluffMode?: { p1: boolean; p2: boolean };
  p1HandCodes: string[];
  p1DeckTopCodes?: string[];
  p1ArkCodes?: string[];
  p1ColumnCodes?: [string[], string[], string[]];
  p2HandCodes?: string[];
  p2DeckTopCodes?: string[];
  p2ArkCodes?: string[];
  p2ColumnCodes?: [string[], string[], string[]];
  markAlphaBattleReady?: boolean;
}): MatchState {
  const p1Deck = getDeckRecipe(opts.playerDeckId);
  const p2Deck = getDeckRecipe(opts.aiDeckId);
  const bluffMode = opts.bluffMode ?? { p1: false, p2: false };
  const base = createMatch({
    seed: opts.seed,
    p1Deck,
    p2Deck,
    startingPlayer: 'p1',
    deferOpeningChoice: false,
    bluffMode
  });

  const cards: Record<string, CardInstance> = { ...base.cards };
  const seqRef = { value: base.nextIdSeq + 200 };

  const rebuildPlayer = (
    pid: PlayerId,
    handCodes: string[],
    deckTopCodes: string[],
    arkCodes: string[],
    colCodes: [string[], string[], string[]]
  ) => {
    const p = base.players[pid];
    const poolDeck = [...p.deck, ...p.hand];
    const hand = handCodes.map((code) => pullOrCreateTutorialCard(cards, poolDeck, pid, code, seqRef));
    const ark = arkCodes.map((code) => pullOrCreateTutorialCard(cards, poolDeck, pid, code, seqRef));
    const col0 = colCodes[0].map((code) => pullOrCreateTutorialCard(cards, poolDeck, pid, code, seqRef));
    const col1 = colCodes[1].map((code) => pullOrCreateTutorialCard(cards, poolDeck, pid, code, seqRef));
    const col2 = colCodes[2].map((code) => pullOrCreateTutorialCard(cards, poolDeck, pid, code, seqRef));
    const topDeck = deckTopCodes.map((code) =>
      pullOrCreateTutorialCard(cards, poolDeck, pid, code, seqRef)
    );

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
      deck: [...topDeck, ...poolDeck],
      hand,
      ark,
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
    bluffMode,
    nextIdSeq: seqRef.value,
    cards,
    ...(opts.scriptedDiceRolls ? { scriptedDiceRolls: [...opts.scriptedDiceRolls] } : {}),
    priority: {
      kind: 'NONE',
      holder: 'p1',
      pendingAttack: null,
      pendingFallIds: [],
      pendingInvokedHeroId: null
    },
    dice: {
      ...base.dice,
      rolledThisTurn: opts.rolledThisTurn,
      redValue: opts.rolledThisTurn ? (opts.redValue ?? 1) : 0,
      blueValue: opts.rolledThisTurn ? (opts.blueValue ?? 2) : 0,
      redRemovedFromArea: false,
      blueRemovedFromArea: false,
      redLimitCleared: false,
      invocationsUsed: 0,
      preRollAlignerPending: false,
      rerollPending: false,
      pendingRerollGrants: null
    },
    players: {
      p1: rebuildPlayer(
        'p1',
        opts.p1HandCodes,
        opts.p1DeckTopCodes ?? [],
        opts.p1ArkCodes ?? [],
        opts.p1ColumnCodes ?? [[], [], []]
      ),
      p2: rebuildPlayer(
        'p2',
        opts.p2HandCodes ?? [],
        opts.p2DeckTopCodes ?? [],
        opts.p2ArkCodes ?? [],
        opts.p2ColumnCodes ?? [[], [], []]
      )
    }
  };
}

function getEffectiveForceInView(view: PlayerView, cardId: string): number {
  const inst = view.visibleCards[cardId];
  if (!inst) return 0;
  const def = getCardDefinition(inst.definitionCode);
  let force = def.force ?? 0;
  for (const m of inst.forceModifiers) if (m.kind === 'ADD') force += m.value;
  for (const m of inst.forceModifiers) if (m.kind === 'MULTIPLY') force = Math.floor(force * m.value);
  for (const m of inst.forceModifiers) if (m.kind === 'SET') force = m.value;
  return Math.max(0, force);
}

function findHandCardByCode(view: PlayerView, code: string): string | null {
  return view.self.hand.find((id) => view.visibleCards[id]?.definitionCode === code) ?? null;
}

function findArenaCardByCode(view: PlayerView, code: string): string | null {
  for (const col of view.self.columns) {
    const found = col.cards.find((id) => view.visibleCards[id]?.definitionCode === code);
    if (found) return found;
  }
  return null;
}

function tr(locale: LocaleCode, copy: Record<LocaleCode, string>): string {
  return copy[locale] ?? copy.en;
}

function wrapCommonSelectionAndPriority(
  view: PlayerView,
  legalMoves: readonly LegalMoveDescriptor[],
  selection: InteractionSelectionState,
  locale: LocaleCode,
  baseStep: TutorialAssistStep,
  options?: { allowActiveSequenceAction?: boolean }
): TutorialAssistStep {
  if (selection.kind === 'SELECT_COLUMN') {
    const colNum = (selection.validColumns[0] ?? 0) + 1;
    return {
      ...baseStep,
      instruction: tr(locale, {
        en: `Click Column ${colNum} in your Arena to place the selected Hero.`,
        es: `Toca la Columna ${colNum} en tu Arena para colocar el Héroe seleccionado.`,
        it: `Tocca la Colonna ${colNum} nella tua Arena per piazzare l’Eroe selezionato.`
      }),
      spotlight: {
        kind: 'HAND_CARD',
        cardInstanceId: selection.cardInstanceId,
        targetColumnIndex: selection.validColumns[0] ?? 0
      }
    };
  }

  if (selection.kind === 'SELECT_POWER_SLOT') {
    const slotNum = (selection.validSlots[0] ?? 0) + 1;
    return {
      ...baseStep,
      instruction: tr(locale, {
        en: `Select Power Area Slot ${slotNum} to activate your card.`,
        es: `Selecciona la Ranura ${slotNum} del Área de Poder para activar tu carta.`,
        it: `Seleziona lo Slot ${slotNum} dell’Area Potere per attivare la carta.`
      }),
      spotlight: {
        kind: 'HAND_CARD',
        cardInstanceId: selection.cardInstanceId,
        targetPowerSlotIndex: selection.validSlots[0] ?? 0
      }
    };
  }

  if (selection.kind === 'SELECT_ATTACK_TARGET') {
    const tgtId = selection.validTargetIds[0];
    return {
      ...baseStep,
      instruction: tr(locale, {
        en: 'Click the highlighted rival Alpha Hero to declare your attack.',
        es: 'Toca al Héroe Alfa rival resaltado para declarar tu ataque.',
        it: 'Tocca l’Eroe Alfa rivale evidenziato per dichiarare l’attacco.'
      }),
      spotlight: {
        kind: 'ARENA_CARD',
        cardInstanceId: selection.attackerInstanceId,
        ...(tgtId ? { targetEnemyId: tgtId } : {})
      }
    };
  }

  if (selection.kind !== 'IDLE' && selection.kind !== 'INSPECT_ZONE' && selection.kind !== 'DEV_AI_HAND') {
    return {
      ...baseStep,
      instruction: tr(locale, {
        en: `${baseStep.instruction} (Confirm your choice in the active prompt window.)`,
        es: `${baseStep.instruction} (Confirma tu elección en la ventana emergente activa.)`,
        it: `${baseStep.instruction} (Conferma la scelta nella finestra attiva.)`
      }),
      spotlight: { kind: 'MODAL_PROMPT' }
    };
  }

  const canPass = legalMoves.some((d) => d.move.type === 'PASS_PRIORITY');
  if (view.sequence.active && canPass && !options?.allowActiveSequenceAction) {
    return {
      ...baseStep,
      instruction: tr(locale, {
        en: 'Click "Pass Priority" to resolve the Sequence in LIFO order.',
        es: 'Pulsa «Pasar Prioridad» para resolver la Secuencia en orden inverso (LIFO).',
        it: 'Premi «Passa Priorità» per risolvere la Sequenza in ordine LIFO.'
      }),
      spotlight: { kind: 'PASS_PRIORITY' }
    };
  }

  if (!view.sequence.active && view.priority.kind !== 'NONE' && view.priority.holder === 'p1' && canPass) {
    return {
      ...baseStep,
      instruction: tr(locale, {
        en: 'Click "Pass Priority" to continue.',
        es: 'Pulsa «Pasar Prioridad» para continuar.',
        it: 'Premi «Passa Priorità» per continuare.'
      }),
      spotlight: { kind: 'PASS_PRIORITY' }
    };
  }

  return baseStep;
}

function defaultPassiveCoachMove(state: MatchState, aiView: PlayerView): Move {
  if (aiView.priority.kind === 'DISCARD_TO_LIMIT' && aiView.priority.holder === 'p2') {
    const excess = Math.max(0, state.players.p2.hand.length - 11);
    if (excess > 0) {
      return { type: 'DISCARD_CARDS', cardInstanceIds: state.players.p2.hand.slice(0, excess) };
    }
    return { type: 'PASS_PRIORITY' };
  }
  if (aiView.sequence.active || aiView.priority.kind !== 'NONE') {
    const legals = state.players.p2 ? undefined : undefined;
    void legals;
    return { type: 'PASS_PRIORITY' };
  }
  if (aiView.turnPlayer === 'p2') {
    if (aiView.phase === 'DICE' && !aiView.dice.rolledThisTurn) {
      return { type: 'ROLL_DICE' };
    }
    return { type: 'ADVANCE_PHASE' };
  }
  return { type: 'PASS_PRIORITY' };
}

export const TUTORIAL_SCENARIOS: readonly TutorialScenario[] = [
  // ============================================================================
  // CORE FOUNDATIONS (01 - 04) — Required for Campaign Season 1 / Market / Builder
  // ============================================================================
  {
    id: 'tut_1_columns',
    tier: 'CORE',
    stepNumber: 1,
    playerDeckId: 'gladiators-heart',
    aiDeckId: 'mages-wisdom',
    seed: 101,
    dialogueSceneId: 'station0_tut1',
    bluffMode: { p1: false, p2: false },
    title: {
      en: 'Columns Lv1 → Lv8 & Sequential Stacking',
      es: 'Columnas Lv1 → Lv8 y Apilado Secuencial',
      it: 'Colonne Lv1 → Lv8 e Impilamento Sequenziale'
    },
    summary: {
      en: 'Stack Heroes sequentially in a single Column from Level 1 toward Level 8. The topmost Hero is your Alpha Hero.',
      es: 'Apila Héroes en orden secuencial dentro de una Columna desde Nivel 1 rumbo al Nivel 8. El Héroe superior es tu Héroe Alfa.',
      it: 'Impila gli Eroi in ordine sequenziale da Livello 1 verso Livello 8. L’Eroe in cima è il tuo Eroe Alfa.'
    },
    objective: {
      en: 'Objective: Build a Column of Invocation with at least 2 stacked Heroes (Lv1 → Lv2+).',
      es: 'Objetivo: Construye una Columna de Invocación con al menos 2 Héroes apilados (Lv1 → Lv2+).',
      it: 'Obiettivo: Costruisci una Colonna di Evocazione con almeno 2 Eroi impilati (Lv1 → Lv2+).'
    },
    hint: {
      en: 'Roll your dice (Red 1, Blue 3), advance to Invocation Phase, place Chained Slave (Lv1) in Column 1, then stack Captive Beasts (Lv2) right on top.',
      es: 'Tira los dados (Rojo 1, Azul 3), avanza a Fase de Invocación, invoca Esclavo Encadenado (Lv1) en la Columna 1 y apila Bestias Cautivas (Lv2) encima.',
      it: 'Tira i dadi (Rosso 1, Blu 3), avanza alla Fase Evocazione, evoca Schiavo Incatenato (Lv1) in Colonna 1 e impila Belve Prigioniere (Lv2) sopra.'
    },
    buildState: () =>
      setupTutorialMatch({
        seed: 101,
        playerDeckId: 'gladiators-heart',
        aiDeckId: 'mages-wisdom',
        phase: 'DICE',
        rolledThisTurn: false,
        scriptedDiceRolls: [{ red: 1, blue: 3 }],
        p1HandCodes: ['GLHEIT0008', 'GLHEIT0006', 'GLHEIT0005'],
        p1DeckTopCodes: ['GLHEIT0022', 'GLHEIT0009']
      }),
    getAssistStep: (view, legalMoves, selection, locale) => {
      const lv1Name = getLocalizedCard('GLHEIT0008', locale).name;
      const lv2Name = getLocalizedCard('GLHEIT0006', locale).name;
      let step: TutorialAssistStep;
      if (!view.dice.rolledThisTurn) {
        step = {
          stepIndex: 1,
          totalSteps: 4,
          instruction: tr(locale, {
            en: 'Step 1/4: Tap the Dice Tray or click "Roll Dice" to roll your Turn 1 dice.',
            es: 'Paso 1/4: Toca la bandeja de dados o pulsa «Tirar Dados» para lanzar tus dados.',
            it: 'Passo 1/4: Tocca i dadi o premi «Tira i Dadi».'
          }),
          spotlight: { kind: 'ROLL_DICE' }
        };
      } else if (view.phase === 'DICE') {
        step = {
          stepIndex: 2,
          totalSteps: 4,
          instruction: tr(locale, {
            en: 'Step 2/4: Hold "Advance Phase" (or Invocation on the top rail) to enter Invocation Phase.',
            es: 'Paso 2/4: Mantén pulsado «Avanzar Fase» (o Invocación arriba) para entrar en la Fase de Invocación.',
            it: 'Passo 2/4: Tieni premuto «Avanza Fase» per entrare nella Fase Evocazione.'
          }),
          spotlight: { kind: 'ADVANCE_PHASE' }
        };
      } else {
        const colWithLv1Idx = view.self.columns.findIndex((c) => c.cards.length === 1);
        const lv1Id = findHandCardByCode(view, 'GLHEIT0008');
        const lv2Id = findHandCardByCode(view, 'GLHEIT0006');
        if (colWithLv1Idx < 0 && lv1Id) {
          step = {
            stepIndex: 3,
            totalSteps: 4,
            instruction: tr(locale, {
              en: `Step 3/4: Drag ${lv1Name} (Lv1) from your hand into Column 1.`,
              es: `Paso 3/4: Arrastra o toca a ${lv1Name} (Lv1) en tu mano hacia la Columna 1.`,
              it: `Passo 3/4: Trascina ${lv1Name} (Lv1) dalla mano nella Colonna 1.`
            }),
            spotlight: { kind: 'HAND_CARD', cardInstanceId: lv1Id, targetColumnIndex: 0 }
          };
        } else {
          const targetCol = (colWithLv1Idx >= 0 ? colWithLv1Idx : 0) as ColumnIndex;
          step = {
            stepIndex: 4,
            totalSteps: 4,
            instruction: tr(locale, {
              en: `Step 4/4: Stack ${lv2Name} (Lv2) directly on top of ${lv1Name} in Column ${targetCol + 1}.`,
              es: `Paso 4/4: Apila a ${lv2Name} (Lv2) directamente sobre ${lv1Name} en la Columna ${targetCol + 1}.`,
              it: `Passo 4/4: Impila ${lv2Name} (Lv2) sopra ${lv1Name} nella Colonna ${targetCol + 1}.`
            }),
            spotlight: lv2Id
              ? { kind: 'HAND_CARD', cardInstanceId: lv2Id, targetColumnIndex: targetCol }
              : null
          };
        }
      }
      return wrapCommonSelectionAndPriority(view, legalMoves, selection, locale, step);
    },
    checkCompleted: (view) => view.self.columns.some((col) => col.cards.length >= 2)
  },

  {
    id: 'tut_2_dice_aligners',
    tier: 'CORE',
    stepNumber: 2,
    playerDeckId: 'mages-wisdom',
    aiDeckId: 'gladiators-heart',
    seed: 205,
    dialogueSceneId: 'station0_tut2',
    bluffMode: { p1: false, p2: false },
    title: {
      en: 'Red Limit vs. Blue Expansion & Aligner Combos',
      es: 'Límite Rojo vs. Expansión Azul y Combo de Alineadores',
      it: 'Limite Rosso vs Espansione Blu e Allineatori'
    },
    summary: {
      en: 'Red sets the minimum starting Level of your first invocation; Blue sets how many Heroes you can invoke. Chain Aligners to turn a bad roll into a multi-Hero turn.',
      es: 'El Dado Rojo fija el Nivel mínimo inicial; el Dado Azul marca cuántas invocaciones tienes. Encadena Alineadores para convertir una mala tirada en un turno explosivo.',
      it: 'Il Dado Rosso fissa il Livello minimo iniziale; il Dado Blu indica quante evocazioni hai. Concatena Allineatori per ribaltare un tiro sfavorevole.'
    },
    objective: {
      en: "Objective: Fix your Red=5, Blue=1 roll using Unicorn's Gift & Between Two Rivers, then stack Lv1 → Lv2.",
      es: 'Objetivo: Corrige tu tirada Rojo=5, Azul=1 usando Regalo del Unicornio y Entre Dos Ríos, e invoca Lv1 → Lv2.',
      it: 'Obiettivo: Correggi il tiro Rosso=5, Blu=1 con Regalo dell’Unicorno e Tra Due Fiumi, poi impila Lv1 → Lv2.'
    },
    hint: {
      en: "Roll dice (Red=5 blocks Lv1!). Play Unicorn's Gift to set Red → 1, play Between Two Rivers on Blue +2 (Blue → 3), then enter Invocation and stack Lv1 → Lv2.",
      es: 'Tira los dados (¡Rojo=5 bloquea Lv1!). Juega Regalo del Unicornio para bajar Rojo → 1, juega Entre Dos Ríos en Azul +2 (Azul → 3), pasa a Invocación y apila Lv1 → Lv2.',
      it: 'Tira i dadi (Rosso=5 blocca Lv1!). Gioca Regalo dell’Unicorno (Rosso → 1), Tra Due Fiumi su Blu +2 (Blu → 3), poi entra in Invocazione e impila Lv1 → Lv2.'
    },
    buildState: () =>
      setupTutorialMatch({
        seed: 205,
        playerDeckId: 'mages-wisdom',
        aiDeckId: 'gladiators-heart',
        phase: 'DICE',
        rolledThisTurn: false,
        scriptedDiceRolls: [{ red: 5, blue: 1 }],
        p1HandCodes: ['MAWIEN0031', 'MAWIIT0036', 'MAWIEN0005', 'MAWIEN0007'],
        p1DeckTopCodes: ['MAWIEN0009', 'MAWIEN0006']
      }),
    getAssistStep: (view, legalMoves, selection, locale) => {
      const unicornName = getLocalizedCard('MAWIEN0031', locale).name;
      const riversName = getLocalizedCard('MAWIIT0036', locale).name;
      const lv1Name = getLocalizedCard('MAWIEN0005', locale).name;
      const lv2Name = getLocalizedCard('MAWIEN0007', locale).name;
      const unicornId = findHandCardByCode(view, 'MAWIEN0031');
      const riversId = findHandCardByCode(view, 'MAWIIT0036');
      const lv1Id = findHandCardByCode(view, 'MAWIEN0005');
      const lv2Id = findHandCardByCode(view, 'MAWIEN0007');

      let step: TutorialAssistStep;
      if (!view.dice.rolledThisTurn) {
        step = {
          stepIndex: 1,
          totalSteps: 5,
          instruction: tr(locale, {
            en: 'Step 1/5: Roll your dice (you will roll Red=5, Blue=1 — blocking Level 1 Heroes).',
            es: 'Paso 1/5: Tira los dados (saldrá Rojo=5, Azul=1, lo que bloquea invocar Nivel 1).',
            it: 'Passo 1/5: Tira i dadi (uscirà Rosso=5, Blu=1, bloccando gli Eroi Livello 1).'
          }),
          spotlight: { kind: 'ROLL_DICE' }
        };
      } else if (view.dice.redValue > 1 && unicornId) {
        step = {
          stepIndex: 2,
          totalSteps: 5,
          instruction: tr(locale, {
            en: `Step 2/5: Play ${unicornName} into a Power Area slot to change your Red Die from 5 to 1.`,
            es: `Paso 2/5: Juega ${unicornName} en el Área de Poder para cambiar tu Dado Rojo de 5 a 1.`,
            it: `Passo 2/5: Gioca ${unicornName} nell’Area Potere per portare il Dado Rosso da 5 a 1.`
          }),
          spotlight: { kind: 'HAND_CARD', cardInstanceId: unicornId, targetPowerSlotIndex: 0 }
        };
      } else if (view.dice.blueValue < 2 && riversId) {
        step = {
          stepIndex: 3,
          totalSteps: 5,
          instruction: tr(locale, {
            en: `Step 3/5: Play ${riversName} and choose "Blue Die +2" to expand from 1 to 3 Invocations.`,
            es: `Paso 3/5: Juega ${riversName} y elige «Dado Azul +2» para subir de 1 a 3 Invocaciones.`,
            it: `Passo 3/5: Gioca ${riversName} e scegli «Dado Blu +2» per salire a 3 Evocazioni.`
          }),
          spotlight: { kind: 'HAND_CARD', cardInstanceId: riversId, targetPowerSlotIndex: 0 }
        };
      } else if (view.phase === 'DICE') {
        step = {
          stepIndex: 4,
          totalSteps: 5,
          instruction: tr(locale, {
            en: 'Step 4/5: Hold "Advance Phase" to enter Invocation Phase with your aligned dice (Red=1, Blue=3).',
            es: 'Paso 4/5: Mantén «Avanzar Fase» para entrar a Invocación con tus dados alineados (Rojo=1, Azul=3).',
            it: 'Passo 4/5: Tieni premuto «Avanza Fase» per entrare in Evocazione coi dadi allineati.'
          }),
          spotlight: { kind: 'ADVANCE_PHASE' }
        };
      } else {
        const hasLv1OnBoard = view.self.columns.some((c) => c.cards.length >= 1);
        const colIdx = Math.max(0, view.self.columns.findIndex((c) => c.cards.length === 1)) as ColumnIndex;
        step = !hasLv1OnBoard
          ? {
              stepIndex: 5,
              totalSteps: 5,
              instruction: tr(locale, {
                en: `Step 5/5: Invoke ${lv1Name} (Lv1) into Column 1, then stack ${lv2Name} (Lv2) on top.`,
                es: `Paso 5/5: Invoca a ${lv1Name} (Lv1) en la Columna 1 y luego apila a ${lv2Name} (Lv2) encima.`,
                it: `Passo 5/5: Evoca ${lv1Name} (Lv1) in Colonna 1, poi impila ${lv2Name} (Lv2) sopra.`
              }),
              spotlight: lv1Id
                ? { kind: 'HAND_CARD', cardInstanceId: lv1Id, targetColumnIndex: 0 }
                : null
            }
          : {
              stepIndex: 5,
              totalSteps: 5,
              instruction: tr(locale, {
                en: `Step 5/5: Stack ${lv2Name} (Lv2) on top of ${lv1Name} in Column ${colIdx + 1}.`,
                es: `Paso 5/5: Apila a ${lv2Name} (Lv2) sobre ${lv1Name} en la Columna ${colIdx + 1}.`,
                it: `Passo 5/5: Impila ${lv2Name} (Lv2) sopra ${lv1Name} in Colonna ${colIdx + 1}.`
              }),
              spotlight: lv2Id
                ? { kind: 'HAND_CARD', cardInstanceId: lv2Id, targetColumnIndex: colIdx }
                : null
            };
      }
      return wrapCommonSelectionAndPriority(view, legalMoves, selection, locale, step);
    },
    checkCompleted: (view) =>
      view.dice.rolledThisTurn && view.self.columns.some((col) => col.cards.length >= 2)
  },

  {
    id: 'tut_3_power_lifo',
    tier: 'CORE',
    stepNumber: 3,
    playerDeckId: 'gladiators-heart',
    aiDeckId: 'mages-wisdom',
    seed: 311,
    dialogueSceneId: 'station0_tut3',
    bluffMode: { p1: true, p2: true },
    title: {
      en: 'Power-ups, Permanents & LIFO Sequence Counterplay',
      es: 'Potenciadores, Permanentes y Respuesta en Secuencia LIFO',
      it: 'Potenziamenti, Permanenti e Risposta in Sequenza LIFO'
    },
    summary: {
      en: 'Permanent Power-ups stay attached in the Power Area. When your rival responds with a Power-up, stack Veto Power on top — Sequences resolve LIFO (Last In, First Out)!',
      es: 'Los Potenciadores Permanentes quedan activos en el Área de Poder. Si el rival responde con una carta, coloca Poder de Veto encima: ¡la Secuencia resuelve LIFO (última en entrar, primera en salir)!',
      it: 'I Potenziamenti Permanenti restano nell’Area Potere. Quando il rivale attiva una carta, rispondi sopra con Potere di Veto: la Sequenza si risolve LIFO!'
    },
    objective: {
      en: "Objective: Equip Gladiator's Frusta (+5F), then negate the Guardian's System Override in LIFO order using Veto Power.",
      es: 'Objetivo: Equipa Fusta del Gladiador (+5F) y luego niega Anulación del Sistema del Guardián en orden LIFO usando Poder de Veto.',
      it: 'Obiettivo: Equipaggia Frusta del Gladiatore (+5F) e annulla Override di Sistema in ordine LIFO con Potere di Veto.'
    },
    hint: {
      en: "1) Play Gladiator's Frusta in Power Slot 1 targeting Chained Slave and pass priority to resolve it. 2) When the Guardian activates System Override in Slot 2, respond with Veto Power in that same Slot 2!",
      es: '1) Juega Fusta del Gladiador en Ranura 1 sobre Esclavo Encadenado y pasa prioridad para resolverla. 2) Cuando el Guardián active Anulación del Sistema en la otra ranura, ¡responde con Poder de Veto encima!',
      it: '1) Gioca Frusta del Gladiatore nello Slot 1 su Schiavo Incatenato. 2) Quando il Guardiano attiva Override di Sistema, rispondi sopra nello stesso slot con Potere di Veto!'
    },
    buildState: () =>
      setupTutorialMatch({
        seed: 311,
        playerDeckId: 'gladiators-heart',
        aiDeckId: 'mages-wisdom',
        phase: 'INVOCATION',
        rolledThisTurn: true,
        redValue: 1,
        blueValue: 2,
        bluffMode: { p1: true, p2: true },
        p1ColumnCodes: [['GLHEIT0008'], [], []],
        p1HandCodes: ['GLHEIT0002', 'MAWIEN0030'],
        p2HandCodes: ['KEFLAT0015']
      }),
    chooseCoachMove: (state, aiView) => {
      if (
        !aiView.sequence.active &&
        aiView.priority.kind === 'POST_ACTION' &&
        aiView.priority.holder === 'p2'
      ) {
        const frustaEquipped = state.powerArea.some((slot) =>
          slot.stack.some((id) => state.cards[id]?.definitionCode === 'GLHEIT0002')
        );
        const overrideId = state.players.p2.hand.find(
          (id) => state.cards[id]?.definitionCode === 'KEFLAT0015'
        );
        const slaveId = state.players.p1.columns[0]?.cards[0];
        if (frustaEquipped && overrideId && slaveId) {
          const emptySlotIdx: PowerSlotIndex = state.powerArea[0].stack.length === 0 ? 0 : 1;
          return {
            type: 'ACTIVATE_POWER_AREA_CARD',
            cardInstanceId: overrideId,
            slotIndex: emptySlotIdx,
            targets: { targetCardInstanceId: slaveId }
          };
        }
      }
      return defaultPassiveCoachMove(state, aiView);
    },
    getAssistStep: (view, legalMoves, selection, locale) => {
      const frustaName = getLocalizedCard('GLHEIT0002', locale).name;
      const vetoName = getLocalizedCard('MAWIEN0030', locale).name;
      const overrideName = getLocalizedCard('KEFLAT0015', locale).name;
      const frustaId = findHandCardByCode(view, 'GLHEIT0002');
      const vetoId = findHandCardByCode(view, 'MAWIEN0030');
      const canRespondVeto =
        view.sequence.active &&
        Boolean(vetoId) &&
        legalMoves.some(
          (d) => d.move.type === 'ACTIVATE_POWER_AREA_CARD' && d.move.cardInstanceId === vetoId
        );

      let step: TutorialAssistStep;
      if (frustaId) {
        step = {
          stepIndex: 1,
          totalSteps: 3,
          instruction: tr(locale, {
            en: `Step 1/3: Play ${frustaName} (Permanent) in Power Area Slot 1 targeting Chained Slave (+5F).`,
            es: `Paso 1/3: Juega ${frustaName} (Permanente) en la Ranura 1 del Área de Poder sobre Esclavo Encadenado (+5F).`,
            it: `Passo 1/3: Gioca ${frustaName} nello Slot 1 dell’Area Potere su Schiavo Incatenato (+5F).`
          }),
          spotlight: { kind: 'HAND_CARD', cardInstanceId: frustaId, targetPowerSlotIndex: 0 }
        };
      } else if (canRespondVeto && vetoId) {
        const vetoMove = legalMoves.find(
          (d) => d.move.type === 'ACTIVATE_POWER_AREA_CARD' && d.move.cardInstanceId === vetoId
        );
        const slotIdx =
          vetoMove && vetoMove.move.type === 'ACTIVATE_POWER_AREA_CARD'
            ? vetoMove.move.slotIndex
            : 1;
        step = {
          stepIndex: 2,
          totalSteps: 3,
          instruction: tr(locale, {
            en: `Step 2/3: LIFO Response! Play ${vetoName} right on top of ${overrideName} in Power Slot ${slotIdx + 1} to negate it!`,
            es: `Paso 2/3: ¡Respuesta LIFO! Juega ${vetoName} encima de ${overrideName} en la Ranura ${slotIdx + 1} para negarla antes de que resuelva.`,
            it: `Passo 2/3: Risposta LIFO! Gioca ${vetoName} sopra ${overrideName} nello Slot ${slotIdx + 1} per annullarla!`
          }),
          spotlight: { kind: 'HAND_CARD', cardInstanceId: vetoId, targetPowerSlotIndex: slotIdx }
        };
      } else {
        step = {
          stepIndex: 3,
          totalSteps: 3,
          instruction: tr(locale, {
            en: 'Step 3/3: Click "Pass Priority" to resolve the LIFO Sequence (last card resolves first!).',
            es: 'Paso 3/3: Pulsa «Pasar Prioridad» para resolver la Secuencia LIFO (¡la última carta resuelve primero!).',
            it: 'Passo 3/3: Premi «Passa Priorità» per risolvere la Sequenza LIFO.'
          }),
          spotlight: { kind: 'PASS_PRIORITY' }
        };
      }
      return wrapCommonSelectionAndPriority(view, legalMoves, selection, locale, step, {
        allowActiveSequenceAction: canRespondVeto
      });
    },
    checkCompleted: (view) => {
      const slaveId = findArenaCardByCode(view, 'GLHEIT0008');
      const overrideNegatedInArk = view.opponent.ark.some(
        (id) => view.visibleCards[id]?.definitionCode === 'KEFLAT0015'
      );
      return Boolean(slaveId && overrideNegatedInArk && getEffectiveForceInView(view, slaveId) >= 13);
    }
  },

  {
    id: 'tut_4_hero_map',
    tier: 'CORE',
    stepNumber: 4,
    playerDeckId: 'gladiators-heart',
    aiDeckId: 'mages-wisdom',
    seed: 415,
    dialogueSceneId: 'station0_tut4',
    bluffMode: { p1: false, p2: false },
    title: {
      en: "The 4 Paths of the Hero's Map (Ladder Rescue)",
      es: 'Los 4 Caminos del Mapa del Héroe (Rescate de Escalera)',
      it: 'I 4 Sentieri della Mappa dell’Eroe (Recupero Scala)'
    },
    summary: {
      en: "Your Column stands at Lv2 and you hold Lv4, but Lv3 is missing from your hand! Use your Hero's Map (Warrior from Deck or Herald from Ark) to bridge the gap.",
      es: 'Tu Columna está en Lv2 y tienes un Lv4 en mano, ¡pero te falta el Lv3! Usa tu Mapa del Héroe (Guerrero desde el Mazo o Heraldo desde el Arca) para rescatar el eslabón faltante.',
      it: 'La tua Colonna è a Lv2 e hai Lv4 in mano, ma manca Lv3! Usa la Mappa dell’Eroe (Guerriero dal Mazzo o Araldo dall’Arca) per colmare il gradino.'
    },
    objective: {
      en: "Objective: Roll dice, enter Invocation, and activate a Path on your Hero's Map (Herald or Warrior) to bridge your ladder.",
      es: 'Objetivo: Tira los dados, entra a Invocación y activa un Camino de tu Mapa del Héroe (Heraldo o Guerrero) para rescatar tu escalera.',
      it: 'Obiettivo: Tira i dadi, entra in Evocazione e attiva un Sentiero della Mappa dell’Eroe.'
    },
    hint: {
      en: "Roll dice, hold Advance Phase to enter Invocation, then click your circular Hero's Map medallion on the left of the Arena and activate Herald (from Ark) or Warrior (from Deck).",
      es: 'Tira los dados, avanza a Fase de Invocación, toca el medallón circular de tu Mapa del Héroe a la izquierda de la Arena y elige Heraldo (desde el Arca) o Guerrero (desde el Mazo).',
      it: 'Tira i dadi, avanza in Evocazione, tocca il medaglione della Mappa dell’Eroe a sinistra e scegli Araldo o Guerriero.'
    },
    buildState: () =>
      setupTutorialMatch({
        seed: 415,
        playerDeckId: 'gladiators-heart',
        aiDeckId: 'mages-wisdom',
        phase: 'DICE',
        rolledThisTurn: false,
        scriptedDiceRolls: [{ red: 1, blue: 2 }],
        p1ColumnCodes: [['GLHEIT0008', 'GLHEIT0006'], [], []],
        p1HandCodes: ['GLHEIT0022'],
        p1ArkCodes: ['GLHEIT0005'],
        p1DeckTopCodes: ['GLHEIT0018', 'GLHEIT0029']
      }),
    getAssistStep: (view, legalMoves, selection, locale) => {
      let step: TutorialAssistStep;
      if (!view.dice.rolledThisTurn) {
        step = {
          stepIndex: 1,
          totalSteps: 3,
          instruction: tr(locale, {
            en: 'Step 1/3: Roll your dice to begin the turn.',
            es: 'Paso 1/3: Tira los dados para iniciar tu turno.',
            it: 'Passo 1/3: Tira i dadi per iniziare il turno.'
          }),
          spotlight: { kind: 'ROLL_DICE' }
        };
      } else if (view.phase === 'DICE') {
        step = {
          stepIndex: 2,
          totalSteps: 3,
          instruction: tr(locale, {
            en: 'Step 2/3: Hold "Advance Phase" to enter Invocation Phase.',
            es: 'Paso 2/3: Mantén «Avanzar Fase» para entrar en la Fase de Invocación.',
            it: 'Passo 2/3: Tieni premuto «Avanza Fase» per entrare nella Fase Evocazione.'
          }),
          spotlight: { kind: 'ADVANCE_PHASE' }
        };
      } else {
        step = {
          stepIndex: 3,
          totalSteps: 3,
          instruction: tr(locale, {
            en: "Step 3/3: Tap your circular Hero's Map medallion on the board and activate Herald (rescue Lv3 from Ark) or Warrior (search Lv3 from Deck).",
            es: 'Paso 3/3: Toca el medallón circular de tu Mapa del Héroe en el tablero y activa Heraldo (invoca Lv3 del Arca) o Guerrero (busca Lv3 del Mazo).',
            it: 'Passo 3/3: Tocca il medaglione della Mappa dell’Eroe e attiva Araldo o Guerriero.'
          }),
          spotlight: { kind: 'HERO_MAP', pathId: 'HERALD' }
        };
      }
      return wrapCommonSelectionAndPriority(view, legalMoves, selection, locale, step);
    },
    checkCompleted: (view) => Object.values(view.self.mapUsedPaths).some(Boolean)
  },

  // ============================================================================
  // ADVANCED TACTICAL MASTERY (05 - 11) — Bonus XP/Aureas, AI 2.1 & 6-Deck Tactics
  // ============================================================================
  {
    id: 'tut_5_battle_force',
    tier: 'ADVANCED',
    stepNumber: 5,
    playerDeckId: 'gladiators-heart',
    aiDeckId: 'demian-crimson-pact',
    seed: 505,
    dialogueSceneId: 'station0_tut5',
    bluffMode: { p1: false, p2: false },
    title: {
      en: 'Battle Phase, Alpha Force & Combat Breakthrough',
      es: 'Fase de Batalla, Fuerza del Alfa y Ruptura de Combate',
      it: 'Fase Battaglia, Forza Alfa e Sfondamento'
    },
    summary: {
      en: 'Only Alpha Heroes (the top card of each Column) fight in Battle. Boost your Alpha above the enemy summit to topple their top Hero into the Ark.',
      es: 'Solo los Héroes Alfa (la carta superior de cada Columna) combaten. Supera la Fuerza del Alfa enemigo para derribarlo al Arca y frenar su ascenso.',
      it: 'Solo gli Eroi Alfa combattono. Supera la Forza dell’Alfa nemico per abbatterlo nell’Arca.'
    },
    objective: {
      en: "Objective: Boost Chained Slave (8F → 13F) with Gladiator's Frusta, advance to Battle Phase, and defeat Solar Spear Guard (12F).",
      es: 'Objetivo: Potencia a Esclavo Encadenado (8F → 13F) con Fusta del Gladiador, avanza a Fase de Batalla y derrota a Guardia de Lanza Solar (12F).',
      it: 'Obiettivo: Potenzia Schiavo Incatenato (8F → 13F) con Frusta del Gladiatore, entra in Battaglia e sconfiggi Guardia Lancia Solare (12F).'
    },
    hint: {
      en: "Equip Gladiator's Frusta onto Chained Slave first, hold Advance Phase to enter Battle, then tap Chained Slave in Column 1 to attack Solar Spear Guard.",
      es: 'Equipa primero Fusta del Gladiador sobre Esclavo Encadenado, mantén Avanzar Fase para ir a Batalla y toca a Esclavo Encadenado para atacar a Guardia de Lanza Solar.',
      it: 'Equipaggia Frusta del Gladiatore su Schiavo Incatenato, avanza in Battaglia e attacca Guardia Lancia Solare.'
    },
    buildState: () =>
      setupTutorialMatch({
        seed: 505,
        playerDeckId: 'gladiators-heart',
        aiDeckId: 'demian-crimson-pact',
        phase: 'INVOCATION',
        rolledThisTurn: true,
        redValue: 1,
        blueValue: 1,
        markAlphaBattleReady: true,
        p1ColumnCodes: [['GLHEIT0008'], [], []],
        p2ColumnCodes: [['DEMICR0001', 'DEMICR0004'], [], []],
        p1HandCodes: ['GLHEIT0002']
      }),
    getAssistStep: (view, legalMoves, selection, locale) => {
      const frustaName = getLocalizedCard('GLHEIT0002', locale).name;
      const slaveName = getLocalizedCard('GLHEIT0008', locale).name;
      const guardName = getLocalizedCard('DEMICR0004', locale).name;
      const frustaId = findHandCardByCode(view, 'GLHEIT0002');
      const slaveId = findArenaCardByCode(view, 'GLHEIT0008');

      let step: TutorialAssistStep;
      if (frustaId) {
        step = {
          stepIndex: 1,
          totalSteps: 3,
          instruction: tr(locale, {
            en: `Step 1/3: Play ${frustaName} into Power Slot 1 targeting ${slaveName} (8F → 13F).`,
            es: `Paso 1/3: Juega ${frustaName} en el Área de Poder sobre ${slaveName} (8F → 13F).`,
            it: `Passo 1/3: Gioca ${frustaName} su ${slaveName} (8F → 13F).`
          }),
          spotlight: { kind: 'HAND_CARD', cardInstanceId: frustaId, targetPowerSlotIndex: 0 }
        };
      } else if (view.phase !== 'BATTLE') {
        step = {
          stepIndex: 2,
          totalSteps: 3,
          instruction: tr(locale, {
            en: 'Step 2/3: Hold "Advance Phase" to move from Invocation into Battle Phase.',
            es: 'Paso 2/3: Mantén «Avanzar Fase» para pasar de Invocación a la Fase de Batalla.',
            it: 'Passo 2/3: Tieni premuto «Avanza Fase» per entrare nella Fase Battaglia.'
          }),
          spotlight: { kind: 'ADVANCE_PHASE' }
        };
      } else {
        step = {
          stepIndex: 3,
          totalSteps: 3,
          instruction: tr(locale, {
            en: `Step 3/3: Tap ${slaveName} (13F) in Column 1 and attack ${guardName} (12F).`,
            es: `Paso 3/3: Toca a ${slaveName} (13F) en la Columna 1 y ataca a ${guardName} (12F).`,
            it: `Passo 3/3: Tocca ${slaveName} (13F) in Colonna 1 e attacca ${guardName} (12F).`
          }),
          spotlight: slaveId ? { kind: 'ARENA_CARD', cardInstanceId: slaveId } : null
        };
      }
      return wrapCommonSelectionAndPriority(view, legalMoves, selection, locale, step);
    },
    checkCompleted: (view) => view.opponent.ark.length >= 1
  },

  {
    id: 'tut_6_hero_skills_zones',
    tier: 'ADVANCED',
    stepNumber: 6,
    playerDeckId: 'mages-wisdom',
    aiDeckId: 'kefla-atlantean-tide',
    seed: 606,
    dialogueSceneId: 'station0_tut6',
    bluffMode: { p1: false, p2: false },
    title: {
      en: 'Hero Skills Across Zones: Hand, Arena & Ark',
      es: 'Habilidades de Héroe por Zona: Mano, Arena y Arca',
      it: 'Abilità degli Eroi per Zona: Mano, Arena e Arca'
    },
    summary: {
      en: 'Hero Skills specify the exact zone they activate from (Hand:, Arena:, or Ark:). Trigger all three zones in a single turn without burning scarce high-level ladder cards!',
      es: 'Cada Habilidad de Héroe indica desde qué zona se activa (Mano:, Arena: o Arca:). Activa las tres zonas en un mismo turno conservando intacta tu escalera.',
      it: 'Ogni Abilità indica la zona da cui si attiva (Mano:, Arena: o Arca:). Attiva tutte e tre le zone in un solo turno!'
    },
    objective: {
      en: 'Objective: Activate Apprentice Mage (Hand:), Glass-Tower Sentinel (Arena:), and Obelisk Watcher (Ark:).',
      es: 'Objetivo: Activa Aprendiz de Mago (Mano:), Centinela Torre de Cristal (Arena:) y Vigía del Obelisco (Arca:).',
      it: 'Obiettivo: Attiva Apprendista Mago (Mano:), Sentinella Torre di Vetro (Arena:) e Vedetta dell’Obelisco (Arca:).'
    },
    hint: {
      en: '1) Tap Apprentice Mage in your Hand to tutor a Lv1 Celt & align a die. 2) Tap Glass-Tower Sentinel in Column 2 to add a +4F Counter. 3) Tap your Ark pile on the right and activate Obelisk Watcher!',
      es: '1) Toca Aprendiz de Mago en tu Mano. 2) Toca Centinela Torre de Cristal en tu Columna 2 para ganar un Contador (+4F). 3) Abre tu Arca a la derecha y activa a Vigía del Obelisco.',
      it: '1) Tocca Apprendista Mago in Mano. 2) Tocca Sentinella Torre di Vetro in Colonna 2. 3) Apri l’Arca a destra e attiva Vedetta dell’Obelisco.'
    },
    buildState: () =>
      setupTutorialMatch({
        seed: 606,
        playerDeckId: 'mages-wisdom',
        aiDeckId: 'kefla-atlantean-tide',
        phase: 'INVOCATION',
        rolledThisTurn: true,
        redValue: 2,
        blueValue: 2,
        p1ColumnCodes: [['DEMICR0001'], ['KEFLAT0003'], []],
        p1HandCodes: ['MAWIEN0001', 'DEMICR0004'],
        p1ArkCodes: ['DEMICR0003'],
        p1DeckTopCodes: ['MAWIEN0005']
      }),
    getAssistStep: (view, legalMoves, selection, locale) => {
      const appName = getLocalizedCard('MAWIEN0001', locale).name;
      const sentName = getLocalizedCard('KEFLAT0003', locale).name;
      const obeliskName = getLocalizedCard('DEMICR0003', locale).name;
      const appId = findHandCardByCode(view, 'MAWIEN0001');
      const sentId = findArenaCardByCode(view, 'KEFLAT0003');
      const appUsed = !appId || Boolean(view.visibleCards[appId]?.skillUsedThisTurn);
      const sentUsed = !sentId || Boolean(view.visibleCards[sentId]?.skillUsedThisTurn);

      let step: TutorialAssistStep;
      if (!appUsed && appId) {
        step = {
          stepIndex: 1,
          totalSteps: 3,
          instruction: tr(locale, {
            en: `Step 1/3 (Hand Skill): Click ${appName} in your Hand to search a Lv1 Celtic Hero & align your Red Die to 1.`,
            es: `Paso 1/3 (Habilidad de Mano): Toca a ${appName} en tu Mano para buscar un Héroe Celta Lv1 y bajar tu Dado Rojo a 1.`,
            it: `Passo 1/3 (Abilità Mano): Tocca ${appName} in Mano per cercare un Eroe Celtico Lv1.`
          }),
          spotlight: { kind: 'HAND_CARD', cardInstanceId: appId }
        };
      } else if (!sentUsed && sentId) {
        step = {
          stepIndex: 2,
          totalSteps: 3,
          instruction: tr(locale, {
            en: `Step 2/3 (Arena Skill): Click ${sentName} in Column 2 to place a +4F Counter on it.`,
            es: `Paso 2/3 (Habilidad de Arena): Toca a ${sentName} en tu Columna 2 para colocarle un Contador (+4F).`,
            it: `Passo 2/3 (Abilità Arena): Tocca ${sentName} in Colonna 2 per mettere un Segnalino (+4F).`
          }),
          spotlight: { kind: 'ARENA_CARD', cardInstanceId: sentId }
        };
      } else {
        step = {
          stepIndex: 3,
          totalSteps: 3,
          instruction: tr(locale, {
            en: `Step 3/3 (Ark Skill): Tap your Ark pile on the right of the board and activate ${obeliskName}.`,
            es: `Paso 3/3 (Habilidad de Arca): Toca tu pila del Arca a la derecha del tablero y activa a ${obeliskName}.`,
            it: `Passo 3/3 (Abilità Arca): Tocca la tua Arca a destra e attiva ${obeliskName}.`
          }),
          spotlight: { kind: 'ARK_PILE' }
        };
      }
      return wrapCommonSelectionAndPriority(view, legalMoves, selection, locale, step);
    },
    checkCompleted: (view) => {
      const appId = findHandCardByCode(view, 'MAWIEN0001');
      const sentId = findArenaCardByCode(view, 'KEFLAT0003');
      const appUsed = !appId || Boolean(view.visibleCards[appId]?.skillUsedThisTurn);
      const sentUsed = Boolean(sentId && view.visibleCards[sentId]?.skillUsedThisTurn);
      const obeliskUsed = !view.self.ark.some(
        (id) => view.visibleCards[id]?.definitionCode === 'DEMICR0003'
      );
      return appUsed && sentUsed && obeliskUsed;
    }
  },

  {
    id: 'tut_7_discontinuous_repair',
    tier: 'ADVANCED',
    stepNumber: 7,
    playerDeckId: 'gladiators-heart',
    aiDeckId: 'demian-crimson-pact',
    seed: 707,
    dialogueSceneId: 'station0_tut7',
    bluffMode: { p1: false, p2: false },
    title: {
      en: 'Discontinuous Columns & Repair to Win',
      es: 'Columnas Discontinuas y Reparación para Ganar',
      it: 'Colonne Discontinue e Riparazione per Vincere'
    },
    summary: {
      en: 'Effects like Sandstorm Rift remove an inner Hero from your Column, making it Discontinuous. A Discontinuous Column cannot advance or win until you Repair the missing Level!',
      es: 'Cartas como Grieta de Tormenta de Arena quitan un Héroe interno dejando la Columna Discontinua. ¡Una Columna Discontinua no puede ascender ni ganar en Nivel 8 hasta que repares el hueco!',
      it: 'Effetti come Fenditura della Tempesta rimuovono un Eroe interno rendendo la Colonna Discontinua. Ripara il Livello mancante per sbloccare la vittoria a Livello 8!'
    },
    objective: {
      en: 'Objective: Repair Column 1 using Captive Beasts (Lv2), then invoke Gladiator Magnus Ippolito (Lv8) for victory.',
      es: 'Objetivo: Repara el hueco de Nivel 2 en la Columna 1 con Bestias Cautivas y luego invoca a Magnus Ippolito (Lv8) para ganar.',
      it: 'Obiettivo: Ripara il vuoto Lv2 in Colonna 1 con Belve Prigioniere, poi evoca Magnus Ippolito (Lv8) per vincere.'
    },
    hint: {
      en: 'Notice Lv8 Magnus Ippolito cannot be invoked yet because Column 1 is missing Lv2! First drag/tap Captive Beasts (Lv2) onto Column 1 to Repair it, then invoke Magnus Ippolito (Lv8).',
      es: 'Observa que aún no puedes invocar el Nivel 8 porque falta el Nivel 2 en la Columna 1. Primero usa Bestias Cautivas (Lv2) sobre la Columna 1 para repararla y después invoca a Magnus Ippolito (Lv8).',
      it: 'Ripara prima la Colonna 1 con Belve Prigioniere (Lv2), poi evoca Magnus Ippolito (Lv8) in cima.'
    },
    buildState: () =>
      setupTutorialMatch({
        seed: 707,
        playerDeckId: 'gladiators-heart',
        aiDeckId: 'demian-crimson-pact',
        phase: 'INVOCATION',
        rolledThisTurn: true,
        redValue: 1,
        blueValue: 3,
        p1ColumnCodes: [
          ['GLHEIT0008', 'GLHEIT0005', 'GLHEIT0022', 'GLHEIT0028', 'GLHEIT0001', 'GLHEIT0025'],
          [],
          []
        ],
        p2ColumnCodes: [['DEMICR0001'], [], []],
        p1HandCodes: ['GLHEIT0006', 'GLHEIT0024']
      }),
    getAssistStep: (view, legalMoves, selection, locale) => {
      const lv2Name = getLocalizedCard('GLHEIT0006', locale).name;
      const lv8Name = getLocalizedCard('GLHEIT0024', locale).name;
      const lv2Id = findHandCardByCode(view, 'GLHEIT0006');
      const lv8Id = findHandCardByCode(view, 'GLHEIT0024');
      const isRepaired = (view.self.columns[0]?.cards.length ?? 0) >= 7;

      const step: TutorialAssistStep = !isRepaired
        ? {
            stepIndex: 1,
            totalSteps: 2,
            instruction: tr(locale, {
              en: `Step 1/2: Select ${lv2Name} (Lv2) in your hand to Repair the missing Lv2 gap in Column 1.`,
              es: `Paso 1/2: Selecciona o arrastra a ${lv2Name} (Lv2) hacia la Columna 1 para reparar la brecha interna.`,
              it: `Passo 1/2: Usa ${lv2Name} (Lv2) per riparare il vuoto nella Colonna 1.`
            }),
            spotlight: lv2Id
              ? { kind: 'HAND_CARD', cardInstanceId: lv2Id, targetColumnIndex: 0 }
              : null
          }
        : {
            stepIndex: 2,
            totalSteps: 2,
            instruction: tr(locale, {
              en: `Step 2/2: Column 1 is continuous again! Stack ${lv8Name} (Lv8) onto Column 1 to claim victory!`,
              es: `Paso 2/2: ¡La Columna 1 ya es continua! Apila a ${lv8Name} (Lv8) en la Columna 1 para ganar la partida.`,
              it: `Passo 2/2: La Colonna 1 è continua! Impila ${lv8Name} (Lv8) per vincere!`
            }),
            spotlight: lv8Id
              ? { kind: 'HAND_CARD', cardInstanceId: lv8Id, targetColumnIndex: 0 }
              : null
          };
      return wrapCommonSelectionAndPriority(view, legalMoves, selection, locale, step);
    },
    checkCompleted: (view) => view.winner === 'p1'
  },

  {
    id: 'tut_8_duat_ark_heka',
    tier: 'ADVANCED',
    stepNumber: 8,
    playerDeckId: 'demian-crimson-pact',
    aiDeckId: 'gladiators-heart',
    seed: 808,
    dialogueSceneId: 'station0_tut8',
    bluffMode: { p1: false, p2: false },
    title: {
      en: 'Ark Synergies & Duat Heka Resurrection',
      es: 'Sinergias del Arca y Resurrección Heka (Duat)',
      it: 'Sinergie dell’Arca e Resurrezione Heka (Duat)'
    },
    summary: {
      en: 'Guardians of the Duat use the Ark as a second hand. Resurrect missing ladder levels straight from your Ark onto your Column to keep climbing without spending hand Heroes.',
      es: 'Los Guardianes de la Duat usan el Arca como una segunda mano. Resucita niveles faltantes directo desde tu Arca a la Columna para seguir escalando.',
      it: 'I Guardiani della Duat usano l’Arca come una seconda mano. Risveglia i livelli mancanti dall’Arca direttamente sulla tua Colonna.'
    },
    objective: {
      en: 'Objective: Play Return from the Duat to place Shadow Sentinel (Lv3) from your Ark onto Column 1, then stack Sandstone Guardian (Lv4).',
      es: 'Objetivo: Activa Regreso de la Duat para colocar a Centinela de las Sombras (Lv3) desde tu Arca en la Columna 1, y luego apila a Guardián de Arenisca (Lv4).',
      it: 'Obiettivo: Gioca Ritorno dalla Duat per piazzare Sentinella delle Ombre (Lv3) dall’Arca in Colonna 1, poi impila Guardiano di Arenaria (Lv4).'
    },
    hint: {
      en: 'Play Return from the Duat in Power Slot 1 targeting Shadow Sentinel (Lv3) in your Ark onto Column 1, then invoke Sandstone Guardian (Lv4) from your hand!',
      es: 'Juega Regreso de la Duat en el Área de Poder eligiendo a Centinela de las Sombras (Lv3) de tu Arca sobre la Columna 1, y luego invoca a Guardián de Arenisca (Lv4) encima.',
      it: 'Gioca Ritorno dalla Duat scegliendo Sentinella delle Ombre (Lv3) dall’Arca sulla Colonna 1, poi evoca Guardiano di Arenaria (Lv4).'
    },
    buildState: () =>
      setupTutorialMatch({
        seed: 808,
        playerDeckId: 'demian-crimson-pact',
        aiDeckId: 'gladiators-heart',
        phase: 'INVOCATION',
        rolledThisTurn: true,
        redValue: 1,
        blueValue: 2,
        p1ColumnCodes: [['DEMICR0001', 'DEMICR0004'], [], []],
        p1ArkCodes: ['DEMICR0006', 'DEMICR0002'],
        p1HandCodes: ['DEMICR0015', 'DEMICR0021']
      }),
    getAssistStep: (view, legalMoves, selection, locale) => {
      const retName = getLocalizedCard('DEMICR0015', locale).name;
      const lv3Name = getLocalizedCard('DEMICR0006', locale).name;
      const lv4Name = getLocalizedCard('DEMICR0021', locale).name;
      const retId = findHandCardByCode(view, 'DEMICR0015');
      const lv4Id = findHandCardByCode(view, 'DEMICR0021');
      const colHeight = view.self.columns[0]?.cards.length ?? 0;

      const step: TutorialAssistStep =
        colHeight < 3
          ? {
              stepIndex: 1,
              totalSteps: 2,
              instruction: tr(locale, {
                en: `Step 1/2: Play ${retName} in the Power Area to place ${lv3Name} (Lv3) from your Ark onto Column 1.`,
                es: `Paso 1/2: Juega ${retName} en el Área de Poder para colocar a ${lv3Name} (Lv3) desde tu Arca en la Columna 1.`,
                it: `Passo 1/2: Gioca ${retName} per piazzare ${lv3Name} (Lv3) dall’Arca in Colonna 1.`
              }),
              spotlight: retId
                ? { kind: 'HAND_CARD', cardInstanceId: retId, targetPowerSlotIndex: 0 }
                : null
            }
          : {
              stepIndex: 2,
              totalSteps: 2,
              instruction: tr(locale, {
                en: `Step 2/2: Now stack ${lv4Name} (Lv4) from your hand on top of Column 1!`,
                es: `Paso 2/2: ¡Ahora apila a ${lv4Name} (Lv4) desde tu mano en la cima de la Columna 1!`,
                it: `Passo 2/2: Ora impila ${lv4Name} (Lv4) dalla mano in cima alla Colonna 1!`
              }),
              spotlight: lv4Id
                ? { kind: 'HAND_CARD', cardInstanceId: lv4Id, targetColumnIndex: 0 }
                : null
            };
      return wrapCommonSelectionAndPriority(view, legalMoves, selection, locale, step);
    },
    checkCompleted: (view) => (view.self.columns[0]?.cards.length ?? 0) >= 4
  },

  {
    id: 'tut_9_scry_declaration',
    tier: 'ADVANCED',
    stepNumber: 9,
    playerDeckId: 'demian-crimson-pact',
    aiDeckId: 'takeshi-neo-blade',
    seed: 909,
    dialogueSceneId: 'station0_tut9',
    bluffMode: { p1: false, p2: false },
    title: {
      en: 'Top-Deck Divination & True-Name Declaration',
      es: 'Adivinación del Tope del Mazo y Declaración',
      it: 'Divinazione della Cima del Mazzo e Dichiarazione'
    },
    summary: {
      en: 'Combine top-deck ordering with True-Name Declaration to turn chance into certainty: inspect & arrange the top of your deck, declare the top card, then draw it to tutor a Level 8 finisher!',
      es: 'Combina el ordenamiento del tope del mazo con la Declaración de nombre: ordena tus próximas cartas, declara la que dejaste arriba y róbala para buscar automáticamente a tu Faraón Nivel 8.',
      it: 'Combina il riordino della cima del mazzo con la Dichiarazione: ordina la cima, dichiara la prima carta e pescala per ottenere subito il Faraone Livello 8!'
    },
    objective: {
      en: 'Objective: Reorder your top 5 cards with Astronomer of Dendera, declare the #1 card with Scribe of the Secret Ren, and draw it with Calibration Core to tutor Pharaoh Lv8!',
      es: 'Objetivo: Ordena el tope con Astrónomo de Dendera, declara la carta #1 con Escriba del Ren Secreto y róbala con Núcleo de Calibración para obtener al Faraón Lv8.',
      it: 'Obiettivo: Riordina la cima con Astronomo di Dendera, dichiara la carta #1 con Scriba del Ren Segreto e pescala con Nucleo di Calibrazione.'
    },
    hint: {
      en: '1) Activate Astronomer of Dendera in your Hand and remember which card you pick first (#1 on top of deck). 2) Tap Scribe of the Secret Ren (Column 1) and declare that exact card name! 3) Play Calibration Core to draw it.',
      es: '1) Activa Astrónomo de Dendera desde tu Mano y recuerda qué carta eliges primero (#1 arriba del mazo). 2) Toca a Escriba del Ren Secreto (Columna 1) y declara exactamente esa carta. 3) Juega Núcleo de Calibración para robarla.',
      it: '1) Attiva Astronomo di Dendera in Mano e ricorda la carta scelta per #1. 2) Tocca Scriba del Ren Segreto e dichiara quella carta. 3) Gioca Nucleo di Calibrazione.'
    },
    buildState: () =>
      setupTutorialMatch({
        seed: 909,
        playerDeckId: 'demian-crimson-pact',
        aiDeckId: 'takeshi-neo-blade',
        phase: 'INVOCATION',
        rolledThisTurn: true,
        redValue: 3,
        blueValue: 2,
        p1ColumnCodes: [['DEMICR0001', 'DEMICR0005'], [], []],
        p1HandCodes: ['DEMICR0009', 'KEFLAT0019'],
        p1DeckTopCodes: [
          'DEMICR0004',
          'DEMICR0006',
          'DEMICR0021',
          'DEMICR0002',
          'DEMICR0007',
          'DEMICR0012'
        ]
      }),
    getAssistStep: (view, legalMoves, selection, locale) => {
      const astroName = getLocalizedCard('DEMICR0009', locale).name;
      const scribeName = getLocalizedCard('DEMICR0005', locale).name;
      const coreName = getLocalizedCard('KEFLAT0019', locale).name;
      const astroId = findHandCardByCode(view, 'DEMICR0009');
      const scribeId = findArenaCardByCode(view, 'DEMICR0005');
      const coreId = findHandCardByCode(view, 'KEFLAT0019');
      const scribeDeclared = Boolean(scribeId && view.visibleCards[scribeId]?.skillUsedThisTurn);

      let step: TutorialAssistStep;
      if (astroId) {
        step = {
          stepIndex: 1,
          totalSteps: 3,
          instruction: tr(locale, {
            en: `Step 1/3: Tap ${astroName} in your Hand to look at & reorder the top 5 cards of your deck (note the #1 card!).`,
            es: `Paso 1/3: Toca a ${astroName} en tu Mano para mirar y ordenar las 5 cartas del tope del mazo (¡recuerda cuál pones en #1!).`,
            it: `Passo 1/3: Tocca ${astroName} in Mano per riordinare le prime 5 carte del mazzo (ricorda la #1!).`
          }),
          spotlight: { kind: 'HAND_CARD', cardInstanceId: astroId }
        };
      } else if (!scribeDeclared && scribeId) {
        step = {
          stepIndex: 2,
          totalSteps: 3,
          instruction: tr(locale, {
            en: `Step 2/3: Tap ${scribeName} in Column 1 and declare the exact card name you placed at position #1!`,
            es: `Paso 2/3: Toca a ${scribeName} en la Columna 1 y declara exactamente el nombre de la carta que dejaste en la posición #1.`,
            it: `Passo 2/3: Tocca ${scribeName} in Colonna 1 e dichiara la carta che hai messo in posizione #1.`
          }),
          spotlight: { kind: 'ARENA_CARD', cardInstanceId: scribeId }
        };
      } else {
        step = {
          stepIndex: 3,
          totalSteps: 3,
          instruction: tr(locale, {
            en: `Step 3/3: Play ${coreName} into the Power Area to draw your predicted top card and tutor Pharaoh Lv8!`,
            es: `Paso 3/3: Juega ${coreName} en el Área de Poder para robar la carta predicha y añadir automáticamente al Faraón Lv8 a tu mano.`,
            it: `Passo 3/3: Gioca ${coreName} nell’Area Potere per pescare la carta predetta e ottenere il Faraone Lv8!`
          }),
          spotlight: coreId
            ? { kind: 'HAND_CARD', cardInstanceId: coreId, targetPowerSlotIndex: 0 }
            : null
        };
      }
      return wrapCommonSelectionAndPriority(view, legalMoves, selection, locale, step);
    },
    checkCompleted: (view) => Boolean(findHandCardByCode(view, 'DEMICR0012'))
  },

  {
    id: 'tut_10_counters_takeover',
    tier: 'ADVANCED',
    stepNumber: 10,
    playerDeckId: 'kefla-atlantean-tide',
    aiDeckId: 'takeshi-neo-blade',
    seed: 1010,
    dialogueSceneId: 'station0_tut10',
    bluffMode: { p1: false, p2: false },
    title: {
      en: 'Counters & Temporary Command (Corporate Tech)',
      es: 'Contadores y Comando Temporal (La Estrategia Neo)',
      it: 'Segnalini e Comando Temporaneo (Strategia Neo)'
    },
    summary: {
      en: 'Neo Corporate cards accumulate Counters for scaling Force and seize temporary Command of rival Alpha Heroes until end of turn, clearing enemy blockers and opening the board.',
      es: 'Las cartas Corporativas Neo acumulan Contadores de Fuerza y toman el Comando temporal de un Alfa enemigo en una Columna vacía hasta fin de turno.',
      it: 'Le carte Neo accumulano Segnalini di Forza e prendono il Comando temporaneo di un Alfa rivale fino a fine turno.'
    },
    objective: {
      en: "Objective: Charge Glass-Tower Sentinel with a Counter (+4F) and play Hostile Takeover to seize temporary Command of the rival's Silent Mirror Master (Lv4).",
      es: 'Objetivo: Coloca un Contador (+4F) en Centinela Torre de Cristal y juega Adquisición Hostil para tomar el Comando temporal del Maestro del Espejo Silencioso (Lv4) rival.',
      it: 'Obiettivo: Metti un Segnalino (+4F) su Sentinella Torre di Vetro e gioca Acquisizione Ostile per prendere il Comando temporaneo del Maestro Lv4 rivale.'
    },
    hint: {
      en: '1) Tap Glass-Tower Sentinel in Column 1 to activate its Counter skill (+4F). 2) Play Hostile Takeover into Power Slot 1 to move the enemy Lv4 Alpha into your empty Column!',
      es: '1) Toca a Centinela Torre de Cristal en tu Columna 1 para activar su habilidad de Contador (+4F). 2) Juega Adquisición Hostil en el Área de Poder para traer al Alfa Lv4 rival a tu Columna vacía.',
      it: '1) Tocca Sentinella Torre di Vetro in Colonna 1 per aggiungere un Segnalino. 2) Gioca Acquisizione Ostile nell’Area Potere.'
    },
    buildState: () =>
      setupTutorialMatch({
        seed: 1010,
        playerDeckId: 'kefla-atlantean-tide',
        aiDeckId: 'takeshi-neo-blade',
        phase: 'INVOCATION',
        rolledThisTurn: true,
        redValue: 1,
        blueValue: 2,
        p1ColumnCodes: [['KEFLAT0003'], [], []],
        p2ColumnCodes: [['TAKENE0008'], [], []],
        p1HandCodes: ['KEFLAT0016']
      }),
    getAssistStep: (view, legalMoves, selection, locale) => {
      const sentName = getLocalizedCard('KEFLAT0003', locale).name;
      const takeoverName = getLocalizedCard('KEFLAT0016', locale).name;
      const sentId = findArenaCardByCode(view, 'KEFLAT0003');
      const takeoverId = findHandCardByCode(view, 'KEFLAT0016');
      const sentCharged = Boolean(sentId && view.visibleCards[sentId]?.skillUsedThisTurn);

      const step: TutorialAssistStep = !sentCharged && sentId
        ? {
            stepIndex: 1,
            totalSteps: 2,
            instruction: tr(locale, {
              en: `Step 1/2: Tap ${sentName} in Column 1 to place a +4F Counter on it.`,
              es: `Paso 1/2: Toca a ${sentName} en tu Columna 1 para colocarle un Contador (+4F).`,
              it: `Passo 1/2: Tocca ${sentName} in Colonna 1 per piazzare un Segnalino (+4F).`
            }),
            spotlight: { kind: 'ARENA_CARD', cardInstanceId: sentId }
          }
        : {
            stepIndex: 2,
            totalSteps: 2,
            instruction: tr(locale, {
              en: `Step 2/2: Play ${takeoverName} into the Power Area to take temporary Command of the rival's Lv4 Alpha!`,
              es: `Paso 2/2: Juega ${takeoverName} en el Área de Poder para tomar el Comando temporal del Alfa Lv4 rival.`,
              it: `Passo 2/2: Gioca ${takeoverName} nell’Area Potere per prendere il Comando temporaneo dell’Alfa Lv4 rivale!`
            }),
            spotlight: takeoverId
              ? { kind: 'HAND_CARD', cardInstanceId: takeoverId, targetPowerSlotIndex: 0 }
              : null
          };
      return wrapCommonSelectionAndPriority(view, legalMoves, selection, locale, step);
    },
    checkCompleted: (view) => {
      const sentId = findArenaCardByCode(view, 'KEFLAT0003');
      const tookOver = Boolean(findArenaCardByCode(view, 'TAKENE0008'));
      return Boolean(sentId && getEffectiveForceInView(view, sentId) >= 7 && tookOver);
    }
  },

  {
    id: 'tut_11_patience_all_in',
    tier: 'ADVANCED',
    stepNumber: 11,
    playerDeckId: 'amazonica-force',
    aiDeckId: 'takeshi-neo-blade',
    seed: 1111,
    dialogueSceneId: 'station0_tut11',
    bluffMode: { p1: false, p2: false },
    title: {
      en: 'Tactical Patience & The All-In Turn',
      es: 'Paciencia Táctica y el Turno All-In',
      it: 'Pazienza Tattica e il Turno All-In'
    },
    summary: {
      en: 'In InvoKation there are no Life Points: an empty Arena takes zero damage! Against a dominant Lv5 Alpha (28F), do not waste Aligners on Turn 1 for a weak Lv1 — hold your resources and go All-In on Turn 2!',
      es: 'En InvoKation no existen Puntos de Vida: ¡una Arena vacía recibe cero daño! Frente a un Alfa Lv5 dominante (28F), no malgastes comodines en Turno 1 para dejar un Lv1 regalado: aguanta y haz All-In en tu siguiente turno.',
      it: 'In InvoKation non ci sono Punti Vita: un’Arena vuota non subisce danni! Contro un Alfa Lv5 (28F), non sprecare risorse al Turno 1: attendi e vai All-In nel turno successivo!'
    },
    objective: {
      en: 'Objective: Hold your cards and pass Turn 1 safely, then go All-In on your next turn (Lv1 → Lv2 → Lv3 + Amazonica Spear = 31F) to defeat Dawn Shogun (28F)!',
      es: 'Objetivo: Conserva tus comodines y pasa tu primer turno sin regalar Héroes; en tu siguiente turno haz All-In (Lv1 → Lv2 → Lv3 + Lanza Amazónica = 31F) y derrota al Shogun del Alba (28F).',
      it: 'Obiettivo: Conserva le carte e passa il primo turno; nel turno successivo vai All-In (Lv1 → Lv2 → Lv3 + Lancia Amazonica = 31F) e sconfiggi Shogun dell’Alba (28F)!'
    },
    hint: {
      en: 'Turn 1 rolls Red=4, Blue=1: burning Amazonica Will only reaches Lv1 (1F–8F), which Dawn Shogun (28F) will crush! Pass Turn 1 empty-handed. On Turn 2 (Red=1, Blue=2), play Amazonica Will on Blue +3, stack Lv1→Lv2→Lv3 (24F), equip Amazonica Spear (+7F = 31F), and attack!',
      es: 'En Turno 1 sale Rojo=4, Azul=1: gastar Voluntad Amazónica solo te dejaría en Lv1 (1F–8F) y el Shogun (28F) te lo destruiría. ¡Pasa el Turno 1 con mesa vacía! En tu 2.º turno (Rojo=1, Azul=2), usa Voluntad Amazónica en Azul +3, sube Lv1→Lv2→Lv3 (24F), equipa Lanza Amazónica (+7F = 31F) y ataca.',
      it: 'Al Turno 1 (Rosso=4, Blu=1) passa senza giocare carte! Nel tuo 2° turno (Rosso=1, Blu=2), usa Volontà Amazonica su Blu +3, sali Lv1→Lv2→Lv3 (24F), equipaggia Lancia Amazonica (+7F = 31F) e attacca!'
    },
    buildState: () =>
      setupTutorialMatch({
        seed: 1111,
        playerDeckId: 'amazonica-force',
        aiDeckId: 'takeshi-neo-blade',
        phase: 'DICE',
        rolledThisTurn: false,
        // [0] p1 Turn 1: Red=4, Blue=1 (trap roll)
        // [1] p2 Turn 2: Red=6, Blue=1 (Coach turn)
        // [2] p1 Turn 3: Red=1, Blue=2 (All-In roll!)
        scriptedDiceRolls: [
          { red: 4, blue: 1 },
          { red: 6, blue: 1 },
          { red: 1, blue: 2 }
        ],
        p2ColumnCodes: [
          ['TAKENE0001', 'TAKENE0004', 'TAKENE0006', 'TAKENE0021', 'TAKENE0009'],
          [],
          []
        ],
        p1HandCodes: ['AMFOIT0005', 'AMFOIT0002', 'AMFOIT0003', 'AMFOIT0031'],
        p1DeckTopCodes: ['AMFOIT0015', 'AMFOIT0004', 'AMFOIT0010'],
        p2DeckTopCodes: ['TAKENE0002', 'TAKENE0004']
      }),
    chooseCoachMove: (state, aiView) => {
      // If p1 impatiently exposed a weak Alpha (< 28F) on Turn 1, Dawn Shogun punishes it in Battle to demonstrate why patience matters!
      if (aiView.turnPlayer === 'p2' && aiView.phase === 'BATTLE' && aiView.priority.kind === 'NONE') {
        const shogunId = state.players.p2.columns[0]?.cards[state.players.p2.columns[0].cards.length - 1];
        const shogun = shogunId ? state.cards[shogunId] : undefined;
        if (shogun && shogun.wasAlphaAtBattleStart && shogun.attackedCountThisTurn === 0) {
          for (const col of state.players.p1.columns) {
            const topId = col.cards[col.cards.length - 1];
            if (topId && getEffectiveForceInView(aiView, topId) < 28) {
              return {
                type: 'DECLARE_ATTACK',
                attackerInstanceId: shogun.instanceId,
                targetInstanceId: topId
              };
            }
          }
        }
      }
      return defaultPassiveCoachMove(state, aiView);
    },
    getAssistStep: (view, legalMoves, selection, locale) => {
      const willName = getLocalizedCard('AMFOIT0031', locale).name;
      const spearName = getLocalizedCard('AMFOIT0015', locale).name;
      const lv1Name = getLocalizedCard('AMFOIT0005', locale).name;
      const lv2Name = getLocalizedCard('AMFOIT0002', locale).name;
      const lv3Name = getLocalizedCard('AMFOIT0003', locale).name;
      const shogunName = getLocalizedCard('TAKENE0009', locale).name;

      const willId = findHandCardByCode(view, 'AMFOIT0031');
      const spearId = findHandCardByCode(view, 'AMFOIT0015');
      const lv1Id = findHandCardByCode(view, 'AMFOIT0005');
      const lv2Id = findHandCardByCode(view, 'AMFOIT0002');
      const lv3Id = findHandCardByCode(view, 'AMFOIT0003');
      const arenaLv3Id = findArenaCardByCode(view, 'AMFOIT0003');

      let step: TutorialAssistStep;
      // Turn 1: Hold everything and pass!
      if (view.turnNumber === 1) {
        if (!view.dice.rolledThisTurn) {
          step = {
            stepIndex: 1,
            totalSteps: 6,
            instruction: tr(locale, {
              en: 'Step 1/6 (Turn 1): Roll your dice to evaluate if you can surpass Dawn Shogun (28F) this turn.',
              es: 'Paso 1/6 (Turno 1): Tira los dados para evaluar si este turno puedes superar al Shogun del Alba (28F).',
              it: 'Passo 1/6 (Turno 1): Tira i dadi per valutare se puoi superare Shogun dell’Alba (28F).'
            }),
            spotlight: { kind: 'ROLL_DICE' }
          };
        } else {
          step = {
            stepIndex: 2,
            totalSteps: 6,
            instruction: tr(locale, {
              en: `Step 2/6 (Patience!): Red=4, Blue=1 cannot reach 28F! Do NOT spend ${willName} — hold "Advance Phase" until your turn ends.`,
              es: `Paso 2/6 (¡Paciencia!): Con Rojo=4, Azul=1 no llegas a 28F. NO gastes ${willName}: mantén «Avanzar Fase» hasta terminar tu turno con la Arena vacía.`,
              it: `Passo 2/6 (Pazienza!): Con Rosso=4, Blu=1 non arrivi a 28F. NON sprecare ${willName}: avanza fase fino a fine turno.`
            }),
            spotlight: { kind: 'ADVANCE_PHASE' }
          };
        }
      } else if (!view.dice.rolledThisTurn) {
        step = {
          stepIndex: 3,
          totalSteps: 6,
          instruction: tr(locale, {
            en: 'Step 3/6 (All-In Turn!): Dawn Shogun dealt 0 damage to your empty Arena! Roll your new dice.',
            es: 'Paso 3/6 (¡Turno All-In!): El Shogun no pudo hacerte nada con la Arena vacía. ¡Tira tus nuevos dados!',
            it: 'Passo 3/6 (Turno All-In!): Tira i tuoi nuovi dadi!'
          }),
          spotlight: { kind: 'ROLL_DICE' }
        };
      } else if (view.dice.blueValue < 3 && willId) {
        step = {
          stepIndex: 4,
          totalSteps: 6,
          instruction: tr(locale, {
            en: `Step 4/6: Play your saved ${willName} in the Power Area and choose "Blue Die +3" (Blue 2 → 5)!`,
            es: `Paso 4/6: ¡Juega la ${willName} que guardaste y elige «Dado Azul +3» (Azul 2 → 5) para escalar de golpe!`,
            it: `Passo 4/6: Gioca ${willName} e scegli «Dado Blu +3» (Blu 2 → 5)!`
          }),
          spotlight: { kind: 'HAND_CARD', cardInstanceId: willId, targetPowerSlotIndex: 0 }
        };
      } else if (view.phase === 'DICE') {
        step = {
          stepIndex: 4,
          totalSteps: 6,
          instruction: tr(locale, {
            en: 'Step 4/6: Hold "Advance Phase" to enter Invocation Phase with 5 Blue Invocations!',
            es: 'Paso 4/6: Mantén «Avanzar Fase» para entrar a Invocación con 5 Invocaciones disponibles.',
            it: 'Passo 4/6: Tieni premuto «Avanza Fase» per entrare in Evocazione.'
          }),
          spotlight: { kind: 'ADVANCE_PHASE' }
        };
      } else if (!arenaLv3Id) {
        const colIdx = Math.max(0, view.self.columns.findIndex((c) => c.cards.length > 0)) as ColumnIndex;
        const height = view.self.columns[colIdx]?.cards.length ?? 0;
        const nextCardId = height === 0 ? lv1Id : height === 1 ? lv2Id : lv3Id;
        const nextName = height === 0 ? lv1Name : height === 1 ? lv2Name : lv3Name;
        step = {
          stepIndex: 5,
          totalSteps: 6,
          instruction: tr(locale, {
            en: `Step 5/6: Climb All-In! Invoke ${nextName} onto Column ${colIdx + 1} (${lv1Name} → ${lv2Name} → ${lv3Name}).`,
            es: `Paso 5/6: ¡Sube All-In! Invoca a ${nextName} en la Columna ${colIdx + 1} (${lv1Name} → ${lv2Name} → ${lv3Name}).`,
            it: `Passo 5/6: Sali All-In! Evoca ${nextName} nella Colonna ${colIdx + 1}.`
          }),
          spotlight: nextCardId
            ? { kind: 'HAND_CARD', cardInstanceId: nextCardId, targetColumnIndex: colIdx }
            : { kind: 'HERO_MAP' }
        };
      } else if (getEffectiveForceInView(view, arenaLv3Id) < 31 && spearId) {
        step = {
          stepIndex: 5,
          totalSteps: 6,
          instruction: tr(locale, {
            en: `Step 5/6: Equip ${spearName} (+7F) onto ${lv3Name} so her Force rises from 24F to 31F!`,
            es: `Paso 5/6: Equipa ${spearName} (+7F) sobre ${lv3Name} para subir su Fuerza de 24F a 31F (superando los 28F del Shogun).`,
            it: `Passo 5/6: Equipaggia ${spearName} (+7F) su ${lv3Name} (24F → 31F)!`
          }),
          spotlight: { kind: 'HAND_CARD', cardInstanceId: spearId, targetPowerSlotIndex: 0 }
        };
      } else if (view.phase !== 'BATTLE') {
        step = {
          stepIndex: 6,
          totalSteps: 6,
          instruction: tr(locale, {
            en: 'Step 6/6: Hold "Advance Phase" to enter Battle Phase with your 31F Alpha!',
            es: 'Paso 6/6: Mantén «Avanzar Fase» para entrar en Fase de Batalla con tu Alfa de 31F.',
            it: 'Passo 6/6: Avanza alla Fase Battaglia con la tua Alfa da 31F!'
          }),
          spotlight: { kind: 'ADVANCE_PHASE' }
        };
      } else {
        step = {
          stepIndex: 6,
          totalSteps: 6,
          instruction: tr(locale, {
            en: `Step 6/6: Tap ${lv3Name} (31F) and defeat ${shogunName} (28F)! (If you spent resources early, click ↺ Retry Lesson.)`,
            es: `Paso 6/6: ¡Toca a ${lv3Name} (31F) y derrota a ${shogunName} (28F)! (Si gastaste recursos antes, pulsa ↺ Reiniciar.)`,
            it: `Passo 6/6: Tocca ${lv3Name} (31F) e sconfiggi ${shogunName} (28F)!`
          }),
          spotlight: { kind: 'ARENA_CARD', cardInstanceId: arenaLv3Id }
        };
      }
      return wrapCommonSelectionAndPriority(view, legalMoves, selection, locale, step);
    },
    checkCompleted: (view) =>
      view.opponent.ark.some((id) => view.visibleCards[id]?.definitionCode === 'TAKENE0009')
  }
];

export const CORE_TUTORIAL_SCENARIOS: readonly TutorialScenario[] = TUTORIAL_SCENARIOS.filter(
  (scenario) => scenario.tier === 'CORE'
);

export const ADVANCED_TUTORIAL_SCENARIOS: readonly TutorialScenario[] = TUTORIAL_SCENARIOS.filter(
  (scenario) => scenario.tier === 'ADVANCED'
);

export const ALL_TUTORIAL_SCENARIO_IDS: readonly TutorialScenarioId[] = TUTORIAL_SCENARIOS.map(
  (scenario) => scenario.id
);

const SCENARIO_BY_ID = new Map<string, TutorialScenario>(
  TUTORIAL_SCENARIOS.map((scenario) => [scenario.id, scenario])
);

export function getTutorialScenarioById(id: string): TutorialScenario | null {
  return SCENARIO_BY_ID.get(id) ?? null;
}

export function getNextTutorialScenarioId(currentId: TutorialScenarioId): TutorialScenarioId | null {
  const idx = TUTORIAL_SCENARIOS.findIndex((s) => s.id === currentId);
  if (idx < 0 || idx + 1 >= TUTORIAL_SCENARIOS.length) return null;
  return TUTORIAL_SCENARIOS[idx + 1]!.id;
}

export function areCoreTutorialsCompleted(completedIds: ReadonlySet<string>): boolean {
  return CORE_TUTORIAL_SCENARIOS.every((scenario) => completedIds.has(scenario.id));
}

export function chooseTutorialCoachMove(
  scenarioId: TutorialScenarioId,
  state: MatchState,
  aiView: PlayerView
): Move {
  const scenario = getTutorialScenarioById(scenarioId);
  if (scenario?.chooseCoachMove) {
    return scenario.chooseCoachMove(state, aiView);
  }
  return defaultPassiveCoachMove(state, aiView);
}

export function getTutorialAssistStep(
  scenarioId: TutorialScenarioId,
  view: PlayerView,
  legalMoves: readonly LegalMoveDescriptor[],
  selection: InteractionSelectionState,
  locale: LocaleCode
): TutorialAssistStep | null {
  const scenario = getTutorialScenarioById(scenarioId);
  if (!scenario) return null;
  return scenario.getAssistStep(view, legalMoves, selection, locale);
}
