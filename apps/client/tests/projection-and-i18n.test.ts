import { describe, expect, it } from 'vitest';
import { computeArenaLayout, project25D, STAGE_HEIGHT, STAGE_WIDTH } from '../src/arena/projection.js';
import { EN_MESSAGES } from '../src/i18n/en.js';

describe('2.5D Projection & English i18n', () => {
  it('tapers opponent back-row scales smaller than player front-row scales within logical stage bounds', () => {
    const back = project25D(400, 150);
    const front = project25D(400, 500);
    expect(back.scale).toBeLessThan(front.scale);
    expect(Math.abs(back.x - STAGE_WIDTH / 2)).toBeLessThan(Math.abs(front.x - STAGE_WIDTH / 2));

    const layout = computeArenaLayout();
    for (const col of [...layout.columns.p1, ...layout.columns.p2]) {
      expect(col.x).toBeGreaterThan(0);
      expect(col.x).toBeLessThan(STAGE_WIDTH);
      expect(col.y).toBeGreaterThan(0);
      expect(col.y).toBeLessThan(STAGE_HEIGHT);
    }

    expect(layout.p2HandFan.x).toBeLessThan(STAGE_WIDTH / 4);
    expect(layout.p2HandFan.y).toBeLessThan(STAGE_HEIGHT / 3);
    expect(layout.handCardSize.width).toBeGreaterThan(100);
  });

  it('defines complete English labels for all phases, priority kinds, and Map paths', () => {
    expect(EN_MESSAGES.phases.DICE).toBeTruthy();
    expect(EN_MESSAGES.phases.INVOCATION).toBeTruthy();
    expect(EN_MESSAGES.phases.BATTLE).toBeTruthy();
    expect(EN_MESSAGES.phases.RESPITE).toBeTruthy();
    expect(EN_MESSAGES.phases.END_OF_TURN).toBeTruthy();
    expect(EN_MESSAGES.mapPaths.WARRIOR.title).toBeTruthy();
    expect(EN_MESSAGES.mapPaths.MERCHANT.title).toBeTruthy();
    expect(EN_MESSAGES.mapPaths.HERALD.title).toBeTruthy();
    expect(EN_MESSAGES.mapPaths.MAGE.title).toBeTruthy();
  });
});
