import { useEffect } from 'preact/hooks';
import { getAvatarAssetUrl } from '../arena/assets.js';
import { getAvatarById } from '../config/avatars.js';
import { getMessages } from '../i18n/index.js';
import type { ClientSnapshot, MatchController } from '../state/types.js';

interface NarrativeDialogueOverlayProps {
  snapshot: ClientSnapshot;
  controller: MatchController;
}

export function NarrativeDialogueOverlay({
  snapshot,
  controller
}: NarrativeDialogueOverlayProps) {
  const active = snapshot.activeDialogue;

  useEffect(() => {
    if (!active) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        controller.skipDialogue();
        return;
      }
      if (event.key === 'Enter' || event.key === 'ArrowRight') {
        if (
          event.target instanceof HTMLButtonElement ||
          event.target instanceof HTMLInputElement
        ) {
          return;
        }
        event.preventDefault();
        controller.advanceDialogue();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [active, controller]);

  if (!active) {
    return null;
  }

  const { scene, lineIndex } = active;
  const line = scene.lines[lineIndex];
  if (!line) {
    return null;
  }

  const t = getMessages(snapshot.locale);
  const speaker = getAvatarById(line.speakerId);
  const speakerName = speaker.name[snapshot.locale];
  const stageLabel = scene.stageLabel?.[snapshot.locale];
  const isLastLine = lineIndex >= scene.lines.length - 1;

  return (
    <div
      class="narrative-dialogue-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={speakerName}
    >
      <div class={`narrative-dialogue-stage is-side-${line.side}`}>
        <div class="narrative-dialogue-portrait-wrap">
          <img
            class="narrative-dialogue-portrait"
            src={getAvatarAssetUrl(speaker.portraitFile)}
            alt={speakerName}
          />
        </div>

        <section class="narrative-dialogue-box">
          <header class="narrative-dialogue-header">
            <div class="narrative-dialogue-meta">
              <strong class="narrative-dialogue-speaker">{speakerName}</strong>
              {stageLabel && <span class="narrative-dialogue-stage-tag">{stageLabel}</span>}
            </div>

            <div class="narrative-dialogue-header-right">
              <span class="narrative-dialogue-counter">
                {lineIndex + 1} / {scene.lines.length}
              </span>
              <button
                type="button"
                class="ghost-btn narrative-skip-btn"
                onClick={() => controller.skipDialogue()}
              >
                {t.dialogueSkip}
              </button>
            </div>
          </header>

          <p class="narrative-dialogue-text">{line.text[snapshot.locale]}</p>

          <footer class="narrative-dialogue-actions">
            <label class="narrative-skip-seen-toggle">
              <input
                type="checkbox"
                checked={snapshot.skipSeenDialogues}
                onChange={(event) =>
                  controller.setSkipSeenDialogues(event.currentTarget.checked)
                }
              />
              <span>{t.dialogueSkipSeen}</span>
            </label>

            <button
              type="button"
              class="primary-btn narrative-next-btn"
              onClick={() => controller.advanceDialogue()}
            >
              {isLastLine ? t.dialogueContinue : t.dialogueNext}
            </button>
          </footer>
        </section>
      </div>
    </div>
  );
}
