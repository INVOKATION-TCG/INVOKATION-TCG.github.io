import { getCardDefinition, type MapPathId } from '@invokation/engine';
import { useEffect, useRef, useState } from 'preact/hooks';
import { HERO_MAP_FILENAME, getCardArtworkUrl } from '../arena/assets.js';
import { EN_MESSAGES } from '../i18n/en.js';
import type { ClientSnapshot, MatchController } from '../state/types.js';

interface HeroMapWheelOverlayProps {
  snapshot: ClientSnapshot;
  controller: MatchController;
}

interface QuadrantMeta {
  id: MapPathId;
  code: 'q1' | 'q2' | 'q3' | 'q4';
  hemisphere: 'ARK' | 'DECK';
  themeClass: string;
  svgPath: string;
  labelX: number;
  labelY: number;
}

const QUADRANTS: Record<MapPathId, QuadrantMeta> = {
  HERALD: {
    id: 'HERALD',
    code: 'q3',
    hemisphere: 'ARK',
    themeClass: 'is-herald',
    svgPath: 'M 0 0 L -100 0 A 100 100 0 0 1 0 -100 Z',
    labelX: -48,
    labelY: -48
  },
  MAGE: {
    id: 'MAGE',
    code: 'q4',
    hemisphere: 'ARK',
    themeClass: 'is-mage',
    svgPath: 'M 0 0 L 0 -100 A 100 100 0 0 1 100 0 Z',
    labelX: 48,
    labelY: -48
  },
  MERCHANT: {
    id: 'MERCHANT',
    code: 'q2',
    hemisphere: 'DECK',
    themeClass: 'is-merchant',
    svgPath: 'M 0 0 L 0 100 A 100 100 0 0 1 -100 0 Z',
    labelX: -48,
    labelY: 48
  },
  WARRIOR: {
    id: 'WARRIOR',
    code: 'q1',
    hemisphere: 'DECK',
    themeClass: 'is-warrior',
    svgPath: 'M 0 0 L 100 0 A 100 100 0 0 1 0 100 Z',
    labelX: 48,
    labelY: 48
  }
};

export function HeroMapWheelOverlay({ snapshot, controller }: HeroMapWheelOverlayProps) {
  const view = snapshot.humanView;
  const armedRef = useRef(false);
  const wasOpenRef = useRef(false);
  const [hoveredPath, setHoveredPath] = useState<MapPathId | null>(null);

  if (snapshot.inspectedMap && !wasOpenRef.current) {
    armedRef.current = false;
  }
  wasOpenRef.current = snapshot.inspectedMap;

  useEffect(() => {
    if (!snapshot.inspectedMap) {
      setHoveredPath(null);
      return;
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        controller.inspectCard(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [snapshot.inspectedMap, controller]);

  if (!snapshot.inspectedMap || !view) return null;

  const owner = snapshot.inspectedMapOwner;
  const isHuman = owner === 'p1';
  const usedMap = isHuman ? view.self.mapUsedPaths : view.opponent.mapUsedPaths;
  const remainingCount = (Object.values(usedMap) as boolean[]).filter((u) => !u).length;
  const colsEmpty = isHuman && view.self.columns.every((c) => c.cards.length === 0);

  const eligibleCounts: Record<MapPathId, number | null> = isHuman
    ? {
        WARRIOR: view.self.deck.filter((id) => {
          const d =
            view.searchableDeckCards[id] &&
            getCardDefinition(view.searchableDeckCards[id]!.definitionCode);
          return Boolean(d && d.category === 'HERO' && d.level !== null && d.level <= 4);
        }).length,
        MERCHANT: view.self.deck.filter((id) => {
          const d =
            view.searchableDeckCards[id] &&
            getCardDefinition(view.searchableDeckCards[id]!.definitionCode);
          return Boolean(d && (d.category === 'POWER_UP' || d.category === 'ALIGNER'));
        }).length,
        HERALD: view.self.ark.filter((id) => {
          const d = view.visibleCards[id] && getCardDefinition(view.visibleCards[id]!.definitionCode);
          return Boolean(d && d.category === 'HERO');
        }).length,
        MAGE: view.self.ark.length
      }
    : {
        WARRIOR: null,
        MERCHANT: null,
        HERALD: null,
        MAGE: null
      };

  const canUseMap = new Set<MapPathId>();
  if (isHuman) {
    for (const d of snapshot.humanLegalMoves) {
      if (d.move.type === 'ACTIVATE_MAP_PATH') {
        canUseMap.add(d.move.pathId);
      }
    }
  }

  const closeWheel = () => controller.inspectCard(null);

  const getPathStatus = (id: MapPathId) => {
    const isUsed = usedMap[id];
    const canUse = canUseMap.has(id);
    const count = eligibleCounts[id];
    let badgeText: string = EN_MESSAGES.mapLockedLabel;
    if (isUsed) {
      badgeText = EN_MESSAGES.mapUsedLabel;
    } else if (!isHuman) {
      badgeText = EN_MESSAGES.mapReadyLabel;
    } else if (canUse && count !== null) {
      badgeText = `${count} eligible`;
    } else if (count === 0) {
      badgeText = EN_MESSAGES.mapEmptyLabel;
    } else if (count !== null) {
      badgeText = `${count} · ${EN_MESSAGES.mapLockedLabel}`;
    }
    return { isUsed, canUse, badgeText };
  };

  const renderQuadrantCard = (id: MapPathId) => {
    const meta = QUADRANTS[id];
    const copy = EN_MESSAGES.mapPaths[id];
    const { isUsed, canUse, badgeText } = getPathStatus(id);
    const isHovered = hoveredPath === id;
    return (
      <button
        key={id}
        type="button"
        class={`map-quad-btn ${meta.themeClass} ${canUse ? 'is-ready' : ''} ${isUsed ? 'is-used' : ''} ${isHovered ? 'is-hovered' : ''}`}
        disabled={!canUse}
        onMouseEnter={() => setHoveredPath(id)}
        onMouseLeave={() => setHoveredPath((curr) => (curr === id ? null : curr))}
        onFocus={() => setHoveredPath(id)}
        onBlur={() => setHoveredPath((curr) => (curr === id ? null : curr))}
        onClick={() => controller.selectMapPath(id)}
      >
        <div class="map-quad-head">
          <strong>{copy.title}</strong>
          <span class="map-quad-code">{meta.code.toUpperCase()}</span>
        </div>
        <p class="map-quad-desc">{copy.desc}</p>
        <span class="map-quad-status">
          {isUsed ? '✕ ' : ''}
          {badgeText}
        </span>
      </button>
    );
  };

  return (
    <div
      class="map-wheel-backdrop"
      onPointerDownCapture={() => {
        armedRef.current = true;
      }}
      onClickCapture={(e) => {
        if (!armedRef.current && e.detail !== 0) {
          e.preventDefault();
          e.stopPropagation();
        }
      }}
      onClick={() => closeWheel()}
    >
      <div
        class="map-wheel-panel"
        role="dialog"
        aria-modal="true"
        aria-labelledby="map-wheel-title"
        onClick={(e) => e.stopPropagation()}
      >
        <header class="map-wheel-header">
          <div>
            <h2 id="map-wheel-title">
              {isHuman ? EN_MESSAGES.heroMapTitle : EN_MESSAGES.aiHeroMapTitle}
            </h2>
            <p class="map-wheel-sub">
              {isHuman ? `${remainingCount}/4 remaining` : EN_MESSAGES.mapAiReadOnlyHint}
            </p>
          </div>
          <div class="map-wheel-badges">
            <span class="zone-badge">{remainingCount}/4</span>
            {colsEmpty && canUseMap.size > 0 && (
              <span class="map-double-badge">{EN_MESSAGES.mapDoubleTurnBadge}</span>
            )}
          </div>
        </header>

        <div class="map-hemisphere-tag is-ark">{EN_MESSAGES.mapHemisphereArk}</div>

        <div class="map-wheel-grid">
          <div class="map-wheel-col">
            {renderQuadrantCard('HERALD')}
            {renderQuadrantCard('MERCHANT')}
          </div>

          <div class="map-wheel-center">
            <div class="map-wheel-disc">
              <img
                src={getCardArtworkUrl(HERO_MAP_FILENAME)}
                alt={EN_MESSAGES.heroMapTitle}
                class="map-wheel-disc-img"
                decoding="async"
              />
              <svg
                class="map-wheel-svg"
                viewBox="-100 -100 200 200"
                aria-hidden={!isHuman}
              >
                {(['HERALD', 'MAGE', 'MERCHANT', 'WARRIOR'] as MapPathId[]).map((id) => {
                  const meta = QUADRANTS[id];
                  const { isUsed, canUse } = getPathStatus(id);
                  const isHovered = hoveredPath === id;
                  return (
                    <g key={id}>
                      <path
                        d={meta.svgPath}
                        class={`map-wheel-wedge ${meta.themeClass} ${canUse ? 'is-ready' : ''} ${isUsed ? 'is-used' : ''} ${isHovered ? 'is-hovered' : ''}`}
                        onMouseEnter={() => setHoveredPath(id)}
                        onMouseLeave={() => setHoveredPath((curr) => (curr === id ? null : curr))}
                        onClick={() => {
                          if (canUse) controller.selectMapPath(id);
                        }}
                      />
                      {isUsed && (
                        <text
                          x={meta.labelX}
                          y={meta.labelY}
                          text-anchor="middle"
                          dominant-baseline="central"
                          fill="#f87171"
                          font-size="28"
                          font-weight="900"
                          pointer-events="none"
                        >
                          ✕
                        </text>
                      )}
                    </g>
                  );
                })}
                <line x1="-100" y1="0" x2="100" y2="0" class="map-wheel-axis" />
                <line x1="0" y1="-100" x2="0" y2="100" class="map-wheel-axis" />
                <circle
                  cx="0"
                  cy="0"
                  r="21"
                  class={`map-wheel-sun-ring ${colsEmpty && canUseMap.size > 0 ? 'is-double' : ''}`}
                />
              </svg>
            </div>
          </div>

          <div class="map-wheel-col">
            {renderQuadrantCard('MAGE')}
            {renderQuadrantCard('WARRIOR')}
          </div>
        </div>

        <div class="map-hemisphere-tag is-deck">{EN_MESSAGES.mapHemisphereDeck}</div>

        <div class="map-wheel-footer">
          <button type="button" class="ghost-btn" autofocus onClick={() => closeWheel()}>
            {EN_MESSAGES.close}
          </button>
        </div>
      </div>
    </div>
  );
}
