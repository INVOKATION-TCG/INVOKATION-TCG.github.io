import { Assets, type Texture } from 'pixi.js';

const TEXTURE_PROMISES = new Map<string, Promise<Texture | null>>();
const LOADED_TEXTURES = new Map<string, Texture>();

export const CARD_REVERSE_FILENAME = 'Card Reverse.png';
export const HERO_MAP_FILENAME = 'MAWIIT0035.png';
export const ARENA_BG_FILENAME = 'colosseum-arena-bg.png';
export const DECK_COVER_BY_ID: Record<string, string> = {
  'gladiators-heart-alpha': 'Deck Cover GLHE text.png',
  'gladiators-heart': 'Deck Cover GLHE text.png',
  'mages-wisdom-alpha': 'deck cover_MAWI text.png',
  'mages-wisdom': 'deck cover_MAWI text.png'
};

export function getCardArtworkUrl(filename: string): string {
  return `/assets/cards/${encodeURIComponent(filename)}`;
}

export function getUiAssetUrl(filename: string): string {
  return `/assets/cards/${encodeURIComponent(filename)}`;
}

export function getCachedTexture(filename: string): Texture | null {
  return LOADED_TEXTURES.get(filename) ?? null;
}

export function requestCardTexture(filename: string, onLoaded?: () => void): Texture | null {
  const existing = LOADED_TEXTURES.get(filename);
  if (existing) return existing;

  if (!TEXTURE_PROMISES.has(filename)) {
    const url = getCardArtworkUrl(filename);
    const p = Assets.load<Texture>(url)
      .then((tex) => {
        LOADED_TEXTURES.set(filename, tex);
        onLoaded?.();
        return tex;
      })
      .catch(() => null);
    TEXTURE_PROMISES.set(filename, p);
  }
  return null;
}
