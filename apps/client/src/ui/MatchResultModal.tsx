import { useEffect, useRef } from 'preact/hooks';
import { EN_MESSAGES } from '../i18n/en.js';
import type { ClientSnapshot, MatchController } from '../state/types.js';

interface MatchResultModalProps {
  snapshot: ClientSnapshot;
  controller: MatchController;
}

export function MatchResultModal({ snapshot, controller }: MatchResultModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const view = snapshot.humanView;
  const winner = view?.winner ?? null;

  useEffect(() => {
    const el = dialogRef.current;
    if (!el) return;
    if (winner !== null && !el.open) {
      el.showModal();
    } else if (winner === null && el.open) {
      el.close();
    }
  }, [winner]);

  if (!view || winner === null) {
    return <dialog ref={dialogRef} class="game-dialog" />;
  }

  const title =
    winner === 'p1'
      ? EN_MESSAGES.victory
      : winner === 'p2'
        ? EN_MESSAGES.defeat
        : EN_MESSAGES.draw;

  const reason = (view.winReason && EN_MESSAGES.winReasons[view.winReason]) ?? view.winReason ?? '';

  return (
    <dialog
      ref={dialogRef}
      class="game-dialog result-dialog"
      aria-labelledby="result-title"
      {...({ closedby: 'none' } as Record<string, unknown>)}
    >
      <div class="dialog-content">
        <h1 id="result-title">{title}</h1>
        <p class="dialog-sub">{reason}</p>
        <div class="dialog-actions">
          <button
            type="button"
            class="primary-btn"
            autofocus
            onClick={() => controller.startMatch()}
          >
            {EN_MESSAGES.rematch}
          </button>
          <button type="button" class="ghost-btn" onClick={() => controller.returnToMenu()}>
            {EN_MESSAGES.backToMenu}
          </button>
        </div>
      </div>
    </dialog>
  );
}
