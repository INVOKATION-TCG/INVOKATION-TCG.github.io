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
  const armedRef = useRef(false);
  const wasOpenRef = useRef(false);
  const lastPreviewCardIdRef = useRef<string | null>(null);
  const sel = snapshot.selection;
  const view = snapshot.humanView;

  const isModalOpen =
    sel.kind === 'CHOOSE_CARD_ACTION' ||
    sel.kind === 'SELECT_CARD_POOL' ||
    sel.kind === 'SELECT_MULTI_CARDS' ||
    sel.kind === 'SELECT_EFFECT_TARGET' ||
    sel.kind === 'DISCARD_TO_LIMIT' ||
    sel.kind === 'INSPECT_ZONE' ||
    sel.kind === 'DEV_AI_HAND';

  if (isModalOpen && !wasOpenRef.current) {
    armedRef.current = false;
  }
  wasOpenRef.current = isModalOpen;

  useEffect(() => {
    const el = dialogRef.current;
    if (!el) return;
    if (isModalOpen && !el.open) {
      el.showModal();
    } else if (!isModalOpen && el.open) {
      el.close();
    }
  }, [isModalOpen]);

  const clearPoolTransitionNames = () => {
    dialogRef.current?.querySelectorAll<HTMLElement>('.card-pool-face').forEach((node) => {
      node.style.viewTransitionName = '';
    });
  };

  const runPoolCardViewTransition = (
    nextCardId: string | null,
    clickedTileFace?: HTMLElement | null
  ) => {
    const doc =
      typeof document !== 'undefined'
        ? (document as Document & {
            startViewTransition?: (cb: () => void | Promise<void>) => { finished: Promise<void> };
          })
        : null;

    if (!doc?.startViewTransition) {
      const closingId =
        sel.kind === 'SELECT_CARD_POOL'
          ? (sel.previewCardId ?? lastPreviewCardIdRef.current)
          : lastPreviewCardIdRef.current;
      controller.previewPoolCard(nextCardId);
      if (nextCardId === null && closingId) {
        requestAnimationFrame(() => {
          dialogRef.current
            ?.querySelector<HTMLElement>(`[data-pool-card-id="${closingId}"]`)
            ?.focus();
        });
      }
      return;
    }

    clearPoolTransitionNames();

    if (nextCardId !== null) {
      lastPreviewCardIdRef.current = nextCardId;
      if (clickedTileFace) {
        clickedTileFace.style.viewTransitionName = 'card-hero';
      }
      const transition = doc.startViewTransition(
        () =>
          new Promise<void>((resolve) => {
            controller.previewPoolCard(nextCardId);
            requestAnimationFrame(() => {
              if (clickedTileFace) {
                clickedTileFace.style.viewTransitionName = '';
              }
              requestAnimationFrame(() => resolve());
            });
          })
      );
      void transition.finished.finally(() => {
        clearPoolTransitionNames();
        dialogRef.current?.querySelector<HTMLElement>('.pool-preview-details .primary-btn')?.focus();
      });
      return;
    }

    const closingId =
      sel.kind === 'SELECT_CARD_POOL'
        ? (sel.previewCardId ?? lastPreviewCardIdRef.current)
        : lastPreviewCardIdRef.current;

    const transition = doc.startViewTransition(
      () =>
        new Promise<void>((resolve) => {
          controller.previewPoolCard(null);
          requestAnimationFrame(() => {
            const tileFace = closingId
              ? dialogRef.current?.querySelector<HTMLElement>(
                  `[data-pool-card-id="${closingId}"] .card-pool-face`
                )
              : null;
            if (tileFace) {
              tileFace.style.viewTransitionName = 'card-hero';
            }
            requestAnimationFrame(() => resolve());
          });
        })
    );
    void transition.finished.finally(() => {
      clearPoolTransitionNames();
      if (closingId) {
        dialogRef.current
          ?.querySelector<HTMLElement>(`[data-pool-card-id="${closingId}"]`)
          ?.focus();
      }
    });
  };

  if (!view || !isModalOpen) {
    return <dialog ref={dialogRef} class="game-dialog" />;
  }

  const isBlocking =
    sel.kind === 'DISCARD_TO_LIMIT' ||
    ((sel.kind === 'SELECT_CARD_POOL' || sel.kind === 'SELECT_EFFECT_TARGET') &&
      sel.promptDeclineAllowed === false);
  const dialogClass =
    sel.kind === 'SELECT_CARD_POOL' || sel.kind === 'SELECT_MULTI_CARDS' || sel.kind === 'DEV_AI_HAND'
      ? 'game-dialog is-card-picker'
      : 'game-dialog';

  return (
    <dialog
      ref={dialogRef}
      class={dialogClass}
      aria-labelledby="modal-title"
      {...({ closedby: isBlocking ? 'none' : 'any' } as Record<string, unknown>)}
      onPointerDownCapture={() => {
        armedRef.current = true;
      }}
      onClickCapture={(e) => {
        if (!armedRef.current && e.detail !== 0) {
          e.preventDefault();
          e.stopPropagation();
        }
      }}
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

      {sel.kind === 'SELECT_CARD_POOL' && (() => {
        const previewInst = sel.previewCardId
          ? (view.visibleCards[sel.previewCardId] ?? view.searchableDeckCards[sel.previewCardId])
          : undefined;
        const previewDef = previewInst ? getCardDefinition(previewInst.definitionCode) : null;
        const previewOpts = sel.previewCardId ? (sel.optionsByCardId[sel.previewCardId] ?? []) : [];

        return (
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

            {previewInst && previewDef ? (
              <div class="pool-preview-stage">
                <div class="pool-preview-card-wrap">
                  <CardFace instance={previewInst} view={view} />
                </div>
                <div class="pool-preview-details">
                  <h2>{previewDef.name}</h2>
                  <p class="pool-preview-meta">
                    {previewDef.category}
                    {previewDef.level !== null ? ` · Level ${previewDef.level}` : ''}
                    {previewDef.force !== null ? ` · Force ${previewDef.force}` : ''}
                    {previewDef.heroType ? ` · ${previewDef.heroType}` : ''}
                    {previewDef.civilization ? ` · ${previewDef.civilization}` : ''}
                    {previewDef.isPermanent ? ' · Permanent' : ''}
                  </p>
                  <p class="pool-preview-text">{previewDef.text}</p>
                  <div class="dialog-actions">
                    <button
                      type="button"
                      class="ghost-btn"
                      onClick={() => runPoolCardViewTransition(null)}
                    >
                      {EN_MESSAGES.backToPool}
                    </button>
                    <button
                      type="button"
                      class="primary-btn"
                      autofocus
                      onClick={() => controller.confirmPoolCardPreview()}
                    >
                      {previewOpts.length > 1 ? EN_MESSAGES.chooseOptions : EN_MESSAGES.confirmSelection}
                    </button>
                  </div>
                </div>
              </div>
            ) : (
              <>
                <div class="card-pool-grid">
                  {sel.cardInstanceIds.map((id) => {
                    const inst = view.visibleCards[id] ?? view.searchableDeckCards[id];
                    if (!inst) return null;
                    const def = getCardDefinition(inst.definitionCode);
                    return (
                      <button
                        key={id}
                        type="button"
                        data-pool-card-id={id}
                        class="card-pool-tile"
                        onClick={(e) =>
                          runPoolCardViewTransition(
                            id,
                            e.currentTarget.querySelector<HTMLElement>('.card-pool-face')
                          )
                        }
                        aria-label={`${def.name}${def.level !== null ? `, Level ${def.level}` : ''}${def.force !== null ? `, Force ${def.force}` : ''}`}
                      >
                        <div class="card-pool-face">
                          <CardFace instance={inst} view={view} compact />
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
                  {sel.promptDeclineAllowed && (
                    <button
                      type="button"
                      class="ghost-btn"
                      onClick={() => controller.passPriority()}
                    >
                      {EN_MESSAGES.declinePrompt}
                    </button>
                  )}
                  {!isBlocking && !sel.promptDeclineAllowed && (
                    <button
                      type="button"
                      class="ghost-btn"
                      autofocus
                      onClick={() => controller.cancelSelection()}
                    >
                      {EN_MESSAGES.cancel}
                    </button>
                  )}
                </div>
              </>
            )}
          </div>
        );
      })()}

      {sel.kind === 'SELECT_MULTI_CARDS' && (
        <div class="dialog-content">
          <h1 id="modal-title">{sel.title}</h1>
          <p class="dialog-sub">
            {sel.subtitle} · Selected <strong>{sel.selectedIds.length}</strong> / {sel.maxCount}
          </p>
          <div class="card-pool-grid">
            {sel.candidateIds.map((id) => {
              const inst = view.visibleCards[id];
              if (!inst) return null;
              const def = getCardDefinition(inst.definitionCode);
              const picked = sel.selectedIds.includes(id);
              return (
                <button
                  key={id}
                  type="button"
                  class={`card-pool-tile ${picked ? 'is-picked' : ''}`}
                  onClick={() => controller.toggleMultiCard(id)}
                >
                  <div class="card-pool-face">
                    <CardFace instance={inst} view={view} compact />
                  </div>
                  <span class="card-pool-caption">{def.name}</span>
                </button>
              );
            })}
          </div>
          <div class="dialog-actions">
            <button
              type="button"
              class="ghost-btn"
              onClick={() => controller.cancelSelection()}
            >
              {EN_MESSAGES.cancel}
            </button>
            <button
              type="button"
              class="primary-btn"
              disabled={sel.selectedIds.length < sel.minCount || sel.selectedIds.length > sel.maxCount}
              onClick={() => controller.confirmMultiCards()}
            >
              {sel.confirmLabel ?? EN_MESSAGES.confirmMultiShuffle} ({sel.selectedIds.length})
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
                  onClick={(e) => {
                    const imgEl = e.currentTarget.querySelector('img') ?? e.currentTarget;
                    const rect = imgEl.getBoundingClientRect();
                    controller.inspectCard(id, {
                      x: rect.left + rect.width / 2,
                      y: rect.top + rect.height / 2,
                      width: rect.width,
                      height: rect.height
                    });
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

      {sel.kind === 'DEV_AI_HAND' && (() => {
        const devView = {
          ...view,
          visibleCards: { ...view.visibleCards, ...snapshot.devAiCards }
        };
        return (
          <div class="dialog-content">
            <div class="dialog-header-row">
              <div>
                <h1 id="modal-title">{EN_MESSAGES.devAiHand} ({snapshot.devAiHandIds.length})</h1>
                <p class="dialog-sub">Developer local debug view — hidden in normal PvP/play</p>
              </div>
              <span class="zone-badge">DEV</span>
            </div>
            <div class="card-pool-grid">
              {snapshot.devAiHandIds.map((id) => {
                const inst = snapshot.devAiCards[id];
                if (!inst) return null;
                const def = getCardDefinition(inst.definitionCode);
                return (
                  <button
                    key={id}
                    type="button"
                    class="card-pool-tile"
                    onClick={(e) => {
                      const faceEl = e.currentTarget.querySelector('.card-pool-face') ?? e.currentTarget;
                      const rect = faceEl.getBoundingClientRect();
                      controller.inspectCard(id, {
                        x: rect.left + rect.width / 2,
                        y: rect.top + rect.height / 2,
                        width: rect.width,
                        height: rect.height
                      });
                      controller.cancelSelection();
                    }}
                  >
                    <div class="card-pool-face">
                      <CardFace instance={inst} view={devView} compact />
                    </div>
                    <span class="card-pool-caption">{def.name}</span>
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
        );
      })()}
    </dialog>
  );
}
