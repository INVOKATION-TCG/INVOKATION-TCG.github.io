import { getCardDefinition, type PlayerView } from '@invokation/engine';
import type { LocaleCode } from '../i18n/index.js';

export type TutorialScenarioId =
  | 'tut_1_columns'
  | 'tut_2_dice_aligners'
  | 'tut_3_power_lifo'
  | 'tut_4_hero_map';

export interface TutorialScenario {
  id: TutorialScenarioId;
  stepNumber: 1 | 2 | 3 | 4;
  dialogueSceneId: string;
  seed: number;
  playerDeckId: string;
  aiDeckId: string;
  title: Record<LocaleCode, string>;
  summary: Record<LocaleCode, string>;
  objective: Record<LocaleCode, string>;
  hint: Record<LocaleCode, string>;
  checkCompleted: (view: PlayerView) => boolean;
}

export const TUTORIAL_SCENARIOS: readonly TutorialScenario[] = [
  {
    id: 'tut_1_columns',
    stepNumber: 1,
    dialogueSceneId: 'station0_tut1',
    seed: 101,
    playerDeckId: 'gladiators-heart',
    aiDeckId: 'mages-wisdom',
    title: {
      en: 'Columns Lv1 → Lv8 & Victory',
      es: 'Columnas Lv1 → Lv8 y Victoria',
      it: 'Colonne Lv1 → Lv8 e Vittoria'
    },
    summary: {
      en: 'Roll dice and stack consecutive Hero levels in an Invocation Column to progress toward Lv8.',
      es: 'Tira los dados y apila Héroes en niveles consecutivos dentro de una Columna rumbo al Nivel 8.',
      it: 'Tira i dadi e impila Eroi di livello consecutivo in una Colonna fino al Livello 8.'
    },
    objective: {
      en: 'Objective: Build an Invocation Column with at least 2 stacked Heroes (Lv1 → Lv2+).',
      es: 'Objetivo: Construye una Columna de Invocación con al menos 2 Héroes apilados (Lv1 → Lv2+).',
      it: 'Obiettivo: Costruisci una Colonna di Evocazione con almeno 2 Eroi impilati (Lv1 → Lv2+).'
    },
    hint: {
      en: 'Roll in Dice Phase, advance to Invocation Phase, invoke a Lv1 Hero into an empty column, then invoke a Lv2 Hero on top of it.',
      es: 'Tira en Fase de Dados, avanza a Invocación, invoca un Héroe Lv1 en una columna vacía y luego un Lv2 encima.',
      it: 'Tira in Fase Dadi, passa a Evocazione, evoca un Eroe Lv1 in una colonna vuota e poi un Lv2 sopra.'
    },
    checkCompleted: (view) => view.self.columns.some((col) => col.cards.length >= 2)
  },
  {
    id: 'tut_2_dice_aligners',
    stepNumber: 2,
    dialogueSceneId: 'station0_tut2',
    seed: 205,
    playerDeckId: 'mages-wisdom',
    aiDeckId: 'gladiators-heart',
    title: {
      en: 'Blue & Red Dice and Aligners',
      es: 'Dados Azul y Rojo y Alineadores',
      it: 'Dado Blu, Dado Rosso e Allineatori'
    },
    summary: {
      en: 'Understand Blue Die expansion vs. Red Die limit and bend fortune with an Aligner card.',
      es: 'Domina la expansión del Dado Azul, el límite del Dado Rojo y corrige el azar con un Alineador.',
      it: 'Padroneggia espansione del Dado Blu, limite del Dado Rosso e controlla il tiro con un Allineatore.'
    },
    objective: {
      en: 'Objective: Roll the dice and activate an Aligner during Dice Phase.',
      es: 'Objetivo: Tira los dados y activa un Alineador durante la Fase de Dados.',
      it: 'Obiettivo: Tira i dadi e attiva un Allineatore durante la Fase Dadi.'
    },
    hint: {
      en: 'In Dice Phase, tap an Aligner card in your hand (or Pre-Roll / Post-Roll window) to shift the Blue or Red die.',
      es: 'En Fase de Dados, usa un Alineador de tu mano (antes o después de tirar) para ajustar el Dado Azul o Rojo.',
      it: 'Nella Fase Dadi, gioca una carta Allineatore dalla mano per modificare il Dado Blu o Rosso.'
    },
    checkCompleted: (view) =>
      view.self.ark.some((id) => {
        const card = view.visibleCards[id];
        return card ? getCardDefinition(card.definitionCode).category === 'ALIGNER' : false;
      }) ||
      view.sequence.entries.some((entry) => {
        if (entry.activatingPlayerId !== 'p1') return false;
        if (entry.kind === 'ALIGNER') return true;
        const card = view.visibleCards[entry.sourceInstanceId];
        return card ? getCardDefinition(card.definitionCode).category === 'ALIGNER' : false;
      })
  },
  {
    id: 'tut_3_power_lifo',
    stepNumber: 3,
    dialogueSceneId: 'station0_tut3',
    seed: 311,
    playerDeckId: 'gladiators-heart',
    aiDeckId: 'mages-wisdom',
    title: {
      en: 'Power-ups & LIFO Sequences',
      es: 'Potenciadores y Secuencias LIFO',
      it: 'Potenziamenti e Sequenze LIFO'
    },
    summary: {
      en: 'Deploy Power-ups into the two Power Area slots and see how LIFO Sequences resolve in reverse order.',
      es: 'Coloca Potenciadores en las ranuras del Área de Poder y aprende cómo resuelven las Secuencias en orden inverso.',
      it: 'Usa Potenziamenti nell’Area Potere e scopri come le Sequenze LIFO risolvono in ordine inverso.'
    },
    objective: {
      en: 'Objective: Activate a Power-up card in the Power Area.',
      es: 'Objetivo: Activa un Potenciador en el Área de Poder.',
      it: 'Obiettivo: Attiva una carta Potenziamento nell’Area Potere.'
    },
    hint: {
      en: 'Select a Power-up card from your hand during Invocation or a Priority window and place it in Slot 1 or Slot 2.',
      es: 'Elige un Potenciador de tu mano durante Invocación o una ventana de Prioridad y colócalo en la Ranura 1 o 2.',
      it: 'Seleziona un Potenziamento dalla mano durante Evocazione o una finestra di Priorità e posizionalo nello Slot 1 o 2.'
    },
    checkCompleted: (view) =>
      view.powerArea.some((slot) =>
        slot.stack.some((id) => view.visibleCards[id]?.commanderId === 'p1')
      ) ||
      view.self.ark.some((id) => {
        const card = view.visibleCards[id];
        return card ? getCardDefinition(card.definitionCode).category === 'POWER_UP' : false;
      }) ||
      view.sequence.entries.some((entry) => entry.activatingPlayerId === 'p1' && entry.kind === 'POWER_UP')
  },
  {
    id: 'tut_4_hero_map',
    stepNumber: 4,
    dialogueSceneId: 'station0_tut4',
    seed: 415,
    playerDeckId: 'gladiators-heart',
    aiDeckId: 'mages-wisdom',
    title: {
      en: "The 4 Paths of the Hero's Map",
      es: 'Los 4 Caminos del Mapa del Héroe',
      it: "I 4 Sentieri della Mappa dell'Eroe"
    },
    summary: {
      en: 'Unlock tactical deck searches and recovery using Warrior, Merchant, Herald, and Mage once per duel.',
      es: 'Usa los Caminos de Guerrero, Mercader, Heraldo y Mago una vez por duelo para buscar o recuperar cartas.',
      it: 'Usa i Sentieri di Guerriero, Mercante, Araldo e Mago una volta per duello per cercare o recuperare carte.'
    },
    objective: {
      en: "Objective: Open your Hero's Map and activate any one of its 4 Paths.",
      es: 'Objetivo: Abre tu Mapa del Héroe y activa cualquiera de sus 4 Caminos.',
      it: "Obiettivo: Apri la tua Mappa dell'Eroe e attiva uno qualsiasi dei 4 Sentieri."
    },
    hint: {
      en: 'Roll dice, advance to Invocation Phase, tap Your Map on the board, and choose Warrior, Merchant, or Herald.',
      es: 'Tira los dados, pasa a Invocación, toca Tu Mapa en el tablero y activa Guerrero, Mercader o Heraldo.',
      it: 'Tira i dadi, passa a Evocazione, tocca La tua Mappa sul campo e attiva Guerriero, Mercante o Araldo.'
    },
    checkCompleted: (view) => Object.values(view.self.mapUsedPaths).some(Boolean)
  }
];

export const ALL_TUTORIAL_SCENARIO_IDS: readonly TutorialScenarioId[] = TUTORIAL_SCENARIOS.map(
  (scenario) => scenario.id
);

const TUTORIAL_SCENARIO_BY_ID = new Map<string, TutorialScenario>(
  TUTORIAL_SCENARIOS.map((scenario) => [scenario.id, scenario])
);

export function getTutorialScenarioById(id: string): TutorialScenario | null {
  return TUTORIAL_SCENARIO_BY_ID.get(id) ?? null;
}

export function getNextTutorialScenarioId(currentId: TutorialScenarioId): TutorialScenarioId | null {
  const idx = TUTORIAL_SCENARIOS.findIndex((s) => s.id === currentId);
  if (idx < 0 || idx + 1 >= TUTORIAL_SCENARIOS.length) return null;
  return TUTORIAL_SCENARIOS[idx + 1]!.id;
}
