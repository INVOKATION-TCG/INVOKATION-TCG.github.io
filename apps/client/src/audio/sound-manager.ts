import {
  DEFAULT_USER_PREFERENCES,
  clampVolume,
  loadUserPreferences,
  saveUserPreferences
} from '../state/user-preferences.js';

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
  'bgm-arena': { url: '/assets/audio/bgm-arena.mp3', volume: 0.3, loop: true },
  'sfx-card-tap': { url: '/assets/audio/sfx-card-tap.mp3', volume: 0.55 },
  'sfx-dice-roll': { url: '/assets/audio/sfx-dice-roll.mp3', volume: 0.65 },
  'sfx-invoke': { url: '/assets/audio/sfx-invoke.mp3', volume: 0.55 },
  'sfx-attack': { url: '/assets/audio/sfx-attack.mp3', volume: 0.65 },
  'sfx-phase': { url: '/assets/audio/sfx-phase.mp3', volume: 0.4 },
  'sfx-explosion': { url: '/assets/audio/sfx-explosion.mp3', volume: 0.7 },
  'sfx-victory': { url: '/assets/audio/sfx-victory.mp3', volume: 0.6 }
};

export const DEFAULT_MUSIC_VOLUME = DEFAULT_USER_PREFERENCES.musicVolume;
export const DEFAULT_SFX_VOLUME = DEFAULT_USER_PREFERENCES.sfxVolume;

export class SoundManager {
  private soundApi: PixiSoundInstance | null = null;
  private loadingPromise: Promise<PixiSoundInstance | null> | null = null;
  private musicVolume: number;
  private sfxVolume: number;
  private bgmRequested = false;

  constructor() {
    const prefs = loadUserPreferences();
    this.musicVolume = prefs.musicVolume;
    this.sfxVolume = prefs.sfxVolume;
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
    saveUserPreferences({ musicVolume: this.musicVolume });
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
    saveUserPreferences({ sfxVolume: this.sfxVolume });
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
