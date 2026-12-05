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

class SoundManager {
  private soundApi: PixiSoundInstance | null = null;
  private loadingPromise: Promise<PixiSoundInstance | null> | null = null;
  private muted = false;
  private bgmRequested = false;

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
            if (!sound.exists(alias)) {
              sound.add(alias, {
                url: cfg.url,
                preload: true,
                volume: cfg.volume,
                loop: Boolean(cfg.loop)
              });
            }
          }
          if (this.muted) {
            sound.muteAll();
          }
          if (this.bgmRequested && !this.muted) {
            sound.play('bgm-arena', { loop: true, volume: SOUND_FILES['bgm-arena'].volume });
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
      if (!api || this.muted || !this.bgmRequested) return;
      try {
        if (!api.find('bgm-arena')?.isPlaying) {
          api.play('bgm-arena', { loop: true, volume: SOUND_FILES['bgm-arena'].volume });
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
    if (typeof window === 'undefined' || typeof document === 'undefined' || this.muted) return;
    void this.ensureLoaded().then((api) => {
      if (!api || this.muted) return;
      try {
        api.play(id, { volume: SOUND_FILES[id].volume, loop: Boolean(SOUND_FILES[id].loop) });
      } catch {
        // Ignore playback errors
      }
    });
  }

  isMuted(): boolean {
    return this.muted;
  }

  toggleMute(): boolean {
    this.muted = !this.muted;
    if (this.soundApi) {
      if (this.muted) {
        this.soundApi.muteAll();
      } else {
        this.soundApi.unmuteAll();
        this.startAmbientBgm();
      }
    } else if (!this.muted && this.bgmRequested) {
      this.startAmbientBgm();
    }
    return this.muted;
  }
}

export const soundManager = new SoundManager();
