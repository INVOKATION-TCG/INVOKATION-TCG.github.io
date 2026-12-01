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
  const scale = 0.76 + t * 0.28;
  const vanishFactor = 0.8 + t * 0.2;
  const centerX = STAGE_WIDTH / 2;
  const x = centerX + (logicalX - centerX) * vanishFactor;
  // Subtle perspective compression on vertical depth
  const y = minY + Math.pow(t, 1.07) * (maxY - minY);
  return { x, y, scale };
}

export function computeArenaLayout(): ArenaZoneLayout {
  const baseW = 104;
  const baseH = 144;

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

  // Opponent Columns (top row: y=185) — columns 0, 1, 2
  const p2Cols: [ProjectedSlot, ProjectedSlot, ProjectedSlot] = [
    makeSlot(470, 185),
    makeSlot(640, 185),
    makeSlot(810, 185)
  ];

  // Player Columns (bottom row: y=460) — columns 0, 1, 2
  const p1Cols: [ProjectedSlot, ProjectedSlot, ProjectedSlot] = [
    makeSlot(470, 460),
    makeSlot(640, 460),
    makeSlot(810, 460)
  ];

  // Shared 2-slot Power Area (center: y=322)
  const powerArea: [ProjectedSlot, ProjectedSlot] = [
    makeSlot(555, 322, 0.94),
    makeSlot(725, 322, 0.94)
  ];

  return {
    columns: {
      p1: p1Cols,
      p2: p2Cols
    },
    powerArea,
    decks: {
      p2: makeSlot(215, 175, 0.88),
      p1: makeSlot(1065, 470, 0.88)
    },
    arks: {
      p2: makeSlot(335, 175, 0.88),
      p1: makeSlot(950, 470, 0.88)
    },
    maps: {
      p2: makeSlot(985, 175, 0.92),
      p1: makeSlot(240, 470, 0.98)
    },
    diceArea: makeSlot(235, 322, 0.95),
    handCardSize: { width: 84, height: 118 },
    p1HandY: 642,
    p2HandY: 56
  };
}

export function getColumnLabel(idx: ColumnIndex): string {
  return `Col ${idx + 1}`;
}

export function getPowerSlotLabel(idx: PowerSlotIndex): string {
  return `Power Slot ${idx + 1}`;
}
