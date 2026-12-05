import { useEffect, useRef, useState } from 'preact/hooks';
import { HERO_MAP_FILENAME, getCardArtworkUrl } from '../arena/assets.js';
import { EN_MESSAGES } from '../i18n/en.js';
import type { ClientSnapshot, MatchController } from '../state/types.js';
import { CardFace } from './CardFace.js';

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
  const [isClosing, setIsClosing] = useState(false);

  if (lastCardIdRef.current !== activeKey) {
    lastCardIdRef.current = activeKey;
    armedRef.current = false;
    if (isClosing) {
      setIsClosing(false);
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
          class={`zoom-card-frame ${isClosing ? 'is-closing' : ''}`}
          style={{
            width: `${cardWidth}px`,
            height: `${cardHeight}px`,
            '--hero-dx': `${heroDx}px`,
            '--hero-dy': `${heroDy}px`,
            '--hero-sx': String(heroSx),
            '--hero-sy': String(heroSy)
          } as Record<string, string>}
          onClick={() => requestAnimatedClose()}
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
