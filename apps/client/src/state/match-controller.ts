import {
  applyMove,
  chooseAIMove,
  createMatch,
  getCardDefinition,
  getDeckRecipe,
  getLegalMoves,
  getPlayerView,
  type ColumnIndex,
  type MapPathId,
  type MatchState,
  type Move,
  type PowerSlotIndex
} from '@invokation/engine';
import { soundManager } from '../audio/sound-manager.js';
import type {
  ClientSnapshot,
  InteractionSelectionState,
  MatchController,
  ScreenAnchor,
  UiLogEntry
} from './types.js';

export type { ClientSnapshot, InteractionSelectionState, MatchController, UiLogEntry };

const AI_STEP_DELAY_MS = 420;

export class ClientMatchController implements MatchController {
  private matchState: MatchState | null = null;
  private snapshot: ClientSnapshot;
  private listeners = new Set<(snapshot: ClientSnapshot) => void>();
  private aiTimer: ReturnType<typeof setTimeout> | null = null;
  private logSeqCounter = 0;
  private readonly aiDelayMs: number;

  constructor(options?: { aiDelayMs?: number }) {
    this.aiDelayMs = options?.aiDelayMs ?? AI_STEP_DELAY_MS;
    this.snapshot = {
      screen: 'MENU',
      humanView: null,
      humanLegalMoves: [],
      inspectedCardId: null,
      inspectedAnchor: null,
      selection: { kind: 'IDLE' },
      aiThinking: false,
      bluffEnabled: true,
      selectedPlayerDeckId: 'gladiators-heart-alpha',
      selectedAiDeckId: 'mages-wisdom-alpha',
      log: [],
      errorMessage: null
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

  setDeckSelection(playerDeckId: string, aiDeckId: string): void {
    this.emit({ selectedPlayerDeckId: playerDeckId, selectedAiDeckId: aiDeckId });
  }

  startMatch(seed = Date.now() & 0x7fffffff): void {
    this.clearAiTimer();
    this.logSeqCounter = 0;
    const p1Deck = getDeckRecipe(this.snapshot.selectedPlayerDeckId);
    const p2Deck = getDeckRecipe(this.snapshot.selectedAiDeckId);
    const state = createMatch({
      seed,
      p1Deck,
      p2Deck,
      bluffMode: { p1: this.snapshot.bluffEnabled, p2: false }
    });
    this.matchState = state;
    this.syncFromMatchState(null, { kind: 'IDLE' }, [
      {
        seq: ++this.logSeqCounter,
        turn: state.turnNumber,
        text: `Challenge started: ${p1Deck.name} vs ${p2Deck.name} (${state.turnPlayer === 'p1' ? 'You go first' : 'AI goes first'}).`,
        actor: 'SYSTEM'
      }
    ]);
    soundManager.startAmbientBgm();
    this.scheduleAiIfNeeded();
  }

  returnToMenu(): void {
    this.clearAiTimer();
    soundManager.stopAmbientBgm();
    this.matchState = null;
    this.emit({
      screen: 'MENU',
      humanView: null,
      humanLegalMoves: [],
      inspectedCardId: null,
      inspectedAnchor: null,
      selection: { kind: 'IDLE' },
      aiThinking: false,
      log: [],
      errorMessage: null
    });
  }

  toggleBluffMode(): void {
    const nextEnabled = !this.snapshot.bluffEnabled;
    if (!this.matchState) {
      this.emit({ bluffEnabled: nextEnabled });
      return;
    }
    this.applyHumanOrSystemMove('p1', { type: 'SET_BLUFF_MODE', enabled: nextEnabled });
  }

  inspectCard(cardInstanceId: string | null, anchor: ScreenAnchor | null = null): void {
    this.emit({
      inspectedCardId: cardInstanceId,
      inspectedAnchor: cardInstanceId ? anchor : null
    });
  }

  openZoneInspector(title: string, cardInstanceIds: string[]): void {
    if (cardInstanceIds.length === 0) return;
    this.emit({
      selection: { kind: 'INSPECT_ZONE', title, cardInstanceIds }
    });
  }

  cancelSelection(): void {
    if (this.snapshot.selection.kind === 'DISCARD_TO_LIMIT') return;
    this.emit({ selection: { kind: 'IDLE' }, errorMessage: null });
  }

  selectHandOrArenaCard(cardInstanceId: string, anchor?: ScreenAnchor | null): void {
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

    // When tapped directly on the Arena/Hand (anchor provided), zoom card in-place
    if (anchor && view.visibleCards[cardInstanceId]) {
      soundManager.play('sfx-card-tap');
      this.emit({
        inspectedCardId: cardInstanceId,
        inspectedAnchor: anchor,
        errorMessage: null
      });
      return;
    }

    // Always update Card Inspector if visible
    if (view.visibleCards[cardInstanceId]) {
      this.emit({ inspectedCardId: cardInstanceId, inspectedAnchor: null, errorMessage: null });
    }

    // Find legal moves originating from this card
    const matching = this.snapshot.humanLegalMoves.filter((d) => {
      const m = d.move;
      if (m.type === 'INVOKE_HERO' || m.type === 'REPAIR_COLUMN') {
        return m.cardInstanceId === cardInstanceId;
      }
      if (m.type === 'ACTIVATE_HERO_SKILL' || m.type === 'ACTIVATE_POWER_AREA_CARD') {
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
      this.emit({
        selection: { kind: 'CHOOSE_CARD_ACTION', cardInstanceId, options: matching }
      });
      return;
    }

    if (invokeMoves.length > 0) {
      const validColumns = invokeMoves.map(
        (d) => (d.move as Extract<Move, { type: 'INVOKE_HERO' }>).columnIndex
      );
      this.emit({
        selection: { kind: 'SELECT_COLUMN', cardInstanceId, validColumns, mode: 'INVOKE' }
      });
      return;
    }

    if (repairMoves.length > 0) {
      const validColumns = repairMoves.map(
        (d) => (d.move as Extract<Move, { type: 'REPAIR_COLUMN' }>).columnIndex
      );
      this.emit({
        selection: { kind: 'SELECT_COLUMN', cardInstanceId, validColumns, mode: 'REPAIR' }
      });
      return;
    }

    if (attackMoves.length > 0) {
      const validTargetIds = attackMoves.map(
        (d) => (d.move as Extract<Move, { type: 'DECLARE_ATTACK' }>).targetInstanceId
      );
      this.emit({
        selection: { kind: 'SELECT_ATTACK_TARGET', attackerInstanceId: cardInstanceId, validTargetIds }
      });
      return;
    }

    if (otherMoves.length === 1) {
      const only = otherMoves[0]!.move;
      if (only.type === 'ACTIVATE_POWER_AREA_CARD' && !this.matchState.sequence.active) {
        const inst = view.visibleCards[cardInstanceId];
        const def = inst ? getCardDefinition(inst.definitionCode) : null;
        // Let user pick Slot 0 or Slot 1 if non-permanent or no active permanent
        if (def && !def.isPermanent) {
          this.emit({
            selection: {
              kind: 'SELECT_POWER_SLOT',
              cardInstanceId,
              validSlots: [0, 1],
              options: otherMoves
            }
          });
          return;
        }
      }
      this.dispatchExplicitMove(only);
      return;
    }

    this.emit({
      selection: { kind: 'SELECT_EFFECT_TARGET', cardInstanceId, options: otherMoves }
    });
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
    const mapMoves = this.snapshot.humanLegalMoves.filter(
      (d) => d.move.type === 'ACTIVATE_MAP_PATH' && d.move.pathId === pathId
    );
    if (mapMoves.length === 0) return;
    if (mapMoves.length === 1) {
      this.dispatchExplicitMove(mapMoves[0]!.move);
    } else {
      this.emit({
        selection: { kind: 'SELECT_EFFECT_TARGET', cardInstanceId: 'MAP', options: mapMoves }
      });
    }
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
    try {
      const prevLogLen = this.matchState.log.length;
      const nextState = applyMove(this.matchState, playerId, move);
      this.matchState = nextState;

      const newEntries = this.describeRecentMoves(nextState, prevLogLen, playerId, move);
      const nextSelection = this.computeDefaultSelection(nextState);
      this.playMoveSound(move, nextState);
      this.syncFromMatchState(null, nextSelection, [...this.snapshot.log, ...newEntries]);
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
    return { kind: 'IDLE' };
  }

  private syncFromMatchState(
    errorMessage: string | null,
    selection: InteractionSelectionState,
    log: UiLogEntry[]
  ): void {
    if (!this.matchState) return;
    const humanView = getPlayerView(this.matchState, 'p1');
    const humanLegalMoves = getLegalMoves(this.matchState, 'p1');
    const actor = this.getActiveActor(this.matchState);
    const aiThinking = this.matchState.winner === null && actor === 'p2';

    this.emit({
      screen: 'MATCH',
      humanView,
      humanLegalMoves,
      inspectedCardId: null,
      inspectedAnchor: null,
      selection,
      aiThinking,
      bluffEnabled: this.matchState.bluffMode.p1,
      log: log.slice(-60),
      errorMessage
    });
  }

  private getActiveActor(state: MatchState): 'p1' | 'p2' {
    return state.priority.kind === 'NONE' ? state.turnPlayer : state.priority.holder;
  }

  private scheduleAiIfNeeded(): void {
    this.clearAiTimer();
    if (!this.matchState || this.matchState.winner !== null) return;
    const actor = this.getActiveActor(this.matchState);
    if (actor !== 'p2') return;

    if (this.aiDelayMs <= 0) {
      this.stepAiOnce();
      return;
    }

    this.aiTimer = setTimeout(() => {
      this.aiTimer = null;
      this.stepAiOnce();
    }, this.aiDelayMs);
  }

  stepAiOnce(): void {
    if (!this.matchState || this.matchState.winner !== null) return;
    const actor = this.getActiveActor(this.matchState);
    if (actor !== 'p2') return;
    const aiView = getPlayerView(this.matchState, 'p2');
    const move = chooseAIMove(aiView);
    this.applyHumanOrSystemMove('p2', move);
  }

  private clearAiTimer(): void {
    if (this.aiTimer !== null) {
      clearTimeout(this.aiTimer);
      this.aiTimer = null;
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

  private playMoveSound(move: Move, nextState: MatchState): void {
    if (nextState.winner !== null) {
      soundManager.play('sfx-victory');
      return;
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
        soundManager.play('sfx-invoke');
        break;
      case 'DECLARE_ATTACK':
        soundManager.play('sfx-attack');
        break;
      case 'ADVANCE_PHASE':
      case 'PASS_PRIORITY':
        soundManager.play('sfx-phase');
        break;
      default:
        break;
    }
  }

  dispose(): void {
    this.clearAiTimer();
    soundManager.stopAmbientBgm();
    this.listeners.clear();
  }
}
