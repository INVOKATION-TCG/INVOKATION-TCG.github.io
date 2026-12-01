import { useEffect } from 'preact/hooks';
import { EN_MESSAGES } from '../i18n/en.js';
import type { ClientSnapshot, MatchController } from '../state/types.js';
import { CardFace } from './CardFace.js';

interface ZoomedCardOverlayProps {
  snapshot: ClientSnapshot;
  controller: MatchController;
}

export function ZoomedCardOverlay({ snapshot, controller }: ZoomedCardOverlayProps) {
  const cardId = snapshot.inspectedCardId;
  const view = snapshot.humanView;

  useEffect(() => {
    if (!cardId) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        controller.inspectCard(null);
        controller.cancelSelection();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [cardId, controller]);

  if (!cardId || !view) return null;
  const inst = view.visibleCards[cardId];
  if (!inst) return null;

  // Find direct legal moves for this card so player can act right from the zoomed card
  const cardActions = snapshot.humanLegalMoves.filter((d) => {
    const m = d.move;
    if (m.type === 'INVOKE_HERO' || m.type === 'REPAIR_COLUMN') {
      return m.cardInstanceId === cardId;
    }
    if (m.type === 'ACTIVATE_HERO_SKILL' || m.type === 'ACTIVATE_POWER_AREA_CARD') {
      return m.cardInstanceId === cardId;
    }
    if (m.type === 'DECLARE_ATTACK') {
      return m.attackerInstanceId === cardId;
    }
    return false;
  });

  // Position zoomed card near its screen anchor, clamped inside safe viewport margins
  const vw = typeof window !== 'undefined' ? window.innerWidth : 844;
  const vh = typeof window !== 'undefined' ? window.innerHeight : 390;
  const cardHeight = Math.min(vh * 0.86, 440);
  const cardWidth = cardHeight * (1343 / 1875);

  const anchor = snapshot.inspectedAnchor ?? { x: vw / 2, y: vh / 2 };
  const margin = 16;
  const clampedX = Math.max(
    cardWidth / 2 + margin,
    Math.min(vw - cardWidth / 2 - margin, anchor.x)
  );
  const clampedY = Math.max(
    cardHeight / 2 + margin,
    Math.min(vh - cardHeight / 2 - margin, anchor.y)
  );

  // Place action buttons to the right (or left if near right edge)
  const actionsOnLeft = clampedX > vw * 0.62;

  return (
    <div
      class="zoom-backdrop"
      onClick={() => {
        controller.inspectCard(null);
      }}
    >
      <div
        class={`zoom-stage ${actionsOnLeft ? 'actions-left' : 'actions-right'}`}
        style={{
          left: `${clampedX}px`,
          top: `${clampedY}px`
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div
          class="zoom-card-frame"
          style={{
            width: `${cardWidth}px`,
            height: `${cardHeight}px`
          }}
          onClick={() => controller.inspectCard(null)}
        >
          <CardFace instance={inst} view={view} />
        </div>

        {cardActions.length > 0 && snapshot.selection.kind === 'IDLE' && (
          <div class="zoom-actions">
            <button
              type="button"
              class="primary-btn"
              onClick={() => {
                controller.inspectCard(null);
                controller.selectHandOrArenaCard(cardId);
              }}
            >
              Use Card ({cardActions.length})
            </button>
            <button
              type="button"
              class="ghost-btn"
              onClick={() => controller.inspectCard(null)}
            >
              {EN_MESSAGES.close}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
