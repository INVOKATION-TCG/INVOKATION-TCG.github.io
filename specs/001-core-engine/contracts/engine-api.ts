/**
 * Public TypeScript contracts for @invokation/engine (`001-core-engine`).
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
export type HeroType = 'MAG' | 'WAR' | 'GRD' | 'HRA' | 'BST' | 'FRY';
export type Civilization = 'CELT' | 'ROM' | 'AMZ' | 'NEO' | 'ATL' | 'INC' | 'MOD' | 'ARC';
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
  cannotFallInBattleRemaining: number;
  skillUsedThisTurn: boolean;
  skillsNegatedUntilTurnEnd: boolean;
  forceModifiers: ForceModifier[];
  attachedPowerUpIds: string[];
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
}

export interface PowerAreaSlot {
  stack: string[];
}

export interface EffectTargets {
  columnIndex?: ColumnIndex;
  powerSlotIndex?: PowerSlotIndex;
  targetCardInstanceId?: string;
  targetPlayerId?: PlayerId;
  dieTarget?: 'RED' | 'BLUE';
  dieDelta?: number;
  discardInstanceIds?: string[];
  selectedInstanceIds?: string[];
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

export interface MatchState {
  seed: number;
  rngState: number;
  turnNumber: number;
  turnPlayer: PlayerId;
  phase: TurnPhase;
  bluffMode: Record<PlayerId, boolean>;
  players: Record<PlayerId, PlayerState>;
  cards: Record<string, CardInstance>;
  powerArea: [PowerAreaSlot, PowerAreaSlot];
  dice: DiceState;
  sequence: SequenceState;
  priority: PriorityWindow;
  winner: PlayerId | 'DRAW' | null;
  winReason: string | null;
  log: MatchEvent[];
}

/**
 * Sanitized state visible to a single player.
 * Opponent hand cards and deck order are masked.
 */
export interface PlayerView {
  viewerId: PlayerId;
  turnNumber: number;
  turnPlayer: PlayerId;
  phase: TurnPhase;
  self: PlayerState;
  opponent: Omit<PlayerState, 'deck' | 'hand'> & {
    deckCount: number;
    handCount: number;
  };
  visibleCards: Record<string, CardInstance>;
  powerArea: [PowerAreaSlot, PowerAreaSlot];
  dice: DiceState;
  sequence: SequenceState;
  priority: PriorityWindow;
  winner: PlayerId | 'DRAW' | null;
  winReason: string | null;
  recentLog: MatchEvent[];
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
  | { type: 'DISCARD_CARDS'; cardInstanceIds: string[] }
  | { type: 'SET_BLUFF_MODE'; enabled: boolean }
  | { type: 'ADVANCE_PHASE' }
  | { type: 'PASS_PRIORITY' };

export interface LegalMoveDescriptor {
  move: Move;
  label: string;
}

export interface MatchConfig {
  seed: number;
  p1Deck: DeckRecipe;
  p2Deck: DeckRecipe;
  startingPlayer?: PlayerId;
  bluffMode?: Partial<Record<PlayerId, boolean>>;
}

export interface InvokationEngine {
  createMatch(config: MatchConfig): MatchState;
  applyMove(state: MatchState, playerId: PlayerId, move: Move): MatchState;
  getLegalMoves(state: MatchState, playerId: PlayerId): LegalMoveDescriptor[];
  getPlayerView(state: MatchState, playerId: PlayerId): PlayerView;
  getEffectiveForce(state: MatchState, cardInstanceId: string): number;
  chooseAIMove(view: PlayerView, seed?: number): Move;
}
