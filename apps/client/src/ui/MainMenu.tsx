import { useEffect, useRef, useState } from 'preact/hooks';
import {
  MAIN_SCREEN_FILENAME,
  getAvatarAssetUrl,
  getStageAssetUrl
} from '../arena/assets.js';
import { getAvatarById } from '../config/avatars.js';
import { LOCALE_LABELS, SUPPORTED_LOCALES, getMessages } from '../i18n/index.js';
import { exitNativeApp, isNativeApp } from '../native/capacitor-bridge.js';
import type { ClientSnapshot, MatchController } from '../state/types.js';
import type { AiPacingSpeed, AppPlayMode } from '../state/user-preferences.js';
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
  const settingsDialogRef = useRef<HTMLDialogElement>(null);
  const playModeDialogRef = useRef<HTMLDialogElement>(null);
  const t = getMessages(snapshot.locale);
  const currentAvatar = getAvatarById(snapshot.selectedPlayerAvatarId);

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
    <main class="title-screen">
      <img
        src={getStageAssetUrl(MAIN_SCREEN_FILENAME)}
        alt=""
        class="title-screen-bg"
        aria-hidden="true"
      />
      <div class="title-screen-vignette" aria-hidden="true" />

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
