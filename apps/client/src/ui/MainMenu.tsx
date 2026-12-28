import { useEffect, useRef, useState } from 'preact/hooks';
import {
  MAIN_SCREEN_FILENAME,
  TITLE_CHARACTER_FILES,
  getAvatarAssetUrl,
  getCharacterAssetUrl,
  getStageAssetUrl
} from '../arena/assets.js';
import { getAvatarById } from '../config/avatars.js';
import { LOCALE_LABELS, SUPPORTED_LOCALES, getMessages } from '../i18n/index.js';
import { exitNativeApp, isNativeApp } from '../native/capacitor-bridge.js';
import type { ClientSnapshot, MatchController } from '../state/types.js';
import type { AiPacingSpeed, AppPlayMode } from '../state/user-preferences.js';
import { AnimatedAssetBackdrop } from './AnimatedAssetBackdrop.js';
import { AvatarPickerModal } from './AvatarPickerModal.js';

interface MainMenuProps {
  snapshot: ClientSnapshot;
  controller: MatchController;
  onOpenQuickMatch: () => void;
  onOpenStory: () => void;
  onOpenDeckBuilder: () => void;
  onOpenMarket: () => void;
}

const PACING_OPTIONS: readonly AiPacingSpeed[] = ['FAST', 'NORMAL', 'SLOW'];
const PLAY_MODES: readonly AppPlayMode[] = ['PLAYER', 'DEV'];

export function MainMenu({ snapshot, controller, onOpenQuickMatch, onOpenStory, onOpenDeckBuilder, onOpenMarket }: MainMenuProps) {
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [avatarPickerOpen, setAvatarPickerOpen] = useState(false);
  const titleScreenRef = useRef<HTMLElement>(null);
  const settingsDialogRef = useRef<HTMLDialogElement>(null);
  const playModeDialogRef = useRef<HTMLDialogElement>(null);
  const t = getMessages(snapshot.locale);
  const currentAvatar = getAvatarById(snapshot.selectedPlayerAvatarId);

  useEffect(() => {
    const rootEl = titleScreenRef.current;
    if (!rootEl || typeof window === 'undefined') return;

    const resetParallax = () => {
      rootEl.style.setProperty('--title-px', '0');
      rootEl.style.setProperty('--title-py', '0');
    };

    const reducedMotion =
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const finePointer =
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(pointer: fine)').matches;

    if (!snapshot.animationsEnabled || reducedMotion || !finePointer) {
      resetParallax();
      return;
    }

    let rafId: number | null = null;
    let targetX = 0;
    let targetY = 0;

    const applyParallax = () => {
      rafId = null;
      rootEl.style.setProperty('--title-px', targetX.toFixed(3));
      rootEl.style.setProperty('--title-py', targetY.toFixed(3));
    };

    const handlePointerMove = (e: PointerEvent) => {
      const w = window.innerWidth || 1;
      const h = window.innerHeight || 1;
      targetX = Math.max(-1, Math.min(1, (e.clientX / w - 0.5) * 2));
      targetY = Math.max(-1, Math.min(1, (e.clientY / h - 0.5) * 2));
      if (rafId === null) {
        rafId = window.requestAnimationFrame(applyParallax);
      }
    };

    const handlePointerLeave = () => {
      targetX = 0;
      targetY = 0;
      if (rafId === null) {
        rafId = window.requestAnimationFrame(applyParallax);
      }
    };

    window.addEventListener('pointermove', handlePointerMove, { passive: true });
    window.addEventListener('pointerleave', handlePointerLeave, { passive: true });
    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerleave', handlePointerLeave);
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      resetParallax();
    };
  }, [snapshot.animationsEnabled]);

  useEffect(() => {
    const el = settingsDialogRef.current;
    if (!el) return;
    if (settingsOpen && !el.open) {
      el.showModal();
    } else if (!settingsOpen && el.open) {
      el.close();
    }
  }, [settingsOpen]);

  useEffect(() => {
    const el = playModeDialogRef.current;
    if (!el) return;
    if (snapshot.playMode === null && !el.open) {
      el.showModal();
    } else if (snapshot.playMode !== null && el.open) {
      el.close();
    }
  }, [snapshot.playMode]);

  return (
    <main
      ref={titleScreenRef}
      class={`title-screen ${snapshot.animationsEnabled ? '' : 'is-motion-paused'}`}
    >
      <AnimatedAssetBackdrop
        staticSrc={getStageAssetUrl(MAIN_SCREEN_FILENAME)}
        targetAsset={MAIN_SCREEN_FILENAME}
        className="title-screen-bg"
        enabled={snapshot.animationsEnabled}
        onToggleEnabled={() => controller.toggleAnimations()}
        pauseLabel={t.pauseBackgroundAnimation}
        playLabel={t.playBackgroundAnimation}
        showPauseButton
        fetchPriority="high"
      />
      <div class="title-screen-vignette" aria-hidden="true" />

      <div class="title-characters-stage" aria-hidden="true">
        <div class="title-char-wrap is-mage">
          <div class="title-mage-aura" />
          <img
            src={getCharacterAssetUrl(TITLE_CHARACTER_FILES.mage)}
            alt=""
            class="title-char-img"
            decoding="async"
            draggable={false}
          />
        </div>
        <div class="title-char-wrap is-lionheart">
          <img
            src={getCharacterAssetUrl(TITLE_CHARACTER_FILES.lionheart)}
            alt=""
            class="title-char-img"
            decoding="async"
            draggable={false}
          />
        </div>
        <div class="title-char-wrap is-amazonica">
          <img
            src={getCharacterAssetUrl(TITLE_CHARACTER_FILES.amazonica)}
            alt=""
            class="title-char-img"
            decoding="async"
            draggable={false}
          />
        </div>
      </div>

      <div class="title-top-bar">
        <button
          type="button"
          class="ghost-btn title-avatar-btn"
          onClick={() => setAvatarPickerOpen(true)}
          aria-label={t.selectAvatar}
        >
          <img
            src={getAvatarAssetUrl(currentAvatar.squareFile)}
            alt={currentAvatar.name[snapshot.locale]}
            class="title-avatar-thumb"
          />
          <span>{currentAvatar.name[snapshot.locale]}</span>
        </button>

        <div class="title-top-actions">
          {snapshot.playMode === 'DEV' && (
            <span class="dev-sandbox-badge">{t.playModeBadgeDev}</span>
          )}
          <div class="menu-locale-switch" role="group" aria-label={t.languageLabel}>
          {SUPPORTED_LOCALES.map((loc) => (
            <button
              key={loc}
              type="button"
              class={`ai-pacing-btn ${snapshot.locale === loc ? 'is-active' : ''}`}
              aria-pressed={snapshot.locale === loc}
              onClick={() => controller.setLocale(loc)}
            >
              {LOCALE_LABELS[loc]}
            </button>
          ))}
        </div>

        <button
          type="button"
          class="ghost-btn title-settings-btn"
          onClick={() => setSettingsOpen(true)}
        >
          {t.optionsTitle}
        </button>
        </div>
      </div>

      <header class="title-hero">
        <h1>{t.appTitle}</h1>
        <p class="title-book-subtitle">{t.bookSubtitle}</p>
      </header>

      <nav class="title-nav-panel" aria-label={t.appTitle}>
        {snapshot.hasActiveMatch && (
          <button
            type="button"
            class="primary-btn title-mode-btn is-featured"
            onClick={() => controller.resumeMatch()}
          >
            <span>{t.resumeMatch}</span>
          </button>
        )}

        <button
          type="button"
          class={`${snapshot.hasActiveMatch ? 'ghost-btn' : 'primary-btn'} title-mode-btn is-featured`}
          onClick={onOpenQuickMatch}
        >
          <span>{t.modeQuickMatch}</span>
        </button>

        <button type="button" class="ghost-btn title-mode-btn" onClick={onOpenStory}>
          <span>{t.modeStory}</span>
        </button>

        <button type="button" class="ghost-btn title-mode-btn" onClick={onOpenDeckBuilder}>
          <span>{t.modeDeckBuilder}</span>
        </button>

        <button type="button" class="ghost-btn title-mode-btn" onClick={onOpenMarket}>
          <span>{t.modeMarket}</span>
        </button>

        {isNativeApp() && (
          <button
            type="button"
            class="ghost-btn title-mode-btn"
            onClick={() => void exitNativeApp()}
          >
            <span>{t.exitApp}</span>
          </button>
        )}
      </nav>

      <dialog
        ref={settingsDialogRef}
        class="game-dialog title-settings-dialog"
        aria-labelledby="title-settings-heading"
        onCancel={() => setSettingsOpen(false)}
        onClick={(e) => {
          if (e.target === e.currentTarget) setSettingsOpen(false);
        }}
      >
        <div class="dialog-content">
          <div class="dialog-header-row">
            <h1 id="title-settings-heading">{t.optionsTitle}</h1>
            <button
              type="button"
              class="ghost-btn"
              autofocus
              onClick={() => setSettingsOpen(false)}
            >
              {t.close}
            </button>
          </div>

          <div class="title-settings-list">
            <div class="title-setting-row">
              <div>
                <strong>{t.languageLabel}</strong>
                <small>{t.languageHint}</small>
              </div>
              <div class="menu-locale-switch" role="group" aria-label={t.languageLabel}>
                {SUPPORTED_LOCALES.map((loc) => (
                  <button
                    key={`dlg-${loc}`}
                    type="button"
                    class={`ai-pacing-btn ${snapshot.locale === loc ? 'is-active' : ''}`}
                    aria-pressed={snapshot.locale === loc}
                    onClick={() => controller.setLocale(loc)}
                  >
                    {LOCALE_LABELS[loc]}
                  </button>
                ))}
              </div>
            </div>

            <label class="title-setting-row" title={t.accessibilityHint}>
              <div>
                <strong>{t.accessibilityLabel}</strong>
                <small>{t.accessibilityHint}</small>
              </div>
              <input
                type="checkbox"
                {...({ switch: '' } as Record<string, unknown>)}
                class="ui-switch"
                checked={snapshot.accessibilityEnabled}
                onChange={() => controller.toggleAccessibilityMode()}
              />
            </label>

            <label class="title-setting-row" title={t.animationsHint}>
              <div>
                <strong>{t.animationsLabel}</strong>
                <small>{t.animationsHint}</small>
              </div>
              <input
                type="checkbox"
                {...({ switch: '' } as Record<string, unknown>)}
                class="ui-switch"
                checked={snapshot.animationsEnabled}
                onChange={() => controller.toggleAnimations()}
              />
            </label>

            <label class="title-setting-row" title={t.bluffHint}>
              <div>
                <strong>{t.bluffLabel}</strong>
                <small>{t.bluffHint}</small>
              </div>
              <input
                type="checkbox"
                {...({ switch: '' } as Record<string, unknown>)}
                class="ui-switch"
                checked={snapshot.bluffEnabled}
                onChange={() => controller.toggleBluffMode()}
              />
            </label>

            <div class="title-setting-row">
              <div>
                <strong>{t.aiPacingLabel}</strong>
                <small>{t.aiPacingHint}</small>
              </div>
              <div class="menu-locale-switch" role="group" aria-label={t.aiPacingLabel}>
                {PACING_OPTIONS.map((speed) => (
                  <button
                    key={speed}
                    type="button"
                    class={`ai-pacing-btn ${snapshot.aiPacing === speed ? 'is-active' : ''}`}
                    aria-pressed={snapshot.aiPacing === speed}
                    onClick={() => controller.setAiPacing(speed)}
                  >
                    {t.aiPacingOptions[speed]}
                  </button>
                ))}
              </div>
            </div>

            <div class="title-setting-row">
              <div>
                <strong>{t.playModeLabel}</strong>
                <small>{t.playModeHint}</small>
              </div>
              <div class="menu-locale-switch" role="group" aria-label={t.playModeLabel}>
                {PLAY_MODES.map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    class={`ai-pacing-btn ${snapshot.playMode === mode ? 'is-active' : ''}`}
                    aria-pressed={snapshot.playMode === mode}
                    onClick={() => controller.setPlayMode(mode)}
                  >
                    {mode === 'DEV' ? t.playModeDev : t.playModePlayer}
                  </button>
                ))}
              </div>
            </div>

            <div class="title-setting-row">
              <div>
                <strong>{t.resetProgressLabel}</strong>
                <small>{t.resetProgressHint}</small>
              </div>
              <button
                type="button"
                class="danger-btn"
                onClick={() => {
                  if (window.confirm(t.resetProgressConfirm)) {
                    setSettingsOpen(false);
                    controller.resetPlayerProgress();
                  }
                }}
              >
                {t.resetProgressBtn}
              </button>
            </div>
          </div>
        </div>
      </dialog>

      <dialog
        ref={playModeDialogRef}
        class="game-dialog play-mode-picker-dialog"
        aria-labelledby="play-mode-picker-heading"
        onCancel={(e) => e.preventDefault()}
      >
        <div class="dialog-content">
          <h1 id="play-mode-picker-heading">{t.playModePickerTitle}</h1>
          <p class="subtitle">{t.playModePickerSubtitle}</p>
          <div class="play-mode-cards">
            <button
              type="button"
              class="play-mode-card is-player"
              onClick={() => controller.setPlayMode('PLAYER')}
            >
              <strong>{t.playModePlayer}</strong>
              <span>{t.playModePlayerDesc}</span>
            </button>
            <button
              type="button"
              class="play-mode-card is-dev"
              onClick={() => controller.setPlayMode('DEV')}
            >
              <strong>{t.playModeDev}</strong>
              <span>{t.playModeDevDesc}</span>
            </button>
          </div>
        </div>
      </dialog>

      <AvatarPickerModal
        open={avatarPickerOpen}
        snapshot={snapshot}
        controller={controller}
        onClose={() => setAvatarPickerOpen(false)}
      />
    </main>
  );
}
