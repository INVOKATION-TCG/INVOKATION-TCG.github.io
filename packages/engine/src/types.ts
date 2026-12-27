/**
 * Public TypeScript contracts and domain models for @invokation/engine.
 * Zero DOM, browser, or rendering dependencies.
 */

export type PlayerId = 'p1' | 'p2';

export type TurnPhase =
  | 'TURN_0'
  | 'DICE'
  | 'INVOCATION'
  | 'BATTLE'
  | 'RESPITE'
  | 'END_OF_TURN';

export type CardCategory = 'HERO' | 'POWER_UP' | 'ALIGNER' | 'MAP';
export const ALL_HERO_TYPES = ['MAG', 'WAR', 'GRD', 'HRA', 'BST', 'FRY'] as const;
export type HeroType = (typeof ALL_HERO_TYPES)[number];

export const ALL_CIVILIZATIONS = ['CELT', 'ROM', 'AMZ', 'NEO', 'ATL', 'INC', 'MOD', 'ARC', 'ANI'] as const;
export type Civilization = (typeof ALL_CIVILIZATIONS)[number];
export type SkillZone = 'HAND' | 'ARENA' | 'ARK';
export type MapPathId = 'WARRIOR' | 'MERCHANT' | 'HERALD' | 'MAGE';
export type ColumnIndex = 0 | 1 | 2;
export type PowerSlotIndex = 0 | 1;

export interface CardDefinition {
  code: string;
  name: string;
  category: CardCategory;
  text: string;
  artworkFile: string;
  level: number | null;
  force: number | null;
  heroType: HeroType | null;
  civilization: Civilization | null;
  hasSkill: boolean;
  skillZone: SkillZone | null;
  isPermanent: boolean;
  alphaImplemented: boolean;
}

export interface DeckRecipe {
  id: string;
  name: string;
  cards: ReadonlyArray<{ code: string; quantity: number }>;
}

export interface ForceModifier {
  id: string;
  sourceInstanceId: string;
  kind: 'ADD' | 'MULTIPLY' | 'SET';
  value: number;
  duration: 'UNTIL_END_OF_TURN' | 'WHILE_ALPHA' | 'PERMANENT_IN_ARENA';
}

export interface CardInstance {
  instanceId: string;
  definitionCode: string;
  ownerId: PlayerId;
  commanderId: PlayerId;
  attackedCountThisTurn: number;
  wasAlphaAtBattleStart: boolean;
  cannotAttackThisTurn: boolean;
  cannotAttackNextTurn?: boolean;
  cannotBeAttackedThisTurn?: boolean;
  mustAttackThisTurn?: boolean;
  cannotFallInBattleRemaining: number;
  skillUsedThisTurn: boolean;
  skillsNegatedUntilTurnEnd: boolean;
  forceModifiers: ForceModifier[];
  attachedPowerUpIds: string[];
  targetCardInstanceId?: string;
  counters?: number;
  declaredCardCode?: string;
  returnToOwnerColumnAtEndOfTurn?: { ownerId: PlayerId; columnIndex: ColumnIndex };
}

export interface InvocationColumn {
  cards: string[];
  lockedForInvocationsThisTurn: boolean;
}

export interface DiceState {
  rolledThisTurn: boolean;
  redValue: number;
  blueValue: number;
  redRemovedFromArea: boolean;
  blueRemovedFromArea: boolean;
  redLimitCleared: boolean;
  invocationsUsed: number;
  preRollAlignerPending: boolean;
  rerollPending?: boolean;
  pendingRerollGrants?: { playerId: PlayerId; remaining: number } | null;
}

export interface PowerAreaSlot {
  stack: string[];
}

export interface EffectTargets {
  columnIndex?: ColumnIndex;
  selectedColumnIndices?: [ColumnIndex, ColumnIndex];
  powerSlotIndex?: PowerSlotIndex;
  targetCardInstanceId?: string;
  secondaryTargetCardInstanceId?: string;
  targetPlayerId?: PlayerId;
  dieTarget?: 'RED' | 'BLUE';
  dieDelta?: number;
  setValue?: number;
  discardInstanceIds?: string[];
  selectedInstanceIds?: string[];
  declaredCardCode?: string;
}

export interface PendingTriggerPrompt {
  id: string;
  playerId: PlayerId;
  kind:
    | 'DISCARD_FROM_HAND'
    | 'ADD_FROM_DECK'
    | 'INVOKE_FROM_DECK'
    | 'OPTIONAL_DRAW'
    | 'ADD_FROM_ARK'
    | 'SHUFFLE_FROM_ARK'
    | 'REORDER_TOP_DECK'
    | 'OPTIONAL_REROLL';
  sourceCode: string;
  sourceInstanceId?: string;
  optional: boolean;
  remainingCount: number;
  filterHeroOnly?: boolean;
  filterGladiatorNonAdarma?: boolean;
  filterAmazonicaHero?: boolean;
  filterHeroTypes?: HeroType[];
  maxLevelExclusive?: number;
  subjectToDice?: boolean;
  drawCountOnAccept?: number;
  drawAfterCount?: number;
  topDeckIds?: string[];
  topDeckCount?: number;
  triggerMerchantDrawOnDiscard?: boolean;
  shuffleDeckOnFinish?: boolean;
  promptLabel: string;
}

export interface SequenceEntry {
  id: string;
  sourceInstanceId: string;
  activatingPlayerId: PlayerId;
  kind: 'HERO_SKILL' | 'POWER_UP' | 'ALIGNER' | 'MAP_PATH';
  mapPathId?: MapPathId;
  targets: EffectTargets;
  negated: boolean;
}

export interface SequenceState {
  active: boolean;
  unrespondable: boolean;
  entries: SequenceEntry[];
  passedBy: PlayerId[];
}

export type PriorityWindowKind =
  | 'PRE_ROLL'
  | 'PHASE_TRANSITION'
  | 'POST_ACTION'
  | 'PRE_ATTACK'
  | 'POST_FALL'
  | 'TRIGGER_WINDOW'
  | 'DISCARD_TO_LIMIT'
  | 'NONE';

export interface PriorityWindow {
  kind: PriorityWindowKind;
  holder: PlayerId;
  pendingAttack: { attackerId: string; defenderId: string } | null;
  pendingFallIds: string[];
  pendingInvokedHeroId: string | null;
  nextPhase?: TurnPhase;
}

export interface PlayerState {
  id: PlayerId;
  deck: string[];
  hand: string[];
  ark: string[];
  columns: [InvocationColumn, InvocationColumn, InvocationColumn];
  mapUsedPaths: Record<MapPathId, boolean>;
  mapPathsUsedThisTurn: number;
  hasInvokedThisTurn: boolean;
  hasAttackedThisTurn: boolean;
  cannotInvokeRestOfTurn: boolean;
  cannotAttackRestOfTurn: boolean;
}

export interface MatchEvent {
  seq: number;
  turn: number;
  phase: TurnPhase;
  type: string;
  playerId?: PlayerId;
  payload?: Record<string, unknown>;
}

export interface OpeningRollResult {
  p1: [number, number];
  p2: [number, number];
  winner: PlayerId;
}

export interface MatchState {
  seed: number;
  rngState: number;
  turnNumber: number;
  turnPlayer: PlayerId;
  openingRoll?: OpeningRollResult | null;
  phase: TurnPhase;
  bluffMode: Record<PlayerId, boolean>;
  players: Record<PlayerId, PlayerState>;
  cards: Record<string, CardInstance>;
  powerArea: [PowerAreaSlot, PowerAreaSlot];
  dice: DiceState;
  scriptedDiceRolls?: Array<{ red: number; blue: number }>;
  sequence: SequenceState;
  priority: PriorityWindow;
  pendingPrompts: PendingTriggerPrompt[];
  returnPriorityAfterPrompts?: PriorityWindow | null;
  winner: PlayerId | 'DRAW' | null;
  winReason: string | null;
  log: MatchEvent[];
  nextIdSeq: number;
  fallenInBattleHistory: Array<{
    cardInstanceId: string;
    ownerId: PlayerId;
    commanderId: PlayerId;
    columnIndex: ColumnIndex;
    positionIndex: number;
    fallenTurn: number;
  }>;
  nextTurnFlags: {
    activeModifiersUntilEndOfTurn: string[];
    combatDrawOnFallByPlayer: Record<PlayerId, boolean>;
    drawPerOpponentInvokeByPlayer: Record<PlayerId, number>;
    onlyOneAttackerIfMultiAttackUsedByPlayer: Record<PlayerId, boolean>;
    adarmaSearchOnPowerUpByPlayer: Record<PlayerId, boolean>;
    magesWordUsedThisTurnByPlayer: Record<PlayerId, boolean>;
    opponentInvokedCountByPlayer: Record<PlayerId, number>;
    energyInMotionActiveByPlayer: Record<PlayerId, boolean>;
    amazonicaDefeatedHeroThisTurnByPlayer: Record<PlayerId, boolean>;
  };
}

export interface PlayerView {
  viewerId: PlayerId;
  turnNumber: number;
  turnPlayer: PlayerId;
  openingRoll?: OpeningRollResult | null;
  phase: TurnPhase;
  bluffMode: Record<PlayerId, boolean>;
  self: PlayerState;
  opponent: Omit<PlayerState, 'deck' | 'hand'> & {
    deckCount: number;
    handCount: number;
  };
  visibleCards: Record<string, CardInstance>;
  searchableDeckCards: Record<string, CardInstance>;
  powerArea: [PowerAreaSlot, PowerAreaSlot];
  dice: DiceState;
  scriptedDiceRolls?: Array<{ red: number; blue: number }>;
  sequence: SequenceState;
  priority: PriorityWindow;
  pendingPrompt?: PendingTriggerPrompt | null;
  winner: PlayerId | 'DRAW' | null;
  winReason: string | null;
  recentLog: MatchEvent[];
  fallenInBattleHistory?: MatchState['fallenInBattleHistory'];
  nextTurnFlags?: MatchState['nextTurnFlags'];
}

export type Move =
  | { type: 'ROLL_DICE' }
  | { type: 'INVOKE_HERO'; cardInstanceId: string; columnIndex: ColumnIndex }
  | { type: 'REPAIR_COLUMN'; cardInstanceId: string; columnIndex: ColumnIndex }
  | { type: 'DECLARE_ATTACK'; attackerInstanceId: string; targetInstanceId: string }
  | { type: 'ACTIVATE_HERO_SKILL'; cardInstanceId: string; targets?: EffectTargets }
  | {
      type: 'ACTIVATE_POWER_AREA_CARD';
      cardInstanceId: string;
      slotIndex: PowerSlotIndex;
      targets?: EffectTargets;
    }
  | { type: 'ACTIVATE_MAP_PATH'; pathId: MapPathId; targetInstanceId?: string }
  | { type: 'ACTIVATE_ARK_ALIGNER'; cardInstanceId: string; discardInstanceId: string }
  | { type: 'RESOLVE_PENDING_PROMPT'; cardInstanceId?: string; columnIndex?: ColumnIndex }
  | { type: 'DISCARD_CARDS'; cardInstanceIds: string[] }
  | { type: 'SET_BLUFF_MODE'; enabled: boolean }
  | { type: 'CHOOSE_FIRST_PLAYER'; firstPlayer: PlayerId }
  | { type: 'ADVANCE_PHASE' }
  | { type: 'PASS_PRIORITY' }
  | { type: 'SURRENDER' };

export type AiDifficultyProfile = 'STANDARD' | 'VETERAN' | 'CHAMPION';

export interface AiMoveOptions {
  profile?: AiDifficultyProfile;
}

export interface LegalMoveDescriptor {
  move: Move;
  label: string;
}

export interface MatchConfig {
  seed: number;
  p1Deck: DeckRecipe;
  p2Deck: DeckRecipe;
  startingPlayer?: PlayerId;
  deferOpeningChoice?: boolean;
  bluffMode?: Partial<Record<PlayerId, boolean>>;
}
