import type { CardInstance, LegalMoveDescriptor, MapPathId, PlayerView } from '@invokation/engine';
import type { InteractionSelectionState } from '../../002-arena-ui/contracts/client-controller.js';

/**
 * Engine PlayerView extension exposing own searchable Deck instances without
 * leaking draw order or opponent hidden cards (`Rulebook 10.1.2: ADD`).
 */
export interface PlayerViewSearchExtension extends PlayerView {
  searchableDeckCards: Record<string, CardInstance>;
}

/**
 * Canonical quadrant metadata for The Hero's Map (`MAWIIT0035.png`, Rulebook 2.4).
 */
export interface MapPathMetadata {
  pathId: MapPathId;
  quadrantCode: 'q1' | 'q2' | 'q3' | 'q4';
  sourceZone: 'DECK' | 'ARK';
  visualPosition: 'bottom-right' | 'bottom-left' | 'top-left' | 'top-right';
  summary: string;
}

/**
 * Client two-step visual card-pool selection modal contract.
 */
export interface CardPoolSelectionState {
  kind: 'SELECT_CARD_POOL';
  title: string;
  subtitle: string;
  sourceZone: 'DECK' | 'ARK' | 'HAND';
  cardInstanceIds: string[];
  optionsByCardId: Record<string, LegalMoveDescriptor[]>;
  stepBackState?: InteractionSelectionState;
}
