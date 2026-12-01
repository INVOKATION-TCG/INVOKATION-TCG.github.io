import { getCardDefinition } from '@invokation/engine';
import { useEffect, useRef } from 'preact/hooks';
import { getCardArtworkUrl } from '../arena/assets.js';
import { EN_MESSAGES } from '../i18n/en.js';
import type { ClientSnapshot, MatchController } from '../state/types.js';

interface SelectionModalsProps {
  snapshot: ClientSnapshot;
  controller: MatchController;
}

export function SelectionModals({ snapshot, controller }: SelectionModalsProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const sel = snapshot.selection;
  const view = snapshot.humanView;

  const isModalOpen =
    sel.kind === 'CHOOSE_CARD_ACTION' ||
    sel.kind === 'SELECT_EFFECT_TARGET' ||
    sel.kind === 'DISCARD_TO_LIMIT' ||
    sel.kind === 'INSPECT_ZONE';

  useEffect(() => {
    const el = dialogRef.current;
    if (!el) return;
    if (isModalOpen && !el.open) {
      el.showModal();
    } else if (!isModalOpen && el.open) {
      el.close();
    }
  }, [isModalOpen]);

  if (!view || !isModalOpen) {
    return <dialog ref={dialogRef} class="game-dialog" />;
  }

  const isBlocking = sel.kind === 'DISCARD_TO_LIMIT';

  return (
    <dialog
      ref={dialogRef}
      class="game-dialog"
      aria-labelledby="modal-title"
      {...({ closedby: isBlocking ? 'none' : 'any' } as Record<string, unknown>)}
      onCancel={(e) => {
        if (isBlocking) {
          e.preventDefault();
        } else {
          controller.cancelSelection();
        }
      }}
    >
      {sel.kind === 'CHOOSE_CARD_ACTION' && (
        <div class="dialog-content">
          <h1 id="modal-title">{EN_MESSAGES.prompts.chooseAction}</h1>
          {snapshot.errorMessage && <p class="dialog-error">{snapshot.errorMessage}</p>}
          <div class="dialog-options">
            {sel.options.map((opt, idx) => (
              <button
                key={idx}
                type="button"
                class="primary-btn"
                onClick={() => controller.dispatchExplicitMove(opt.move)}
              >
                {opt.label}
              </button>
            ))}
          </div>
          <div class="dialog-actions">
            <button type="button" class="ghost-btn" onClick={() => controller.cancelSelection()}>
              {EN_MESSAGES.cancel}
            </button>
          </div>
        </div>
      )}

      {sel.kind === 'SELECT_EFFECT_TARGET' && (
        <div class="dialog-content">
          <h1 id="modal-title">{EN_MESSAGES.prompts.selectEffectTarget}</h1>
          {snapshot.errorMessage && <p class="dialog-error">{snapshot.errorMessage}</p>}
          <div class="dialog-options">
            {sel.options.map((opt, idx) => (
              <button
                key={idx}
                type="button"
                class="primary-btn"
                onClick={() => controller.dispatchExplicitMove(opt.move)}
              >
                {opt.label}
              </button>
            ))}
          </div>
          <div class="dialog-actions">
            <button type="button" class="ghost-btn" onClick={() => controller.cancelSelection()}>
              {EN_MESSAGES.cancel}
            </button>
          </div>
        </div>
      )}

      {sel.kind === 'DISCARD_TO_LIMIT' && (
        <div class="dialog-content">
          <h1 id="modal-title">{EN_MESSAGES.prompts.discardExcess(sel.requiredCount)}</h1>
          <p class="dialog-sub">
            Selected {sel.selectedIds.length} / {sel.requiredCount}
          </p>
          <div class="zone-card-grid">
            {view.self.hand.map((id) => {
              const inst = view.visibleCards[id];
              if (!inst) return null;
              const def = getCardDefinition(inst.definitionCode);
              const picked = sel.selectedIds.includes(id);
              return (
                <button
                  key={id}
                  type="button"
                  class={`zone-card-tile ${picked ? 'is-picked' : ''}`}
                  onClick={() => controller.toggleDiscardCard(id)}
                >
                  <img src={getCardArtworkUrl(def.artworkFile)} alt={def.name} />
                  <span>{def.name}</span>
                </button>
              );
            })}
          </div>
          <div class="dialog-actions">
            <button
              type="button"
              class="primary-btn"
              disabled={sel.selectedIds.length !== sel.requiredCount}
              onClick={() => controller.confirmDiscard()}
            >
              {EN_MESSAGES.confirmDiscard}
            </button>
          </div>
        </div>
      )}

      {sel.kind === 'INSPECT_ZONE' && (
        <div class="dialog-content">
          <h1 id="modal-title">{sel.title}</h1>
          <div class="zone-card-grid">
            {[...sel.cardInstanceIds].reverse().map((id) => {
              const inst = view.visibleCards[id];
              if (!inst) return null;
              const def = getCardDefinition(inst.definitionCode);
              return (
                <button
                  key={id}
                  type="button"
                  class="zone-card-tile"
                  onClick={() => {
                    controller.inspectCard(id);
                    controller.cancelSelection();
                  }}
                >
                  <img src={getCardArtworkUrl(def.artworkFile)} alt={def.name} />
                  <span>
                    {def.name}
                    {def.level !== null ? ` (Lv${def.level})` : ''}
                  </span>
                </button>
              );
            })}
          </div>
          <div class="dialog-actions">
            <button type="button" class="ghost-btn" autofocus onClick={() => controller.cancelSelection()}>
              {EN_MESSAGES.close}
            </button>
          </div>
        </div>
      )}
    </dialog>
  );
}
