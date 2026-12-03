import type {
  ColumnIndex,
  LegalMoveDescriptor,
  MapPathId,
  Move,
  PlayerView,
  PowerSlotIndex
} from '@invokation/engine';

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
      stepBackState?: InteractionSelectionState;
    }
  | {
      kind: 'SELECT_EFFECT_TARGET';
      cardInstanceId: string;
      title?: string;
      subtitle?: string;
      options: LegalMoveDescriptor[];
      stepBackState?: InteractionSelectionState;
    }
  | { kind: 'DISCARD_TO_LIMIT'; requiredCount: number; selectedIds: string[] }
  | { kind: 'INSPECT_ZONE'; title: string; cardInstanceIds: string[] };

export interface UiLogEntry {
  seq: number;
  turn: number;
  text: string;
  actor: 'p1' | 'p2' | 'SYSTEM';
}

export interface ScreenAnchor {
  x: number;
  y: number;
}

export interface ClientSnapshot {
  screen: 'MENU' | 'MATCH';
  humanView: PlayerView | null;
  humanLegalMoves: LegalMoveDescriptor[];
  inspectedCardId: string | null;
  inspectedAnchor: ScreenAnchor | null;
  selection: InteractionSelectionState;
  aiThinking: boolean;
  bluffEnabled: boolean;
  selectedPlayerDeckId: string;
  selectedAiDeckId: string;
  log: UiLogEntry[];
  errorMessage: string | null;
}

export interface MatchController {
  getSnapshot(): ClientSnapshot;
  subscribe(listener: (snapshot: ClientSnapshot) => void): () => void;
  setDeckSelection(playerDeckId: string, aiDeckId: string): void;
  startMatch(seed?: number): void;
  returnToMenu(): void;
  toggleBluffMode(): void;
  inspectCard(cardInstanceId: string | null, anchor?: ScreenAnchor | null): void;
  openZoneInspector(title: string, cardInstanceIds: string[]): void;
  pickCardFromPool(cardInstanceId: string): void;
  chooseEffectOption(option: LegalMoveDescriptor): void;
  selectCardActionKind(cardInstanceId: string, kind: 'INVOKE' | 'REPAIR' | 'ATTACK' | 'OTHER'): void;
  stepBackSelection(): void;
  cancelSelection(): void;
  selectHandOrArenaCard(cardInstanceId: string, anchor?: ScreenAnchor | null): void;
  selectColumn(columnIndex: ColumnIndex): void;
  selectPowerSlot(slotIndex: PowerSlotIndex): void;
  selectMapPath(pathId: MapPathId): void;
  toggleDiscardCard(cardInstanceId: string): void;
  confirmDiscard(): void;
  dispatchExplicitMove(move: Move): void;
  rollDice(): void;
  advancePhase(): void;
  passPriority(): void;
  dispose(): void;
}
