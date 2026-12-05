import type { CardInstance, ColumnIndex, PlayerId, TurnPhase } from '@invokation/engine';
import type { ClientSnapshot, MatchController } from '../../../apps/client/src/state/types.js';

/**
 * Transient battle-defeat event rendered by ArenaScene at the defeated Hero's Column.
 */
export interface BattleFallExplosionEvent {
  seq: number;
  targets: ReadonlyArray<{
    playerId: PlayerId;
    columnIndex: ColumnIndex;
    cardInstanceId: string;
  }>;
}

/**
 * Extended snapshot contract for Alpha Playtest Upgrades (`005`).
 */
export interface PlaytestSnapshotExtension extends ClientSnapshot {
  pendingExplosion: BattleFallExplosionEvent | null;
  devRevealAiHand: boolean;
  devAiHandIds: string[];
  devAiCards: Record<string, CardInstance>;
}

/**
 * Extended controller actions for read-before-confirm preview, phase confirmation modal,
 * and local VS-AI developer hand inspection.
 */
export interface PlaytestControllerActions extends MatchController {
  previewPoolCard(cardInstanceId: string | null): void;
  confirmPoolCardPreview(): void;
  requestPhaseAdvance(targetPhase?: TurnPhase): void;
  confirmPhaseAdvance(): void;
  toggleDevRevealAiHand(): void;
  openDevAiHandModal(): void;
}
