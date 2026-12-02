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
 */
export function project25D(logicalX: number, logicalY: number): { x: number; y: number; scale: number } {
  const minY = 95;
  const maxY = 580;
  const t = Math.max(0, Math.min(1, (logicalY - minY) / (maxY - minY)));
  const scale = 0.74 + t * 0.28;
  const vanishFactor = 0.78 + t * 0.22;
  const centerX = STAGE_WIDTH / 2;
  const x = centerX + (logicalX - centerX) * vanishFactor;
  const y = minY + Math.pow(t, 1.05) * (maxY - minY);
  return { x, y, scale };
}

/**
 * Colosseum Arena layout with generous vertical spacing so stacked cards,
 * Power Area, Map, Ark, Deck, and Dice Area never overlap.
 */
export function computeArenaLayout(): ArenaZoneLayout {
  const baseW = 90;
  const baseH = 122;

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
    makeSlot(475, 162),
    makeSlot(640, 162),
    makeSlot(805, 162)
  ];

  const p1Cols: [ProjectedSlot, ProjectedSlot, ProjectedSlot] = [
    makeSlot(475, 422),
    makeSlot(640, 422),
    makeSlot(805, 422)
  ];

  const powerArea: [ProjectedSlot, ProjectedSlot] = [
    makeSlot(560, 290, 0.96),
    makeSlot(720, 290, 0.96)
  ];

  return {
    columns: {
      p1: p1Cols,
      p2: p2Cols
    },
    powerArea,
    decks: {
      p1: makeSlot(215, 468, 0.94),
      p2: makeSlot(1035, 145, 0.94)
    },
    arks: {
      p2: makeSlot(235, 126, 0.86),
      p1: makeSlot(1055, 504, 0.86)
    },
    maps: {
      p2: makeSlot(278, 294, 1.32),
      p1: makeSlot(982, 326, 1.38)
    },
    diceArea: makeSlot(640, 532, 0.95),
    handCardSize: { width: 78, height: 108 },
    p1HandY: 650,
    p2HandY: 50
  };
}

export function getColumnLabel(idx: ColumnIndex): string {
  return `Col ${idx + 1}`;
}

export function getPowerSlotLabel(idx: PowerSlotIndex): string {
  return `Power Slot ${idx + 1}`;
}
