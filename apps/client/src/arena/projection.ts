import type { ColumnIndex, PlayerId, PowerSlotIndex } from '@invokation/engine';

export const STAGE_WIDTH = 1280;
export const STAGE_HEIGHT = 720;

export interface Point2D {
  x: number;
  y: number;
}

export interface ProjectedSlot {
  x: number;
  y: number;
  scale: number;
  width: number;
  height: number;
}

export interface ArenaZoneLayout {
  columns: Record<PlayerId, [ProjectedSlot, ProjectedSlot, ProjectedSlot]>;
  powerArea: [ProjectedSlot, ProjectedSlot];
  decks: Record<PlayerId, ProjectedSlot>;
  arks: Record<PlayerId, ProjectedSlot>;
  maps: Record<PlayerId, ProjectedSlot>;
  diceArea: ProjectedSlot;
  handCardSize: { width: number; height: number };
  p1HandY: number;
  p2HandY: number;
}

/**
 * Projects a logical board coordinate onto a top-down tilted (2.5D) trapezoid plane.
 * Higher Y (closer to player bottom) scales up; lower Y (opponent back row) tapers toward center X.
 */
export function project25D(logicalX: number, logicalY: number): { x: number; y: number; scale: number } {
  const minY = 95;
  const maxY = 580;
  const t = Math.max(0, Math.min(1, (logicalY - minY) / (maxY - minY)));
  const scale = 0.74 + t * 0.28;
  const vanishFactor = 0.78 + t * 0.22;
  const centerX = STAGE_WIDTH / 2;
  const x = centerX + (logicalX - centerX) * vanishFactor;
  const y = minY + Math.pow(t, 1.06) * (maxY - minY);
  return { x, y, scale };
}

/**
 * Arena layout matching the official Colosseum diagram:
 * - Bottom (Player): Deck bottom-left, 3 Columns center, Dice Area below Columns, Map right, Ark bottom-right
 * - Center: 2-slot Power Area
 * - Top (Opponent, mirrored): Ark top-left, Map below Ark (left of Columns), 3 Columns center, Deck top-right
 */
export function computeArenaLayout(): ArenaZoneLayout {
  const baseW = 102;
  const baseH = 136;

  const makeSlot = (lx: number, ly: number, sizeMul = 1): ProjectedSlot => {
    const p = project25D(lx, ly);
    return {
      x: p.x,
      y: p.y,
      scale: p.scale * sizeMul,
      width: baseW * p.scale * sizeMul,
      height: baseH * p.scale * sizeMul
    };
  };

  const p2Cols: [ProjectedSlot, ProjectedSlot, ProjectedSlot] = [
    makeSlot(470, 175),
    makeSlot(640, 175),
    makeSlot(810, 175)
  ];

  const p1Cols: [ProjectedSlot, ProjectedSlot, ProjectedSlot] = [
    makeSlot(470, 405),
    makeSlot(640, 405),
    makeSlot(810, 405)
  ];

  const powerArea: [ProjectedSlot, ProjectedSlot] = [
    makeSlot(555, 286, 0.96),
    makeSlot(725, 286, 0.96)
  ];

  return {
    columns: {
      p1: p1Cols,
      p2: p2Cols
    },
    powerArea,
    decks: {
      p1: makeSlot(215, 458, 0.92),
      p2: makeSlot(1035, 145, 0.92)
    },
    arks: {
      p2: makeSlot(245, 145, 0.88),
      p1: makeSlot(1035, 488, 0.88)
    },
    maps: {
      p2: makeSlot(265, 245, 0.88),
      p1: makeSlot(1015, 372, 0.9)
    },
    diceArea: makeSlot(640, 520, 0.95),
    handCardSize: { width: 80, height: 112 },
    p1HandY: 646,
    p2HandY: 54
  };
}

export function getColumnLabel(idx: ColumnIndex): string {
  return `Col ${idx + 1}`;
}

export function getPowerSlotLabel(idx: PowerSlotIndex): string {
  return `Power Slot ${idx + 1}`;
}
