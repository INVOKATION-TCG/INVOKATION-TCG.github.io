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
  p2HandFan: Point2D;
}

/**
 * Projects a logical board coordinate onto a top-down tilted (2.5D) trapezoid plane.
 */
export function project25D(logicalX: number, logicalY: number): { x: number; y: number; scale: number } {
  const minY = 30;
  const maxY = 540;
  const t = Math.max(0, Math.min(1, (logicalY - minY) / (maxY - minY)));
  const scale = 0.86 + t * 0.28;
  const vanishFactor = 0.84 + t * 0.16;
  const centerX = STAGE_WIDTH / 2;
  const x = centerX + (logicalX - centerX) * vanishFactor;
  const y = minY + Math.pow(t, 1.05) * (maxY - minY);
  return { x, y, scale };
}

/**
 * Enlarged Colosseum Arena layout taking advantage of cropped face-up card art
 * and moving Opponent Hand to a compact top-left fan indicator.
 */
export function computeArenaLayout(): ArenaZoneLayout {
  const baseW = 124;
  const baseH = 126;
  const deckW = 88;
  const deckH = 124;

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

  const makeDeckSlot = (lx: number, ly: number, sizeMul = 1): ProjectedSlot => {
    const p = project25D(lx, ly);
    return {
      x: p.x,
      y: p.y,
      scale: p.scale * sizeMul,
      width: deckW * p.scale * sizeMul,
      height: deckH * p.scale * sizeMul
    };
  };

  const p2Cols: [ProjectedSlot, ProjectedSlot, ProjectedSlot] = [
    makeSlot(435, 98),
    makeSlot(640, 98),
    makeSlot(845, 98)
  ];

  const p1Cols: [ProjectedSlot, ProjectedSlot, ProjectedSlot] = [
    makeSlot(435, 378),
    makeSlot(640, 378),
    makeSlot(845, 378)
  ];

  const powerArea: [ProjectedSlot, ProjectedSlot] = [
    makeSlot(535, 234, 0.96),
    makeSlot(745, 234, 0.96)
  ];

  return {
    columns: {
      p1: p1Cols,
      p2: p2Cols
    },
    powerArea,
    decks: {
      p1: makeDeckSlot(205, 422, 0.94),
      p2: makeDeckSlot(1055, 112, 0.94)
    },
    arks: {
      p2: makeSlot(272, 108, 0.84),
      p1: makeSlot(1078, 438, 0.88)
    },
    maps: {
      p2: makeSlot(255, 245, 1.15),
      p1: makeSlot(1025, 285, 1.22)
    },
    diceArea: makeSlot(640, 500, 0.95),
    handCardSize: { width: 132, height: 136 },
    p1HandY: 636,
    p2HandY: 122,
    p2HandFan: { x: 112, y: 122 }
  };
}

export function getColumnLabel(idx: ColumnIndex): string {
  return `Col ${idx + 1}`;
}

export function getPowerSlotLabel(idx: PowerSlotIndex): string {
  return `Power Slot ${idx + 1}`;
}
