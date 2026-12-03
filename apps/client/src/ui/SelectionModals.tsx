import { getCardDefinition } from '@invokation/engine';
import { useEffect, useRef } from 'preact/hooks';
import { getCardArtworkUrl } from '../arena/assets.js';
import { EN_MESSAGES } from '../i18n/en.js';
import type { ClientSnapshot, MatchController } from '../state/types.js';
import { CardFace } from './CardFace.js';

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
    sel.kind === 'SELECT_CARD_POOL' ||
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
  const dialogClass =
    sel.kind === 'SELECT_CARD_POOL' ? 'game-dialog is-card-picker' : 'game-dialog';

  return (
    <dialog
      ref={dialogRef}
      class={dialogClass}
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
            {sel.actionKinds && sel.actionKinds.length > 0
              ? sel.actionKinds.map((ak) => (
                  <button
                    key={ak.kind}
                    type="button"
                    class="primary-btn"
                    onClick={() => controller.selectCardActionKind(sel.cardInstanceId, ak.kind)}
                  >
                    {ak.label}
                  </button>
                ))
              : sel.options.map((opt, idx) => (
                  <button
                    key={idx}
                    type="button"
                    class="primary-btn"
                    onClick={() => controller.chooseEffectOption(opt)}
                  >
                    {opt.label}
                  </button>
                ))}
          </div>
          <div class="dialog-actions">
            <button
              type="button"
              class="ghost-btn"
              autofocus
              onClick={() => controller.cancelSelection()}
            >
              {EN_MESSAGES.cancel}
            </button>
          </div>
        </div>
      )}

      {sel.kind === 'SELECT_CARD_POOL' && (
        <div class="dialog-content">
          <div class="dialog-header-row">
            <div>
              <h1 id="modal-title">{sel.title}</h1>
              <p class="dialog-sub">
                {sel.subtitle} · <strong>{sel.cardInstanceIds.length}</strong> eligible card(s)
              </p>
            </div>
            <span class="zone-badge">{sel.sourceZone}</span>
          </div>
          {snapshot.errorMessage && <p class="dialog-error">{snapshot.errorMessage}</p>}
          <div class="card-pool-grid">
            {sel.cardInstanceIds.map((id) => {
              const inst = view.visibleCards[id] ?? view.searchableDeckCards[id];
              if (!inst) return null;
              const def = getCardDefinition(inst.definitionCode);
              return (
                <button
                  key={id}
                  type="button"
                  class="card-pool-tile"
                  onClick={() => controller.pickCardFromPool(id)}
                  aria-label={`${def.name}${def.level !== null ? `, Level ${def.level}` : ''}${def.force !== null ? `, Force ${def.force}` : ''}`}
                >
                  <div class="card-pool-face">
                    <CardFace instance={inst} view={view} />
                  </div>
                  <span class="card-pool-caption">
                    {def.name}
                    {def.level !== null ? ` · Lv${def.level}` : ''}
                  </span>
                </button>
              );
            })}
          </div>
          <div class="dialog-actions">
            {sel.stepBackState && (
              <button
                type="button"
                class="ghost-btn"
                onClick={() => controller.stepBackSelection()}
              >
                {EN_MESSAGES.back}
              </button>
            )}
            <button
              type="button"
              class="ghost-btn"
              autofocus
              onClick={() => controller.cancelSelection()}
            >
              {EN_MESSAGES.cancel}
            </button>
          </div>
        </div>
      )}

      {sel.kind === 'SELECT_EFFECT_TARGET' && (
        <div class="dialog-content">
          <h1 id="modal-title">{sel.title ?? EN_MESSAGES.prompts.selectEffectTarget}</h1>
          {sel.subtitle && <p class="dialog-sub">{sel.subtitle}</p>}
          {snapshot.errorMessage && <p class="dialog-error">{snapshot.errorMessage}</p>}
          <div class="dialog-options">
            {sel.options.map((opt, idx) => (
              <button
                key={idx}
                type="button"
                class="primary-btn"
                onClick={() => controller.chooseEffectOption(opt)}
              >
                {opt.label}
              </button>
            ))}
          </div>
          <div class="dialog-actions">
            {sel.stepBackState && (
              <button
                type="button"
                class="ghost-btn"
                onClick={() => controller.stepBackSelection()}
              >
                {EN_MESSAGES.back}
              </button>
            )}
            <button
              type="button"
              class="ghost-btn"
              autofocus
              onClick={() => controller.cancelSelection()}
            >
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
            <button
              type="button"
              class="ghost-btn"
              autofocus
              onClick={() => controller.cancelSelection()}
            >
              {EN_MESSAGES.close}
            </button>
          </div>
        </div>
      )}
    </dialog>
  );
}
