import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  DEFAULT_MUSIC_VOLUME,
  DEFAULT_SFX_VOLUME,
  SoundManager,
  getMusicStageForLevel
} from '../src/audio/sound-manager.js';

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

describe('SoundManager', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('initializes with default music and SFX volumes', () => {
    const manager = new SoundManager();
    expect(manager.getMusicVolume()).toBe(DEFAULT_MUSIC_VOLUME);
    expect(manager.getSfxVolume()).toBe(DEFAULT_SFX_VOLUME);
  });

  it('maps highest Column level to the 3 progressive music stages', () => {
    expect([0, 1, 3].map(getMusicStageForLevel)).toEqual([1, 1, 1]);
    expect([4, 5, 6].map(getMusicStageForLevel)).toEqual([2, 2, 2]);
    expect([7, 8].map(getMusicStageForLevel)).toEqual([3, 3]);
    const manager = new SoundManager();
    expect(manager.getMusicStage()).toBe(1);
    manager.setMusicStage(3);
    expect(manager.getMusicStage()).toBe(3);
  });

  it('clamps out-of-range volumes and ignores non-finite values', () => {
    const manager = new SoundManager();

    expect(manager.setMusicVolume(-0.4)).toBe(0);
    expect(manager.setMusicVolume(1.8)).toBe(1);
    expect(manager.setMusicVolume(Number.NaN)).toBe(1);

    expect(manager.setSfxVolume(-1)).toBe(0);
    expect(manager.setSfxVolume(2.5)).toBe(1);
    expect(manager.setSfxVolume(Number.POSITIVE_INFINITY)).toBe(1);
  });

  it('keeps music and SFX channels independent', () => {
    const manager = new SoundManager();

    manager.setMusicVolume(0);
    expect(manager.getMusicVolume()).toBe(0);
    expect(manager.getSfxVolume()).toBe(DEFAULT_SFX_VOLUME);

    manager.setSfxVolume(0.25);
    expect(manager.getSfxVolume()).toBe(0.25);
    expect(manager.getMusicVolume()).toBe(0);
  });

  it('persists and restores music and SFX volumes from localStorage', () => {
    const localStorage = createMemoryStorage();
    vi.stubGlobal('window', { localStorage });

    const writer = new SoundManager();
    writer.setMusicVolume(0.35);
    writer.setSfxVolume(0.6);

    const reader = new SoundManager();
    expect(reader.getMusicVolume()).toBe(0.35);
    expect(reader.getSfxVolume()).toBe(0.6);
  });
});
