type PixiSoundInstance = typeof import('@pixi/sound').sound;

export type SoundId =
  | 'bgm-arena'
  | 'sfx-card-tap'
  | 'sfx-dice-roll'
  | 'sfx-invoke'
  | 'sfx-attack'
  | 'sfx-phase'
  | 'sfx-explosion'
  | 'sfx-victory';

const SOUND_FILES: Record<SoundId, { url: string; volume: number; loop?: boolean }> = {
  'bgm-arena': { url: '/assets/audio/bgm-arena.wav', volume: 0.3, loop: true },
  'sfx-card-tap': { url: '/assets/audio/sfx-card-tap.wav', volume: 0.55 },
  'sfx-dice-roll': { url: '/assets/audio/sfx-dice-roll.wav', volume: 0.65 },
  'sfx-invoke': { url: '/assets/audio/sfx-invoke.wav', volume: 0.55 },
  'sfx-attack': { url: '/assets/audio/sfx-attack.wav', volume: 0.65 },
  'sfx-phase': { url: '/assets/audio/sfx-phase.wav', volume: 0.4 },
  'sfx-explosion': { url: '/assets/audio/sfx-explosion.wav', volume: 0.7 },
  'sfx-victory': { url: '/assets/audio/sfx-victory.wav', volume: 0.6 }
};

export const DEFAULT_MUSIC_VOLUME = 0.7;
export const DEFAULT_SFX_VOLUME = 0.8;

const STORAGE_KEY_MUSIC = 'invokation.audio.musicVolume';
const STORAGE_KEY_SFX = 'invokation.audio.sfxVolume';

function clampVolume(value: number, fallback: number): number {
  if (!Number.isFinite(value)) return fallback;
  return Math.min(1, Math.max(0, value));
}

function readStoredVolume(key: string, fallback: number): number {
  if (typeof window === 'undefined') return fallback;
  try {
    if (typeof window.localStorage === 'undefined') return fallback;
    const raw = window.localStorage.getItem(key);
    if (raw === null || raw.trim() === '') return fallback;
    return clampVolume(Number(raw), fallback);
  } catch {
    return fallback;
  }
}

function writeStoredVolume(key: string, volume: number): void {
  if (typeof window === 'undefined') return;
  try {
    if (typeof window.localStorage === 'undefined') return;
    window.localStorage.setItem(key, String(volume));
  } catch {
    // Ignore storage quota / privacy mode errors
  }
}

export class SoundManager {
  private soundApi: PixiSoundInstance | null = null;
  private loadingPromise: Promise<PixiSoundInstance | null> | null = null;
  private musicVolume: number;
  private sfxVolume: number;
  private bgmRequested = false;

  constructor() {
    this.musicVolume = readStoredVolume(STORAGE_KEY_MUSIC, DEFAULT_MUSIC_VOLUME);
    this.sfxVolume = readStoredVolume(STORAGE_KEY_SFX, DEFAULT_SFX_VOLUME);
  }

  private isMusicId(id: SoundId): boolean {
    return id === 'bgm-arena';
  }

  private getEffectiveVolume(id: SoundId): number {
    return SOUND_FILES[id].volume * (this.isMusicId(id) ? this.musicVolume : this.sfxVolume);
  }

  private async ensureLoaded(): Promise<PixiSoundInstance | null> {
    if (typeof window === 'undefined' || typeof document === 'undefined') {
      return null;
    }
    if (this.soundApi) return this.soundApi;
    if (!this.loadingPromise) {
      this.loadingPromise = import('@pixi/sound')
        .then(({ sound }) => {
          this.soundApi = sound;
          for (const [alias, cfg] of Object.entries(SOUND_FILES)) {
            const soundId = alias as SoundId;
            if (!sound.exists(soundId)) {
              sound.add(soundId, {
                url: cfg.url,
                preload: true,
                volume: this.getEffectiveVolume(soundId),
                loop: Boolean(cfg.loop)
              });
            }
          }
          if (this.bgmRequested && this.musicVolume > 0) {
            sound.volume('bgm-arena', this.getEffectiveVolume('bgm-arena'));
            sound.play('bgm-arena', { loop: true });
          }
          return sound;
        })
        .catch(() => null);
    }
    return this.loadingPromise;
  }

  init(): void {
    void this.ensureLoaded();
  }

  startAmbientBgm(): void {
    if (typeof window === 'undefined' || typeof document === 'undefined') return;
    this.bgmRequested = true;
    void this.ensureLoaded().then((api) => {
      if (!api || !this.bgmRequested || this.musicVolume <= 0) return;
      try {
        if (api.exists('bgm-arena')) {
          api.volume('bgm-arena', this.getEffectiveVolume('bgm-arena'));
        }
        if (!api.find('bgm-arena')?.isPlaying) {
          api.play('bgm-arena', { loop: true });
        }
      } catch {
        // Ignore browser autoplay restrictions until user gesture
      }
    });
  }

  stopAmbientBgm(): void {
    this.bgmRequested = false;
    try {
      this.soundApi?.stop('bgm-arena');
    } catch {
      // Ignore
    }
  }

  play(id: SoundId): void {
    const channelVol = this.isMusicId(id) ? this.musicVolume : this.sfxVolume;
    if (typeof window === 'undefined' || typeof document === 'undefined' || channelVol <= 0) return;
    void this.ensureLoaded().then((api) => {
      const liveChannelVol = this.isMusicId(id) ? this.musicVolume : this.sfxVolume;
      if (!api || liveChannelVol <= 0) return;
      try {
        if (api.exists(id)) {
          api.volume(id, this.getEffectiveVolume(id));
        }
        api.play(id, { loop: Boolean(SOUND_FILES[id].loop) });
      } catch {
        // Ignore playback errors
      }
    });
  }

  getMusicVolume(): number {
    return this.musicVolume;
  }

  setMusicVolume(volume: number): number {
    this.musicVolume = clampVolume(volume, this.musicVolume);
    writeStoredVolume(STORAGE_KEY_MUSIC, this.musicVolume);
    try {
      if (this.soundApi?.exists('bgm-arena')) {
        this.soundApi.volume('bgm-arena', this.getEffectiveVolume('bgm-arena'));
      }
    } catch {
      // Ignore audio backend errors
    }
    if (this.bgmRequested && this.musicVolume > 0) {
      this.startAmbientBgm();
    }
    return this.musicVolume;
  }

  getSfxVolume(): number {
    return this.sfxVolume;
  }

  setSfxVolume(volume: number): number {
    this.sfxVolume = clampVolume(volume, this.sfxVolume);
    writeStoredVolume(STORAGE_KEY_SFX, this.sfxVolume);
    if (this.soundApi) {
      for (const alias of Object.keys(SOUND_FILES) as SoundId[]) {
        if (this.isMusicId(alias)) continue;
        try {
          if (this.soundApi.exists(alias)) {
            this.soundApi.volume(alias, this.getEffectiveVolume(alias));
          }
        } catch {
          // Ignore audio backend errors
        }
      }
    }
    return this.sfxVolume;
  }
}

export const soundManager = new SoundManager();
