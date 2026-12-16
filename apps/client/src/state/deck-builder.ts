import {
  getAllCardDefinitions,
  getCardDefinition,
  type CardDefinition,
  type DeckRecipe
} from '@invokation/engine';

export const CUSTOM_DECKS_STORAGE_KEY = 'invokation.customDecks.v1';
export const MIN_DECK_SIZE = 38;
export const MAX_DECK_SIZE = 55;
export const MAX_COPIES_PER_NAME = 3;
export const MIN_RECOMMENDED_LV1 = 6;
export const DECK_CODE_PREFIX = 'INV1:';

export interface CustomDeckEntry {
  code: string;
  quantity: number;
}

export interface CustomDeck {
  id: string;
  name: string;
  cards: CustomDeckEntry[];
  updatedAt: number;
}

export type DeckValidationErrorCode =
  | 'TOO_FEW_CARDS'
  | 'TOO_MANY_CARDS'
  | 'TOO_MANY_COPIES'
  | 'NOT_OWNED'
  | 'UNKNOWN_CARD';

export type DeckValidationWarningCode =
  | 'MISSING_LEVELS'
  | 'LOW_LV1'
  | 'NO_ALIGNERS';

export interface DeckValidationIssue<Code extends string = string> {
  code: Code;
  detail?: string;
}

export interface DeckValidationResult {
  valid: boolean;
  totalCards: number;
  errors: DeckValidationIssue<DeckValidationErrorCode>[];
  warnings: DeckValidationIssue<DeckValidationWarningCode>[];
  levelCounts: Record<number, number>;
  alignerCount: number;
}

function getStorage(): Storage | null {
  if (typeof window === 'undefined') return null;
  try {
    return typeof window.localStorage !== 'undefined' ? window.localStorage : null;
  } catch {
    return null;
  }
}

function buildCardLookup(): Map<string, CardDefinition> {
  return new Map(getAllCardDefinitions().map((card) => [card.code, card]));
}

export function normalizeDeckEntries(entries: readonly CustomDeckEntry[]): CustomDeckEntry[] {
  const byCode = new Map<string, number>();
  for (const entry of entries) {
    if (!entry || typeof entry.code !== 'string') continue;
    const qty = Math.floor(entry.quantity);
    if (!Number.isFinite(qty) || qty <= 0) continue;
    byCode.set(entry.code, (byCode.get(entry.code) ?? 0) + qty);
  }
  return Array.from(byCode.entries()).map(([code, quantity]) => ({ code, quantity }));
}

export interface ValidateDeckOptions {
  ownedCollection?: Readonly<Record<string, number>>;
}

export function validateDeck(
  entries: readonly CustomDeckEntry[],
  options?: ValidateDeckOptions
): DeckValidationResult {
  const cardByCode = buildCardLookup();
  const errors: DeckValidationIssue<DeckValidationErrorCode>[] = [];
  const warnings: DeckValidationIssue<DeckValidationWarningCode>[] = [];
  const ownedCollection = options?.ownedCollection;

  let totalCards = 0;
  let alignerCount = 0;
  const countsByName = new Map<string, { displayName: string; count: number }>();
  const levelCounts: Record<number, number> = {
    1: 0,
    2: 0,
    3: 0,
    4: 0,
    5: 0,
    6: 0,
    7: 0,
    8: 0
  };

  for (const entry of normalizeDeckEntries(entries)) {
    const def = cardByCode.get(entry.code);
    if (!def) {
      errors.push({ code: 'UNKNOWN_CARD', detail: entry.code });
      continue;
    }
    // Hero's Map is always included automatically outside the 38-55 deck
    if (def.category === 'MAP') {
      continue;
    }

    totalCards += entry.quantity;

    if (ownedCollection !== undefined) {
      const owned = Math.max(0, Math.floor(ownedCollection[entry.code] ?? 0));
      if (entry.quantity > owned) {
        errors.push({
          code: 'NOT_OWNED',
          detail: `${def.name} (${entry.quantity}/${owned})`
        });
      }
    }

    const normName = def.name.trim().toLowerCase();
    const prev = countsByName.get(normName);
    const nextCount = (prev?.count ?? 0) + entry.quantity;
    countsByName.set(normName, { displayName: def.name, count: nextCount });

    if (def.category === 'HERO' && def.level !== null && def.level >= 1 && def.level <= 8) {
      levelCounts[def.level] = (levelCounts[def.level] ?? 0) + entry.quantity;
    }
    if (def.category === 'ALIGNER') {
      alignerCount += entry.quantity;
    }
  }

  for (const item of countsByName.values()) {
    if (item.count > MAX_COPIES_PER_NAME) {
      errors.push({
        code: 'TOO_MANY_COPIES',
        detail: `${item.displayName} (${item.count}/${MAX_COPIES_PER_NAME})`
      });
    }
  }

  if (totalCards < MIN_DECK_SIZE) {
    errors.push({ code: 'TOO_FEW_CARDS', detail: `${totalCards}/${MIN_DECK_SIZE}` });
  } else if (totalCards > MAX_DECK_SIZE) {
    errors.push({ code: 'TOO_MANY_CARDS', detail: `${totalCards}/${MAX_DECK_SIZE}` });
  }

  const missingLevels: string[] = [];
  for (let lv = 1; lv <= 8; lv++) {
    if ((levelCounts[lv] ?? 0) === 0) {
      missingLevels.push(`Lv${lv}`);
    }
  }
  if (missingLevels.length > 0) {
    warnings.push({ code: 'MISSING_LEVELS', detail: missingLevels.join(', ') });
  }

  const lv1Count = levelCounts[1] ?? 0;
  if (lv1Count < MIN_RECOMMENDED_LV1) {
    warnings.push({ code: 'LOW_LV1', detail: `${lv1Count}` });
  }

  if (alignerCount === 0) {
    warnings.push({ code: 'NO_ALIGNERS' });
  }

  return {
    valid: errors.length === 0,
    totalCards,
    errors,
    warnings,
    levelCounts,
    alignerCount
  };
}

export function encodeDeckCode(entries: readonly CustomDeckEntry[]): string {
  const normalized = normalizeDeckEntries(entries);
  const parts = normalized.map((entry) => `${entry.code}x${entry.quantity}`);
  return `${DECK_CODE_PREFIX}${parts.join(',')}`;
}

export function decodeDeckCode(
  raw: string
): { ok: true; entries: CustomDeckEntry[] } | { ok: false; error: string } {
  const trimmed = raw.trim();
  if (!trimmed.startsWith(DECK_CODE_PREFIX)) {
    return { ok: false, error: `Deck code must start with "${DECK_CODE_PREFIX}".` };
  }
  const body = trimmed.slice(DECK_CODE_PREFIX.length).trim();
  if (!body) {
    return { ok: true, entries: [] };
  }

  const entries: CustomDeckEntry[] = [];
  for (const token of body.split(',')) {
    const clean = token.trim();
    if (!clean) continue;
    const match = /^([A-Za-z0-9_-]+)x(\d+)$/.exec(clean);
    if (!match) {
      return { ok: false, error: `Invalid entry "${clean}" in deck code.` };
    }
    const code = match[1]!.toUpperCase();
    const quantity = Number.parseInt(match[2]!, 10);
    if (!Number.isFinite(quantity) || quantity <= 0) {
      return { ok: false, error: `Invalid quantity for "${code}".` };
    }
    try {
      const def = getCardDefinition(code);
      if (def.category === 'MAP') continue;
    } catch {
      return { ok: false, error: `Unknown card code "${code}".` };
    }
    entries.push({ code, quantity });
  }

  return { ok: true, entries: normalizeDeckEntries(entries) };
}

export interface DeckFilePayload {
  format: 'invokation-deck-v1';
  name: string;
  cards: CustomDeckEntry[];
}

export function exportDeckFileJson(name: string, entries: readonly CustomDeckEntry[]): string {
  const payload: DeckFilePayload = {
    format: 'invokation-deck-v1',
    name: name.trim() || 'Custom Deck',
    cards: normalizeDeckEntries(entries)
  };
  return JSON.stringify(payload, null, 2);
}

export function importDeckFileJson(
  rawText: string
): { ok: true; name: string; entries: CustomDeckEntry[] } | { ok: false; error: string } {
  const trimmed = rawText.trim();
  if (trimmed.startsWith(DECK_CODE_PREFIX)) {
    const decoded = decodeDeckCode(trimmed);
    return decoded.ok
      ? { ok: true, name: 'Imported Deck', entries: decoded.entries }
      : decoded;
  }
  try {
    const parsed = JSON.parse(trimmed) as Partial<DeckFilePayload>;
    if (!parsed || parsed.format !== 'invokation-deck-v1' || !Array.isArray(parsed.cards)) {
      return { ok: false, error: 'Unsupported or malformed deck file' };
    }
    const cardByCode = buildCardLookup();
    const entries: CustomDeckEntry[] = [];
    for (const item of parsed.cards) {
      if (!item || typeof item.code !== 'string' || typeof item.quantity !== 'number') {
        return { ok: false, error: 'Invalid card entry in deck file' };
      }
      if (!cardByCode.has(item.code)) {
        return { ok: false, error: `Unknown card code: ${item.code}` };
      }
      entries.push({ code: item.code, quantity: Math.floor(item.quantity) });
    }
    return {
      ok: true,
      name: typeof parsed.name === 'string' && parsed.name.trim() ? parsed.name.trim() : 'Imported Deck',
      entries: normalizeDeckEntries(entries)
    };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Invalid deck JSON' };
  }
}

export function loadCustomDecks(): CustomDeck[] {
  const storage = getStorage();
  if (!storage) return [];
  try {
    const raw = storage.getItem(CUSTOM_DECKS_STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const result: CustomDeck[] = [];
    for (const item of parsed) {
      if (!item || typeof item !== 'object' || Array.isArray(item)) continue;
      const obj = item as Record<string, unknown>;
      if (typeof obj.id !== 'string' || !obj.id.trim()) continue;
      if (typeof obj.name !== 'string' || !obj.name.trim()) continue;
      if (!Array.isArray(obj.cards)) continue;
      const cards = normalizeDeckEntries(obj.cards as CustomDeckEntry[]);
      result.push({
        id: obj.id,
        name: obj.name.trim(),
        cards,
        updatedAt: typeof obj.updatedAt === 'number' && Number.isFinite(obj.updatedAt) ? obj.updatedAt : 0
      });
    }
    return result;
  } catch {
    return [];
  }
}

export function getCustomDeckById(id: string): CustomDeck | null {
  return loadCustomDecks().find((deck) => deck.id === id) ?? null;
}

export function saveCustomDeck(deck: CustomDeck): CustomDeck[] {
  const existing = loadCustomDecks();
  const cleanDeck: CustomDeck = {
    id: deck.id.trim(),
    name: deck.name.trim() || 'Custom Deck',
    cards: normalizeDeckEntries(deck.cards),
    updatedAt: deck.updatedAt || Date.now()
  };
  const next = existing.filter((d) => d.id !== cleanDeck.id);
  next.unshift(cleanDeck);

  const storage = getStorage();
  if (storage) {
    try {
      storage.setItem(CUSTOM_DECKS_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage errors
    }
  }
  return next;
}

export function deleteCustomDeck(id: string): CustomDeck[] {
  const next = loadCustomDecks().filter((d) => d.id !== id);
  const storage = getStorage();
  if (storage) {
    try {
      storage.setItem(CUSTOM_DECKS_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage errors
    }
  }
  return next;
}

export function toDeckRecipe(deck: CustomDeck): DeckRecipe {
  return {
    id: deck.id,
    name: deck.name,
    cards: normalizeDeckEntries(deck.cards).filter((entry) => {
      try {
        return getCardDefinition(entry.code).category !== 'MAP';
      } catch {
        return false;
      }
    })
  };
}
