import { getAllCardDefinitions, getDeckRecipe, validateDeckRecipe } from '@invokation/engine';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  decodeDeckCode,
  deleteCustomDeck,
  encodeDeckCode,
  exportDeckFileJson,
  importDeckFileJson,
  loadCustomDecks,
  saveCustomDeck,
  toDeckRecipe,
  validateDeck,
  type CustomDeckEntry
} from '../src/state/deck-builder.js';
import { ClientMatchController } from '../src/state/match-controller.js';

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

describe('Deck Builder validation, codec & persistence (#11)', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('enforces 38-55 card bounds, max 3 copies by name, and allows free cross-civilization mixing', () => {
    const base = getDeckRecipe('gladiators-heart').cards.map((c) => ({ ...c }));
    expect(validateDeck(base).valid).toBe(true);

    // Below 38 fails with TOO_FEW_CARDS
    const tooFew = base.slice(0, 10);
    const resTooFew = validateDeck(tooFew);
    expect(resTooFew.valid).toBe(false);
    expect(resTooFew.errors.some((e) => e.code === 'TOO_FEW_CARDS')).toBe(true);

    // Exceeding 3 copies fails with TOO_MANY_COPIES
    const overCopy = [...base, { code: base[0]!.code, quantity: 3 }];
    const resOverCopy = validateDeck(overCopy);
    expect(resOverCopy.valid).toBe(false);
    expect(resOverCopy.errors.some((e) => e.code === 'TOO_MANY_COPIES')).toBe(true);

    // Cross-civilization mixing (Gladiator + Mage + Amazonica + Duat + Mirror + Tech) validates cleanly
    const allPlayable = getAllCardDefinitions().filter((c) => c.category !== 'MAP');
    const mixed: CustomDeckEntry[] = allPlayable.slice(0, 40).map((c) => ({
      code: c.code,
      quantity: 1
    }));
    const resMixed = validateDeck(mixed);
    expect(resMixed.valid).toBe(true);
    expect(validateDeckRecipe(toDeckRecipe({ id: 'mix', name: 'Mix', cards: mixed, updatedAt: 1 })).valid).toBe(true);
  });

  it('emits beginner warnings for missing levels, low Lv1 count, and missing Aligners', () => {
    const heroesLv2Only = getAllCardDefinitions()
      .filter((c) => c.category === 'HERO' && c.level === 2)
      .slice(0, 14)
      .map((c) => ({ code: c.code, quantity: 3 })); // 42 cards, zero Lv1, zero Aligners, missing Lv1/3..8

    const res = validateDeck(heroesLv2Only);
    expect(res.valid).toBe(true);
    expect(res.warnings.some((w) => w.code === 'MISSING_LEVELS')).toBe(true);
    expect(res.warnings.some((w) => w.code === 'LOW_LV1')).toBe(true);
    expect(res.warnings.some((w) => w.code === 'NO_ALIGNERS')).toBe(true);
  });

  it('encodes and decodes short text deck codes cleanly and rejects invalid codes', () => {
    const sample = getDeckRecipe('mages-wisdom').cards.map((c) => ({ ...c }));
    const encoded = encodeDeckCode(sample);
    expect(encoded.startsWith('INV1:')).toBe(true);

    const decoded = decodeDeckCode(encoded);
    expect(decoded.ok).toBe(true);
    if (decoded.ok) {
      expect(decoded.entries.reduce((s, e) => s + e.quantity, 0)).toBe(
        sample.reduce((s, e) => s + e.quantity, 0)
      );
    }

    expect(decodeDeckCode('BAD_FORMAT').ok).toBe(false);
    expect(decodeDeckCode('INV1:FAKECODE99x2').ok).toBe(false);

    const fileJson = exportDeckFileJson('Mages Test', sample);
    const imported = importDeckFileJson(fileJson);
    expect(imported.ok).toBe(true);
    if (imported.ok) {
      expect(imported.name).toBe('Mages Test');
      expect(imported.entries.reduce((s, e) => s + e.quantity, 0)).toBe(
        sample.reduce((s, e) => s + e.quantity, 0)
      );
    }
    expect(importDeckFileJson('{bad').ok).toBe(false);
  });

  it('persists custom decks in localStorage and lets ClientMatchController launch a match with one', () => {
    const localStorage = createMemoryStorage();
    vi.stubGlobal('window', { localStorage, location: { search: '' } });

    const recipe = getDeckRecipe('gladiators-heart');
    saveCustomDeck({
      id: 'custom-hero-test',
      name: 'Gladiator Hybrid',
      cards: recipe.cards.map((c) => ({ ...c })),
      updatedAt: 100
    });

    expect(loadCustomDecks()).toHaveLength(1);

    const ctrl = new ClientMatchController({ aiDelayMs: 0 });
    ctrl.setDeckSelection('custom-hero-test', 'mages-wisdom');
    ctrl.startMatch(99);
    expect(ctrl.getSnapshot().screen).toBe('MATCH');
    expect(ctrl.getSnapshot().selectedPlayerDeckId).toBe('custom-hero-test');
    expect(ctrl.getSnapshot().humanView?.self.hand.length).toBeGreaterThanOrEqual(8);
    ctrl.dispose();

    deleteCustomDeck('custom-hero-test');
    expect(loadCustomDecks()).toHaveLength(0);
  });

  it('enforces ownedCollection copy limits in Player mode while allowing bypass when omitted (DEV mode) (#61)', () => {
    const mages = getDeckRecipe('mages-wisdom').cards.map((c) => ({ ...c }));
    const amazon = getDeckRecipe('amazonica-force').cards.map((c) => ({ ...c }));

    const starterOwned: Record<string, number> = {};
    for (const c of mages) {
      starterOwned[c.code] = (starterOwned[c.code] ?? 0) + c.quantity;
    }

    expect(validateDeck(mages, { ownedCollection: starterOwned }).valid).toBe(true);

    const lockedResult = validateDeck(amazon, { ownedCollection: starterOwned });
    expect(lockedResult.valid).toBe(false);
    expect(lockedResult.errors.some((e) => e.code === 'NOT_OWNED')).toBe(true);

    const excessStarter = [...mages, { code: mages[0]!.code, quantity: 1 }];
    const excessResult = validateDeck(excessStarter, { ownedCollection: starterOwned });
    expect(excessResult.errors.some((e) => e.code === 'NOT_OWNED')).toBe(true);

    expect(validateDeck(amazon).valid).toBe(true);
  });
});
