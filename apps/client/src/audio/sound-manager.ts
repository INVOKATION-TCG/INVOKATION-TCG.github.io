import {
  DEFAULT_USER_PREFERENCES,
  clampVolume,
  loadUserPreferences,
  saveUserPreferences
} from '../state/user-preferences.js';

type PixiSoundInstance = typeof import('@pixi/sound').sound;

export type SoundId =
  | 'bgm-arena'
  | 'bgm-menu'
  | 'bgm-hub'
  | 'bgm-deck'
  | 'bgm-boss-lara'
  | 'bgm-boss-takeshi'
  | 'bgm-boss-demian'
  | 'bgm-credits'
  | 'sfx-card-tap'
  | 'sfx-dice-roll'
  | 'sfx-invoke'
  | 'sfx-attack'
  | 'sfx-phase'
  | 'sfx-explosion'
  | 'sfx-victory';

export type MusicContext =
  | 'MENU'
  | 'HUB'
  | 'DECK_BUILDER'
  | 'DUEL_STANDARD'
  | 'BOSS_LARA'
  | 'BOSS_TAKESHI'
  | 'BOSS_DEMIAN'
  | 'CREDITS';

const SOUND_FILES: Record<SoundId, { url: string; volume: number; loop?: boolean }> = {
  'bgm-arena': { url: '/assets/audio/bgm-arena.mp3', volume: 0.3, loop: true },
  'bgm-menu': { url: '/assets/audio/bgm-menu.mp3', volume: 0.32, loop: true },
  'bgm-hub': { url: '/assets/audio/bgm-hub.mp3', volume: 0.32, loop: true },
  'bgm-deck': { url: '/assets/audio/bgm-deck.mp3', volume: 0.3, loop: true },
  'bgm-boss-lara': { url: '/assets/audio/bgm-boss-lara.mp3', volume: 0.32, loop: true },
  'bgm-boss-takeshi': { url: '/assets/audio/bgm-boss-takeshi.mp3', volume: 0.32, loop: true },
  'bgm-boss-demian': { url: '/assets/audio/bgm-boss-demian.mp3', volume: 0.32, loop: true },
  'bgm-credits': { url: '/assets/audio/bgm-credits.mp3', volume: 0.32, loop: true },
  'sfx-card-tap': { url: '/assets/audio/sfx-card-tap.mp3', volume: 0.55 },
  'sfx-dice-roll': { url: '/assets/audio/sfx-dice-roll.mp3', volume: 0.65 },
  'sfx-invoke': { url: '/assets/audio/sfx-invoke.mp3', volume: 0.55 },
  'sfx-attack': { url: '/assets/audio/sfx-attack.mp3', volume: 0.65 },
  'sfx-phase': { url: '/assets/audio/sfx-phase.mp3', volume: 0.4 },
  'sfx-explosion': { url: '/assets/audio/sfx-explosion.mp3', volume: 0.7 },
  'sfx-victory': { url: '/assets/audio/sfx-victory.mp3', volume: 0.6 }
};

export const MUSIC_CONTEXT_TRACKS: Record<MusicContext, SoundId> = {
  MENU: 'bgm-menu',
  HUB: 'bgm-hub',
  DECK_BUILDER: 'bgm-deck',
  DUEL_STANDARD: 'bgm-arena',
  BOSS_LARA: 'bgm-boss-lara',
  BOSS_TAKESHI: 'bgm-boss-takeshi',
  BOSS_DEMIAN: 'bgm-boss-demian',
  CREDITS: 'bgm-credits'
};

export function getMusicContextForDeck(aiDeckId: string, isTutorial = false): MusicContext {
  if (isTutorial) return 'HUB';
  switch (aiDeckId) {
    case 'amazonica-force':
      return 'BOSS_LARA';
    case 'takeshi-neo-blade':
      return 'BOSS_TAKESHI';
    case 'demian-crimson-pact':
      return 'BOSS_DEMIAN';
    default:
      return 'DUEL_STANDARD';
  }
}

export type MusicStage = 1 | 2 | 3;

export const MUSIC_STAGE_TRACKS: Record<MusicStage, { soundId: SoundId; speed: number }> = {
  1: { soundId: 'bgm-arena', speed: 1.0 },
  2: { soundId: 'bgm-arena', speed: 1.07 },
  3: { soundId: 'bgm-arena', speed: 1.15 }
};

export function getMusicStageForLevel(highestColumnLevel: number): MusicStage {
  if (highestColumnLevel >= 7) return 3;
  if (highestColumnLevel >= 4) return 2;
  return 1;
}

export const DEFAULT_MUSIC_VOLUME = DEFAULT_USER_PREFERENCES.musicVolume;
export const DEFAULT_SFX_VOLUME = DEFAULT_USER_PREFERENCES.sfxVolume;

const DEFAULT_CROSSFADE_MS = 500;
const CROSSFADE_STEP_MS = 40;

export class SoundManager {
  private soundApi: PixiSoundInstance | null = null;
  private loadingPromise: Promise<PixiSoundInstance | null> | null = null;
  private musicVolume: number;
  private sfxVolume: number;
  private bgmRequested = false;
  private musicStage: MusicStage = 1;
  private musicContext: MusicContext = 'MENU';
  private activeBgmId: SoundId | null = null;
  private crossfadeTimer: ReturnType<typeof setInterval> | null = null;

  constructor() {
    const prefs = loadUserPreferences();
    this.musicVolume = prefs.musicVolume;
    this.sfxVolume = prefs.sfxVolume;
  }

  private isMusicId(id: SoundId): boolean {
    return id.startsWith('bgm-');
  }

  private isDuelContext(context: MusicContext): boolean {
    return (
      context === 'DUEL_STANDARD' ||
      context === 'BOSS_LARA' ||
      context === 'BOSS_TAKESHI' ||
      context === 'BOSS_DEMIAN'
    );
  }

  private getContextSpeed(): number {
    return this.isDuelContext(this.musicContext) ? MUSIC_STAGE_TRACKS[this.musicStage].speed : 1.0;
  }

  private getEffectiveVolume(id: SoundId): number {
    return SOUND_FILES[id].volume * (this.isMusicId(id) ? this.musicVolume : this.sfxVolume);
  }

  private clearCrossfadeTimer(): void {
    if (this.crossfadeTimer !== null) {
      clearInterval(this.crossfadeTimer);
      this.crossfadeTimer = null;
    }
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
                preload: !this.isMusicId(soundId),
                volume: this.getEffectiveVolume(soundId),
                loop: Boolean(cfg.loop)
              });
            }
          }
          if (this.bgmRequested && this.musicVolume > 0) {
            const targetId = MUSIC_CONTEXT_TRACKS[this.musicContext];
            this.playTrackImmediate(sound, targetId);
          }
          return sound;
        })
        .catch(() => null);
    }
    return this.loadingPromise;
  }

  private playTrackImmediate(api: PixiSoundInstance, targetId: SoundId): void {
    try {
      if (api.exists(targetId)) {
        api.volume(targetId, this.getEffectiveVolume(targetId));
      }
      if (!api.find(targetId)?.isPlaying) {
        api.play(targetId, { loop: true, speed: this.getContextSpeed() });
      }
      this.activeBgmId = targetId;
    } catch {
      // Ignore browser autoplay restrictions until user gesture
    }
  }

  private stopAllMusicExcept(api: PixiSoundInstance, keepId: SoundId | null): void {
    for (const alias of Object.keys(SOUND_FILES) as SoundId[]) {
      if (!this.isMusicId(alias) || alias === keepId) continue;
      try {
        api.stop(alias);
      } catch {
        // Ignore
      }
    }
  }

  init(): void {
    void this.ensureLoaded();
  }

  getMusicContext(): MusicContext {
    return this.musicContext;
  }

  setMusicContext(context: MusicContext, options?: { crossfadeMs?: number }): void {
    const contextChanged = context !== this.musicContext;
    this.musicContext = context;
    const nextTrack = MUSIC_CONTEXT_TRACKS[context];

    if (typeof window === 'undefined' || typeof document === 'undefined') return;
    if (!this.bgmRequested) return;
    if (!contextChanged && this.activeBgmId === nextTrack) return;

    const prevTrack = this.activeBgmId;
    const crossfadeMs = Math.max(0, options?.crossfadeMs ?? DEFAULT_CROSSFADE_MS);

    void this.ensureLoaded().then((api) => {
      if (!api || !this.bgmRequested || this.musicVolume <= 0 || this.musicContext !== context) {
        return;
      }

      this.clearCrossfadeTimer();

      if (prevTrack && prevTrack === nextTrack) {
        this.playTrackImmediate(api, nextTrack);
        const inst = api.find(nextTrack);
        if (inst) inst.speed = this.getContextSpeed();
        return;
      }

      const nextSound = api.find(nextTrack) as { isLoaded?: boolean } | undefined;
      if (!prevTrack || crossfadeMs <= 0 || nextSound?.isLoaded === false) {
        this.stopAllMusicExcept(api, nextTrack);
        this.playTrackImmediate(api, nextTrack);
        return;
      }

      const prevTargetVol = this.getEffectiveVolume(prevTrack);
      const nextTargetVol = this.getEffectiveVolume(nextTrack);
      const totalSteps = Math.max(1, Math.round(crossfadeMs / CROSSFADE_STEP_MS));
      let step = 0;

      try {
        this.stopAllMusicExcept(api, prevTrack);
        if (api.exists(nextTrack)) {
          api.volume(nextTrack, 0);
        }
        api.play(nextTrack, { loop: true, speed: this.getContextSpeed(), volume: 0 });
        this.activeBgmId = nextTrack;
      } catch {
        this.stopAllMusicExcept(api, nextTrack);
        this.playTrackImmediate(api, nextTrack);
        return;
      }

      this.crossfadeTimer = setInterval(() => {
        if (!this.bgmRequested || this.musicContext !== context) {
          this.clearCrossfadeTimer();
          return;
        }
        step++;
        const progress = Math.min(1, step / totalSteps);
        try {
          if (api.exists(prevTrack)) {
            api.volume(prevTrack, prevTargetVol * (1 - progress));
          }
          if (api.exists(nextTrack)) {
            api.volume(nextTrack, nextTargetVol * progress);
          }
          if (progress >= 1) {
            api.stop(prevTrack);
            this.clearCrossfadeTimer();
          }
        } catch {
          this.clearCrossfadeTimer();
        }
      }, CROSSFADE_STEP_MS);
    });
  }

  startAmbientBgm(context?: MusicContext): void {
    if (context) {
      this.musicContext = context;
    }
    if (typeof window === 'undefined' || typeof document === 'undefined') return;
    this.bgmRequested = true;
    const targetId = MUSIC_CONTEXT_TRACKS[this.musicContext];
    void this.ensureLoaded().then((api) => {
      if (!api || !this.bgmRequested || this.musicVolume <= 0) return;
      if (this.activeBgmId && this.activeBgmId !== targetId) {
        this.setMusicContext(this.musicContext);
        return;
      }
      this.playTrackImmediate(api, targetId);
    });
  }

  getMusicStage(): MusicStage {
    return this.musicStage;
  }

  setMusicStage(stage: MusicStage): void {
    if (stage === this.musicStage) return;
    this.musicStage = stage;
    const api = this.soundApi;
    if (!api || !this.bgmRequested || !this.activeBgmId) return;
    try {
      const inst = api.find(this.activeBgmId);
      if (inst) inst.speed = this.getContextSpeed();
    } catch {
      // Ignore audio backend errors
    }
  }

  stopAmbientBgm(): void {
    this.clearCrossfadeTimer();
    this.bgmRequested = false;
    this.activeBgmId = null;
    if (!this.soundApi) return;
    this.stopAllMusicExcept(this.soundApi, null);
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
    if (this.soundApi) {
      for (const alias of Object.keys(SOUND_FILES) as SoundId[]) {
        if (!this.isMusicId(alias)) continue;
        try {
          if (this.soundApi.exists(alias)) {
            this.soundApi.volume(alias, this.getEffectiveVolume(alias));
          }
        } catch {
          // Ignore audio backend errors
        }
      }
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
