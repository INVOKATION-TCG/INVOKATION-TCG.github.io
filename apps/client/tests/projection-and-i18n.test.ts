import { getAllCardDefinitions } from '@invokation/engine';
import { describe, expect, it } from 'vitest';
import { computeArenaLayout, project25D, STAGE_HEIGHT, STAGE_WIDTH } from '../src/arena/projection.js';
import { EN_MESSAGES } from '../src/i18n/en.js';
import {
  RAW_CARD_LOCALES,
  RAW_LOCALES,
  SUPPORTED_LOCALES,
  getLocalizedCard,
  getMessages
} from '../src/i18n/index.js';

function collectLeafPaths(obj: Record<string, unknown>, prefix = ''): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(obj)) {
    const path = prefix ? `${prefix}.${k}` : k;
    if (v && typeof v === 'object' && !Array.isArray(v)) {
      Object.assign(out, collectLeafPaths(v as Record<string, unknown>, path));
    } else {
      out[path] = String(v ?? '');
    }
  }
  return out;
}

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

  it('maintains full EN / ES / IT JSON key parity and formats localized templates cleanly', () => {
    const baseLeaves = collectLeafPaths(RAW_LOCALES.en);
    const baseKeys = Object.keys(baseLeaves).sort();

    for (const loc of SUPPORTED_LOCALES) {
      const leaves = collectLeafPaths(RAW_LOCALES[loc]);
      expect(Object.keys(leaves).sort()).toEqual(baseKeys);
      for (const key of baseKeys) {
        expect(leaves[key]?.trim().length, `${loc}.${key} is empty`).toBeGreaterThan(0);
      }

      const msgs = getMessages(loc);
      expect(msgs.phases.DICE).toBeTruthy();
      expect(msgs.phaseShortLabels.BATTLE).toBeTruthy();
      expect(msgs.prompts.discardExcess(3)).toContain('3');
      expect(msgs.prompts.discardExcess(3)).not.toContain('{count}');
      expect(msgs.aiCallouts.rolledDice(4, 2)).toContain('4');
      expect(msgs.aiCallouts.rolledDice(4, 2)).toContain('2');
      expect(msgs.aiCallouts.invokedHero('Little Amazonica', 2, 1)).toContain('Little Amazonica');
    }

    expect(getMessages('es').rollDice).not.toBe(getMessages('en').rollDice);
    expect(getMessages('it').rollDice).not.toBe(getMessages('en').rollDice);
  });

  it('covers all 85 cards in ES and IT card translation files', () => {
    const allCards = getAllCardDefinitions();
    expect(allCards).toHaveLength(85);
    for (const def of allCards) {
      for (const loc of ['es', 'it'] as const) {
        const entry = RAW_CARD_LOCALES[loc][def.code];
        expect(entry, `Missing ${loc} translation for ${def.code}`).toBeDefined();
        expect(entry!.name.trim().length, `Empty ${loc} name for ${def.code}`).toBeGreaterThan(0);
        expect(entry!.text.trim().length, `Empty ${loc} text for ${def.code}`).toBeGreaterThan(0);
        expect(getLocalizedCard(def.code, loc).name).toBe(entry!.name);
      }
      expect(getLocalizedCard(def.code, 'en').name).toBe(def.name);
    }
  });
});
