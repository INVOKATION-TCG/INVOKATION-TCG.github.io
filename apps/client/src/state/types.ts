import type {
  AiDifficultyProfile,
  CardInstance,
  ColumnIndex,
  LegalMoveDescriptor,
  MapPathId,
  Move,
  PlayerId,
  PlayerView,
  PowerSlotIndex
} from '@invokation/engine';
import type { MirrorChallengeId } from '../config/mirror-challenges.js';
import type { DialogueScene } from '../config/story-dialogues.js';
import type { TutorialScenarioId } from '../config/tutorial-scenarios.js';
import type { LocaleCode } from '../i18n/index.js';
import type { AiPacingSpeed, AppPlayMode } from './user-preferences.js';

export interface ActiveDialogueState {
  scene: DialogueScene;
  lineIndex: number;
}

export type AiActionCalloutKind =
  | 'INVOKE'
  | 'POWER'
  | 'ATTACK'
  | 'DICE'
  | 'SKILL'
  | 'MAP'
  | 'OTHER';

export interface AiActionCallout {
  seq: number;
  kind: AiActionCalloutKind;
  text: string;
}

export type InteractionSelectionState =
  | { kind: 'IDLE' }
  | {
      kind: 'CHOOSE_CARD_ACTION';
      cardInstanceId: string;
      options: LegalMoveDescriptor[];
      actionKinds?: Array<{ kind: 'INVOKE' | 'REPAIR' | 'ATTACK' | 'OTHER'; label: string }>;
    }
  | { kind: 'SELECT_COLUMN'; cardInstanceId: string; validColumns: ColumnIndex[]; mode: 'INVOKE' | 'REPAIR' }
  | {
      kind: 'SELECT_POWER_SLOT';
      cardInstanceId: string;
      validSlots: PowerSlotIndex[];
      options: LegalMoveDescriptor[];
      stepBackState?: InteractionSelectionState;
    }
  | { kind: 'SELECT_ATTACK_TARGET'; attackerInstanceId: string; validTargetIds: string[] }
  | {
      kind: 'SELECT_CARD_POOL';
      title: string;
      subtitle: string;
      sourceZone: 'DECK' | 'ARK' | 'HAND' | 'ARENA';
      cardInstanceIds: string[];
      optionsByCardId: Record<string, LegalMoveDescriptor[]>;
      previewCardId?: string;
      promptDeclineAllowed?: boolean;
      stepBackState?: InteractionSelectionState;
    }
  | {
      kind: 'SELECT_MULTI_CARDS';
      cardInstanceId: string;
      title: string;
      subtitle: string;
      candidateIds: string[];
      selectedIds: string[];
      minCount: number;
      maxCount: number;
      moveKind?: 'POWER_UP' | 'HERO_SKILL';
      confirmLabel?: string;
      stepBackState?: InteractionSelectionState;
    }
  | {
      kind: 'SELECT_EFFECT_TARGET';
      cardInstanceId: string;
      title?: string;
      subtitle?: string;
      options: LegalMoveDescriptor[];
      promptDeclineAllowed?: boolean;
      stepBackState?: InteractionSelectionState;
    }
  | { kind: 'DISCARD_TO_LIMIT'; requiredCount: number; selectedIds: string[] }
  | { kind: 'INSPECT_ZONE'; title: string; cardInstanceIds: string[] }
  | { kind: 'DEV_AI_HAND' };

export interface UiLogEntry {
  seq: number;
  turn: number;
  text: string;
  actor: 'p1' | 'p2' | 'SYSTEM';
}

export interface ScreenAnchor {
  x: number;
  y: number;
  width?: number;
  height?: number;
}

export interface PendingExplosionEvent {
  seq: number;
  targets: Array<{
    playerId: PlayerId;
    columnIndex: ColumnIndex;
    cardInstanceId: string;
  }>;
}

export interface ClientSnapshot {
  screen: 'MENU' | 'MATCH';
  matchSessionId: number;
  openingIntroActive: boolean;
  humanView: PlayerView | null;
  hasActiveMatch: boolean;
  humanLegalMoves: LegalMoveDescriptor[];
  inspectedCardId: string | null;
  revealedOpponentCard: CardInstance | null;
  inspectedMap: boolean;
  inspectedMapOwner: PlayerId;
  inspectedAnchor: ScreenAnchor | null;
  hoveredCardId: string | null;
  hoveredAnchor: ScreenAnchor | null;
  hasUsedDragPlay: boolean;
  selection: InteractionSelectionState;
  aiThinking: boolean;
  aiPacing: AiPacingSpeed;
  aiDifficulty: AiDifficultyProfile;
  playMode: AppPlayMode | null;
  locale: LocaleCode;
  aiCallout: AiActionCallout | null;
  bluffEnabled: boolean;
  accessibilityEnabled: boolean;
  animationsEnabled: boolean;
  selectedPlayerDeckId: string;
  selectedAiDeckId: string;
  selectedPlayerAvatarId: string;
  activeDialogue: ActiveDialogueState | null;
  skipSeenDialogues: boolean;
  activeTutorialId: TutorialScenarioId | null;
  activeTutorialCompleted: boolean;
  tutorialHintOpen: boolean;
  activeCampaignEncounterId: string | null;
  lastCampaignRewardLabel: string | null;
  activeMirrorChallengeId: MirrorChallengeId | null;
  activeMirrorChallengeSolved: boolean;
  activeRoguelikeNodeId: string | null;
  lastMatchRewards: { xpGained: number; aureasGained: number } | null;
  log: UiLogEntry[];
  errorMessage: string | null;
  pendingExplosion: PendingExplosionEvent | null;
  devRevealAiHand: boolean;
  devAiHandIds: string[];
  devAiCards: Record<string, CardInstance>;
}

export interface MatchReplayMove {
  playerId: PlayerId;
  move: Move;
}

export interface MatchReplayPayload {
  format: 'invokation-replay-v1';
  appVersion: string;
  exportedAt: string;
  seed: number;
  p1DeckId: string;
  p2DeckId: string;
  deferOpeningChoice: boolean;
  bluffMode: { p1: boolean; p2: boolean };
  moves: MatchReplayMove[];
}

export interface MatchController {
  getSnapshot(): ClientSnapshot;
  subscribe(listener: (snapshot: ClientSnapshot) => void): () => void;
  setDeckSelection(playerDeckId: string, aiDeckId: string): void;
  setPlayerAvatar(avatarId: string): void;
  setSkipSeenDialogues(enabled: boolean): void;
  triggerDialogue(sceneId: string, options?: { force?: boolean }): boolean;
  advanceDialogue(): void;
  skipDialogue(): void;
  startTutorialScenario(scenarioId: TutorialScenarioId, options?: { skipDialogue?: boolean }): void;
  toggleTutorialHint(): void;
  startCampaignEncounter(encounterId: string, seed?: number): void;
  startMirrorChallenge(challengeId: MirrorChallengeId): void;
  startRoguelikeNode(nodeId: string, seed?: number): void;
  startMatch(seed?: number): void;
  chooseFirstPlayer(firstPlayer: PlayerId): void;
  resumeMatch(): void;
  surrender(): void;
  returnToMenu(): void;
  toggleBluffMode(): void;
  toggleAccessibilityMode(): void;
  toggleAnimations(): void;
  setAiPacing(pacing: AiPacingSpeed): void;
  setAiDifficulty(profile: AiDifficultyProfile): void;
  setPlayMode(mode: AppPlayMode): void;
  resetPlayerProgress(): void;
  setLocale(locale: LocaleCode): void;
  inspectCard(cardInstanceId: string | null, anchor?: ScreenAnchor | null): void;
  hoverCard(cardInstanceId: string | null, anchor?: ScreenAnchor | null): void;
  inspectMap(anchor?: ScreenAnchor | null, owner?: PlayerId): void;
  openZoneInspector(title: string, cardInstanceIds: string[]): void;
  previewPoolCard(cardInstanceId: string | null): void;
  confirmPoolCardPreview(): void;
  pickCardFromPool(cardInstanceId: string): void;
  chooseEffectOption(option: LegalMoveDescriptor): void;
  selectCardActionKind(cardInstanceId: string, kind: 'INVOKE' | 'REPAIR' | 'ATTACK' | 'OTHER'): void;
  stepBackSelection(): void;
  cancelSelection(): void;
  clearError(): void;
  selectHandOrArenaCard(cardInstanceId: string, anchor?: ScreenAnchor | null, isMouse?: boolean): void;
  playCardByDrag(
    cardInstanceId: string,
    dropColumnIndex?: ColumnIndex | null,
    dropPowerSlotIndex?: PowerSlotIndex | null
  ): void;
  selectColumn(columnIndex: ColumnIndex): void;
  selectPowerSlot(slotIndex: PowerSlotIndex): void;
  selectMapPath(pathId: MapPathId): void;
  toggleDiscardCard(cardInstanceId: string): void;
  confirmDiscard(): void;
  toggleMultiCard(cardInstanceId: string): void;
  confirmMultiCards(): void;
  dispatchExplicitMove(move: Move): void;
  rollDice(): void;
  advancePhase(): void;
  passPriority(): void;
  toggleDevRevealAiHand(): void;
  openDevAiHandModal(): void;
  exportMatchReplay(): string | null;
  importMatchReplay(rawJson: string): { ok: boolean; error?: string };
  dispose(): void;
}
