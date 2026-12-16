import { useEffect, useRef, useState } from 'preact/hooks';
import { MAIN_SCREEN_FILENAME, getAvatarAssetUrl, getStageAssetUrl } from '../arena/assets.js';
import { AVATAR_CATALOG, getAvatarById } from '../config/avatars.js';
import { getMessages } from '../i18n/index.js';
import { loadCampaignProgress } from '../state/campaign-progress.js';
import { isAvatarUnlocked } from '../state/unlocks.js';
import type { ClientSnapshot, MatchController } from '../state/types.js';

interface AvatarPickerModalProps {
  open: boolean;
  snapshot: ClientSnapshot;
  controller: MatchController;
  onClose: () => void;
}

export function AvatarPickerModal({
  open,
  snapshot,
  controller,
  onClose
}: AvatarPickerModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [previewId, setPreviewId] = useState<string>(snapshot.selectedPlayerAvatarId);
  const t = getMessages(snapshot.locale);

  useEffect(() => {
    if (open) {
      setPreviewId(snapshot.selectedPlayerAvatarId);
    }
  }, [open, snapshot.selectedPlayerAvatarId]);

  useEffect(() => {
    const el = dialogRef.current;
    if (!el) return;
    if (open && !el.open) {
      el.showModal();
    } else if (!open && el.open) {
      el.close();
    }
  }, [open]);

  const previewAvatar = getAvatarById(previewId);
  const isDev = snapshot.playMode === 'DEV';
  const unlockedAvatars = loadCampaignProgress().unlockedAvatars;
  const previewUnlocked = isAvatarUnlocked(previewAvatar.id, { isDev, unlockedAvatars });

  return (
    <dialog
      ref={dialogRef}
      class="game-dialog is-avatar-picker"
      aria-labelledby="avatar-picker-title"
      onCancel={onClose}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div class="avatar-picker-shell">
        <img
          src={getStageAssetUrl(MAIN_SCREEN_FILENAME)}
          alt=""
          class="avatar-picker-bg"
          aria-hidden="true"
        />
        <div class="avatar-picker-scrim" aria-hidden="true" />

        <header class="avatar-picker-header">
          <button
            type="button"
            class="ghost-btn avatar-back-btn"
            onClick={onClose}
            aria-label={t.close}
          >
            ◂
          </button>
          <h1 id="avatar-picker-title">{t.selectAvatar}</h1>
        </header>

        <div class="avatar-picker-layout">
          <div class="avatar-medallion-grid" role="listbox" aria-label={t.selectAvatar}>
            {AVATAR_CATALOG.map((av) => {
              const isSelected = av.id === previewAvatar.id;
              const isEquipped = av.id === snapshot.selectedPlayerAvatarId;
              const unlocked = isAvatarUnlocked(av.id, { isDev, unlockedAvatars });
              const localizedName = av.name[snapshot.locale];
              return (
                <button
                  key={av.id}
                  type="button"
                  role="option"
                  aria-selected={isSelected}
                  class={`avatar-medallion-btn ${isSelected ? 'is-selected' : ''} ${
                    isEquipped ? 'is-equipped' : ''
                  } ${!unlocked ? 'is-locked' : ''}`}
                  title={unlocked ? localizedName : `🔒 ${localizedName}`}
                  onClick={() => setPreviewId(av.id)}
                >
                  <span class="avatar-medallion-ring">
                    <img
                      src={getAvatarAssetUrl(av.squareFile)}
                      alt={localizedName}
                      class="avatar-medallion-img"
                    />
                  </span>
                  {!unlocked && (
                    <span class="avatar-lock-badge" aria-hidden="true">
                      🔒
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          <aside class="avatar-showcase" aria-live="polite">
            <img
              key={previewAvatar.id}
              src={getAvatarAssetUrl(previewAvatar.portraitFile)}
              alt={previewAvatar.name[snapshot.locale]}
              class="avatar-full-portrait"
            />
            <div class="avatar-showcase-footer">
              <div class="avatar-bio-box">
                <h2>{previewAvatar.name[snapshot.locale]}</h2>
                <p>{previewAvatar.bio[snapshot.locale]}</p>
                {!previewUnlocked && <small class="avatar-locked-hint">🔒 {t.avatarLockedHint}</small>}
              </div>
              <button
                type="button"
                class="primary-btn avatar-set-default-btn"
                disabled={!previewUnlocked}
                onClick={() => {
                  if (!previewUnlocked) return;
                  controller.setPlayerAvatar(previewAvatar.id);
                  onClose();
                }}
              >
                {previewUnlocked ? t.setDefaultAvatar : `🔒 ${t.marketLockedBadge}`}
              </button>
            </div>
          </aside>
        </div>
      </div>
    </dialog>
  );
}
