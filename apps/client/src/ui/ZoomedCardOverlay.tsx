import { useEffect, useRef, useState } from 'preact/hooks';
import { HERO_MAP_FILENAME, getCardArtworkUrl } from '../arena/assets.js';
import { EN_MESSAGES } from '../i18n/en.js';
import type { ClientSnapshot, MatchController } from '../state/types.js';
import { CardFace } from './CardFace.js';
import { SwipeUpHint } from './SwipeUpHint.js';

interface ZoomedCardOverlayProps {
  snapshot: ClientSnapshot;
  controller: MatchController;
}

export function ZoomedCardOverlay({ snapshot, controller }: ZoomedCardOverlayProps) {
  const cardId = snapshot.inspectedCardId;
  const isMap = snapshot.inspectedMap;
  const activeKey = isMap ? '__HERO_MAP__' : cardId;
  const view = snapshot.humanView;

  const armedRef = useRef(false);
  const lastCardIdRef = useRef<string | null>(null);
  const cardFrameRef = useRef<HTMLDivElement>(null);
  const closeTimerRef = useRef<number | null>(null);
  const dragStateRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    dragging: boolean;
  } | null>(null);
  const suppressClickRef = useRef(false);
  const [isClosing, setIsClosing] = useState(false);
  const [dragOffsetY, setDragOffsetY] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const [hasDraggedOnce, setHasDraggedOnce] = useState(false);

  if (lastCardIdRef.current !== activeKey) {
    lastCardIdRef.current = activeKey;
    armedRef.current = false;
    dragStateRef.current = null;
    suppressClickRef.current = false;
    if (isClosing) {
      setIsClosing(false);
    }
    if (dragOffsetY !== 0) {
      setDragOffsetY(0);
    }
    if (isDragging) {
      setIsDragging(false);
    }
    if (hasDraggedOnce) {
      setHasDraggedOnce(false);
    }
  }

  const finishClose = () => {
    if (closeTimerRef.current !== null) {
      window.clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
    setIsClosing(false);
    controller.inspectCard(null);
  };

  const requestAnimatedClose = () => {
    if (isClosing) return;
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) {
      finishClose();
      return;
    }
    setIsClosing(true);
    closeTimerRef.current = window.setTimeout(finishClose, 230);
  };

  useEffect(() => {
    if (closeTimerRef.current !== null) {
      window.clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
    return () => {
      if (closeTimerRef.current !== null) {
        window.clearTimeout(closeTimerRef.current);
        closeTimerRef.current = null;
      }
    };
  }, [cardId]);

  useEffect(() => {
    if (!activeKey) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        requestAnimatedClose();
        controller.cancelSelection();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeKey, controller, isClosing]);

  if (!activeKey || !view) return null;
  const inst = cardId
    ? (view.visibleCards[cardId] ?? (snapshot.devRevealAiHand ? snapshot.devAiCards[cardId] : undefined))
    : undefined;
  if (!isMap && !inst) return null;

  // Find direct legal moves for this card so player can act right from the zoomed card
  const cardActions =
    cardId && !isMap
      ? snapshot.humanLegalMoves.filter((d) => {
          const m = d.move;
          if (m.type === 'INVOKE_HERO' || m.type === 'REPAIR_COLUMN') {
            return m.cardInstanceId === cardId;
          }
          if (
            m.type === 'ACTIVATE_HERO_SKILL' ||
            m.type === 'ACTIVATE_POWER_AREA_CARD' ||
            m.type === 'ACTIVATE_ARK_ALIGNER'
          ) {
            return m.cardInstanceId === cardId;
          }
          if (m.type === 'DECLARE_ATTACK') {
            return m.attackerInstanceId === cardId;
          }
          return false;
        })
      : [];

  // Detect if card belongs to an Arena Column so player can inspect full Column Stack directly
  let columnStackInfo: { title: string; cardIds: string[] } | null = null;
  if (cardId && !isMap) {
    for (let cIdx = 0; cIdx < view.self.columns.length; cIdx++) {
      const col = view.self.columns[cIdx]!;
      if (col.cards.includes(cardId)) {
        columnStackInfo = { title: `Your Column ${cIdx + 1} Stack (${col.cards.length})`, cardIds: col.cards };
        break;
      }
    }
    if (!columnStackInfo) {
      for (let cIdx = 0; cIdx < view.opponent.columns.length; cIdx++) {
        const col = view.opponent.columns[cIdx]!;
        if (col.cards.includes(cardId)) {
          columnStackInfo = { title: `AI Column ${cIdx + 1} Stack (${col.cards.length})`, cardIds: col.cards };
          break;
        }
      }
    }
  }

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

  // Bidirectional FLIP shared-element deltas from target back to tapped source bounds
  const srcWidth = anchor.width && anchor.width > 0 ? anchor.width : cardWidth * 0.28;
  const srcHeight = anchor.height && anchor.height > 0 ? anchor.height : cardHeight * 0.28;
  const heroDx = anchor.x - clampedX;
  const heroDy = anchor.y - clampedY;
  const heroSx = Math.max(0.12, Math.min(1, srcWidth / cardWidth));
  const heroSy = Math.max(0.12, Math.min(1, srcHeight / cardHeight));

  // Place action buttons to the right (or left if near right edge)
  const actionsOnLeft = clampedX > vw * 0.62;
  const canDragToPlay = Boolean(
    snapshot.selection.kind === 'IDLE' && cardId && !isMap && cardActions.length > 0 && !isClosing
  );
  const isDragArmed = isDragging && dragOffsetY <= -65;

  const finishZoomDrag = (commit: boolean, pointerId?: number) => {
    const ds = dragStateRef.current;
    if (!ds || (pointerId !== undefined && pointerId !== ds.pointerId)) return;
    const wasDragging = ds.dragging;
    dragStateRef.current = null;
    if (wasDragging) {
      suppressClickRef.current = true;
    }
    const armed = wasDragging && dragOffsetY <= -65;
    setIsDragging(false);
    setDragOffsetY(0);
    if (commit && armed && cardId) {
      controller.playCardByDrag(cardId);
    }
  };

  return (
    <div
      class={`zoom-backdrop ${isClosing ? 'is-closing' : ''}`}
      onPointerDownCapture={() => {
        armedRef.current = true;
      }}
      onClickCapture={(e) => {
        if (!armedRef.current && e.detail !== 0) {
          e.preventDefault();
          e.stopPropagation();
        }
      }}
      onClick={() => requestAnimatedClose()}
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
          key={activeKey}
          ref={cardFrameRef}
          class={`zoom-card-frame ${isClosing ? 'is-closing' : ''} ${canDragToPlay ? 'is-draggable' : ''} ${isDragging ? 'is-dragging' : ''} ${isDragArmed ? 'is-drag-armed' : ''} ${hasDraggedOnce ? 'has-dragged' : ''}`}
          style={{
            width: `${cardWidth}px`,
            height: `${cardHeight}px`,
            transform:
              isDragging || dragOffsetY !== 0
                ? `translate3d(0, ${dragOffsetY}px, 0) scale(${isDragArmed ? 1.04 : 1})`
                : undefined,
            '--hero-dx': `${heroDx}px`,
            '--hero-dy': `${heroDy}px`,
            '--hero-sx': String(heroSx),
            '--hero-sy': String(heroSy)
          } as Record<string, string>}
          onPointerDown={(e) => {
            if (!canDragToPlay) return;
            if (e.pointerType === 'mouse' && e.button !== 0) return;
            const textBox = (e.target as HTMLElement | null)?.closest('.composed-card-text') as HTMLElement | null;
            if (textBox && textBox.scrollHeight > textBox.clientHeight + 2) return;
            dragStateRef.current = {
              pointerId: e.pointerId,
              startX: e.clientX,
              startY: e.clientY,
              dragging: false
            };
            try {
              e.currentTarget.setPointerCapture(e.pointerId);
            } catch {
              // Ignore synthetic events without active pointer capture
            }
          }}
          onPointerMove={(e) => {
            const ds = dragStateRef.current;
            if (!ds || e.pointerId !== ds.pointerId) return;
            const dx = e.clientX - ds.startX;
            const dy = e.clientY - ds.startY;
            if (!ds.dragging) {
              if (dy < -6 && Math.hypot(dx, dy) >= 10) {
                ds.dragging = true;
                setIsDragging(true);
                setHasDraggedOnce(true);
              } else {
                return;
              }
            }
            setDragOffsetY(Math.max(-150, Math.min(18, dy)));
          }}
          onPointerUp={(e) => finishZoomDrag(true, e.pointerId)}
          onPointerCancel={(e) => finishZoomDrag(false, e.pointerId)}
          onLostPointerCapture={() => finishZoomDrag(false)}
          onClick={() => {
            if (suppressClickRef.current) {
              suppressClickRef.current = false;
              return;
            }
            requestAnimatedClose();
          }}
          onAnimationEnd={(e) => {
            if (isClosing && e.target === e.currentTarget) {
              finishClose();
            }
          }}
        >
          {isMap ? (
            <div class="composed-card is-map-card">
              <img
                src={getCardArtworkUrl(HERO_MAP_FILENAME)}
                alt={EN_MESSAGES.heroMapTitle}
                class="composed-card-base"
              />
              <div class="composed-card-title">{EN_MESSAGES.heroMapTitle}</div>
              <div class="composed-card-text is-long is-map-rules">
                {EN_MESSAGES.heroMapDescription}
              </div>
              <div class="composed-card-footer">
                <span>MAWIEN0035</span>
                <span>© 2026 JUAN MANUEL RIOS</span>
              </div>
            </div>
          ) : (
            <CardFace instance={inst!} view={view} />
          )}
        </div>

        {snapshot.selection.kind === 'IDLE' && cardId && (cardActions.length > 0 || columnStackInfo !== null) && (
          <div class={`zoom-actions ${isClosing ? 'is-closing' : ''}`}>
            {cardActions.length > 0 && (
              <>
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
                <SwipeUpHint variant="zoom" label={EN_MESSAGES.swipeUpToPlay} />
              </>
            )}
            {columnStackInfo && (
              <button
                type="button"
                class="accent-btn"
                onClick={() => {
                  controller.inspectCard(null);
                  controller.openZoneInspector(columnStackInfo!.title, columnStackInfo!.cardIds);
                }}
              >
                {EN_MESSAGES.viewColumnStack} ({columnStackInfo.cardIds.length})
              </button>
            )}
            <button
              type="button"
              class="ghost-btn"
              onClick={() => requestAnimatedClose()}
            >
              {EN_MESSAGES.close}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
