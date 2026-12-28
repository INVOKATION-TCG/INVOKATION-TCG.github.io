import { Assets, type Texture } from 'pixi.js';

const TEXTURE_PROMISES = new Map<string, Promise<Texture | null>>();
const LOADED_TEXTURES = new Map<string, Texture>();
const TEXTURE_LISTENERS = new Map<string, Set<() => void>>();

export const CARD_REVERSE_FILENAME = 'Card Reverse.webp';
export const HERO_MAP_FILENAME = 'MAWIIT0035.webp';
export const ARENA_BG_FILENAME = 'colosseum-arena-bg.webp';
export const MAIN_SCREEN_FILENAME = 'main screen.webp';
export const TITLE_CHARACTER_FILES = {
  lionheart: 'title-lionheart.webp',
  mage: 'title-mage.webp',
  amazonica: 'title-amazonica.webp'
} as const;
export const DECK_COVER_BY_ID: Record<string, string> = {
  'gladiators-heart': 'Deck Cover GLHE text.webp',
  'mages-wisdom': 'deck cover_MAWI text.webp',
  'amazonica-force': 'deck cover AMFO.webp',
  'demian-crimson-pact': 'Deck Cover GotD&H text.webp',
  'kefla-atlantean-tide': 'Deck Cover TSCT text.webp',
  'takeshi-neo-blade': 'Deck Cover SotSM text.webp'
};

export function getCardArtworkUrl(filename: string): string {
  return `/assets/cards/${encodeURIComponent(filename)}`;
}

export function getUiAssetUrl(filename: string): string {
  return `/assets/cards/${encodeURIComponent(filename)}`;
}

export function getStageAssetUrl(filename: string): string {
  return `/assets/stages/${encodeURIComponent(filename)}`;
}

export function getCharacterAssetUrl(filename: string): string {
  return `/assets/characters/${encodeURIComponent(filename)}`;
}

export function getAvatarAssetUrl(filename: string): string {
  return `/assets/avatars/${encodeURIComponent(filename)}`;
}

export function getCachedTexture(filename: string): Texture | null {
  return LOADED_TEXTURES.get(filename) ?? null;
}

function requestTextureByKey(cacheKey: string, url: string, onLoaded?: () => void): Texture | null {
  const existing = LOADED_TEXTURES.get(cacheKey);
  if (existing) return existing;

  if (onLoaded) {
    let listeners = TEXTURE_LISTENERS.get(cacheKey);
    if (!listeners) {
      listeners = new Set();
      TEXTURE_LISTENERS.set(cacheKey, listeners);
    }
    listeners.add(onLoaded);
  }

  if (!TEXTURE_PROMISES.has(cacheKey)) {
    const p = Assets.load<Texture>(url)
      .then((tex) => {
        LOADED_TEXTURES.set(cacheKey, tex);
        const listeners = TEXTURE_LISTENERS.get(cacheKey);
        TEXTURE_LISTENERS.delete(cacheKey);
        if (listeners) {
          for (const cb of listeners) cb();
        }
        return tex;
      })
      .catch(() => {
        TEXTURE_LISTENERS.delete(cacheKey);
        return null;
      });
    TEXTURE_PROMISES.set(cacheKey, p);
  }
  return null;
}

export function requestCardTexture(filename: string, onLoaded?: () => void): Texture | null {
  return requestTextureByKey(filename, getCardArtworkUrl(filename), onLoaded);
}

export function requestStageTexture(filename: string, onLoaded?: () => void): Texture | null {
  return requestTextureByKey(`stage:${filename}`, getStageAssetUrl(filename), onLoaded);
}
