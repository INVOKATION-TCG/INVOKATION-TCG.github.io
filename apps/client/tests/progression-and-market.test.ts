import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  CRAFT_CARD_ESSENCE_COST,
  DUPLICATE_ESSENCE_VALUE,
  GOLDEN_ANGLE_DEG,
  MARKET_PACKS,
  PACK_COST_AUREAS,
  STARTER_AUREAS,
  awardMatchRewards,
  claimFreeStarterPack,
  clearProgression,
  craftCard,
  isPackUnlocked,
  loadProgression,
  openSealedPack
} from '../src/state/progression.js';

function createMemoryStorage(): Storage {
  const store = new Map<string, string>();
  return {
    get length() {
      return store.size;
    },
    clear() {
      store.clear();
    },
    getItem(key: string) {
      return store.has(key) ? store.get(key)! : null;
    },
    key(index: number) {
      return Array.from(store.keys())[index] ?? null;
    },
    removeItem(key: string) {
      store.delete(key);
    },
    setItem(key: string, value: string) {
      store.set(key, value);
    }
  };
}

describe('Tree Garden Hub, XP/Aureas & Merchants Market (#12, #13)', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('starts player with basic Mages Wisdom collection, golden angle constant, and earns XP + Aureas per match', () => {
    const localStorage = createMemoryStorage();
    vi.stubGlobal('window', { localStorage });
    clearProgression();

    expect(GOLDEN_ANGLE_DEG).toBe(137.5);
    const initial = loadProgression();
    expect(initial.xp).toBe(0);
    expect(initial.aureas).toBe(STARTER_AUREAS);
    expect(Object.keys(initial.collection).length).toBeGreaterThan(10);

    const winReward = awardMatchRewards('WIN');
    expect(winReward.xpGained).toBe(120);
    expect(winReward.aureasGained).toBe(30);
    expect(loadProgression().xp).toBe(120);
    expect(loadProgression().aureas).toBe(STARTER_AUREAS + 30);
  });

  it('enforces Amazon Champion Gate until high XP or Lara victory, opens 3-card packs without spending XP, and crafts from duplicate essence', () => {
    const localStorage = createMemoryStorage();
    vi.stubGlobal('window', { localStorage });
    clearProgression();

    const amazonPack = MARKET_PACKS.find((p) => p.id === 'amazonica_pack')!;
    expect(isPackUnlocked(amazonPack, 0, [])).toBe(false);
    expect(isPackUnlocked(amazonPack, 400, [])).toBe(true);
    expect(isPackUnlocked(amazonPack, 0, ['s3_lara_final'])).toBe(true);

    // Locked pack cannot be opened before gate
    expect(openSealedPack('amazonica_pack', [], 123).ok).toBe(false);

    // Earn XP/Aureas and open Gladiator 3-card pack without deducting XP
    awardMatchRewards('WIN');
    const xpBefore = loadProgression().xp;
    const aureasBefore = loadProgression().aureas;

    const opened = openSealedPack('gladiator_pack', [], 456);
    expect(opened.ok).toBe(true);
    if (opened.ok) {
      expect(opened.pulls).toHaveLength(3);
      expect(opened.progression.xp).toBe(xpBefore);
      expect(opened.progression.aureas).toBe(aureasBefore - PACK_COST_AUREAS);
    }

    // Open multiple Mage starter packs so duplicates (>=4th copy) generate crafting Essence
    for (let i = 0; i < 6; i++) {
      awardMatchRewards('WIN');
      openSealedPack('mage_pack', [], 1000 + i);
    }

    const afterDupes = loadProgression();
    expect(afterDupes.essence).toBeGreaterThanOrEqual(DUPLICATE_ESSENCE_VALUE);

    // Craft an unowned card (DEMICR0002 from Duat) once Essence >= 45
    while (loadProgression().essence < CRAFT_CARD_ESSENCE_COST) {
      awardMatchRewards('WIN');
      openSealedPack('mage_pack', [], 2000 + loadProgression().packsOpened);
    }
    const crafted = craftCard('DEMICR0002');
    expect(crafted.ok).toBe(true);
    if (crafted.ok) {
      expect(crafted.progression.collection['DEMICR0002']).toBe(1);
    }
  });

  it('grants one-time free 3-card starter pack without spending Aureas and scales Station victory rewards (#62)', () => {
    const localStorage = createMemoryStorage();
    vi.stubGlobal('window', { localStorage });
    clearProgression();

    const before = loadProgression();
    expect(before.freeStarterPackClaimed).toBe(false);

    const claim = claimFreeStarterPack(77);
    expect(claim.ok).toBe(true);
    if (claim.ok) {
      expect(claim.pulls).toHaveLength(3);
      expect(claim.progression.aureas).toBe(STARTER_AUREAS);
      expect(claim.progression.freeStarterPackClaimed).toBe(true);
    }
    expect(claimFreeStarterPack(77)).toEqual({ ok: false, error: 'ALREADY_CLAIMED' });

    expect(awardMatchRewards('WIN', 1)).toMatchObject({ xpGained: 120, aureasGained: 30 });
    expect(awardMatchRewards('WIN', 2)).toMatchObject({ xpGained: 150, aureasGained: 40 });
    expect(awardMatchRewards('WIN', 3)).toMatchObject({ xpGained: 180, aureasGained: 50 });
    expect(awardMatchRewards('WIN', 4)).toMatchObject({ xpGained: 200, aureasGained: 55 });
    expect(awardMatchRewards('WIN', 5)).toMatchObject({ xpGained: 220, aureasGained: 60 });
  });
});
