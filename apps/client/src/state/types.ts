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
  | { kind: 'CHOOSE_CARD_ACTION'; cardInstanceId: string; options: LegalMoveDescriptor[] }
  | { kind: 'SELECT_COLUMN'; cardInstanceId: string; validColumns: ColumnIndex[]; mode: 'INVOKE' | 'REPAIR' }
  | { kind: 'SELECT_POWER_SLOT'; cardInstanceId: string; validSlots: PowerSlotIndex[]; options: LegalMoveDescriptor[] }
  | { kind: 'SELECT_ATTACK_TARGET'; attackerInstanceId: string; validTargetIds: string[] }
  | { kind: 'SELECT_EFFECT_TARGET'; cardInstanceId: string; options: LegalMoveDescriptor[] }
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
