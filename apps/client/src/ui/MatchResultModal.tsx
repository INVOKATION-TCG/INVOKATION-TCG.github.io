import { useEffect, useRef } from 'preact/hooks';
import { getMessages } from '../i18n/index.js';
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

  const t = getMessages(snapshot.locale);
  const title =
    winner === 'p1'
      ? t.victory
      : winner === 'p2'
        ? t.defeat
        : t.draw;

  const reason = (view.winReason && t.winReasons[view.winReason]) ?? view.winReason ?? '';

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
            {t.rematch}
          </button>
          <button type="button" class="ghost-btn" onClick={() => controller.returnToMenu()}>
            {t.backToMenu}
          </button>
        </div>
      </div>
    </dialog>
  );
}
