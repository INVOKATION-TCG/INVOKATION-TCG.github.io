import cardsJson from './cards.json' with { type: 'json' };
import decksJson from './decks.json' with { type: 'json' };
import type { CardDefinition, DeckRecipe } from '../types.js';

const ALL_CARDS = cardsJson as CardDefinition[];
const ALL_DECKS = decksJson as DeckRecipe[];

const CARD_BY_CODE = new Map<string, CardDefinition>(ALL_CARDS.map((c) => [c.code, c]));
const DECK_BY_ID = new Map<string, DeckRecipe>(ALL_DECKS.map((d) => [d.id, d]));

export function getAllCardDefinitions(): readonly CardDefinition[] {
  return ALL_CARDS;
}

export function getCardDefinition(code: string): CardDefinition {
  const def = CARD_BY_CODE.get(code);
  if (!def) {
    throw new Error(`Unknown card definition code: ${code}`);
  }
  return def;
}

export function getDeckRecipe(id: string): DeckRecipe {
  const deck = DECK_BY_ID.get(id);
  if (!deck) {
    throw new Error(`Unknown deck recipe id: ${id}`);
  }
  return deck;
}

export function getAllDeckRecipes(): readonly DeckRecipe[] {
  return ALL_DECKS;
}

export function validateDeckRecipe(deck: DeckRecipe): { valid: boolean; errors: string[] } {
  const errors: string[] = [];
  let total = 0;
  const countsByName = new Map<string, number>();

  for (const entry of deck.cards) {
    if (entry.quantity <= 0) {
      errors.push(`Invalid non-positive quantity for ${entry.code}`);
      continue;
    }
    const def = CARD_BY_CODE.get(entry.code);
    if (!def) {
      errors.push(`Unknown card code: ${entry.code}`);
      continue;
    }
    if (def.category === 'MAP') {
      errors.push(`Hero's Map (${entry.code}) cannot be included inside a deck`);
      continue;
    }
    total += entry.quantity;
    const prev = countsByName.get(def.name) ?? 0;
    const next = prev + entry.quantity;
    countsByName.set(def.name, next);
    if (next > 3) {
      errors.push(`Card name "${def.name}" exceeds 3-copy limit (${next})`);
    }
  }

  if (total < 38 || total > 55) {
    errors.push(`Deck "${deck.id}" must have 38-55 cards (got ${total})`);
  }

  return { valid: errors.length === 0, errors };
}
