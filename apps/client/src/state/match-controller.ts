import {
  applyMove,
  chooseAIMove,
  createMatch,
  getAllDeckRecipes,
  getCardDefinition,
  getDeckRecipe,
  getLegalMoves,
  getPlayerView,
  type AiDifficultyProfile,
  type CardInstance,
  type ColumnIndex,
  type DeckRecipe,
  type LegalMoveDescriptor,
  type MapPathId,
  type MatchState,
  type Move,
  type PlayerId,
  type PlayerView,
  type PowerSlotIndex
} from '@invokation/engine';
import {
  getMusicContextForDeck,
  getMusicStageForLevel,
  soundManager
} from '../audio/sound-manager.js';
import { getCampaignEncounterById } from '../config/campaign-stations.js';
import { getMirrorChallengeById, type MirrorChallengeId } from '../config/mirror-challenges.js';
import { getRoguelikeNodeAiProfile } from '../config/roguelike-run.js';
import { getDialogueSceneById, getPreMatchDialogueForDeck } from '../config/story-dialogues.js';
import {
  chooseTutorialCoachMove,
  getTutorialScenarioById,
  type TutorialScenarioId
} from '../config/tutorial-scenarios.js';
import { APP_VERSION } from '../config/version.js';
import { getLocalizedCard, getMessages, setActiveLocale, type LocaleCode } from '../i18n/index.js';
import { clearCampaignProgress, recordCampaignVictory } from './campaign-progress.js';
import { clearSeenDialogues, hasSeenDialogue, markDialogueSeen } from './dialogue-progress.js';
import { CUSTOM_DECKS_STORAGE_KEY, getCustomDeckById, loadCustomDecks, toDeckRecipe } from './deck-builder.js';
import { clearMirrorChallenges, markMirrorChallengeSolved } from './mirror-progress.js';
import { awardMatchRewards, clearProgression, grantProgressionRewards } from './progression.js';
import {
  clearRoguelikeRun,
  getAvailableNextNodeIds,
  loadRoguelikeRun,
  recordRoguelikeDuelResult,
  resolveSanctuaryNode
} from './roguelike-progress.js';
import {
  clearTutorialProgress,
  loadCompletedTutorials,
  markTutorialCompleted
} from './tutorial-progress.js';
import {
  loadUserPreferences,
  saveUserPreferences,
  type AiPacingSpeed,
  type AppPlayMode
} from './user-preferences.js';
import type {
  ActiveDialogueState,
  AiActionCallout,
  ClientSnapshot,
  InteractionSelectionState,
  MatchController,
  MatchReplayMove,
  MatchReplayPayload,
  PendingExplosionEvent,
  ScreenAnchor,
  UiLogEntry
} from './types.js';

export type { ActiveDialogueState, AiActionCallout, AiPacingSpeed, ClientSnapshot, InteractionSelectionState, MatchController, PendingExplosionEvent, UiLogEntry };

const AI_STEP_DELAY_MS = 420;
const OPENING_INTRO_MS = 2750;
const AI_PACING_MULTIPLIERS: Record<AiPacingSpeed, number> = {
  FAST: 0.55,
  NORMAL: 1.0,
  SLOW: 1.6
};

export class ClientMatchController implements MatchController {
  private matchState: MatchState | null = null;
  private snapshot: ClientSnapshot;
  private listeners = new Set<(snapshot: ClientSnapshot) => void>();
  private aiTimer: ReturnType<typeof setTimeout> | null = null;
  private introTimer: ReturnType<typeof setTimeout> | null = null;
  private aiCalloutTimer: ReturnType<typeof setTimeout> | null = null;
  private logSeqCounter = 0;
  private aiCalloutSeq = 0;
  private explosionSeqCounter = 0;
  private readonly aiDelayMs: number;
  private readonly explicitAiDelayMs: number | undefined;
  private pendingNextAiDelayMs: number | null = null;
  private readonly validDeckIds: readonly string[];
  private pausedLog: UiLogEntry[] = [];
  private pendingDropPowerSlot: PowerSlotIndex | null = null;
  private matchSessionSeq = 0;
  private lastRevealedLogSeq = 0;
  private replayMeta: Omit<MatchReplayPayload, 'exportedAt' | 'moves'> | null = null;
  private replayMoves: MatchReplayMove[] = [];
  private pendingPostDialogueStart: (() => void) | null = null;

  constructor(options?: { aiDelayMs?: number }) {
    this.explicitAiDelayMs = options?.aiDelayMs;
    this.aiDelayMs = options?.aiDelayMs ?? AI_STEP_DELAY_MS;
    this.validDeckIds = getAllDeckRecipes().map((d) => d.id);
    const devParam =
      typeof window !== 'undefined' &&
      new URLSearchParams(window.location?.search ?? '').get('dev') === '1';
    const prefs = loadUserPreferences(this.getAllValidDeckIds());
    const resolvedPlayMode: AppPlayMode | null = devParam ? 'DEV' : prefs.playMode;
    const devRevealAiHand =
      resolvedPlayMode === 'DEV' ? devParam || prefs.devRevealAiHand : false;
    setActiveLocale(prefs.locale);
    this.snapshot = {
      screen: 'MENU',
      matchSessionId: 0,
      openingIntroActive: false,
      humanView: null,
      hasActiveMatch: false,
      humanLegalMoves: [],
      inspectedCardId: null,
      revealedOpponentCard: null,
      inspectedMap: false,
      inspectedMapOwner: 'p1',
      inspectedAnchor: null,
      hoveredCardId: null,
      hoveredAnchor: null,
      hasUsedDragPlay: false,
      selection: { kind: 'IDLE' },
      aiThinking: false,
      aiPacing: prefs.aiPacing,
      aiDifficulty: prefs.aiDifficulty,
      playMode: resolvedPlayMode,
      locale: prefs.locale,
      aiCallout: null,
      bluffEnabled: prefs.bluffEnabled,
      accessibilityEnabled: prefs.accessibilityEnabled,
      animationsEnabled: prefs.animationsEnabled,
      selectedPlayerDeckId: prefs.selectedPlayerDeckId,
      selectedAiDeckId: prefs.selectedAiDeckId,
      selectedPlayerAvatarId: prefs.selectedPlayerAvatarId,
      activeDialogue: null,
      skipSeenDialogues: prefs.skipSeenDialogues,
      activeTutorialId: null,
      activeTutorialCompleted: false,
      tutorialHintOpen: false,
      activeCampaignEncounterId: null,
      lastCampaignRewardLabel: null,
      activeMirrorChallengeId: null,
      activeMirrorChallengeSolved: false,
      activeRoguelikeNodeId: null,
      lastMatchRewards: null,
      log: [],
      errorMessage: null,
      pendingExplosion: null,
      devRevealAiHand,
      devAiHandIds: [],
      devAiCards: {}
    };
  }

  getSnapshot(): ClientSnapshot {
    return this.snapshot;
  }

  subscribe(listener: (snapshot: ClientSnapshot) => void): () => void {
    this.listeners.add(listener);
    listener(this.snapshot);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private emit(partial: Partial<ClientSnapshot>): void {
    this.snapshot = { ...this.snapshot, ...partial };
    for (const listener of this.listeners) {
      listener(this.snapshot);
    }
  }

  private getAllValidDeckIds(): string[] {
    const customIds = loadCustomDecks().map((deck) => deck.id);
    return customIds.length > 0 ? [...this.validDeckIds, ...customIds] : [...this.validDeckIds];
  }

  private resolveDeckRecipe(deckId: string): DeckRecipe {
    const custom = getCustomDeckById(deckId);
    if (custom) {
      return toDeckRecipe(custom);
    }
    return getDeckRecipe(deckId);
  }

  setDeckSelection(playerDeckId: string, aiDeckId: string): void {
    saveUserPreferences(
      { selectedPlayerDeckId: playerDeckId, selectedAiDeckId: aiDeckId },
      this.getAllValidDeckIds()
    );
    this.emit({ selectedPlayerDeckId: playerDeckId, selectedAiDeckId: aiDeckId });
  }

  setPlayerAvatar(avatarId: string): void {
    const prefs = saveUserPreferences({ selectedPlayerAvatarId: avatarId }, this.validDeckIds);
    this.emit({ selectedPlayerAvatarId: prefs.selectedPlayerAvatarId });
  }

  setSkipSeenDialogues(enabled: boolean): void {
    const prefs = saveUserPreferences({ skipSeenDialogues: enabled }, this.validDeckIds);
    this.emit({ skipSeenDialogues: prefs.skipSeenDialogues });
  }

  triggerDialogue(sceneId: string, options?: { force?: boolean }): boolean {
    const scene = getDialogueSceneById(sceneId);
    if (!scene || scene.lines.length === 0) {
      return false;
    }
    if (!options?.force && this.snapshot.skipSeenDialogues && hasSeenDialogue(scene.id)) {
      return false;
    }
    this.clearAiTimer();
    this.emit({ activeDialogue: { scene, lineIndex: 0 } });
    return true;
  }

  advanceDialogue(): void {
    const active = this.snapshot.activeDialogue;
    if (!active) return;
    const nextIndex = active.lineIndex + 1;
    if (nextIndex < active.scene.lines.length) {
      this.emit({ activeDialogue: { scene: active.scene, lineIndex: nextIndex } });
      return;
    }
    this.finishActiveDialogue(active.scene.id);
  }

  skipDialogue(): void {
    const active = this.snapshot.activeDialogue;
    if (!active) return;
    this.finishActiveDialogue(active.scene.id);
  }

  private finishActiveDialogue(sceneId: string): void {
    markDialogueSeen(sceneId);
    const pending = this.pendingPostDialogueStart;
    this.pendingPostDialogueStart = null;
    this.emit({ activeDialogue: null });
    if (pending) {
      pending();
    } else {
      this.scheduleAiIfNeeded();
    }
  }

  toggleTutorialHint(): void {
    this.emit({ tutorialHintOpen: !this.snapshot.tutorialHintOpen });
  }

  startTutorialScenario(scenarioId: TutorialScenarioId, options?: { skipDialogue?: boolean }): void {
    const scenario = getTutorialScenarioById(scenarioId);
    if (!scenario) return;
    this.clearAiTimer();
    this.clearIntroTimer();
    this.clearAiCalloutTimer();
    this.pendingPostDialogueStart = null;
    this.pendingNextAiDelayMs = null;
    this.logSeqCounter = 0;
    this.lastRevealedLogSeq = 0;
    this.pausedLog = [];
    this.pendingDropPowerSlot = null;

    this.replayMeta = null;
    this.replayMoves = [];

    const state = scenario.buildState();
    this.matchState = state;
    const nextSessionId = ++this.matchSessionSeq;

    this.emit({
      hasUsedDragPlay: false,
      revealedOpponentCard: null,
      matchSessionId: nextSessionId,
      openingIntroActive: false,
      hoveredCardId: null,
      hoveredAnchor: null,
      activeDialogue: null,
      aiCallout: null,
      activeTutorialId: scenario.id,
      activeTutorialCompleted: false,
      tutorialHintOpen: false,
      activeCampaignEncounterId: null,
      lastCampaignRewardLabel: null,
      activeMirrorChallengeId: null,
      activeMirrorChallengeSolved: false,
      activeRoguelikeNodeId: null,
      lastMatchRewards: null
    });

    this.syncFromMatchState(null, { kind: 'IDLE' }, [
      {
        seq: ++this.logSeqCounter,
        turn: state.turnNumber,
        text: `${getMessages(this.snapshot.locale).storyTabStation0} #${scenario.stepNumber}: ${scenario.title[this.snapshot.locale]}`,
        actor: 'SYSTEM'
      }
    ]);
    soundManager.startAmbientBgm('HUB');

    if (!options?.skipDialogue && this.triggerDialogue(scenario.dialogueSceneId)) {
      this.pendingPostDialogueStart = () => this.scheduleAiIfNeeded();
      return;
    }
    this.scheduleAiIfNeeded();
  }

  startMirrorChallenge(challengeId: MirrorChallengeId): void {
    const challenge = getMirrorChallengeById(challengeId);
    if (!challenge) return;
    this.clearAiTimer();
    this.clearIntroTimer();
    this.clearAiCalloutTimer();
    this.pendingPostDialogueStart = null;
    this.pendingNextAiDelayMs = null;
    this.logSeqCounter = 0;
    this.lastRevealedLogSeq = 0;
    this.pausedLog = [];
    this.pendingDropPowerSlot = null;

    const state = challenge.buildState();
    this.matchState = state;
    this.replayMeta = null;
    this.replayMoves = [];
    const nextSessionId = ++this.matchSessionSeq;

    this.emit({
      selectedAiDeckId: 'demian-crimson-pact',
      hasUsedDragPlay: false,
      revealedOpponentCard: null,
      matchSessionId: nextSessionId,
      openingIntroActive: false,
      hoveredCardId: null,
      hoveredAnchor: null,
      activeDialogue: null,
      aiCallout: null,
      activeTutorialId: null,
      activeTutorialCompleted: false,
      tutorialHintOpen: false,
      activeCampaignEncounterId: null,
      lastCampaignRewardLabel: null,
      activeMirrorChallengeId: challenge.id,
      activeMirrorChallengeSolved: false,
      activeRoguelikeNodeId: null,
      lastMatchRewards: null
    });

    this.syncFromMatchState(null, { kind: 'IDLE' }, [
      {
        seq: ++this.logSeqCounter,
        turn: state.turnNumber,
        text: `Mirror Challenge #${challenge.stepNumber}: ${challenge.title[this.snapshot.locale]}`,
        actor: 'SYSTEM'
      }
    ]);
    soundManager.startAmbientBgm('BOSS_DEMIAN');
  }

  startCampaignEncounter(encounterId: string, seed = Date.now() & 0x7fffffff): void {
    const encounter = getCampaignEncounterById(encounterId);
    if (!encounter) return;
    this.emit({ selectedAiDeckId: encounter.opponentDeckId });
    this.launchStandardOrCampaignMatch(seed, encounter.id, encounter.preDialogueId, null);
  }

  startRoguelikeNode(nodeId: string, seed = Date.now() & 0x7fffffff): void {
    const run = loadRoguelikeRun();
    if (run.status !== 'ACTIVE') return;
    const available = getAvailableNextNodeIds(run);
    if (!available.includes(nodeId)) return;
    const node = run.nodes.find((entry) => entry.id === nodeId);
    if (!node) return;

    if (node.type === 'SANCTUARY') {
      resolveSanctuaryNode(node.id);
      this.emit({
        activeRoguelikeNodeId: null,
        errorMessage: null
      });
      return;
    }

    if (node.opponentDeckId) {
      this.emit({ selectedAiDeckId: node.opponentDeckId });
    }
    this.launchStandardOrCampaignMatch(seed, null, null, node.id);
  }

  startMatch(seed = Date.now() & 0x7fffffff): void {
    this.launchStandardOrCampaignMatch(seed, null, null, null);
  }

  private launchStandardOrCampaignMatch(
    seed: number,
    campaignEncounterId: string | null,
    campaignPreDialogueId: string | null,
    roguelikeNodeId: string | null
  ): void {
    this.clearAiTimer();
    this.clearIntroTimer();
    this.clearAiCalloutTimer();
    this.pendingPostDialogueStart = null;
    this.pendingNextAiDelayMs = null;
    this.logSeqCounter = 0;
    this.lastRevealedLogSeq = 0;
    this.pausedLog = [];
    this.pendingDropPowerSlot = null;
    const p1Deck = this.resolveDeckRecipe(this.snapshot.selectedPlayerDeckId);
    const p2Deck = this.resolveDeckRecipe(this.snapshot.selectedAiDeckId);
    const deferOpeningChoice = this.aiDelayMs > 0;
    const bluffMode = { p1: this.snapshot.bluffEnabled, p2: false };
    this.replayMeta = {
      format: 'invokation-replay-v1',
      appVersion: APP_VERSION,
      seed,
      p1DeckId: p1Deck.id,
      p2DeckId: p2Deck.id,
      deferOpeningChoice,
      bluffMode
    };
    this.replayMoves = [];
    const state = createMatch({
      seed,
      p1Deck,
      p2Deck,
      deferOpeningChoice,
      bluffMode
    });
    this.matchState = state;
    const nextSessionId = ++this.matchSessionSeq;
    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
    const isTurn0Choice = state.phase === 'TURN_0';
    const shouldPlayIntro =
      isTurn0Choice || (this.aiDelayMs > 0 && state.openingRoll != null && !prefersReducedMotion);
    this.emit({
      hasUsedDragPlay: false,
      revealedOpponentCard: null,
      matchSessionId: nextSessionId,
      openingIntroActive: shouldPlayIntro,
      hoveredCardId: null,
      hoveredAnchor: null,
      activeDialogue: null,
      aiCallout: null,
      activeTutorialId: null,
      activeTutorialCompleted: false,
      activeCampaignEncounterId: campaignEncounterId,
      lastCampaignRewardLabel: null,
      activeMirrorChallengeId: null,
      activeMirrorChallengeSolved: false,
      activeRoguelikeNodeId: roguelikeNodeId,
      lastMatchRewards: null
    });
    const initialLogText = isTurn0Choice
      ? `Challenge started: ${p1Deck.name} vs ${p2Deck.name} — rolling dice before dealing.`
      : `Challenge started: ${p1Deck.name} vs ${p2Deck.name} (${state.turnPlayer === 'p1' ? 'You go first' : 'AI goes first'}).`;
    this.syncFromMatchState(null, { kind: 'IDLE' }, [
      {
        seq: ++this.logSeqCounter,
        turn: state.turnNumber,
        text: initialLogText,
        actor: 'SYSTEM'
      }
    ]);
    soundManager.startAmbientBgm(getMusicContextForDeck(p2Deck.id, false));
    const startTurnFlow = () => {
      if (isTurn0Choice && state.openingRoll?.winner === 'p2') {
        const delayMs = prefersReducedMotion ? 0 : OPENING_INTRO_MS;
        this.introTimer = setTimeout(() => {
          this.introTimer = null;
          this.chooseFirstPlayer('p2');
        }, delayMs);
      } else if (!isTurn0Choice && shouldPlayIntro) {
        this.introTimer = setTimeout(() => {
          this.introTimer = null;
          this.emit({ openingIntroActive: false });
          this.scheduleAiIfNeeded();
        }, OPENING_INTRO_MS);
      } else if (!isTurn0Choice) {
        this.scheduleAiIfNeeded();
      }
    };

    if (campaignPreDialogueId) {
      if (this.triggerDialogue(campaignPreDialogueId)) {
        this.pendingPostDialogueStart = startTurnFlow;
        return;
      }
    } else if (this.aiDelayMs > 0) {
      const preScene = getPreMatchDialogueForDeck(this.snapshot.selectedAiDeckId);
      if (preScene && this.triggerDialogue(preScene.id)) {
        this.pendingPostDialogueStart = startTurnFlow;
        return;
      }
    }

    startTurnFlow();
  }

  chooseFirstPlayer(firstPlayer: PlayerId): void {
    if (!this.matchState || this.matchState.phase !== 'TURN_0' || this.matchState.winner !== null) {
      return;
    }
    this.clearIntroTimer();
    this.pendingPostDialogueStart = null;
    const chooser = this.matchState.turnPlayer;
    this.matchState = applyMove(this.matchState, chooser, {
      type: 'CHOOSE_FIRST_PLAYER',
      firstPlayer
    });
    const msg =
      chooser === 'p1'
        ? firstPlayer === 'p1'
          ? 'You won the opening roll and chose to go first.'
          : 'You won the opening roll and chose to go second.'
        : firstPlayer === 'p2'
          ? 'AI won the opening roll and chose to go first.'
          : 'AI won the opening roll and let you go first.';
    const nextLog: UiLogEntry[] = [
      ...this.snapshot.log,
      {
        seq: ++this.logSeqCounter,
        turn: this.matchState.turnNumber,
        text: msg,
        actor: 'SYSTEM'
      }
    ];
    this.emit({ openingIntroActive: false, activeDialogue: null });
    this.syncFromMatchState(null, { kind: 'IDLE' }, nextLog);
    this.scheduleAiIfNeeded();
  }

  resumeMatch(): void {
    if (!this.matchState || this.matchState.winner !== null) return;
    this.clearIntroTimer();
    const resumeContext = this.snapshot.activeTutorialId
      ? 'HUB'
      : getMusicContextForDeck(this.snapshot.selectedAiDeckId, false);
    if (this.matchState.phase === 'TURN_0') {
      this.emit({ openingIntroActive: true });
      this.syncFromMatchState(null, { kind: 'IDLE' }, this.pausedLog);
      soundManager.startAmbientBgm(resumeContext);
      if (this.matchState.openingRoll?.winner === 'p2') {
        this.introTimer = setTimeout(() => {
          this.introTimer = null;
          this.chooseFirstPlayer('p2');
        }, OPENING_INTRO_MS);
      }
      return;
    }
    this.emit({ openingIntroActive: false });
    this.syncFromMatchState(null, { kind: 'IDLE' }, this.pausedLog);
    soundManager.startAmbientBgm(resumeContext);
    this.scheduleAiIfNeeded();
  }

  surrender(): void {
    if (!this.matchState || this.matchState.winner !== null) return;
    this.clearAiTimer();
    this.clearIntroTimer();
    this.clearAiCalloutTimer();
    this.pendingPostDialogueStart = null;
    this.pendingNextAiDelayMs = null;
    this.emit({ openingIntroActive: false, activeDialogue: null, aiCallout: null });
    this.matchState = applyMove(this.matchState, 'p1', { type: 'SURRENDER' });
    const nextLog: UiLogEntry[] = [
      ...this.snapshot.log,
      {
        seq: ++this.logSeqCounter,
        turn: this.matchState.turnNumber,
        text: 'You surrendered the match.',
        actor: 'p1'
      }
    ];
    this.syncFromMatchState(null, { kind: 'IDLE' }, nextLog);
  }

  returnToMenu(): void {
    this.clearAiTimer();
    this.clearIntroTimer();
    this.clearAiCalloutTimer();
    this.pendingPostDialogueStart = null;
    this.pendingNextAiDelayMs = null;
    soundManager.setMusicContext('MENU');
    this.pendingDropPowerSlot = null;
    const canResume = this.matchState !== null && this.matchState.winner === null;
    if (canResume) {
      this.pausedLog = this.snapshot.log;
    } else {
      this.matchState = null;
      this.pausedLog = [];
    }
    this.emit({
      screen: 'MENU',
      hasActiveMatch: canResume,
      openingIntroActive: false,
      humanView: null,
      humanLegalMoves: [],
      inspectedCardId: null,
      revealedOpponentCard: null,
      inspectedMap: false,
      inspectedMapOwner: 'p1',
      inspectedAnchor: null,
      hoveredCardId: null,
      hoveredAnchor: null,
      hasUsedDragPlay: false,
      selection: { kind: 'IDLE' },
      activeDialogue: null,
      activeTutorialId: null,
      activeTutorialCompleted: false,
      tutorialHintOpen: false,
      activeCampaignEncounterId: null,
      lastCampaignRewardLabel: null,
      activeMirrorChallengeId: null,
      activeMirrorChallengeSolved: false,
      activeRoguelikeNodeId: null,
      lastMatchRewards: null,
      aiThinking: false,
      aiCallout: null,
      log: [],
      errorMessage: null,
      pendingExplosion: null,
      devAiHandIds: [],
      devAiCards: {}
    });
  }

  setPlayMode(mode: AppPlayMode): void {
    const devRevealAiHand = mode === 'DEV';
    saveUserPreferences({ playMode: mode, devRevealAiHand }, this.getAllValidDeckIds());
    const devMirror = this.computeDevAiMirror(this.matchState, devRevealAiHand);
    this.emit({
      playMode: mode,
      devRevealAiHand,
      ...devMirror,
      selection:
        !devRevealAiHand && this.snapshot.selection.kind === 'DEV_AI_HAND'
          ? { kind: 'IDLE' }
          : this.snapshot.selection
    });
  }

  resetPlayerProgress(): void {
    clearProgression();
    clearCampaignProgress();
    clearTutorialProgress();
    clearMirrorChallenges();
    clearRoguelikeRun();
    clearSeenDialogues();
    if (typeof window !== 'undefined' && typeof window.localStorage !== 'undefined') {
      try {
        window.localStorage.removeItem(CUSTOM_DECKS_STORAGE_KEY);
      } catch {
        // Ignore storage errors
      }
    }
    saveUserPreferences(
      {
        playMode: null,
        devRevealAiHand: false,
        selectedPlayerDeckId: 'mages-wisdom',
        selectedAiDeckId: 'gladiators-heart'
      },
      this.validDeckIds
    );
    this.emit({
      playMode: null,
      devRevealAiHand: false,
      selectedPlayerDeckId: 'mages-wisdom',
      selectedAiDeckId: 'gladiators-heart',
      lastMatchRewards: null,
      devAiHandIds: [],
      devAiCards: {}
    });
  }

  toggleDevRevealAiHand(): void {
    if (this.snapshot.playMode !== 'DEV') return;
    const nextReveal = !this.snapshot.devRevealAiHand;
    saveUserPreferences({ devRevealAiHand: nextReveal });
    const devMirror = this.computeDevAiMirror(this.matchState, nextReveal);
    this.emit({
      devRevealAiHand: nextReveal,
      ...devMirror,
      selection:
        !nextReveal && this.snapshot.selection.kind === 'DEV_AI_HAND'
          ? { kind: 'IDLE' }
          : this.snapshot.selection
    });
  }

  openDevAiHandModal(): void {
    if (this.snapshot.playMode !== 'DEV' || !this.snapshot.devRevealAiHand || !this.snapshot.humanView) {
      return;
    }
    this.emit({
      inspectedCardId: null,
      revealedOpponentCard: null,
      inspectedMap: false,
      inspectedMapOwner: 'p1',
      inspectedAnchor: null,
      selection: { kind: 'DEV_AI_HAND' }
    });
  }

  exportMatchReplay(): string | null {
    if (!this.matchState || !this.replayMeta) return null;
    const payload: MatchReplayPayload = {
      ...this.replayMeta,
      exportedAt: new Date().toISOString(),
      moves: this.replayMoves.map((m) => ({ playerId: m.playerId, move: m.move }))
    };
    return JSON.stringify(payload, null, 2);
  }

  importMatchReplay(rawJson: string): { ok: boolean; error?: string } {
    try {
      const parsed = JSON.parse(rawJson) as Partial<MatchReplayPayload>;
      if (
        !parsed ||
        parsed.format !== 'invokation-replay-v1' ||
        typeof parsed.seed !== 'number' ||
        typeof parsed.p1DeckId !== 'string' ||
        typeof parsed.p2DeckId !== 'string' ||
        !Array.isArray(parsed.moves)
      ) {
        return { ok: false, error: 'Unsupported or malformed replay payload' };
      }

      this.clearAiTimer();
      this.clearIntroTimer();
      this.clearAiCalloutTimer();
      this.pendingPostDialogueStart = null;
      this.pendingNextAiDelayMs = null;
      this.logSeqCounter = 0;
      this.pausedLog = [];
      this.pendingDropPowerSlot = null;

      const p1Deck = this.resolveDeckRecipe(parsed.p1DeckId);
      const p2Deck = this.resolveDeckRecipe(parsed.p2DeckId);
      const deferOpeningChoice = Boolean(parsed.deferOpeningChoice);
      const bluffMode = {
        p1: Boolean(parsed.bluffMode?.p1),
        p2: Boolean(parsed.bluffMode?.p2)
      };

      let state = createMatch({
        seed: parsed.seed,
        p1Deck,
        p2Deck,
        deferOpeningChoice,
        bluffMode
      });
      const recorded: MatchReplayMove[] = [];
      for (const step of parsed.moves) {
        if (!step || (step.playerId !== 'p1' && step.playerId !== 'p2') || !step.move) {
          return { ok: false, error: 'Invalid move entry in replay' };
        }
        state = applyMove(state, step.playerId, step.move);
        recorded.push({ playerId: step.playerId, move: step.move });
      }

      this.matchState = state;
      this.lastRevealedLogSeq = state.log.length;
      this.replayMeta = {
        format: 'invokation-replay-v1',
        appVersion: parsed.appVersion ?? APP_VERSION,
        seed: parsed.seed,
        p1DeckId: p1Deck.id,
        p2DeckId: p2Deck.id,
        deferOpeningChoice,
        bluffMode
      };
      this.replayMoves = recorded;
      const nextSessionId = ++this.matchSessionSeq;
      this.emit({
        hasUsedDragPlay: false,
        revealedOpponentCard: null,
        matchSessionId: nextSessionId,
        openingIntroActive: false,
        activeDialogue: null,
        activeTutorialId: null,
        activeTutorialCompleted: false,
        activeCampaignEncounterId: null,
        lastCampaignRewardLabel: null,
        activeMirrorChallengeId: null,
        activeMirrorChallengeSolved: false,
        activeRoguelikeNodeId: null,
        lastMatchRewards: null,
        aiCallout: null,
        selectedPlayerDeckId: p1Deck.id,
        selectedAiDeckId: p2Deck.id
      });
      this.syncFromMatchState(null, this.computeDefaultSelection(state), [
        {
          seq: ++this.logSeqCounter,
          turn: state.turnNumber,
          text: `Loaded replay (${recorded.length} moves · Turn ${state.turnNumber} · ${state.phase}).`,
          actor: 'SYSTEM'
        }
      ]);
      this.scheduleAiIfNeeded();
      return { ok: true };
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : 'Failed to load replay JSON' };
    }
  }

  private computeDevAiMirror(
    state: MatchState | null,
    enabled: boolean
  ): Pick<ClientSnapshot, 'devAiHandIds' | 'devAiCards'> {
    if (!enabled || !state) {
      return { devAiHandIds: [], devAiCards: {} };
    }
    const ids = state.players.p2.hand.slice();
    const cards: Record<string, CardInstance> = {};
    for (const id of ids) {
      const inst = state.cards[id];
      if (inst) cards[id] = inst;
    }
    return { devAiHandIds: ids, devAiCards: cards };
  }

  toggleBluffMode(): void {
    const nextEnabled = !this.snapshot.bluffEnabled;
    if (!this.matchState) {
      saveUserPreferences({ bluffEnabled: nextEnabled });
      this.emit({ bluffEnabled: nextEnabled });
      return;
    }
    this.applyHumanOrSystemMove('p1', { type: 'SET_BLUFF_MODE', enabled: nextEnabled });
    saveUserPreferences({ bluffEnabled: this.snapshot.bluffEnabled });
  }

  toggleAccessibilityMode(): void {
    const nextEnabled = !this.snapshot.accessibilityEnabled;
    saveUserPreferences({ accessibilityEnabled: nextEnabled });
    this.emit({ accessibilityEnabled: nextEnabled });
  }

  toggleAnimations(): void {
    const nextEnabled = !this.snapshot.animationsEnabled;
    saveUserPreferences({ animationsEnabled: nextEnabled });
    this.emit({ animationsEnabled: nextEnabled });
  }

  setAiPacing(pacing: AiPacingSpeed): void {
    const prefs = saveUserPreferences({ aiPacing: pacing }, this.validDeckIds);
    this.emit({ aiPacing: prefs.aiPacing });
  }

  setAiDifficulty(profile: AiDifficultyProfile): void {
    const prefs = saveUserPreferences({ aiDifficulty: profile }, this.validDeckIds);
    this.emit({ aiDifficulty: prefs.aiDifficulty });
  }

  setLocale(locale: LocaleCode): void {
    const prefs = saveUserPreferences({ locale }, this.validDeckIds);
    setActiveLocale(prefs.locale);
    this.emit({ locale: prefs.locale });
  }

  inspectCard(cardInstanceId: string | null, anchor: ScreenAnchor | null = null): void {
    this.emit({
      inspectedCardId: cardInstanceId,
      revealedOpponentCard: cardInstanceId === null ? null : this.snapshot.revealedOpponentCard,
      inspectedMap: false,
      inspectedAnchor: cardInstanceId ? anchor : null,
      hoveredCardId: null,
      hoveredAnchor: null
    });
  }

  hoverCard(cardInstanceId: string | null, anchor: ScreenAnchor | null = null): void {
    const nextAnchor = cardInstanceId ? anchor : null;
    if (
      this.snapshot.hoveredCardId === cardInstanceId &&
      this.snapshot.hoveredAnchor?.x === nextAnchor?.x &&
      this.snapshot.hoveredAnchor?.y === nextAnchor?.y
    ) {
      return;
    }
    this.emit({
      hoveredCardId: cardInstanceId,
      hoveredAnchor: nextAnchor
    });
  }

  inspectMap(anchor: ScreenAnchor | null = null, owner: PlayerId = 'p1'): void {
    soundManager.play('sfx-card-tap');
    this.emit({
      inspectedCardId: null,
      revealedOpponentCard: null,
      inspectedMap: true,
      inspectedMapOwner: owner,
      inspectedAnchor: anchor,
      errorMessage: null
    });
  }

  openZoneInspector(title: string, cardInstanceIds: string[]): void {
    if (cardInstanceIds.length === 0) return;
    this.emit({
      hoveredCardId: null,
      hoveredAnchor: null,
      selection: { kind: 'INSPECT_ZONE', title, cardInstanceIds }
    });
  }

  clearError(): void {
    if (this.snapshot.errorMessage === null) return;
    this.emit({ errorMessage: null });
  }

  cancelSelection(): void {
    const sel = this.snapshot.selection;
    if (sel.kind === 'DISCARD_TO_LIMIT') return;
    if (
      (sel.kind === 'SELECT_CARD_POOL' || sel.kind === 'SELECT_EFFECT_TARGET') &&
      this.matchState?.priority.kind === 'TRIGGER_WINDOW' &&
      this.matchState.pendingPrompts[0]?.playerId === 'p1'
    ) {
      if (sel.promptDeclineAllowed) {
        this.passPriority();
      }
      return;
    }
    this.pendingDropPowerSlot = null;
    this.emit({ selection: { kind: 'IDLE' }, errorMessage: null });
  }

  private findLegalMovesForCard(cardInstanceId: string): LegalMoveDescriptor[] {
    return this.snapshot.humanLegalMoves.filter((d) => {
      const m = d.move;
      if (m.type === 'INVOKE_HERO' || m.type === 'REPAIR_COLUMN') {
        return m.cardInstanceId === cardInstanceId;
      }
      if (
        m.type === 'ACTIVATE_HERO_SKILL' ||
        m.type === 'ACTIVATE_POWER_AREA_CARD' ||
        m.type === 'ACTIVATE_ARK_ALIGNER'
      ) {
        return m.cardInstanceId === cardInstanceId;
      }
      if (m.type === 'DECLARE_ATTACK') {
        return m.attackerInstanceId === cardInstanceId;
      }
      return false;
    });
  }

  private explainUnplayableCard(cardInstanceId: string): string {
    const view = this.snapshot.humanView;
    const r = getMessages(this.snapshot.locale).unplayableReasons;
    if (!view) return r.generic;

    const inst = view.visibleCards[cardInstanceId];
    const def = inst ? getCardDefinition(inst.definitionCode) : null;
    const isYourPriority =
      view.priority.kind !== 'NONE' ? view.priority.holder === 'p1' : view.turnPlayer === 'p1';
    if (!isYourPriority) {
      return r.notYourPriority;
    }

    if (view.phase === 'DICE' && !view.dice.rolledThisTurn && def?.category !== 'ALIGNER') {
      return r.rollDiceFirst;
    }

    if (def && view.self.hand.includes(cardInstanceId)) {
      if (def.category === 'HERO') {
        if (view.phase !== 'INVOCATION' && view.phase !== 'RESPITE') {
          return r.heroWrongPhase;
        }
        if (view.self.cannotInvokeRestOfTurn) {
          return r.cannotInvokeThisTurn;
        }
        if (view.dice.blueValue - view.dice.invocationsUsed <= 0) {
          return r.noInvocationsLeft;
        }
        if (
          !view.dice.redLimitCleared &&
          !view.self.hasInvokedThisTurn &&
          def.level !== null &&
          def.level < view.dice.redValue
        ) {
          return r.redDieLimit(def.level, view.dice.redValue);
        }
        if (def.level === 1 && !view.self.columns.some((col) => col.cards.length === 0)) {
          return r.heroLv1ColumnRule;
        }
        if (def.level !== null && def.level > 1) {
          const prevLevel = def.level - 1;
          const hasValidAlpha = view.self.columns.some((col) => {
            const topId = col.cards[col.cards.length - 1];
            const topInst = topId ? view.visibleCards[topId] : undefined;
            const topDef = topInst ? getCardDefinition(topInst.definitionCode) : null;
            return topDef?.level === prevLevel;
          });
          if (!hasValidAlpha) {
            return r.heroColumnRule(prevLevel);
          }
        }
      } else if (def.category === 'ALIGNER') {
        return r.alignerWindow;
      } else if (def.category === 'POWER_UP') {
        return r.powerUpCondition;
      }
    } else if (inst && def?.category === 'HERO') {
      if (inst.attackedCountThisTurn > 0) {
        return r.heroAlreadyAttacked;
      }
      if (inst.cannotAttackThisTurn || view.self.cannotAttackRestOfTurn) {
        return r.heroCannotAttack;
      }
      return r.arenaCardCondition;
    }

    return r.generic;
  }

  selectHandOrArenaCard(
    cardInstanceId: string,
    anchor?: ScreenAnchor | null,
    isMouse = false
  ): void {
    if (!this.matchState || !this.snapshot.humanView) return;
    const view = this.snapshot.humanView;

    if (this.snapshot.selection.kind === 'DISCARD_TO_LIMIT') {
      this.toggleDiscardCard(cardInstanceId);
      return;
    }

    // If selecting an attack target on the board
    if (this.snapshot.selection.kind === 'SELECT_ATTACK_TARGET') {
      const { attackerInstanceId, validTargetIds } = this.snapshot.selection;
      if (validTargetIds.includes(cardInstanceId)) {
        this.dispatchExplicitMove({
          type: 'DECLARE_ATTACK',
          attackerInstanceId,
          targetInstanceId: cardInstanceId
        });
        return;
      }
    }

    const matching = this.findLegalMovesForCard(cardInstanceId);

    if (isMouse) {
      if (matching.length === 0) {
        this.emit({
          inspectedCardId: null,
          inspectedAnchor: null,
          hoveredCardId: null,
          hoveredAnchor: null,
          errorMessage: this.explainUnplayableCard(cardInstanceId)
        });
        return;
      }
      this.emit({ hoveredCardId: null, hoveredAnchor: null });
      this.pendingDropPowerSlot = null;
      this.beginCardPlaySelection(cardInstanceId);
      return;
    }

    // When tapped directly on touch/mobile (anchor provided), zoom card in-place
    if (anchor && view.visibleCards[cardInstanceId]) {
      soundManager.play('sfx-card-tap');
      this.emit({
        inspectedCardId: cardInstanceId,
        inspectedAnchor: anchor,
        hoveredCardId: null,
        hoveredAnchor: null,
        errorMessage: matching.length === 0 ? this.explainUnplayableCard(cardInstanceId) : null
      });
      return;
    }

    if (matching.length === 0) {
      this.emit({
        hoveredCardId: null,
        hoveredAnchor: null,
        errorMessage: this.explainUnplayableCard(cardInstanceId)
      });
      return;
    }

    this.pendingDropPowerSlot = null;
    this.beginCardPlaySelection(cardInstanceId);
  }

  private beginCardPlaySelection(cardInstanceId: string): void {
    if (!this.matchState || !this.snapshot.humanView) return;
    const view = this.snapshot.humanView;

    // Clear zoom when executing action selection
    this.emit({ inspectedCardId: null, inspectedMap: false, inspectedAnchor: null, errorMessage: null });

    // Find legal moves originating from this card
    const matching = this.snapshot.humanLegalMoves.filter((d) => {
      const m = d.move;
      if (m.type === 'INVOKE_HERO' || m.type === 'REPAIR_COLUMN') {
        return m.cardInstanceId === cardInstanceId;
      }
      if (m.type === 'ACTIVATE_HERO_SKILL' || m.type === 'ACTIVATE_POWER_AREA_CARD' || m.type === 'ACTIVATE_ARK_ALIGNER') {
        return m.cardInstanceId === cardInstanceId;
      }
      if (m.type === 'DECLARE_ATTACK') {
        return m.attackerInstanceId === cardInstanceId;
      }
      return false;
    });

    if (matching.length === 0) return;

    // Group by move intent
    const invokeMoves = matching.filter((d) => d.move.type === 'INVOKE_HERO');
    const repairMoves = matching.filter((d) => d.move.type === 'REPAIR_COLUMN');
    const attackMoves = matching.filter((d) => d.move.type === 'DECLARE_ATTACK');
    const otherMoves = matching.filter(
      (d) =>
        d.move.type !== 'INVOKE_HERO' &&
        d.move.type !== 'REPAIR_COLUMN' &&
        d.move.type !== 'DECLARE_ATTACK'
    );

    const hasMultipleKinds =
      [invokeMoves.length > 0, repairMoves.length > 0, attackMoves.length > 0, otherMoves.length > 0].filter(
        Boolean
      ).length > 1;

    if (hasMultipleKinds) {
      const cardInst = view.visibleCards[cardInstanceId];
      const cardName = cardInst ? getCardDefinition(cardInst.definitionCode).name : 'Card';
      const actionKinds: Array<{ kind: 'INVOKE' | 'REPAIR' | 'ATTACK' | 'OTHER'; label: string }> = [];
      if (invokeMoves.length > 0) actionKinds.push({ kind: 'INVOKE', label: `Invoke ${cardName}` });
      if (repairMoves.length > 0) actionKinds.push({ kind: 'REPAIR', label: `Repair Column with ${cardName}` });
      if (attackMoves.length > 0) actionKinds.push({ kind: 'ATTACK', label: `Attack with ${cardName}` });
      if (otherMoves.length > 0) actionKinds.push({ kind: 'OTHER', label: `Activate ${cardName} Effect` });
      this.emit({
        selection: { kind: 'CHOOSE_CARD_ACTION', cardInstanceId, options: matching, actionKinds }
      });
      return;
    }

    if (invokeMoves.length > 0) {
      this.openInvokeSelection(cardInstanceId, invokeMoves);
      return;
    }

    if (repairMoves.length > 0) {
      this.openRepairSelection(cardInstanceId, repairMoves);
      return;
    }

    if (attackMoves.length > 0) {
      this.openAttackSelection(cardInstanceId, attackMoves);
      return;
    }

    this.openOtherCardEffectSelection(cardInstanceId, otherMoves);
  }

  playCardByDrag(
    cardInstanceId: string,
    dropColumnIndex?: ColumnIndex | null,
    dropPowerSlotIndex?: PowerSlotIndex | null
  ): void {
    if (!this.matchState || !this.snapshot.humanView) return;

    const matching = this.snapshot.humanLegalMoves.filter((d) => {
      const m = d.move;
      if (m.type === 'INVOKE_HERO' || m.type === 'REPAIR_COLUMN') {
        return m.cardInstanceId === cardInstanceId;
      }
      if (
        m.type === 'ACTIVATE_HERO_SKILL' ||
        m.type === 'ACTIVATE_POWER_AREA_CARD' ||
        m.type === 'ACTIVATE_ARK_ALIGNER'
      ) {
        return m.cardInstanceId === cardInstanceId;
      }
      if (m.type === 'DECLARE_ATTACK') {
        return m.attackerInstanceId === cardInstanceId;
      }
      return false;
    });

    if (matching.length === 0) return;

    this.emit({
      hasUsedDragPlay: true,
      inspectedCardId: null,
      revealedOpponentCard: null,
      inspectedMap: false,
      inspectedMapOwner: 'p1',
      inspectedAnchor: null,
      hoveredCardId: null,
      hoveredAnchor: null,
      errorMessage: null
    });

    if (dropColumnIndex !== undefined && dropColumnIndex !== null) {
      const directInvoke = matching.find(
        (d) => d.move.type === 'INVOKE_HERO' && d.move.columnIndex === dropColumnIndex
      );
      if (directInvoke) {
        this.pendingDropPowerSlot = null;
        this.dispatchExplicitMove(directInvoke.move);
        return;
      }
      const directRepair = matching.find(
        (d) => d.move.type === 'REPAIR_COLUMN' && d.move.columnIndex === dropColumnIndex
      );
      if (directRepair) {
        this.pendingDropPowerSlot = null;
        this.dispatchExplicitMove(directRepair.move);
        return;
      }
    }

    this.pendingDropPowerSlot =
      dropPowerSlotIndex !== undefined && dropPowerSlotIndex !== null ? dropPowerSlotIndex : null;
    this.beginCardPlaySelection(cardInstanceId);
  }

  selectCardActionKind(
    cardInstanceId: string,
    kind: 'INVOKE' | 'REPAIR' | 'ATTACK' | 'OTHER'
  ): void {
    const view = this.snapshot.humanView;
    if (!view) return;
    const matching = this.snapshot.humanLegalMoves.filter((d) => {
      const m = d.move;
      if (m.type === 'INVOKE_HERO' || m.type === 'REPAIR_COLUMN') return m.cardInstanceId === cardInstanceId;
      if (m.type === 'ACTIVATE_HERO_SKILL' || m.type === 'ACTIVATE_POWER_AREA_CARD' || m.type === 'ACTIVATE_ARK_ALIGNER') {
        return m.cardInstanceId === cardInstanceId;
      }
      if (m.type === 'DECLARE_ATTACK') return m.attackerInstanceId === cardInstanceId;
      return false;
    });
    if (kind === 'INVOKE') {
      this.openInvokeSelection(cardInstanceId, matching.filter((d) => d.move.type === 'INVOKE_HERO'));
    } else if (kind === 'REPAIR') {
      this.openRepairSelection(cardInstanceId, matching.filter((d) => d.move.type === 'REPAIR_COLUMN'));
    } else if (kind === 'ATTACK') {
      this.openAttackSelection(cardInstanceId, matching.filter((d) => d.move.type === 'DECLARE_ATTACK'));
    } else {
      const others = matching.filter(
        (d) =>
          d.move.type !== 'INVOKE_HERO' &&
          d.move.type !== 'REPAIR_COLUMN' &&
          d.move.type !== 'DECLARE_ATTACK'
      );
      this.openOtherCardEffectSelection(cardInstanceId, others);
    }
  }

  private openInvokeSelection(cardInstanceId: string, invokeMoves: LegalMoveDescriptor[]): void {
    const validColumns = invokeMoves.map(
      (d) => (d.move as Extract<Move, { type: 'INVOKE_HERO' }>).columnIndex
    );
    this.emit({
      selection: { kind: 'SELECT_COLUMN', cardInstanceId, validColumns, mode: 'INVOKE' }
    });
  }

  private openRepairSelection(cardInstanceId: string, repairMoves: LegalMoveDescriptor[]): void {
    const validColumns = repairMoves.map(
      (d) => (d.move as Extract<Move, { type: 'REPAIR_COLUMN' }>).columnIndex
    );
    this.emit({
      selection: { kind: 'SELECT_COLUMN', cardInstanceId, validColumns, mode: 'REPAIR' }
    });
  }

  private openAttackSelection(cardInstanceId: string, attackMoves: LegalMoveDescriptor[]): void {
    const validTargetIds = attackMoves.map(
      (d) => (d.move as Extract<Move, { type: 'DECLARE_ATTACK' }>).targetInstanceId
    );
    this.emit({
      selection: { kind: 'SELECT_ATTACK_TARGET', attackerInstanceId: cardInstanceId, validTargetIds }
    });
  }

  private openOtherCardEffectSelection(
    cardInstanceId: string,
    otherMoves: LegalMoveDescriptor[]
  ): void {
    const view = this.snapshot.humanView;
    if (!view || otherMoves.length === 0) return;

    const sourceInst = this.getCardFromView(view, cardInstanceId);
    const sourceDef = sourceInst ? getCardDefinition(sourceInst.definitionCode) : null;

    if (sourceDef?.code === 'GLHEIT0038') {
      const candidates = this.sortPickerIds(
        view,
        view.self.hand.filter((id) => id !== cardInstanceId)
      );
      if (candidates.length > 0) {
        this.emit({
          selection: {
            kind: 'SELECT_MULTI_CARDS',
            cardInstanceId,
            title: getLocalizedCard(sourceDef.code, this.snapshot.locale).name,
            subtitle: getMessages(this.snapshot.locale).prompts.selectMultiShuffle,
            candidateIds: candidates,
            selectedIds: [],
            minCount: 1,
            maxCount: candidates.length,
            moveKind: 'POWER_UP',
            confirmLabel: getMessages(this.snapshot.locale).confirmMultiShuffle
          },
          errorMessage: null
        });
        return;
      }
    }

    if (sourceDef?.code === 'GLHEIT0024') {
      const candidates = this.sortPickerIds(
        view,
        view.self.hand.filter((id) => {
          const inst = this.getCardFromView(view, id);
          return inst ? getCardDefinition(inst.definitionCode).name.includes('Gladiator') : false;
        })
      );
      if (candidates.length >= 2) {
        this.emit({
          selection: {
            kind: 'SELECT_MULTI_CARDS',
            cardInstanceId,
            title: getLocalizedCard(sourceDef.code, this.snapshot.locale).name,
            subtitle: getMessages(this.snapshot.locale).prompts.selectIppolitoShuffle,
            candidateIds: candidates,
            selectedIds: [],
            minCount: 2,
            maxCount: 2,
            moveKind: 'HERO_SKILL',
            confirmLabel: getMessages(this.snapshot.locale).confirmIppolitoShuffle
          },
          errorMessage: null
        });
        return;
      }
    }

    const grouped = this.tryBuildCardPoolSelection(cardInstanceId, otherMoves, view);
    if (grouped) {
      this.emit({ selection: grouped, errorMessage: null });
      return;
    }

    if (otherMoves.length === 1) {
      this.commitOrPickPowerSlot(otherMoves[0]!);
      return;
    }

    this.emit({
      selection: {
        kind: 'SELECT_EFFECT_TARGET',
        cardInstanceId,
        title: sourceDef
          ? getLocalizedCard(sourceDef.code, this.snapshot.locale).name
          : getMessages(this.snapshot.locale).prompts.selectEffectTarget,
        options: otherMoves.map((opt) => ({
          move: opt.move,
          label: this.formatSecondaryOptionLabel(opt)
        }))
      },
      errorMessage: null
    });
  }

  private getCardFromView(view: PlayerView, cardInstanceId: string): CardInstance | undefined {
    return view.visibleCards[cardInstanceId] ?? view.searchableDeckCards[cardInstanceId];
  }

  private sortPickerIds(view: PlayerView, ids: string[]): string[] {
    return Array.from(new Set(ids)).sort((a, b) => {
      const instA = this.getCardFromView(view, a);
      const instB = this.getCardFromView(view, b);
      const defA = instA ? getCardDefinition(instA.definitionCode) : null;
      const defB = instB ? getCardDefinition(instB.definitionCode) : null;
      const lvDiff = (defA?.level ?? 99) - (defB?.level ?? 99);
      if (lvDiff !== 0) return lvDiff;
      const nameCmp = (defA?.name ?? a).localeCompare(defB?.name ?? b);
      if (nameCmp !== 0) return nameCmp;
      return a.localeCompare(b);
    });
  }

  private extractPrimaryTargetCardId(move: Move): string | null {
    if (move.type === 'ACTIVATE_MAP_PATH') {
      return move.targetInstanceId ?? null;
    }
    if (move.type === 'ACTIVATE_ARK_ALIGNER') {
      return move.discardInstanceId;
    }
    if (move.type === 'RESOLVE_PENDING_PROMPT') {
      return move.cardInstanceId ?? null;
    }
    if (move.type === 'ACTIVATE_HERO_SKILL' || move.type === 'ACTIVATE_POWER_AREA_CARD') {
      return move.targets?.targetCardInstanceId ?? move.targets?.discardInstanceIds?.[0] ?? null;
    }
    return null;
  }

  private detectTargetZone(
    view: PlayerView,
    sampleCardId: string,
    sampleMove: Move
  ): 'DECK' | 'ARK' | 'HAND' | 'ARENA' {
    if (view.searchableDeckCards[sampleCardId]) return 'DECK';
    if (sampleMove.type === 'ACTIVATE_ARK_ALIGNER') return 'HAND';
    if (
      sampleMove.type === 'ACTIVATE_POWER_AREA_CARD' &&
      !sampleMove.targets?.targetCardInstanceId &&
      sampleMove.targets?.discardInstanceIds?.[0]
    ) {
      return 'HAND';
    }
    if (view.self.ark.includes(sampleCardId) || view.opponent.ark.includes(sampleCardId)) {
      return 'ARK';
    }
    if (view.self.hand.includes(sampleCardId)) {
      return 'HAND';
    }
    return 'ARENA';
  }

  private tryBuildCardPoolSelection(
    sourceCardId: string,
    moves: LegalMoveDescriptor[],
    view: PlayerView
  ): Extract<InteractionSelectionState, { kind: 'SELECT_CARD_POOL' }> | null {
    const optionsByCardId: Record<string, LegalMoveDescriptor[]> = {};
    for (const d of moves) {
      const targetId = this.extractPrimaryTargetCardId(d.move);
      if (!targetId || !this.getCardFromView(view, targetId)) {
        return null;
      }
      if (!optionsByCardId[targetId]) {
        optionsByCardId[targetId] = [];
      }
      optionsByCardId[targetId]!.push(d);
    }

    const sortedIds = this.sortPickerIds(view, Object.keys(optionsByCardId));
    if (sortedIds.length === 0) return null;

    const sampleId = sortedIds[0]!;
    const sourceZone = this.detectTargetZone(view, sampleId, optionsByCardId[sampleId]![0]!.move);
    if (sourceZone === 'ARENA' && sortedIds.length <= 1) {
      return null;
    }

    const sourceInst = this.getCardFromView(view, sourceCardId);
    const sourceDef = sourceInst ? getCardDefinition(sourceInst.definitionCode) : null;
    const isDiscard =
      optionsByCardId[sampleId]![0]!.move.type === 'ACTIVATE_POWER_AREA_CARD' &&
      !optionsByCardId[sampleId]![0]!.move.targets?.targetCardInstanceId &&
      Boolean(optionsByCardId[sampleId]![0]!.move.targets?.discardInstanceIds?.length);

    const t = getMessages(this.snapshot.locale);
    const subtitle =
      sourceZone === 'DECK'
        ? t.prompts.selectFromDeck
        : sourceZone === 'ARK'
          ? t.prompts.selectFromArk
          : isDiscard || sourceZone === 'HAND'
            ? t.prompts.selectDiscardCard
            : t.prompts.selectArenaTarget;

    return {
      kind: 'SELECT_CARD_POOL',
      title: sourceDef ? getLocalizedCard(sourceDef.code, this.snapshot.locale).name : t.prompts.chooseAction,
      subtitle,
      sourceZone,
      cardInstanceIds: sortedIds,
      optionsByCardId
    };
  }

  private formatSecondaryOptionLabel(opt: LegalMoveDescriptor): string {
    const m = opt.move;
    if (m.type === 'RESOLVE_PENDING_PROMPT') {
      return m.columnIndex !== undefined ? `Invoke into Column ${m.columnIndex + 1}` : opt.label;
    }
    if (m.type !== 'ACTIVATE_HERO_SKILL' && m.type !== 'ACTIVATE_POWER_AREA_CARD') {
      return opt.label;
    }
    const t = m.targets;
    if (!t) return opt.label;
    const parts: string[] = [];
    if (t.selectedColumnIndices) {
      parts.push(`Send Columns ${t.selectedColumnIndices.map((c) => c + 1).join(' & ')}`);
    }
    if (t.columnIndex !== undefined) {
      parts.push(`Column ${t.columnIndex + 1}`);
    }
    if (t.dieTarget) {
      const dieName = t.dieTarget === 'RED' ? 'Red Die' : 'Blue Die';
      if (t.setValue !== undefined) {
        parts.push(`Set ${dieName} = ${t.setValue}`);
      } else if (t.dieDelta !== undefined) {
        parts.push(`${dieName} ${t.dieDelta > 0 ? `+${t.dieDelta}` : t.dieDelta}`);
      } else {
        parts.push(dieName);
      }
    }
    if (parts.length === 0 && t.targetCardInstanceId && !t.dieTarget && t.columnIndex === undefined) {
      if (this.matchState && m.type === 'ACTIVATE_HERO_SKILL') {
        const src = this.matchState.cards[m.cardInstanceId];
        if (src && getCardDefinition(src.definitionCode).code === 'MAWIEN0001') {
          return 'Add Hero Only (No Die Alignment)';
        }
      }
    }
    return parts.length > 0 ? parts.join(' · ') : opt.label;
  }

  private getValidPowerSlotsForCard(view: PlayerView, isPermanent: boolean): PowerSlotIndex[] {
    if (!isPermanent) return [0, 1];
    const permSlots: PowerSlotIndex[] = [];
    for (const s of [0, 1] as const) {
      const stack = view.powerArea[s].stack;
      const topId = stack[stack.length - 1];
      if (!topId) continue;
      const topInst = view.visibleCards[topId];
      if (topInst && topInst.commanderId === 'p1' && getCardDefinition(topInst.definitionCode).isPermanent) {
        permSlots.push(s);
      }
    }
    return permSlots.length > 0 ? permSlots : [0, 1];
  }

  private commitOrPickPowerSlot(
    descriptor: LegalMoveDescriptor,
    stepBackState?: InteractionSelectionState
  ): void {
    const move = descriptor.move;
    const view = this.snapshot.humanView;
    if (
      move.type === 'ACTIVATE_POWER_AREA_CARD' &&
      this.matchState &&
      !this.matchState.sequence.active &&
      view
    ) {
      const inst = this.getCardFromView(view, move.cardInstanceId);
      const def = inst ? getCardDefinition(inst.definitionCode) : null;
      const validSlots = this.getValidPowerSlotsForCard(view, Boolean(def?.isPermanent));
      if (this.pendingDropPowerSlot !== null && validSlots.includes(this.pendingDropPowerSlot)) {
        const chosenSlot = this.pendingDropPowerSlot;
        this.pendingDropPowerSlot = null;
        this.dispatchExplicitMove({
          ...move,
          slotIndex: chosenSlot,
          targets: { ...move.targets, powerSlotIndex: chosenSlot }
        });
        return;
      }
      const inHand = view.self.hand.includes(move.cardInstanceId);
      if (def && (!def.isPermanent || (inHand && validSlots.length > 1))) {
        this.emit({
          selection: {
            kind: 'SELECT_POWER_SLOT',
            cardInstanceId: move.cardInstanceId,
            validSlots,
            options: [descriptor],
            stepBackState
          },
          errorMessage: null
        });
        return;
      }
    }
    this.dispatchExplicitMove(move);
  }

  previewPoolCard(cardInstanceId: string | null): void {
    const sel = this.snapshot.selection;
    if (sel.kind !== 'SELECT_CARD_POOL') return;
    if (cardInstanceId !== null && !sel.cardInstanceIds.includes(cardInstanceId)) return;
    this.emit({
      selection: { ...sel, previewCardId: cardInstanceId ?? undefined },
      errorMessage: null
    });
  }

  confirmPoolCardPreview(): void {
    const sel = this.snapshot.selection;
    if (sel.kind !== 'SELECT_CARD_POOL' || !sel.previewCardId) return;
    this.pickCardFromPool(sel.previewCardId);
  }

  pickCardFromPool(cardInstanceId: string): void {
    const sel = this.snapshot.selection;
    const view = this.snapshot.humanView;
    if (sel.kind !== 'SELECT_CARD_POOL' || !view) return;
    const opts = sel.optionsByCardId[cardInstanceId];
    if (!opts || opts.length === 0) return;

    const cleanSel: InteractionSelectionState = { ...sel, previewCardId: undefined };

    if (opts.length === 1) {
      this.commitOrPickPowerSlot(opts[0]!, cleanSel);
      return;
    }

    const pickedInst = this.getCardFromView(view, cardInstanceId);
    const pickedName = pickedInst
      ? getLocalizedCard(pickedInst.definitionCode, this.snapshot.locale).name
      : 'Selected Card';
    this.emit({
      selection: {
        kind: 'SELECT_EFFECT_TARGET',
        cardInstanceId,
        title: `${sel.title} — ${pickedName}`,
        subtitle: getMessages(this.snapshot.locale).prompts.selectSecondaryOption,
        options: opts.map((d) => ({ move: d.move, label: this.formatSecondaryOptionLabel(d) })),
        promptDeclineAllowed: sel.promptDeclineAllowed,
        stepBackState: cleanSel
      },
      errorMessage: null
    });
  }

  chooseEffectOption(option: LegalMoveDescriptor): void {
    const sel = this.snapshot.selection;
    const stepBack =
      sel.kind === 'SELECT_EFFECT_TARGET' ? sel : undefined;
    this.commitOrPickPowerSlot(option, stepBack);
  }

  stepBackSelection(): void {
    const sel = this.snapshot.selection;
    if (sel.kind === 'SELECT_CARD_POOL' && sel.previewCardId) {
      this.previewPoolCard(null);
      return;
    }
    if (
      (sel.kind === 'SELECT_EFFECT_TARGET' ||
        sel.kind === 'SELECT_CARD_POOL' ||
        sel.kind === 'SELECT_MULTI_CARDS' ||
        sel.kind === 'SELECT_POWER_SLOT') &&
      sel.stepBackState
    ) {
      this.emit({ selection: sel.stepBackState, errorMessage: null });
      return;
    }
    this.cancelSelection();
  }

  selectColumn(columnIndex: ColumnIndex): void {
    const sel = this.snapshot.selection;
    if (sel.kind !== 'SELECT_COLUMN') return;
    if (!sel.validColumns.includes(columnIndex)) return;
    const move: Move =
      sel.mode === 'INVOKE'
        ? { type: 'INVOKE_HERO', cardInstanceId: sel.cardInstanceId, columnIndex }
        : { type: 'REPAIR_COLUMN', cardInstanceId: sel.cardInstanceId, columnIndex };
    this.dispatchExplicitMove(move);
  }

  selectPowerSlot(slotIndex: PowerSlotIndex): void {
    const sel = this.snapshot.selection;
    if (sel.kind !== 'SELECT_POWER_SLOT') return;
    if (!sel.validSlots.includes(slotIndex)) return;
    const base = sel.options[0]!.move as Extract<Move, { type: 'ACTIVATE_POWER_AREA_CARD' }>;
    this.dispatchExplicitMove({
      ...base,
      slotIndex,
      targets: { ...base.targets, powerSlotIndex: slotIndex }
    });
  }

  selectMapPath(pathId: MapPathId): void {
    const view = this.snapshot.humanView;
    if (!view) return;
    const mapMoves = this.snapshot.humanLegalMoves.filter(
      (d) => d.move.type === 'ACTIVATE_MAP_PATH' && d.move.pathId === pathId
    );
    if (mapMoves.length === 0) return;

    const optionsByCardId: Record<string, LegalMoveDescriptor[]> = {};
    for (const d of mapMoves) {
      if (d.move.type === 'ACTIVATE_MAP_PATH' && d.move.targetInstanceId) {
        (optionsByCardId[d.move.targetInstanceId] ??= []).push(d);
      }
    }
    const cardIds = this.sortPickerIds(view, Object.keys(optionsByCardId));
    if (cardIds.length > 0) {
      const sourceZone: 'DECK' | 'ARK' =
        pathId === 'WARRIOR' || pathId === 'MERCHANT' ? 'DECK' : 'ARK';
      const meta = getMessages(this.snapshot.locale).mapPaths[pathId];
      this.emit({
        inspectedCardId: null,
        inspectedMap: false,
        inspectedAnchor: null,
        selection: {
          kind: 'SELECT_CARD_POOL',
          title: meta.title,
          subtitle: meta.desc,
          sourceZone,
          cardInstanceIds: cardIds,
          optionsByCardId
        },
        errorMessage: null
      });
      return;
    }

    this.emit({ inspectedCardId: null, inspectedMap: false, inspectedAnchor: null });
    this.dispatchExplicitMove(mapMoves[0]!.move);
  }

  toggleDiscardCard(cardInstanceId: string): void {
    const sel = this.snapshot.selection;
    if (sel.kind !== 'DISCARD_TO_LIMIT') return;
    if (!this.snapshot.humanView?.self.hand.includes(cardInstanceId)) return;

    const exists = sel.selectedIds.includes(cardInstanceId);
    const nextIds = exists
      ? sel.selectedIds.filter((id) => id !== cardInstanceId)
      : sel.selectedIds.length < sel.requiredCount
        ? [...sel.selectedIds, cardInstanceId]
        : sel.selectedIds;

    this.emit({
      selection: { ...sel, selectedIds: nextIds }
    });
  }

  confirmDiscard(): void {
    const sel = this.snapshot.selection;
    if (sel.kind !== 'DISCARD_TO_LIMIT') return;
    if (sel.selectedIds.length !== sel.requiredCount) return;
    this.dispatchExplicitMove({ type: 'DISCARD_CARDS', cardInstanceIds: sel.selectedIds });
  }

  toggleMultiCard(cardInstanceId: string): void {
    const sel = this.snapshot.selection;
    if (sel.kind !== 'SELECT_MULTI_CARDS') return;
    if (!sel.candidateIds.includes(cardInstanceId)) return;
    const exists = sel.selectedIds.includes(cardInstanceId);
    const nextIds = exists
      ? sel.selectedIds.filter((id) => id !== cardInstanceId)
      : sel.selectedIds.length < sel.maxCount
        ? [...sel.selectedIds, cardInstanceId]
        : sel.selectedIds;
    this.emit({ selection: { ...sel, selectedIds: nextIds } });
  }

  confirmMultiCards(): void {
    const sel = this.snapshot.selection;
    if (sel.kind !== 'SELECT_MULTI_CARDS') return;
    if (sel.selectedIds.length < sel.minCount || sel.selectedIds.length > sel.maxCount) return;
    if (sel.moveKind === 'HERO_SKILL') {
      this.dispatchExplicitMove({
        type: 'ACTIVATE_HERO_SKILL',
        cardInstanceId: sel.cardInstanceId,
        targets: { selectedInstanceIds: sel.selectedIds }
      });
      return;
    }
    const descriptor: LegalMoveDescriptor = {
      move: {
        type: 'ACTIVATE_POWER_AREA_CARD',
        cardInstanceId: sel.cardInstanceId,
        slotIndex: 0,
        targets: { selectedInstanceIds: sel.selectedIds }
      },
      label: `Shuffle ${sel.selectedIds.length} card(s)`
    };
    this.commitOrPickPowerSlot(descriptor, sel);
  }

  rollDice(): void {
    this.dispatchExplicitMove({ type: 'ROLL_DICE' });
  }

  advancePhase(): void {
    this.dispatchExplicitMove({ type: 'ADVANCE_PHASE' });
  }

  passPriority(): void {
    this.dispatchExplicitMove({ type: 'PASS_PRIORITY' });
  }

  dispatchExplicitMove(move: Move): void {
    this.applyHumanOrSystemMove('p1', move);
  }

  private applyHumanOrSystemMove(playerId: 'p1' | 'p2', move: Move): void {
    if (!this.matchState) return;
    if (playerId === 'p1') {
      this.pendingDropPowerSlot = null;
    }
    try {
      const prevState = this.matchState;
      const prevLogLen = prevState.log.length;
      const colLocationsBefore = new Map<string, { playerId: PlayerId; columnIndex: ColumnIndex }>();
      for (const pid of ['p1', 'p2'] as const) {
        prevState.players[pid].columns.forEach((col, cIdx) => {
          for (const cid of col.cards) {
            colLocationsBefore.set(cid, { playerId: pid, columnIndex: cIdx as ColumnIndex });
          }
        });
      }

      const nextState = applyMove(prevState, playerId, move);
      this.matchState = nextState;
      this.replayMoves.push({ playerId, move });

      let explosion: PendingExplosionEvent | null = null;
      if (prevState.priority.kind === 'PRE_ATTACK') {
        const fallenTargets: PendingExplosionEvent['targets'] = [];
        for (const [cid, loc] of colLocationsBefore.entries()) {
          const ownerArk = nextState.players[nextState.cards[cid]!.ownerId].ark;
          const stillInCol = nextState.players[loc.playerId].columns[loc.columnIndex].cards.includes(cid);
          if (!stillInCol && ownerArk.includes(cid)) {
            fallenTargets.push({ playerId: loc.playerId, columnIndex: loc.columnIndex, cardInstanceId: cid });
          }
        }
        if (fallenTargets.length > 0) {
          explosion = { seq: ++this.explosionSeqCounter, targets: fallenTargets };
        }
      }

      const newEntries = this.describeRecentMoves(nextState, prevLogLen, playerId, move);
      const nextSelection = this.computeDefaultSelection(nextState);
      this.playMoveSound(move, nextState, explosion !== null);
      if (playerId === 'p2') {
        const nextDelay = this.computeAiActionDelayMs(move);
        this.pendingNextAiDelayMs = nextDelay;
        const callout = this.buildAiCallout(nextState, move);
        if (callout) {
          this.clearAiCalloutTimer();
          this.emit({ aiCallout: callout });
          if (this.aiDelayMs > 0) {
            const calloutLifetime = Math.max(1800, nextDelay + 500);
            this.aiCalloutTimer = setTimeout(() => {
              this.aiCalloutTimer = null;
              this.emit({ aiCallout: null });
            }, calloutLifetime);
          }
        }
      } else if (playerId === 'p1' && this.snapshot.aiCallout !== null) {
        this.clearAiCalloutTimer();
        this.emit({ aiCallout: null });
      }
      this.syncFromMatchState(null, nextSelection, [...this.snapshot.log, ...newEntries], explosion);
      this.scheduleAiIfNeeded();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Illegal action';
      this.emit({ errorMessage: msg });
    }
  }

  private computeDefaultSelection(state: MatchState): InteractionSelectionState {
    if (
      state.winner === null &&
      state.priority.kind === 'DISCARD_TO_LIMIT' &&
      state.priority.holder === 'p1'
    ) {
      const requiredCount = Math.max(0, state.players.p1.hand.length - 11);
      return { kind: 'DISCARD_TO_LIMIT', requiredCount, selectedIds: [] };
    }

    if (
      state.winner === null &&
      state.priority.kind === 'TRIGGER_WINDOW' &&
      state.priority.holder === 'p1' &&
      state.pendingPrompts[0]?.playerId === 'p1'
    ) {
      const head = state.pendingPrompts[0]!;
      const view = getPlayerView(state, 'p1');
      const t = getMessages(this.snapshot.locale);
      const sourceName = getLocalizedCard(head.sourceCode, this.snapshot.locale).name;
      const promptMoves = getLegalMoves(state, 'p1').filter((d) => d.move.type === 'RESOLVE_PENDING_PROMPT');

      if (head.kind === 'OPTIONAL_REROLL') {
        const isOwnTurn = state.turnPlayer === 'p1';
        const opts: LegalMoveDescriptor[] = [
          ...(promptMoves.length > 0
            ? [{ move: { type: 'RESOLVE_PENDING_PROMPT' } as Move, label: t.prompts.rerollNowBtn }]
            : []),
          ...(head.optional
            ? [{ move: { type: 'PASS_PRIORITY' } as Move, label: t.prompts.keepDiceBtn }]
            : [])
        ];
        return {
          kind: 'SELECT_EFFECT_TARGET',
          cardInstanceId: head.sourceInstanceId ?? '',
          title: t.prompts.optionalRerollTitle(sourceName, head.remainingCount),
          subtitle: isOwnTurn
            ? t.prompts.optionalRerollSubtitleOwn(state.dice.redValue, state.dice.blueValue)
            : t.prompts.optionalRerollSubtitleOpp(state.dice.redValue, state.dice.blueValue),
          options: opts,
          promptDeclineAllowed: head.optional
        };
      }

      if (head.kind === 'OPTIONAL_DRAW') {
        const opts: LegalMoveDescriptor[] = [
          ...(promptMoves.length > 0
            ? [
                {
                  move: { type: 'RESOLVE_PENDING_PROMPT' } as Move,
                  label: t.prompts.optionalDrawBtn(head.drawCountOnAccept ?? 1)
                }
              ]
            : []),
          ...(head.optional
            ? [{ move: { type: 'PASS_PRIORITY' } as Move, label: t.declinePrompt }]
            : [])
        ];
        return {
          kind: 'SELECT_EFFECT_TARGET',
          cardInstanceId: head.sourceInstanceId ?? '',
          title: t.prompts.optionalDrawTitle(sourceName),
          options: opts,
          promptDeclineAllowed: head.optional
        };
      }

      const optionsByCardId: Record<string, LegalMoveDescriptor[]> = {};
      for (const d of promptMoves) {
        if (d.move.type === 'RESOLVE_PENDING_PROMPT' && d.move.cardInstanceId) {
          (optionsByCardId[d.move.cardInstanceId] ??= []).push(d);
        }
      }
      const cardIds =
        head.kind === 'REORDER_TOP_DECK'
          ? (head.topDeckIds ?? []).filter((id) => Boolean(optionsByCardId[id]))
          : this.sortPickerIds(view, Object.keys(optionsByCardId));
      if (cardIds.length > 0) {
        const sourceZone: 'DECK' | 'ARK' | 'HAND' =
          head.kind === 'DISCARD_FROM_HAND'
            ? 'HAND'
            : head.kind === 'ADD_FROM_ARK' || head.kind === 'SHUFFLE_FROM_ARK'
              ? 'ARK'
              : 'DECK';
        let title = head.promptLabel;
        let subtitle = t.prompts.selectFromDeck;
        if (head.kind === 'REORDER_TOP_DECK') {
          const total = head.topDeckCount ?? head.remainingCount;
          const position = Math.max(1, total - head.remainingCount + 1);
          title = t.prompts.reorderTopDeckTitle(sourceName, position, total);
          subtitle = t.prompts.reorderTopDeckSubtitle;
        } else if (head.kind === 'ADD_FROM_ARK') {
          title = t.prompts.addFromArkTitle(sourceName, head.remainingCount);
          subtitle = t.prompts.selectFromArk;
        } else if (head.kind === 'SHUFFLE_FROM_ARK') {
          title = t.prompts.shuffleFromArkTitle(sourceName, head.remainingCount);
          subtitle = t.prompts.selectShuffleFromArk;
        } else if (head.kind === 'DISCARD_FROM_HAND') {
          subtitle = t.prompts.selectDiscardCard;
        }
        return {
          kind: 'SELECT_CARD_POOL',
          title,
          subtitle,
          sourceZone,
          cardInstanceIds: cardIds,
          optionsByCardId,
          promptDeclineAllowed: head.optional
        };
      }
    }

    return { kind: 'IDLE' };
  }

  private syncFromMatchState(
    errorMessage: string | null,
    selection: InteractionSelectionState,
    log: UiLogEntry[],
    explosion?: PendingExplosionEvent | null
  ): void {
    if (!this.matchState) return;
    const humanView = getPlayerView(this.matchState, 'p1');
    if (this.matchState.winner === 'p1') {
      soundManager.setMusicContext('CREDITS');
    } else {
      soundManager.setMusicStage(getMusicStageForLevel(this.getHighestColumnLevel(this.matchState)));
    }
    const humanLegalMoves = getLegalMoves(this.matchState, 'p1');
    const actor = this.getActiveActor(this.matchState);
    const aiThinking = this.matchState.winner === null && actor === 'p2';
    const devMirror = this.computeDevAiMirror(this.matchState, this.snapshot.devRevealAiHand);
    const newlyRevealed = this.matchState.log.filter(
      (entry) =>
        entry.seq > this.lastRevealedLogSeq &&
        entry.type === 'REVEAL_OPPONENT_CARD' &&
        entry.playerId === 'p1'
    );
    let revealedOpponentCard: CardInstance | null = this.snapshot.revealedOpponentCard;
    if (newlyRevealed.length > 0) {
      const latest = newlyRevealed[newlyRevealed.length - 1]!;
      this.lastRevealedLogSeq = latest.seq;
      const targetId = String((latest.payload as { targetCardInstanceId?: unknown } | undefined)?.targetCardInstanceId ?? '');
      revealedOpponentCard = this.matchState.cards[targetId] ?? null;
    }

    const isDevSandbox = this.snapshot.playMode === 'DEV';

    let activeTutorialCompleted = this.snapshot.activeTutorialCompleted;
    let tutorialRewardGranted: { xpGained: number; aureasGained: number } | null = null;
    if (this.snapshot.activeTutorialId && !activeTutorialCompleted) {
      const scenario = getTutorialScenarioById(this.snapshot.activeTutorialId);
      if (scenario?.checkCompleted(humanView)) {
        const firstCompletion = !loadCompletedTutorials().has(scenario.id);
        if (!isDevSandbox) {
          markTutorialCompleted(scenario.id);
          if (firstCompletion && scenario.tier === 'ADVANCED') {
            const reward = grantProgressionRewards(40, 15);
            tutorialRewardGranted = {
              xpGained: reward.xpGained,
              aureasGained: reward.aureasGained
            };
          }
        }
        activeTutorialCompleted = true;
      }
    }

    let lastCampaignRewardLabel = this.snapshot.lastCampaignRewardLabel;
    let postVictoryDialogueId: string | null = null;
    if (
      this.snapshot.activeCampaignEncounterId &&
      this.matchState.winner === 'p1' &&
      !lastCampaignRewardLabel
    ) {
      const enc = getCampaignEncounterById(this.snapshot.activeCampaignEncounterId);
      if (enc) {
        if (!isDevSandbox) {
          recordCampaignVictory(enc.id, {
            avatarId: enc.rewardAvatarId,
            packId: enc.rewardPackId
          });
        }
        lastCampaignRewardLabel = enc.rewardLabel[this.snapshot.locale];
        postVictoryDialogueId = enc.postDialogueId;
      }
    }

    let activeMirrorChallengeSolved = this.snapshot.activeMirrorChallengeSolved;
    let lastMatchRewards = this.snapshot.lastMatchRewards ?? tutorialRewardGranted;
    if (this.snapshot.activeMirrorChallengeId && !activeMirrorChallengeSolved) {
      const challenge = getMirrorChallengeById(this.snapshot.activeMirrorChallengeId);
      if (challenge?.checkSolved(humanView)) {
        if (!isDevSandbox) {
          markMirrorChallengeSolved(challenge.id);
        }
        activeMirrorChallengeSolved = true;
        if (!lastMatchRewards) {
          if (isDevSandbox) {
            lastMatchRewards = { xpGained: 0, aureasGained: 0 };
          } else {
            const reward = awardMatchRewards('WIN');
            lastMatchRewards = {
              xpGained: reward.xpGained,
              aureasGained: reward.aureasGained
            };
          }
        }
      }
    }
    if (
      this.snapshot.activeRoguelikeNodeId &&
      this.matchState.winner !== null &&
      !lastMatchRewards
    ) {
      if (!isDevSandbox) {
        recordRoguelikeDuelResult(
          this.snapshot.activeRoguelikeNodeId,
          this.matchState.winner === 'p1'
        );
      }
    }
    if (this.matchState.winner !== null && !lastMatchRewards) {
      if (isDevSandbox) {
        lastMatchRewards = { xpGained: 0, aureasGained: 0 };
      } else {
        const outcome =
          this.matchState.winner === 'p1'
            ? 'WIN'
            : this.matchState.winner === 'p2'
              ? 'LOSS'
              : 'DRAW';
        const activeEnc = this.snapshot.activeCampaignEncounterId
          ? getCampaignEncounterById(this.snapshot.activeCampaignEncounterId)
          : null;
        const reward = awardMatchRewards(outcome, activeEnc?.stationNumber ?? null);
        lastMatchRewards = {
          xpGained: reward.xpGained,
          aureasGained: reward.aureasGained
        };
      }
    }

    this.emit({
      screen: 'MATCH',
      hasActiveMatch: this.matchState.winner === null,
      humanView,
      humanLegalMoves,
      inspectedCardId: revealedOpponentCard ? revealedOpponentCard.instanceId : null,
      revealedOpponentCard,
      inspectedAnchor: null,
      selection,
      aiThinking,
      bluffEnabled: this.matchState.bluffMode.p1,
      activeTutorialCompleted,
      tutorialHintOpen: activeTutorialCompleted ? false : this.snapshot.tutorialHintOpen,
      activeMirrorChallengeSolved,
      lastCampaignRewardLabel,
      lastMatchRewards,
      log: log.slice(-60),
      errorMessage,
      pendingExplosion: explosion ?? null,
      ...devMirror
    });

    if (postVictoryDialogueId) {
      this.triggerDialogue(postVictoryDialogueId);
    }
  }

  private getHighestColumnLevel(state: MatchState): number {
    let highest = 0;
    for (const pid of ['p1', 'p2'] as const) {
      for (const col of state.players[pid].columns) {
        const topId = col.cards[col.cards.length - 1];
        if (!topId) continue;
        const lv = getCardDefinition(state.cards[topId]!.definitionCode).level ?? 0;
        if (lv > highest) highest = lv;
      }
    }
    return highest;
  }

  private getActiveActor(state: MatchState): 'p1' | 'p2' {
    return state.priority.kind === 'NONE' ? state.turnPlayer : state.priority.holder;
  }

  private computeAiActionDelayMs(move: Move): number {
    if (this.explicitAiDelayMs !== undefined && this.explicitAiDelayMs <= 0) {
      return 0;
    }
    const baseMs = (() => {
      switch (move.type) {
        case 'PASS_PRIORITY':
        case 'ADVANCE_PHASE':
          return 450;
        case 'ROLL_DICE':
          return 850;
        case 'INVOKE_HERO':
        case 'REPAIR_COLUMN':
        case 'ACTIVATE_MAP_PATH':
        case 'RESOLVE_PENDING_PROMPT':
        case 'DISCARD_CARDS':
          return 1150;
        case 'ACTIVATE_POWER_AREA_CARD':
        case 'ACTIVATE_HERO_SKILL':
        case 'ACTIVATE_ARK_ALIGNER':
          return 1250;
        case 'DECLARE_ATTACK':
          return 1350;
        default:
          return this.aiDelayMs;
      }
    })();
    const mult = AI_PACING_MULTIPLIERS[this.snapshot.aiPacing];
    return Math.round(baseMs * mult);
  }

  private buildAiCallout(state: MatchState, move: Move): AiActionCallout | null {
    const seq = ++this.aiCalloutSeq;
    const t = getMessages(this.snapshot.locale);
    const c = t.aiCallouts;
    const loc = this.snapshot.locale;
    switch (move.type) {
      case 'ROLL_DICE':
        return {
          seq,
          kind: 'DICE',
          text: c.rolledDice(state.dice.redValue, state.dice.blueValue)
        };
      case 'INVOKE_HERO': {
        const def = getCardDefinition(state.cards[move.cardInstanceId]!.definitionCode);
        return {
          seq,
          kind: 'INVOKE',
          text: c.invokedHero(getLocalizedCard(def.code, loc).name, def.level, move.columnIndex + 1)
        };
      }
      case 'REPAIR_COLUMN': {
        const def = getCardDefinition(state.cards[move.cardInstanceId]!.definitionCode);
        return {
          seq,
          kind: 'INVOKE',
          text: c.repairedColumn(getLocalizedCard(def.code, loc).name, move.columnIndex + 1)
        };
      }
      case 'DECLARE_ATTACK': {
        const atk = getLocalizedCard(state.cards[move.attackerInstanceId]!.definitionCode, loc).name;
        const tgt = getLocalizedCard(state.cards[move.targetInstanceId]!.definitionCode, loc).name;
        return {
          seq,
          kind: 'ATTACK',
          text: c.declaredAttack(atk, tgt)
        };
      }
      case 'ACTIVATE_POWER_AREA_CARD': {
        const name = getLocalizedCard(state.cards[move.cardInstanceId]!.definitionCode, loc).name;
        return {
          seq,
          kind: 'POWER',
          text: c.activatedPowerArea(name, move.slotIndex + 1)
        };
      }
      case 'ACTIVATE_HERO_SKILL': {
        const name = getLocalizedCard(state.cards[move.cardInstanceId]!.definitionCode, loc).name;
        return {
          seq,
          kind: 'SKILL',
          text: c.activatedHeroSkill(name)
        };
      }
      case 'ACTIVATE_ARK_ALIGNER': {
        const name = getLocalizedCard(state.cards[move.cardInstanceId]!.definitionCode, loc).name;
        return {
          seq,
          kind: 'POWER',
          text: c.activatedHeroSkill(name)
        };
      }
      case 'ACTIVATE_MAP_PATH':
        return {
          seq,
          kind: 'MAP',
          text: c.activatedMapPath(t.mapPaths[move.pathId].title)
        };
      case 'DISCARD_CARDS':
        return {
          seq,
          kind: 'OTHER',
          text: c.discardedCards(move.cardInstanceIds.length)
        };
      case 'RESOLVE_PENDING_PROMPT': {
        const cname =
          move.cardInstanceId && state.cards[move.cardInstanceId]
            ? getLocalizedCard(state.cards[move.cardInstanceId]!.definitionCode, loc).name
            : undefined;
        return {
          seq,
          kind: 'OTHER',
          text: c.resolvedPrompt(cname)
        };
      }
      default:
        return null;
    }
  }

  private scheduleAiIfNeeded(): void {
    this.clearAiTimer();
    if (!this.matchState || this.matchState.winner !== null || this.snapshot.activeDialogue) return;
    const actor = this.getActiveActor(this.matchState);
    if (actor !== 'p2') {
      this.pendingNextAiDelayMs = null;
      return;
    }

    if (this.aiDelayMs <= 0) {
      this.pendingNextAiDelayMs = null;
      this.stepAiOnce();
      return;
    }

    const delayMs =
      this.pendingNextAiDelayMs ??
      Math.round(this.aiDelayMs * AI_PACING_MULTIPLIERS[this.snapshot.aiPacing]);
    this.pendingNextAiDelayMs = null;

    this.aiTimer = setTimeout(() => {
      this.aiTimer = null;
      this.stepAiOnce();
    }, delayMs);
  }

  private resolveActiveAiProfile(): AiDifficultyProfile {
    if (this.snapshot.activeCampaignEncounterId) {
      return getCampaignEncounterById(this.snapshot.activeCampaignEncounterId)?.aiProfile ?? 'VETERAN';
    }
    if (this.snapshot.activeRoguelikeNodeId) {
      const node = loadRoguelikeRun().nodes.find((n) => n.id === this.snapshot.activeRoguelikeNodeId);
      return node ? getRoguelikeNodeAiProfile(node) : 'VETERAN';
    }
    return this.snapshot.aiDifficulty;
  }

  stepAiOnce(): void {
    if (!this.matchState || this.matchState.winner !== null) return;
    const actor = this.getActiveActor(this.matchState);
    if (actor !== 'p2') return;
    const aiView = getPlayerView(this.matchState, 'p2');
    let move: Move;
    if (this.snapshot.activeTutorialId) {
      const coachCandidate = chooseTutorialCoachMove(
        this.snapshot.activeTutorialId,
        this.matchState,
        aiView
      );
      const legalP2 = getLegalMoves(this.matchState, 'p2');
      const isCandidateLegal = legalP2.some((d) => {
        if (d.move.type !== coachCandidate.type) return false;
        if ('cardInstanceId' in d.move && 'cardInstanceId' in coachCandidate) {
          return d.move.cardInstanceId === coachCandidate.cardInstanceId;
        }
        return true;
      });
      move = isCandidateLegal
        ? coachCandidate
        : (legalP2.find((d) => d.move.type === 'PASS_PRIORITY')?.move ??
            legalP2.find((d) => d.move.type === 'ROLL_DICE')?.move ??
            legalP2.find((d) => d.move.type === 'ADVANCE_PHASE')?.move ??
            legalP2[0]?.move ?? { type: 'PASS_PRIORITY' });
    } else {
      move = chooseAIMove(aiView, { profile: this.resolveActiveAiProfile() });
    }
    this.applyHumanOrSystemMove('p2', move);
  }

  private clearAiTimer(): void {
    if (this.aiTimer !== null) {
      clearTimeout(this.aiTimer);
      this.aiTimer = null;
    }
  }

  private clearIntroTimer(): void {
    if (this.introTimer !== null) {
      clearTimeout(this.introTimer);
      this.introTimer = null;
    }
  }

  private clearAiCalloutTimer(): void {
    if (this.aiCalloutTimer !== null) {
      clearTimeout(this.aiCalloutTimer);
      this.aiCalloutTimer = null;
    }
  }

  private describeRecentMoves(
    state: MatchState,
    _prevLogLen: number,
    actor: 'p1' | 'p2',
    move: Move
  ): UiLogEntry[] {
    if (move.type === 'SET_BLUFF_MODE') {
      return [
        {
          seq: ++this.logSeqCounter,
          turn: state.turnNumber,
          actor: 'SYSTEM',
          text: `Bluff Mode ${move.enabled ? 'enabled' : 'disabled'}.`
        }
      ];
    }

    const who = actor === 'p1' ? 'You' : 'AI';
    let text = `${who}: ${move.type}`;
    if (move.type === 'ROLL_DICE') {
      text = `${who} rolled Red ${state.dice.redValue} / Blue ${state.dice.blueValue} and drew 1 card.`;
    } else if (move.type === 'INVOKE_HERO') {
      const def = getCardDefinition(state.cards[move.cardInstanceId]!.definitionCode);
      text = `${who} invoked ${def.name} (Lv${def.level}) into Col ${move.columnIndex + 1}.`;
    } else if (move.type === 'REPAIR_COLUMN') {
      const def = getCardDefinition(state.cards[move.cardInstanceId]!.definitionCode);
      text = `${who} repaired Col ${move.columnIndex + 1} with ${def.name}.`;
    } else if (move.type === 'DECLARE_ATTACK') {
      const atk = getCardDefinition(state.cards[move.attackerInstanceId]!.definitionCode);
      const tgt = getCardDefinition(state.cards[move.targetInstanceId]!.definitionCode);
      text = `${who} declared attack: ${atk.name} → ${tgt.name}.`;
    } else if (move.type === 'ACTIVATE_POWER_AREA_CARD') {
      const def = getCardDefinition(state.cards[move.cardInstanceId]!.definitionCode);
      text = `${who} activated ${def.name} in Power Slot ${move.slotIndex + 1}.`;
    } else if (move.type === 'ACTIVATE_HERO_SKILL') {
      const def = getCardDefinition(state.cards[move.cardInstanceId]!.definitionCode);
      text = `${who} activated ${def.name}'s Skill.`;
    } else if (move.type === 'ACTIVATE_MAP_PATH') {
      text = `${who} activated Hero's Map (${move.pathId} Path).`;
    } else if (move.type === 'ADVANCE_PHASE') {
      text = `${who} requested advancing phase.`;
    } else if (move.type === 'PASS_PRIORITY') {
      text = `${who} passed priority.`;
    } else if (move.type === 'DISCARD_CARDS') {
      text = `${who} discarded ${move.cardInstanceIds.length} card(s).`;
    } else if (move.type === 'RESOLVE_PENDING_PROMPT') {
      const cname = move.cardInstanceId && state.cards[move.cardInstanceId]
        ? getCardDefinition(state.cards[move.cardInstanceId]!.definitionCode).name
        : 'effect';
      text = `${who} resolved trigger choice (${cname}).`;
    } else if (move.type === 'ACTIVATE_ARK_ALIGNER') {
      const cname = getCardDefinition(state.cards[move.cardInstanceId]!.definitionCode).name;
      text = `${who} returned ${cname} from Ark to hand.`;
    }

    const entries: UiLogEntry[] = [
      {
        seq: ++this.logSeqCounter,
        turn: state.turnNumber,
        actor,
        text
      }
    ];
    if (state.winner !== null) {
      entries.push({
        seq: ++this.logSeqCounter,
        turn: state.turnNumber,
        actor: 'SYSTEM',
        text: `Match ended: ${state.winner === 'p1' ? 'You won' : state.winner === 'p2' ? 'AI won' : 'Draw'} (${state.winReason}).`
      });
    }
    return entries;
  }

  private playMoveSound(move: Move, nextState: MatchState, hasExplosion = false): void {
    if (nextState.winner !== null) {
      soundManager.play('sfx-victory');
      return;
    }
    if (hasExplosion) {
      soundManager.play('sfx-explosion');
    }
    switch (move.type) {
      case 'ROLL_DICE':
        soundManager.play('sfx-dice-roll');
        break;
      case 'INVOKE_HERO':
      case 'REPAIR_COLUMN':
      case 'ACTIVATE_POWER_AREA_CARD':
      case 'ACTIVATE_HERO_SKILL':
      case 'ACTIVATE_MAP_PATH':
      case 'ACTIVATE_ARK_ALIGNER':
      case 'RESOLVE_PENDING_PROMPT':
        soundManager.play('sfx-invoke');
        break;
      case 'DECLARE_ATTACK':
        soundManager.play('sfx-attack');
        break;
      case 'ADVANCE_PHASE':
      case 'PASS_PRIORITY':
        if (!hasExplosion) soundManager.play('sfx-phase');
        break;
      default:
        break;
    }
  }

  dispose(): void {
    this.clearAiTimer();
    this.clearIntroTimer();
    this.clearAiCalloutTimer();
    this.pendingNextAiDelayMs = null;
    soundManager.setMusicContext('MENU');
    this.pendingDropPowerSlot = null;
    this.listeners.clear();
  }
}
