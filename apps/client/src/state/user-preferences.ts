import type { AiDifficultyProfile } from '@invokation/engine';
import { ALL_AVATAR_IDS, DEFAULT_PLAYER_AVATAR_ID } from '../config/avatars.js';
import { isValidLocale, type LocaleCode } from '../i18n/index.js';

export type AiPacingSpeed = 'FAST' | 'NORMAL' | 'SLOW';
export type AppPlayMode = 'PLAYER' | 'DEV';

export interface UserPreferences {
  playMode: AppPlayMode | null;
  accessibilityEnabled: boolean;
  animationsEnabled: boolean;
  bluffEnabled: boolean;
  devRevealAiHand: boolean;
  aiPacing: AiPacingSpeed;
  aiDifficulty: AiDifficultyProfile;
  locale: LocaleCode;
  selectedPlayerDeckId: string;
  selectedAiDeckId: string;
  selectedPlayerAvatarId: string;
  skipSeenDialogues: boolean;
  musicVolume: number;
  sfxVolume: number;
}

export const USER_PREFERENCES_STORAGE_KEY = 'invokation.userPreferences.v1';

export const DEFAULT_USER_PREFERENCES: Readonly<UserPreferences> = {
  playMode: null,
  accessibilityEnabled: true,
  animationsEnabled: true,
  bluffEnabled: true,
  devRevealAiHand: false,
  aiPacing: 'NORMAL',
  aiDifficulty: 'CHAMPION',
  locale: 'en',
  selectedPlayerDeckId: 'gladiators-heart',
  selectedAiDeckId: 'mages-wisdom',
  selectedPlayerAvatarId: DEFAULT_PLAYER_AVATAR_ID,
  skipSeenDialogues: false,
  musicVolume: 0.7,
  sfxVolume: 0.8
};

function sanitizeLocale(value: unknown, fallback: LocaleCode): LocaleCode {
  return isValidLocale(value) ? value : fallback;
}

function sanitizeAiPacing(value: unknown, fallback: AiPacingSpeed): AiPacingSpeed {
  if (value === 'FAST' || value === 'NORMAL' || value === 'SLOW') {
    return value;
  }
  return fallback;
}

function sanitizeAiDifficulty(
  value: unknown,
  fallback: AiDifficultyProfile
): AiDifficultyProfile {
  if (value === 'STANDARD' || value === 'VETERAN' || value === 'CHAMPION') {
    return value;
  }
  return fallback;
}

function sanitizePlayMode(value: unknown, fallback: AppPlayMode | null): AppPlayMode | null {
  if (value === 'PLAYER' || value === 'DEV') {
    return value;
  }
  return fallback;
}

export function isDevModeActive(): boolean {
  if (typeof window !== 'undefined') {
    const devParam = new URLSearchParams(window.location?.search ?? '').get('dev') === '1';
    if (devParam) return true;
  }
  return loadUserPreferences().playMode === 'DEV';
}

const LEGACY_MUSIC_VOLUME_KEY = 'invokation.audio.musicVolume';
const LEGACY_SFX_VOLUME_KEY = 'invokation.audio.sfxVolume';

function getStorage(): Storage | null {
  if (typeof window === 'undefined') return null;
  try {
    return typeof window.localStorage !== 'undefined' ? window.localStorage : null;
  } catch {
    return null;
  }
}

export function clampVolume(value: unknown, fallback: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    return fallback;
  }
  return Math.min(1, Math.max(0, value));
}

function parseLegacyVolume(storage: Storage | null, key: string, fallback: number): number {
  if (!storage) return fallback;
  try {
    const raw = storage.getItem(key);
    if (raw === null || raw.trim() === '') return fallback;
    return clampVolume(Number(raw), fallback);
  } catch {
    return fallback;
  }
}

function sanitizeDeckId(
  value: unknown,
  fallback: string,
  validDeckIds?: readonly string[]
): string {
  if (typeof value !== 'string' || value.trim() === '') {
    return fallback;
  }
  if (validDeckIds && validDeckIds.length > 0 && !validDeckIds.includes(value)) {
    return fallback;
  }
  return value;
}

function sanitizeAvatarId(value: unknown, fallback: string): string {
  if (typeof value === 'string' && ALL_AVATAR_IDS.includes(value)) {
    return value;
  }
  return fallback;
}

export function loadUserPreferences(validDeckIds?: readonly string[]): UserPreferences {
  const storage = getStorage();
  let parsed: Record<string, unknown> = {};

  if (storage) {
    try {
      const raw = storage.getItem(USER_PREFERENCES_STORAGE_KEY);
      if (raw) {
        const candidate: unknown = JSON.parse(raw);
        if (candidate && typeof candidate === 'object' && !Array.isArray(candidate)) {
          parsed = candidate as Record<string, unknown>;
        }
      }
    } catch {
      parsed = {};
    }
  }

  return {
    playMode: sanitizePlayMode(parsed.playMode, DEFAULT_USER_PREFERENCES.playMode),
    accessibilityEnabled:
      typeof parsed.accessibilityEnabled === 'boolean'
        ? parsed.accessibilityEnabled
        : DEFAULT_USER_PREFERENCES.accessibilityEnabled,
    animationsEnabled:
      typeof parsed.animationsEnabled === 'boolean'
        ? parsed.animationsEnabled
        : DEFAULT_USER_PREFERENCES.animationsEnabled,
    bluffEnabled:
      typeof parsed.bluffEnabled === 'boolean'
        ? parsed.bluffEnabled
        : DEFAULT_USER_PREFERENCES.bluffEnabled,
    devRevealAiHand:
      typeof parsed.devRevealAiHand === 'boolean'
        ? parsed.devRevealAiHand
        : DEFAULT_USER_PREFERENCES.devRevealAiHand,
    aiPacing: sanitizeAiPacing(parsed.aiPacing, DEFAULT_USER_PREFERENCES.aiPacing),
    aiDifficulty: sanitizeAiDifficulty(
      parsed.aiDifficulty,
      DEFAULT_USER_PREFERENCES.aiDifficulty
    ),
    locale: sanitizeLocale(parsed.locale, DEFAULT_USER_PREFERENCES.locale),
    selectedPlayerDeckId: sanitizeDeckId(
      parsed.selectedPlayerDeckId,
      DEFAULT_USER_PREFERENCES.selectedPlayerDeckId,
      validDeckIds
    ),
    selectedAiDeckId: sanitizeDeckId(
      parsed.selectedAiDeckId,
      DEFAULT_USER_PREFERENCES.selectedAiDeckId,
      validDeckIds
    ),
    selectedPlayerAvatarId: sanitizeAvatarId(
      parsed.selectedPlayerAvatarId,
      DEFAULT_USER_PREFERENCES.selectedPlayerAvatarId
    ),
    skipSeenDialogues:
      typeof parsed.skipSeenDialogues === 'boolean'
        ? parsed.skipSeenDialogues
        : DEFAULT_USER_PREFERENCES.skipSeenDialogues,
    musicVolume:
      typeof parsed.musicVolume === 'number'
        ? clampVolume(parsed.musicVolume, DEFAULT_USER_PREFERENCES.musicVolume)
        : parseLegacyVolume(storage, LEGACY_MUSIC_VOLUME_KEY, DEFAULT_USER_PREFERENCES.musicVolume),
    sfxVolume:
      typeof parsed.sfxVolume === 'number'
        ? clampVolume(parsed.sfxVolume, DEFAULT_USER_PREFERENCES.sfxVolume)
        : parseLegacyVolume(storage, LEGACY_SFX_VOLUME_KEY, DEFAULT_USER_PREFERENCES.sfxVolume)
  };
}

export function saveUserPreferences(
  patch: Partial<UserPreferences>,
  validDeckIds?: readonly string[]
): UserPreferences {
  const current = loadUserPreferences(validDeckIds);
  const next: UserPreferences = {
    playMode:
      patch.playMode === null
        ? null
        : patch.playMode !== undefined
          ? sanitizePlayMode(patch.playMode, current.playMode)
          : current.playMode,
    accessibilityEnabled:
      typeof patch.accessibilityEnabled === 'boolean'
        ? patch.accessibilityEnabled
        : current.accessibilityEnabled,
    animationsEnabled:
      typeof patch.animationsEnabled === 'boolean'
        ? patch.animationsEnabled
        : current.animationsEnabled,
    bluffEnabled:
      typeof patch.bluffEnabled === 'boolean' ? patch.bluffEnabled : current.bluffEnabled,
    devRevealAiHand:
      typeof patch.devRevealAiHand === 'boolean'
        ? patch.devRevealAiHand
        : current.devRevealAiHand,
    aiPacing:
      patch.aiPacing !== undefined
        ? sanitizeAiPacing(patch.aiPacing, current.aiPacing)
        : current.aiPacing,
    aiDifficulty:
      patch.aiDifficulty !== undefined
        ? sanitizeAiDifficulty(patch.aiDifficulty, current.aiDifficulty)
        : current.aiDifficulty,
    locale:
      patch.locale !== undefined
        ? sanitizeLocale(patch.locale, current.locale)
        : current.locale,
    selectedPlayerDeckId:
      patch.selectedPlayerDeckId !== undefined
        ? sanitizeDeckId(patch.selectedPlayerDeckId, current.selectedPlayerDeckId, validDeckIds)
        : current.selectedPlayerDeckId,
    selectedAiDeckId:
      patch.selectedAiDeckId !== undefined
        ? sanitizeDeckId(patch.selectedAiDeckId, current.selectedAiDeckId, validDeckIds)
        : current.selectedAiDeckId,
    selectedPlayerAvatarId:
      patch.selectedPlayerAvatarId !== undefined
        ? sanitizeAvatarId(patch.selectedPlayerAvatarId, current.selectedPlayerAvatarId)
        : current.selectedPlayerAvatarId,
    skipSeenDialogues:
      typeof patch.skipSeenDialogues === 'boolean'
        ? patch.skipSeenDialogues
        : current.skipSeenDialogues,
    musicVolume:
      patch.musicVolume !== undefined
        ? clampVolume(patch.musicVolume, current.musicVolume)
        : current.musicVolume,
    sfxVolume:
      patch.sfxVolume !== undefined
        ? clampVolume(patch.sfxVolume, current.sfxVolume)
        : current.sfxVolume
  };

  const storage = getStorage();
  if (storage) {
    try {
      storage.setItem(USER_PREFERENCES_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage quota / privacy mode errors
    }
  }

  return next;
}
